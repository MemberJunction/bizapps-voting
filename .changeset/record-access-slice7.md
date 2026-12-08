---
"@mj-biz-apps/voting-actions": minor
"@mj-biz-apps/voting-ng": minor
"@mj-biz-apps/voting-ng-widgets": minor
"@mj-biz-apps/voting-core-entities-server": minor
"@mj-biz-apps/voting-engine-base": minor
"@mj-biz-apps/voting-entities": minor
"@mj-biz-apps/voting-server": minor
---

Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): implement Tier-2 VotingRecordAccessProjector (IRecordAccessProjector + ReconcileAll + CheckDrift) enforcing roll-freeze, ballot secrecy (Open vs Secret/Confidential), certification, and results-timing/audience isolation; ship dual-DB projection triggers, persisted ElectionAnchor.RecordUUID, atomic backfill, and Native/Native RLS filters exiting LegacyRowFilter cleanly.
