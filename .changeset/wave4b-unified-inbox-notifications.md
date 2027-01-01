---
"@mj-biz-apps/voting-server": minor
---

Add Wave 4B Unified Inbox (`NotificationEngine`) integration for BizApps Voting:
- Ship 3 `MJ: User Notification Types` metadata records (`Voting: Ballot Open / Reminder`, `Voting: Trustee / Certification Action Needed`, and `Voting: Election Results Certified`) with Edge 10 defaults (`DefaultPriority`, `DefaultNeedsAction`, `WrapInBrandKit`).
- Bridge internal MJ voters (linked `MJ: Users` accounts) to `NotificationEngine` on election open and in `ReminderEngine.SendReminders` (with `<24h` High priority escalation and sanitized election-metadata-only payloads), while keeping external non-MJ voters exclusively on `CommunicationEngine` magic-link delivery.
- Preserve the Ballot Anonymity Invariant by auto-stamping `ActionCompletedAt` strictly when a `Participation` row is recorded (scoped to `UserID` + `ElectionID`), with zero linkage to `CastBallot` or secret tokens.
- Wire High-Assurance trustee key commitment/share notifications, post-tally certifier signature alerts, `ActionCompletedAt` completion hooks, and certified results notifications (`ResultsEngine.NotifyResultsCertified`).
