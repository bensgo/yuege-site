from datetime import datetime, timezone
import json
import unittest

from sync_iap_offers import Apple, CONFIG, InvalidOffer, deadline, prices, synchronize


def row(kind, key, **attributes):
    return {"type": kind, "id": key, "attributes": attributes}


class MockApple(Apple):
    def __init__(self, pages):
        self.fixtures = pages
        self.requests = []

    def get(self, url):
        self.requests.append(url)
        return self.fixtures[url.split(".com", 1)[1]]


def price_page(country, currency, price, *, omit=False, next_url=None):
    territory = row("territories", country, currency=currency)
    point = row("inAppPurchasePricePoints", country + "-price", customerPrice=price, proceeds="1")
    return {
        "links": {"next": next_url},
        "data": [{"relationships": {
            "territory": {"data": territory},
            "pricePoint": {"data": point},
        }}],
        "included": [territory] + ([] if omit else [point])
    }


class SyncTests(unittest.TestCase):
    def setUp(self):
        self.price_path = "/v1/inAppPurchaseOfferCodes/O/prices?include=territory,pricePoint&limit=200"
        self.batch_path = "/v1/inAppPurchaseOfferCodes/O/customCodes?limit=200"
        self.now = datetime(2026, 12, 16, tzinfo=timezone.utc)
        self.fixtures = {
            "/v1/apps/6812803369/inAppPurchasesV2?limit=200": {"data": [
                row("inAppPurchases", "P", productId="privatemoments.pro.lifetime",
                    inAppPurchaseType="NON_CONSUMABLE", state="APPROVED")]},
            "/v2/inAppPurchases/P/offerCodes?limit=200": {"data": [
                row("inAppPurchaseOfferCodes", "O", active=True, name="Welcome", customerEligibilities=["NON_SPENDER"])]},
            self.batch_path: {"data": [
                row("inAppPurchaseOfferCodeCustomCodes", "B", active=True, customCode="Fixture123",
                    expirationDate="2026-12-28")]},
            self.price_path: price_page("USA", "USD", "4.99", next_url="https://api.appstoreconnect.apple.com/next"),
            "/next": price_page("JPN", "JPY", "500"),
        }
        self.config = json.loads(CONFIG.read_text())
        self.config["offers"][0].update(enabled=True, appleOfferId="O", appleOfferReferenceName="Welcome",
                                       offerCode="Fixture123", appleCodeBatchIds=["B"],
                                       codeExpiresAt="2026-12-30T08:00:00Z")

    def test_prices_and_cutoff(self):
        draft, report = synchronize(self.config, MockApple(self.fixtures), self.now)
        self.assertFalse(draft["enabled"])
        self.assertEqual(draft["revision"], self.config["revision"] + 1)
        offer = draft["offers"][0]
        self.assertEqual(offer["prices"]["USA"], {"currency": "USD", "price": "4.99"})
        self.assertEqual(offer["prices"]["JPN"], {"currency": "JPY", "price": "500"})
        self.assertEqual(offer["codeExpiresAt"], "2026-12-28T08:00:00Z")
        self.assertEqual(report["offers"][0]["territoryCount"], 2)
        self.assertNotIn("Fixture123", str(report))

    def test_midnight_daylight_saving(self):
        self.assertEqual(deadline("2026-07-18").hour, 7)
        self.assertEqual(deadline("2026-12-18").hour, 8)

    def test_duplicate_and_expired_batches(self):
        batch = self.fixtures[self.batch_path]["data"][0]
        self.fixtures[self.batch_path]["data"].append({**batch, "id": "B2"})
        with self.assertRaises(InvalidOffer):
            synchronize(self.config, MockApple(self.fixtures), self.now)
        self.fixtures[self.batch_path]["data"] = [batch]
        batch["attributes"]["expirationDate"] = "2026-12-15"
        with self.assertRaises(InvalidOffer):
            synchronize(self.config, MockApple(self.fixtures), self.now)

    def test_missing_price_point(self):
        self.fixtures[self.price_path] = price_page("USA", "USD", "4.99", omit=True)
        self.fixtures["/v2/inAppPurchases/P/pricePoints?filter%5Bterritory%5D=USA&include=territory&limit=200"] = {"data": []}
        with self.assertRaises(InvalidOffer):
            prices(MockApple(self.fixtures), "O", "P")

    def test_duplicate_territory(self):
        self.fixtures["/next"] = price_page("USA", "USD", "4.99")
        with self.assertRaises(InvalidOffer):
            prices(MockApple(self.fixtures), "O", "P")

    def test_disabled_template_requires_no_credentials(self):
        draft, report = synchronize(json.loads(CONFIG.read_text()), None, self.now)
        self.assertFalse(draft["enabled"])
        self.assertEqual(report["status"], "disabled")

    def test_foreign_pagination_host_rejected_before_http(self):
        with self.assertRaises(InvalidOffer):
            Apple("fixture").get("https://api.appstoreconnect.apple.com.evil.example/next")

    def test_subscriber_offer_is_independent_and_imports_asc_prices(self):
        config = json.loads(CONFIG.read_text())
        config["subscriberLifetimeUpgrade"] = {
            "enabled": True, "campaignId": "subscriber", "startsAt": "2026-12-15T00:00:00Z",
            "endsAt": "2026-12-27T00:00:00Z", "appleOfferId": "O", "appleOfferReferenceName": "Welcome",
            "audience": {"plans": ["monthly", "yearly"]},
            "code": "Fixture123", "redeemURL": "https://apps.apple.com/redeem?ctx=offercodes&id=6812803369&code=Fixture123",
            "storefronts": {"USA": {"currency": "USD", "offerPrice": "5.99"},
                            "JPN": {"currency": "JPY", "offerPrice": "499"}}
        }
        attrs = self.fixtures["/v2/inAppPurchases/P/offerCodes?limit=200"]["data"][0]["attributes"]
        attrs["customerEligibilities"] = ["ACTIVE_SPENDER", "CHURNED_SPENDER"]
        draft, report = synchronize(config, MockApple(self.fixtures), self.now)
        self.assertFalse(draft["enabled"])
        self.assertEqual(draft["offers"], config["offers"])
        self.assertEqual(draft["subscriberLifetimeUpgrade"]["storefronts"]["USA"]["offerPrice"], "4.99")
        self.assertEqual(draft["subscriberLifetimeUpgrade"]["storefronts"]["JPN"]["offerPrice"], "500")
        self.assertEqual(report["subscriberLifetimeUpgrade"]["territoryCount"], 2)
        self.assertNotIn("Fixture123", str(report))
        config["subscriberLifetimeUpgrade"]["redeemURL"] += "&id=1"
        with self.assertRaises(InvalidOffer):
            synchronize(config, MockApple(self.fixtures), self.now)
