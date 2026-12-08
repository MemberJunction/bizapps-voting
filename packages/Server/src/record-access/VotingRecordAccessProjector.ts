/**
 * Tier-2 Record Access Projector for `bizapps-voting` (`IRecordAccessProjector`).
 *
 * Projects stateful Voting freeze, ballot secrecy, certification, and results-timing/audience
 * semantics into `__mj.RecordAccessGrant` so all 8 formerly-`LegacyRowFilter` entities plus
 * results/voter/anchor entities run under `Native / Native` database RLS on SQL Server and PostgreSQL.
 *
 * Security invariants enforced here:
 *  1. Unfrozen elections (`RollFrozenAt === null`) NEVER receive `Everyone` or `Public` grants
 *     (prevents leaking draft inline CSV voter rolls in `EligibilitySourceSettings`).
 *  2. Ballot secrecy: `Secret` and `Confidential` elections NEVER emit `Everyone`, `Public`, or
 *     voter grants on `BallotComment` or `CommentResolution` — during or after the election.
 *     Only `SecrecyMode === 'Open'` with `RollFrozenAt !== null` admits `Everyone`.
 *  3. Certification lifecycle: `ElectionCertification` (and `ParentInherit` `ElectionCertifier`)
 *     emits `Everyone` strictly when `Status === 'Certified'`; `Draft` and `Revoked` stay
 *     confined to `Voting Administrator` and `Election Inspector`.
 *  4. Results timing & audience: during active voting (`Draft`/`Nominations`/`Ready`/`Open`),
 *     `AfterClose` and `AdministratorsOnly` emit ZERO non-admin grants on `ContestResult` and
 *     `ResultSnapshot`; `Live` and `AfterVoting` obey `ResultsMinCast` and `ResultsAudience`.
 *  5. Secret ballot box unlinkability: `CastBallot`, `BallotSelection`, `BallotAttribution`,
 *     `ContestRunningTally`, and `VoterCredential` are strictly excluded from projection.
 */
import { createHash } from 'node:crypto';
import { Metadata, RunView, UserInfo } from '@memberjunction/core';
import * as CoreEntitiesServer from '@memberjunction/core-entities-server';
import { BaseSingleton, IsValidUUID, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';

export const VOTING_ADMINISTRATOR_ROLE_ID = 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E';
export const ELECTION_INSPECTOR_ROLE_ID = 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4';

export const VOTING_ENTITY_NAMES = Object.freeze({
    Elections: 'MJ_BizApps_Voting: Elections',
    Contests: 'MJ_BizApps_Voting: Contests',
    ContestOptions: 'MJ_BizApps_Voting: Contest Options',
    StandardsBallotElections: 'MJ_BizApps_Voting: Standards Ballot Elections',
    BallotComments: 'MJ_BizApps_Voting: Ballot Comments',
    CommentResolutions: 'MJ_BizApps_Voting: Comment Resolutions',
    ElectionCertifications: 'MJ_BizApps_Voting: Election Certifications',
    ElectionCertifiers: 'MJ_BizApps_Voting: Election Certifiers',
    EligibleVoters: 'MJ_BizApps_Voting: Eligible Voters',
    ContestResults: 'MJ_BizApps_Voting: Contest Results',
    ContestOptionResults: 'MJ_BizApps_Voting: Contest Option Results',
    ResultSnapshots: 'MJ_BizApps_Voting: Result Snapshots',
    ElectionAnchors: 'MJ_BizApps_Voting: Election Anchors',
} as const);

/** Ballot-box & credential tables that must NEVER receive RecordAccessGrant projections. */
export const FORBIDDEN_BALLOT_BOX_ENTITIES: ReadonlySet<string> = new Set([
    'MJ_BizApps_Voting: Cast Ballots',
    'MJ_BizApps_Voting: Ballot Selections',
    'MJ_BizApps_Voting: Ballot Attributions',
    'MJ_BizApps_Voting: Contest Running Tallies',
    'MJ_BizApps_Voting: Voter Credentials',
]);

export type VotingPrincipalType =
    | 'User'
    | 'Role'
    | 'Employee'
    | 'Person'
    | 'Company'
    | 'Organization'
    | 'Space'
    | 'Committee'
    | 'OrgSeat'
    | 'Queue'
    | 'Forum'
    | 'Everyone'
    | 'Public';

export type VotingGrantSourceKind =
    | 'Owner'
    | 'Team'
    | 'Company'
    | 'Organization'
    | 'Visibility'
    | 'ParentInherit'
    | 'AccessControlRule'
    | 'ResourcePermission'
    | 'ArtifactPermission'
    | 'CollectionPermission'
    | 'SpaceItem'
    | 'Delegate'
    | 'Projector';

export type VotingVisibilityTier = 0 | 1 | 2 | 3;

/** Exact structural match to `@memberjunction/core-entities-server` Slice 2 `RecordAccessGrantSpec`. */
export interface RecordAccessGrantSpec {
    readonly PrincipalType: VotingPrincipalType;
    readonly PrincipalID: string | null;
    readonly CanRead: boolean;
    readonly CanUpdate?: boolean;
    readonly CanDelete?: boolean;
    readonly CanShare?: boolean;
    readonly MaxVisibilityTier: VotingVisibilityTier;
    readonly InheritUpHierarchy?: boolean;
    readonly PropagatesToLinked?: boolean;
    readonly ExpiresAt?: Date | null;
}

/** Exact structural match to `@memberjunction/core-entities-server` Slice 2 `RecordAccessReconcileResult`. */
export interface RecordAccessReconcileResult {
    readonly EntityName: string;
    readonly RecordsScanned: number;
    readonly GrantsUpserted: number;
    readonly GrantsDeleted: number;
}

/** Exact structural match to `@memberjunction/core-entities-server` Slice 2 `RecordAccessSourceDriftDetail`. */
export interface RecordAccessSourceDriftDetail {
    readonly SourceName: string;
    readonly TargetEntityName: string | null;
    readonly ExpectedCount: number;
    readonly ActualCount: number;
    readonly MissingCount: number;
    readonly OrphanedCount: number;
    readonly StaleCount: number;
    readonly ExpectedChecksum: string;
    readonly ActualChecksum: string;
    readonly HasDrift: boolean;
}

/** Exact structural match to `@memberjunction/core-entities-server` Slice 2 `IRecordAccessProjector`. */
export interface IRecordAccessProjector {
    readonly SupportedEntities: readonly string[];
    SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: VotingGrantSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo
    ): Promise<void>;
    ReconcileAll(contextUser: UserInfo, entityName?: string): Promise<RecordAccessReconcileResult>;
    CheckDrift?(contextUser: UserInfo, entityName?: string): Promise<readonly RecordAccessSourceDriftDetail[]>;
}

export type ElectionStatus =
    | 'Draft'
    | 'Nominations'
    | 'Ready'
    | 'Open'
    | 'Closed'
    | 'Tallied'
    | 'Certified'
    | 'Cancelled';

export type ElectionSecrecyMode = 'Open' | 'Confidential' | 'Secret';
export type ElectionResultsTiming = 'AfterClose' | 'AfterVoting' | 'Live' | 'AdministratorsOnly';
export type ElectionResultsAudience = 'Voters' | 'Eligible' | 'HostMembers' | 'Public' | 'Administrators';
export type CertificationStatus = 'Draft' | 'Certified' | 'Revoked';
export type EligibleVoterStatus = 'Eligible' | 'Challenged' | 'Removed';

export interface ElectionAccessSnapshot {
    readonly ID: string;
    readonly Status: ElectionStatus;
    readonly SecrecyMode: ElectionSecrecyMode;
    readonly RollFrozenAt: Date | string | null;
    readonly ResultsTiming: ElectionResultsTiming;
    readonly ResultsAudience: ElectionResultsAudience;
    readonly ResultsMinCast: number;
}

export interface BallotCommentAccessSnapshot {
    readonly ID: string;
    readonly ContestID: string;
    readonly ElectionID: string;
}

export interface CommentResolutionAccessSnapshot {
    readonly ID: string;
    readonly BallotCommentID: string;
    readonly ElectionID: string;
}

export interface ElectionCertificationAccessSnapshot {
    readonly ID: string;
    readonly ElectionID: string;
    readonly Status: CertificationStatus;
}

export interface ContestResultAccessSnapshot {
    readonly ID: string;
    readonly ContestID: string;
    readonly ElectionID: string;
    readonly BallotsCounted: number;
    readonly IsFinal: boolean;
}

export interface ResultSnapshotAccessSnapshot {
    readonly ID: string;
    readonly ElectionID: string;
    readonly BallotCount: number;
}

export interface EligibleVoterAccessSnapshot {
    readonly ID: string;
    readonly ElectionID: string;
    readonly PersonID: string;
    readonly Status: EligibleVoterStatus;
}

export interface ParticipationAccessSnapshot {
    readonly ElectionID: string;
    readonly PersonID: string;
}

/** Injectable data & grant store adapter so both live MJ Core and unit tests run deterministically. */
export interface VotingAccessDataPort {
    LoadElections(contextUser: UserInfo): Promise<readonly ElectionAccessSnapshot[]>;
    LoadBallotComments(contextUser: UserInfo): Promise<readonly BallotCommentAccessSnapshot[]>;
    LoadCommentResolutions(contextUser: UserInfo): Promise<readonly CommentResolutionAccessSnapshot[]>;
    LoadCertifications(contextUser: UserInfo): Promise<readonly ElectionCertificationAccessSnapshot[]>;
    LoadContestResults(contextUser: UserInfo): Promise<readonly ContestResultAccessSnapshot[]>;
    LoadResultSnapshots(contextUser: UserInfo): Promise<readonly ResultSnapshotAccessSnapshot[]>;
    LoadEligibleVoters(contextUser: UserInfo): Promise<readonly EligibleVoterAccessSnapshot[]>;
    LoadParticipations(contextUser: UserInfo): Promise<readonly ParticipationAccessSnapshot[]>;
    SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: VotingGrantSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo
    ): Promise<{ upserted: number; deleted: number }>;
    ListExistingProjectedGrants?(
        entityName: string,
        contextUser: UserInfo
    ): Promise<readonly { RecordKey: string; Grant: RecordAccessGrantSpec }[]>;
}

const ACTIVE_PRE_CLOSE_STATUSES: ReadonlySet<ElectionStatus> = new Set([
    'Draft',
    'Nominations',
    'Ready',
    'Open',
]);

function isFrozen(rollFrozenAt: Date | string | null | undefined): boolean {
    if (rollFrozenAt === null || rollFrozenAt === undefined) {
        return false;
    }
    if (typeof rollFrozenAt === 'string') {
        return rollFrozenAt.trim().length > 0;
    }
    return !Number.isNaN(rollFrozenAt.getTime());
}

function adminAndInspectorGrants(options: {
    adminCanUpdate: boolean;
    adminCanDelete: boolean;
    adminCanShare: boolean;
    propagatesToLinked: boolean;
}): RecordAccessGrantSpec[] {
    return [
        {
            PrincipalType: 'Role',
            PrincipalID: VOTING_ADMINISTRATOR_ROLE_ID,
            CanRead: true,
            CanUpdate: options.adminCanUpdate,
            CanDelete: options.adminCanDelete,
            CanShare: options.adminCanShare,
            MaxVisibilityTier: 0,
            InheritUpHierarchy: false,
            PropagatesToLinked: options.propagatesToLinked,
        },
        {
            PrincipalType: 'Role',
            PrincipalID: ELECTION_INSPECTOR_ROLE_ID,
            CanRead: true,
            CanUpdate: false,
            CanDelete: false,
            CanShare: false,
            MaxVisibilityTier: 0,
            InheritUpHierarchy: false,
            PropagatesToLinked: options.propagatesToLinked,
        },
    ];
}

/**
 * Pure grant computation for an Election row.
 * Before `RollFrozenAt`, only Voting Administrator & Election Inspector receive grants.
 * After `RollFrozenAt`, `Everyone` receives Read access (matching `Voting: Elections with a frozen roll`).
 */
export function ComputeElectionGrants(election: ElectionAccessSnapshot): readonly RecordAccessGrantSpec[] {
    const grants = adminAndInspectorGrants({
        adminCanUpdate: true,
        adminCanDelete: true,
        adminCanShare: true,
        propagatesToLinked: true,
    });
    if (isFrozen(election.RollFrozenAt)) {
        grants.push({
            PrincipalType: 'Everyone',
            PrincipalID: null,
            CanRead: true,
            CanUpdate: false,
            CanDelete: false,
            CanShare: false,
            MaxVisibilityTier: 1,
            InheritUpHierarchy: false,
            PropagatesToLinked: true,
        });
    }
    return grants;
}

/**
 * Pure grant computation for BallotComment and CommentResolution rows.
 * Enforces strict ballot secrecy: `Everyone` is granted ONLY when `SecrecyMode === 'Open'`
 * AND `RollFrozenAt !== null`. `Secret` and `Confidential` ballots stay strictly restricted
 * to `Voting Administrator` and `Election Inspector`.
 */
export function ComputeBallotCommentGrants(election: ElectionAccessSnapshot | null): readonly RecordAccessGrantSpec[] {
    const grants = adminAndInspectorGrants({
        adminCanUpdate: true,
        adminCanDelete: true,
        adminCanShare: false,
        propagatesToLinked: false,
    });
    if (election && election.SecrecyMode === 'Open' && isFrozen(election.RollFrozenAt)) {
        grants.push({
            PrincipalType: 'Everyone',
            PrincipalID: null,
            CanRead: true,
            CanUpdate: false,
            CanDelete: false,
            CanShare: false,
            MaxVisibilityTier: 1,
            InheritUpHierarchy: false,
            PropagatesToLinked: false,
        });
    }
    return grants;
}

/**
 * Pure grant computation for ElectionCertification rows.
 * `Everyone` receives Read access strictly when `Status === 'Certified'`.
 * `Draft` and `Revoked` records stay restricted to `Voting Administrator` and `Election Inspector`.
 */
export function ComputeCertificationGrants(
    cert: ElectionCertificationAccessSnapshot
): readonly RecordAccessGrantSpec[] {
    const grants = adminAndInspectorGrants({
        adminCanUpdate: true,
        adminCanDelete: false,
        adminCanShare: false,
        propagatesToLinked: true,
    });
    if (cert.Status === 'Certified') {
        grants.push({
            PrincipalType: 'Everyone',
            PrincipalID: null,
            CanRead: true,
            CanUpdate: false,
            CanDelete: false,
            CanShare: false,
            MaxVisibilityTier: 1,
            InheritUpHierarchy: false,
            PropagatesToLinked: true,
        });
    }
    return grants;
}

/**
 * Pure grant computation for tally/results entities (`ContestResult`, `ResultSnapshot`).
 * Strictly enforces:
 *  - Active-vote secrecy (`AfterClose` blocks ALL non-admin reads while election is open)
 *  - `AdministratorsOnly` timing / `Administrators` audience always stays admin/inspector-only
 *  - `ResultsMinCast` k-anonymity floor before non-admin exposure
 *  - `AfterVoting` restricts pre-close results strictly to voters who have already cast a ballot
 *  - `ResultsAudience` scoping (`Public`, `HostMembers`, `Eligible`, `Voters`, `Administrators`)
 */
export function ComputeResultsGrants(params: {
    readonly Election: ElectionAccessSnapshot | null;
    readonly BallotCount: number;
    readonly IsCertified: boolean;
    readonly EligiblePersonIds: readonly string[];
    readonly ParticipatingPersonIds: readonly string[];
    readonly PropagatesToLinked?: boolean;
}): readonly RecordAccessGrantSpec[] {
    const propagatesToLinked = Boolean(params.PropagatesToLinked);
    const grants = adminAndInspectorGrants({
        adminCanUpdate: false,
        adminCanDelete: false,
        adminCanShare: false,
        propagatesToLinked,
    });
    const election = params.Election;
    if (!election) {
        return grants;
    }
    if (
        election.ResultsTiming === 'AdministratorsOnly' ||
        election.ResultsAudience === 'Administrators' ||
        election.Status === 'Cancelled'
    ) {
        return grants;
    }

    // Enforce the k-anonymity ResultsMinCast floor across pre-close AND post-close (Closed/Tallied/Certified) states.
    if (params.BallotCount < election.ResultsMinCast) {
        return grants;
    }

    const isPreClose = ACTIVE_PRE_CLOSE_STATUSES.has(election.Status);
    if (isPreClose) {
        if (!isFrozen(election.RollFrozenAt)) {
            return grants;
        }
        if (election.ResultsTiming === 'AfterClose') {
            return grants;
        }
        if (election.ResultsTiming === 'AfterVoting') {
            // Only eligible voters who have already voted may see interim results.
            const allowedVoters = dedupeValidUuids(params.ParticipatingPersonIds);
            for (const personId of allowedVoters) {
                grants.push(personReadGrant(personId, propagatesToLinked));
            }
            return grants;
        }
        // ResultsTiming === 'Live' and BallotCount >= ResultsMinCast -> fall through to audience scoping
    }

    switch (election.ResultsAudience) {
        case 'Public':
            grants.push({
                PrincipalType: 'Public',
                PrincipalID: null,
                CanRead: true,
                CanUpdate: false,
                CanDelete: false,
                CanShare: false,
                MaxVisibilityTier: 3,
                InheritUpHierarchy: false,
                PropagatesToLinked: propagatesToLinked,
            });
            break;
        case 'HostMembers':
            grants.push({
                PrincipalType: 'Everyone',
                PrincipalID: null,
                CanRead: true,
                CanUpdate: false,
                CanDelete: false,
                CanShare: false,
                MaxVisibilityTier: 1,
                InheritUpHierarchy: false,
                PropagatesToLinked: propagatesToLinked,
            });
            break;
        case 'Eligible':
            for (const personId of dedupeValidUuids(params.EligiblePersonIds)) {
                grants.push(personReadGrant(personId, propagatesToLinked));
            }
            break;
        case 'Voters':
            for (const personId of dedupeValidUuids(params.ParticipatingPersonIds)) {
                grants.push(personReadGrant(personId, propagatesToLinked));
            }
            break;
    }

    return grants;
}

function personReadGrant(personId: string, propagatesToLinked = false): RecordAccessGrantSpec {
    return {
        PrincipalType: 'Person',
        PrincipalID: NormalizeUUID(personId),
        CanRead: true,
        CanUpdate: false,
        CanDelete: false,
        CanShare: false,
        MaxVisibilityTier: 0,
        InheritUpHierarchy: false,
        PropagatesToLinked: propagatesToLinked,
    };
}

function dedupeValidUuids(ids: readonly string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const id of ids) {
        if (!id || !IsValidUUID(id)) continue;
        const norm = NormalizeUUID(id);
        if (!seen.has(norm)) {
            seen.add(norm);
            out.push(norm);
        }
    }
    return out.sort();
}

function canonicalGrantFingerprint(recordKey: string, g: RecordAccessGrantSpec): string {
    const pid = g.PrincipalID ? NormalizeUUID(g.PrincipalID) : 'NULL';
    return [
        NormalizeUUID(recordKey),
        g.PrincipalType,
        pid,
        g.CanRead ? '1' : '0',
        g.CanUpdate ? '1' : '0',
        g.CanDelete ? '1' : '0',
        g.CanShare ? '1' : '0',
        String(g.MaxVisibilityTier),
        g.InheritUpHierarchy ? '1' : '0',
        g.PropagatesToLinked !== false ? '1' : '0',
    ].join('|');
}

function checksumFingerprints(fingerprints: readonly string[]): string {
    const sorted = [...fingerprints].sort();
    return createHash('sha256').update(sorted.join('\n'), 'utf8').digest('hex');
}

interface CoreRecordAccessSyncStats {
    readonly GrantsUpserted: number;
    readonly GrantsDeleted: number;
}

interface CoreRecordAccessEngineLike {
    RegisterProjector(projector: IRecordAccessProjector): void;
    SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: VotingGrantSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo
    ): Promise<void>;
    SyncRecordGrantsWithStats?(
        entityName: string,
        recordKey: string,
        sourceKind: VotingGrantSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo
    ): Promise<CoreRecordAccessSyncStats>;
}

interface ExistingProjectedGrantRow {
    readonly RecordKey: string;
    readonly PrincipalType: VotingPrincipalType;
    readonly PrincipalID: string | null;
    readonly CanRead: boolean | number;
    readonly CanUpdate: boolean | number;
    readonly CanDelete: boolean | number;
    readonly CanShare: boolean | number;
    readonly MaxVisibilityTier: number;
    readonly InheritUpHierarchy: boolean | number;
    readonly PropagatesToLinked: boolean | number;
    readonly ExpiresAt: Date | string | null;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isCoreRecordAccessEngineLike(value: unknown): value is CoreRecordAccessEngineLike {
    if (!isObjectRecord(value)) {
        return false;
    }
    return typeof value['RegisterProjector'] === 'function' && typeof value['SyncRecordGrants'] === 'function';
}

function readOwnProperty(target: object, key: string): unknown {
    const desc = Object.getOwnPropertyDescriptor(target, key);
    if (!desc) {
        return undefined;
    }
    if ('value' in desc) {
        return desc.value;
    }
    if (typeof desc.get === 'function') {
        return desc.get.call(target);
    }
    return undefined;
}

function getCoreRecordAccessEngine(): CoreRecordAccessEngineLike | null {
    const engineClass = readOwnProperty(CoreEntitiesServer, 'RecordAccessEngine');
    if (typeof engineClass !== 'function' && !isObjectRecord(engineClass)) {
        return null;
    }
    const instance = readOwnProperty(engineClass, 'Instance');
    return isCoreRecordAccessEngineLike(instance) ? instance : null;
}

function assertRunViewSuccess(entityName: string, res: { Success: boolean; ErrorMessage?: string }): void {
    if (!res.Success) {
        throw new Error(
            `VotingRecordAccessProjector: failed to load '${entityName}': ${res.ErrorMessage ?? 'RunView returned Success=false'}`
        );
    }
}

function toVisibilityTier(raw: number): VotingVisibilityTier {
    if (raw === 0 || raw === 1 || raw === 2 || raw === 3) {
        return raw;
    }
    return 1;
}

/** Default live MJ RunView + Core RecordAccessEngine adapter. */
export class LiveVotingAccessDataPort implements VotingAccessDataPort {
    private readonly _rv = new RunView();

    async LoadElections(contextUser: UserInfo): Promise<readonly ElectionAccessSnapshot[]> {
        const res = await this._rv.RunView<ElectionAccessSnapshot>(
            {
                EntityName: VOTING_ENTITY_NAMES.Elections,
                Fields: ['ID', 'Status', 'SecrecyMode', 'RollFrozenAt', 'ResultsTiming', 'ResultsAudience', 'ResultsMinCast'],
                ResultType: 'simple',
            },
            contextUser
        );
        assertRunViewSuccess(VOTING_ENTITY_NAMES.Elections, res);
        return res.Results;
    }

    async LoadBallotComments(contextUser: UserInfo): Promise<readonly BallotCommentAccessSnapshot[]> {
        const [commentsRes, contestsRes] = await this._rv.RunViews(
            [
                { EntityName: VOTING_ENTITY_NAMES.BallotComments, Fields: ['ID', 'ContestID'], ResultType: 'simple' },
                { EntityName: VOTING_ENTITY_NAMES.Contests, Fields: ['ID', 'ElectionID'], ResultType: 'simple' },
            ],
            contextUser
        );
        assertRunViewSuccess(VOTING_ENTITY_NAMES.BallotComments, commentsRes);
        assertRunViewSuccess(VOTING_ENTITY_NAMES.Contests, contestsRes);
        const contestToElection = new Map<string, string>();
        for (const c of contestsRes.Results as Array<{ ID: string; ElectionID: string }>) {
            contestToElection.set(NormalizeUUID(c.ID), NormalizeUUID(c.ElectionID));
        }
        const out: BallotCommentAccessSnapshot[] = [];
        for (const bc of commentsRes.Results as Array<{ ID: string; ContestID: string }>) {
            const eid = contestToElection.get(NormalizeUUID(bc.ContestID));
            if (eid) out.push({ ID: bc.ID, ContestID: bc.ContestID, ElectionID: eid });
        }
        return out;
    }

    async LoadCommentResolutions(contextUser: UserInfo): Promise<readonly CommentResolutionAccessSnapshot[]> {
        const [resolutionsRes, comments] = await Promise.all([
            this._rv.RunView<{ ID: string; BallotCommentID: string }>(
                { EntityName: VOTING_ENTITY_NAMES.CommentResolutions, Fields: ['ID', 'BallotCommentID'], ResultType: 'simple' },
                contextUser
            ),
            this.LoadBallotComments(contextUser),
        ]);
        assertRunViewSuccess(VOTING_ENTITY_NAMES.CommentResolutions, resolutionsRes);
        const commentToElection = new Map<string, string>(
            comments.map((c) => [NormalizeUUID(c.ID), NormalizeUUID(c.ElectionID)])
        );
        const out: CommentResolutionAccessSnapshot[] = [];
        for (const cr of resolutionsRes.Results) {
            const eid = commentToElection.get(NormalizeUUID(cr.BallotCommentID));
            if (eid) out.push({ ID: cr.ID, BallotCommentID: cr.BallotCommentID, ElectionID: eid });
        }
        return out;
    }

    async LoadCertifications(contextUser: UserInfo): Promise<readonly ElectionCertificationAccessSnapshot[]> {
        const res = await this._rv.RunView<ElectionCertificationAccessSnapshot>(
            {
                EntityName: VOTING_ENTITY_NAMES.ElectionCertifications,
                Fields: ['ID', 'ElectionID', 'Status'],
                ResultType: 'simple',
            },
            contextUser
        );
        assertRunViewSuccess(VOTING_ENTITY_NAMES.ElectionCertifications, res);
        return res.Results;
    }

    async LoadContestResults(contextUser: UserInfo): Promise<readonly ContestResultAccessSnapshot[]> {
        const [resultsRes, contestsRes] = await this._rv.RunViews(
            [
                { EntityName: VOTING_ENTITY_NAMES.ContestResults, Fields: ['ID', 'ContestID', 'BallotsCounted', 'IsFinal'], ResultType: 'simple' },
                { EntityName: VOTING_ENTITY_NAMES.Contests, Fields: ['ID', 'ElectionID'], ResultType: 'simple' },
            ],
            contextUser
        );
        assertRunViewSuccess(VOTING_ENTITY_NAMES.ContestResults, resultsRes);
        assertRunViewSuccess(VOTING_ENTITY_NAMES.Contests, contestsRes);
        const contestToElection = new Map<string, string>();
        for (const c of contestsRes.Results as Array<{ ID: string; ElectionID: string }>) {
            contestToElection.set(NormalizeUUID(c.ID), NormalizeUUID(c.ElectionID));
        }
        const out: ContestResultAccessSnapshot[] = [];
        for (const cr of resultsRes.Results as Array<{ ID: string; ContestID: string; BallotsCounted: number; IsFinal: boolean }>) {
            const eid = contestToElection.get(NormalizeUUID(cr.ContestID));
            if (eid) {
                out.push({
                    ID: cr.ID,
                    ContestID: cr.ContestID,
                    ElectionID: eid,
                    BallotsCounted: Number(cr.BallotsCounted ?? 0),
                    IsFinal: Boolean(cr.IsFinal),
                });
            }
        }
        return out;
    }

    async LoadResultSnapshots(contextUser: UserInfo): Promise<readonly ResultSnapshotAccessSnapshot[]> {
        const res = await this._rv.RunView<ResultSnapshotAccessSnapshot>(
            {
                EntityName: VOTING_ENTITY_NAMES.ResultSnapshots,
                Fields: ['ID', 'ElectionID', 'BallotCount'],
                ResultType: 'simple',
            },
            contextUser
        );
        assertRunViewSuccess(VOTING_ENTITY_NAMES.ResultSnapshots, res);
        return res.Results;
    }

    async LoadEligibleVoters(contextUser: UserInfo): Promise<readonly EligibleVoterAccessSnapshot[]> {
        const res = await this._rv.RunView<EligibleVoterAccessSnapshot>(
            {
                EntityName: VOTING_ENTITY_NAMES.EligibleVoters,
                Fields: ['ID', 'ElectionID', 'PersonID', 'Status'],
                ResultType: 'simple',
            },
            contextUser
        );
        assertRunViewSuccess(VOTING_ENTITY_NAMES.EligibleVoters, res);
        return res.Results;
    }

    async LoadParticipations(contextUser: UserInfo): Promise<readonly ParticipationAccessSnapshot[]> {
        const [partRes, voterRes] = await this._rv.RunViews(
            [
                { EntityName: 'MJ_BizApps_Voting: Participations', Fields: ['ElectionID', 'EligibleVoterID'], ResultType: 'simple' },
                {
                    EntityName: VOTING_ENTITY_NAMES.EligibleVoters,
                    Fields: ['ID', 'PersonID', 'Status'],
                    ExtraFilter: "Status = 'Eligible'",
                    ResultType: 'simple',
                },
            ],
            contextUser
        );
        assertRunViewSuccess('MJ_BizApps_Voting: Participations', partRes);
        assertRunViewSuccess(VOTING_ENTITY_NAMES.EligibleVoters, voterRes);
        const voterToPerson = new Map<string, string>();
        for (const v of voterRes.Results as Array<{ ID: string; PersonID: string; Status: EligibleVoterStatus }>) {
            if (v.Status !== 'Eligible') {
                continue;
            }
            voterToPerson.set(NormalizeUUID(v.ID), NormalizeUUID(v.PersonID));
        }
        const out: ParticipationAccessSnapshot[] = [];
        for (const p of partRes.Results as Array<{ ElectionID: string; EligibleVoterID: string }>) {
            const personId = voterToPerson.get(NormalizeUUID(p.EligibleVoterID));
            if (personId) out.push({ ElectionID: p.ElectionID, PersonID: personId });
        }
        return out;
    }

    async ListExistingProjectedGrants(
        entityName: string,
        contextUser: UserInfo
    ): Promise<readonly { RecordKey: string; Grant: RecordAccessGrantSpec }[]> {
        const md = new Metadata();
        const entityInfo = md.EntityByName(entityName);
        if (!entityInfo) {
            throw new Error(`VotingRecordAccessProjector: entity metadata not found for '${entityName}'.`);
        }
        const entityId = NormalizeUUID(entityInfo.ID);
        const res = await this._rv.RunView<ExistingProjectedGrantRow>(
            {
                EntityName: 'MJ: Record Access Grants',
                ExtraFilter: `EntityID = '${entityId}' AND SourceEntityID = '${entityId}' AND SourceKind = 'Projector'`,
                Fields: [
                    'RecordKey',
                    'PrincipalType',
                    'PrincipalID',
                    'CanRead',
                    'CanUpdate',
                    'CanDelete',
                    'CanShare',
                    'MaxVisibilityTier',
                    'InheritUpHierarchy',
                    'PropagatesToLinked',
                    'ExpiresAt',
                ],
                ResultType: 'simple',
            },
            contextUser
        );
        assertRunViewSuccess('MJ: Record Access Grants', res);
        return res.Results.map((row) => ({
            RecordKey: row.RecordKey,
            Grant: {
                PrincipalType: row.PrincipalType,
                PrincipalID: row.PrincipalID,
                CanRead: Boolean(row.CanRead),
                CanUpdate: Boolean(row.CanUpdate),
                CanDelete: Boolean(row.CanDelete),
                CanShare: Boolean(row.CanShare),
                MaxVisibilityTier: toVisibilityTier(Number(row.MaxVisibilityTier)),
                InheritUpHierarchy: Boolean(row.InheritUpHierarchy),
                PropagatesToLinked: Boolean(row.PropagatesToLinked),
                ExpiresAt: row.ExpiresAt ? new Date(row.ExpiresAt) : null,
            },
        }));
    }

    async SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: VotingGrantSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo
    ): Promise<{ upserted: number; deleted: number }> {
        const engine = getCoreRecordAccessEngine();
        if (!engine) {
            throw new Error(
                'VotingRecordAccessProjector: @memberjunction/core-entities-server RecordAccessEngine is not available in this runtime.'
            );
        }
        if (typeof engine.SyncRecordGrantsWithStats === 'function') {
            const stats = await engine.SyncRecordGrantsWithStats(
                entityName,
                recordKey,
                sourceKind,
                sourceEntityName,
                sourceRecordKey,
                grants,
                contextUser
            );
            return { upserted: stats.GrantsUpserted, deleted: stats.GrantsDeleted };
        }
        await engine.SyncRecordGrants(
            entityName,
            recordKey,
            sourceKind,
            sourceEntityName,
            sourceRecordKey,
            grants,
            contextUser
        );
        return { upserted: grants.length, deleted: 0 };
    }
}

export class VotingRecordAccessProjector
    extends BaseSingleton<VotingRecordAccessProjector>
    implements IRecordAccessProjector
{
    private _dataPort: VotingAccessDataPort = new LiveVotingAccessDataPort();

    public static get Instance(): VotingRecordAccessProjector {
        return super.getInstance<VotingRecordAccessProjector>();
    }

    public readonly SupportedEntities: readonly string[] = Object.freeze([
        VOTING_ENTITY_NAMES.Elections,
        VOTING_ENTITY_NAMES.BallotComments,
        VOTING_ENTITY_NAMES.CommentResolutions,
        VOTING_ENTITY_NAMES.ElectionCertifications,
        VOTING_ENTITY_NAMES.ContestResults,
        VOTING_ENTITY_NAMES.ContestOptionResults,
        VOTING_ENTITY_NAMES.ResultSnapshots,
    ]);

    /** Allows tests or custom hosts to inject a deterministic data port. */
    public SetDataPort(port: VotingAccessDataPort): void {
        this._dataPort = port;
    }

    public async SyncRecordGrants(
        entityName: string,
        recordKey: string,
        sourceKind: VotingGrantSourceKind,
        sourceEntityName: string,
        sourceRecordKey: string,
        grants: readonly RecordAccessGrantSpec[],
        contextUser: UserInfo
    ): Promise<void> {
        if (FORBIDDEN_BALLOT_BOX_ENTITIES.has(entityName)) {
            throw new Error(
                `VotingRecordAccessProjector: refusing to project grants onto ballot-box/credential entity '${entityName}'.`
            );
        }
        await this._dataPort.SyncRecordGrants(
            entityName,
            recordKey,
            sourceKind,
            sourceEntityName,
            sourceRecordKey,
            grants,
            contextUser
        );
    }

    public async ReconcileAll(
        contextUser: UserInfo,
        entityName?: string
    ): Promise<RecordAccessReconcileResult> {
        if (entityName && FORBIDDEN_BALLOT_BOX_ENTITIES.has(entityName)) {
            throw new Error(
                `VotingRecordAccessProjector: entity '${entityName}' is a protected ballot-box entity and cannot be projected.`
            );
        }
        const rawTargets = entityName
            ? this.SupportedEntities.filter((e) => e.toLowerCase() === entityName.trim().toLowerCase())
            : [...this.SupportedEntities];
        // ContestOptionResults inherits from ContestResults (PropagatesToLinked = true); deduplicate when reconciling all.
        const projectedTargets = Array.from(
            new Set(
                rawTargets.map((t) =>
                    t === VOTING_ENTITY_NAMES.ContestOptionResults ? VOTING_ENTITY_NAMES.ContestResults : t
                )
            )
        );

        const [
            elections,
            comments,
            resolutions,
            certifications,
            contestResults,
            snapshots,
            eligibleVoters,
            participations,
        ] = await Promise.all([
            this._dataPort.LoadElections(contextUser),
            this._dataPort.LoadBallotComments(contextUser),
            this._dataPort.LoadCommentResolutions(contextUser),
            this._dataPort.LoadCertifications(contextUser),
            this._dataPort.LoadContestResults(contextUser),
            this._dataPort.LoadResultSnapshots(contextUser),
            this._dataPort.LoadEligibleVoters(contextUser),
            this._dataPort.LoadParticipations(contextUser),
        ]);

        const electionsById = new Map<string, ElectionAccessSnapshot>(
            elections.map((e) => [NormalizeUUID(e.ID), e])
        );
        const certifiedElectionIds = new Set<string>(
            certifications.filter((c) => c.Status === 'Certified').map((c) => NormalizeUUID(c.ElectionID))
        );
        const eligibleByElection = new Map<string, string[]>();
        const eligibleSetByElection = new Map<string, Set<string>>();
        for (const ev of eligibleVoters) {
            if (ev.Status !== 'Eligible') continue;
            const eid = NormalizeUUID(ev.ElectionID);
            const pid = NormalizeUUID(ev.PersonID);
            const list = eligibleByElection.get(eid) ?? [];
            list.push(ev.PersonID);
            eligibleByElection.set(eid, list);
            const set = eligibleSetByElection.get(eid) ?? new Set<string>();
            set.add(pid);
            eligibleSetByElection.set(eid, set);
        }
        const participantsByElection = new Map<string, string[]>();
        for (const p of participations) {
            const eid = NormalizeUUID(p.ElectionID);
            const pid = NormalizeUUID(p.PersonID);
            // Strictly require an active EligibleVoter (Status === 'Eligible') for this election — empty roll grants nobody.
            const eligibleSet = eligibleSetByElection.get(eid) ?? new Set<string>();
            if (!eligibleSet.has(pid)) {
                continue;
            }
            const list = participantsByElection.get(eid) ?? [];
            list.push(p.PersonID);
            participantsByElection.set(eid, list);
        }

        let recordsScanned = 0;
        let grantsUpserted = 0;
        let grantsDeleted = 0;

        for (const target of projectedTargets) {
            const desiredPairs = this.computeDesiredForEntity(target, {
                elections,
                electionsById,
                comments,
                resolutions,
                certifications,
                certifiedElectionIds,
                contestResults,
                snapshots,
                eligibleByElection,
                participantsByElection,
            });
            const liveRecordKeys = new Set<string>();
            for (const item of desiredPairs) {
                liveRecordKeys.add(NormalizeUUID(item.recordKey));
                recordsScanned++;
                const outcome = await this._dataPort.SyncRecordGrants(
                    target,
                    item.recordKey,
                    'Projector',
                    target,
                    item.recordKey,
                    item.grants,
                    contextUser
                );
                grantsUpserted += outcome.upserted;
                grantsDeleted += outcome.deleted;
            }

            // Purge orphaned projected grants belonging to deleted source records.
            if (this._dataPort.ListExistingProjectedGrants) {
                const existingRows = await this._dataPort.ListExistingProjectedGrants(target, contextUser);
                const orphanKeys = new Set<string>();
                for (const row of existingRows) {
                    const normKey = NormalizeUUID(row.RecordKey);
                    if (!liveRecordKeys.has(normKey)) {
                        orphanKeys.add(normKey);
                    }
                }
                for (const orphanKey of orphanKeys) {
                    const outcome = await this._dataPort.SyncRecordGrants(
                        target,
                        orphanKey,
                        'Projector',
                        target,
                        orphanKey,
                        [],
                        contextUser
                    );
                    grantsUpserted += outcome.upserted;
                    grantsDeleted += outcome.deleted;
                }
            }
        }

        return {
            EntityName: entityName ?? 'MJ_BizApps_Voting (All)',
            RecordsScanned: recordsScanned,
            GrantsUpserted: grantsUpserted,
            GrantsDeleted: grantsDeleted,
        };
    }

    public async CheckDrift(
        contextUser: UserInfo,
        entityName?: string
    ): Promise<readonly RecordAccessSourceDriftDetail[]> {
        if (!this._dataPort.ListExistingProjectedGrants) {
            return [];
        }
        const rawTargets = entityName
            ? this.SupportedEntities.filter((e) => e.toLowerCase() === entityName.trim().toLowerCase())
            : [...this.SupportedEntities];
        const projectedTargets = Array.from(
            new Set(
                rawTargets.map((t) =>
                    t === VOTING_ENTITY_NAMES.ContestOptionResults ? VOTING_ENTITY_NAMES.ContestResults : t
                )
            )
        );

        const [
            elections,
            comments,
            resolutions,
            certifications,
            contestResults,
            snapshots,
            eligibleVoters,
            participations,
        ] = await Promise.all([
            this._dataPort.LoadElections(contextUser),
            this._dataPort.LoadBallotComments(contextUser),
            this._dataPort.LoadCommentResolutions(contextUser),
            this._dataPort.LoadCertifications(contextUser),
            this._dataPort.LoadContestResults(contextUser),
            this._dataPort.LoadResultSnapshots(contextUser),
            this._dataPort.LoadEligibleVoters(contextUser),
            this._dataPort.LoadParticipations(contextUser),
        ]);

        const electionsById = new Map<string, ElectionAccessSnapshot>(
            elections.map((e) => [NormalizeUUID(e.ID), e])
        );
        const certifiedElectionIds = new Set<string>(
            certifications.filter((c) => c.Status === 'Certified').map((c) => NormalizeUUID(c.ElectionID))
        );
        const eligibleByElection = new Map<string, string[]>();
        const eligibleSetByElection = new Map<string, Set<string>>();
        for (const ev of eligibleVoters) {
            if (ev.Status !== 'Eligible') continue;
            const eid = NormalizeUUID(ev.ElectionID);
            const pid = NormalizeUUID(ev.PersonID);
            const list = eligibleByElection.get(eid) ?? [];
            list.push(ev.PersonID);
            eligibleByElection.set(eid, list);
            const set = eligibleSetByElection.get(eid) ?? new Set<string>();
            set.add(pid);
            eligibleSetByElection.set(eid, set);
        }
        const participantsByElection = new Map<string, string[]>();
        for (const p of participations) {
            const eid = NormalizeUUID(p.ElectionID);
            const pid = NormalizeUUID(p.PersonID);
            const eligibleSet = eligibleSetByElection.get(eid) ?? new Set<string>();
            if (!eligibleSet.has(pid)) {
                continue;
            }
            const list = participantsByElection.get(eid) ?? [];
            list.push(p.PersonID);
            participantsByElection.set(eid, list);
        }

        const details: RecordAccessSourceDriftDetail[] = [];
        for (const target of projectedTargets) {
            const desiredPairs = this.computeDesiredForEntity(target, {
                elections,
                electionsById,
                comments,
                resolutions,
                certifications,
                certifiedElectionIds,
                contestResults,
                snapshots,
                eligibleByElection,
                participantsByElection,
            });
            const expectedSet = new Set<string>();
            for (const pair of desiredPairs) {
                for (const g of pair.grants) {
                    expectedSet.add(canonicalGrantFingerprint(pair.recordKey, g));
                }
            }
            const actualRows = await this._dataPort.ListExistingProjectedGrants(target, contextUser);
            const actualSet = new Set<string>(
                actualRows.map((r) => canonicalGrantFingerprint(r.RecordKey, r.Grant))
            );

            let missing = 0;
            for (const fp of expectedSet) {
                if (!actualSet.has(fp)) missing++;
            }
            let orphaned = 0;
            for (const fp of actualSet) {
                if (!expectedSet.has(fp)) orphaned++;
            }

            const expectedChecksum = checksumFingerprints([...expectedSet]);
            const actualChecksum = checksumFingerprints([...actualSet]);
            details.push({
                SourceName: `VotingRecordAccessProjector (${target})`,
                TargetEntityName: target,
                ExpectedCount: expectedSet.size,
                ActualCount: actualSet.size,
                MissingCount: missing,
                OrphanedCount: orphaned,
                StaleCount: 0,
                ExpectedChecksum: expectedChecksum,
                ActualChecksum: actualChecksum,
                HasDrift: missing > 0 || orphaned > 0 || expectedChecksum !== actualChecksum,
            });
        }
        return details;
    }

    private computeDesiredForEntity(
        target: string,
        ctx: {
            elections: readonly ElectionAccessSnapshot[];
            electionsById: ReadonlyMap<string, ElectionAccessSnapshot>;
            comments: readonly BallotCommentAccessSnapshot[];
            resolutions: readonly CommentResolutionAccessSnapshot[];
            certifications: readonly ElectionCertificationAccessSnapshot[];
            certifiedElectionIds: ReadonlySet<string>;
            contestResults: readonly ContestResultAccessSnapshot[];
            snapshots: readonly ResultSnapshotAccessSnapshot[];
            eligibleByElection: ReadonlyMap<string, readonly string[]>;
            participantsByElection: ReadonlyMap<string, readonly string[]>;
        }
    ): Array<{ recordKey: string; grants: readonly RecordAccessGrantSpec[] }> {
        switch (target) {
            case VOTING_ENTITY_NAMES.Elections:
                return ctx.elections.map((e) => ({
                    recordKey: NormalizeUUID(e.ID),
                    grants: ComputeElectionGrants(e),
                }));
            case VOTING_ENTITY_NAMES.BallotComments:
                return ctx.comments.map((bc) => ({
                    recordKey: NormalizeUUID(bc.ID),
                    grants: ComputeBallotCommentGrants(ctx.electionsById.get(NormalizeUUID(bc.ElectionID)) ?? null),
                }));
            case VOTING_ENTITY_NAMES.CommentResolutions:
                return ctx.resolutions.map((cr) => ({
                    recordKey: NormalizeUUID(cr.ID),
                    grants: ComputeBallotCommentGrants(ctx.electionsById.get(NormalizeUUID(cr.ElectionID)) ?? null),
                }));
            case VOTING_ENTITY_NAMES.ElectionCertifications:
                return ctx.certifications.map((cert) => ({
                    recordKey: NormalizeUUID(cert.ID),
                    grants: ComputeCertificationGrants(cert),
                }));
            case VOTING_ENTITY_NAMES.ContestResults:
                return ctx.contestResults.map((cr) => {
                    const eid = NormalizeUUID(cr.ElectionID);
                    return {
                        recordKey: NormalizeUUID(cr.ID),
                        grants: ComputeResultsGrants({
                            Election: ctx.electionsById.get(eid) ?? null,
                            BallotCount: cr.BallotsCounted,
                            IsCertified: ctx.certifiedElectionIds.has(eid),
                            EligiblePersonIds: ctx.eligibleByElection.get(eid) ?? [],
                            ParticipatingPersonIds: ctx.participantsByElection.get(eid) ?? [],
                            PropagatesToLinked: true,
                        }),
                    };
                });
            case VOTING_ENTITY_NAMES.ResultSnapshots:
                return ctx.snapshots.map((snap) => {
                    const eid = NormalizeUUID(snap.ElectionID);
                    return {
                        recordKey: NormalizeUUID(snap.ID),
                        grants: ComputeResultsGrants({
                            Election: ctx.electionsById.get(eid) ?? null,
                            BallotCount: snap.BallotCount,
                            IsCertified: ctx.certifiedElectionIds.has(eid),
                            EligiblePersonIds: ctx.eligibleByElection.get(eid) ?? [],
                            ParticipatingPersonIds: ctx.participantsByElection.get(eid) ?? [],
                            PropagatesToLinked: false,
                        }),
                    };
                });
            default:
                return [];
        }
    }
}

/**
 * Registers {@link VotingRecordAccessProjector} with MJ Core's `RecordAccessEngine` when present.
 * Safe to invoke on hosts running `@memberjunction/core-entities-server` prior to Slice 2 merge.
 */
export function RegisterVotingRecordAccessProjector(): boolean {
    const engine = getCoreRecordAccessEngine();
    if (!engine) {
        return false;
    }
    engine.RegisterProjector(VotingRecordAccessProjector.Instance);
    return true;
}

/** Helper verifying whether a role ID matches Voting Administrator or Election Inspector. */
export function IsVotingOversightRoleId(roleId: string | null | undefined): boolean {
    if (!roleId) return false;
    return UUIDsEqual(roleId, VOTING_ADMINISTRATOR_ROLE_ID) || UUIDsEqual(roleId, ELECTION_INSPECTOR_ROLE_ID);
}
