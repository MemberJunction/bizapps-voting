---
"@mj-biz-apps/voting-entities": patch
---

Fix `V202612081500` so it installs and saves work on SQL Server: the `ElectionAnchor` index no longer filters on the computed `RecordUUID` column (Msg 10609), and `RecordUUID` is registered as an `EntityField` with `vwElectionAnchors` refreshed.
