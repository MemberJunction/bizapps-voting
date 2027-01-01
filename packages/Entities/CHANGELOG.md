# @mj-biz-apps/voting-entities

## 7.2.0

## 7.1.0

### Minor Changes

- 6e5a76b: Add 5 Layer 2 built-in Data Explorer views (`metadata/user-views/.builtin-views.json`) with paired `UI`-role permissions (`metadata/resource-permissions/.builtin-views-permissions.json`) covering Elections Governance Voting Calendar, Elections 3-Tier Master-Detail Operations Console, Contest Results Turnout & Outcome Matrix (Pivot Data Bars), Ballot Comments Standards Review Queue, and Election Audit Events Timeline, along with the domain documentation guide (`docs/BUILT_IN_VIEWS.md`).

## 7.0.0

### Major Changes

- 115ef82: Adopt OpenApp LTS release lines and cut the 6.2 release line (`lts/6.2`, MJ 6.2.1), moving bizapps-voting out of `0.x` to `1.0.0`.
- 0406b02: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) directly from `next` with updated v7.x BizApps Common dependencies.

### Minor Changes

- b7e5e97: Regenerate the Voting schema with the MemberJunction 6.3 CodeGen and ship what it adds as `V202612111200__v6.3.x__CodeGen_Refresh` (with its PostgreSQL twin): entity metadata for the schema's unique keys and indexes, seven virtual name fields for the foreign keys to Cast Ballots, Contest Options and Ballot Comments, and the base views, CRUD procedures and triggers that carry them and `RecordUUID`. The generated entities, zod schemas (now in `generated/schemas/`), GraphQL types and Angular forms come from the same run.

  The migration also registers `ElectionAnchor.RecordUUID` as an `EntityField`. `V202612081500` added that computed column without field metadata, so a save through the entity failed on SQL Server; the registration is a guarded insert at the top of the new migration, and `V202612081500` itself is unchanged.

- ba79d9b: Fix SQL Server `Msg 10609` filtered-index creation failure in `V202612081500__v6.3.x__RecordAccess_RLS` (and its PostgreSQL twin) by filtering on the non-computed `EntityID` column instead of the persisted computed `RecordUUID` column.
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

### Patch Changes

- e626fdc: Move `@mj-biz-apps/voting-actions` from `packages.shared` to `packages.server` in `mj-app.json`. Because it imports `@memberjunction/actions` (server-only), listing it under `shared` caused MJExplorer's browser build to pull in server-only dependencies.
