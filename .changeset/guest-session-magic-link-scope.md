---
"@mj-biz-apps/voting-server": minor
---

Guest ballot sessions are refused by the 22 non-voter Voting operations at MJ's framework gate: each overrides `BaseRemotableOperation.DisallowMagicLinkScope` to `true`. The `AllowScopedPrincipal` field is removed from the `MJ: Remote Operations` metadata, because MJ has no such column and `mj sync push` failed validation on it.
