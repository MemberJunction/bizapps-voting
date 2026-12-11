---
"@mj-biz-apps/voting-entities": patch
---

Fix `V202612081500` so saves work on SQL Server after it installs: `RecordUUID` is registered as an `EntityField` and `vwElectionAnchors` is refreshed.
