import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VotingContext } from '../shared/types.js';

const ELECTION_ID = '11111111-1111-4111-8111-111111111111';
const CERT_ID = '22222222-2222-4222-8222-222222222222';
const SYSTEM_USER_ID = '00000000-0000-4000-8000-000000000001';
const ADMIN_USER_ID = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
const INSPECTOR_USER_ID = 'BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB';
const INACTIVE_ADMIN_USER_ID = '99999999-9999-4999-8999-999999999999';
const INTERNAL_VOTER_PERSON_ID = 'CCCCCCCC-CCCC-4CCC-8CCC-CCCCCCCCCCCC';
const INTERNAL_VOTER_USER_ID = 'DDDDDDDD-DDDD-4DDD-8DDD-DDDDDDDDDDDD';
const EXTERNAL_VOTER_PERSON_ID = 'EEEEEEEE-EEEE-4EEE-8EEE-EEEEEEEEEEEE';
const ALREADY_VOTED_PERSON_ID = 'FFFFFFFF-FFFF-4FFF-8FFF-FFFFFFFFFFFF';
const TRUSTEE_1_PERSON_ID = '12121212-1212-4121-8121-121212121212';
const TRUSTEE_1_USER_ID = '34343434-3434-4343-8343-343434343434';
const TRUSTEE_2_PERSON_ID = '56565656-5656-4565-8565-565656565656';
const TRUSTEE_2_USER_ID = '78787878-7878-4787-8787-787878787878';

const mocks = vi.hoisted(() => ({
    SendNotification: vi.fn(),
    NotificationConfig: vi.fn(),
    SendSingleMessage: vi.fn(),
    CommConfig: vi.fn(),
    ResolveUserIDsForPeople: vi.fn(),
    ResolveUserIDForPerson: vi.fn(),
    AuditRecord: vi.fn(),
    LoadElectionEntity: vi.fn(),
    RunView: vi.fn(),
    RunViews: vi.fn(),
    GetSystemUser: vi.fn(),
}));

vi.mock('@memberjunction/notifications', () => ({
    NotificationEngine: {
        Instance: {
            Config: mocks.NotificationConfig,
            SendNotification: mocks.SendNotification,
        },
    },
}));

vi.mock('@memberjunction/communication-engine', () => ({
    CommunicationEngine: {
        Instance: {
            Config: mocks.CommConfig,
            SendSingleMessage: mocks.SendSingleMessage,
        },
    },
}));

vi.mock('@memberjunction/generic-database-provider', () => ({
    UserCache: {
        Instance: {
            GetSystemUser: mocks.GetSystemUser,
        },
    },
}));

vi.mock('@mj-biz-apps/common-entities', () => ({
    ResolveUserIDsForPeople: mocks.ResolveUserIDsForPeople,
    ResolveUserIDForPerson: mocks.ResolveUserIDForPerson,
}));

vi.mock('../shared/audit.js', () => ({
    ElectionAudit: { Record: mocks.AuditRecord },
}));

vi.mock('../engines/person-support.js', () => ({
    LoadElectionEntity: mocks.LoadElectionEntity,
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

import {
    BallotReminderPriority,
    BuildBallotNotificationPayload,
    BuildResultsCertifiedNotificationPayload,
    BuildTrusteeOrCertificationNotificationPayload,
    DedupeRecipientUserIDs,
    IsWithin24HoursOfClose,
    SanitizePublicBallotUrl,
    ShouldNotifyVotersOfCertifiedResults,
    VOTING_APPLICATION_ID,
    VOTING_ELECTION_ENTITY_NAME,
    VOTING_NOTIFICATION_TYPES,
    VotingNotificationService,
} from '../shared/voting-notifications.js';
import { PartitionNonVotersByAccount, ReminderEngine } from '../engines/reminder-engine.js';
import { ResultsEngine } from '../engines/results-engine.js';

const FORBIDDEN_BALLOT_BOX_ENTITIES = [
    'MJ_BizApps_Voting: Cast Ballots',
    'MJ_BizApps_Voting: Ballot Selections',
    'MJ_BizApps_Voting: Ballot Attributions',
    'MJ_BizApps_Voting: Contest Running Tallies',
    'MJ_BizApps_Voting: Voter Credentials',
];

function makeCtx(): VotingContext {
    const provider = {
        GetEntityObject: vi.fn(async (entityName: string) => {
            if (entityName === 'MJ: User Notifications') {
                throw new Error('FORBIDDEN: direct GetEntityObject on MJ: User Notifications must never be called');
            }
            return {};
        }),
    };
    return {
        ContextUser: { ID: ADMIN_USER_ID } as VotingContext['ContextUser'],
        Provider: provider as unknown as VotingContext['Provider'],
    };
}

function assertZeroBallotBoxQueries(): void {
    for (const call of mocks.RunView.mock.calls) {
        const entityName = (call[0] as { EntityName?: string })?.EntityName ?? '';
        expect(FORBIDDEN_BALLOT_BOX_ENTITIES).not.toContain(entityName);
    }
    for (const call of mocks.RunViews.mock.calls) {
        const list = (call[0] as Array<{ EntityName?: string }>) ?? [];
        for (const item of list) {
            expect(FORBIDDEN_BALLOT_BOX_ENTITIES).not.toContain(item.EntityName ?? '');
        }
    }
}

describe('Voting Unified Inbox — pure helpers & security invariants', () => {
    it('escalates Ballot Open / Reminder priority to High strictly within 24 hours of close', () => {
        const now = new Date('2026-10-12T12:00:00Z');
        const hour = 60 * 60 * 1000;
        expect(IsWithin24HoursOfClose(new Date(now.getTime() + 12 * hour), now)).toBe(true);
        expect(IsWithin24HoursOfClose(new Date(now.getTime() + 24 * hour), now)).toBe(true);
        expect(BallotReminderPriority(new Date(now.getTime() + 2 * hour), now)).toBe('High');

        expect(IsWithin24HoursOfClose(new Date(now.getTime() + 24 * hour + 1), now)).toBe(false);
        expect(BallotReminderPriority(new Date(now.getTime() + 48 * hour), now)).toBe('Normal');
        expect(IsWithin24HoursOfClose(new Date(now.getTime() - 1000), now)).toBe(false);
        expect(IsWithin24HoursOfClose(null, now)).toBe(false);
        expect(BallotReminderPriority(null, now)).toBe('Normal');
    });

    it('enforces a strict allowlist on BallotUrl (strips fragments, access_token/id_token/otp/nonce/jwt/vt, and protocol-relative URLs)', () => {
        expect(SanitizePublicBallotUrl('https://vote.example.org/vote/icf-2026#t=SECRET_TOKEN_XYZ')).toBe(
            'https://vote.example.org/vote/icf-2026'
        );
        expect(
            SanitizePublicBallotUrl(
                'https://vote.example.org/vote/icf-2026?lang=en&access_token=A&id_token=B&otp=123&nonce=N&jwt=J&magic=M&vt=V&t=T#frag'
            )
        ).toBe('https://vote.example.org/vote/icf-2026?lang=en');
        expect(SanitizePublicBallotUrl('/vote/icf-2026?locale=fr&access_token=LEAK#t=SECRET')).toBe('/vote/icf-2026?locale=fr');
        expect(SanitizePublicBallotUrl('https://user:pass@vote.example.org/vote/icf-2026#t=SECRET')).toBe(
            'https://vote.example.org/vote/icf-2026'
        );
        expect(SanitizePublicBallotUrl('//evil.example.org/vote/icf')).toBeNull();
        expect(SanitizePublicBallotUrl('javascript:alert(1)')).toBeNull();
        expect(SanitizePublicBallotUrl('')).toBeNull();
    });

    it('builds Ballot Open / Reminder payload with election metadata ONLY (no tokens or ballot IDs)', () => {
        const now = new Date('2026-10-12T12:00:00Z');
        const payload = BuildBallotNotificationPayload(
            { ID: ELECTION_ID, Name: 'ICF Board Election', ClosesAt: new Date('2026-10-13T00:00:00Z') },
            { isReminder: true, ballotUrl: 'https://vote.example.org/vote/icf#t=DO_NOT_LEAK', now }
        );
        expect(payload.typeNameOrId).toBe(VOTING_NOTIFICATION_TYPES.BALLOT_OPEN_REMINDER.Name);
        expect(payload.priority).toBe('High');
        expect(payload.needsAction).toBe(true);
        expect(payload.resourceRecordId).toBe(ELECTION_ID);
        expect(payload.resourceEntityName).toBe(VOTING_ELECTION_ENTITY_NAME);
        expect(payload.sourceApplicationId).toBe(VOTING_APPLICATION_ID);
        expect(payload.resourceConfiguration).toEqual({
            type: 'VotingBallot',
            electionId: ELECTION_ID,
            electionName: 'ICF Board Election',
            closesAt: '2026-10-13T00:00:00.000Z',
            ballotUrl: 'https://vote.example.org/vote/icf',
            isReminder: true,
        });
        expect(JSON.stringify(payload)).not.toContain('DO_NOT_LEAK');
        expect(JSON.stringify(payload)).not.toContain('CastBallot');
    });

    it('builds Trustee / Certification and Results Certified payloads with correct Edge 10 defaults', () => {
        const trusteePayload = BuildTrusteeOrCertificationNotificationPayload(
            { ID: ELECTION_ID, Name: 'High Assurance Vote' },
            'KeyShare',
            { threshold: 2, trusteeCount: 3 }
        );
        expect(trusteePayload.typeNameOrId).toBe(VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.Name);
        expect(trusteePayload.priority).toBe('High');
        expect(trusteePayload.needsAction).toBe(true);
        expect(trusteePayload.resourceRecordId).toBe(ELECTION_ID);

        const certPayload = BuildResultsCertifiedNotificationPayload(
            { ID: ELECTION_ID, Name: 'ICF Referendum' },
            CERT_ID,
            new Date('2026-10-15T18:00:00Z')
        );
        expect(certPayload.typeNameOrId).toBe(VOTING_NOTIFICATION_TYPES.ELECTION_RESULTS_CERTIFIED.Name);
        expect(certPayload.priority).toBe('Normal');
        expect(certPayload.needsAction).toBe(false);
        expect(certPayload.resourceRecordId).toBe(ELECTION_ID);
        expect(certPayload.resourceConfiguration.certificationId).toBe(CERT_ID);
    });

    it('fails closed on ResultsTiming, ResultsAudience, and ResultsMinCast when gating certified voter notifications', () => {
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'AfterClose', ResultsAudience: 'Voters', ResultsMinCast: 5 }, 5)).toBe(true);
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'Live', ResultsAudience: 'Public', ResultsMinCast: 0 }, 1)).toBe(true);
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'AdministratorsOnly', ResultsAudience: 'Voters', ResultsMinCast: 0 }, 10)).toBe(false);
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'AfterClose', ResultsAudience: 'Administrators', ResultsMinCast: 0 }, 10)).toBe(false);
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'AfterClose', ResultsAudience: 'Voters', ResultsMinCast: 5 }, 4)).toBe(false);
        // Fail closed on unknown / missing / typo enum values
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'UnknownTiming', ResultsAudience: 'Voters', ResultsMinCast: 0 }, 10)).toBe(false);
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: 'AfterClose', ResultsAudience: 'SecretBoard', ResultsMinCast: 0 }, 10)).toBe(false);
        expect(ShouldNotifyVotersOfCertifiedResults({ ID: ELECTION_ID, Name: 'E', ResultsTiming: null, ResultsAudience: null, ResultsMinCast: 0 }, 10)).toBe(false);
    });

    it('deduplicates recipients case-insensitively and excludes the system user', () => {
        expect(
            DedupeRecipientUserIDs(
                [ADMIN_USER_ID, ADMIN_USER_ID.toLowerCase(), SYSTEM_USER_ID, INSPECTOR_USER_ID, '', null],
                SYSTEM_USER_ID
            )
        ).toEqual([ADMIN_USER_ID, INSPECTOR_USER_ID]);
    });

    it('partitions non-voters cleanly into internal MJ voters vs external non-MJ voters', () => {
        const partitioned = PartitionNonVotersByAccount(
            [
                { ID: 'V1', PersonID: INTERNAL_VOTER_PERSON_ID },
                { ID: 'V2', PersonID: EXTERNAL_VOTER_PERSON_ID },
            ],
            new Map([[INTERNAL_VOTER_PERSON_ID.toLowerCase(), INTERNAL_VOTER_USER_ID]])
        );
        expect(partitioned.InternalVoters).toEqual([
            { Voter: { ID: 'V1', PersonID: INTERNAL_VOTER_PERSON_ID }, UserID: INTERNAL_VOTER_USER_ID },
        ]);
        expect(partitioned.ExternalVoters).toEqual([{ ID: 'V2', PersonID: EXTERNAL_VOTER_PERSON_ID }]);
    });

    it('static source guard: voting-notifications.ts and reminder-engine.ts contain zero executable ballot-box or direct-insert references', () => {
        const files = [
            resolve(import.meta.dirname, '../shared/voting-notifications.ts'),
            resolve(import.meta.dirname, '../engines/reminder-engine.ts'),
        ];
        for (const filePath of files) {
            const raw = readFileSync(filePath, 'utf8');
            // Strip block & line comments to inspect executable code strictly
            const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
            for (const forbidden of FORBIDDEN_BALLOT_BOX_ENTITIES) {
                expect(codeOnly).not.toContain(forbidden);
            }
            expect(codeOnly).not.toMatch(/GetEntityObject\s*\([^)]*User Notifications/);
            expect(codeOnly).not.toMatch(/NewEntity\s*\([^)]*User Notifications/);
        }
    });
});

describe('ReminderEngine.SendReminders — internal MJ voter vs external voter routing, fallback & race reconciliation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.GetSystemUser.mockReturnValue({ ID: SYSTEM_USER_ID });
        mocks.NotificationConfig.mockResolvedValue(undefined);
        mocks.SendNotification.mockResolvedValue({ success: true, deliveryChannels: { inApp: true, email: true, sms: false } });
        mocks.CommConfig.mockResolvedValue(undefined);
        mocks.SendSingleMessage.mockResolvedValue({ Success: true });
        mocks.AuditRecord.mockResolvedValue(undefined);
    });

    it('routes internal MJ voters to NotificationEngine (Normal >24h) and external voters to CommunicationEngine without duplicates or ballot-box reads', async () => {
        const closesIn48h = new Date(Date.now() + 48 * 60 * 60 * 1000);
        mocks.LoadElectionEntity.mockResolvedValue({ ID: ELECTION_ID, Name: 'Annual Election', Status: 'Open', ClosesAt: closesIn48h });
        mocks.RunViews
            // 1st RunViews: Eligible Voters + Participations
            .mockResolvedValueOnce([
                {
                    Success: true,
                    Results: [
                        { ID: 'V-INT', PersonID: INTERNAL_VOTER_PERSON_ID },
                        { ID: 'V-EXT', PersonID: EXTERNAL_VOTER_PERSON_ID },
                        { ID: 'V-DONE', PersonID: ALREADY_VOTED_PERSON_ID },
                    ],
                },
                {
                    Success: true,
                    Results: [{ EligibleVoterID: 'V-DONE' }],
                },
            ])
            // 2nd RunViews: post-dispatch in-flight participation reconciliation (none raced)
            .mockResolvedValueOnce([{ Success: true, Results: [] }])
            // 3rd RunViews: People contacts for external voters only
            .mockResolvedValueOnce([
                {
                    Success: true,
                    Results: [{ ID: EXTERNAL_VOTER_PERSON_ID, Email: 'external@example.org', DisplayName: 'External Voter' }],
                },
            ]);
        mocks.ResolveUserIDsForPeople.mockResolvedValue(
            new Map([[INTERNAL_VOTER_PERSON_ID.toLowerCase(), INTERNAL_VOTER_USER_ID]])
        );

        const res = await ReminderEngine.Instance.SendReminders(ELECTION_ID, makeCtx(), {
            ProviderName: 'SendGrid',
            From: 'vote@example.org',
            BallotUrl: 'https://vote.example.org/vote/annual#t=SHOULD_NOT_LEAK',
        });

        expect(res).toEqual({
            Success: true,
            Value: { Sent: 2, Skipped: 0, InAppSent: 1, ExternalEmailSent: 1 },
        });
        expect(mocks.SendNotification).toHaveBeenCalledTimes(1);
        const sentParams = mocks.SendNotification.mock.calls[0][0];
        expect(sentParams).toMatchObject({
            userId: INTERNAL_VOTER_USER_ID,
            typeNameOrId: 'Voting: Ballot Open / Reminder',
            priority: 'Normal',
            needsAction: true,
            resourceRecordId: ELECTION_ID,
            resourceEntityName: VOTING_ELECTION_ENTITY_NAME,
            sourceApplicationId: VOTING_APPLICATION_ID,
        });
        expect(sentParams.resourceConfiguration).toEqual({
            type: 'VotingBallot',
            electionId: ELECTION_ID,
            electionName: 'Annual Election',
            closesAt: closesIn48h.toISOString(),
            ballotUrl: 'https://vote.example.org/vote/annual',
            isReminder: true,
        });
        expect(JSON.stringify(sentParams)).not.toContain('SHOULD_NOT_LEAK');

        expect(mocks.SendSingleMessage).toHaveBeenCalledTimes(1);
        expect(mocks.SendSingleMessage.mock.calls[0][2].To).toBe('external@example.org');
        assertZeroBallotBoxQueries();
    });

    it('escalates internal MJ voter reminders to High priority when election closes within 24 hours (and works without external mail provider for internal-only rolls)', async () => {
        const closesIn6h = new Date(Date.now() + 6 * 60 * 60 * 1000);
        mocks.LoadElectionEntity.mockResolvedValue({ ID: ELECTION_ID, Name: 'Urgent Motion', Status: 'Open', ClosesAt: closesIn6h });
        mocks.RunViews
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: 'V-INT', PersonID: INTERNAL_VOTER_PERSON_ID }] },
                { Success: true, Results: [] },
            ])
            .mockResolvedValueOnce([{ Success: true, Results: [] }]);
        mocks.ResolveUserIDsForPeople.mockResolvedValue(
            new Map([[INTERNAL_VOTER_PERSON_ID.toLowerCase(), INTERNAL_VOTER_USER_ID]])
        );

        const res = await ReminderEngine.Instance.SendReminders(ELECTION_ID, makeCtx(), {});
        expect(res).toEqual({
            Success: true,
            Value: { Sent: 1, Skipped: 0, InAppSent: 1, ExternalEmailSent: 0 },
        });
        expect(mocks.SendNotification).toHaveBeenCalledTimes(1);
        expect(mocks.SendNotification.mock.calls[0][0].priority).toBe('High');
        expect(mocks.SendNotification.mock.calls[0][0].needsAction).toBe(true);
        expect(mocks.SendSingleMessage).not.toHaveBeenCalled();
        assertZeroBallotBoxQueries();
    });

    it('falls back to CommunicationEngine email for internal MJ voters when NotificationEngine fails and mail provider is configured', async () => {
        mocks.LoadElectionEntity.mockResolvedValue({ ID: ELECTION_ID, Name: 'Pre-Edge10 Host Election', Status: 'Open', ClosesAt: null });
        mocks.SendNotification.mockResolvedValueOnce({ success: false, deliveryChannels: { inApp: false, email: false, sms: false }, errors: ['Type not found'] });
        mocks.RunViews
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: 'V-INT', PersonID: INTERNAL_VOTER_PERSON_ID }] },
                { Success: true, Results: [] },
            ])
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: INTERNAL_VOTER_PERSON_ID, Email: 'internal@example.org', DisplayName: 'Internal Voter' }] },
            ]);
        mocks.ResolveUserIDsForPeople.mockResolvedValue(
            new Map([[INTERNAL_VOTER_PERSON_ID.toLowerCase(), INTERNAL_VOTER_USER_ID]])
        );

        const res = await ReminderEngine.Instance.SendReminders(ELECTION_ID, makeCtx(), {
            ProviderName: 'SendGrid',
            From: 'vote@example.org',
        });
        expect(res).toEqual({
            Success: true,
            Value: { Sent: 1, Skipped: 0, InAppSent: 0, ExternalEmailSent: 1 },
        });
        expect(mocks.SendNotification).toHaveBeenCalledTimes(1);
        expect(mocks.SendSingleMessage).toHaveBeenCalledTimes(1);
        expect(mocks.SendSingleMessage.mock.calls[0][2].To).toBe('internal@example.org');
        assertZeroBallotBoxQueries();
    });

    it('reconciles in-flight casts: if a voter casts between poll-book snapshot and dispatch completion, stamps ActionCompletedAt immediately', async () => {
        const stampedRow = { Set: vi.fn(), Save: vi.fn().mockResolvedValue(true) };
        mocks.LoadElectionEntity.mockResolvedValue({ ID: ELECTION_ID, Name: 'Race Election', Status: 'Open', ClosesAt: null });
        mocks.RunViews
            // 1st RunViews: initial snapshot shows V-INT has NOT voted yet
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: 'V-INT', PersonID: INTERNAL_VOTER_PERSON_ID }] },
                { Success: true, Results: [] },
            ])
            // 2nd RunViews: post-dispatch reconciliation finds V-INT cast while dispatch was in flight!
            .mockResolvedValueOnce([{ Success: true, Results: [{ EligibleVoterID: 'V-INT' }] }]);
        mocks.RunView.mockResolvedValueOnce({ Success: true, Results: [stampedRow] });
        mocks.ResolveUserIDsForPeople.mockResolvedValue(
            new Map([[INTERNAL_VOTER_PERSON_ID.toLowerCase(), INTERNAL_VOTER_USER_ID]])
        );

        const res = await ReminderEngine.Instance.SendReminders(ELECTION_ID, makeCtx(), {});
        expect(res.Success).toBe(true);
        expect(mocks.RunView).toHaveBeenCalledTimes(1);
        expect(mocks.RunView.mock.calls[0][0].EntityName).toBe('MJ: User Notifications');
        expect(mocks.RunView.mock.calls[0][0].ExtraFilter).toContain(`UserID = '${INTERNAL_VOTER_USER_ID}'`);
        expect(stampedRow.Set).toHaveBeenCalledWith('ActionCompletedAt', expect.any(Date));
        expect(stampedRow.Save).toHaveBeenCalledTimes(1);
        assertZeroBallotBoxQueries();
    });

    it('falls back to CommunicationEngine email for all non-voters if ResolveUserIDsForPeople throws (never aborts reminders or audit)', async () => {
        mocks.LoadElectionEntity.mockResolvedValue({ ID: ELECTION_ID, Name: 'Resilient Election', Status: 'Open', ClosesAt: null });
        mocks.ResolveUserIDsForPeople.mockRejectedValueOnce(new Error('People schema drift'));
        mocks.RunViews
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: 'V-1', PersonID: EXTERNAL_VOTER_PERSON_ID }] },
                { Success: true, Results: [] },
            ])
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: EXTERNAL_VOTER_PERSON_ID, Email: 'voter@example.org', DisplayName: 'Voter' }] },
            ]);

        const res = await ReminderEngine.Instance.SendReminders(ELECTION_ID, makeCtx(), {
            ProviderName: 'SendGrid',
            From: 'vote@example.org',
        });
        expect(res).toEqual({
            Success: true,
            Value: { Sent: 1, Skipped: 0, InAppSent: 0, ExternalEmailSent: 1 },
        });
        expect(mocks.SendNotification).not.toHaveBeenCalled();
        expect(mocks.SendSingleMessage).toHaveBeenCalledTimes(1);
        expect(mocks.AuditRecord).toHaveBeenCalledTimes(1);
        assertZeroBallotBoxQueries();
    });

    it('returns NoMailProvider when only external non-MJ voters remain and no mail provider is configured', async () => {
        mocks.LoadElectionEntity.mockResolvedValue({ ID: ELECTION_ID, Name: 'Public Vote', Status: 'Open', ClosesAt: null });
        mocks.RunViews.mockResolvedValueOnce([
            { Success: true, Results: [{ ID: 'V-EXT', PersonID: EXTERNAL_VOTER_PERSON_ID }] },
            { Success: true, Results: [] },
        ]);
        mocks.ResolveUserIDsForPeople.mockResolvedValue(new Map());

        const res = await ReminderEngine.Instance.SendReminders(ELECTION_ID, makeCtx(), {});
        expect(res).toMatchObject({ Success: false, Code: 'NoMailProvider' });
        expect(mocks.SendNotification).not.toHaveBeenCalled();
    });
});

describe('BALLOT ANONYMITY INVARIANT — Participation-only ActionCompletedAt stamping', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.GetSystemUser.mockReturnValue({ ID: SYSTEM_USER_ID });
    });

    it('stamps ActionCompletedAt with sargable ResourceRecordID filter scoped strictly to UserID + ElectionID + Ballot type and ZERO CastBallot references', async () => {
        const setCalls: Array<[string, unknown]> = [];
        const saveMock = vi.fn().mockResolvedValue(true);
        const notifRow = {
            Set: (field: string, value: unknown) => setCalls.push([field, value]),
            Save: saveMock,
        };
        mocks.ResolveUserIDForPerson.mockResolvedValue(INTERNAL_VOTER_USER_ID);
        mocks.RunView.mockResolvedValue({ Success: true, Results: [notifRow] });

        const ctx = makeCtx();
        const res = await VotingNotificationService.Instance.CompleteBallotNotificationOnParticipation(
            ELECTION_ID,
            INTERNAL_VOTER_PERSON_ID,
            ctx
        );

        expect(res).toEqual({ Stamped: 1, Skipped: 0 });
        expect(mocks.RunView).toHaveBeenCalledTimes(1);
        const rvParams = mocks.RunView.mock.calls[0][0];
        expect(rvParams.EntityName).toBe('MJ: User Notifications');
        expect(rvParams.ResultType).toBe('entity_object');
        expect(rvParams.BypassCache).toBe(true);
        expect(rvParams.ExtraFilter).toContain(`ResourceRecordID = '${ELECTION_ID}'`);
        expect(rvParams.ExtraFilter).not.toContain('LOWER(ResourceRecordID)');
        expect(rvParams.ExtraFilter).toContain('ActionCompletedAt IS NULL');
        expect(rvParams.ExtraFilter).toContain(`NotificationTypeID = '${VOTING_NOTIFICATION_TYPES.BALLOT_OPEN_REMINDER.ID}'`);
        expect(rvParams.ExtraFilter).toContain(`UserID = '${INTERNAL_VOTER_USER_ID}'`);
        expect(setCalls).toHaveLength(1);
        expect(setCalls[0][0]).toBe('ActionCompletedAt');
        expect(setCalls[0][1]).toBeInstanceOf(Date);
        expect(saveMock).toHaveBeenCalledTimes(1);
        expect((ctx.Provider as unknown as { GetEntityObject: ReturnType<typeof vi.fn> }).GetEntityObject).not.toHaveBeenCalled();
        assertZeroBallotBoxQueries();
    });

    it('is a no-op for external non-MJ voters (no linked UserID)', async () => {
        mocks.ResolveUserIDForPerson.mockResolvedValue(null);
        const res = await VotingNotificationService.Instance.CompleteBallotNotificationOnParticipation(
            ELECTION_ID,
            EXTERNAL_VOTER_PERSON_ID,
            makeCtx()
        );
        expect(res).toEqual({ Stamped: 0, Skipped: 0 });
        expect(mocks.RunView).not.toHaveBeenCalled();
        assertZeroBallotBoxQueries();
    });

    it('degrades gracefully on pre-Edge-10 schemas where ActionCompletedAt column does not yet exist', async () => {
        mocks.ResolveUserIDForPerson.mockResolvedValue(INTERNAL_VOTER_USER_ID);
        mocks.RunView.mockResolvedValue({ Success: false, ErrorMessage: "Invalid column name 'ActionCompletedAt'", Results: [] });
        const res = await VotingNotificationService.Instance.CompleteBallotNotificationOnParticipation(
            ELECTION_ID,
            INTERNAL_VOTER_PERSON_ID,
            makeCtx()
        );
        expect(res).toEqual({ Stamped: 0, Skipped: 0 });
    });
});

describe('Trustee / Certifier notifications & ActionCompletedAt completion', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.GetSystemUser.mockReturnValue({ ID: SYSTEM_USER_ID });
        mocks.NotificationConfig.mockResolvedValue(undefined);
        mocks.SendNotification.mockResolvedValue({ success: true, deliveryChannels: { inApp: true, email: true, sms: false } });
    });

    it('notifies assigned trustees with High priority and needsAction=true (no share secrets)', async () => {
        mocks.ResolveUserIDsForPeople.mockResolvedValue(
            new Map([
                [TRUSTEE_1_PERSON_ID.toLowerCase(), TRUSTEE_1_USER_ID],
                [TRUSTEE_2_PERSON_ID.toLowerCase(), TRUSTEE_2_USER_ID],
            ])
        );

        const res = await VotingNotificationService.Instance.NotifyTrusteesActionNeeded(
            { ID: ELECTION_ID, Name: 'High Assurance Election' },
            [TRUSTEE_1_PERSON_ID, TRUSTEE_2_PERSON_ID],
            'KeyShare',
            makeCtx(),
            { threshold: 2, trusteeCount: 3 }
        );

        expect(res).toEqual({ Sent: 2, Skipped: 0, FailedUserIDs: [] });
        expect(mocks.SendNotification).toHaveBeenCalledTimes(2);
        expect(mocks.SendNotification.mock.calls[0][0]).toMatchObject({
            userId: TRUSTEE_1_USER_ID,
            typeNameOrId: 'Voting: Trustee / Certification Action Needed',
            priority: 'High',
            needsAction: true,
            resourceRecordId: ELECTION_ID,
        });
        assertZeroBallotBoxQueries();
    });

    it('stamps only the submitting trustee when threshold is not yet met, and all trustees once KeyReady=true', async () => {
        const makeRow = () => ({ Set: vi.fn(), Save: vi.fn().mockResolvedValue(true) });
        mocks.RunView.mockResolvedValueOnce({ Success: true, Results: [makeRow()] });
        const partial = await VotingNotificationService.Instance.CompleteTrusteeActionNotification(
            ELECTION_ID,
            { UserID: TRUSTEE_1_USER_ID, PersonID: TRUSTEE_1_PERSON_ID },
            makeCtx(),
            false
        );
        expect(partial).toEqual({ Stamped: 1, Skipped: 0 });
        expect(mocks.RunView.mock.calls[0][0].ExtraFilter).toContain(`UserID = '${TRUSTEE_1_USER_ID}'`);
        expect(mocks.RunView.mock.calls[0][0].ExtraFilter).toContain(
            `NotificationTypeID = '${VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.ID}'`
        );

        mocks.RunView.mockResolvedValueOnce({ Success: true, Results: [makeRow(), makeRow()] });
        const ready = await VotingNotificationService.Instance.CompleteTrusteeActionNotification(
            ELECTION_ID,
            { UserID: TRUSTEE_2_USER_ID, PersonID: TRUSTEE_2_PERSON_ID },
            makeCtx(),
            true
        );
        expect(ready).toEqual({ Stamped: 2, Skipped: 0 });
        expect(mocks.RunView.mock.calls[1][0].ExtraFilter).not.toContain('UserID =');
    });

    it('notifies only active Election Inspectors and Voting Administrators (excluding inactive and system users) and resolves PersonID when system user calls partial stamp', async () => {
        mocks.RunView
            .mockResolvedValueOnce({
                Success: true,
                Results: [
                    { UserID: INSPECTOR_USER_ID },
                    { UserID: ADMIN_USER_ID },
                    { UserID: INACTIVE_ADMIN_USER_ID },
                    { UserID: SYSTEM_USER_ID },
                ],
            })
            .mockResolvedValueOnce({
                Success: true,
                Results: [{ Set: vi.fn(), Save: vi.fn().mockResolvedValue(true) }],
            });
        // Active user filter excludes INACTIVE_ADMIN_USER_ID
        mocks.RunViews.mockResolvedValueOnce([
            { Success: true, Results: [{ ID: INSPECTOR_USER_ID }, { ID: ADMIN_USER_ID }] },
        ]);
        mocks.ResolveUserIDForPerson.mockResolvedValue(INSPECTOR_USER_ID);

        const notifyRes = await VotingNotificationService.Instance.NotifyCertifiersActionNeeded(
            { ID: ELECTION_ID, Name: 'ICF Referendum' },
            makeCtx()
        );
        expect(notifyRes).toEqual({ Sent: 2, Skipped: 0, FailedUserIDs: [] });
        expect(mocks.SendNotification.mock.calls.map((c) => c[0].userId)).toEqual([INSPECTOR_USER_ID, ADMIN_USER_ID]);

        // System UserID passed with signer PersonID -> falls back to ResolveUserIDForPerson
        const stampRes = await VotingNotificationService.Instance.CompleteCertificationActionNotification(
            ELECTION_ID,
            { UserID: SYSTEM_USER_ID, PersonID: INTERNAL_VOTER_PERSON_ID },
            makeCtx(),
            false
        );
        expect(stampRes).toEqual({ Stamped: 1, Skipped: 0 });
        expect(mocks.RunView.mock.calls[1][0].ExtraFilter).toContain(`UserID = '${INSPECTOR_USER_ID}'`);
    });
});

describe('ResultsEngine.NotifyResultsCertified — admins & participating MJ voters', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.GetSystemUser.mockReturnValue({ ID: SYSTEM_USER_ID });
        mocks.NotificationConfig.mockResolvedValue(undefined);
        mocks.SendNotification.mockResolvedValue({ success: true, deliveryChannels: { inApp: true, email: false, sms: false } });
    });

    it('notifies active election admins and participating MJ voters (deduplicated) with Normal priority and needsAction=false without touching CastBallot', async () => {
        mocks.RunViews
            // 1st RunViews: User Roles + Participations
            .mockResolvedValueOnce([
                { Success: true, Results: [{ UserID: ADMIN_USER_ID }, { UserID: INSPECTOR_USER_ID }, { UserID: INACTIVE_ADMIN_USER_ID }] },
                { Success: true, Results: [{ EligibleVoterID: 'V1' }, { EligibleVoterID: 'V2' }] },
            ])
            // 2nd RunViews: Active Users filter
            .mockResolvedValueOnce([
                { Success: true, Results: [{ ID: ADMIN_USER_ID }, { ID: INSPECTOR_USER_ID }] },
            ])
            // 3rd RunViews: Eligible Voters -> PersonID
            .mockResolvedValueOnce([
                { Success: true, Results: [{ PersonID: INTERNAL_VOTER_PERSON_ID }, { PersonID: EXTERNAL_VOTER_PERSON_ID }] },
            ]);
        mocks.ResolveUserIDsForPeople.mockResolvedValue(
            new Map([
                [INTERNAL_VOTER_PERSON_ID.toLowerCase(), INTERNAL_VOTER_USER_ID],
                [EXTERNAL_VOTER_PERSON_ID.toLowerCase(), ADMIN_USER_ID],
            ])
        );

        const res = await ResultsEngine.Instance.NotifyResultsCertified(
            { ID: ELECTION_ID, Name: 'ICF Cave Referendum', ResultsTiming: 'AfterClose', ResultsAudience: 'Voters', ResultsMinCast: 1 },
            CERT_ID,
            new Date('2026-10-20T12:00:00Z'),
            makeCtx()
        );

        expect(res).toEqual({ Sent: 3, Skipped: 0, FailedUserIDs: [] });
        expect(mocks.SendNotification.mock.calls.map((c) => c[0].userId)).toEqual([
            ADMIN_USER_ID,
            INSPECTOR_USER_ID,
            INTERNAL_VOTER_USER_ID,
        ]);
        for (const call of mocks.SendNotification.mock.calls) {
            expect(call[0]).toMatchObject({
                typeNameOrId: 'Voting: Election Results Certified',
                priority: 'Normal',
                needsAction: false,
                resourceRecordId: ELECTION_ID,
                resourceEntityName: VOTING_ELECTION_ENTITY_NAME,
            });
        }
        assertZeroBallotBoxQueries();
    });

    it('restricts certified results notifications to active admins/inspectors when ResultsAudience is Administrators', async () => {
        mocks.RunViews
            .mockResolvedValueOnce([
                { Success: true, Results: [{ UserID: ADMIN_USER_ID }] },
                { Success: true, Results: [{ EligibleVoterID: 'V1' }] },
            ])
            .mockResolvedValueOnce([{ Success: true, Results: [{ ID: ADMIN_USER_ID }] }]);

        const res = await ResultsEngine.Instance.NotifyResultsCertified(
            { ID: ELECTION_ID, Name: 'Board Executive Vote', ResultsTiming: 'AdministratorsOnly', ResultsAudience: 'Administrators', ResultsMinCast: 1 },
            CERT_ID,
            new Date('2026-10-20T12:00:00Z'),
            makeCtx()
        );

        expect(res).toEqual({ Sent: 1, Skipped: 0, FailedUserIDs: [] });
        expect(mocks.SendNotification.mock.calls.map((c) => c[0].userId)).toEqual([ADMIN_USER_ID]);
        expect(mocks.ResolveUserIDsForPeople).not.toHaveBeenCalled();
        assertZeroBallotBoxQueries();
    });
});
