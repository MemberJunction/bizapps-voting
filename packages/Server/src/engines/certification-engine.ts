/**
 * CertificationEngine: the sign-off that makes a tallied result the result of record (design section 5, ElectionCertification).
 *
 * Each call to Certify is one certifier's signature (the acting user's Person). The ElectionCertification row is created on
 * the first call (Draft) with the roll hash, the ballot-set hash and the results-timing disclosure; when the number of
 * signed certifiers reaches Configuration.RequiredCertifiers (default 1) the certification becomes Certified, the election
 * becomes Certified and the election-type driver's OnResultsCertified runs, all in one transaction. The certification and
 * certifier rows are written as the signer; the election status and the driver hook run as the system principal (an
 * Election Inspector may certify but holds no update grant on Elections).
 *
 * BallotSetHash = Sha256Hex of the sorted `${CastBallot.ID}:${BallotStyleHash}:${ReceiptCode}` of the counted ballots, so a
 * ballot added, removed or altered after certification changes the hash. It reads identity columns only, never selections.
 */

import { BaseSingleton } from '@memberjunction/global';
import { ElectionTypeDriverRegistry } from '@mj-biz-apps/voting-core-entities-server';
import {
    type mjBizAppsVotingElectionCertificationEntity,
    type mjBizAppsVotingElectionCertifierEntity,
    type mjBizAppsVotingElectionEntity,
} from '@mj-biz-apps/voting-entities';
import { ElectionAudit } from '../shared/audit.js';
import { RefreshCachedViews } from '../shared/cache-refresh.js';
import { LoadElectionGraph } from '../shared/election-graph.js';
import { VotingAuthorization } from '../shared/authorization.js';
import { SystemContext } from '../shared/system-user.js';
import { type EngineResult, type VotingContext, Fail, IsFailure, Ok, PassFailure, RunViewOf } from '../shared/types.js';
import { SqlLiteral } from '../shared/voter-identity.js';
import { AcquireTransactionLocks, ResultsLockResource } from '../shared/transaction-lock.js';
import { VotingNotificationService } from '../shared/voting-notifications.js';
import { BuildResultsContext, ErrorText, FindPersonForUser, LoadElectionEntity, LoadFinalContestResults, SaveOrThrow, RunTransactional } from './person-support.js';
import { ResultsEngine } from './results-engine.js';
import { type BallotIdentity, ComputeBallotSetHash } from './tally-pipeline.js';
import { DescribeResultsTimingDisclosure, RequiredCertifiersOf } from './results-policy.js';

const CERTIFICATIONS_ENTITY = 'MJ_BizApps_Voting: Election Certifications';
const CERTIFIERS_ENTITY = 'MJ_BizApps_Voting: Election Certifiers';
const CAST_BALLOTS_ENTITY = 'MJ_BizApps_Voting: Cast Ballots';
const SNAPSHOTS_ENTITY = 'MJ_BizApps_Voting: Result Snapshots';
const ELECTIONS_ENTITY = 'MJ_BizApps_Voting: Elections';

export interface CertifyValue {
    CertificationID: string;
    /** The election's status after this call: 'Certified' once enough certifiers have signed, otherwise still 'Tallied'. */
    Status: string;
    SignaturesReceived: number;
    SignaturesRequired: number;
}

export class CertificationEngine extends BaseSingleton<CertificationEngine> {
    protected constructor() {
        super();
    }

    public static get Instance(): CertificationEngine {
        return super.getInstance<CertificationEngine>();
    }

    public async Certify(electionID: string, notes: string | undefined, ctx: VotingContext): Promise<EngineResult<CertifyValue>> {
        const loaded = await LoadElectionGraph(electionID, ctx);
        if (IsFailure(loaded)) return PassFailure(loaded);
        const graph = loaded.Value;
        const election = graph.Election;

        if (election.Status !== 'Tallied') return Fail('NotTallied', `The election is ${election.Status}; only a Tallied election can be certified.`);
        if (election.ChallengeWindowEndsAt && new Date(election.ChallengeWindowEndsAt).getTime() > Date.now()) {
            return Fail('ChallengeWindowOpen', 'The challenge window has not ended yet.');
        }
        if (!election.RollHash) return Fail('NoRollHash', 'The election has no frozen roll hash.');
        const finals = await LoadFinalContestResults(graph.Contests.map((c) => c.ID), ctx);
        if (finals.length < graph.Contests.length) return Fail('ResultsMissing', 'Not every contest has a final result.');

        // The signer's own Person, read as the system principal: a certifier needs no read grant on Common's People.
        const person = await FindPersonForUser(ctx, SystemContext(ctx));
        if (!person) return Fail('NoCertifierPerson', 'The acting user is not linked to a person record, so cannot sign the certification.');

        const ballotSetHash = await this.computeBallotSetHash(election.ID, ctx);
        if (IsFailure(ballotSetHash)) return PassFailure(ballotSetHash);

        const [snapshotRes, existingRes] = await RunViewOf(ctx).RunViews(
            [
                { EntityName: SNAPSHOTS_ENTITY, ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)}`, ResultType: 'count_only' },
                { EntityName: CERTIFICATIONS_ENTITY, ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)}`, MaxRows: 1, ResultType: 'entity_object' },
            ],
            ctx.ContextUser
        );
        const snapshotCount = snapshotRes.Success ? snapshotRes.TotalRowCount : 0;
        const disclosure = DescribeResultsTimingDisclosure({
            Timing: election.ResultsTiming,
            Audience: election.ResultsAudience,
            MinCast: election.ResultsMinCast,
            SecrecyMode: election.SecrecyMode,
            AssuranceTier: election.AssuranceTier,
            SnapshotCount: snapshotCount,
        });
        const required = RequiredCertifiersOf(graph.Configuration);
        const driverLookup = ElectionTypeDriverRegistry.Instance.GetDriver(graph.ElectionType);
        if (!driverLookup.driver) return Fail('DriverUnavailable', driverLookup.error ?? 'The election type driver is not available.');
        const driver = driverLookup.driver;

        const existing = existingRes.Success && existingRes.Results[0]
            ? (existingRes.Results[0] as mjBizAppsVotingElectionCertificationEntity)
            : null;
        if (existing?.Status === 'Certified') return Fail('AlreadyCertified', 'This election is already certified.');
        if (existing?.Status === 'Revoked') return Fail('CertificationRevoked', 'The certification was revoked.');
        if (existing && (existing.BallotSetHash !== ballotSetHash.Value || existing.RollHash !== election.RollHash)) {
            return Fail('HashMismatch', 'The ballot set or roll no longer matches the certification in progress.');
        }
        const signers = existing ? await this.loadCertifiers(existing.ID, ctx) : [];
        if (signers.some((s) => s.PersonID.toLowerCase() === person.ID.toLowerCase())) {
            return Fail('AlreadySigned', 'You have already signed this certification.');
        }

        let value: CertifyValue;
        let certifiedAt: Date | null = null;
        try {
            value = await RunTransactional(ctx, async () => {
                // Serialized with the tally (ResultsLockResource): a re-tally cannot replace the results between this
                // check and the signature, and a signature cannot land on results a running tally is replacing.
                await AcquireTransactionLocks(SystemContext(ctx), [ResultsLockResource(election.ID)]);
                const current = await LoadElectionEntity(election.ID, SystemContext(ctx));
                if (current?.Status !== 'Tallied') throw new Error(`The election is ${current?.Status ?? 'missing'}; only a Tallied election can be certified.`);
                const certification =
                    existing ?? (await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionCertificationEntity>(CERTIFICATIONS_ENTITY, ctx.ContextUser));
                if (!existing) {
                    certification.NewRecord();
                    certification.ElectionID = election.ID;
                    certification.Status = 'Draft';
                    certification.RollHash = election.RollHash;
                    certification.BallotSetHash = ballotSetHash.Value;
                    certification.ResultsTimingDisclosure = disclosure;
                }
                if (notes && notes.trim() !== '') {
                    certification.Notes = certification.Notes ? `${certification.Notes}\n${notes.trim()}` : notes.trim();
                }
                await SaveOrThrow(certification, 'The certification');

                const certifier = await ctx.Provider.GetEntityObject<mjBizAppsVotingElectionCertifierEntity>(CERTIFIERS_ENTITY, ctx.ContextUser);
                certifier.NewRecord();
                certifier.ElectionCertificationID = certification.ID;
                certifier.PersonID = person.ID;
                certifier.Role = VotingAuthorization.IsInspector(ctx.ContextUser) ? 'Election Inspector' : 'Administrator';
                certifier.SignedAt = new Date();
                await SaveOrThrow(certifier, 'The certifier signature');

                const signed = signers.length + 1;
                if (signed >= required) {
                    certification.Status = 'Certified';
                    certifiedAt = new Date();
                    certification.CertifiedAt = certifiedAt;
                    await SaveOrThrow(certification, 'The certification');
                    const certified = await this.markElectionCertified(election.ID, ctx);
                    await driver.OnResultsCertified(await BuildResultsContext({ ...graph, Election: certified }, SystemContext(ctx)));
                    return { CertificationID: certification.ID, Status: certified.Status, SignaturesReceived: signed, SignaturesRequired: required };
                }
                return { CertificationID: certification.ID, Status: election.Status, SignaturesReceived: signed, SignaturesRequired: required };
            });
        } catch (e) {
            return Fail('CertifyFailed', ErrorText(e));
        }

        if (value.Status === 'Certified') await RefreshCachedViews([ELECTIONS_ENTITY, CERTIFICATIONS_ENTITY]);
        await ElectionAudit.Record(ctx, election.ID, value.Status === 'Certified' ? 'Certified' : 'CertifierSigned', {
            SignaturesReceived: value.SignaturesReceived,
            SignaturesRequired: value.SignaturesRequired,
            BallotSetHash: ballotSetHash.Value,
            RollHash: election.RollHash,
        });
        await VotingNotificationService.Instance.CompleteCertificationActionNotification(
            election.ID,
            { UserID: ctx.ContextUser?.ID, PersonID: person.ID },
            ctx,
            value.Status === 'Certified'
        );
        if (value.Status === 'Certified') {
            await ResultsEngine.Instance.NotifyResultsCertified(election, value.CertificationID, certifiedAt, ctx);
        }
        return Ok(value);
    }

    /**
     * Tallied -> Certified on the election row, as the system principal. The certifier was authorized by the operation
     * (administrator or Election Inspector) and signs as themselves, but the election row is writable only by Voting
     * Administrators and the engine (an inspector holds R on Elections, docs/voting/security.md), so the status move that
     * the last signature triggers is the engine's write, not the signer's. Runs inside the certification transaction.
     */
    private async markElectionCertified(electionID: string, ctx: VotingContext): Promise<mjBizAppsVotingElectionEntity> {
        const row = await LoadElectionEntity(electionID, SystemContext(ctx));
        if (!row) throw new Error('The election could not be reloaded to record its certification.');
        row.Status = 'Certified';
        await SaveOrThrow(row, 'The election status');
        return row;
    }

    /** Hash of the counted ballot set (identity columns only). */
    private async computeBallotSetHash(electionID: string, ctx: VotingContext): Promise<EngineResult<string>> {
        const sys = SystemContext(ctx);
        const res = await RunViewOf(sys).RunView<BallotIdentity>(
            {
                EntityName: CAST_BALLOTS_ENTITY,
                ExtraFilter: `ElectionID = ${SqlLiteral(electionID)} AND Status = 'Counted'`,
                Fields: ['ID', 'BallotStyleHash', 'ReceiptCode'],
                ResultType: 'simple',
            },
            sys.ContextUser
        );
        return res.Success ? Ok(ComputeBallotSetHash(res.Results)) : Fail('LoadFailed', 'The counted ballots could not be listed.');
    }

    private async loadCertifiers(certificationID: string, ctx: VotingContext): Promise<Array<{ PersonID: string }>> {
        const res = await RunViewOf(ctx).RunView<{ PersonID: string }>(
            {
                EntityName: CERTIFIERS_ENTITY,
                ExtraFilter: `ElectionCertificationID = ${SqlLiteral(certificationID)} AND SignedAt IS NOT NULL`,
                Fields: ['PersonID'],
                ResultType: 'simple',
            },
            ctx.ContextUser
        );
        return res.Success ? res.Results : [];
    }
}
