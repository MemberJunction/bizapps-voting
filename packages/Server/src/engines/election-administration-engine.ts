/**
 * ElectionAdministrationEngine: creating and configuring an election, and moving it through
 * Open / Close / Cancel. Status rules live in the entity server subclasses (state machine, configuration lock,
 * driver validation); this engine adds the cross-record checks and the atomic multi-row create.
 */

import { type EntityInfo, LogError } from '@memberjunction/core';
import { BaseSingleton } from '@memberjunction/global';
import { ElectionTypeDriverRegistry } from '@mj-biz-apps/voting-core-entities-server';
import { VotingEngineBase } from '@mj-biz-apps/voting-engine-base';
import {
    CanTransition,
    type ContestKind,
    ResolveElectionConfiguration,
    type ResolvedElectionConfiguration,
    ValidateResolvedConfiguration,
    VOTING_APP_DEFAULTS,
    type VotingContestSpec,
    type VotingCreateElectionInput,
    type VotingUpdateElectionInput,
    type mjBizAppsVotingContestEntity,
    type mjBizAppsVotingContestOptionEntity,
    type mjBizAppsVotingElectionAnchorEntity,
    type mjBizAppsVotingElectionEntity,
} from '@mj-biz-apps/voting-entities';
import { ElectionAudit } from '../shared/audit.js';
import { RefreshCachedViews } from '../shared/cache-refresh.js';
import { type ElectionGraph, LoadElectionGraph } from '../shared/election-graph.js';
import { BeginTransaction, type EngineResult, Fail, IsFailure, Ok, PassFailure, type VotingContext } from '../shared/types.js';
import { VotingNotificationService } from '../shared/voting-notifications.js';
import { BallotStyleBuilder, DEFAULT_BALLOT_LANGUAGE } from './ballot-style-builder.js';
import { TrusteeEngine } from './trustee-engine.js';
import { VoterRollEngine } from './voter-roll-engine.js';

const ELECTIONS = 'MJ_BizApps_Voting: Elections';
const CONTESTS = 'MJ_BizApps_Voting: Contests';
const OPTIONS = 'MJ_BizApps_Voting: Contest Options';
const ANCHORS = 'MJ_BizApps_Voting: Election Anchors';
const ELIGIBLE_VOTERS = 'MJ_BizApps_Voting: Eligible Voters';

/** Aborts a transactional create with a stable code. */
class AdminAbort extends Error {
    constructor(public readonly Code: string, message: string) {
        super(message);
    }
}

// === Pure helpers (unit-tested) ===

/** Contest kinds that are decided by a threshold; the rest (offices) are won by votes. */
const THRESHOLD_KINDS: ReadonlyArray<ContestKind> = ['Motion', 'Amendment', 'Question', 'StandardsItem'];

/** Default threshold for a contest kind when the spec gives none. */
export function DefaultThreshold(kind: ContestKind): 'Majority' | 'None' {
    return THRESHOLD_KINDS.includes(kind) ? 'Majority' : 'None';
}

/** The label of the write-in option a contest gets when it allows write-ins and the spec names none. */
export const WRITE_IN_OPTION_LABEL = 'Write-in';

type ContestOptionSpec = { Label: string; Description?: string; CandidatePersonID?: string; IsWriteIn?: boolean };

/** The spec's own options, or Yes/No (Approve/Disapprove for standards items) for yes/no kinds. */
function baseOptions(spec: VotingContestSpec): ContestOptionSpec[] {
    if (spec.Options && spec.Options.length > 0) return spec.Options;
    if (spec.Kind === 'StandardsItem') return [{ Label: 'Approve' }, { Label: 'Disapprove' }];
    if (THRESHOLD_KINDS.includes(spec.Kind)) return [{ Label: 'Yes' }, { Label: 'No' }];
    return [];
}

/**
 * The options a contest is created with. A write-in is a ballot option flagged `IsWriteIn` (the ballot shows a text box
 * for it and validation accepts write-in text only on it), so a contest that allows write-ins gets one appended when the
 * spec does not already name one. Without it `AllowWriteIn` would have no effect on the ballot.
 */
export function EffectiveOptions(spec: VotingContestSpec): ContestOptionSpec[] {
    const options = baseOptions(spec);
    if (!spec.AllowWriteIn || options.some((o) => o.IsWriteIn)) return options;
    return [...options, { Label: WRITE_IN_OPTION_LABEL, IsWriteIn: true }];
}

/** Problems with a create request that need no database. Empty when fine. */
export function ValidateCreateInput(input: VotingCreateElectionInput, resolved: ResolvedElectionConfiguration): string[] {
    const problems: string[] = [];
    if (!input.Name?.trim()) problems.push('The election needs a name.');
    if (!input.Contests || input.Contests.length === 0) problems.push('The election needs at least one contest.');
    const allowed = resolved.AllowedContestKinds;
    input.Contests?.forEach((c, i) => {
        if (!c.Name?.trim()) problems.push(`Contest ${i + 1} needs a name.`);
        if (allowed && !allowed.includes(c.Kind)) problems.push(`Contest "${c.Name}" has kind ${c.Kind}, which this election type does not allow.`);
        const options = EffectiveOptions(c);
        if (options.length === 0 && !c.AllowWriteIn && c.Kind === 'Office') {
            // Offices may be created without candidates while nominations are open; they must have some before Open.
        }
        if (c.MinSelections !== undefined && c.MaxSelections !== undefined && c.MinSelections > c.MaxSelections) {
            problems.push(`Contest "${c.Name}": MinSelections exceeds MaxSelections.`);
        }
    });
    if (input.OpensAt && input.ClosesAt && new Date(input.OpensAt).getTime() >= new Date(input.ClosesAt).getTime()) {
        problems.push('OpensAt must be before ClosesAt.');
    }
    return problems;
}

/** What blocks opening an election (beyond the status rule). Empty when ready. */
export function OpenReadinessProblems(p: {
    AssuranceTier: string;
    ElectionPublicKey: string | null;
    Contests: Array<{ Name: string; AllowWriteIn: boolean; ActiveOptionCount: number }>;
}): string[] {
    const problems: string[] = [];
    if (p.AssuranceTier === 'Verifiable') problems.push('The Verifiable assurance tier needs an ElectionGuard provider, which is not registered.');
    if (p.AssuranceTier === 'HighAssurance' && !p.ElectionPublicKey) problems.push('A HighAssurance election needs its trustee key ceremony before it can open.');
    if (p.Contests.length === 0) problems.push('The election has no contests.');
    for (const c of p.Contests) {
        if (c.ActiveOptionCount === 0 && !c.AllowWriteIn) problems.push(`Contest "${c.Name}" has no options.`);
    }
    return problems;
}

/**
 * What blocks opening nominations (beyond the status rule). Nominations are for office contests, and a window that has
 * already closed could never accept one. A window that has not opened yet is fine: submissions wait for NominationsOpenAt.
 */
export function NominationOpenProblems(
    p: { OfficeContestCount: number; NominationsCloseAt: Date | string | null },
    now: Date
): string[] {
    const problems: string[] = [];
    if (p.OfficeContestCount === 0) problems.push('The election has no office contest to take nominations for.');
    if (p.NominationsCloseAt && new Date(p.NominationsCloseAt).getTime() <= now.getTime()) {
        problems.push('The nomination window has already closed; move NominationsCloseAt later first.');
    }
    return problems;
}

function toDate(value: string | undefined): Date | null {
    return value ? new Date(value) : null;
}

export class ElectionAdministrationEngine extends BaseSingleton<ElectionAdministrationEngine> {
    protected constructor() {
        super();
    }

    public static get Instance(): ElectionAdministrationEngine {
        return super.getInstance<ElectionAdministrationEngine>();
    }

    /** Creates the election with its anchors, contests and options in one transaction. Starts in Draft. */
    public async CreateElection(input: VotingCreateElectionInput, ctx: VotingContext): Promise<EngineResult<{ ElectionID: string }>> {
        const engine = VotingEngineBase.Instance;
        await engine.Config(false, ctx.ContextUser, ctx.Provider);
        const type = engine.GetElectionTypeByCode(input.ElectionTypeCode);
        if (!type) return Fail('UnknownElectionType', `Unknown election type "${input.ElectionTypeCode}".`);
        const source = engine.GetEligibilitySourceTypeByCode(input.EligibilitySource?.Code);
        if (!source) return Fail('UnknownEligibilitySource', `Unknown eligibility source "${input.EligibilitySource?.Code}".`);

        const resolved = ResolveElectionConfiguration(VOTING_APP_DEFAULTS, engine.GetElectionTypeConfiguration(type.ID) ?? undefined, input.Configuration);
        const secrecy = input.SecrecyMode ?? resolved.SecrecyMode ?? 'Secret';
        const columns: ResolvedElectionConfiguration = {
            ...resolved,
            SecrecyMode: secrecy,
            AssuranceTier: input.AssuranceTier ?? resolved.AssuranceTier,
            ResultsTiming: input.ResultsTiming ?? resolved.ResultsTiming,
            ResultsAudience: input.ResultsAudience ?? resolved.ResultsAudience,
            AllowRevote: secrecy === 'Secret' ? false : resolved.AllowRevote,
        };
        const problems = [...ValidateCreateInput(input, columns), ...ValidateResolvedConfiguration(columns)];
        const methodIDs: string[] = [];
        for (const c of input.Contests ?? []) {
            const code = c.TallyMethodCode || columns.DefaultTallyMethodCode || '';
            const method = engine.GetTallyMethodByCode(code);
            if (!method) problems.push(`Contest "${c.Name}": unknown tally method "${code}".`);
            methodIDs.push(method?.ID ?? '');
        }
        if (problems.length > 0) return Fail('InvalidElection', problems.join(' '));

        const scope = await BeginTransaction(ctx);
        if (!scope) return Fail('TransactionsUnsupported', 'This provider cannot run the create transaction.');
        try {
            const election = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionEntity>(ELECTIONS, ctx.ContextUser);
            election.NewRecord();
            election.Name = input.Name.trim();
            election.Description = input.Description ?? null;
            election.ElectionTypeID = type.ID;
            election.Status = 'Draft';
            election.SecrecyMode = columns.SecrecyMode ?? 'Secret';
            election.AssuranceTier = columns.AssuranceTier ?? 'Standard';
            election.ResultsTiming = columns.ResultsTiming ?? 'AfterClose';
            election.ResultsAudience = columns.ResultsAudience ?? 'Voters';
            election.ResultsMinCast = columns.ResultsMinCast ?? 5;
            election.WeightClassMinSize = columns.WeightClassMinSize ?? 5;
            election.AllowRevote = columns.AllowRevote ?? false;
            election.EligibilitySourceTypeID = source.ID;
            election.EligibilitySourceSettings = input.EligibilitySource.Settings ? JSON.stringify(input.EligibilitySource.Settings) : null;
            election.RecordDate = toDate(input.RecordDate);
            election.OpensAt = toDate(input.OpensAt);
            election.ClosesAt = toDate(input.ClosesAt);
            if (input.TimeZone) election.TimeZone = input.TimeZone;
            election.Configuration = input.Configuration ? JSON.stringify(input.Configuration) : null;
            await this.saveOrAbort(election, 'election');

            await this.createAnchors(election.ID, input, ctx);
            for (let i = 0; i < input.Contests.length; i++) {
                await this.createContest(election.ID, input.Contests[i], i, methodIDs[i], ctx);
            }
            await scope.Commit();
            await ElectionAudit.Record(ctx, election.ID, 'Created', { ElectionTypeCode: type.Code, Contests: input.Contests.length });
            return Ok({ ElectionID: election.ID });
        } catch (e) {
            await this.rollbackQuietly(scope);
            if (e instanceof AdminAbort) return Fail(e.Code, e.message);
            LogError(`ElectionAdministrationEngine.CreateElection failed: ${e instanceof Error ? e.message : String(e)}`);
            return Fail('CreateFailed', 'The election could not be created.');
        }
    }

    /** Updates the fields supplied. The entity server enforces the configuration lock and the state machine. */
    public async UpdateElection(input: VotingUpdateElectionInput, ctx: VotingContext): Promise<EngineResult<{ ElectionID: string }>> {
        const election = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionEntity>(ELECTIONS, ctx.ContextUser);
        if (!(await election.Load(input.ElectionID))) return Fail('ElectionNotFound', 'The election was not found.');
        const changed: string[] = [];
        const set = <K extends keyof mjBizAppsVotingElectionEntity>(key: K, value: mjBizAppsVotingElectionEntity[K] | undefined): void => {
            if (value !== undefined) {
                election[key] = value;
                changed.push(String(key));
            }
        };
        set('Name', input.Name?.trim());
        set('Description', input.Description);
        set('SecrecyMode', input.SecrecyMode);
        set('AssuranceTier', input.AssuranceTier);
        set('ResultsTiming', input.ResultsTiming);
        set('ResultsAudience', input.ResultsAudience);
        set('OpensAt', input.OpensAt ? new Date(input.OpensAt) : undefined);
        set('ClosesAt', input.ClosesAt ? new Date(input.ClosesAt) : undefined);
        set('TimeZone', input.TimeZone);
        set('Configuration', input.Configuration ? JSON.stringify(input.Configuration) : undefined);
        if (input.SecrecyMode === 'Secret') set('AllowRevote', false);
        if (changed.length === 0) return Ok({ ElectionID: election.ID });
        if (!(await election.Save())) return Fail('UpdateRefused', election.LatestResult?.CompleteMessage ?? 'The election could not be updated.');
        await ElectionAudit.Record(ctx, election.ID, 'Updated', { Fields: changed });
        return Ok({ ElectionID: election.ID });
    }

    /**
     * Draft / Nominations / Ready -> Open. Validates readiness and the ballot style FIRST (neither depends on the
     * roll), so a refusal changes nothing. The roll freeze and the status moves then run in ONE transaction: if the
     * open fails after the roll was frozen, the freeze rolls back with it.
     */
    public async OpenElection(electionID: string, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        const graphRes = await LoadElectionGraph(electionID, ctx);
        if (IsFailure(graphRes)) return PassFailure(graphRes);
        const status = graphRes.Value.Election.Status;
        // The state machine has no Draft/Nominations -> Open edge; those elections pass through Ready (below).
        if (!CanTransition(status, 'Open') && !(CanTransition(status, 'Ready') && CanTransition('Ready', 'Open'))) {
            return Fail('InvalidTransition', `An election in ${status} status cannot be opened.`);
        }
        const refusal = await this.checkOpenReadiness(graphRes.Value, ctx);
        if (refusal) return refusal;

        const scope = await BeginTransaction(ctx);
        if (!scope) return Fail('TransactionsUnsupported', 'This provider cannot run the open transaction.');
        let result: EngineResult<{ Status: string }>;
        try {
            result = await this.freezeAndOpen(graphRes.Value, ctx);
        } catch (e) {
            await this.rollbackQuietly(scope);
            LogError(`ElectionAdministrationEngine.OpenElection failed: ${e instanceof Error ? e.message : String(e)}`);
            return Fail('OpenFailed', 'The election could not be opened.');
        }
        if (IsFailure(result)) {
            await this.rollbackQuietly(scope);
            return result;
        }
        await scope.Commit();
        await RefreshCachedViews([ELECTIONS, ELIGIBLE_VOTERS]);
        // Best-effort Unified Inbox alert for internal MJ voters (external voters stay on CommunicationEngine).
        await VotingNotificationService.Instance.NotifyElectionOpened(graphRes.Value.Election, ctx);
        return result;
    }

    /** Readiness and ballot-style validation. Reads only; returns the refusal, or null when the election may open. */
    private async checkOpenReadiness(graph: ElectionGraph, ctx: VotingContext): Promise<EngineResult<{ Status: string }> | null> {
        const election = graph.Election;
        const readiness = OpenReadinessProblems({
            AssuranceTier: election.AssuranceTier,
            ElectionPublicKey: election.ElectionPublicKey,
            Contests: graph.Contests.map((c) => ({
                Name: c.Name,
                AllowWriteIn: c.AllowWriteIn,
                ActiveOptionCount: (graph.OptionsByContestID.get(c.ID.toLowerCase()) ?? []).filter((o) => o.Status === 'Active').length,
            })),
        });
        if (readiness.length > 0) return Fail('NotReady', readiness.join(' '));

        const { driver, error } = ElectionTypeDriverRegistry.Instance.GetDriver(graph.ElectionType);
        if (!driver) return Fail('DriverUnavailable', error ?? 'The election type driver is not available.');
        const style = await BallotStyleBuilder.Instance.Build(graph, null, DEFAULT_BALLOT_LANGUAGE, ctx);
        const styleProblem = await driver.ValidateBallotStyle({
            ContextUser: ctx.ContextUser,
            Provider: ctx.Provider,
            Election: election,
            ElectionType: graph.ElectionType,
            Configuration: graph.Configuration,
            Style: style,
        });
        return styleProblem ? Fail('InvalidBallotStyle', styleProblem) : null;
    }

    /** The writes of an open, inside the caller's transaction: freeze the roll if needed, then Ready (if not already) and Open. */
    private async freezeAndOpen(graph: ElectionGraph, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        let election = graph.Election;
        if (!election.RollFrozenAt) {
            const frozen = await VoterRollEngine.Instance.FreezeRoll(election.ID, ctx);
            if (IsFailure(frozen)) return PassFailure(frozen);
            const reloaded = await LoadElectionGraph(election.ID, ctx);
            if (IsFailure(reloaded)) return PassFailure(reloaded);
            election = reloaded.Value.Election;
        }
        if (election.Status !== 'Ready') {
            const ready = await this.transition(election, 'Ready', 'Ready', ctx);
            if (IsFailure(ready)) return ready;
        }
        return this.transition(election, 'Open', 'Opened', ctx);
    }

    /**
     * Draft -> Nominations. Needs an office contest and a nomination window that has not already closed.
     *
     * Nominators are voters: `SubmitNomination` authorizes the caller against the roll, and members see the election only
     * once its roll is frozen (row-level security). So opening nominations freezes the roll if it is not frozen yet, in ONE
     * transaction with the status move: a freeze that fails leaves the election in Draft, and a failed move un-freezes.
     * The roll stays amendable (`AmendRoll`) while nominations run.
     */
    public async OpenNominations(electionID: string, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        const graphRes = await LoadElectionGraph(electionID, ctx);
        if (IsFailure(graphRes)) return PassFailure(graphRes);
        const election = graphRes.Value.Election;
        if (!CanTransition(election.Status, 'Nominations')) return Fail('InvalidTransition', `An election in ${election.Status} status cannot open nominations.`);
        const problems = NominationOpenProblems(
            { OfficeContestCount: graphRes.Value.Contests.filter((c) => c.Kind === 'Office').length, NominationsCloseAt: election.NominationsCloseAt },
            new Date()
        );
        if (problems.length > 0) return Fail('NotReady', problems.join(' '));
        if (election.RollFrozenAt) return this.transitionAndRefresh(election, 'Nominations', 'NominationsOpened', ctx);

        const scope = await BeginTransaction(ctx);
        if (!scope) return Fail('TransactionsUnsupported', 'This provider cannot run the nominations transaction.');
        let result: EngineResult<{ Status: string }>;
        try {
            result = await this.freezeAndOpenNominations(election.ID, ctx);
        } catch (e) {
            await this.rollbackQuietly(scope);
            LogError(`ElectionAdministrationEngine.OpenNominations failed: ${e instanceof Error ? e.message : String(e)}`);
            return Fail('OpenNominationsFailed', 'Nominations could not be opened.');
        }
        if (IsFailure(result)) {
            await this.rollbackQuietly(scope);
            return result;
        }
        await scope.Commit();
        await RefreshCachedViews([ELECTIONS, ELIGIBLE_VOTERS]);
        // Best-effort Unified Inbox alert for internal MJ voters (external voters stay on CommunicationEngine).
        await VotingNotificationService.Instance.NotifyElectionOpened(graphRes.Value.Election, ctx);
        return result;
    }

    /** The writes of an OpenNominations on an unfrozen roll, inside the caller's transaction: freeze, then Draft -> Nominations. */
    private async freezeAndOpenNominations(electionID: string, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        const frozen = await VoterRollEngine.Instance.FreezeRoll(electionID, ctx);
        if (IsFailure(frozen)) return PassFailure(frozen);
        const reloaded = await LoadElectionGraph(electionID, ctx);
        if (IsFailure(reloaded)) return PassFailure(reloaded);
        return this.transition(reloaded.Value.Election, 'Nominations', 'NominationsOpened', ctx);
    }

    /** Nominations -> Ready. */
    public async CloseNominations(electionID: string, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        const election = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionEntity>(ELECTIONS, ctx.ContextUser);
        if (!(await election.Load(electionID))) return Fail('ElectionNotFound', 'The election was not found.');
        if (election.Status !== 'Nominations') return Fail('InvalidTransition', `Nominations are not open (the election is ${election.Status}).`);
        return this.transitionAndRefresh(election, 'Ready', 'NominationsClosed', ctx);
    }

    /** Open -> Closed. */
    public async CloseElection(electionID: string, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        const election = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionEntity>(ELECTIONS, ctx.ContextUser);
        if (!(await election.Load(electionID))) return Fail('ElectionNotFound', 'The election was not found.');
        if (!CanTransition(election.Status, 'Closed')) return Fail('InvalidTransition', `An election in ${election.Status} status cannot be closed.`);
        const result = await this.transitionAndRefresh(election, 'Closed', 'Closed', ctx);
        if (!IsFailure(result) && election.AssuranceTier === 'HighAssurance') {
            // High-Assurance elections require trustee decryption shares once voting closes.
            await TrusteeEngine.Instance.NotifyKeySharesNeeded(election, ctx);
        }
        return result;
    }

    /** Any non-final status -> Cancelled, with the reason recorded in the audit trail. */
    public async CancelElection(electionID: string, reason: string, ctx: VotingContext): Promise<EngineResult<{ Status: string }>> {
        const election = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionEntity>(ELECTIONS, ctx.ContextUser);
        if (!(await election.Load(electionID))) return Fail('ElectionNotFound', 'The election was not found.');
        if (!CanTransition(election.Status, 'Cancelled')) return Fail('InvalidTransition', `An election in ${election.Status} status cannot be cancelled.`);
        return this.transitionAndRefresh(election, 'Cancelled', 'Cancelled', ctx, { Reason: reason });
    }

    // --- internals ---

    /** A transition made outside any transaction of ours: once it is saved, drops the cached election views. */
    private async transitionAndRefresh(
        election: mjBizAppsVotingElectionEntity,
        to: mjBizAppsVotingElectionEntity['Status'],
        event: string,
        ctx: VotingContext,
        details?: Record<string, unknown>
    ): Promise<EngineResult<{ Status: string }>> {
        const result = await this.transition(election, to, event, ctx, details);
        if (!IsFailure(result)) await RefreshCachedViews([ELECTIONS]);
        return result;
    }

    private async transition(
        election: mjBizAppsVotingElectionEntity,
        to: mjBizAppsVotingElectionEntity['Status'],
        event: string,
        ctx: VotingContext,
        details?: Record<string, unknown>
    ): Promise<EngineResult<{ Status: string }>> {
        const from = election.Status;
        election.Status = to;
        if (!(await election.Save())) {
            return Fail('TransitionRefused', election.LatestResult?.CompleteMessage ?? `The election could not move to ${to}.`);
        }
        await ElectionAudit.Record(ctx, election.ID, event, { From: from, To: to, ...details });
        return Ok({ Status: election.Status });
    }

    private async saveOrAbort(entity: { Save(): Promise<boolean>; LatestResult?: { CompleteMessage?: string } | null }, what: string): Promise<void> {
        if (!(await entity.Save())) {
            throw new AdminAbort('SaveRefused', entity.LatestResult?.CompleteMessage ?? `The ${what} could not be saved.`);
        }
    }

    private async createAnchors(electionID: string, input: VotingCreateElectionInput, ctx: VotingContext): Promise<void> {
        const anchors = input.Anchors ?? [];
        for (let i = 0; i < anchors.length; i++) {
            const a = anchors[i];
            const entity: EntityInfo | undefined = ctx.Provider.EntityByName(a.EntityName);
            if (!entity) throw new AdminAbort('UnknownAnchorEntity', `Unknown anchor entity "${a.EntityName}".`);
            const row = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionAnchorEntity>(ANCHORS, ctx.ContextUser);
            row.NewRecord();
            row.ElectionID = electionID;
            row.EntityID = entity.ID;
            row.RecordID = a.RecordID;
            if (a.Role) row.Role = a.Role;
            row.IsPrimary = a.IsPrimary ?? i === 0;
            row.Sequence = i + 1;
            await this.saveOrAbort(row, 'anchor');
        }
    }

    private async createContest(electionID: string, spec: VotingContestSpec, index: number, tallyMethodID: string, ctx: VotingContext): Promise<void> {
        const contest = await ctx.Provider.GetEntityObject<mjBizAppsVotingContestEntity>(CONTESTS, ctx.ContextUser);
        contest.NewRecord();
        contest.ElectionID = electionID;
        contest.Name = spec.Name.trim();
        contest.Description = spec.Description ?? null;
        contest.Sequence = index + 1;
        contest.Kind = spec.Kind;
        contest.Seats = spec.Seats ?? 1;
        contest.TallyMethodID = tallyMethodID;
        contest.Threshold = spec.Threshold ?? DefaultThreshold(spec.Kind);
        contest.CustomThreshold = spec.CustomThreshold ?? null;
        contest.ThresholdBasis = spec.ThresholdBasis ?? 'VotesCast';
        contest.AllowAbstain = spec.AllowAbstain ?? spec.Kind !== 'Office';
        contest.AllowWriteIn = spec.AllowWriteIn ?? false;
        contest.MinSelections = spec.MinSelections ?? 0;
        contest.MaxSelections = spec.MaxSelections ?? null;
        contest.VotingClassFilter = spec.VotingClassFilter ?? null;
        await this.saveOrAbort(contest, 'contest');

        const options = EffectiveOptions(spec);
        for (let i = 0; i < options.length; i++) {
            const o = options[i];
            const row = await ctx.Provider.GetEntityObject<mjBizAppsVotingContestOptionEntity>(OPTIONS, ctx.ContextUser);
            row.NewRecord();
            row.ContestID = contest.ID;
            row.Label = o.Label;
            row.Description = o.Description ?? null;
            row.CandidatePersonID = o.CandidatePersonID ?? null;
            row.Sequence = i + 1;
            row.IsWriteIn = o.IsWriteIn ?? false;
            row.Status = 'Active';
            await this.saveOrAbort(row, 'option');
        }
    }

    private async rollbackQuietly(scope: { Rollback(): Promise<void> }): Promise<void> {
        try {
            await scope.Rollback();
        } catch {
            LogError('ElectionAdministrationEngine: rollback failed.');
        }
    }
}
