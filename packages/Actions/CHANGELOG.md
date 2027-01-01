# @mj-biz-apps/voting-actions

## 7.2.0

### Patch Changes

- @mj-biz-apps/voting-entities@7.2.0

## 7.1.0

### Minor Changes

- bccd8bc: Add V202612281952**v6.0.x**Metadata_Sync metadata sync migration for next.

### Patch Changes

- Updated dependencies [6e5a76b]
  - @mj-biz-apps/voting-entities@7.1.0

## 7.0.0

### Major Changes

- 115ef82: Adopt OpenApp LTS release lines and cut the 6.2 release line (`lts/6.2`, MJ 6.2.1), moving bizapps-voting out of `0.x` to `1.0.0`.
- 0406b02: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) directly from `next` with updated v7.x BizApps Common dependencies.

### Minor Changes

- 0ffd13f: Add the `Voting` Chief of Staff skill under `metadata/chief-of-staff-skills/` granted to the `Chief of Staff` agent template, wire `actions` and `chief-of-staff-skills` into `metadata/.mj-sync.json`, and add metadata integrity and two-user RLS/role isolation tests.
- 2c21b9d: Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): implement Tier-2 VotingRecordAccessProjector (IRecordAccessProjector + ReconcileAll + CheckDrift) enforcing roll-freeze, ballot secrecy (Open vs Secret/Confidential), certification, and results-timing/audience isolation; ship dual-DB projection triggers, persisted ElectionAnchor.RecordUUID, atomic backfill, and Native/Native RLS filters exiting LegacyRowFilter cleanly.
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

### Patch Changes

- Updated dependencies [b7e5e97]
- Updated dependencies [ba79d9b]
- Updated dependencies [e626fdc]
- Updated dependencies [2c21b9d]
- Updated dependencies [115ef82]
- Updated dependencies [0406b02]
- Updated dependencies [975e02e]
- Updated dependencies [463cba3]
- Updated dependencies [8b354e1]
  - @mj-biz-apps/voting-entities@7.0.0
