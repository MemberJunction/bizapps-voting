-- =============================================================================

-- Record Access & Hierarchy RLS Framework — Slice 7B (bizapps-voting)

-- =============================================================================

-- Ships:

--   1. Persisted computed RecordUUID columns + filtered indexes (where polymorphic)

--   2. Declarative __mj.EntityAccessPolicy upserts

--   3. Native/Native __mj.RowLevelSecurityFilter upserts (SQL Server + PostgreSQL)

--   4. S3-compiled Tier-1 projection & hierarchy closure triggers

--   5. Atomic backfill -> EntityPermission RLS binding -> RecordAccessModel = 'RecordGrant'

-- =============================================================================



SET ANSI_NULLS ON;

GO

SET QUOTED_IDENTIFIER ON;

GO


-- 1. Persisted computed RecordUUID columns & filtered indexes

IF COL_LENGTH(N'${flyway:defaultSchema}.ElectionAnchor', N'RecordUUID') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[ElectionAnchor] ADD [RecordUUID] AS TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN LTRIM(RTRIM([RecordID])) LIKE N'ID|%' THEN SUBSTRING(LTRIM(RTRIM([RecordID])), 4, 36) ELSE LTRIM(RTRIM([RecordID])) END) PERSISTED;
END;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IDX_ElectionAnchor_EntityID_RecordUUID' AND object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[ElectionAnchor]'))
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_ElectionAnchor_EntityID_RecordUUID]
        ON [${flyway:defaultSchema}].[ElectionAnchor] ([EntityID], [RecordUUID])
        WHERE [EntityID] IS NOT NULL;
END;
GO


-- 2. Declarative EntityAccessPolicy metadata

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE' AND [Name] = N'Elections: Freeze/Secrecy Tier-2 Projector')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '19AD5720-CB3E-4C5E-9DD0-F54A32CD511B', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', N'Elections: Freeze/Secrecy Tier-2 Projector', N'Tier-2 VotingRecordAccessProjector governs Election visibility: Voting Administrator and Election Inspector always hold grants; Everyone read grants emit strictly after RollFrozenAt IS NOT NULL.', N'CustomProjector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 1, 1, 0, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Tier-2 VotingRecordAccessProjector governs Election visibility: Voting Administrator and Election Inspector always hold grants; Everyone read grants emit strictly after RollFrozenAt IS NOT NULL.',
        [PolicyKind] = N'CustomProjector',
        [SourceEntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE' AND [Name] = N'Elections: Freeze/Secrecy Tier-2 Projector';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42' AND [Name] = N'Contests: Parent Election Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'B76856BC-1630-4FDA-8A9C-357FB7482E91', '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42', N'Contests: Parent Election Inherit', N'Inherits frozen-roll Election grants via ElectionID.', N'ParentInherit', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 1, 1, 0, 0, 0,
        N'ElectionID', NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits frozen-roll Election grants via ElectionID.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'ElectionID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42' AND [Name] = N'Contests: Parent Election Inherit';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '312200F9-A911-4153-BCB2-1C553575C3D0' AND [Name] = N'ContestOptions: Parent Contest Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '5B7A06E7-C0FF-43C2-979D-830498192696', '312200F9-A911-4153-BCB2-1C553575C3D0', N'ContestOptions: Parent Contest Inherit', N'Inherits frozen-roll Election grants via Contest.ElectionID.', N'ParentInherit', '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        N'ContestID', NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits frozen-roll Election grants via Contest.ElectionID.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'ContestID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '312200F9-A911-4153-BCB2-1C553575C3D0' AND [Name] = N'ContestOptions: Parent Contest Inherit';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '37A6CF91-CB18-4DF7-A92F-729505D2F8EE' AND [Name] = N'StandardsBallotElections: Parent Election Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '4156DB50-73B5-49CA-8830-32955F434A47', '37A6CF91-CB18-4DF7-A92F-729505D2F8EE', N'StandardsBallotElections: Parent Election Inherit', N'Inherits frozen-roll Election grants via shared primary key ID.', N'ParentInherit', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        N'ID', NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits frozen-roll Election grants via shared primary key ID.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'ID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '37A6CF91-CB18-4DF7-A92F-729505D2F8EE' AND [Name] = N'StandardsBallotElections: Parent Election Inherit';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9' AND [Name] = N'BallotComments: Open-Ballot Secrecy Tier-2 Projector')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'D45AD429-0039-408A-AADE-036BF7659F1A', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', N'BallotComments: Open-Ballot Secrecy Tier-2 Projector', N'Tier-2 VotingRecordAccessProjector enforces ballot secrecy: Everyone read grants emit strictly when Election.SecrecyMode = Open AND RollFrozenAt IS NOT NULL; Secret and Confidential elections emit zero Everyone grants.', N'CustomProjector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Tier-2 VotingRecordAccessProjector enforces ballot secrecy: Everyone read grants emit strictly when Election.SecrecyMode = Open AND RollFrozenAt IS NOT NULL; Secret and Confidential elections emit zero Everyone grants.',
        [PolicyKind] = N'CustomProjector',
        [SourceEntityID] = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9' AND [Name] = N'BallotComments: Open-Ballot Secrecy Tier-2 Projector';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC' AND [Name] = N'CommentResolutions: Open-Ballot Secrecy Tier-2 Projector')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'A85BC899-B2F2-454A-B99C-12232C0A6904', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', N'CommentResolutions: Open-Ballot Secrecy Tier-2 Projector', N'Tier-2 VotingRecordAccessProjector mirrors BallotComment secrecy: Everyone read grants emit strictly on Open, frozen elections.', N'CustomProjector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Tier-2 VotingRecordAccessProjector mirrors BallotComment secrecy: Everyone read grants emit strictly on Open, frozen elections.',
        [PolicyKind] = N'CustomProjector',
        [SourceEntityID] = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC' AND [Name] = N'CommentResolutions: Open-Ballot Secrecy Tier-2 Projector';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '4AC62C10-49CA-4ED3-9F10-31F301BA057B' AND [Name] = N'ElectionCertifications: Certified Status Tier-2 Projector')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '10F93F7E-E1E0-4031-B791-C259C749F45D', '4AC62C10-49CA-4ED3-9F10-31F301BA057B', N'ElectionCertifications: Certified Status Tier-2 Projector', N'Tier-2 VotingRecordAccessProjector emits Everyone read grants strictly when Status = Certified; Draft and Revoked certifications stay restricted to Administrators and Inspectors.', N'CustomProjector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 1, 1, 0, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Tier-2 VotingRecordAccessProjector emits Everyone read grants strictly when Status = Certified; Draft and Revoked certifications stay restricted to Administrators and Inspectors.',
        [PolicyKind] = N'CustomProjector',
        [SourceEntityID] = '4AC62C10-49CA-4ED3-9F10-31F301BA057B',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '4AC62C10-49CA-4ED3-9F10-31F301BA057B' AND [Name] = N'ElectionCertifications: Certified Status Tier-2 Projector';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A' AND [Name] = N'ElectionCertifiers: Parent Certification Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '86C2DA1A-A667-4EAA-B6BA-3A4C5EEA5AF8', '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A', N'ElectionCertifiers: Parent Certification Inherit', N'Inherits Certified visibility from the parent ElectionCertification via ElectionCertificationID.', N'ParentInherit', '4AC62C10-49CA-4ED3-9F10-31F301BA057B',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        N'ElectionCertificationID', NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits Certified visibility from the parent ElectionCertification via ElectionCertificationID.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '4AC62C10-49CA-4ED3-9F10-31F301BA057B',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'ElectionCertificationID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A' AND [Name] = N'ElectionCertifiers: Parent Certification Inherit';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E' AND [Name] = N'EligibleVoters: Eligible Voter Person')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'BA450AC9-3CC0-449C-9321-07327EBCACBE', '634DB1BD-07DA-4748-A819-E9BDA2A5C15E', N'EligibleVoters: Eligible Voter Person', N'Projects Eligible voter rows to their own Person principal (Tier 0, no hierarchy leak).', N'Owner', '634DB1BD-07DA-4748-A819-E9BDA2A5C15E',
        N'ID', N'Person', N'PersonID',
        NULL, NULL, 0,
        0, 0, 1, 0, 0, 0,
        NULL, N'[{"Field":"Status","Op":"=","Values":["Eligible"]}]', 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Projects Eligible voter rows to their own Person principal (Tier 0, no hierarchy leak).',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'Person',
        [PrincipalIDField] = N'PersonID',
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 0,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = N'[{"Field":"Status","Op":"=","Values":["Eligible"]}]',
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E' AND [Name] = N'EligibleVoters: Eligible Voter Person';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8' AND [Name] = N'ContestResults: Frozen/Certified Tally Tier-2 Projector')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'F1652343-6EC7-4590-93AD-26E4809A99F4', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', N'ContestResults: Frozen/Certified Tally Tier-2 Projector', N'Tier-2 VotingRecordAccessProjector enforces ResultsTiming, ResultsAudience, ResultsMinCast, and certification gating before exposing tally results, propagating to ContestOptionResult children.', N'CustomProjector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 1, 1, 0, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Tier-2 VotingRecordAccessProjector enforces ResultsTiming, ResultsAudience, ResultsMinCast, and certification gating before exposing tally results, propagating to ContestOptionResult children.',
        [PolicyKind] = N'CustomProjector',
        [SourceEntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8' AND [Name] = N'ContestResults: Frozen/Certified Tally Tier-2 Projector';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '41EA8F4E-0084-4E8A-97EC-06B28F7C5CC7' AND [Name] = N'ContestOptionResults: Parent ContestResult Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'E05A6239-90CF-407A-98A1-E43403D400E8', '41EA8F4E-0084-4E8A-97EC-06B28F7C5CC7', N'ContestOptionResults: Parent ContestResult Inherit', N'Inherits certified/released tally visibility from the parent ContestResult.', N'ParentInherit', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        N'ContestResultID', NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits certified/released tally visibility from the parent ContestResult.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'ContestResultID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '41EA8F4E-0084-4E8A-97EC-06B28F7C5CC7' AND [Name] = N'ContestOptionResults: Parent ContestResult Inherit';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8' AND [Name] = N'ResultSnapshots: Results Timing & Secrecy Tier-2 Projector')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'EA1535FF-9C51-431F-A4D2-6076A0A11928', '86A7D23B-65C9-4B68-82A1-91E9915568B8', N'ResultSnapshots: Results Timing & Secrecy Tier-2 Projector', N'Tier-2 VotingRecordAccessProjector enforces ResultsTiming, ResultsMinCast, and ResultsAudience on periodic ResultSnapshot rows.', N'CustomProjector', '86A7D23B-65C9-4B68-82A1-91E9915568B8',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Tier-2 VotingRecordAccessProjector enforces ResultsTiming, ResultsMinCast, and ResultsAudience on periodic ResultSnapshot rows.',
        [PolicyKind] = N'CustomProjector',
        [SourceEntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8' AND [Name] = N'ResultSnapshots: Results Timing & Secrecy Tier-2 Projector';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '2834E279-F9C2-4246-86D9-186554B2564A' AND [Name] = N'ElectionAnchors: Parent Election Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'FFB8FEF4-22D4-43F7-8C67-B1D5D7B330F8', '2834E279-F9C2-4246-86D9-186554B2564A', N'ElectionAnchors: Parent Election Inherit', N'Inherits frozen-roll Election grants via ElectionID.', N'ParentInherit', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 0, 1, 0, 0, 0,
        N'ElectionID', NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits frozen-roll Election grants via ElectionID.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 0,
        [CanRead] = 1,
        [CanUpdate] = 0,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'ElectionID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '2834E279-F9C2-4246-86D9-186554B2564A' AND [Name] = N'ElectionAnchors: Parent Election Inherit';
END;
GO


-- 3. Native / Native RowLevelSecurityFilter definitions

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'FE2CF17A-7EA6-4918-B571-C43B603B401C' OR [Name] = N'Voting: Elections with a frozen roll')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('FE2CF17A-7EA6-4918-B571-C43B603B401C', N'Voting: Elections with a frozen roll', N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: elections become visible to ordinary signed-in users (Everyone) strictly after RollFrozenAt IS NOT NULL.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Elections with a frozen roll',
        [Description] = N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: elections become visible to ordinary signed-in users (Everyone) strictly after RollFrozenAt IS NOT NULL.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'FE2CF17A-7EA6-4918-B571-C43B603B401C' OR [Name] = N'Voting: Elections with a frozen roll';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '4FABF294-8C04-4B9D-B9F6-4C8370206540' OR [Name] = N'Voting: Contests of elections with a frozen roll')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('4FABF294-8C04-4B9D-B9F6-4C8370206540', N'Voting: Contests of elections with a frozen roll', N'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via ElectionID.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Contests of elections with a frozen roll',
        [Description] = N'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via ElectionID.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionID\" IS NOT NULL\n        AND     \"ElectionID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = '4FABF294-8C04-4B9D-B9F6-4C8370206540' OR [Name] = N'Voting: Contests of elections with a frozen roll';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'EA04B252-928B-4A32-9532-271BEB193F88' OR [Name] = N'Voting: Options of elections with a frozen roll')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('EA04B252-928B-4A32-9532-271BEB193F88', N'Voting: Options of elections with a frozen roll', N'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the enclosing Election via Contest.ElectionID.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)\n    OR \"ContestID\" IN (\n    SELECT mp.\"ID\"\n    FROM \"__mj_BizAppsVoting\".\"Contest\" AS mp\n    WHERE mp.\"ElectionID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n       OR mp.\"ElectionID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1 FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Options of elections with a frozen roll',
        [Description] = N'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the enclosing Election via Contest.ElectionID.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''312200F9-A911-4153-BCB2-1C553575C3D0''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContestID\" IS NOT NULL\n        AND     \"ContestID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)\n    OR \"ContestID\" IN (\n    SELECT mp.\"ID\"\n    FROM \"__mj_BizAppsVoting\".\"Contest\" AS mp\n    WHERE mp.\"ElectionID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n       OR mp.\"ElectionID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1 FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'EA04B252-928B-4A32-9532-271BEB193F88' OR [Name] = N'Voting: Options of elections with a frozen roll';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702' OR [Name] = N'Voting: Standards ballot extensions of elections with a frozen roll')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702', N'Voting: Standards ballot extensions of elections with a frozen roll', N'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via shared PK ID.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Standards ballot extensions of elections with a frozen roll',
        [Description] = N'Native RecordAccessGrant predicate inheriting frozen-roll visibility from the parent Election via shared PK ID.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''37A6CF91-CB18-4DF7-A92F-729505D2F8EE''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ID\" IS NOT NULL\n        AND     \"ID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702' OR [Name] = N'Voting: Standards ballot extensions of elections with a frozen roll';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '7B32EAFB-1920-4CF6-8E26-BB458F0F1E30' OR [Name] = N'Voting: Open-ballot comments')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('7B32EAFB-1920-4CF6-8E26-BB458F0F1E30', N'Voting: Open-ballot comments', N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: ballot comments are readable by ordinary users strictly on Open, frozen elections.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Open-ballot comments',
        [Description] = N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: ballot comments are readable by ordinary users strictly on Open, frozen elections.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''6498C0AE-6A46-4559-952C-D0E14BE0C0B9''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = '7B32EAFB-1920-4CF6-8E26-BB458F0F1E30' OR [Name] = N'Voting: Open-ballot comments';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '6D948D4E-95C0-46C5-8B1F-28B41CB97758' OR [Name] = N'Voting: Resolutions of open-ballot comments')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('6D948D4E-95C0-46C5-8B1F-28B41CB97758', N'Voting: Resolutions of open-ballot comments', N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: resolutions are readable by ordinary users strictly on Open, frozen elections.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Resolutions of open-ballot comments',
        [Description] = N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: resolutions are readable by ordinary users strictly on Open, frozen elections.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''BA0A7257-0427-4ABB-8385-D49A7226D6DC''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = '6D948D4E-95C0-46C5-8B1F-28B41CB97758' OR [Name] = N'Voting: Resolutions of open-ballot comments';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'C00396CA-05BC-429C-AB62-C2428481A8A7' OR [Name] = N'Voting: Certified certifications')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('C00396CA-05BC-429C-AB62-C2428481A8A7', N'Voting: Certified certifications', N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: certifications are readable by ordinary users strictly when Status = Certified.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Certified certifications',
        [Description] = N'Native RecordAccessGrant predicate backed by VotingRecordAccessProjector: certifications are readable by ordinary users strictly when Status = Certified.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'C00396CA-05BC-429C-AB62-C2428481A8A7' OR [Name] = N'Voting: Certified certifications';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E' OR [Name] = N'Voting: Certifiers of certified elections')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E', N'Voting: Certifiers of certified elections', N'Native RecordAccessGrant predicate inheriting Certified visibility from the parent ElectionCertification via ElectionCertificationID.', N'(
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
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Voting: Certifiers of certified elections',
        [Description] = N'Native RecordAccessGrant predicate inheriting Certified visibility from the parent ElectionCertification via ElectionCertificationID.',
        [FilterText] = N'(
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
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ElectionCertificationID\" IS NOT NULL\n        AND     \"ElectionCertificationID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''4AC62C10-49CA-4ED3-9F10-31F301BA057B''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E' OR [Name] = N'Voting: Certifiers of certified elections';
END;
GO


-- 4. Dual-DB Projection & Closure Triggers

GRANT SELECT ON [${flyway:defaultSchema}].[EligibleVoter] TO [mj_rls_trigger_exec];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgEligibleVoter_ProjectEntityAccessPolicy]
ON [${flyway:defaultSchema}].[EligibleVoter]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
-- @mj-rls-policy-hash: a7e3f572f6594c70515a1ec2a13eb21aac94a81e55a4e3dd800a56d203852815
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([ElectionID]) OR UPDATE([ID]) OR UPDATE([PersonID]) OR UPDATE([Status]))
            RETURN;
    END;

    DECLARE @AffectedKeys TABLE (SourceKey NVARCHAR(250) NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedKeys (SourceKey)
    SELECT DISTINCT LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @AffectedKeys AS ak
        ON rag.[SourceRecordKey] = ak.SourceKey
    WHERE rag.[SourceEntityID] = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'
      AND rag.[SourceKind] IN (N'Owner');

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            u.[EntityID],
            u.[RecordUUID],
            u.[RecordKey],
            u.[PrincipalType],
            u.[PrincipalID],
            CAST(MAX(CAST(u.[CanRead] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanUpdate] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanDelete] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanShare] AS TINYINT)) AS BIT),
            CAST(MAX(u.[MaxVisibilityTier]) AS TINYINT),
            CAST(MAX(CAST(u.[InheritUpHierarchy] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[PropagatesToLinked] AS TINYINT)) AS BIT),
            u.[SourceKind],
            u.[SourceEntityID],
            u.[SourceRecordKey],
            MAX(u.[ExpiresAt])
        FROM (
            SELECT
                CAST('634DB1BD-07DA-4748-A819-E9BDA2A5C15E' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Person' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, i.[PersonID]) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(0 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(0 AS TINYINT) AS [MaxVisibilityTier],
                CAST(0 AS BIT) AS [InheritUpHierarchy],
                CAST(0 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('634DB1BD-07DA-4748-A819-E9BDA2A5C15E' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, i.[PersonID]) IS NOT NULL
  AND (i.[Status] = N'Eligible')
        ) AS u
        GROUP BY u.[EntityID], u.[RecordUUID], u.[RecordKey], u.[PrincipalType], u.[PrincipalID], u.[SourceKind], u.[SourceEntityID], u.[SourceRecordKey];
    END;

    -- Cascade-refresh non-admin ContestResult & ResultSnapshot grants when EligibleVoter status/roll changes
    DECLARE @AffectedElectionIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    INSERT INTO @AffectedElectionIds (ID)
    SELECT DISTINCT [ElectionID] FROM (SELECT [ElectionID] FROM deleted UNION ALL SELECT [ElectionID] FROM inserted) AS evs
    WHERE [ElectionID] IS NOT NULL;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] <> N'Role'
      AND rag.[RecordUUID] IN (
          SELECT res.[ID] FROM [${flyway:defaultSchema}].[ContestResult] AS res
          INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
          INNER JOIN @AffectedElectionIds AS ae ON ae.[ID] = c.[ElectionID]
      );

    INSERT INTO [${mjSchema}].[RecordAccessGrant]
        ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
         [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
         [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', res.[ID], LOWER(CONVERT(NVARCHAR(36), res.[ID])), g.[PrincipalType], g.[PrincipalID],
           1, 0, 0, 0, g.[MaxVisibilityTier], 0, 1, N'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', LOWER(CONVERT(NVARCHAR(250), res.[ID])), NULL
    FROM [${flyway:defaultSchema}].[ContestResult] AS res
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
    INNER JOIN @AffectedElectionIds AS ae ON ae.[ID] = e.[ID]
    CROSS APPLY (
        SELECT N'Person' AS [PrincipalType], ev.[PersonID] AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
        FROM [${flyway:defaultSchema}].[Participation] AS p
        INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
        WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND (
              (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
              OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
          )
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
        WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Eligible'
        UNION ALL
        SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'HostMembers'
        UNION ALL
        SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Public'
    ) AS g
    WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
      AND res.[BallotsCounted] >= e.[ResultsMinCast]
      AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')));

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] <> N'Role'
      AND rag.[RecordUUID] IN (
          SELECT rs.[ID] FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
          INNER JOIN @AffectedElectionIds AS ae ON ae.[ID] = rs.[ElectionID]
      );

    INSERT INTO [${mjSchema}].[RecordAccessGrant]
        ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
         [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
         [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8', rs.[ID], LOWER(CONVERT(NVARCHAR(36), rs.[ID])), g.[PrincipalType], g.[PrincipalID],
           1, 0, 0, 0, g.[MaxVisibilityTier], 0, 0, N'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8', LOWER(CONVERT(NVARCHAR(250), rs.[ID])), NULL
    FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = rs.[ElectionID]
    INNER JOIN @AffectedElectionIds AS ae ON ae.[ID] = e.[ID]
    CROSS APPLY (
        SELECT N'Person' AS [PrincipalType], ev.[PersonID] AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
        FROM [${flyway:defaultSchema}].[Participation] AS p
        INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
        WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND (
              (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
              OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
          )
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
        WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Eligible'
        UNION ALL
        SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'HostMembers'
        UNION ALL
        SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Public'
    ) AS g
    WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
      AND rs.[BallotCount] >= e.[ResultsMinCast]
      AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')));
END;
GO

-- Sync Election freeze, secrecy, certification, and tally/results transitions into __mj.RecordAccessGrant
GRANT SELECT ON [${flyway:defaultSchema}].[Election] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[Contest] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[BallotComment] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[CommentResolution] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[ElectionCertification] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[ContestResult] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[ResultSnapshot] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[EligibleVoter] TO [mj_rls_trigger_exec];
GRANT SELECT ON [${flyway:defaultSchema}].[Participation] TO [mj_rls_trigger_exec];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgElection_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[Election]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
       AND NOT (UPDATE([RollFrozenAt]) OR UPDATE([SecrecyMode]) OR UPDATE([Status]) OR UPDATE([ResultsTiming]) OR UPDATE([ResultsAudience]) OR UPDATE([ResultsMinCast])) RETURN;

    DECLARE @ElectionIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    INSERT INTO @ElectionIds (ID)
    SELECT DISTINCT [ID] FROM (SELECT [ID] FROM deleted UNION ALL SELECT [ID] FROM inserted) AS s;

    -- Refresh Election grants
    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @ElectionIds AS e ON rag.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), e.[ID]))
    WHERE rag.[SourceEntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE' AND rag.[SourceKind] = N'Projector';

    -- Always grant Voting Administrator & Election Inspector on existing elections; grant Everyone ONLY once RollFrozenAt IS NOT NULL
    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
               1, 1, 1, 1, 0, 0, 1, N'Projector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
               1, 0, 0, 0, 0, 0, 1, N'Projector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Everyone', NULL,
               1, 0, 0, 0, 1, 0, 1, N'Projector', '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        WHERE i.[RollFrozenAt] IS NOT NULL;
    END;

    -- Re-sync BallotComment & CommentResolution Everyone grants whenever SecrecyMode or RollFrozenAt changes
    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] = N'Everyone'
      AND rag.[RecordUUID] IN (
          SELECT bc.[ID] FROM [${flyway:defaultSchema}].[BallotComment] AS bc
          INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
          INNER JOIN @ElectionIds AS e ON e.[ID] = c.[ElectionID]
      );

    INSERT INTO [${mjSchema}].[RecordAccessGrant]
        ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
         [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
         [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', bc.[ID], LOWER(CONVERT(NVARCHAR(36), bc.[ID])), N'Everyone', NULL,
           1, 0, 0, 0, 1, 0, 0, N'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), bc.[ID])), NULL
    FROM [${flyway:defaultSchema}].[BallotComment] AS bc
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
    INNER JOIN inserted AS i ON i.[ID] = c.[ElectionID]
    WHERE i.[SecrecyMode] = N'Open' AND i.[RollFrozenAt] IS NOT NULL;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] = N'Everyone'
      AND rag.[RecordUUID] IN (
          SELECT cr.[ID] FROM [${flyway:defaultSchema}].[CommentResolution] AS cr
          INNER JOIN [${flyway:defaultSchema}].[BallotComment] AS bc ON bc.[ID] = cr.[BallotCommentID]
          INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
          INNER JOIN @ElectionIds AS e ON e.[ID] = c.[ElectionID]
      );

    INSERT INTO [${mjSchema}].[RecordAccessGrant]
        ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
         [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
         [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', cr.[ID], LOWER(CONVERT(NVARCHAR(36), cr.[ID])), N'Everyone', NULL,
           1, 0, 0, 0, 1, 0, 0, N'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), cr.[ID])), NULL
    FROM [${flyway:defaultSchema}].[CommentResolution] AS cr
    INNER JOIN [${flyway:defaultSchema}].[BallotComment] AS bc ON bc.[ID] = cr.[BallotCommentID]
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
    INNER JOIN inserted AS i ON i.[ID] = c.[ElectionID]
    WHERE i.[SecrecyMode] = N'Open' AND i.[RollFrozenAt] IS NOT NULL;

    -- Re-sync non-admin ContestResult & ResultSnapshot grants whenever Election freeze/status/timing/audience/min-cast changes
    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] <> N'Role'
      AND rag.[RecordUUID] IN (
          SELECT res.[ID] FROM [${flyway:defaultSchema}].[ContestResult] AS res
          INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
          INNER JOIN @ElectionIds AS e ON e.[ID] = c.[ElectionID]
      );

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] <> N'Role'
      AND rag.[RecordUUID] IN (
          SELECT rs.[ID] FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
          INNER JOIN @ElectionIds AS e ON e.[ID] = rs.[ElectionID]
      );

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', res.[ID], LOWER(CONVERT(NVARCHAR(36), res.[ID])), g.[PrincipalType], g.[PrincipalID],
               1, 0, 0, 0, g.[MaxVisibilityTier], 0, 1, N'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', LOWER(CONVERT(NVARCHAR(250), res.[ID])), NULL
        FROM [${flyway:defaultSchema}].[ContestResult] AS res
        INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
        INNER JOIN inserted AS i ON i.[ID] = c.[ElectionID]
        CROSS APPLY (
            SELECT N'Person' AS [PrincipalType], ev.[PersonID] AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
            FROM [${flyway:defaultSchema}].[Participation] AS p
            INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
            WHERE p.[ElectionID] = i.[ID] AND ev.[Status] = N'Eligible'
              AND (
                  (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
                  OR (NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting') AND i.[ResultsAudience] = N'Voters')
              )
            UNION ALL
            SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
            FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
            WHERE ev.[ElectionID] = i.[ID] AND ev.[Status] = N'Eligible'
              AND NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
              AND i.[ResultsAudience] = N'Eligible'
            UNION ALL
            SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
            WHERE NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
              AND i.[ResultsAudience] = N'HostMembers'
            UNION ALL
            SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
            WHERE NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
              AND i.[ResultsAudience] = N'Public'
        ) AS g
        WHERE i.[ResultsTiming] <> N'AdministratorsOnly'
          AND i.[ResultsAudience] <> N'Administrators'
          AND i.[Status] <> N'Cancelled'
          AND res.[BallotsCounted] >= i.[ResultsMinCast]
          AND (
              (i.[Status] IN (N'Closed', N'Tallied', N'Certified'))
              OR (i.[RollFrozenAt] IS NOT NULL AND i.[ResultsTiming] IN (N'Live', N'AfterVoting'))
          );

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8', rs.[ID], LOWER(CONVERT(NVARCHAR(36), rs.[ID])), g.[PrincipalType], g.[PrincipalID],
               1, 0, 0, 0, g.[MaxVisibilityTier], 0, 0, N'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8', LOWER(CONVERT(NVARCHAR(250), rs.[ID])), NULL
        FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
        INNER JOIN inserted AS i ON i.[ID] = rs.[ElectionID]
        CROSS APPLY (
            SELECT N'Person' AS [PrincipalType], ev.[PersonID] AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
            FROM [${flyway:defaultSchema}].[Participation] AS p
            INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
            WHERE p.[ElectionID] = i.[ID] AND ev.[Status] = N'Eligible'
              AND (
                  (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
                  OR (NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting') AND i.[ResultsAudience] = N'Voters')
              )
            UNION ALL
            SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
            FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
            WHERE ev.[ElectionID] = i.[ID] AND ev.[Status] = N'Eligible'
              AND NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
              AND i.[ResultsAudience] = N'Eligible'
            UNION ALL
            SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
            WHERE NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
              AND i.[ResultsAudience] = N'HostMembers'
            UNION ALL
            SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
            WHERE NOT (i.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND i.[ResultsTiming] = N'AfterVoting')
              AND i.[ResultsAudience] = N'Public'
        ) AS g
        WHERE i.[ResultsTiming] <> N'AdministratorsOnly'
          AND i.[ResultsAudience] <> N'Administrators'
          AND i.[Status] <> N'Cancelled'
          AND rs.[BallotCount] >= i.[ResultsMinCast]
          AND (
              (i.[Status] IN (N'Closed', N'Tallied', N'Certified'))
              OR (i.[RollFrozenAt] IS NOT NULL AND i.[ResultsTiming] IN (N'Live', N'AfterVoting'))
          );
    END;
END;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgBallotComment_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[BallotComment]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[SourceEntityID] = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9' AND rag.[SourceKind] = N'Projector'
      AND rag.[SourceRecordKey] IN (
          SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM deleted
          UNION SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM inserted
      );

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
               1, 1, 1, 0, 0, 0, 0, N'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
               1, 0, 0, 0, 0, 0, 0, N'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Everyone', NULL,
               1, 0, 0, 0, 1, 0, 0, N'Projector', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = i.[ContestID]
        INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
        WHERE e.[SecrecyMode] = N'Open' AND e.[RollFrozenAt] IS NOT NULL;
    END;
END;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgCommentResolution_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[CommentResolution]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[SourceEntityID] = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC' AND rag.[SourceKind] = N'Projector'
      AND rag.[SourceRecordKey] IN (
          SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM deleted
          UNION SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM inserted
      );

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
               1, 1, 1, 0, 0, 0, 0, N'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
               1, 0, 0, 0, 0, 0, 0, N'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Everyone', NULL,
               1, 0, 0, 0, 1, 0, 0, N'Projector', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        INNER JOIN [${flyway:defaultSchema}].[BallotComment] AS bc ON bc.[ID] = i.[BallotCommentID]
        INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
        INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
        WHERE e.[SecrecyMode] = N'Open' AND e.[RollFrozenAt] IS NOT NULL;
    END;
END;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgElectionCertification_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[ElectionCertification]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted) AND NOT UPDATE([Status]) RETURN;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[SourceEntityID] = '4AC62C10-49CA-4ED3-9F10-31F301BA057B' AND rag.[SourceKind] = N'Projector'
      AND rag.[SourceRecordKey] IN (
          SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM deleted
          UNION SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM inserted
      );

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
               1, 1, 0, 0, 0, 0, 1, N'Projector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
               1, 0, 0, 0, 0, 0, 1, N'Projector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        UNION ALL
        SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B', i.[ID], LOWER(CONVERT(NVARCHAR(36), i.[ID])), N'Everyone', NULL,
               1, 0, 0, 0, 1, 0, 1, N'Projector', '4AC62C10-49CA-4ED3-9F10-31F301BA057B', LOWER(CONVERT(NVARCHAR(250), i.[ID])), NULL
        FROM inserted AS i
        WHERE i.[Status] = N'Certified';
    END;
END;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgContestResult_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[ContestResult]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
       AND NOT (UPDATE([ContestID]) OR UPDATE([BallotsCounted]) OR UPDATE([IsFinal])) RETURN;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[SourceEntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8' AND rag.[SourceKind] = N'Projector'
      AND rag.[SourceRecordKey] IN (
          SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM deleted
          UNION SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM inserted
      );

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', res.[ID], LOWER(CONVERT(NVARCHAR(36), res.[ID])), g.[PrincipalType], g.[PrincipalID],
               1, 0, 0, 0, g.[MaxVisibilityTier], 0, 1, N'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', LOWER(CONVERT(NVARCHAR(250), res.[ID])), NULL
        FROM inserted AS res
        INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
        INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
        CROSS APPLY (
            SELECT N'Role' AS [PrincipalType], CAST('EDA2BC1F-52A2-4E26-AC66-359759CF3F6E' AS UNIQUEIDENTIFIER) AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
            UNION ALL
            SELECT N'Role', CAST('F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4' AS UNIQUEIDENTIFIER), CAST(0 AS TINYINT)
            UNION ALL
            SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
            FROM [${flyway:defaultSchema}].[Participation] AS p
            INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
            WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
              AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
              AND res.[BallotsCounted] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')))
              AND (
                  (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
                  OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
              )
            UNION ALL
            SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
            FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
            WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
              AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
              AND res.[BallotsCounted] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
              AND e.[ResultsAudience] = N'Eligible'
            UNION ALL
            SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
            WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'HostMembers' AND e.[Status] <> N'Cancelled'
              AND res.[BallotsCounted] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
            UNION ALL
            SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
            WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'Public' AND e.[Status] <> N'Cancelled'
              AND res.[BallotsCounted] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
        ) AS g;
    END;
END;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgResultSnapshot_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[ResultSnapshot]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
       AND NOT (UPDATE([ElectionID]) OR UPDATE([BallotCount])) RETURN;

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[SourceEntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8' AND rag.[SourceKind] = N'Projector'
      AND rag.[SourceRecordKey] IN (
          SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM deleted
          UNION SELECT LOWER(CONVERT(NVARCHAR(250), [ID])) FROM inserted
      );

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8', rs.[ID], LOWER(CONVERT(NVARCHAR(36), rs.[ID])), g.[PrincipalType], g.[PrincipalID],
               1, 0, 0, 0, g.[MaxVisibilityTier], 0, 0, N'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8', LOWER(CONVERT(NVARCHAR(250), rs.[ID])), NULL
        FROM inserted AS rs
        INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = rs.[ElectionID]
        CROSS APPLY (
            SELECT N'Role' AS [PrincipalType], CAST('EDA2BC1F-52A2-4E26-AC66-359759CF3F6E' AS UNIQUEIDENTIFIER) AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
            UNION ALL
            SELECT N'Role', CAST('F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4' AS UNIQUEIDENTIFIER), CAST(0 AS TINYINT)
            UNION ALL
            SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
            FROM [${flyway:defaultSchema}].[Participation] AS p
            INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
            WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
              AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
              AND rs.[BallotCount] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')))
              AND (
                  (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
                  OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
              )
            UNION ALL
            SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
            FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
            WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
              AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
              AND rs.[BallotCount] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
              AND e.[ResultsAudience] = N'Eligible'
            UNION ALL
            SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
            WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'HostMembers' AND e.[Status] <> N'Cancelled'
              AND rs.[BallotCount] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
            UNION ALL
            SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
            WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'Public' AND e.[Status] <> N'Cancelled'
              AND rs.[BallotCount] >= e.[ResultsMinCast]
              AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
        ) AS g;
    END;
END;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgParticipation_ProjectVotingRecordAccess]
ON [${flyway:defaultSchema}].[Participation]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted) RETURN;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
       AND NOT (UPDATE([ElectionID]) OR UPDATE([EligibleVoterID])) RETURN;

    DECLARE @ElectionIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    INSERT INTO @ElectionIds (ID)
    SELECT DISTINCT [ElectionID] FROM (SELECT [ElectionID] FROM deleted UNION ALL SELECT [ElectionID] FROM inserted) AS s
    WHERE [ElectionID] IS NOT NULL;

    -- Refresh non-admin ContestResult & ResultSnapshot grants for affected Elections
    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] <> N'Role'
      AND rag.[RecordUUID] IN (
          SELECT res.[ID] FROM [${flyway:defaultSchema}].[ContestResult] AS res
          INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
          INNER JOIN @ElectionIds AS e ON e.[ID] = c.[ElectionID]
      );

    INSERT INTO [${mjSchema}].[RecordAccessGrant]
        ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
         [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
         [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', res.[ID], LOWER(CONVERT(NVARCHAR(36), res.[ID])), g.[PrincipalType], g.[PrincipalID],
           1, 0, 0, 0, g.[MaxVisibilityTier], 0, 1, N'Projector', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', LOWER(CONVERT(NVARCHAR(250), res.[ID])), NULL
    FROM [${flyway:defaultSchema}].[ContestResult] AS res
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
    INNER JOIN @ElectionIds AS ae ON ae.[ID] = e.[ID]
    CROSS APPLY (
        SELECT N'Person' AS [PrincipalType], ev.[PersonID] AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
        FROM [${flyway:defaultSchema}].[Participation] AS p
        INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
        WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND (
              (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
              OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
          )
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
        WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Eligible'
        UNION ALL
        SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'HostMembers'
        UNION ALL
        SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Public'
    ) AS g
    WHERE e.[ResultsTiming] <> N'AdministratorsOnly'
      AND e.[ResultsAudience] <> N'Administrators'
      AND e.[Status] <> N'Cancelled'
      AND res.[BallotsCounted] >= e.[ResultsMinCast]
      AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')));

    DELETE rag FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[EntityID] = '86A7D23B-65C9-4B68-82A1-91E9915568B8' AND rag.[SourceKind] = N'Projector' AND rag.[PrincipalType] <> N'Role'
      AND rag.[RecordUUID] IN (
          SELECT rs.[ID] FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
          INNER JOIN @ElectionIds AS e ON e.[ID] = rs.[ElectionID]
      );

    INSERT INTO [${mjSchema}].[RecordAccessGrant]
        ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
         [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
         [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8', rs.[ID], LOWER(CONVERT(NVARCHAR(36), rs.[ID])), g.[PrincipalType], g.[PrincipalID],
           1, 0, 0, 0, g.[MaxVisibilityTier], 0, 0, N'Projector', '86A7D23B-65C9-4B68-82A1-91E9915568B8', LOWER(CONVERT(NVARCHAR(250), rs.[ID])), NULL
    FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = rs.[ElectionID]
    INNER JOIN @ElectionIds AS ae ON ae.[ID] = e.[ID]
    CROSS APPLY (
        SELECT N'Person' AS [PrincipalType], ev.[PersonID] AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
        FROM [${flyway:defaultSchema}].[Participation] AS p
        INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
        WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND (
              (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
              OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
          )
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
        WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Eligible'
        UNION ALL
        SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'HostMembers'
        UNION ALL
        SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
        WHERE NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
          AND e.[ResultsAudience] = N'Public'
    ) AS g
    WHERE e.[ResultsTiming] <> N'AdministratorsOnly'
      AND e.[ResultsAudience] <> N'Administrators'
      AND e.[Status] <> N'Cancelled'
      AND rs.[BallotCount] >= e.[ResultsMinCast]
      AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')));
END;
GO


-- 5. Atomic Backfill, Permission Binding & Fail-Closed RecordAccessModel Flip

BEGIN TRANSACTION;

-- Backfill policy: EligibleVoters: Eligible Voter Person
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '634DB1BD-07DA-4748-A819-E9BDA2A5C15E',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Person',
    s.[PersonID],
    1, 0, 0, 0,
    CAST(0 AS TINYINT),
    0, 0,
    N'Owner',
    '634DB1BD-07DA-4748-A819-E9BDA2A5C15E',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[EligibleVoter] AS s
WHERE s.[ID] IS NOT NULL
  AND s.[PersonID] IS NOT NULL
  AND s.[Status] = N'Eligible'
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'Person'
        AND ex.[PrincipalID] = s.[PersonID]
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '634DB1BD-07DA-4748-A819-E9BDA2A5C15E'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

-- Backfill Voting Tier-2 Projector grants (Election, BallotComment, CommentResolution, ElectionCertification)
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT g.[EntityID], g.[RecordUUID], g.[RecordKey], g.[PrincipalType], g.[PrincipalID],
       g.[CanRead], g.[CanUpdate], g.[CanDelete], g.[CanShare],
       g.[MaxVisibilityTier], g.[InheritUpHierarchy], g.[PropagatesToLinked],
       N'Projector', g.[SourceEntityID], g.[SourceRecordKey], NULL
FROM (
    SELECT CAST('1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE' AS UNIQUEIDENTIFIER) AS [EntityID], e.[ID] AS [RecordUUID], LOWER(CONVERT(NVARCHAR(36), e.[ID])) AS [RecordKey],
           N'Role' AS [PrincipalType], CAST('EDA2BC1F-52A2-4E26-AC66-359759CF3F6E' AS UNIQUEIDENTIFIER) AS [PrincipalID],
           1 AS [CanRead], 1 AS [CanUpdate], 1 AS [CanDelete], 1 AS [CanShare], 0 AS [MaxVisibilityTier], 0 AS [InheritUpHierarchy], 1 AS [PropagatesToLinked],
           CAST('1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE' AS UNIQUEIDENTIFIER) AS [SourceEntityID], LOWER(CONVERT(NVARCHAR(250), e.[ID])) AS [SourceRecordKey]
    FROM [${flyway:defaultSchema}].[Election] AS e
    UNION ALL
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', e.[ID], LOWER(CONVERT(NVARCHAR(36), e.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
           1, 0, 0, 0, 0, 0, 1, '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', LOWER(CONVERT(NVARCHAR(250), e.[ID]))
    FROM [${flyway:defaultSchema}].[Election] AS e
    UNION ALL
    SELECT '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', e.[ID], LOWER(CONVERT(NVARCHAR(36), e.[ID])), N'Everyone', NULL,
           1, 0, 0, 0, 1, 0, 1, '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', LOWER(CONVERT(NVARCHAR(250), e.[ID]))
    FROM [${flyway:defaultSchema}].[Election] AS e WHERE e.[RollFrozenAt] IS NOT NULL
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', bc.[ID], LOWER(CONVERT(NVARCHAR(36), bc.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
           1, 1, 1, 0, 0, 0, 0, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), bc.[ID]))
    FROM [${flyway:defaultSchema}].[BallotComment] AS bc
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', bc.[ID], LOWER(CONVERT(NVARCHAR(36), bc.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
           1, 0, 0, 0, 0, 0, 0, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), bc.[ID]))
    FROM [${flyway:defaultSchema}].[BallotComment] AS bc
    UNION ALL
    SELECT '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', bc.[ID], LOWER(CONVERT(NVARCHAR(36), bc.[ID])), N'Everyone', NULL,
           1, 0, 0, 0, 1, 0, 0, '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', LOWER(CONVERT(NVARCHAR(250), bc.[ID]))
    FROM [${flyway:defaultSchema}].[BallotComment] AS bc
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
    WHERE e.[SecrecyMode] = N'Open' AND e.[RollFrozenAt] IS NOT NULL
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', cr.[ID], LOWER(CONVERT(NVARCHAR(36), cr.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
           1, 1, 1, 0, 0, 0, 0, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), cr.[ID]))
    FROM [${flyway:defaultSchema}].[CommentResolution] AS cr
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', cr.[ID], LOWER(CONVERT(NVARCHAR(36), cr.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
           1, 0, 0, 0, 0, 0, 0, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), cr.[ID]))
    FROM [${flyway:defaultSchema}].[CommentResolution] AS cr
    UNION ALL
    SELECT 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', cr.[ID], LOWER(CONVERT(NVARCHAR(36), cr.[ID])), N'Everyone', NULL,
           1, 0, 0, 0, 1, 0, 0, 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', LOWER(CONVERT(NVARCHAR(250), cr.[ID]))
    FROM [${flyway:defaultSchema}].[CommentResolution] AS cr
    INNER JOIN [${flyway:defaultSchema}].[BallotComment] AS bc ON bc.[ID] = cr.[BallotCommentID]
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = bc.[ContestID]
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
    WHERE e.[SecrecyMode] = N'Open' AND e.[RollFrozenAt] IS NOT NULL
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B', ec.[ID], LOWER(CONVERT(NVARCHAR(36), ec.[ID])), N'Role', 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E',
           1, 1, 0, 0, 0, 0, 1, '4AC62C10-49CA-4ED3-9F10-31F301BA057B', LOWER(CONVERT(NVARCHAR(250), ec.[ID]))
    FROM [${flyway:defaultSchema}].[ElectionCertification] AS ec
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B', ec.[ID], LOWER(CONVERT(NVARCHAR(36), ec.[ID])), N'Role', 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4',
           1, 0, 0, 0, 0, 0, 1, '4AC62C10-49CA-4ED3-9F10-31F301BA057B', LOWER(CONVERT(NVARCHAR(250), ec.[ID]))
    FROM [${flyway:defaultSchema}].[ElectionCertification] AS ec
    UNION ALL
    SELECT '4AC62C10-49CA-4ED3-9F10-31F301BA057B', ec.[ID], LOWER(CONVERT(NVARCHAR(36), ec.[ID])), N'Everyone', NULL,
           1, 0, 0, 0, 1, 0, 1, '4AC62C10-49CA-4ED3-9F10-31F301BA057B', LOWER(CONVERT(NVARCHAR(250), ec.[ID]))
    FROM [${flyway:defaultSchema}].[ElectionCertification] AS ec WHERE ec.[Status] = N'Certified'
    UNION ALL
    SELECT DISTINCT '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', res.[ID], LOWER(CONVERT(NVARCHAR(36), res.[ID])), cg.[PrincipalType], cg.[PrincipalID],
           1, 0, 0, 0, cg.[MaxVisibilityTier], 0, 1, '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', LOWER(CONVERT(NVARCHAR(250), res.[ID]))
    FROM [${flyway:defaultSchema}].[ContestResult] AS res
    INNER JOIN [${flyway:defaultSchema}].[Contest] AS c ON c.[ID] = res.[ContestID]
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = c.[ElectionID]
    CROSS APPLY (
        SELECT N'Role' AS [PrincipalType], CAST('EDA2BC1F-52A2-4E26-AC66-359759CF3F6E' AS UNIQUEIDENTIFIER) AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
        UNION ALL
        SELECT N'Role', CAST('F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4' AS UNIQUEIDENTIFIER), CAST(0 AS TINYINT)
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[Participation] AS p
        INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
        WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
          AND res.[BallotsCounted] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')))
          AND (
              (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
              OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
          )
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
        WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
          AND res.[BallotsCounted] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
          AND e.[ResultsAudience] = N'Eligible'
        UNION ALL
        SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
        WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'HostMembers' AND e.[Status] <> N'Cancelled'
          AND res.[BallotsCounted] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
        UNION ALL
        SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
        WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'Public' AND e.[Status] <> N'Cancelled'
          AND res.[BallotsCounted] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
    ) AS cg
    UNION ALL
    SELECT DISTINCT '86A7D23B-65C9-4B68-82A1-91E9915568B8', rs.[ID], LOWER(CONVERT(NVARCHAR(36), rs.[ID])), sg.[PrincipalType], sg.[PrincipalID],
           1, 0, 0, 0, sg.[MaxVisibilityTier], 0, 0, '86A7D23B-65C9-4B68-82A1-91E9915568B8', LOWER(CONVERT(NVARCHAR(250), rs.[ID]))
    FROM [${flyway:defaultSchema}].[ResultSnapshot] AS rs
    INNER JOIN [${flyway:defaultSchema}].[Election] AS e ON e.[ID] = rs.[ElectionID]
    CROSS APPLY (
        SELECT N'Role' AS [PrincipalType], CAST('EDA2BC1F-52A2-4E26-AC66-359759CF3F6E' AS UNIQUEIDENTIFIER) AS [PrincipalID], CAST(0 AS TINYINT) AS [MaxVisibilityTier]
        UNION ALL
        SELECT N'Role', CAST('F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4' AS UNIQUEIDENTIFIER), CAST(0 AS TINYINT)
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[Participation] AS p
        INNER JOIN [${flyway:defaultSchema}].[EligibleVoter] AS ev ON ev.[ID] = p.[EligibleVoterID]
        WHERE p.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
          AND rs.[BallotCount] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] IN (N'Live', N'AfterVoting')))
          AND (
              (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting')
              OR (NOT (e.[Status] IN (N'Draft', N'Nominations', N'Ready', N'Open') AND e.[ResultsTiming] = N'AfterVoting') AND e.[ResultsAudience] = N'Voters')
          )
        UNION ALL
        SELECT N'Person', ev.[PersonID], CAST(0 AS TINYINT)
        FROM [${flyway:defaultSchema}].[EligibleVoter] AS ev
        WHERE ev.[ElectionID] = e.[ID] AND ev.[Status] = N'Eligible'
          AND e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] <> N'Administrators' AND e.[Status] <> N'Cancelled'
          AND rs.[BallotCount] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
          AND e.[ResultsAudience] = N'Eligible'
        UNION ALL
        SELECT N'Everyone', CAST(NULL AS UNIQUEIDENTIFIER), CAST(1 AS TINYINT)
        WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'HostMembers' AND e.[Status] <> N'Cancelled'
          AND rs.[BallotCount] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
        UNION ALL
        SELECT N'Public', CAST(NULL AS UNIQUEIDENTIFIER), CAST(3 AS TINYINT)
        WHERE e.[ResultsTiming] <> N'AdministratorsOnly' AND e.[ResultsAudience] = N'Public' AND e.[Status] <> N'Cancelled'
          AND rs.[BallotCount] >= e.[ResultsMinCast]
          AND ((e.[Status] IN (N'Closed', N'Tallied', N'Certified')) OR (e.[RollFrozenAt] IS NOT NULL AND e.[ResultsTiming] = N'Live'))
    ) AS sg
) AS g
WHERE NOT EXISTS (
    SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
    WHERE ex.[EntityID] = g.[EntityID] AND ex.[RecordKey] = g.[RecordKey]
      AND ex.[PrincipalType] = g.[PrincipalType]
      AND ((ex.[PrincipalID] IS NULL AND g.[PrincipalID] IS NULL) OR ex.[PrincipalID] = g.[PrincipalID])
      AND ex.[SourceKind] = N'Projector' AND ex.[SourceEntityID] = g.[SourceEntityID] AND ex.[SourceRecordKey] = g.[SourceRecordKey]
);

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'FE2CF17A-7EA6-4918-B571-C43B603B401C'
WHERE [EntityID] = '1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = '4FABF294-8C04-4B9D-B9F6-4C8370206540'
WHERE [EntityID] = '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'EA04B252-928B-4A32-9532-271BEB193F88'
WHERE [EntityID] = '312200F9-A911-4153-BCB2-1C553575C3D0'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'DEF8AE15-64C6-47B0-B1BA-EB0F0A3AC702'
WHERE [EntityID] = '37A6CF91-CB18-4DF7-A92F-729505D2F8EE'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = '7B32EAFB-1920-4CF6-8E26-BB458F0F1E30'
WHERE [EntityID] = '6498C0AE-6A46-4559-952C-D0E14BE0C0B9'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = '6D948D4E-95C0-46C5-8B1F-28B41CB97758'
WHERE [EntityID] = 'BA0A7257-0427-4ABB-8385-D49A7226D6DC'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'C00396CA-05BC-429C-AB62-C2428481A8A7'
WHERE [EntityID] = '4AC62C10-49CA-4ED3-9F10-31F301BA057B'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'DDE2D912-DD5F-4D88-A0A5-E34AEBF74F1E'
WHERE [EntityID] = '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[Entity]
SET [RecordAccessModel] = N'RecordGrant'
WHERE [ID] IN ('1CDB21F9-F6B6-4E5D-ABA8-5ED6231813FE', '1C6E11AF-A7F5-4BDE-A2FF-88C41D7C2A42', '312200F9-A911-4153-BCB2-1C553575C3D0', '37A6CF91-CB18-4DF7-A92F-729505D2F8EE', '6498C0AE-6A46-4559-952C-D0E14BE0C0B9', 'BA0A7257-0427-4ABB-8385-D49A7226D6DC', '4AC62C10-49CA-4ED3-9F10-31F301BA057B', '648B42B0-CEBD-41F3-B58C-CB23CF6DCB1A', '634DB1BD-07DA-4748-A819-E9BDA2A5C15E', '2E90B8AE-5AAC-44B8-9E0C-8ADEFADD28E8', '41EA8F4E-0084-4E8A-97EC-06B28F7C5CC7', '86A7D23B-65C9-4B68-82A1-91E9915568B8', '2834E279-F9C2-4246-86D9-186554B2564A');

COMMIT TRANSACTION;
GO

-- Refresh the base view and register EntityField metadata for the persisted computed RecordUUID column.
-- The view selects t.*, so without the refresh and the EntityField row its column list and the
-- entity's fields disagree and generated saves fail with "Column name or number of supplied values
-- does not match table definition".
IF OBJECT_ID(N'[${flyway:defaultSchema}].[vwElectionAnchors]', N'V') IS NOT NULL
BEGIN
    EXEC sp_refreshview N'[${flyway:defaultSchema}].[vwElectionAnchors]';
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM [${mjSchema}].[EntityField]
    WHERE [ID] = '407A6E6F-690D-4489-B3A3-7FFF04E979A7'
       OR ([EntityID] = '2834E279-F9C2-4246-86D9-186554B2564A' AND [Name] = N'RecordUUID')
)
BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    ([ID], [EntityID], [Sequence], [Name], [DisplayName], [Description], [Type], [Length], [Precision], [Scale],
     [AllowsNull], [DefaultValue], [AutoIncrement], [AllowUpdateAPI], [IsVirtual], [IsComputed],
     [RelatedEntityID], [RelatedEntityFieldName], [IsNameField], [IncludeInUserSearchAPI],
     [IncludeRelatedEntityNameFieldInBaseView], [DefaultInView], [IsPrimaryKey], [IsUnique],
     [RelatedEntityDisplayType], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES
    ('407A6E6F-690D-4489-B3A3-7FFF04E979A7', '2834E279-F9C2-4246-86D9-186554B2564A',
     (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '2834E279-F9C2-4246-86D9-186554B2564A'),
     N'RecordUUID', N'Record UUID',
     N'Persisted computed UUID parsed from RecordID (a raw UUID or the ''ID|<uuid>'' CompositeKey format; NULL otherwise) for indexed RecordAccessGrant RLS seeks.',
     N'uniqueidentifier', 16, 0, 0, 1, NULL, 0, 0, 1, 1, NULL, NULL, 0, 0, 0, 0, 0, 0, N'Search', GETUTCDATE(), GETUTCDATE());
END;
GO
