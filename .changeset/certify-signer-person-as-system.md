---
"@mj-biz-apps/voting-server": minor
---

Certification reads the signer's own Person (by linked user, then email) as the system principal, as `SubmitKeyShare` does, so a Voting Administrator or Election Inspector without a read grant on Common's People can certify instead of failing with a `FieldSecurityError`.
