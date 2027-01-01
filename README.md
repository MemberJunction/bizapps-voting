<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/MemberJunction/MJ/raw/main/MJ_logo_dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/MemberJunction/MJ/raw/main/MJ_logo.webp">
    <img alt="MemberJunction" src="https://github.com/MemberJunction/MJ/raw/main/MJ_logo.webp" width="220">
  </picture>
</p>

<h1 align="center">MemberJunction BizApps Voting</h1>

<p align="center">
  <strong>Secret-by-construction elections, board motions, referenda, and standards ballots — server-authoritative, cryptographically encrypted, and embeddable anywhere.</strong>
</p>

<p align="center">
  <img alt="MemberJunction Open App" src="https://img.shields.io/badge/MemberJunction-Open%20App-264FAF">
  <img alt="Secrecy: Secret by Construction" src="https://img.shields.io/badge/secrecy-AES--256--GCM%20%2B%20Shamir%20k--of--n-0d9488">
  <img alt="Remote Operations" src="https://img.shields.io/badge/API-30%20Remote%20Operations-2563eb">
  <img alt="License: BUSL-1.1" src="https://img.shields.io/badge/license-BUSL--1.1-475569">
</p>

<p align="center">
  <a href="#why-bizapps-voting">Why</a> &middot;
  <a href="#feature-tour">Feature Tour</a> &middot;
  <a href="#secret-by-construction-architecture">Secret by Construction</a> &middot;
  <a href="#get-started">Get Started</a> &middot;
  <a href="docs/SHOWCASE_GUIDE.md"><strong>Showcase Guide</strong></a> &middot;
  <a href="#documentation">Docs</a>
</p>

---

![BizApps Voting Elections Command Center — International Cheese Federation Elections](docs/images/readme/01-voting-elections-dashboard.png)

> **Want the complete functional, cryptographic, and AI walkthrough?** Read the public **[International Cheese Federation (ICF) Showcase Guide (`docs/SHOWCASE_GUIDE.md`)](docs/SHOWCASE_GUIDE.md)** — covering Open, Confidential, and Secret elections, AES-256-GCM ballot-box isolation, multi-persona GraphQL RLS proofs, cryptographic receipt verification, and live Chief of Staff prompts.

---

## Why BizApps Voting

Organizations run high-stakes votes in many shapes: a board adopts a motion, members elect directors, a federation ratifies a charter amendment, or a technical committee ballots an international standard. Every one of those votes demands the same four guarantees: **only eligible people vote, each votes once, nobody can see how another person voted in a secret ballot, and every tally can be independently reconciled and certified.**

**MemberJunction BizApps Voting** delivers one server-authoritative voting engine (schema `__mj_BizAppsVoting`) across every application on your MemberJunction host:

- **Server-authoritative Remote Operations:** Eligibility freezing, ballot casting, CSPRNG tally shuffling, and inspector certification execute exclusively in server engines behind 30 typed [Remote Operations](https://github.com/MemberJunction/MJ/blob/next/guides/REMOTE_OPERATIONS_GUIDE.md).
- **Secret by construction, not merely by UI permission:** *Who voted* (`Participation`) and *what was voted* (`CastBallot`) live in separate tables with zero foreign key, zero timestamp columns (`TrackRecordChanges = false`), random clustered `NEWID()` primary keys, AES-256-GCM / Shamir k-of-n RSA-3072 ciphertext, and a closed ballot-box API restricted strictly to the `Voting Ballot Engine` system role.
- **Metadata-driven & embeddable:** Election types (`Motion`, `Board Election`, `Referendum`, `Charter/Bylaw Amendment`, `Ratification`, `Poll`, `Standards Ballot`), tally methods (`Plurality`, `Majority` with thresholds, `Approval`, `IRV`, `STV`), eligibility sources, and sign-in methods are plug-in metadata rows — and any portal can embed `<mj-ballot>` directly via the `/vote` pre-auth edge.

---

## Feature Tour

All screenshots below are captured directly from a live MemberJunction Explorer instance seeded with our public-safe **International Cheese Federation (ICF)** showcase dataset (`pnpm run seed:showcase`).

### 1. Election Lifecycle, Cryptographic Roll Hash & Contests

Administrators manage the full election lifecycle (`Draft` -> `Roll Frozen` -> `Open` -> `Closed` -> `Tallied` -> `Certified`) from one workspace — inspecting secrecy mode (`Secret` / `Confidential` / `Open`), assurance tier (`Standard` / `HighAssurance`), the immutable SHA-256 `Roll Hash`, and multi-contest rules (`Plurality`, `Approval`, `Majority`, `IRV`, `STV`).

![Election Detail & Live Turnout — Contests, Frozen Roll Hash and Lifecycle Controls](docs/images/readme/02-election-detail-and-turnout.png)

### 2. My Ballot — Interactive Secret Voting Booth

Eligible members cast votes inside MemberJunction Explorer (or any external portal embedding `<mj-ballot>`). The booth clearly communicates secrecy guarantees, enforces min/max selection rules and abstention options per contest, validates the ballot-style hash on submission, and issues a tamper-evident **cryptographic receipt code** (e.g., `GZX5-MYT6-VMVY-ETKN-6HPD`).

![My Ballot — Interactive Secret-by-Construction Voting Booth](docs/images/readme/03-my-ballot-interactive-voting.png)

### 3. Results, Threshold Evaluation & Inspector Certification

After an election closes, administrators execute the CSPRNG-shuffled tally and **Election Inspectors** reconcile cast ballots against the frozen poll book to publish official certified results — complete with threshold verification (such as the ICF Cave Accreditation Referendum passing a Two-Thirds supermajority at `5 Yes / 1 No = 83.3%`).

![Results & Certification — Certified Two-Thirds Supermajority Referendum Tally](docs/images/readme/04-results-and-certification.png)

### 4. Metadata-Driven Election Types & Pluggable Tally Methods

Every election type, tally algorithm, eligibility source, and voter credential method is registered as metadata with optional custom server & UI drivers — letting organizations add bespoke ballots without forking the voting engine.

![Election Types Catalog — Metadata-Driven Secrecy Modes and Pluggable Drivers](docs/images/readme/05-election-types-catalog.png)

### 5. Voting Governance & Host Settings

Administrators review assurance tier readiness, credential methods, ballot distribution defaults, and governance guardrails from the centralized Settings console.

![Voting Settings — Assurance Tiers and Host Governance Configuration](docs/images/readme/06-voting-settings-governance.png)

### 6. Chief of Staff AI Voting Copilot

BizApps Voting ships a first-class **`Voting`** Chief of Staff skill (`metadata/chief-of-staff-skills/`). Administrators and members ask natural-language questions in MJ Chat and receive grounded, role-scoped election status, turnout, and certified referendum briefings — while ballot-box secrets remain cryptographically off-limits to AI agents.

![Chief of Staff AI Voting Copilot — Live Grounded ICF Elections Briefing](docs/images/readme/07-chief-of-staff-voting-copilot.png)

---

## Secret-by-Construction Architecture

```mermaid
sequenceDiagram
  participant Voter as Explorer or mj-ballot
  participant Op as Voting.CastBallot
  participant Engine as CastEngine (System Principal)
  participant DB as SQL Server (Single Transaction)

  Voter->>Op: Selections and BallotStyleHash
  Op->>Op: Authorize Voter Against Frozen Roll
  Op->>Engine: Cast(Election, Voter, Submission)
  Engine->>Engine: Verify Window, Hash, Rules, AES-256-GCM Encrypt
  Engine->>DB: INSERT Participation (UNIQUE Election and Voter)
  Engine->>DB: INSERT CastBallot (Random NEWID, Ciphertext, No Voter, No Timestamp)
  Engine->>DB: INSERT BallotAttribution (Open or Confidential Only)
  DB-->>Engine: Atomic Commit or Already Voted Refusal
  Engine-->>Voter: Cryptographic Receipt Code
```

### Side-Channel Defenses Verified in Code & Tests

| Threat / Side Channel | Enforced Control |
|---|---|
| **Timestamp correlation** | `TrackRecordChanges = false` on `CastBallot`, `BallotSelection`, and `ContestRunningTally`; no `__mj_CreatedAt` / `__mj_UpdatedAt` columns exist on `CastBallot`. |
| **Insert-order correlation** | Random `NEWID()` clustered primary keys distribute physical rows randomly on disk; ballots are CSPRNG-shuffled before decryption at tally time. |
| **Ballot-box table reads** | `CastBallot` and `BallotSelection` carry `AutoAddPermissions: false`; only the system-held `Voting Ballot Engine` role can read/write them. No human user, admin, inspector, or AI agent can read raw ballots over GraphQL. |
| **Double voting** | Unique `(ElectionID, EligibleVoterID)` constraint on `Participation` committed atomically in the same transaction as `CastBallot`. |
| **Ciphertext at rest** | Tier A (`Standard`): AES-256-GCM under 32-byte `VOTING_SELECTIONS_KEY` (`v1:a:...`). Tier B (`HighAssurance`): per-election RSA-3072 key pair split k-of-n via Shamir Secret Sharing among named trustees (`v1:b:...`). |

---

## Get Started

### Install on a MemberJunction Host

```bash
mj app install https://github.com/MemberJunction/bizapps-voting
```

Configure a 32-byte base64 encryption key in your `MJAPI` `.env`:

```bash
VOTING_SELECTIONS_KEY=$(openssl rand -base64 32)
```

### Develop, Seed & Test Locally

```bash
# Build all packages & run unit tests across Entities, Actions, Server & Angular
pnpm run build
pnpm test

# Apply database migrations & push metadata during development
pnpm run mj:migrate
pnpm run mj:push

# Seed the public-safe More Cheese (ICF) Voting showcase dataset (100% idempotent)
pnpm run seed:showcase

# Run live end-to-end Secret lifecycle, 3-persona GraphQL RLS & Chief of Staff suite
pnpm run test:integration:live

# Refresh all 7 HiDPI README & Showcase Guide screenshots (requires running MJExplorer)
pnpm run screenshots:refresh
```

---

## Packages

| Package | Responsibility |
|---|---|
| `@mj-biz-apps/voting-entities` | Generated entities, 30 typed Remote Operations, tally algorithms (`Plurality`, `Majority`, `Approval`, `IRV`, `STV`), and receipt contracts |
| `@mj-biz-apps/voting-engine-base` | `VotingEngineBase` cached taxonomy engine for election types, tally methods, eligibility sources, and credential methods |
| `@mj-biz-apps/voting-core-entities-server` | Server entity subclasses enforcing `BallotBoxWriteGuard` and `TallyWriteGuard` invariants |
| `@mj-biz-apps/voting-actions` | AI-callable Voting actions (`Get Turnout`, `Get Election Results`, `Tally Election`, etc.) |
| `@mj-biz-apps/voting-server` | Server engines (`ElectionAdministrationEngine`, `CastEngine`, `TallyEngine`, `CertificationEngine`), `/vote` `BallotEdgeExtension`, scheduled jobs, and resolvers |
| `@mj-biz-apps/voting-ng-widgets` | Reusable Angular voting widgets and embeddable `<mj-ballot>` custom element |
| `@mj-biz-apps/voting-ng` | MJ Explorer BizApps Voting application shell and resource views |

---

## Documentation

| Document | Description |
|---|---|
| **[Built-In Views (`docs/BUILT_IN_VIEWS.md`)](docs/BUILT_IN_VIEWS.md)** | Out-of-the-box Data Explorer views (Calendar, Master-Detail Operations, Turnout Pivot, Comment Review Queue, Audit Feed) with stable View IDs and governance controls |
| **[Unified Inbox Notifications (`docs/NOTIFICATIONS.md`)](docs/NOTIFICATIONS.md)** | Edge 10 Unified Inbox notification types, internal MJ voter vs. external `CommunicationEngine` routing, Ballot Anonymity Invariant, and `ActionCompletedAt` hooks |
| **[Showcase Guide (`docs/SHOWCASE_GUIDE.md`)](docs/SHOWCASE_GUIDE.md)** | Full International Cheese Federation (ICF) walkthrough covering elections, secrecy proofs, RLS & AI prompts |
| **[Screenshot Refresh Playbook (`docs/README_SCREENSHOTS_PLAYBOOK.md`)](docs/README_SCREENSHOTS_PLAYBOOK.md)** | Exact two-command Playwright HiDPI refresh workflow & quality checklist |
| **[Known Limitations (`docs/voting/known-limitations.md`)](docs/voting/known-limitations.md)** | Current implementation boundaries and roadmap (including Tier C Verifiable / ElectionGuard) |
| **[Development Guide (`CLAUDE.md`)](CLAUDE.md)** | Workspace linking, metadata conventions, and 5-rule performance/caching standards |
