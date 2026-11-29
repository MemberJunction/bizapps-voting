---
"@mj-biz-apps/voting-server": minor
---

- Export `BallotEdgeExtension` from `@mj-biz-apps/voting-server` so `mj codegen manifest` compiles cleanly inside MemberJunction host APIs.
- Bind core `Get Records` and `Get Record` actions to the Voting Chief of Staff skill so live-LLM election briefings execute cleanly against MJAPI.
