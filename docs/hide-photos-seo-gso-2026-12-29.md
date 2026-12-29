# Hide Photos SEO / GSO optimization — 2026-12-29

## Baseline (before deployment)

- Google Search Console (domain property sc-domain:yuege.online), 2026-11-29–2026-12-26, Web search, page contains /private-moments/: 0 clicks and 0 impressions in the returned filtered totals. No query rows returned. Domain total was 0 clicks and 8 impressions. Do not infer keyword demand or rankings from this tiny sample.
- Submitted sitemap https://yuege.online/sitemap.xml: 207 submitted URLs, last read 2026-12-24, no reported warnings/errors. Submitted URLs are not indexed URLs.
- Google URL Inspection: homepage, ja, de and zh-CN indexed with matching canonicals; English guide hub, offline-photo-vault-iphone and encrypted-icloud-sync were unknown to Google. A sample, not a whole-site coverage count.
- Live GSC Wizard on-page audit: seven product homepages plus English guide hub all returned HTTP 200 and were indexable. Six low-severity findings (title/description length, missing guide structured data). No critical/high findings. No evidence of a sitewide technical block.
- Repository review: four homepages (zh-CN, ko, fr, es) incorrectly used Wi-Fi transfer as their primary search description. Several localized SoftwareApplication descriptions were only an English Wi-Fi fragment. Existing sitemap had 207 unique locs, each resolving to a repository file. Existing robots already explicitly permits OAI-SearchBot. Preserve it; search access is distinct from training preference.

## Approach and references

1. **Crawl/discovery first:** improve the paths from indexed product homepages into the existing guide cluster. Do not create duplicate guide URLs. Keep self-canonicals and reciprocal hreflang.
2. **Product-led pages:** explain the product and platform directly in title/H1/lead, then route users by intent. Use market-specific idiom rather than literal keyword stuffing.
3. **Trust and answers:** follow the product/security/help architecture seen in Bitwarden's security FAQ. Provide answers with limitations and links to the existing security and task-specific documentation. Link to original 35-listing research with the developer relationship, sample and limitations visible. Do not present it as an independent audit or extrapolate to the whole market.
4. **Machine readability:** maintain the same product entity ID across localized pages; localized WebPage describes it. Use CollectionPage/ItemList/BreadcrumbList on the guide hub. Schema must describe visible facts, not fabricated ratings or price claims. Do not add FAQ markup merely to chase rich results. No llms.txt requirement or promise of citations.

References:
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- https://developers.google.com/search/docs/specialty/international/localized-versions
- https://developers.openai.com/api/docs/bots
- https://bitwarden.com/help/security-faqs/

## Search intent map (hypotheses, not measured volume)

| Market | Landing intent | Supporting content |
| --- | --- | --- |
| US | private photo vault for iPhone; hide photos | offline vault, Hidden album comparison, backup, decoy, encrypted iCloud |
| CN | 私密相册 / 隐藏照片 / 加密相册锁 | 系统隐藏相簿、本机加密 |
| JP | 鍵付きアルバム / 写真を隠す | 非表示アルバム、端末内保存 |
| DE | Foto-Tresor / Fotos verstecken | verstecktes Album, lokale Speicherung, iCloud |
| KR | 아이폰 사진 숨기기 / 비밀 앨범 | 가려진 항목, 로컬 저장 |
| FR | coffre-fort photo / album privé | album Masquées, stockage local |
| ES | ocultar fotos / álbum secreto | álbum Oculto, almacenamiento local |

## Post-deployment verification

- Confirm the deployed HTML and HTTP 200 for all changed URLs and validate its canonical, hreflang and JSON-LD. Check mobile appearance and download links. Verify sitemap is served and unchanged in URL membership; resubmit in Search Console only after deployment.
- Use URL Inspection for the guide hub, offline vault and encrypted iCloud guide; request indexing via Search Console's UI if available. Prioritize these over publishing additional pages. Do not promise indexing.
- Weekly: compare the same trailing 28 settled days for the /private-moments/ filter, watch impressions, clicks, query count, indexed guide URLs and selected canonicals. Use per-country views when enough data exists. Keep SEO and AI search visibility separate.
- GSO: repeat the existing fixed 18 questions weekly, record exact prompts, locale, date, product mentions, cited URLs and citations to first-party research. Separate branded and generic prompts. Avoid generating spam or claiming any guaranteed AI ranking.
- Higher-priority follow-up: if the three guide URLs remain unknown after 2–4 weeks, investigate Google discovery/live tests and Page Indexing reports, then review unique value and referral links before creating more articles.
- This changes website files only; no pricing, production release, App Store Connect or advertising configuration changes. Static checks don't establish live deployment, real-device features or actual crawler access.
