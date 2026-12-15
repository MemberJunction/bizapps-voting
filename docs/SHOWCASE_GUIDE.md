# BizApps Voting — International Cheese Federation (ICF) Showcase Guide

This public walkthrough demonstrates **MemberJunction BizApps Voting** end-to-end using the **International Cheese Federation (ICF)** (*More Cheese*) showcase world. Every election, voter roll, encrypted ballot, cryptographic receipt, certification record, and Chief of Staff prompt below is seeded idempotently via `pnpm run seed:showcase` and verified live against MJAPI via `pnpm run test:integration:live`.

---

## 1. Cast of ICF Personas & Role Isolation

BizApps Voting separates election administration, independent inspection, ordinary voting, and system-only ballot-box custody across distinct MemberJunction roles enforced by SQL row-level security and server Remote Operations:

| Persona | Email | MemberJunction Roles | Visibility & Capabilities |
|---|---|---|---|
| **Claire Dubois** *(Presenter)* | `claire.dubois@morecheese.org` | `Voting Administrator`, `Election Inspector`, `UI` | Creates/freezes/opens/closes/tallies elections, sees `Draft` elections, and votes as an eligible member — **still cannot read raw `Cast Ballots` over GraphQL**. |
| **Bianca Fonseca** | `bianca.fonseca@morecheese.org` | `Election Inspector`, `UI` | Inspects frozen turnout, reconciles counts, and signs official `Election Certifications` without holding `Voting Administrator`; cannot access raw `Cast Ballots`. |
| **Marco Bellini**, **Haruto Yamamoto**, **Astrid Lindqvist**, **Lucas Moreau**, **Sofia Morales** | `*@morecheese.org` | `UI` (ordinary member voters) | See only frozen `Open` / `Closed` / `Tallied` / `Certified` elections; **0** `Draft` elections visible; cast one ballot per election and verify their own receipt code. |
| **System Principal** | *(internal server engine)* | `Voting Ballot Engine` | Exclusive holder of read/create/update permissions on `CastBallot` and `BallotSelection` (never assigned to any human user or API key). |

---

## 2. Four ICF Elections Across Every Lifecycle State & Secrecy Mode

`pnpm run seed:showcase` executes the real server Remote Operations (`Voting.CreateElection`, `Voting.FreezeRoll`, `Voting.OpenElection`, `Voting.GetMyBallot`, `Voting.CastBallot`, `Voting.CloseElection`, `Voting.Tally`, `Voting.Certify`) to create four realistic federation votes:

| Election | Type | Secrecy Mode | Status | Turnout & Purpose |
|---|---|---|---|---|
| **2026 ICF Executive Board & Guild Officer Election** | `Board Election` | `Secret` | `Open` | 2 contests (Chair via Plurality; 2 Technical Standards Directors via Approval). 4/6 cast — **`Claire Dubois` intentionally unvoted** so **My Ballot** displays a live interactive booth! |
| **ICF Standards Motion: Adopt ICF-STD-202 Cut-Wedge Labeling** | `Motion` | `Confidential` | `Open` | Majority motion with `ResultsTiming = Live` and active roll call; 4/5 cast (3 Aye, 1 Nay) including Claire's verified receipt. |
| **2026 Alpine & Raw-Milk Cave Accreditation Referendum** | `Referendum` | `Secret` | `Certified` | Two-Thirds supermajority question; 6/6 cast (`5 Yes / 1 No = 83.3%`, Passed!), closed, CSPRNG-shuffled tally completed, and certified by Inspector `Bianca Fonseca`. |
| **2027 ICF Charter Amendment — Chapter Delegate Apportionment** | `Charter/Bylaw Amendment` | `Secret` | `Draft` | Unfrozen draft amendment visible only to `Voting Administrator` (`Claire Dubois`), proving Draft RLS isolation against ordinary member `Lucas Moreau`. |

![Voting Elections Command Center — Four ICF Elections Across Open, Certified & Draft](./images/readme/01-voting-elections-dashboard.png)

---

## 3. Lifecycle Controls, Frozen Roll Hash & Interactive Secret Ballot

Opening **`2026 ICF Executive Board & Guild Officer Election`** displays the election's cryptographic `Roll Hash`, `Secret` secrecy mode, `Standard` assurance tier, `AfterClose` results embargo, and contest definitions (`Chair of the International Cheese Federation` + `Technical Standards Directors`).

![Election Detail & Cryptographic Roll Hash](./images/readme/02-election-detail-and-turnout.png)

Switching to **My Ballot** presents Claire Dubois's live interactive ballot for the open Board Election — explicitly explaining that her choices are stored separately from her identity and cannot be traced back to her.

![My Ballot — Interactive Secret Voting Booth](./images/readme/03-my-ballot-interactive-voting.png)

---

## 4. Certified Results, Metadata-Driven Types & Governance Settings

### Certified Two-Thirds Referendum Results

Under **Results & Certification**, the **`2026 Alpine & Raw-Milk Cave Accreditation Referendum`** displays its official certified tally (`5 Yes / 1 No`, `83.3%` passing the `66.7%` Two-Thirds threshold) alongside the Election Inspector's reconciliation note.

![Results & Certification — Certified Referendum Outcome](./images/readme/04-results-and-certification.png)

### Plug-In Election Types & Governance Settings

**Election Types** showcases all metadata-driven election types, 5 tally methods (`Plurality`, `Majority`, `Approval`, `IRV`, `STV`), eligibility sources, and voter sign-in methods, while **Settings** governs assurance tiers and host-wide defaults.

![Election Types Catalog](./images/readme/05-election-types-catalog.png)

![Voting Governance Settings](./images/readme/06-voting-settings-governance.png)

---

## 5. Chief of Staff AI Voting Copilot

BizApps Voting registers the **`Voting`** skill on MemberJunction's Chief of Staff (`Sage`), binding typed read actions (`MJ_BizApps_Voting: Get Turnout`, `MJ_BizApps_Voting: Get Election Results`, `Get Records`, `Get Record`). Try these live prompts in `/app/chat` as `Claire Dubois`:

- **Portfolio & Certification Audit (Read-Only):**
  > *"Using the Voting skill, list the current ICF elections with their statuses (Open, Certified, or Draft) and report whether the 2026 Alpine & Raw-Milk Cave Accreditation Referendum passed. Do not modify any records."*
- **Turnout Monitoring:**
  > *"What is the current voter turnout on the 2026 ICF Executive Board & Guild Officer Election, and how many eligible voters have not yet cast a ballot?"*

![Chief of Staff AI Voting Copilot — Live Grounded ICF Briefing](./images/readme/07-chief-of-staff-voting-copilot.png)

---

## 6. Live Integration & Cryptographic Proof Matrix

Run `pnpm run test:integration:live` against your local `MJAPI` (`http://localhost:4135`) to execute all **7 live verification checks**:

| Check | Pillar | What Is Proven Live |
|---|---|---|
| **L1** | Secret Lifecycle | Runs `CreateElection -> FreezeRoll -> OpenElection -> GetMyBallot -> CastBallot -> Double-Vote Refusal -> CloseElection -> Tally -> Certify -> VerifyReceipt` end-to-end. |
| **L2** | Secret-by-Construction | Asserts `0` `BallotAttribution` rows exist for the Secret election, `CastBallot.Selections` is `v1:a:` AES-256-GCM ciphertext, and ordinary voters are blocked from reading `Cast Ballots` over GraphQL. |
| **L3** | Clean Teardown | Removes every temporary smoke election record in FK order, leaving only the 4 ICF showcase elections. |
| **R1** | GraphQL Wire RLS — Admin | `Claire Dubois` (`Voting Administrator`) sees all 4 ICF elections including the `Draft` Charter Amendment. |
| **R2** | GraphQL Wire RLS — Voter | `Lucas Moreau` (`UI` only) sees `Open` & `Certified` elections, **0** `Draft` elections, and **0** `Cast Ballots`. |
| **R3** | GraphQL Wire RLS — Inspector | `Bianca Fonseca` (`Election Inspector`) reads `Election Certifications` while `Cast Ballots` stays closed. |
| **AI1** | Live-LLM Chief of Staff | Executes real `RunAIAgent` against the `Voting` skill and verifies grounded ICF election statuses & referendum outcome with **0** mutations. |

---

## 7. Reproducing This Showcase

```bash
pnpm run seed:showcase
pnpm run test:integration:live
pnpm run screenshots:refresh
```

See [`README_SCREENSHOTS_PLAYBOOK.md`](README_SCREENSHOTS_PLAYBOOK.md) for targeted refresh commands and visual quality gates.
