---
"@mj-biz-apps/voting-ng": minor
---

Add compiled pluggable dashboard widgets `VotingActiveElectionsWidgetComponent` (`VotingActiveElectionsWidget`) and `VotingTurnoutSummaryWidgetComponent` (`VotingTurnoutSummaryWidget`) registered under `BaseDashboardPart`, implementing `WidgetHostProps` and `WidgetDiscoveryMetadata`, composing `@memberjunction/ui-primitives-core/angular` (`mj-card`, `mj-stat-tile`, `mj-row`, `mj-badge`, `mj-icon`), exported from `packages/Angular/src/public-api.ts`, retained via `LoadBizAppsVotingClient()`, and covered by strict-typed Vitest widget specs without `unknown` casts.
