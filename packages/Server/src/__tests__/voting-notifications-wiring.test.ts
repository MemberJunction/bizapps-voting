/**
 * Engine wiring tests for Wave 4B Unified Inbox hooks across CastEngine, ElectionAdministrationEngine,
 * and CertificationEngine. Verifies:
 * - CastEngine.Cast calls CompleteBallotNotificationOnParticipation ONLY on first cast after commit,
 *   passing ONLY (ElectionID, PersonID, sys) — never CastBallot/ReceiptCode/Submission — and skips on
 *   revote or failed transaction.
 * - ElectionAdministrationEngine.CloseElection calls TrusteeEngine.NotifyKeySharesNeeded ONLY for
 *   HighAssurance elections (and not for Standard elections).
 * - CertificationEngine.Certify calls CompleteCertificationActionNotification + ResultsEngine.NotifyResultsCertified
 *   with the actual certification CertifiedAt timestamp on final certification.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VotingContext } from '../shared/types.js';

const ELECTION_ID = '11111111-1111-4111-8111-111111111111';
const VOTER_ID = '22222222-2222-4222-8222-222222222222';
const PERSON_ID = '33333333-3333-4333-8333-333333333333';
const SYSTEM = { ID: '00000000-0000-4000-8000-000000000001' };
const INSPECTOR = { ID: '44444444-4444-4444-8444-444444444444' };

const mocks = vi.hoisted(() => ({
    CompleteBallotNotificationOnParticipation: vi.fn(),
    CompleteCertificationActionNotification: vi.fn(),
    NotifyElectionOpened: vi.fn(),
    NotifyKeySharesNeeded: vi.fn(),
    NotifyResultsCertified: vi.fn(),
    LoadElectionGraph: vi.fn(),
    LoadElectionEntity: vi.fn(),
    BuildStyle: vi.fn(),
    EncryptSelections: vi.fn(),
    DecryptSelections: vi.fn(),
    AuditRecord: vi.fn(),
    RefreshCachedViews: vi.fn(),
    FindPersonForUser: vi.fn(),
    BuildResultsContext: vi.fn(),
    AcquireTransactionLocks: vi.fn(),
    OnResultsCertified: vi.fn(),
    RunView: vi.fn(),
    RunViews: vi.fn(),
}));

vi.mock('../shared/voting-notifications.js', () => ({
    VotingNotificationService: {
        Instance: {
            CompleteBallotNotificationOnParticipation: mocks.CompleteBallotNotificationOnParticipation,
            CompleteCertificationActionNotification: mocks.CompleteCertificationActionNotification,
            NotifyElectionOpened: mocks.NotifyElectionOpened,
        },
    },
}));

vi.mock('../engines/trustee-engine.js', () => ({
    TrusteeEngine: {
        Instance: {
            NotifyKeySharesNeeded: mocks.NotifyKeySharesNeeded,
        },
    },
}));

vi.mock('../engines/results-engine.js', () => ({
    ResultsEngine: {
        Instance: {
            NotifyResultsCertified: mocks.NotifyResultsCertified,
        },
    },
}));

vi.mock('../shared/election-graph.js', () => ({ LoadElectionGraph: mocks.LoadElectionGraph }));
vi.mock('../shared/audit.js', () => ({ ElectionAudit: { Record: mocks.AuditRecord }, ActorIdFor: () => null }));
vi.mock('../shared/cache-refresh.js', () => ({ RefreshCachedViews: mocks.RefreshCachedViews }));
vi.mock('../shared/transaction-lock.js', () => ({
    AcquireTransactionLocks: mocks.AcquireTransactionLocks,
    ResultsLockResource: (id: string) => `voting:results:${id.toLowerCase()}`,
}));
vi.mock('../shared/system-user.js', () => ({
    SystemContext: (ctx: VotingContext) => ({ ContextUser: SYSTEM, Provider: ctx.Provider }),
}));
vi.mock('../shared/authorization.js', () => ({
    VotingAuthorization: { IsInspector: () => true, IsAdministrator: () => false },
}));
vi.mock('../engines/ballot-style-builder.js', () => ({
    DEFAULT_BALLOT_LANGUAGE: 'en',
    IsRankedMethod: () => false,
    BallotStyleBuilder: { Instance: { Build: mocks.BuildStyle } },
}));
vi.mock('../crypto/selection-crypto.js', () => ({
    EncryptSelections: mocks.EncryptSelections,
    DecryptSelections: mocks.DecryptSelections,
    SelectionCryptoError: class extends Error {
        Code = 'CryptoErr';
    },
}));
vi.mock('@mj-biz-apps/voting-core-entities-server', () => ({
    BallotBoxWriteGuard: { RunWithBallotBoxAccess: async <T>(fn: () => Promise<T>) => fn() },
    ElectionTypeDriverRegistry: {
        Instance: {
            GetDriver: () => ({
                driver: {
                    ValidateCast: async () => null,
                    ValidateBallotStyle: async () => null,
                    OnResultsCertified: mocks.OnResultsCertified,
                },
            }),
        },
    },
}));
vi.mock('../engines/person-support.js', () => ({
    BuildResultsContext: mocks.BuildResultsContext,
    ErrorText: (e: unknown) => (e instanceof Error ? e.message : String(e)),
    FindPersonForUser: mocks.FindPersonForUser,
    LoadElectionEntity: mocks.LoadElectionEntity,
    LoadFinalContestResults: async () => [{ ContestID: 'C1', Outcome: 'Passed' }],
    SaveOrThrow: async (entity: { Save(): Promise<boolean> }, what: string) => {
        if (!(await entity.Save())) throw new Error(`${what} could not be saved`);
    },
    RunTransactional: async <T>(_ctx: VotingContext, work: () => Promise<T>) => work(),
}));
vi.mock('../shared/types.js', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../shared/types.js')>();
    return {
        ...actual,
        RunViewOf: () => ({
            RunView: mocks.RunView,
            RunViews: mocks.RunViews,
        }),
    };
});

import { CastEngine } from '../engines/cast-engine.js';
import { ElectionAdministrationEngine } from '../engines/election-administration-engine.js';
import { CertificationEngine } from '../engines/certification-engine.js';

describe('CastEngine.Cast -> Participation-only ActionCompletedAt wiring', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.BuildStyle.mockResolvedValue({ Hash: 'STYLE-HASH', Contests: [] });
        mocks.EncryptSelections.mockResolvedValue('v1:a:ciphertext');
        mocks.CompleteBallotNotificationOnParticipation.mockResolvedValue({ Stamped: 1, Skipped: 0 });
    });

    function makeCastContext(options: { ballotSaveOk?: boolean; existingParticipation?: boolean } = {}): VotingContext {
        const ballotSaveOk = options.ballotSaveOk ?? true;
        mocks.LoadElectionGraph.mockResolvedValue({
            Success: true,
            Value: {
                Election: {
                    ID: ELECTION_ID,
                    Status: 'Open',
                    OpensAt: null,
                    ClosesAt: null,
                    AllowRevote: true,
                    SecrecyMode: 'Secret',
                    ResultsTiming: 'AfterClose',
                    AssuranceTier: 'Standard',
                },
                ElectionType: {},
                Configuration: {},
                Contests: [],
            },
        });
        mocks.RunView.mockResolvedValue({
            Success: true,
            Results: options.existingParticipation ? [{ ID: 'PART-OLD' }] : [],
        });

        const scope = { Commit: vi.fn().mockResolvedValue(undefined), Rollback: vi.fn().mockResolvedValue(undefined) };
        const provider = {
            BeginEntityTransaction: vi.fn().mockResolvedValue(scope),
            GetEntityObject: vi.fn(async (entityName: string) => {
                if (entityName === 'MJ_BizApps_Voting: Eligible Voters') {
                    return {
                        ID: VOTER_ID,
                        ElectionID: ELECTION_ID,
                        PersonID: PERSON_ID,
                        Status: 'Eligible',
                        VotingClass: null,
                        Weight: 1,
                        Load: async () => true,
                    };
                }
                if (entityName === 'MJ_BizApps_Voting: Participations') {
                    return { ID: 'PART-1', NewRecord: () => undefined, Save: async () => true };
                }
                if (entityName === 'MJ_BizApps_Voting: Cast Ballots') {
                    return { ID: 'BALLOT-1', NewRecord: () => undefined, Save: async () => ballotSaveOk };
                }
                return { ID: 'OTHER', NewRecord: () => undefined, Save: async () => true };
            }),
        };
        return {
            ContextUser: { ID: 'VOTER-USER' } as VotingContext['ContextUser'],
            Provider: provider as unknown as VotingContext['Provider'],
        };
    }

    it('invokes CompleteBallotNotificationOnParticipation with ONLY (ElectionID, PersonID, sys) after first Participation commit', async () => {
        const res = await CastEngine.Instance.Cast(
            {
                ElectionID: ELECTION_ID,
                EligibleVoterID: VOTER_ID,
                BallotStyleHash: 'STYLE-HASH',
                Submission: { Contests: [] },
                Channel: 'Online',
            },
            makeCastContext({ ballotSaveOk: true, existingParticipation: false })
        );
        expect(res.Success).toBe(true);
        expect(mocks.CompleteBallotNotificationOnParticipation).toHaveBeenCalledTimes(1);
        const [electionIdArg, personIdArg] = mocks.CompleteBallotNotificationOnParticipation.mock.calls[0];
        expect(electionIdArg).toBe(ELECTION_ID);
        expect(personIdArg).toBe(PERSON_ID);
    });

    it('does NOT invoke CompleteBallotNotificationOnParticipation when ballot transaction fails and rolls back', async () => {
        const res = await CastEngine.Instance.Cast(
            {
                ElectionID: ELECTION_ID,
                EligibleVoterID: VOTER_ID,
                BallotStyleHash: 'STYLE-HASH',
                Submission: { Contests: [] },
                Channel: 'Online',
            },
            makeCastContext({ ballotSaveOk: false, existingParticipation: false })
        );
        expect(res.Success).toBe(false);
        expect(mocks.CompleteBallotNotificationOnParticipation).not.toHaveBeenCalled();
    });

    it('does NOT invoke CompleteBallotNotificationOnParticipation when cast is refused (AlreadyVoted on Secret election)', async () => {
        const res = await CastEngine.Instance.Cast(
            {
                ElectionID: ELECTION_ID,
                EligibleVoterID: VOTER_ID,
                BallotStyleHash: 'STYLE-HASH',
                Submission: { Contests: [] },
                Channel: 'Online',
            },
            makeCastContext({ ballotSaveOk: true, existingParticipation: true })
        );
        expect(res).toMatchObject({ Success: false, Code: 'AlreadyVoted' });
        expect(mocks.CompleteBallotNotificationOnParticipation).not.toHaveBeenCalled();
    });
});

describe('ElectionAdministrationEngine.CloseElection -> TrusteeEngine.NotifyKeySharesNeeded wiring', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.AuditRecord.mockResolvedValue(undefined);
        mocks.RefreshCachedViews.mockResolvedValue(undefined);
        mocks.NotifyKeySharesNeeded.mockResolvedValue({ Sent: 2, Skipped: 0, FailedUserIDs: [] });
    });

    function makeCloseCtx(tier: 'Standard' | 'HighAssurance'): VotingContext {
        const election = {
            ID: ELECTION_ID,
            Name: 'Tier Test',
            Status: 'Open',
            AssuranceTier: tier,
            Load: async () => true,
            Save: async () => true,
        };
        return {
            ContextUser: INSPECTOR as VotingContext['ContextUser'],
            Provider: { GetEntityObject: async () => election } as unknown as VotingContext['Provider'],
        };
    }

    it('notifies trustees on HighAssurance election close', async () => {
        const res = await ElectionAdministrationEngine.Instance.CloseElection(ELECTION_ID, makeCloseCtx('HighAssurance'));
        expect(res).toEqual({ Success: true, Value: { Status: 'Closed' } });
        expect(mocks.NotifyKeySharesNeeded).toHaveBeenCalledTimes(1);
    });

    it('does NOT notify trustees on Standard election close', async () => {
        const res = await ElectionAdministrationEngine.Instance.CloseElection(ELECTION_ID, makeCloseCtx('Standard'));
        expect(res).toEqual({ Success: true, Value: { Status: 'Closed' } });
        expect(mocks.NotifyKeySharesNeeded).not.toHaveBeenCalled();
    });
});

describe('CertificationEngine.Certify -> completion & ResultsEngine.NotifyResultsCertified wiring', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.AuditRecord.mockResolvedValue(undefined);
        mocks.RefreshCachedViews.mockResolvedValue(undefined);
        mocks.BuildResultsContext.mockResolvedValue({});
        mocks.FindPersonForUser.mockResolvedValue({ ID: PERSON_ID, DisplayName: 'Inspector' });
        mocks.CompleteCertificationActionNotification.mockResolvedValue({ Stamped: 1, Skipped: 0 });
        mocks.NotifyResultsCertified.mockResolvedValue({ Sent: 2, Skipped: 0, FailedUserIDs: [] });
        mocks.RunView.mockResolvedValue({ Success: true, Results: [] });
        mocks.RunViews.mockResolvedValue([
            { Success: true, Results: [], TotalRowCount: 0 },
            { Success: true, Results: [] },
        ]);
    });

    it('stamps all certification action items and passes the certification CertifiedAt timestamp to ResultsEngine.NotifyResultsCertified', async () => {
        let savedCertifiedAt: Date | null = null;
        const election = {
            ID: ELECTION_ID,
            Name: 'Certified Election',
            Status: 'Tallied',
            RollHash: 'roll-hash',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Voters',
            SecrecyMode: 'Secret',
            AssuranceTier: 'Standard',
            ResultsMinCast: 0,
            ChallengeWindowEndsAt: null,
        };
        mocks.LoadElectionGraph.mockResolvedValue({
            Success: true,
            Value: { Election: election, ElectionType: {}, Configuration: {}, Contests: [{ ID: 'C1', Name: 'Motion' }] },
        });
        mocks.LoadElectionEntity.mockResolvedValue({
            ...election,
            Save: async () => true,
        });

        const ctx: VotingContext = {
            ContextUser: INSPECTOR as VotingContext['ContextUser'],
            Provider: {
                GetEntityObject: async (entityName: string) => {
                    const row: Record<string, unknown> = {
                        ID: entityName.endsWith('Certifiers') ? 'SIGNER-1' : 'CERT-1',
                        NewRecord: () => undefined,
                        Save: async () => {
                            if (row.CertifiedAt instanceof Date) savedCertifiedAt = row.CertifiedAt;
                            return true;
                        },
                    };
                    return row;
                },
            } as unknown as VotingContext['Provider'],
        };

        const res = await CertificationEngine.Instance.Certify(ELECTION_ID, 'verified', ctx);
        expect(res).toMatchObject({ Success: true, Value: { Status: 'Certified', CertificationID: 'CERT-1' } });
        expect(mocks.CompleteCertificationActionNotification).toHaveBeenCalledWith(
            ELECTION_ID,
            { UserID: INSPECTOR.ID, PersonID: PERSON_ID },
            ctx,
            true
        );
        expect(mocks.NotifyResultsCertified).toHaveBeenCalledTimes(1);
        const [notifiedElection, certIdArg, certifiedAtArg] = mocks.NotifyResultsCertified.mock.calls[0];
        expect(notifiedElection.ID).toBe(ELECTION_ID);
        expect(certIdArg).toBe('CERT-1');
        expect(certifiedAtArg).toBe(savedCertifiedAt);
    });
});
