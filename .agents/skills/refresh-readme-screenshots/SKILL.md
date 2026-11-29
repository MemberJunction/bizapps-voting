---
name: refresh-readme-screenshots
description: Deterministically re-seed the public-safe More Cheese (ICF) BizApps Voting dataset and regenerate all 7 HiDPI marketing screenshots in docs/images/readme/ using playwright-cli with zero console errors.
---

# Refresh README & Showcase Screenshots (`bizapps-voting`)

Use this skill whenever Voting Explorer screens, ballot booths, results/certification views, election type catalogs, or Chief of Staff voting capabilities change and `docs/images/readme/01-*.png`..`07-*.png` need to be refreshed.

## Pre-Flight Checklist

1. Confirm `MJAPI` (`:4135`) and `MJExplorer` (`:4205`) are running with `MJ_DEV_AUTH_DEFAULT_EMAIL=claire.dubois@morecheese.org` (*Claire Dubois*, Managing Director, ICF) and a valid 32-byte base64 `VOTING_SELECTIONS_KEY`.
2. Confirm `playwright-cli` is available (`which playwright-cli`).
3. Keep all data 100% public-safe International Cheese Federation (`@morecheese.org`) personas and elections.

## Workflow

### Step 1: Seed the Showcase Dataset (Idempotent)

```bash
pnpm run seed:showcase
```

Seeds 4 ICF elections via the real Voting Remote Operations:
- `2026 ICF Executive Board & Guild Officer Election` (`Open`, `Secret` — 4/6 cast, Claire ready in My Ballot)
- `ICF Standards Motion: Adopt ICF-STD-202 Cut-Wedge Labeling` (`Open`, `Confidential` — 4/5 cast, live results)
- `2026 Alpine & Raw-Milk Cave Accreditation Referendum` (`Certified`, `Secret` — 6/6 cast, 5-1 Two-Thirds pass, Tallied & Certified)
- `2027 ICF Charter Amendment — Chapter Delegate Apportionment` (`Draft`, `Secret` — admin-only Draft proving RLS)

### Step 2: Capture All 7 HiDPI Screenshots

```bash
pnpm run screenshots:refresh
```

### Step 3: Mandatory Visual Inspection

Read every PNG in `docs/images/readme/` and confirm `< 500 KB`, `0` console errors, zero `undefined` or leftover smoke rows, and clean ICF (`@morecheese.org`) branding.

### Step 4: Verify Live Integration Suite

```bash
pnpm run test:integration:live
```

Confirm all 7 live checks (Secret lifecycle + double-vote refusal + AES-256-GCM ciphertext proof + clean teardown, 3-persona GraphQL wire RLS, and live-LLM Voting Chief of Staff briefing) pass.
