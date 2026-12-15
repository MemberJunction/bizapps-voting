# README & Showcase Screenshots Playbook (BizApps Voting)

This playbook documents the repeatable workflow for regenerating the More Cheese (International Cheese Federation — ICF) marketing screenshots in `docs/images/readme/` for `README.md` and `docs/SHOWCASE_GUIDE.md`.

## Prerequisites

1. **Isolated MemberJunction host running**:
   - `MJAPI` serving on `http://localhost:4135` with a 32-byte base64 `VOTING_SELECTIONS_KEY` configured in `.env`, backed by SQL Server with MJ Core, `bizapps-common`, and `bizapps-voting` migrations + metadata applied.
   - `MJExplorer` serving on `http://localhost:4205` with local presenter dev-auth set to `claire.dubois@morecheese.org` (*Claire Dubois*, Managing Director & Voting Administrator, ICF).
2. **`playwright-cli` installed**: `npm i -g @playwright/cli`.
3. **Active LLM provider key** in `MJAPI`'s `.env` for Shot 07 (Chief of Staff live Voting briefing).

## Exact Two-Command Refresh Workflow

```bash
# 1. Seed (or re-seed idempotently) the public-safe More Cheese (ICF) Voting dataset
pnpm run seed:showcase

# 2. Capture all 7 HiDPI (1440x900 @2x) screenshots with zero-console-error assertions
pnpm run screenshots:refresh
```

### Targeting Specific Shots

```bash
node scripts/capture-readme-screenshots.mjs --url http://localhost:4205 --only 1,4,6,7
```

## Curated 7-Shot Catalog

| # | File | Surface Shown |
|---|---|---|
| 01 | `docs/images/readme/01-voting-elections-dashboard.png` | Elections Command Center — `Open`, `Certified`, and `Draft` ICF elections across Secret & Confidential modes |
| 02 | `docs/images/readme/02-election-detail-and-turnout.png` | Election Detail — lifecycle controls, frozen cryptographic `Roll Hash`, secrecy/assurance metadata, and contests |
| 03 | `docs/images/readme/03-my-ballot-interactive-voting.png` | My Ballot — interactive secret-by-construction voting booth for `Claire Dubois` (Plurality + Approval contests) |
| 04 | `docs/images/readme/04-results-and-certification.png` | Results & Certification — certified Two-Thirds supermajority referendum results & Inspector certification record |
| 05 | `docs/images/readme/05-election-types-catalog.png` | Election Types Catalog — metadata-driven election types, tally methods, eligibility sources, and sign-in methods |
| 06 | `docs/images/readme/06-voting-settings-governance.png` | Voting Settings — assurance tiers, credential methods, and host-level governance configuration |
| 07 | `docs/images/readme/07-chief-of-staff-voting-copilot.png` | Chief of Staff AI Voting Copilot — live grounded ICF election status & referendum outcome briefing |

## Visual Quality Gate & Live Integration Verification

Inspect every PNG visually (`< 500 KB`, `0` console errors, zero `undefined`, raw UUID leaks, or temporary smoke rows) and run:

```bash
pnpm run test:integration:live
```
