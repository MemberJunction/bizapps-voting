import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { UserInfo } from '@memberjunction/core';
import { NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import {
    ComputeBallotCommentGrants,
    ComputeCertificationGrants,
    ComputeElectionGrants,
    ComputeResultsGrants,
    ELECTION_INSPECTOR_ROLE_ID,
    FORBIDDEN_BALLOT_BOX_ENTITIES,
    IsVotingOversightRoleId,
    VOTING_ADMINISTRATOR_ROLE_ID,
    VOTING_ENTITY_NAMES,
    VotingRecordAccessProjector,
    type BallotCommentAccessSnapshot,
    type CommentResolutionAccessSnapshot,
    type ContestResultAccessSnapshot,
    type ElectionAccessSnapshot,
    type ElectionCertificationAccessSnapshot,
    type EligibleVoterAccessSnapshot,
    type ParticipationAccessSnapshot,
    type RecordAccessGrantSpec,
    type ResultSnapshotAccessSnapshot,
    type VotingAccessDataPort,
    type VotingGrantSourceKind,
} from '../record-access/VotingRecordAccessProjector.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const MOCK_USER = { ID: '11111111-1111-4111-8111-111111111111', Name: 'System' } as UserInfo;
const ELECTION_A = 'A1111111-1111-4111-8111-111111111111';
const ELECTION_B = 'B2222222-2222-4222-8222-222222222222';
const CONTEST_A = 'C1111111-1111-4111-8111-111111111111';
const COMMENT_A = 'D1111111-1111-4111-8111-111111111111';
const RESOLUTION_A = 'E1111111-1111-4111-8111-111111111111';
const CERT_A = 'F1111111-1111-4111-8111-111111111111';
const RESULT_A = '12111111-1111-4111-8111-111111111111';
const SNAPSHOT_A = '13111111-1111-4111-8111-111111111111';
const VOTER_PERSON_1 = '21111111-1111-4111-8111-111111111111';
const VOTER_PERSON_2 = '22222222-2222-4222-8222-222222222222';
const REMOVED_PERSON = '23333333-3333-4333-8333-333333333333';

class InMemoryVotingPort implements VotingAccessDataPort {
    public elections: ElectionAccessSnapshot[] = [];
    public comments: BallotCommentAccessSnapshot[] = [];
    public resolutions: CommentResolutionAccessSnapshot[] = [];
    public certifications: ElectionCertificationAccessSnapshot[] = [];
    public contestResults: ContestResultAccessSnapshot[] = [];
    public snapshots: ResultSnapshotAccessSnapshot[] = [];
    public eligibleVoters: EligibleVoterAccessSnapshot[] = [];
    public participations: ParticipationAccessSnapshot[] = [];
    public store = new Map<string, Map<string, readonly RecordAccessGrantSpec[]>>();

    async LoadElections(): Promise<readonly ElectionAccessSnapshot[]> {
        return this.elections;
    }
    async LoadBallotComments(): Promise<readonly BallotCommentAccessSnapshot[]> {
        return this.comments;
    }
    async LoadCommentResolutions(): Promise<readonly CommentResolutionAccessSnapshot[]> {
        return this.resolutions;
    }
    async LoadCertifications(): Promise<readonly ElectionCertificationAccessSnapshot[]> {
        return this.certifications;
    }
    async LoadContestResults(): Promise<readonly ContestResultAccessSnapshot[]> {
        return this.contestResults;
    }
    async LoadResultSnapshots(): Promise<readonly ResultSnapshotAccessSnapshot[]> {
        return this.snapshots;
    }
    async LoadEligibleVoters(): Promise<readonly EligibleVoterAccessSnapshot[]> {
        return this.eligibleVoters;
    }
    async LoadParticipations(): Promise<readonly ParticipationAccessSnapshot[]> {
        return this.participations;
    }

    async SyncRecordGrants(
        entityName: string,
        recordKey: string,
        _sourceKind: VotingGrantSourceKind,
        _sourceEntityName: string,
        _sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[]
    ): Promise<{ upserted: number; deleted: number }> {
        let entityMap = this.store.get(entityName);
        if (!entityMap) {
            entityMap = new Map();
            this.store.set(entityName, entityMap);
        }
        const normKey = NormalizeUUID(recordKey);
        const prev = entityMap.get(normKey) ?? [];
        entityMap.set(normKey, [...grants]);
        const deleted = Math.max(0, prev.length - grants.length);
        return { upserted: grants.length, deleted };
    }

    async ListExistingProjectedGrants(
        entityName: string
    ): Promise<readonly { RecordKey: string; Grant: RecordAccessGrantSpec }[]> {
        const entityMap = this.store.get(entityName);
        if (!entityMap) return [];
        const rows: { RecordKey: string; Grant: RecordAccessGrantSpec }[] = [];
        for (const [rk, list] of entityMap.entries()) {
            for (const g of list) {
                rows.push({ RecordKey: rk, Grant: g });
            }
        }
        return rows;
    }
}

function baseElection(overrides: Partial<ElectionAccessSnapshot> = {}): ElectionAccessSnapshot {
    return {
        ID: ELECTION_A,
        Status: 'Draft',
        SecrecyMode: 'Secret',
        RollFrozenAt: null,
        ResultsTiming: 'AfterClose',
        ResultsAudience: 'HostMembers',
        ResultsMinCast: 5,
        ...overrides,
    };
}

describe('VotingRecordAccessProjector — Freeze, Secrecy, Certification & Results Semantics', () => {
    it('withholds Everyone/Public grants on unfrozen elections and emits Everyone only once RollFrozenAt is set', () => {
        const unfrozen = ComputeElectionGrants(baseElection({ RollFrozenAt: null }));
        expect(unfrozen.some((g) => g.PrincipalType === 'Everyone' || g.PrincipalType === 'Public')).toBe(false);
        expect(unfrozen.map((g) => g.PrincipalID)).toEqual([VOTING_ADMINISTRATOR_ROLE_ID, ELECTION_INSPECTOR_ROLE_ID]);

        const frozen = ComputeElectionGrants(baseElection({ Status: 'Open', RollFrozenAt: '2026-12-08T12:00:00Z' }));
        const everyone = frozen.find((g) => g.PrincipalType === 'Everyone');
        expect(everyone).toBeDefined();
        expect(everyone?.PrincipalID).toBeNull();
        expect(everyone?.CanRead).toBe(true);
        expect(everyone?.CanUpdate).toBe(false);
        expect(everyone?.MaxVisibilityTier).toBe(1);
    });

    it('enforces ballot secrecy: Secret and Confidential ballots NEVER grant Everyone even when frozen or certified', () => {
        const secretFrozen = baseElection({
            Status: 'Certified',
            SecrecyMode: 'Secret',
            RollFrozenAt: '2026-12-08T12:00:00Z',
        });
        const secretGrants = ComputeBallotCommentGrants(secretFrozen);
        expect(secretGrants.some((g) => g.PrincipalType === 'Everyone' || g.PrincipalType === 'Public')).toBe(false);
        expect(secretGrants.every((g) => IsVotingOversightRoleId(g.PrincipalID))).toBe(true);

        const confidentialFrozen = baseElection({
            Status: 'Certified',
            SecrecyMode: 'Confidential',
            RollFrozenAt: '2026-12-08T12:00:00Z',
        });
        expect(ComputeBallotCommentGrants(confidentialFrozen).some((g) => g.PrincipalType === 'Everyone')).toBe(false);

        const openUnfrozen = baseElection({ Status: 'Draft', SecrecyMode: 'Open', RollFrozenAt: null });
        expect(ComputeBallotCommentGrants(openUnfrozen).some((g) => g.PrincipalType === 'Everyone')).toBe(false);

        const openFrozen = baseElection({
            Status: 'Open',
            SecrecyMode: 'Open',
            RollFrozenAt: '2026-12-08T12:00:00Z',
        });
        expect(ComputeBallotCommentGrants(openFrozen).some((g) => g.PrincipalType === 'Everyone')).toBe(true);
    });

    it('gates ElectionCertification visibility strictly on Status = Certified (Draft and Revoked stay admin/inspector-only)', () => {
        const draft = ComputeCertificationGrants({ ID: CERT_A, ElectionID: ELECTION_A, Status: 'Draft' });
        expect(draft.some((g) => g.PrincipalType === 'Everyone')).toBe(false);

        const certified = ComputeCertificationGrants({ ID: CERT_A, ElectionID: ELECTION_A, Status: 'Certified' });
        expect(certified.some((g) => g.PrincipalType === 'Everyone' && g.PrincipalID === null)).toBe(true);

        const revoked = ComputeCertificationGrants({ ID: CERT_A, ElectionID: ELECTION_A, Status: 'Revoked' });
        expect(revoked.some((g) => g.PrincipalType === 'Everyone')).toBe(false);
    });

    it('enforces active-vote results secrecy, ResultsMinCast k-anonymity floor, AfterVoting, and ResultsAudience scoping', () => {
        const openAfterClose = baseElection({
            Status: 'Open',
            RollFrozenAt: '2026-12-08T12:00:00Z',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Public',
            ResultsMinCast: 5,
        });
        // During active vote with AfterClose, zero non-admin grants even if 100 ballots cast
        const activeBlocked = ComputeResultsGrants({
            Election: openAfterClose,
            BallotCount: 100,
            IsCertified: false,
            EligiblePersonIds: [VOTER_PERSON_1, VOTER_PERSON_2],
            ParticipatingPersonIds: [VOTER_PERSON_1],
        });
        expect(activeBlocked.every((g) => IsVotingOversightRoleId(g.PrincipalID))).toBe(true);

        // Live timing below ResultsMinCast floor must still hide results from non-admins
        const openLive = baseElection({
            Status: 'Open',
            RollFrozenAt: '2026-12-08T12:00:00Z',
            ResultsTiming: 'Live',
            ResultsAudience: 'HostMembers',
            ResultsMinCast: 10,
        });
        const belowFloor = ComputeResultsGrants({
            Election: openLive,
            BallotCount: 4,
            IsCertified: false,
            EligiblePersonIds: [VOTER_PERSON_1],
            ParticipatingPersonIds: [VOTER_PERSON_1],
        });
        expect(belowFloor.some((g) => g.PrincipalType === 'Everyone')).toBe(false);

        const aboveFloor = ComputeResultsGrants({
            Election: openLive,
            BallotCount: 10,
            IsCertified: false,
            EligiblePersonIds: [VOTER_PERSON_1],
            ParticipatingPersonIds: [VOTER_PERSON_1],
        });
        expect(aboveFloor.some((g) => g.PrincipalType === 'Everyone')).toBe(true);

        // AfterVoting grants ONLY voters who already participated (Person1 yes, Person2 no)
        const afterVoting = baseElection({
            Status: 'Open',
            RollFrozenAt: '2026-12-08T12:00:00Z',
            ResultsTiming: 'AfterVoting',
            ResultsAudience: 'Eligible',
            ResultsMinCast: 1,
        });
        const avGrants = ComputeResultsGrants({
            Election: afterVoting,
            BallotCount: 1,
            IsCertified: false,
            EligiblePersonIds: [VOTER_PERSON_1, VOTER_PERSON_2],
            ParticipatingPersonIds: [VOTER_PERSON_1],
        });
        expect(avGrants.some((g) => g.PrincipalType === 'Person' && UUIDsEqual(g.PrincipalID!, VOTER_PERSON_1))).toBe(true);
        expect(avGrants.some((g) => g.PrincipalType === 'Person' && UUIDsEqual(g.PrincipalID!, VOTER_PERSON_2))).toBe(false);

        // Certified + Voters audience grants ONLY participating voters, never Everyone/Public
        const certifiedVotersOnly = baseElection({
            Status: 'Certified',
            RollFrozenAt: '2026-12-08T12:00:00Z',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Voters',
            ResultsMinCast: 1,
        });
        const cvGrants = ComputeResultsGrants({
            Election: certifiedVotersOnly,
            BallotCount: 20,
            IsCertified: true,
            EligiblePersonIds: [VOTER_PERSON_1, VOTER_PERSON_2],
            ParticipatingPersonIds: [VOTER_PERSON_1],
        });
        expect(cvGrants.some((g) => g.PrincipalType === 'Everyone' || g.PrincipalType === 'Public')).toBe(false);
        expect(cvGrants.some((g) => g.PrincipalType === 'Person' && UUIDsEqual(g.PrincipalID!, VOTER_PERSON_1))).toBe(true);
        expect(cvGrants.some((g) => g.PrincipalType === 'Person' && UUIDsEqual(g.PrincipalID!, VOTER_PERSON_2))).toBe(false);

        // ResultsMinCast k-anonymity floor MUST also hold post-close across Closed, Tallied, AND Certified states!
        for (const postCloseStatus of ['Closed', 'Tallied', 'Certified'] as const) {
            const postCloseBelowFloor = ComputeResultsGrants({
                Election: baseElection({
                    Status: postCloseStatus,
                    RollFrozenAt: '2026-12-08T12:00:00Z',
                    ResultsTiming: 'AfterClose',
                    ResultsAudience: 'Public',
                    ResultsMinCast: 10,
                }),
                BallotCount: 4,
                IsCertified: postCloseStatus === 'Certified',
                EligiblePersonIds: [VOTER_PERSON_1],
                ParticipatingPersonIds: [VOTER_PERSON_1],
                PropagatesToLinked: true,
            });
            expect(postCloseBelowFloor.every((g) => IsVotingOversightRoleId(g.PrincipalID))).toBe(true);
            expect(postCloseBelowFloor.every((g) => g.PropagatesToLinked === true)).toBe(true);
        }

        // Administrators audience always withholds Everyone/Public/Person
        const adminOnly = baseElection({
            Status: 'Certified',
            RollFrozenAt: '2026-12-08T12:00:00Z',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Administrators',
            ResultsMinCast: 0,
        });
        const adminGrants = ComputeResultsGrants({
            Election: adminOnly,
            BallotCount: 50,
            IsCertified: true,
            EligiblePersonIds: [VOTER_PERSON_1],
            ParticipatingPersonIds: [VOTER_PERSON_1],
        });
        expect(adminGrants.every((g) => IsVotingOversightRoleId(g.PrincipalID))).toBe(true);
    });

    it('refuses projecting grants onto secret ballot-box and credential entities', async () => {
        const projector = VotingRecordAccessProjector.Instance;
        for (const forbidden of FORBIDDEN_BALLOT_BOX_ENTITIES) {
            expect(projector.SupportedEntities.includes(forbidden)).toBe(false);
            await expect(
                projector.SyncRecordGrants(forbidden, ELECTION_A, 'Projector', forbidden, ELECTION_A, [], MOCK_USER)
            ).rejects.toThrow(/refusing to project grants/i);
            await expect(projector.ReconcileAll(MOCK_USER, forbidden)).rejects.toThrow(/protected ballot-box/i);
        }
    });

    it('ReconcileAll projects grants cleanly and CheckDrift reports zero drift after reconcile and detects revocation drift', async () => {
        const port = new InMemoryVotingPort();
        port.elections = [
            baseElection({
                ID: ELECTION_A,
                Status: 'Certified',
                SecrecyMode: 'Open',
                RollFrozenAt: '2026-12-08T10:00:00Z',
                ResultsTiming: 'AfterClose',
                ResultsAudience: 'Eligible',
                ResultsMinCast: 1,
            }),
            baseElection({
                ID: ELECTION_B,
                Status: 'Open',
                SecrecyMode: 'Secret',
                RollFrozenAt: '2026-12-08T10:00:00Z',
                ResultsTiming: 'AfterClose',
                ResultsAudience: 'Public',
                ResultsMinCast: 1,
            }),
        ];
        port.comments = [{ ID: COMMENT_A, ContestID: CONTEST_A, ElectionID: ELECTION_A }];
        port.resolutions = [{ ID: RESOLUTION_A, BallotCommentID: COMMENT_A, ElectionID: ELECTION_A }];
        port.certifications = [{ ID: CERT_A, ElectionID: ELECTION_A, Status: 'Certified' }];
        port.contestResults = [{ ID: RESULT_A, ContestID: CONTEST_A, ElectionID: ELECTION_A, BallotsCounted: 12, IsFinal: true }];
        port.snapshots = [{ ID: SNAPSHOT_A, ElectionID: ELECTION_B, BallotCount: 12 }];
        port.eligibleVoters = [
            { ID: '31111111-1111-4111-8111-111111111111', ElectionID: ELECTION_A, PersonID: VOTER_PERSON_1, Status: 'Eligible' },
            { ID: '32222222-2222-4222-8222-222222222222', ElectionID: ELECTION_A, PersonID: REMOVED_PERSON, Status: 'Removed' },
        ];
        port.participations = [{ ElectionID: ELECTION_A, PersonID: VOTER_PERSON_1 }];

        const projector = VotingRecordAccessProjector.Instance;
        projector.SetDataPort(port);

        const rec = await projector.ReconcileAll(MOCK_USER);
        expect(rec.RecordsScanned).toBe(7);
        expect(rec.GrantsUpserted).toBeGreaterThan(10);

        // Eligible voter gets ContestResult grant (PropagatesToLinked = true for ContestOptionResult); Removed voter does NOT
        const resultGrants = port.store.get(VOTING_ENTITY_NAMES.ContestResults)?.get(NormalizeUUID(RESULT_A)) ?? [];
        expect(resultGrants.some((g) => g.PrincipalType === 'Person' && UUIDsEqual(g.PrincipalID!, VOTER_PERSON_1))).toBe(true);
        expect(resultGrants.some((g) => g.PrincipalType === 'Person' && UUIDsEqual(g.PrincipalID!, REMOVED_PERSON))).toBe(false);
        expect(resultGrants.every((g) => g.PropagatesToLinked === true)).toBe(true);
        expect(projector.SupportedEntities).toContain(VOTING_ENTITY_NAMES.ContestOptionResults);

        // Secret active election snapshot must have ZERO Everyone/Public grants
        const snapGrants = port.store.get(VOTING_ENTITY_NAMES.ResultSnapshots)?.get(NormalizeUUID(SNAPSHOT_A)) ?? [];
        expect(snapGrants.some((g) => g.PrincipalType === 'Everyone' || g.PrincipalType === 'Public')).toBe(false);

        // Zero drift immediately after ReconcileAll
        const cleanDrift = await projector.CheckDrift(MOCK_USER);
        expect(cleanDrift.every((d) => !d.HasDrift)).toBe(true);

        // Simulate certification revocation without re-running ReconcileAll -> CheckDrift MUST detect drift!
        port.certifications = [{ ID: CERT_A, ElectionID: ELECTION_A, Status: 'Revoked' }];
        const drifted = await projector.CheckDrift(MOCK_USER, VOTING_ENTITY_NAMES.ElectionCertifications);
        expect(drifted).toHaveLength(1);
        expect(drifted[0].HasDrift).toBe(true);
        expect(drifted[0].OrphanedCount).toBe(1);

        // Reconcile heals drift and deletes Everyone grant
        const healed = await projector.ReconcileAll(MOCK_USER, VOTING_ENTITY_NAMES.ElectionCertifications);
        expect(healed.GrantsDeleted).toBe(1);
        const afterHeal = await projector.CheckDrift(MOCK_USER, VOTING_ENTITY_NAMES.ElectionCertifications);
        expect(afterHeal[0].HasDrift).toBe(false);

        // Deleting a ResultSnapshot must purge its orphaned grants during ReconcileAll!
        port.snapshots = [];
        const purgeOutcome = await projector.ReconcileAll(MOCK_USER, VOTING_ENTITY_NAMES.ResultSnapshots);
        expect(purgeOutcome.GrantsDeleted).toBeGreaterThan(0);
        const snapAfterPurge = port.store.get(VOTING_ENTITY_NAMES.ResultSnapshots)?.get(NormalizeUUID(SNAPSHOT_A)) ?? [];
        expect(snapAfterPurge).toHaveLength(0);

        // Removing ALL eligible voters from an election MUST revoke Voters/AfterVoting grants even if Participation rows remain!
        port.elections[0] = baseElection({
            ID: ELECTION_A,
            Status: 'Certified',
            SecrecyMode: 'Open',
            RollFrozenAt: '2026-12-08T10:00:00Z',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Voters',
            ResultsMinCast: 1,
        });
        port.eligibleVoters = [];
        await projector.ReconcileAll(MOCK_USER, VOTING_ENTITY_NAMES.ContestResults);
        const afterAllRemoved = port.store.get(VOTING_ENTITY_NAMES.ContestResults)?.get(NormalizeUUID(RESULT_A)) ?? [];
        expect(afterAllRemoved.some((g) => g.PrincipalType === 'Person')).toBe(false);
        const driftAfterAllRemoved = await projector.CheckDrift(MOCK_USER, VOTING_ENTITY_NAMES.ContestResults);
        expect(driftAfterAllRemoved[0].HasDrift).toBe(false);
    });

    it('ships paired SQL Server and PostgreSQL migrations exiting LegacyRowFilter cleanly', () => {
        const ss = fs.readFileSync(
            path.join(REPO_ROOT, 'migrations/V202612081500__v6.3.x__RecordAccess_RLS.sql'),
            'utf8'
        );
        const pg = fs.readFileSync(
            path.join(REPO_ROOT, 'migrations-pg/V202612081500__v6.3.x__RecordAccess_RLS.pg.sql'),
            'utf8'
        );
        expect(ss.indexOf('SET QUOTED_IDENTIFIER ON;')).toBeLessThan(ss.indexOf('ADD [RecordUUID] AS TRY_CONVERT'));
        expect(ss).toContain('trgContestResult_ProjectVotingRecordAccess');
        expect(ss).toContain('trgResultSnapshot_ProjectVotingRecordAccess');
        expect(ss).toContain('trgParticipation_ProjectVotingRecordAccess');
        expect(pg).toContain('trgContestResult_ProjectVotingRecordAccess_func');
        expect(pg).toContain('trgResultSnapshot_ProjectVotingRecordAccess_func');
        expect(pg).toContain('trgParticipation_ProjectVotingRecordAccess_func');
        expect(pg).toContain('REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgElection_ProjectVotingRecordAccess_func"() FROM PUBLIC;');
        expect(pg).toContain('REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgContestResult_ProjectVotingRecordAccess_func"() FROM PUBLIC;');
        expect(pg).toContain('REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgResultSnapshot_ProjectVotingRecordAccess_func"() FROM PUBLIC;');
        expect(pg).toContain('REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgParticipation_ProjectVotingRecordAccess_func"() FROM PUBLIC;');
        expect(ss).toContain("SET [RecordAccessModel] = N'RecordGrant'");
        expect(pg).toContain(`SET "RecordAccessModel" = 'RecordGrant'`);
        expect(ss.indexOf('INSERT INTO [${mjSchema}].[RecordAccessGrant]')).toBeLessThan(
            ss.indexOf("SET [RecordAccessModel] = N'RecordGrant'")
        );
        expect(pg.indexOf('INSERT INTO "${mjSchema}"."RecordAccessGrant"')).toBeLessThan(
            pg.indexOf(`SET "RecordAccessModel" = 'RecordGrant'`)
        );
        // ContestResult policy sets PropagatesToLinked = true for ContestOptionResult inheritance
        const policies = JSON.parse(
            fs.readFileSync(path.join(REPO_ROOT, 'metadata/entity-access-policies/.entity-access-policies.json'), 'utf8')
        ) as Array<{ fields: { Name: string; PropagatesToLinked: boolean } }>;
        const crPol = policies.find((p) => p.fields.Name.startsWith('ContestResults:'));
        expect(crPol?.fields.PropagatesToLinked).toBe(true);

        // ElectionAnchor polymorphic FK declaration exists
        const polyFk = fs.readFileSync(
            path.join(REPO_ROOT, 'metadata/entities/.polymorphic-fk-entity-fields.json'),
            'utf8'
        );
        expect(polyFk).toContain('MJ_BizApps_Voting: Election Anchors');
        expect(polyFk).toContain('"EntityIDFieldName": "EntityID"');
        // Ensure all 8 previously LegacyRowFilter filters carry PostgreSQL PlatformVariants
        const filters = JSON.parse(
            fs.readFileSync(
                path.join(REPO_ROOT, 'metadata/row-level-security-filters/.voting-row-level-security-filters.json'),
                'utf8'
            )
        ) as Array<{ fields: { FilterText: string; PlatformVariants?: string } }>;
        expect(filters).toHaveLength(8);
        for (const f of filters) {
            expect(f.fields.FilterText).toContain('RecordAccessGrant');
            expect(f.fields.PlatformVariants).toBeDefined();
            const pv = JSON.parse(f.fields.PlatformVariants!) as { FilterText?: { postgresql?: string } };
            expect(pv.FilterText?.postgresql).toContain('RecordAccessGrant');
        }
    });
});
