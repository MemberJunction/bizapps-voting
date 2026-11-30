---
"@mj-biz-apps/voting-ng": patch
---

Adopt `@memberjunction/ui-primitives-core/angular` primitives (`mj-surface`, `mj-card`, `mj-stat-tile`, `mj-badge`, `mj-row`, `mj-icon`) across `StatusChipComponent`, `ContestOutcomeComponent`, and the elections dashboard, overview, and turnout shells with bare frameless page-level wrappers (`Level="bare"`, `[Frameless]="true"`, `Padding="none"`), declare `@memberjunction/ui-primitives-core` and `@memberjunction/ng-dashboard-viewer` caret pins in `packages/Angular/package.json`, add Vitest component/primitive specs, and update `packages/Angular/README.md`.
