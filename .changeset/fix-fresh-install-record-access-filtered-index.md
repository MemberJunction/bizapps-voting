---
"@mj-biz-apps/voting-entities": minor
---

Fix SQL Server `Msg 10609` filtered-index creation failure in `V202612081500__v6.3.x__RecordAccess_RLS` (and its PostgreSQL twin) by filtering on the non-computed `EntityID` column instead of the persisted computed `RecordUUID` column.
