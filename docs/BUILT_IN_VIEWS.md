# Built-In Data Explorer Views — BizApps Voting

BizApps Voting ships **5 tenant-agnostic Layer 2 built-in `MJ: User Views`** out of the box so election administrators, inspectors, standards editors, and auditors can schedule elections, inspect multi-contest configurations, analyze turnout and outcomes, moderate ballot comments, and trace audit events directly in **MemberJunction Data Explorer**.

> For the 3-layer built-in views architecture, ownership contract, security model, and authoring standard, see the MemberJunction Core guide: **[`guides/BUILT_IN_VIEWS_GUIDE.md`](https://github.com/MemberJunction/MJ/blob/next/guides/BUILT_IN_VIEWS_GUIDE.md)**.

---

## Voting Workflows Covered

1. **Election Scheduling (`MJ_BizApps_Voting: Elections`)** — Track upcoming, open, closed, and certified voting windows on an interactive month `Calendar` (`OpensAt` → `ClosesAt`), color-coded by election `Status`, with instant switch to tabular details.
2. **Election Operations & 3-Tier Drill-Down (`MJ_BizApps_Voting: Elections`)** — Manage every election from one Master-Detail `Grid` expanding into `Contests → (Contest Options, Contest Results, Ballot Comments)`, `Ballot Distributions`, `Certifications`, `Eligible Roll`, and an embedded `Audit Events` timeline.
3. **Turnout & Outcome Analysis (`MJ_BizApps_Voting: Contest Results`)** — Compare `VotesCast`, `EligibleCount`, `BallotsCounted`, and `Abstentions` across `Contest × Outcome` in a data-bar `Pivot` matrix, or flip to `Grid` to expand each contest result into per-option tallies (`Contest Option Results`).
4. **Standards Ballot Comment Moderation (`MJ_BizApps_Voting: Ballot Comments`)** — Triage `Technical`, `Editorial`, and `General` ballot comments in a Master-Detail review queue expanding directly into `Comment Resolutions`, or switch to a chronological `Timeline` feed.
5. **Lifecycle Audit Trail (`MJ_BizApps_Voting: Election Audit Events`)** — Review a day-segmented chronological `Timeline` of roll freezes, openings, closings, tallies, and inspector certifications across all elections.

> **Secret-by-Construction Guarantee:** None of the built-in views query the closed ballot-box tables (`Cast Ballots` or `Ballot Selections`). Raw ballot ciphertexts remain restricted strictly to the system-held `Voting Ballot Engine` role.

---

## Built-In Views Catalog

Declarative metadata lives in [`metadata/user-views/.builtin-views.json`](../metadata/user-views/.builtin-views.json) with paired `UI`-role read-only permissions in [`metadata/resource-permissions/.builtin-views-permissions.json`](../metadata/resource-permissions/.builtin-views-permissions.json).

| # | Entity | View Name | Primary Modality | Key Capabilities | Stable View ID | Deep Link |
|---|---|---|---|---|---|---|
| 1 | `MJ_BizApps_Voting: Elections` | **Elections — Governance Voting Calendar** | `Calendar` (+ `Grid`) | Month calendar spanning `OpensAt`..`ClosesAt`, `Status` coloring, mini-month picker, plus status-badged `Grid` switch | `6B6551DC-8FCF-4BB4-AF9E-BE9F44535D31` | `/app/data-explorer/Data?entity=MJ_BizApps_Voting%3A%20Elections&viewId=6B6551DC-8FCF-4BB4-AF9E-BE9F44535D31` |
| 2 | `MJ_BizApps_Voting: Elections` | **Elections — Operations & Contests Console** | `Grid` | Status & secrecy badges, sticky count footer, 3-tier Master-Detail (`Election Summary`, `Contests → Options / Results / Comments`, `Ballot Distributions`, `Certifications`, `Eligible Roll`, `Audit Events` Timeline) | `D3F1F583-1C22-4CA1-BC29-E103C10AF3F8` | `/app/data-explorer/Data?entity=MJ_BizApps_Voting%3A%20Elections&viewId=D3F1F583-1C22-4CA1-BC29-E103C10AF3F8` |
| 3 | `MJ_BizApps_Voting: Contest Results` | **Contest Results — Turnout & Outcome Matrix** | `Pivot` (+ `Grid`) | `Contest × Outcome` data-bar Pivot (`distinct-columns`, `check-warn-x` icons) over `VotesCast`, `EligibleCount`, `BallotsCounted`, `Abstentions`, plus `Grid` Master-Detail into `Contest Option Results` | `0559E96B-2067-4B5C-BDCB-90E60F91BB89` | `/app/data-explorer/Data?entity=MJ_BizApps_Voting%3A%20Contest%20Results&viewId=0559E96B-2067-4B5C-BDCB-90E60F91BB89` |
| 4 | `MJ_BizApps_Voting: Ballot Comments` | **Ballot Comments — Standards Review Queue** | `Grid` (+ `Timeline`) | `Technical`/`Editorial`/`General` badges, Master-Detail (`Comment Detail` + `Comment Resolutions`), plus chronological `Timeline` switch | `49B033F6-BF41-48DB-A1B3-FC4E4D814C34` | `/app/data-explorer/Data?entity=MJ_BizApps_Voting%3A%20Ballot%20Comments&viewId=49B033F6-BF41-48DB-A1B3-FC4E4D814C34` |
| 5 | `MJ_BizApps_Voting: Election Audit Events` | **Election Audit Events — Governance Audit Feed** | `Timeline` | Vertical chronological `Timeline` feed (`OccurredAt`, colored by `EventType`, segmented by day) with tabular audit `GridState` | `80D2B194-B24F-4564-99BB-1428608380F1` | `/app/data-explorer/Data?entity=MJ_BizApps_Voting%3A%20Election%20Audit%20Events&viewId=80D2B194-B24F-4564-99BB-1428608380F1` |

---

## Security, Administration & Customization

- **Three-Layer Security:** All built-in views are owned by the platform `System` user (`not.set@nowhere.com`) and granted `View` permission to the `UI` role. Entity permissions (`CanRead`), field-level security (FLS), and Voting row-level security policies always apply per signed-in user; restricted Master-Detail tabs fail closed automatically.
- **Hide a View Globally:** Administrators (`User.Type = 'Owner'`) can open **Data Explorer → Configure View → Properties** and set **`IsShared = false`** to hide any built-in view for all non-owner users without deleting the record.
- **Restrict to Specific Roles:** Open **Configure View → Sharing** (`MJ: Resource Permissions`), remove the `UI` role grant, and assign `View` to specific operational roles (such as election administrators or inspectors).
- **Customize Upgrade-Safely (`Save As`):** Open any built-in view and click **Save As** to save a customized team copy without risking resets during future release metadata syncs.
