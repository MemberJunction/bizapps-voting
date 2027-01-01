# @mj-biz-apps/voting-ng

## 7.2.0

### Patch Changes

- @mj-biz-apps/voting-ng-widgets@7.2.0
- @mj-biz-apps/voting-engine-base@7.2.0
- @mj-biz-apps/voting-entities@7.2.0

## 7.1.0

### Patch Changes

- 396dd14: Replace the `window.open` + `document.write` report printer in `PrintReport` with a hidden same-origin `<iframe srcdoc>` helper (with `script-src 'none'` CSP and `afterprint` + fallback timeout cleanup) for desktop/Electron compatibility.
- Updated dependencies [6e5a76b]
  - @mj-biz-apps/voting-entities@7.1.0
  - @mj-biz-apps/voting-ng-widgets@7.1.0
  - @mj-biz-apps/voting-engine-base@7.1.0

## 7.0.0

### Major Changes

- 115ef82: Adopt OpenApp LTS release lines and cut the 6.2 release line (`lts/6.2`, MJ 6.2.1), moving bizapps-voting out of `0.x` to `1.0.0`.
- 0406b02: Release v7.0.0 for MemberJunction 6.3 (`6.3.0-edge.4`) directly from `next` with updated v7.x BizApps Common dependencies.

### Minor Changes

- 95aa10e: Set `BizApps Voting` application to `DefaultForNewUser: false` and `DefaultSequence: 470`.
- 2c21b9d: Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): implement Tier-2 VotingRecordAccessProjector (IRecordAccessProjector + ReconcileAll + CheckDrift) enforcing roll-freeze, ballot secrecy (Open vs Secret/Confidential), certification, and results-timing/audience isolation; ship dual-DB projection triggers, persisted ElectionAnchor.RecordUUID, atomic backfill, and Native/Native RLS filters exiting LegacyRowFilter cleanly.
- 9c980d5: Register the compiled `VotingActiveElectionsWidget` and `VotingTurnoutSummaryWidget` dashboard parts in `metadata/applications/.bizapps-voting-application.json` under `relatedEntities["MJ: Components"]` for central Part Gallery discovery and lazy loading.
- c81ad42: Add compiled pluggable dashboard widgets `VotingActiveElectionsWidgetComponent` (`VotingActiveElectionsWidget`) and `VotingTurnoutSummaryWidgetComponent` (`VotingTurnoutSummaryWidget`) registered under `BaseDashboardPart`, implementing `WidgetHostProps` and `WidgetDiscoveryMetadata`, composing `@memberjunction/ui-primitives-core/angular` (`mj-card`, `mj-stat-tile`, `mj-row`, `mj-badge`, `mj-icon`), exported from `packages/Angular/src/public-api.ts` and retained via `LoadBizAppsVotingClient()`.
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

- 4b672f8: Harden `VotingEngineBase` with active `ProviderToUse` routing, automatic user-switch invalidation, `InvalidateCache()`, and `CanRead` entity permission gating; collapse unbatched `RunView` waterfalls and N+1 loops across Angular, AngularWidgets, CoreEntitiesServer, and Server into batched `rv.RunViews([...])` calls; and document the 5-Rule BizApps Performance & Caching Standard in `CLAUDE.md` and `AGENTS.md`.
- 8fab636: Fix mobile responsive layouts across Voting Angular components and widgets so tables scroll cleanly inside `.table-wrap` containers, multi-column CSS grids clamp minimum track widths with `min(..., 100%)` and `min-width: 0`, flex toolbars/rows wrap gracefully, long receipt codes and URLs break without overflowing, and `<mj-ballot>` Shadow DOM inputs stay bounded inside their cards on narrow (`390×844`) viewports with zero desktop regressions.
- 4f7da00: Adopt `@memberjunction/ui-primitives-core/angular` primitives (`mj-surface`, `mj-card`, `mj-stat-tile`, `mj-badge`, `mj-row`, `mj-icon`) across `StatusChipComponent`, `ContestOutcomeComponent`, and the elections dashboard, overview, and turnout shells with bare frameless page-level wrappers (`Level="bare"`, `[Frameless]="true"`, `Padding="none"`), declare `@memberjunction/ui-primitives-core` and `@memberjunction/ng-dashboard-viewer` caret pins in `packages/Angular/package.json`, add Vitest component/primitive specs, and update `packages/Angular/README.md`.
- Updated dependencies [b7e5e97]
- Updated dependencies [525c22c]
- Updated dependencies [ba79d9b]
- Updated dependencies [e626fdc]
- Updated dependencies [4b672f8]
- Updated dependencies [2c21b9d]
- Updated dependencies [115ef82]
- Updated dependencies [0406b02]
- Updated dependencies [8fab636]
- Updated dependencies [975e02e]
- Updated dependencies [463cba3]
- Updated dependencies [8b354e1]
  - @mj-biz-apps/voting-entities@7.0.0
  - @mj-biz-apps/voting-engine-base@7.0.0
  - @mj-biz-apps/voting-ng-widgets@7.0.0
