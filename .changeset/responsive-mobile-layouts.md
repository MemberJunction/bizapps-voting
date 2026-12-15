---
"@mj-biz-apps/voting-ng": patch
"@mj-biz-apps/voting-ng-widgets": patch
---

Fix mobile responsive layouts across Voting Angular components and widgets so tables scroll cleanly inside `.table-wrap` containers, multi-column CSS grids clamp minimum track widths with `min(..., 100%)` and `min-width: 0`, flex toolbars/rows wrap gracefully, long receipt codes and URLs break without overflowing, and `<mj-ballot>` Shadow DOM inputs stay bounded inside their cards on narrow (`390×844`) viewports with zero desktop regressions.
