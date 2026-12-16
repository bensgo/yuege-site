"""从 ASC 读取已审批的终身优惠，生成待人工审核的官网草稿。"""
import argparse
import copy
from datetime import date, datetime, time, timezone
from decimal import Decimal
import json
import os
from pathlib import Path
import re
import time as delay
from urllib.error import HTTPError
from urllib.parse import parse_qsl, quote, urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener
from zoneinfo import ZoneInfo

HOST = "https://api.appstoreconnect.apple.com"
CONFIG = Path("private-moments/config/lifetime-offers.json")


class InvalidOffer(Exception):
    pass


def require(condition, message):
    if not condition:
        raise InvalidOffer(message)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Apple:
    def __init__(self, token):
        self.token = token
        self.opener = build_opener(NoRedirect())

    def get(self, url):
        parts = urlsplit(url)
        require(parts.scheme == "https" and parts.netloc == "api.appstoreconnect.apple.com",
                "ASC pagination URL is outside the allowed origin")
        request = Request(url, headers={"Authorization": "Bearer " + self.token}, method="GET")
        for attempt in range(4):
            try:
                with self.opener.open(request, timeout=15) as response:
                    return json.load(response)
            except HTTPError as error:
                if error.code != 429 or attempt == 3:
                    raise InvalidOffer(f"ASC returned HTTP {error.code}") from None
                retry = error.headers.get("Retry-After", "")
                delay.sleep(min(60, int(retry)) if retry.isdecimal() else 2 ** attempt)

    def pages(self, path):
        url = HOST + path
        visited = set()
        while url:
            require(url not in visited and len(visited) < 500, "Invalid ASC pagination")
            visited.add(url)
            page = self.get(url)
            yield page
            url = (page.get("links") or {}).get("next")

    def rows(self, path):
        return [row for page in self.pages(path) for row in page["data"]]


def resource_id(row):
    return quote(row["id"], safe="")


def deadline(value):
    return datetime.combine(date.fromisoformat(value), time(), ZoneInfo("America/Los_Angeles")).astimezone(timezone.utc)


def utc(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def iso(value):
    return value.isoformat(timespec="seconds").replace("+00:00", "Z")


def prices(apple, offer_id, product_id):
    result = {}
    fallback = {}
    for page in apple.pages(f"/v1/inAppPurchaseOfferCodes/{offer_id}/prices?include=territory,pricePoint&limit=200"):
        included = {(x["type"], x["id"]): x for x in page.get("included", [])}
        for row in page["data"]:
            relationships = row["relationships"]
            territory = relationships["territory"]["data"]
            point = relationships["pricePoint"]["data"]
            country = territory["id"]
            require(country not in result and re.fullmatch("[A-Z]{3}", country), "Duplicate or invalid territory")
            territory_data = included.get((territory["type"], country))
            point_data = included.get((point["type"], point["id"]))
            if not territory_data or not point_data:
                if country not in fallback:
                    fallback[country] = {
                        (x["type"], x["id"]): x
                        for p in apple.pages(f"/v2/inAppPurchases/{product_id}/pricePoints?filter%5Bterritory%5D={country}&include=territory&limit=200")
                        for x in p["data"] + p.get("included", [])
                    }
                territory_data = territory_data or fallback[country].get((territory["type"], country))
                point_data = point_data or fallback[country].get((point["type"], point["id"]))
            require(territory_data and point_data, "ASC omitted the territory or price point")
            currency = territory_data["attributes"]["currency"]
            price = point_data["attributes"]["customerPrice"]
            require(isinstance(price, str) and re.fullmatch(r"(0|[1-9][0-9]{0,8})(\.[0-9]{1,4})?", price)
                    and Decimal(price) > 0 and re.fullmatch("[A-Z]{3}", currency), "Invalid paid customer price")
            result[country] = {"currency": currency, "price": price}
    require(result, "No paid prices returned")
    return dict(sorted(result.items()))


def lifetime_offers(draft, apple):
    products = [x for x in apple.rows(f"/v1/apps/{draft['appStoreId']}/inAppPurchasesV2?limit=200")
                if x["attributes"]["productId"] == draft["productId"]]
    require(len(products) == 1, "Expected a unique lifetime product")
    product = products[0]
    require(product["attributes"]["inAppPurchaseType"] == "NON_CONSUMABLE"
            and product["attributes"]["state"] == "APPROVED", "Lifetime product is not approved")
    product_id = resource_id(product)
    offers = {x["id"]: x for x in apple.rows(f"/v2/inAppPurchases/{product_id}/offerCodes?limit=200")}
    return product_id, offers


def synchronize_subscriber_offer(draft, apple, now):
    target = draft["subscriberLifetimeUpgrade"]
    start, end = utc(target["startsAt"]), utc(target["endsAt"])
    require(start < end and now < end, "Invalid subscriber campaign time window")
    require(target["campaignId"].strip() and target["campaignId"] != draft["campaignId"],
            "Subscriber campaign needs a distinct ID")
    require(all(target["appleOfferId"] != item.get("appleOfferId") and
                target["appleOfferReferenceName"] != item.get("appleOfferReferenceName")
                for item in draft["offers"]), "Subscriber campaign must use a separate ASC offer")
    product_id, offers = lifetime_offers(draft, apple)
    offer = offers.get(target["appleOfferId"])
    require(offer, "Configured subscriber ASC offer is absent")
    attributes = offer["attributes"]
    eligible_history = set(attributes["customerEligibilities"])
    require(attributes["active"] is True and attributes["name"] == target["appleOfferReferenceName"]
            and eligible_history and eligible_history <= {"ACTIVE_SPENDER", "CHURNED_SPENDER"},
            "Inactive subscriber offer or ineligible purchase history")
    offer_id = resource_id(offer)
    actual = prices(apple, offer_id, product_id)
    batches = apple.rows(f"/v1/inAppPurchaseOfferCodes/{offer_id}/customCodes?limit=200")
    free_codes = {item["offerCode"].upper() for item in draft["offers"] if item.get("offerCode")}
    for storefront, entry in target["storefronts"].items():
        code = entry.get("code", target.get("code"))
        require(code and code.upper() not in free_codes, "Missing or duplicated subscriber code")
        url = urlsplit(entry.get("redeemURL", target.get("redeemURL", "")))
        require(url.scheme == "https" and url.netloc == "apps.apple.com" and url.path == "/redeem"
                and not url.fragment and sorted(parse_qsl(url.query, keep_blank_values=True)) ==
                [("code", code), ("ctx", "offercodes"), ("id", draft["appStoreId"])], "Invalid Apple redemption URL")
        matching = [row for row in batches if row["attributes"]["customCode"] == code
                    and row["attributes"]["active"] is True
                    and row["attributes"].get("expirationDate")
                    and deadline(row["attributes"]["expirationDate"]) >= end]
        require(len(matching) == 1, "Expected one active code batch covering the subscriber campaign")
        require(Decimal(entry["offerPrice"]) > 0 and storefront in actual,
                "Missing positive subscriber price or ASC territory")
        entry["currency"] = actual[storefront]["currency"]
        entry["offerPrice"] = actual[storefront]["price"]
    return {"territoryCount": len(target["storefronts"])}


def synchronize(config, apple, now):
    draft, report = synchronize_free_offers(config, apple, now)
    if draft.get("subscriberLifetimeUpgrade", {}).get("enabled"):
        report["subscriberLifetimeUpgrade"] = synchronize_subscriber_offer(draft, apple, now)
        report["status"] = "review_required"
        report["checkedAt"] = iso(now)
        draft["revision"] = config["revision"] + 1
    return draft, report


def synchronize_free_offers(config, apple, now):
    draft = copy.deepcopy(config)
    eligible = [x for x in draft["offers"] if x["enabled"]]
    if not eligible:
        require(not draft["enabled"], "Enabled campaign has no offers")
        return draft, {"status": "disabled", "offers": []}

    require(utc(draft["startsAt"]) < utc(draft["expiresAt"]), "Invalid campaign time window")
    require(any(draft["placements"].values()), "No offer placement is enabled")
    require(len({x["id"] for x in draft["offers"]}) == len(draft["offers"])
            and len({x["type"] for x in draft["offers"]}) == len(draft["offers"]), "Duplicate offer identity")
    require(all(x["offerCode"] and x["appleOfferId"] and x["appleOfferReferenceName"]
                and len(x["appleCodeBatchIds"]) == 1 for x in eligible), "Missing ASC offer binding")
    require(len({x["appleOfferId"] for x in eligible}) == len(eligible)
            and len({x["appleOfferReferenceName"] for x in eligible}) == len(eligible), "Duplicate ASC offer binding")
    product_id, offers = lifetime_offers(draft, apple)
    require(len({x["offerCode"].upper() for x in eligible}) == len(eligible), "Shared codes must be unique")
    report = []
    for target in eligible:
        offer = offers.get(target["appleOfferId"])
        require(offer, "Configured offer resource is absent")
        attributes = offer["attributes"]
        require(attributes["active"] is True and attributes["name"] == target["appleOfferReferenceName"]
                and attributes["customerEligibilities"] == ["NON_SPENDER"], "Inactive offer or wrong name/eligibility")
        offer_id = resource_id(offer)
        matching = [row for row in apple.rows(f"/v1/inAppPurchaseOfferCodes/{offer_id}/customCodes?limit=200")
                    if row["attributes"]["customCode"].upper() == target["offerCode"].upper()
                    and row["attributes"]["active"] is True
                    and (not row["attributes"].get("expirationDate") or deadline(row["attributes"]["expirationDate"]) > now)]
        require(len(matching) == 1 and [x["id"] for x in matching] == target["appleCodeBatchIds"],
                "Expected exactly one active configured custom-code batch")
        expiration = matching[0]["attributes"].get("expirationDate")
        require(expiration, "Custom-code batch must have a finite expiration")
        apple_end = deadline(expiration)
        hard_end = min(utc(target["codeExpiresAt"]), apple_end) if target["codeExpiresAt"] else apple_end
        require(hard_end > max(utc(draft["startsAt"]), now) and utc(draft["expiresAt"]) > now,
                "Campaign or code has expired")
        target["codeExpiresAt"] = iso(hard_end)
        new_prices = prices(apple, offer_id, product_id)
        previous = target["prices"]
        report.append({"offerId": target["id"], "territoryCount": len(new_prices),
                       "missing": sorted(previous.keys() - new_prices.keys()),
                       "changed": sorted(k for k, value in new_prices.items() if previous.get(k) != value)})
        target["prices"] = new_prices
        target["priceVerifiedAt"] = iso(now)
    draft["revision"] += 1
    return draft, {"status": "review_required", "checkedAt": iso(now), "offers": report}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=CONFIG)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        from jsonschema import Draft202012Validator, FormatChecker
        config = json.loads(args.config.read_text())
        schema = json.loads(CONFIG.with_suffix(".schema.json").read_text())
        validator = Draft202012Validator(schema, format_checker=FormatChecker())
        validation = copy.deepcopy(config)
        if not config["enabled"]:
            # 关闭的本地种子允许尚未同步的价格；产物仍应用完整合同。
            for item in validation["offers"]:
                item["enabled"] = False
        require(validator.is_valid(validation) and config["environment"] == "production", "Invalid configuration schema")
        now = datetime.now(timezone.utc)
        apple = None
        if any(x["enabled"] for x in config["offers"]) or config.get("subscriberLifetimeUpgrade", {}).get("enabled"):
            import jwt
            token = jwt.encode({
                "iss": os.environ["ASC_ISSUER_ID"], "aud": "appstoreconnect-v1",
                "iat": int(now.timestamp()), "exp": int(now.timestamp()) + 900,
            }, os.environ["ASC_PRIVATE_KEY"], algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"]})
            apple = Apple(token)
        draft, report = synchronize(config, apple, now)
        require(validator.is_valid(draft), "Draft failed schema validation")
        args.output.mkdir(mode=0o700, parents=True, exist_ok=True)
        for name, content in [("lifetime-offers.json", draft), ("report.json", report)]:
            target = args.output / name
            temporary = target.with_suffix(".tmp")
            with temporary.open("w", encoding="utf-8") as stream:
                json.dump(content, stream, indent=2, ensure_ascii=False)
                stream.write("\n")
            temporary.replace(target)
        print(json.dumps(report))
    except InvalidOffer as error:
        parser.exit(1, f"Sync blocked: {error}\n")
    except Exception as error:
        parser.exit(1, f"Sync blocked: {type(error).__name__}\n")


if __name__ == "__main__":
    main()
