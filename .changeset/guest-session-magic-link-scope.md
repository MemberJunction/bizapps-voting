---
"@mj-biz-apps/voting-server": minor
---

Guest ballot sessions are refused by the 23 non-voter Voting operations (22 administrator, 1 trustee) at MJ's framework gate: each overrides `BaseRemotableOperation.DisallowMagicLinkScope` to `true`. The `AllowScopedPrincipal` field is removed from the `MJ: Remote Operations` metadata, because MJ has no such column and `mj sync push` failed validation on it.

The seven voter operations set `AllowScopeLimitedPrincipals`, the opt-in MJ 6.3.0-edge.3 and later requires before a scope-limited session may call an operation, so a guest ballot session can vote on those MJ versions. Each one's `Authorize` holds a guest to the election its session was issued for. `Voting.SubmitNomination` now makes that check in `Authorize` too, by reading the contest's election: a guest naming a contest of another election, or one that does not exist, is refused as not authorized.

`VotingAuthorization.IsAdministrator` and `IsInspector` refuse a magic-link session whatever roles its user holds, so an administrator's scoped link cannot run administrator operations through a path that skips MJ's resolver gate (the Voting actions call operations in-process).
