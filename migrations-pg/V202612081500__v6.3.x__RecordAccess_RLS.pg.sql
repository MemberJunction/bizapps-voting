-- =============================================================================

-- Record Access & Hierarchy RLS Framework — Slice 7B (bizapps-voting) [PostgreSQL]

-- =============================================================================

-- Dual-DB PostgreSQL parity migration matching migrations/V202612081500__v6.3.x__RecordAccess_RLS.sql

-- =============================================================================


-- 1. Stored generated RecordUUID columns & partial indexes

DO $mj_col$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = '${flyway:defaultSchema}'
          AND table_name = 'ElectionAnchor'
          AND column_name = 'RecordUUID'
    ) THEN
        ALTER TABLE "${flyway:defaultSchema}"."ElectionAnchor"
            ADD COLUMN "RecordUUID" uuid GENERATED ALWAYS AS (
                CASE
                    WHEN btrim("RecordID") ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN substring(btrim("RecordID") FROM 4 FOR 36)::uuid
                    WHEN btrim("RecordID") ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN btrim("RecordID")::uuid
                    ELSE NULL
                END
            ) STORED;
    END IF;
END $mj_col$;

CREATE INDEX IF NOT EXISTS "IDX_ElectionAnchor_EntityID_RecordUUID"
    ON "${flyway:defaultSchema}"."ElectionAnchor" ("EntityID", "RecordUUID")
    WHERE "RecordUUID" IS NOT NULL;


-- 2. Declarative EntityAccessPolicy metadata

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '19AD5720-CB3E-4C5E-9DD0-F54A32CD511B'::uuid, '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, 'Elections: Freeze/Secrecy Tier-2 Projector', 'Tier-2 VotingRecordAccessProjector governs Election visibility: Voting Administrator and Election Inspector always hold grants; Everyone read grants emit strictly after RollFrozenAt IS NOT NULL.', 'CustomProjector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, TRUE, TRUE, FALSE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'B76856BC-1630-4FDA-8A9C-357FB7482E91'::uuid, '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42'::uuid, 'Contests: Parent Election Inherit', 'Inherits frozen-roll Election grants via ElectionID.', 'ParentInherit', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, TRUE, TRUE, FALSE, FALSE, FALSE,
    'ElectionID', NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '5B7A06E7-C0FF-43C2-979D-830498192696'::uuid, '312200F9-A911-4153-BCB2-1C553575C3D0'::uuid, 'ContestOptions: Parent Contest Inherit', 'Inherits frozen-roll Election grants via Contest.ElectionID.', 'ParentInherit', '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    'ContestID', NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '4156DB50-73B5-49CA-8830-32955F434A47'::uuid, '37A6CF91-CB18-4DF7-A92F-729505D2F8EE'::uuid, 'StandardsBallotElections: Parent Election Inherit', 'Inherits frozen-roll Election grants via shared primary key ID.', 'ParentInherit', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    'ID', NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'D45AD429-0039-408A-AADE-036BF7659F1A'::uuid, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, 'BallotComments: Open-Ballot Secrecy Tier-2 Projector', 'Tier-2 VotingRecordAccessProjector enforces ballot secrecy: Everyone read grants emit strictly when Election.SecrecyMode = Open AND RollFrozenAt IS NOT NULL; Secret and Confidential elections emit zero Everyone grants.', 'CustomProjector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'A85BC899-B2F2-454A-B99C-12232C0A6904'::uuid, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, 'CommentResolutions: Open-Ballot Secrecy Tier-2 Projector', 'Tier-2 VotingRecordAccessProjector mirrors BallotComment secrecy: Everyone read grants emit strictly on Open, frozen elections.', 'CustomProjector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '10F93F7E-E1E0-4031-B791-C259C749F45D'::uuid, '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, 'ElectionCertifications: Certified Status Tier-2 Projector', 'Tier-2 VotingRecordAccessProjector emits Everyone read grants strictly when Status = Certified; Draft and Revoked certifications stay restricted to Administrators and Inspectors.', 'CustomProjector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, TRUE, TRUE, FALSE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '86C2DA1A-A667-4EAA-B6BA-3A4C5EEA5AF8'::uuid, '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A'::uuid, 'ElectionCertifiers: Parent Certification Inherit', 'Inherits Certified visibility from the parent ElectionCertification via ElectionCertificationID.', 'ParentInherit', '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    'ElectionCertificationID', NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'BA450AC9-3CC0-449C-9321-07327EBCACBE'::uuid, '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid, 'EligibleVoters: Eligible Voter Person', 'Projects Eligible voter rows to their own Person principal (Tier 0, no hierarchy leak).', 'Owner', '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid,
    'ID', 'Person', 'PersonID',
    NULL, NULL, 0,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    NULL, '[{"Field":"Status","Op":"=","Values":["Eligible"]}]', TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'F1652343-6EC7-4590-93AD-26E4809A99F4'::uuid, '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, 'ContestResults: Frozen/Certified Tally Tier-2 Projector', 'Tier-2 VotingRecordAccessProjector enforces ResultsTiming, ResultsAudience, ResultsMinCast, and certification gating before exposing tally results, propagating to ContestOptionResult children.', 'CustomProjector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, TRUE, TRUE, FALSE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'E05A6239-90CF-407A-98A1-E43403D400E8'::uuid, '41EA8F4E-0084-4E8A-97EC-06B28F7C5CC7'::uuid, 'ContestOptionResults: Parent ContestResult Inherit', 'Inherits certified/released tally visibility from the parent ContestResult.', 'ParentInherit', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    'ContestResultID', NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'EA1535FF-9C51-431F-A4D2-6076A0A11928'::uuid, '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, 'ResultSnapshots: Results Timing & Secrecy Tier-2 Projector', 'Tier-2 VotingRecordAccessProjector enforces ResultsTiming, ResultsMinCast, and ResultsAudience on periodic ResultSnapshot rows.', 'CustomProjector', '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'FFB8FEF4-22D4-43F7-8C67-B1D5D7B330F8'::uuid, '2834E279-F9C2-4246-86D9-186554B2564A'::uuid, 'ElectionAnchors: Parent Election Inherit', 'Inherits frozen-roll Election grants via ElectionID.', 'ParentInherit', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, FALSE, TRUE, FALSE, FALSE, FALSE,
    'ElectionID', NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";


-- 3. Native / Native RowLevelSecurityFilter definitions

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'FE2CF17A-7EA6-4918-B571-C43B603B401C'::uuid OR "Name" = 'Voting: Elections with a frozen roll') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Elections with a frozen roll',
            "Description" = 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: elections become visible to ordinary signed-in users (Everyone) strictly after RollFrozenAt IS NOT NULL.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'FE2CF17A-7EA6-4918-B571-C43B603B401C'::uuid OR "Name" = 'Voting: Elections with a frozen roll';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('FE2CF17A-7EA6-4918-B571-C43B603B401C'::uuid, 'Voting: Elections with a frozen roll', 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: elections become visible to ordinary signed-in users (Everyone) strictly after RollFrozenAt IS NOT NULL.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = '4FABF294-8C04-4B9D-B9F6-4C8370206540'::uuid OR "Name" = 'Voting: Contests of elections with a frozen roll') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Contests of elections with a frozen roll',
            "Description" = 'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via ElectionID.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ElectionID] IS NOT NULL
        AND     [ElectionID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ElectionID] IS NOT NULL
        AND     [ElectionID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = '4FABF294-8C04-4B9D-B9F6-4C8370206540'::uuid OR "Name" = 'Voting: Contests of elections with a frozen roll';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('4FABF294-8C04-4B9D-B9F6-4C8370206540'::uuid, 'Voting: Contests of elections with a frozen roll', 'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via ElectionID.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ElectionID] IS NOT NULL
        AND     [ElectionID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ElectionID] IS NOT NULL
        AND     [ElectionID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'EA04B252-928B-4A32-9532-271BEB193F88'::uuid OR "Name" = 'Voting: Options of elections with a frozen roll') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Options of elections with a frozen roll',
            "Description" = 'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the enclosing Election via Contest.ElectionID.',
            "FilterText" = '(
(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''312200F9-A911-4153-BCB2-1C553575C3D0''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''312200F9-A911-4153-BCB2-1C553575C3D0''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ContestID] IS NOT NULL
        AND     [ContestID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContestID] IS NOT NULL
        AND     [ContestID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)
    OR [ContestID] IN (
    SELECT [mp].[ID]
    FROM [__mj_BizAppsVoting].[Contest] AS [mp]
    WHERE [mp].[ElectionID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
       OR [mp].[ElectionID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1 FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)\n    OR \"ContestID\" IN (\n    SELECT mp.\"ID\"\n    FROM \"__mj_BizAppsVoting\".\"Contest\" AS mp\n    WHERE mp.\"ElectionID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n       OR mp.\"ElectionID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1 FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'EA04B252-928B-4A32-9532-271BEB193F88'::uuid OR "Name" = 'Voting: Options of elections with a frozen roll';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('EA04B252-928B-4A32-9532-271BEB193F88'::uuid, 'Voting: Options of elections with a frozen roll', 'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the enclosing Election via Contest.ElectionID.', '(
(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''312200F9-A911-4153-BCB2-1C553575C3D0''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''312200F9-A911-4153-BCB2-1C553575C3D0''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ContestID] IS NOT NULL
        AND     [ContestID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContestID] IS NOT NULL
        AND     [ContestID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)
    OR [ContestID] IN (
    SELECT [mp].[ID]
    FROM [__mj_BizAppsVoting].[Contest] AS [mp]
    WHERE [mp].[ElectionID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
       OR [mp].[ElectionID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1 FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)
)', '{"FilterText":{"postgresql":"(\n(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)\n    OR \"ContestID\" IN (\n    SELECT mp.\"ID\"\n    FROM \"__mj_BizAppsVoting\".\"Contest\" AS mp\n    WHERE mp.\"ElectionID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n       OR mp.\"ElectionID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1 FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702'::uuid OR "Name" = 'Voting: Standards ballot extensions of elections with a frozen roll') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Standards ballot extensions of elections with a frozen roll',
            "Description" = 'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via shared PK ID.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ID] IS NOT NULL
        AND     [ID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ID] IS NOT NULL
        AND     [ID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702'::uuid OR "Name" = 'Voting: Standards ballot extensions of elections with a frozen roll';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702'::uuid, 'Voting: Standards ballot extensions of elections with a frozen roll', 'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via shared PK ID.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ID] IS NOT NULL
        AND     [ID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ID] IS NOT NULL
        AND     [ID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = '7B32EAFB-1920-4CF6-8E26-BB458F0F1E30'::uuid OR "Name" = 'Voting: Open-ballot comments') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Open-ballot comments',
            "Description" = 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: ballot comments are readable by ordinary users strictly on Open, frozen elections.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = '7B32EAFB-1920-4CF6-8E26-BB458F0F1E30'::uuid OR "Name" = 'Voting: Open-ballot comments';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('7B32EAFB-1920-4CF6-8E26-BB458F0F1E30'::uuid, 'Voting: Open-ballot comments', 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: ballot comments are readable by ordinary users strictly on Open, frozen elections.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = '6D948D4E-95C0-46C5-8B1F-28B41CB97758'::uuid OR "Name" = 'Voting: Resolutions of open-ballot comments') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Resolutions of open-ballot comments',
            "Description" = 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: resolutions are readable by ordinary users strictly on Open, frozen elections.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = '6D948D4E-95C0-46C5-8B1F-28B41CB97758'::uuid OR "Name" = 'Voting: Resolutions of open-ballot comments';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('6D948D4E-95C0-46C5-8B1F-28B41CB97758'::uuid, 'Voting: Resolutions of open-ballot comments', 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: resolutions are readable by ordinary users strictly on Open, frozen elections.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'C00396CA-05BC-429C-AB62-C2428481A8A7'::uuid OR "Name" = 'Voting: Certified certifications') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Certified certifications',
            "Description" = 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: certifications are readable by ordinary users strictly when Status = Certified.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'C00396CA-05BC-429C-AB62-C2428481A8A7'::uuid OR "Name" = 'Voting: Certified certifications';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('C00396CA-05BC-429C-AB62-C2428481A8A7'::uuid, 'Voting: Certified certifications', 'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: certifications are readable by ordinary users strictly when Status = Certified.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E'::uuid OR "Name" = 'Voting: Certifiers of certified elections') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'Voting: Certifiers of certified elections',
            "Description" = 'Native RecordAccessGrant predicate inheriting Certified visibility from the parent ElectionCertification via ElectionCertificationID.',
            "FilterText" = '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ElectionCertificationID] IS NOT NULL
        AND     [ElectionCertificationID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ElectionCertificationID] IS NOT NULL
        AND     [ElectionCertificationID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)',
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E'::uuid OR "Name" = 'Voting: Certifiers of certified elections';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E'::uuid, 'Voting: Certifiers of certified elections', 'Native RecordAccessGrant predicate inheriting Certified visibility from the parent ElectionCertification via ElectionCertificationID.', '(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ElectionCertificationID] IS NOT NULL
        AND     [ElectionCertificationID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ElectionCertificationID] IS NOT NULL
        AND     [ElectionCertificationID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;


-- 4. Dual-DB Projection & Closure Triggers

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
DECLARE
    v_election_ids uuid[];
-- @mj-rls-policy-hash: bfe2225500f1111ccd95a735d925cf7f3fe4e10f6cc1f2140a7b40fe61aed427
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (SELECT DISTINCT (o."ID")::text FROM old_tbl AS o);
        SELECT ARRAY_AGG(DISTINCT o."ElectionID") INTO v_election_ids FROM old_tbl AS o WHERE o."ElectionID" IS NOT NULL;
    IF v_election_ids IS NOT NULL AND array_length(v_election_ids, 1) IS NOT NULL THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."EntityID" = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
          AND rag."RecordUUID" IN (
              SELECT res."ID" FROM "${flyway:defaultSchema}"."ContestResult" AS res
              INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
              WHERE c."ElectionID" = ANY(v_election_ids)
          );
        INSERT INTO "${mjSchema}"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, res."ID", LOWER(res."ID"::text), g."PrincipalType", g."PrincipalID",
               TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, TRUE, 'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, LOWER(res."ID"::text), NULL::timestamptz
        FROM "${flyway:defaultSchema}"."ContestResult" AS res
        INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
        INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
        CROSS JOIN LATERAL (
            SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
            FROM "${flyway:defaultSchema}"."Participation" AS p
            INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
            WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND (
                  (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
                  OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
              )
            UNION ALL
            SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
            FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
            WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Eligible'
            UNION ALL
            SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'HostMembers'
            UNION ALL
            SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Public'
        ) AS g
        WHERE e."ID" = ANY(v_election_ids)
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')));
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."EntityID" = '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
          AND rag."RecordUUID" IN (
              SELECT rs."ID" FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
              WHERE rs."ElectionID" = ANY(v_election_ids)
          );
        INSERT INTO "${mjSchema}"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, rs."ID", LOWER(rs."ID"::text), g."PrincipalType", g."PrincipalID",
               TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, FALSE, 'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, LOWER(rs."ID"::text), NULL::timestamptz
        FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
        INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = rs."ElectionID"
        CROSS JOIN LATERAL (
            SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
            FROM "${flyway:defaultSchema}"."Participation" AS p
            INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
            WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND (
                  (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
                  OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
              )
            UNION ALL
            SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
            FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
            WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Eligible'
            UNION ALL
            SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'HostMembers'
            UNION ALL
            SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Public'
        ) AS g
        WHERE e."ID" = ANY(v_election_ids)
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')));
    END IF;
        RETURN NULL;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1 FROM new_tbl AS n INNER JOIN old_tbl AS o ON n."ID" = o."ID" WHERE n."ElectionID" IS DISTINCT FROM o."ElectionID" OR n."ID" IS DISTINCT FROM o."ID" OR n."PersonID" IS DISTINCT FROM o."PersonID" OR n."Status" IS DISTINCT FROM o."Status"
        ) THEN
            RETURN NULL;
        END IF;
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (
              SELECT (o."ID")::text FROM old_tbl AS o
              UNION
              SELECT (n."ID")::text FROM new_tbl AS n
          );
    ELSE
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (SELECT DISTINCT (n."ID")::text FROM new_tbl AS n);
    END IF;

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        u."EntityID",
        u."RecordUUID",
        u."RecordKey",
        u."PrincipalType",
        u."PrincipalID",
        BOOL_OR(u."CanRead"),
        BOOL_OR(u."CanUpdate"),
        BOOL_OR(u."CanDelete"),
        BOOL_OR(u."CanShare"),
        CAST(MAX(u."MaxVisibilityTier") AS SMALLINT),
        BOOL_OR(u."InheritUpHierarchy"),
        BOOL_OR(u."PropagatesToLinked"),
        u."SourceKind",
        u."SourceEntityID",
        u."SourceRecordKey",
        MAX(u."ExpiresAt")
    FROM (
        SELECT
            '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'Person'::varchar(50) AS "PrincipalType",
            (i."PersonID")::uuid AS "PrincipalID",
            TRUE AS "CanRead",
            FALSE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(0 AS SMALLINT) AS "MaxVisibilityTier",
            FALSE AS "InheritUpHierarchy",
            FALSE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (i."PersonID")::uuid IS NOT NULL
  AND (i."Status" = 'Eligible')
    ) AS u
    GROUP BY u."EntityID", u."RecordUUID", u."RecordKey", u."PrincipalType", u."PrincipalID", u."SourceKind", u."SourceEntityID", u."SourceRecordKey";

    IF TG_OP = 'UPDATE' THEN
        SELECT ARRAY_AGG(DISTINCT s."ElectionID") INTO v_election_ids FROM (
            SELECT o."ElectionID" FROM old_tbl AS o UNION ALL SELECT n."ElectionID" FROM new_tbl AS n
        ) AS s WHERE s."ElectionID" IS NOT NULL;
    ELSE
        SELECT ARRAY_AGG(DISTINCT n."ElectionID") INTO v_election_ids FROM new_tbl AS n WHERE n."ElectionID" IS NOT NULL;
    END IF;
    IF v_election_ids IS NOT NULL AND array_length(v_election_ids, 1) IS NOT NULL THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."EntityID" = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
          AND rag."RecordUUID" IN (
              SELECT res."ID" FROM "${flyway:defaultSchema}"."ContestResult" AS res
              INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
              WHERE c."ElectionID" = ANY(v_election_ids)
          );
        INSERT INTO "${mjSchema}"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, res."ID", LOWER(res."ID"::text), g."PrincipalType", g."PrincipalID",
               TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, TRUE, 'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, LOWER(res."ID"::text), NULL::timestamptz
        FROM "${flyway:defaultSchema}"."ContestResult" AS res
        INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
        INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
        CROSS JOIN LATERAL (
            SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
            FROM "${flyway:defaultSchema}"."Participation" AS p
            INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
            WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND (
                  (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
                  OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
              )
            UNION ALL
            SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
            FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
            WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Eligible'
            UNION ALL
            SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'HostMembers'
            UNION ALL
            SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Public'
        ) AS g
        WHERE e."ID" = ANY(v_election_ids)
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')));
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."EntityID" = '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
          AND rag."RecordUUID" IN (
              SELECT rs."ID" FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
              WHERE rs."ElectionID" = ANY(v_election_ids)
          );
        INSERT INTO "${mjSchema}"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, rs."ID", LOWER(rs."ID"::text), g."PrincipalType", g."PrincipalID",
               TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, FALSE, 'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, LOWER(rs."ID"::text), NULL::timestamptz
        FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
        INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = rs."ElectionID"
        CROSS JOIN LATERAL (
            SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
            FROM "${flyway:defaultSchema}"."Participation" AS p
            INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
            WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND (
                  (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
                  OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
              )
            UNION ALL
            SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
            FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
            WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
              AND NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Eligible'
            UNION ALL
            SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'HostMembers'
            UNION ALL
            SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
            WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              AND e."ResultsAudience" = 'Public'
        ) AS g
        WHERE e."ID" = ANY(v_election_ids)
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')));
    END IF;
    RETURN NULL;
END;
$fn$;

COMMENT ON FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"() IS '@mj-rls-policy-hash: bfe2225500f1111ccd95a735d925cf7f3fe4e10f6cc1f2140a7b40fe61aed427';

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgEligibleVoter_ProjectEntityAccessPolicy_ins" ON "${flyway:defaultSchema}"."EligibleVoter";

DROP TRIGGER IF EXISTS "trgEligibleVoter_ProjectEntityAccessPolicy_upd" ON "${flyway:defaultSchema}"."EligibleVoter";

DROP TRIGGER IF EXISTS "trgEligibleVoter_ProjectEntityAccessPolicy_del" ON "${flyway:defaultSchema}"."EligibleVoter";

CREATE TRIGGER "trgEligibleVoter_ProjectEntityAccessPolicy_ins"
AFTER INSERT ON "${flyway:defaultSchema}"."EligibleVoter"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgEligibleVoter_ProjectEntityAccessPolicy_upd"
AFTER UPDATE ON "${flyway:defaultSchema}"."EligibleVoter"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgEligibleVoter_ProjectEntityAccessPolicy_del"
AFTER DELETE ON "${flyway:defaultSchema}"."EligibleVoter"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"();

DO $mj_rls_priv$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass') THEN
        GRANT USAGE ON SCHEMA "${flyway:defaultSchema}" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."EligibleVoter" TO "mj_rls_bypass";
        IF pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
            ALTER FUNCTION "${flyway:defaultSchema}"."trgEligibleVoter_ProjectEntityAccessPolicy_func"() OWNER TO "mj_rls_bypass";
        END IF;
    END IF;
END $mj_rls_priv$;

-- Sync Election freeze, secrecy, certification, and tally/results transitions into __mj.RecordAccessGrant
CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant"
        WHERE "SourceEntityID" = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid AND "SourceKind" = 'Projector'
          AND "SourceRecordKey" IN (SELECT LOWER(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;
    IF TG_OP = 'UPDATE' AND NOT EXISTS (
        SELECT 1 FROM new_tbl n JOIN old_tbl o ON n."ID" = o."ID"
        WHERE n."RollFrozenAt" IS DISTINCT FROM o."RollFrozenAt"
           OR n."SecrecyMode" IS DISTINCT FROM o."SecrecyMode"
           OR n."Status" IS DISTINCT FROM o."Status"
           OR n."ResultsTiming" IS DISTINCT FROM o."ResultsTiming"
           OR n."ResultsAudience" IS DISTINCT FROM o."ResultsAudience"
           OR n."ResultsMinCast" IS DISTINCT FROM o."ResultsMinCast"
    ) THEN
        RETURN NULL;
    END IF;

    DELETE FROM "${mjSchema}"."RecordAccessGrant"
    WHERE "SourceEntityID" = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid AND "SourceKind" = 'Projector'
      AND "SourceRecordKey" IN (SELECT LOWER(n."ID"::text) FROM new_tbl AS n);

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, TRUE, TRUE, 0, FALSE, TRUE, 'Projector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0, FALSE, TRUE, 'Projector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, n."ID", LOWER(n."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1, FALSE, TRUE, 'Projector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n WHERE n."RollFrozenAt" IS NOT NULL;

    DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
    WHERE rag."EntityID" = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" = 'Everyone'
      AND rag."RecordUUID" IN (
          SELECT bc."ID" FROM "${flyway:defaultSchema}"."BallotComment" AS bc
          INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
          INNER JOIN new_tbl AS n ON n."ID" = c."ElectionID"
      );

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, bc."ID", LOWER(bc."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1, FALSE, FALSE, 'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(bc."ID"::text), NULL::timestamptz
    FROM "${flyway:defaultSchema}"."BallotComment" AS bc
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
    INNER JOIN new_tbl AS n ON n."ID" = c."ElectionID"
    WHERE n."SecrecyMode" = 'Open' AND n."RollFrozenAt" IS NOT NULL;

    DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
    WHERE rag."EntityID" = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" = 'Everyone'
      AND rag."RecordUUID" IN (
          SELECT cr."ID" FROM "${flyway:defaultSchema}"."CommentResolution" AS cr
          INNER JOIN "${flyway:defaultSchema}"."BallotComment" AS bc ON bc."ID" = cr."BallotCommentID"
          INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
          INNER JOIN new_tbl AS n ON n."ID" = c."ElectionID"
      );

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, cr."ID", LOWER(cr."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1, FALSE, FALSE, 'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(cr."ID"::text), NULL::timestamptz
    FROM "${flyway:defaultSchema}"."CommentResolution" AS cr
    INNER JOIN "${flyway:defaultSchema}"."BallotComment" AS bc ON bc."ID" = cr."BallotCommentID"
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
    INNER JOIN new_tbl AS n ON n."ID" = c."ElectionID"
    WHERE n."SecrecyMode" = 'Open' AND n."RollFrozenAt" IS NOT NULL;

    -- Re-sync non-admin ContestResult & ResultSnapshot grants on Election transition
    DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
    WHERE rag."EntityID" = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
      AND rag."RecordUUID" IN (
          SELECT res."ID" FROM "${flyway:defaultSchema}"."ContestResult" AS res
          INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
          INNER JOIN new_tbl AS n ON n."ID" = c."ElectionID"
      );

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, res."ID", LOWER(res."ID"::text), g."PrincipalType", g."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, TRUE, 'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, LOWER(res."ID"::text), NULL::timestamptz
    FROM "${flyway:defaultSchema}"."ContestResult" AS res
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
    INNER JOIN new_tbl AS n ON n."ID" = c."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = n."ID" AND ev."Status" = 'Eligible'
          AND (
              (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
              OR (NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting') AND n."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = n."ID" AND ev."Status" = 'Eligible'
          AND NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
          AND n."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
          AND n."ResultsAudience" = 'HostMembers'
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
          AND n."ResultsAudience" = 'Public'
    ) AS g
    WHERE n."ResultsTiming" <> 'AdministratorsOnly'
      AND n."ResultsAudience" <> 'Administrators'
      AND n."Status" <> 'Cancelled'
      AND res."BallotsCounted" >= n."ResultsMinCast"
      AND (
          (n."Status" IN ('Closed', 'Tallied', 'Certified'))
          OR (n."RollFrozenAt" IS NOT NULL AND n."ResultsTiming" IN ('Live', 'AfterVoting'))
      );

    DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
    WHERE rag."EntityID" = '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
      AND rag."RecordUUID" IN (
          SELECT rs."ID" FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
          INNER JOIN new_tbl AS n ON n."ID" = rs."ElectionID"
      );

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, rs."ID", LOWER(rs."ID"::text), g."PrincipalType", g."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, FALSE, 'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, LOWER(rs."ID"::text), NULL::timestamptz
    FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
    INNER JOIN new_tbl AS n ON n."ID" = rs."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = n."ID" AND ev."Status" = 'Eligible'
          AND (
              (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
              OR (NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting') AND n."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = n."ID" AND ev."Status" = 'Eligible'
          AND NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
          AND n."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
          AND n."ResultsAudience" = 'HostMembers'
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE NOT (n."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND n."ResultsTiming" = 'AfterVoting')
          AND n."ResultsAudience" = 'Public'
    ) AS g
    WHERE n."ResultsTiming" <> 'AdministratorsOnly'
      AND n."ResultsAudience" <> 'Administrators'
      AND n."Status" <> 'Cancelled'
      AND rs."BallotCount" >= n."ResultsMinCast"
      AND (
          (n."Status" IN ('Closed', 'Tallied', 'Certified'))
          OR (n."RollFrozenAt" IS NOT NULL AND n."ResultsTiming" IN ('Live', 'AfterVoting'))
      );

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgElection_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."Election";
DROP TRIGGER IF EXISTS "trgElection_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."Election";
DROP TRIGGER IF EXISTS "trgElection_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."Election";
CREATE TRIGGER "trgElection_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."Election" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgElection_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."Election" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgElection_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."Election" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"();

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgBallotComment_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant"
        WHERE "SourceEntityID" = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid AND "SourceKind" = 'Projector'
          AND "SourceRecordKey" IN (SELECT LOWER(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;
    DELETE FROM "${mjSchema}"."RecordAccessGrant"
    WHERE "SourceEntityID" = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid AND "SourceKind" = 'Projector'
      AND "SourceRecordKey" IN (SELECT LOWER(n."ID"::text) FROM new_tbl AS n);

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, TRUE, FALSE, 0, FALSE, FALSE, 'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0, FALSE, FALSE, 'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, n."ID", LOWER(n."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1, FALSE, FALSE, 'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = n."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    WHERE e."SecrecyMode" = 'Open' AND e."RollFrozenAt" IS NOT NULL;
    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgBallotComment_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgBallotComment_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."BallotComment";
DROP TRIGGER IF EXISTS "trgBallotComment_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."BallotComment";
DROP TRIGGER IF EXISTS "trgBallotComment_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."BallotComment";
CREATE TRIGGER "trgBallotComment_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."BallotComment" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgBallotComment_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgBallotComment_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."BallotComment" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgBallotComment_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgBallotComment_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."BallotComment" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgBallotComment_ProjectVotingRecordAccess_func"();

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgCommentResolution_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant"
        WHERE "SourceEntityID" = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid AND "SourceKind" = 'Projector'
          AND "SourceRecordKey" IN (SELECT LOWER(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;
    DELETE FROM "${mjSchema}"."RecordAccessGrant"
    WHERE "SourceEntityID" = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid AND "SourceKind" = 'Projector'
      AND "SourceRecordKey" IN (SELECT LOWER(n."ID"::text) FROM new_tbl AS n);

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, TRUE, FALSE, 0, FALSE, FALSE, 'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0, FALSE, FALSE, 'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, n."ID", LOWER(n."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1, FALSE, FALSE, 'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    INNER JOIN "${flyway:defaultSchema}"."BallotComment" AS bc ON bc."ID" = n."BallotCommentID"
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    WHERE e."SecrecyMode" = 'Open' AND e."RollFrozenAt" IS NOT NULL;
    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgCommentResolution_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgCommentResolution_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."CommentResolution";
DROP TRIGGER IF EXISTS "trgCommentResolution_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."CommentResolution";
DROP TRIGGER IF EXISTS "trgCommentResolution_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."CommentResolution";
CREATE TRIGGER "trgCommentResolution_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."CommentResolution" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgCommentResolution_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgCommentResolution_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."CommentResolution" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgCommentResolution_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgCommentResolution_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."CommentResolution" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgCommentResolution_ProjectVotingRecordAccess_func"();

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgElectionCertification_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant"
        WHERE "SourceEntityID" = '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid AND "SourceKind" = 'Projector'
          AND "SourceRecordKey" IN (SELECT LOWER(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;
    IF TG_OP = 'UPDATE' AND NOT EXISTS (
        SELECT 1 FROM new_tbl n JOIN old_tbl o ON n."ID" = o."ID" WHERE n."Status" IS DISTINCT FROM o."Status"
    ) THEN
        RETURN NULL;
    END IF;
    DELETE FROM "${mjSchema}"."RecordAccessGrant"
    WHERE "SourceEntityID" = '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid AND "SourceKind" = 'Projector'
      AND "SourceRecordKey" IN (SELECT LOWER(n."ID"::text) FROM new_tbl AS n);

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, FALSE, FALSE, 0, FALSE, TRUE, 'Projector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, n."ID", LOWER(n."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0, FALSE, TRUE, 'Projector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, n."ID", LOWER(n."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1, FALSE, TRUE, 'Projector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, LOWER(n."ID"::text), NULL::timestamptz
    FROM new_tbl AS n WHERE n."Status" = 'Certified';
    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgElectionCertification_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgElectionCertification_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."ElectionCertification";
DROP TRIGGER IF EXISTS "trgElectionCertification_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."ElectionCertification";
DROP TRIGGER IF EXISTS "trgElectionCertification_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."ElectionCertification";
CREATE TRIGGER "trgElectionCertification_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."ElectionCertification" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgElectionCertification_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgElectionCertification_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."ElectionCertification" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgElectionCertification_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgElectionCertification_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."ElectionCertification" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgElectionCertification_ProjectVotingRecordAccess_func"();

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant"
        WHERE "SourceEntityID" = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid AND "SourceKind" = 'Projector'
          AND "SourceRecordKey" IN (SELECT LOWER(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;
    IF TG_OP = 'UPDATE' AND NOT EXISTS (
        SELECT 1 FROM new_tbl n JOIN old_tbl o ON n."ID" = o."ID"
        WHERE n."ContestID" IS DISTINCT FROM o."ContestID"
           OR n."BallotsCounted" IS DISTINCT FROM o."BallotsCounted"
           OR n."IsFinal" IS DISTINCT FROM o."IsFinal"
    ) THEN
        RETURN NULL;
    END IF;

    DELETE FROM "${mjSchema}"."RecordAccessGrant"
    WHERE "SourceEntityID" = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid AND "SourceKind" = 'Projector'
      AND "SourceRecordKey" IN (SELECT LOWER(n."ID"::text) FROM new_tbl AS n);

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, res."ID", LOWER(res."ID"::text), g."PrincipalType", g."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, TRUE, 'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, LOWER(res."ID"::text), NULL::timestamptz
    FROM new_tbl AS res
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Role'::varchar(50) AS "PrincipalType", 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        UNION ALL
        SELECT 'Role'::varchar(50), 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid, 0::smallint
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')))
          AND (
              (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
          AND e."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'HostMembers' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'Public' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
    ) AS g;
    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgContestResult_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."ContestResult";
DROP TRIGGER IF EXISTS "trgContestResult_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."ContestResult";
DROP TRIGGER IF EXISTS "trgContestResult_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."ContestResult";
CREATE TRIGGER "trgContestResult_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."ContestResult" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgContestResult_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."ContestResult" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgContestResult_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."ContestResult" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"();

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant"
        WHERE "SourceEntityID" = '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid AND "SourceKind" = 'Projector'
          AND "SourceRecordKey" IN (SELECT LOWER(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;
    IF TG_OP = 'UPDATE' AND NOT EXISTS (
        SELECT 1 FROM new_tbl n JOIN old_tbl o ON n."ID" = o."ID"
        WHERE n."ElectionID" IS DISTINCT FROM o."ElectionID"
           OR n."BallotCount" IS DISTINCT FROM o."BallotCount"
    ) THEN
        RETURN NULL;
    END IF;

    DELETE FROM "${mjSchema}"."RecordAccessGrant"
    WHERE "SourceEntityID" = '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid AND "SourceKind" = 'Projector'
      AND "SourceRecordKey" IN (SELECT LOWER(n."ID"::text) FROM new_tbl AS n);

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, rs."ID", LOWER(rs."ID"::text), g."PrincipalType", g."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, FALSE, 'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, LOWER(rs."ID"::text), NULL::timestamptz
    FROM new_tbl AS rs
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = rs."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Role'::varchar(50) AS "PrincipalType", 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        UNION ALL
        SELECT 'Role'::varchar(50), 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid, 0::smallint
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')))
          AND (
              (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
          AND e."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'HostMembers' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'Public' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
    ) AS g;
    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgResultSnapshot_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."ResultSnapshot";
DROP TRIGGER IF EXISTS "trgResultSnapshot_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."ResultSnapshot";
DROP TRIGGER IF EXISTS "trgResultSnapshot_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."ResultSnapshot";
CREATE TRIGGER "trgResultSnapshot_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."ResultSnapshot" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgResultSnapshot_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."ResultSnapshot" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgResultSnapshot_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."ResultSnapshot" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"();

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
DECLARE
    v_election_ids uuid[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT ARRAY_AGG(DISTINCT o."ElectionID") INTO v_election_ids FROM old_tbl AS o WHERE o."ElectionID" IS NOT NULL;
    ELSIF TG_OP = 'INSERT' THEN
        SELECT ARRAY_AGG(DISTINCT n."ElectionID") INTO v_election_ids FROM new_tbl AS n WHERE n."ElectionID" IS NOT NULL;
    ELSE
        IF NOT EXISTS (
            SELECT 1 FROM new_tbl AS n INNER JOIN old_tbl AS o ON n."ID" = o."ID"
            WHERE n."ElectionID" IS DISTINCT FROM o."ElectionID"
               OR n."EligibleVoterID" IS DISTINCT FROM o."EligibleVoterID"
        ) THEN
            RETURN NULL;
        END IF;
        SELECT ARRAY_AGG(DISTINCT s."ElectionID") INTO v_election_ids FROM (
            SELECT o."ElectionID" FROM old_tbl AS o
            UNION ALL
            SELECT n."ElectionID" FROM new_tbl AS n
        ) AS s WHERE s."ElectionID" IS NOT NULL;
    END IF;

    IF v_election_ids IS NULL OR array_length(v_election_ids, 1) IS NULL THEN
        RETURN NULL;
    END IF;

    DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
    WHERE rag."EntityID" = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
      AND rag."RecordUUID" IN (
          SELECT res."ID" FROM "${flyway:defaultSchema}"."ContestResult" AS res
          INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
          WHERE c."ElectionID" = ANY(v_election_ids)
      );

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, res."ID", LOWER(res."ID"::text), g."PrincipalType", g."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, TRUE, 'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, LOWER(res."ID"::text), NULL::timestamptz
    FROM "${flyway:defaultSchema}"."ContestResult" AS res
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND (
              (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
          AND e."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
          AND e."ResultsAudience" = 'HostMembers'
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
          AND e."ResultsAudience" = 'Public'
    ) AS g
    WHERE e."ID" = ANY(v_election_ids)
      AND e."ResultsTiming" <> 'AdministratorsOnly'
      AND e."ResultsAudience" <> 'Administrators'
      AND e."Status" <> 'Cancelled'
      AND res."BallotsCounted" >= e."ResultsMinCast"
      AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')));

    DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
    WHERE rag."EntityID" = '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid AND rag."SourceKind" = 'Projector' AND rag."PrincipalType" <> 'Role'
      AND rag."RecordUUID" IN (
          SELECT rs."ID" FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
          WHERE rs."ElectionID" = ANY(v_election_ids)
      );

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, rs."ID", LOWER(rs."ID"::text), g."PrincipalType", g."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, g."MaxVisibilityTier", FALSE, FALSE, 'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, LOWER(rs."ID"::text), NULL::timestamptz
    FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = rs."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Person'::varchar(50) AS "PrincipalType", ev."PersonID" AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND (
              (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
          AND e."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
          AND e."ResultsAudience" = 'HostMembers'
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
          AND e."ResultsAudience" = 'Public'
    ) AS g
    WHERE e."ID" = ANY(v_election_ids)
      AND e."ResultsTiming" <> 'AdministratorsOnly'
      AND e."ResultsAudience" <> 'Administrators'
      AND e."Status" <> 'Cancelled'
      AND rs."BallotCount" >= e."ResultsMinCast"
      AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')));

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgParticipation_ProjectVotingRecordAccess_ins" ON "${flyway:defaultSchema}"."Participation";
DROP TRIGGER IF EXISTS "trgParticipation_ProjectVotingRecordAccess_upd" ON "${flyway:defaultSchema}"."Participation";
DROP TRIGGER IF EXISTS "trgParticipation_ProjectVotingRecordAccess_del" ON "${flyway:defaultSchema}"."Participation";
CREATE TRIGGER "trgParticipation_ProjectVotingRecordAccess_ins" AFTER INSERT ON "${flyway:defaultSchema}"."Participation" REFERENCING NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgParticipation_ProjectVotingRecordAccess_upd" AFTER UPDATE ON "${flyway:defaultSchema}"."Participation" REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"();
CREATE TRIGGER "trgParticipation_ProjectVotingRecordAccess_del" AFTER DELETE ON "${flyway:defaultSchema}"."Participation" REFERENCING OLD TABLE AS old_tbl FOR EACH STATEMENT EXECUTE FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"();

DO $mj_rls_priv$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass') THEN
        GRANT USAGE ON SCHEMA "${flyway:defaultSchema}" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."Election" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."Contest" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."BallotComment" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."CommentResolution" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."ElectionCertification" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."ContestResult" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."ResultSnapshot" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."EligibleVoter" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."Participation" TO "mj_rls_bypass";
        IF pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
            ALTER FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
            ALTER FUNCTION "${flyway:defaultSchema}"."trgBallotComment_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
            ALTER FUNCTION "${flyway:defaultSchema}"."trgCommentResolution_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
            ALTER FUNCTION "${flyway:defaultSchema}"."trgElectionCertification_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
            ALTER FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
            ALTER FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
            ALTER FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"() OWNER TO "mj_rls_bypass";
        END IF;
    END IF;
END $mj_rls_priv$;


-- 5. Atomic Backfill, Permission Binding & Fail-Closed RecordAccessModel Flip

DO $mj_backfill$
BEGIN

-- Backfill policy: EligibleVoters: Eligible Voter Person
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'Person',
    s."PersonID",
    TRUE, FALSE, FALSE, FALSE,
    CAST(0 AS SMALLINT),
    FALSE, FALSE,
    'Owner',
    '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."EligibleVoter" AS s
WHERE s."ID" IS NOT NULL
  AND s."PersonID" IS NOT NULL
  AND s."Status" = 'Eligible'
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'Person'
        AND ex."PrincipalID" = s."PersonID"
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

-- Backfill Voting Tier-2 Projector grants (Election, BallotComment, CommentResolution, ElectionCertification)
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT g."EntityID", g."RecordUUID", g."RecordKey", g."PrincipalType", g."PrincipalID",
       g."CanRead", g."CanUpdate", g."CanDelete", g."CanShare",
       g."MaxVisibilityTier", g."InheritUpHierarchy", g."PropagatesToLinked",
       'Projector', g."SourceEntityID", g."SourceRecordKey", NULL::timestamptz
FROM (
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid AS "EntityID", e."ID" AS "RecordUUID", LOWER(e."ID"::text) AS "RecordKey",
           'Role'::varchar(50) AS "PrincipalType", 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid AS "PrincipalID",
           TRUE AS "CanRead", TRUE AS "CanUpdate", TRUE AS "CanDelete", TRUE AS "CanShare", 0::smallint AS "MaxVisibilityTier", FALSE AS "InheritUpHierarchy", TRUE AS "PropagatesToLinked",
           '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid AS "SourceEntityID", LOWER(e."ID"::text) AS "SourceRecordKey"
    FROM "${flyway:defaultSchema}"."Election" AS e
    UNION ALL
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, e."ID", LOWER(e."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0::smallint, FALSE, TRUE, '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, LOWER(e."ID"::text)
    FROM "${flyway:defaultSchema}"."Election" AS e
    UNION ALL
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, e."ID", LOWER(e."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1::smallint, FALSE, TRUE, '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, LOWER(e."ID"::text)
    FROM "${flyway:defaultSchema}"."Election" AS e WHERE e."RollFrozenAt" IS NOT NULL
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, bc."ID", LOWER(bc."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, TRUE, FALSE, 0::smallint, FALSE, FALSE, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(bc."ID"::text)
    FROM "${flyway:defaultSchema}"."BallotComment" AS bc
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, bc."ID", LOWER(bc."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0::smallint, FALSE, FALSE, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(bc."ID"::text)
    FROM "${flyway:defaultSchema}"."BallotComment" AS bc
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, bc."ID", LOWER(bc."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1::smallint, FALSE, FALSE, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, LOWER(bc."ID"::text)
    FROM "${flyway:defaultSchema}"."BallotComment" AS bc
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    WHERE e."SecrecyMode" = 'Open' AND e."RollFrozenAt" IS NOT NULL
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, cr."ID", LOWER(cr."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, TRUE, FALSE, 0::smallint, FALSE, FALSE, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(cr."ID"::text)
    FROM "${flyway:defaultSchema}"."CommentResolution" AS cr
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, cr."ID", LOWER(cr."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0::smallint, FALSE, FALSE, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(cr."ID"::text)
    FROM "${flyway:defaultSchema}"."CommentResolution" AS cr
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, cr."ID", LOWER(cr."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1::smallint, FALSE, FALSE, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, LOWER(cr."ID"::text)
    FROM "${flyway:defaultSchema}"."CommentResolution" AS cr
    INNER JOIN "${flyway:defaultSchema}"."BallotComment" AS bc ON bc."ID" = cr."BallotCommentID"
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = bc."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    WHERE e."SecrecyMode" = 'Open' AND e."RollFrozenAt" IS NOT NULL
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, ec."ID", LOWER(ec."ID"::text), 'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid,
           TRUE, TRUE, FALSE, FALSE, 0::smallint, FALSE, TRUE, '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, LOWER(ec."ID"::text)
    FROM "${flyway:defaultSchema}"."ElectionCertification" AS ec
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, ec."ID", LOWER(ec."ID"::text), 'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid,
           TRUE, FALSE, FALSE, FALSE, 0::smallint, FALSE, TRUE, '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, LOWER(ec."ID"::text)
    FROM "${flyway:defaultSchema}"."ElectionCertification" AS ec
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, ec."ID", LOWER(ec."ID"::text), 'Everyone', NULL::uuid,
           TRUE, FALSE, FALSE, FALSE, 1::smallint, FALSE, TRUE, '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, LOWER(ec."ID"::text)
    FROM "${flyway:defaultSchema}"."ElectionCertification" AS ec WHERE ec."Status" = 'Certified'
    UNION ALL
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, res."ID", LOWER(res."ID"::text), cg."PrincipalType", cg."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, cg."MaxVisibilityTier", FALSE, TRUE, '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, LOWER(res."ID"::text)
    FROM "${flyway:defaultSchema}"."ContestResult" AS res
    INNER JOIN "${flyway:defaultSchema}"."Contest" AS c ON c."ID" = res."ContestID"
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = c."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Role'::varchar(50) AS "PrincipalType", 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        UNION ALL
        SELECT 'Role'::varchar(50), 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid, 0::smallint
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')))
          AND (
              (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
          AND e."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'HostMembers' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'Public' AND e."Status" <> 'Cancelled'
          AND res."BallotsCounted" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
    ) AS cg
    UNION ALL
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, rs."ID", LOWER(rs."ID"::text), sg."PrincipalType", sg."PrincipalID",
           TRUE, FALSE, FALSE, FALSE, sg."MaxVisibilityTier", FALSE, FALSE, '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, LOWER(rs."ID"::text)
    FROM "${flyway:defaultSchema}"."ResultSnapshot" AS rs
    INNER JOIN "${flyway:defaultSchema}"."Election" AS e ON e."ID" = rs."ElectionID"
    CROSS JOIN LATERAL (
        SELECT 'Role'::varchar(50) AS "PrincipalType", 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E'::uuid AS "PrincipalID", 0::smallint AS "MaxVisibilityTier"
        UNION ALL
        SELECT 'Role'::varchar(50), 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4'::uuid, 0::smallint
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."Participation" AS p
        INNER JOIN "${flyway:defaultSchema}"."EligibleVoter" AS ev ON ev."ID" = p."EligibleVoterID"
        WHERE p."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" IN ('Live', 'AfterVoting')))
          AND (
              (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting')
              OR (NOT (e."Status" IN ('Draft', 'Nominations', 'Ready', 'Open') AND e."ResultsTiming" = 'AfterVoting') AND e."ResultsAudience" = 'Voters')
          )
        UNION ALL
        SELECT 'Person'::varchar(50), ev."PersonID", 0::smallint
        FROM "${flyway:defaultSchema}"."EligibleVoter" AS ev
        WHERE ev."ElectionID" = e."ID" AND ev."Status" = 'Eligible'
          AND e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" <> 'Administrators' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
          AND e."ResultsAudience" = 'Eligible'
        UNION ALL
        SELECT 'Everyone'::varchar(50), NULL::uuid, 1::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'HostMembers' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
        UNION ALL
        SELECT 'Public'::varchar(50), NULL::uuid, 3::smallint
        WHERE e."ResultsTiming" <> 'AdministratorsOnly' AND e."ResultsAudience" = 'Public' AND e."Status" <> 'Cancelled'
          AND rs."BallotCount" >= e."ResultsMinCast"
          AND ((e."Status" IN ('Closed', 'Tallied', 'Certified')) OR (e."RollFrozenAt" IS NOT NULL AND e."ResultsTiming" = 'Live'))
    ) AS sg
) AS g
WHERE NOT EXISTS (
    SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
    WHERE ex."EntityID" = g."EntityID" AND ex."RecordKey" = g."RecordKey"
      AND ex."PrincipalType" = g."PrincipalType"
      AND ((ex."PrincipalID" IS NULL AND g."PrincipalID" IS NULL) OR ex."PrincipalID" = g."PrincipalID")
      AND ex."SourceKind" = 'Projector' AND ex."SourceEntityID" = g."SourceEntityID" AND ex."SourceRecordKey" = g."SourceRecordKey"
);

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'FE2CF17A-7EA6-4918-B571-C43B603B401C'::uuid
WHERE "EntityID" = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = '4FABF294-8C04-4B9D-B9F6-4C8370206540'::uuid
WHERE "EntityID" = '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'EA04B252-928B-4A32-9532-271BEB193F88'::uuid
WHERE "EntityID" = '312200F9-A911-4153-BCB2-1C553575C3D0'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702'::uuid
WHERE "EntityID" = '37A6CF91-CB18-4DF7-A92F-729505D2F8EE'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = '7B32EAFB-1920-4CF6-8E26-BB458F0F1E30'::uuid
WHERE "EntityID" = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = '6D948D4E-95C0-46C5-8B1F-28B41CB97758'::uuid
WHERE "EntityID" = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'C00396CA-05BC-429C-AB62-C2428481A8A7'::uuid
WHERE "EntityID" = '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E'::uuid
WHERE "EntityID" = '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."Entity"
SET "RecordAccessModel" = 'RecordGrant'
WHERE "ID" IN ('1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'::uuid, '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42'::uuid, '312200F9-A911-4153-BCB2-1C553575C3D0'::uuid, '37A6CF91-CB18-4DF7-A92F-729505D2F8EE'::uuid, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'::uuid, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'::uuid, '4AC62C10-49CA-4ED3-9F10-31F301BA057B'::uuid, '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A'::uuid, '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'::uuid, '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8'::uuid, '41EA8F4E-0084-4E8A-97EC-06B28F7C5CC7'::uuid, '86A7D23B-65C9-4B68-82A1-91E9915568B8'::uuid, '2834E279-F9C2-4246-86D9-186554B2564A'::uuid);

END $mj_backfill$;

-- Register EntityField metadata for the stored generated RecordUUID column.
INSERT INTO "${mjSchema}"."EntityField" (
    "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
    "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
    "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI",
    "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
    "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
)
SELECT
    '407A6E6F-690D-4489-B3A3-7FFF04E979A7'::uuid,
    '2834E279-F9C2-4246-86D9-186554B2564A'::uuid,
    (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '2834E279-F9C2-4246-86D9-186554B2564A'::uuid),
    'RecordUUID', 'Record UUID',
    'Stored generated UUID parsed from RecordID (a raw UUID or the ''ID|<uuid>'' CompositeKey format; NULL otherwise) for indexed RecordAccessGrant RLS seeks.',
    'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, TRUE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
WHERE NOT EXISTS (
    SELECT 1 FROM "${mjSchema}"."EntityField"
    WHERE "ID" = '407A6E6F-690D-4489-B3A3-7FFF04E979A7'::uuid
       OR ("EntityID" = '2834E279-F9C2-4246-86D9-186554B2564A'::uuid AND "Name" = 'RecordUUID')
);
