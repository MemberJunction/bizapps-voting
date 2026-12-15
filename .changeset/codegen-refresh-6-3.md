---
"@mj-biz-apps/voting-entities": minor
---

Regenerate the Voting schema with the MemberJunction 6.3 CodeGen and ship what it adds as `V202612111200__v6.3.x__CodeGen_Refresh` (with its PostgreSQL twin): entity metadata for the schema's unique keys and indexes, seven virtual name fields for the foreign keys to Cast Ballots, Contest Options and Ballot Comments, and the base views, CRUD procedures and triggers that carry them and `RecordUUID`. The generated entities, zod schemas (now in `generated/schemas/`), GraphQL types and Angular forms come from the same run.

The migration also registers `ElectionAnchor.RecordUUID` as an `EntityField`. `V202612081500` added that computed column without field metadata, so a save through the entity failed on SQL Server; the registration is a guarded insert at the top of the new migration, and `V202612081500` itself is unchanged.
