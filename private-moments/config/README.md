# Hide Photos 终身优惠

GitHub Pages 从 `main` 根目录发布。合并后访问 [正式配置](https://yuege.online/private-moments/config/lifetime-offers.json)，确认返回 200、JSON 内容类型、缓存时间以及 `enabled: false`。当前官网为 GitHub Pages，若响应缓存时间超过五分钟，先核对 CDN 调整方案和实际响应。

在 App Store Connect 为 `privatemoments.pro.lifetime` 创建两个独立 Paid Offer，分别配置从未在 App 内购买过的用户、地区价格及单一有限期自定义码批次。先完成沙盒验收。避免复用 reference name，语义变更使用新的活动内 offer ID。

为仓库配置最小权限的 ASC API 凭据 `ASC_ISSUER_ID`、`ASC_KEY_ID`、`ASC_PRIVATE_KEY`。从禁用模板制作本地种子。保持全局关闭，为待核对的每档设置 enabled、资源 ID、reference name、自定义码和批次 ID。初次可留空价格与码截止，使用 Python 3.12 安装工作流指定依赖后运行以下命令。

```sh
python scripts/sync_iap_offers.py --config /path/to/seed.json --output /path/to/review
```

输出候选配置和只包含地区变化、核验时间的报告。审核 Apple 有效期、价格和覆盖地区后，通过单独 PR 发布更高 revision。公开 JSON 中的共享码可被传播。工作流每六小时读取已发布配置和 ASC，保留待审结果一天。同步不升级 Apple 商品、创建活动或自动发布。客户端在核验时间超过 24 小时后隐藏折扣。

回滚时提交更高 revision 且全局关闭的 JSON。现有客户端最迟于其缓存到期后隐藏卡片。若运营也需要停止 Apple 兑换，在 ASC 单独操作。ASC 负责最终资格、扣款和兑换额度。

## 订阅转终身

同一份 JSON 的 `subscriberLifetimeUpgrade.enabled` 默认关闭。旧版客户端会忽略此字段。活动开启前，为现有终身商品创建独立 ASC 优惠与自定义码，填写对应的优惠 ID、参考名、UTC 生效与结束时间、订阅档位和 StoreKit 地区。地区条目可覆盖全局码与兑换 URL，各地区价格从现有 ASC 校验脚本读取。脚本生成待审草稿，发布活动前人工核对 Apple 资格、价格和真实到期时间。该任务只读 ASC。

客户端缓存上限为 300 秒。发布端应核对现有 CDN 缓存时间，并在活动关闭时清理 CDN 缓存。关闭 JSON 开关会隐藏入口，停用已分发的兑换码仍需在 ASC 操作。
