# @mj-biz-apps/voting-server

## 7.2.0

### Minor Changes

- e1f9fb5: Add Wave 4B Unified Inbox (`NotificationEngine`) integration for BizApps Voting:
  - Ship 3 `MJ: User Notification Types` metadata records (`Voting: Ballot Open / Reminder`, `Voting: Trustee / Certification Action Needed`, and `Voting: Election Results Certified`) with Edge 10 defaults (`DefaultPriority`, `DefaultNeedsAction`, `WrapInBrandKit`).
  - Bridge internal MJ voters (linked `MJ: Users` accounts) to `NotificationEngine` on election open and in `ReminderEngine.SendReminders` (with `<24h` High priority escalation and sanitized election-metadata-only payloads), while keeping external non-MJ voters exclusively on `CommunicationEngine` magic-link delivery.
  - Preserve the Ballot Anonymity Invariant by auto-stamping `ActionCompletedAt` strictly when a `Participation` row is recorded (scoped to `UserID` + `ElectionID`), with zero linkage to `CastBallot` or secret tokens.
  - Wire High-Assurance trustee key commitment/share notifications, post-tally certifier signature alerts, `ActionCompletedAt` completion hooks, and certified results notifications (`ResultsEngine.NotifyResultsCertified`).

### Patch Changes

- @mj-biz-apps/voting-actions@7.2.0
- @mj-biz-apps/voting-core-entities-server@7.2.0
- @mj-biz-apps/voting-engine-base@7.2.0
- @mj-biz-apps/voting-entities@7.2.0

## 7.1.0

### Patch Changes

- Updated dependencies [6e5a76b]
- Updated dependencies [bccd8bc]
  - @mj-biz-apps/voting-entities@7.1.0
  - @mj-biz-apps/voting-actions@7.1.0
  - @mj-biz-apps/voting-core-entities-server@7.1.0
  - @mj-biz-apps/voting-engine-base@7.1.0

## 7.0.0

### Major Changes

- 115ef82: Adopt OpenApp LTS release lines and cut the 6.2 release line (`lts/6.2`, MJ 6.2.1), moving bizapps-voting out of `0.x` to `1.0.0`.
- 0406b02: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) directly from `next` with updated v7.x BizApps Common dependencies.

### Minor Changes

- bb5b2d3: Voting Administrator and Election Inspector are granted explicit read on the four Voting catalogs (Election Types, Tally Methods, Eligibility Source Types, Voter Credential Methods). They were readable only through CodeGen's default `UI` grant, so on a host whose administrators do not hold `UI`, closing an election failed with "The election type could not be read." Metadata only; it ships in the release's metadata migration.
- bb5b2d3: Certification reads the signer's own Person (by linked user, then email) as the system principal, as `SubmitKeyShare` does, so a Voting Administrator or Election Inspector without a read grant on Common's People can certify instead of failing with a `FieldSecurityError`.
- bb5b2d3: Guest ballot sessions are refused by the 23 non-voter Voting operations (22 administrator, 1 trustee) at MJ's framework gate: each overrides `BaseRemotableOperation.DisallowMagicLinkScope` to `true`. The `AllowScopedPrincipal` field is removed from the `MJ: Remote Operations` metadata, because MJ has no such column and `mj sync push` failed validation on it.

  The seven voter operations set `AllowScopeLimitedPrincipals`, the opt-in MJ 6.3.0-edge.3 and later requires before a scope-limited session may call an operation, so a guest ballot session can vote on those MJ versions. Each one's `Authorize` holds a guest to the election its session was issued for. `Voting.SubmitNomination` now makes that check in `Authorize` too, by reading the contest's election: a guest naming a contest of another election, or one that does not exist, is refused as not authorized.

  `VotingAuthorization.IsAdministrator` and `IsInspector` refuse a magic-link session whatever roles its user holds, so an administrator's scoped link cannot run administrator operations through a path that skips MJ's resolver gate (the Voting actions call operations in-process).

- 2c21b9d: Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): implement Tier-2 VotingRecordAccessProjector (IRecordAccessProjector + ReconcileAll + CheckDrift) enforcing roll-freeze, ballot secrecy (Open vs Secret/Confidential), certification, and results-timing/audience isolation; ship dual-DB projection triggers, persisted ElectionAnchor.RecordUUID, atomic backfill, and Native/Native RLS filters exiting LegacyRowFilter cleanly.
- 975e02e: Add `Voting.GetRollCall` / `ResultsEngine.GetRollCall` for named roll-call reads on `Open`-secrecy Standard-tier elections (refused unconditionally for `Confidential` and `Secret`), adopt Common's `ResolvePersonIDForUser` (raising the `mj-bizapps-common` floor to `>=5.59.0`), and add `CastEngine.CastForVoter` for single-call host ballot entry with `Participations.EnteredByUserID` and `BallotEntered` audit attribution.
- 463cba3: First schema drop for BizApps Voting: elections, contests and options, nominations, the voter
  roll and credentials, ballot distributions, proxies, the poll book (Participation) and the
  ballot box (CastBallot, BallotSelection) kept unlinkable, results, certification, the tier-B
  trustee tables and standards-ballot comments, with their CodeGen-generated entities, views,
  procedures and forms.
- 8b354e1: Write-ins, re-tally as the recount path, decisive-only STV tie flags, member-readable election columns, the acting
  user on audit events, refusal of late ballot distributions, receipt verification in `<mj-ballot>`, and a voting
  entity-permission metadata change. Moves to MemberJunction `6.2.0-edge.5`: the ballot edge declares `OwnsCORS` instead of
  reordering the host's Express router, and the test harnesses drop their stopgaps for MJ's global-provider IS-A lookup and
  the 5-second client RunView replay.
- 021efa1: - Export `BallotEdgeExtension` from `@mj-biz-apps/voting-server` so `mj codegen manifest` compiles cleanly inside MemberJunction host APIs.
  - Bind core `Get Records` and `Get Record` actions to the Voting Chief of Staff skill so live-LLM election briefings execute cleanly against MJAPI.

### Patch Changes

- 4b672f8: Harden `VotingEngineBase` with active `ProviderToUse` routing, automatic user-switch invalidation, `InvalidateCache()`, and `CanRead` entity permission gating; collapse unbatched `RunView` waterfalls and N+1 loops across Angular, AngularWidgets, CoreEntitiesServer, and Server into batched `rv.RunViews([...])` calls; and document the 5-Rule BizApps Performance & Caching Standard in `CLAUDE.md` and `AGENTS.md`.
- Updated dependencies [0ffd13f]
- Updated dependencies [b7e5e97]
- Updated dependencies [095a6c7]
- Updated dependencies [525c22c]
- Updated dependencies [ba79d9b]
- Updated dependencies [e626fdc]
- Updated dependencies [4b672f8]
- Updated dependencies [2c21b9d]
- Updated dependencies [115ef82]
- Updated dependencies [0406b02]
- Updated dependencies [975e02e]
- Updated dependencies [463cba3]
- Updated dependencies [8b354e1]
  - @mj-biz-apps/voting-actions@7.0.0
  - @mj-biz-apps/voting-entities@7.0.0
  - @mj-biz-apps/voting-core-entities-server@7.0.0
  - @mj-biz-apps/voting-engine-base@7.0.0
