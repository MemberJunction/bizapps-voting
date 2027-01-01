# BizApps Voting — Unified Inbox Notifications

BizApps Voting integrates with MemberJunction's Unified Inbox (`@memberjunction/notifications` / `NotificationEngine`) for internal MemberJunction users while strictly preserving **secret-by-construction ballot anonymity** and keeping external non-MJ voters on `CommunicationEngine` magic-link delivery.

All in-app and multi-channel user notification creation routes exclusively through `NotificationEngine.Instance.SendNotification(...)` inside [`VotingNotificationService`](../packages/Server/src/shared/voting-notifications.ts). Production code never creates `MJ: User Notifications` records directly; `ActionCompletedAt` auto-completion stamps existing open notification rows via `RunView` (`ResultType: 'entity_object'`) + `row.Set('ActionCompletedAt', now)` + `row.Save()` per the Edge 10 Wave 4B standard.

---

## Notification Types Shipped

Defined in [`metadata/notification-types/.voting-notification-types.json`](../metadata/notification-types/.voting-notification-types.json) (registered in [`metadata/.mj-sync.json`](../metadata/.mj-sync.json)):

| Type Name | Stable ID | Trigger Event | Recipients | Default Priority | Escalation | `DefaultNeedsAction` | Default Channels (In-App / Email / SMS) | Icon & Color | Card Driver |
|---|---|---|---|---|---|---|---|---|---|
| **`Voting: Ballot Open / Reminder`** | `6E7AE72F-C519-4F2E-BB67-A1C37C345E3B` | Election opens (`OpenElection`) or reminder due (`ReminderEngine.SendReminders`) | Eligible voters with a linked `MJ: Users` account who have no `Participation` row | `Normal` (`10`) | `High` when `ClosesAt` is within 24 hours | `true` | `true` / `true` / `false` | `fa-check-to-slot` / `#264FAF` | Standard |
| **`Voting: Trustee / Certification Action Needed`** | `6B31693F-4D31-40EA-A6BF-6F30D9070BA0` | High-Assurance key ceremony (`CreateTrusteeKeys`), High-Assurance close or share mismatch (`CloseElection` / `SubmitKeyShare`), or election tally ready for certification (`TallyEngine.Tally`) | Assigned trustees (via `ResolveUserIDsForPeople`) or `Election Inspector` + `Voting Administrator` role members | `High` (`5`) | Always `High` | `true` | `true` / `true` / `false` | `fa-key` / `#B45309` | Standard |
| **`Voting: Election Results Certified`** | `E970A26E-77EC-40DC-A03B-57E1A4FBACEF` | Final certification published (`CertificationEngine.Certify` -> `ResultsEngine.NotifyResultsCertified`) | `Voting Administrator` + `Election Inspector` role members, plus participating MJ voters when `ResultsTiming`, `ResultsAudience`, and `ResultsMinCast` allow | `Normal` (`10`) | — | `false` | `true` / `false` / `false` | `fa-award` / `#2E7D32` | Standard |

All three types set `AllowUserPreference: true`, `AutoExpireDays: 30`, and `WrapInBrandKit: true`.

---

## Internal MJ Voter vs. External `CommunicationEngine` Split

Eligible voters are resolved from `MJ_BizApps_Common: People` to `MJ: Users` via Common's `ResolveUserIDsForPeople` (checking modern `MJ: Users.LinkedEntityID`/`LinkedEntityRecordID` including People IS-A subtypes first, then deprecated `People.LinkedUserID`):

- **Internal MJ Voters (linked `MJ: Users` account):**
  - Receive `Voting: Ballot Open / Reminder` exclusively through `NotificationEngine.Instance.SendNotification` when the election opens or when `ReminderEngine.SendReminders` runs.
  - Do **not** also receive `CommunicationEngine` reminder emails in `ReminderEngine` when `NotificationEngine` succeeds, preventing duplicate email delivery and respecting user notification preferences. If `NotificationEngine` fails (e.g., pre-Edge-10 host or unsynced notification type metadata) and an email provider is configured, failed internal recipients fall back cleanly to `CommunicationEngine` so reminders are never silently lost.
  - `resourceConfiguration` carries **public election metadata only** (`electionId`, `electionName`, `closesAt`, sanitized public `ballotUrl`, `isReminder`) — never secret voter credentials, magic-link URL fragments (`#t=...`), sensitive query parameters, or ballot IDs. `SanitizePublicBallotUrl` enforces a strict query-parameter allowlist (`lang`, `locale`, `theme`).
- **External Non-MJ Voters (no linked `MJ: Users` account):**
  - Remain exclusively on `CommunicationEngine` magic-link delivery (`EmailedLinkCredentialMethod` for initial ballot links and `ReminderEngine` for non-voter email reminders).
  - Never trigger `NotificationEngine` calls or `MJ: User Notifications` lookups.

---

## Ballot Anonymity Invariant (CRITICAL)

BizApps Voting enforces a strict structural boundary between the **poll book** (`Participations` — *who voted*) and the **ballot box** (`CastBallots` / `BallotSelections` / `BallotAttributions` — *what was voted*):

1. **Zero Ballot-Box Linkage:** [`voting-notifications.ts`](../packages/Server/src/shared/voting-notifications.ts) and [`reminder-engine.ts`](../packages/Server/src/engines/reminder-engine.ts) **never** query, reference, store, or receive `CastBallot`, `BallotID`, `BallotSelection`, `BallotAttribution`, `VoterCredential`, encrypted ciphertext, receipt codes, or vote choices.
2. **`Participation`-Only `ActionCompletedAt` Completion:**
   - When a voter casts their first ballot in [`CastEngine.Cast`](../packages/Server/src/engines/cast-engine.ts) (including host-entered ballots via `CastForVoter`), `CompleteBallotNotificationOnParticipation(election.ID, voter.PersonID, sys)` runs **strictly after** `scope.Commit()` and **outside** `BallotBoxWriteGuard`.
   - The hook receives only `(electionID, personID)` from the newly recorded `Participation` row, resolves the voter's linked `UserID`, and stamps `ActionCompletedAt` scoped strictly to `(UserID, ResourceRecordID = ElectionID, NotificationTypeID = '6E7AE72F-C519-4F2E-BB67-A1C37C345E3B')`.
   - Because `CastBallot` carries no timestamp columns (`TrackRecordChanges = false`) and random `NEWID()` keys, stamping `ActionCompletedAt` alongside `Participation.CastAt` leaks zero additional correlation.
3. **Zero Token / Key Secret Leakage:**
   - `SanitizePublicBallotUrl` strips all `#fragment` values (where emailed magic-link tokens live) and enforces a strict query-parameter allowlist (`lang`, `locale`, `theme`), stripping any unknown or sensitive parameter (`token`, `access_token`, `id_token`, `otp`, `nonce`, `jwt`, `pin`, etc.) on both absolute and relative URLs before storing `ballotUrl` in `resourceConfiguration`.
   - Post-dispatch race reconciliation: after `NotifyElectionOpened` or `ReminderEngine.SendReminders` finishes dispatching to internal MJ voters, `VotingNotificationService` re-reads `Participations` for the notified voter IDs (`BypassCache: true`) and immediately stamps `ActionCompletedAt` for any voter who cast while dispatch was in flight.
   - Trustee notifications carry only `{ electionId, electionName, actionKind, threshold }` — never Shamir share material, RSA private keys, or commitments.

---

## `ActionCompletedAt` Auto-Completion Hooks

Every notification type with `DefaultNeedsAction: true` has a server-side completion hook backed by `VotingNotificationService.StampNotificationsActionCompleted` (which queries `MJ: User Notifications` via `RunView` with `ResultType: 'entity_object'`, `BypassCache: true`, sets `row.Set('ActionCompletedAt', now)`, calls `row.Save()`, and fails gracefully on pre-Edge-10 schemas):

| Notification Type | Completion Trigger | Scope Filter | Source |
|---|---|---|---|
| `Voting: Ballot Open / Reminder` | First `Participation` row committed in `CastEngine.Cast` (and `CastForVoter`), plus post-dispatch poll-book reconciliation for in-flight casts | `UserID` + `ResourceRecordID = election.ID` + `NotificationTypeID` + `ActionCompletedAt IS NULL` | [`cast-engine.ts`](../packages/Server/src/engines/cast-engine.ts), [`voting-notifications.ts`](../packages/Server/src/shared/voting-notifications.ts) |
| `Voting: Trustee / Certification Action Needed` (Trustee) | Verified share accepted in `TrusteeEngine.SubmitKeyShare` | Submitting trustee's `UserID` + `ElectionID` + `NotificationTypeID`; once `KeyReady === true` (threshold reached), stamps **all** open trustee action rows for that `ElectionID` | [`trustee-engine.ts`](../packages/Server/src/engines/trustee-engine.ts), [`voting-notifications.ts`](../packages/Server/src/shared/voting-notifications.ts) |
| `Voting: Trustee / Certification Action Needed` (Certifier) | Certifier signature saved in `CertificationEngine.Certify` | Signing user's `UserID` + `ElectionID` + `NotificationTypeID` on partial sign-off; stamps **all** open certification action rows for that `ElectionID` once `Status === 'Certified'` | [`certification-engine.ts`](../packages/Server/src/engines/certification-engine.ts), [`voting-notifications.ts`](../packages/Server/src/shared/voting-notifications.ts) |

---

## Deduplication & Privacy Boundaries

- **Recipient deduplication:** `DedupeRecipientUserIDs` deduplicates all recipient lists case-insensitively and excludes the MJ System user so an administrator who also voted or holds both `Voting Administrator` and `Election Inspector` roles receives only a single notification per event.
- **Results audience & k-anonymity enforcement (fail-closed):** `ShouldNotifyVotersOfCertifiedResults` enforces strict allowlists of voter-visible `ResultsTiming` (`AfterClose`, `AfterVoting`, `Live`) and `ResultsAudience` (`Voters`, `Eligible`, `HostMembers`, `Public`) plus `participationCount >= ResultsMinCast`, notifying only active election administrators and inspectors whenever policy denies or is unrecognized.
- **Fail-safe delivery:** Notification dispatch and `ActionCompletedAt` stamping always run post-commit under `try/catch` so notification errors never roll back or block election opens, ballot casts, trustee key submissions, tallies, or certifications.

---

## Source Index

| Concern | File |
|---|---|
| Notification type metadata | [`metadata/notification-types/.voting-notification-types.json`](../metadata/notification-types/.voting-notification-types.json) |
| Metadata sync config & `directoryOrder` | [`metadata/notification-types/.mj-sync.json`](../metadata/notification-types/.mj-sync.json), [`metadata/.mj-sync.json`](../metadata/.mj-sync.json) |
| Central notification service & `ActionCompletedAt` stamper | [`packages/Server/src/shared/voting-notifications.ts`](../packages/Server/src/shared/voting-notifications.ts) |
| Internal MJ voter vs. external reminder bridge | [`packages/Server/src/engines/reminder-engine.ts`](../packages/Server/src/engines/reminder-engine.ts) |
| Election open & High-Assurance close triggers | [`packages/Server/src/engines/election-administration-engine.ts`](../packages/Server/src/engines/election-administration-engine.ts) |
| `Participation`-only `ActionCompletedAt` completion | [`packages/Server/src/engines/cast-engine.ts`](../packages/Server/src/engines/cast-engine.ts) |
| Trustee key commitment / share alerts & completion | [`packages/Server/src/engines/trustee-engine.ts`](../packages/Server/src/engines/trustee-engine.ts) |
| Post-tally certifier action alerts | [`packages/Server/src/engines/tally-engine.ts`](../packages/Server/src/engines/tally-engine.ts) |
| Certification sign-off completion & certified results dispatch | [`packages/Server/src/engines/certification-engine.ts`](../packages/Server/src/engines/certification-engine.ts), [`packages/Server/src/engines/results-engine.ts`](../packages/Server/src/engines/results-engine.ts) |
| Unit test suite | [`packages/Server/src/__tests__/voting-notifications.test.ts`](../packages/Server/src/__tests__/voting-notifications.test.ts) |
