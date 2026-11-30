# @mj-biz-apps/voting-ng

The Explorer UI (layer L3) for BizApps Voting, plus the generated entity forms. `LoadBizAppsVotingClient()` is the client
`startupExport` named in `mj-app.json`; it keeps every `@RegisterClass` alive.

## Dashboards

They are the nav items of the **BizApps Voting** application (`metadata/applications`); each is a resource component
registered under the `DriverClass` shown.

| Nav item | `DriverClass` | What it does |
|---|---|---|
| Elections | `VotingElectionsResource` | List, creation wizard (Type, Details, Contests & options, Eligibility, Linked records, Review) and per-election tabs: Overview (open/close/cancel, open/close nominations, nominations panel with approve/reject), Roll (freeze, amend, challenge, proxies panel with accept/reject), Credentials (issue emailed links, issuance log, offline credentials panel: control numbers and PINs shown once, Copy/Download CSV), Turnout (counts only, refreshes every 30 s while Open), Close & Tally (close, tally with optional seed), Certification |
| My Ballot | `VotingBallotResource` | The signed-in user's ballot via `GetMyBallot` / `CastBallot` / `GetResults`; lists open elections without `?electionId=` |
| Election Types | `VotingElectionTypesResource` | Read-only catalog of types (with resolved defaults), tally methods, eligibility sources, sign-in methods |
| Results & Certification | `VotingResultsResource` | Results for administrators and inspectors, certify, printable report, receipt verification |
| Settings | `VotingSettingsResource` | Ballot distributions (create, edit, retire; allowed origins, methods, host public key), embed snippets, credential issuance |

Tabs and wizard steps are assembled through `@mj-biz-apps/voting-ng-widgets` so election types and other apps can add to
them. Tier B elections get a Trustees tab (key ceremony, one-time share display) and trustees submit shares on the
Trustee Share page; the Paper ballots tab enters paper, in-person and proxy ballots by control number; Results &
Certification resolves standards-ballot comments. Dashboards call the server only through Remote Operations (`VotingApiService`) and entity forms.

## MJ UI Primitives Composition

Key presentational and dashboard shells compose `@memberjunction/ui-primitives-core/angular` with semantic `--mj-*` tokens, `ChangeDetectionStrategy.OnPush`, and FontAwesome 6 Free Solid (`fa-solid fa-*`) icons:

- **Status chip (`voting-status-chip`)** — renders `<mj-badge>` (`Variant="subtle"`, `Size="sm"`, `[Pill]="true"`) with semantic tone mapping (`warning` for `Draft`/`Closed`, `info` for `Nominations`/`Ready`/`Tallied`, `success` for `Open`/`Certified`, `error` for `Cancelled`).
- **Contest outcome (`voting-contest-outcome`)** — composes `<mj-card>` (`mjCardHeader` / `mjCardBody`), `<mj-badge>` for contest and per-option outcomes, `<mj-row>` for threshold, tally summary, running-view notice, and empty-option states, and `<mj-icon>` for crisp inline status/alert vector icons.
- **Elections dashboard & tabs (`VotingElectionsResource`, `OverviewTabComponent`, `TurnoutTabComponent`)** — wrap page-level dashboard and KPI containers in `<mj-surface Level="bare" [Frameless]="true" Padding="none">` so no extra outer card/border is added, render KPI metrics with `<mj-stat-tile>`, and structure section panels with `<mj-card>`, `<mj-badge>`, and `<mj-row>`.

Peer dependencies include `@memberjunction/ui-primitives-core` and `@memberjunction/ng-dashboard-viewer` (`^6.3.0-edge.1`).

## Pluggable Widgets

Compiled Angular dashboard widgets extend `BaseDashboardPart`, implement `WidgetHostProps`, expose static `WidgetDiscoveryMetadata`, and render with `@memberjunction/ui-primitives-core/angular` (`<mj-card>`, `<mj-stat-tile>`, `<mj-row>`, `<mj-badge>`, `<mj-icon>`) and semantic `--mj-*` tokens. Both are exported from `src/public-api.ts` and retained by `LoadBizAppsVotingClient()`.

| Widget Class | Registration Key (`BaseDashboardPart`) | Icon | Kind | Supported Surfaces | Default Span | Settings (`WidgetHostProps.userSettings`) |
|---|---|---|---|---|---|---|
| `VotingActiveElectionsWidgetComponent` | `VotingActiveElectionsWidget` | `fa-solid fa-check-to-slot` | `compiled-angular` | `home`, `dashboard`, `desktop-widget` | `6 × 2` | `maxItems` (1–20, default `6`), `includeUpcoming` (boolean, default `true`) |
| `VotingTurnoutSummaryWidgetComponent` | `VotingTurnoutSummaryWidget` | `fa-solid fa-chart-pie` | `compiled-angular` | `home`, `dashboard`, `mobile`, `tray` | `6 × 2` | `electionId` (UUID), `maxItems` (1–15, default `5`), `includeClosed` (boolean, default `true`) |

- **Data Loading**: Queries use `RunView.FromMetadataProvider(...)` with `ResultType: 'simple'`, explicit `Fields`, batched `RunViews` with chunked `ElectionID IN (...)` filters (zero N+1 queries), and `VotingEngineBase.Instance` O(1) lookups for election types.
- **Permission & Zero-Turnout Safety**: `VotingTurnoutSummaryWidgetComponent` checks `CanRead` on `MJ_BizApps_Voting: Eligible Voters` and `MJ_BizApps_Voting: Participations` before querying, degrading cleanly for ordinary members and guarding zero eligible/cast totals without `NaN`.

Layer rules: this package may use the Router and Explorer services; nothing below it imports it. See the
[UI layering guide](https://github.com/MemberJunction/MJ/blob/next/guides/UI_LAYERING_GUIDE.md).

```bash
pnpm run build      # from this directory, or: pnpm --filter @mj-biz-apps/voting-ng run build  (from the workspace root)
pnpm test
```

See [Operations reference](../../docs/voting/operations.md) and [Architecture](../../docs/voting/architecture.md).
