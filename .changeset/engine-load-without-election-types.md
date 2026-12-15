---
"@mj-biz-apps/voting-engine-base": patch
---

The Voting engine now loads for a user who may not read `MJ_BizApps_Voting: Election Types`, such as a Credentialing staff member whose Explorer session configures the engine. Its Elections subtype directory is left empty when that config is permission-constrained, instead of reading `ElectionTypes` and throwing `PermissionConstrainedError`, which showed as a console error on every Credentialing screen.
