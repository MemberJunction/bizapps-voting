/**
 * ReminderEngine: reminders to voters who have not voted yet (design section 7).
 *
 * Who is a non-voter comes from the poll book alone: Eligible roll entries with no Participation row. The engine never reads
 * the ballot box and the reminder says nothing about anyone's vote.
 *
 * Dual-channel routing (Wave 4B Unified Inbox):
 * - Internal MJ voters (Eligible voters whose Person has a linked `MJ: Users` account) are routed through
 *   `NotificationEngine` (`Voting: Ballot Open / Reminder`), with priority escalated to `High` when closing
 *   within 24 hours, `needsAction: true`, and `resourceConfiguration` carrying public election metadata ONLY
 *   (no personal voter tokens or ballot IDs). They do NOT receive duplicate `CommunicationEngine` emails here.
 * - External non-MJ voters (no linked `MJ: Users` account) remain on `CommunicationEngine` email delivery,
 *   pointing them at the public ballot page (`BallotUrl`) and telling them to use the personal link they were
 *   emailed (CredentialEngine owns credential minting).
 */

import { LogError } from '@memberjunction/core';
import { BaseSingleton } from '@memberjunction/global';
import { CommunicationEngine } from '@memberjunction/communication-engine';
import { Message } from '@memberjunction/communication-types';
import { ElectionAudit } from '../shared/audit.js';
import { type EngineResult, type VotingContext, Fail, Ok, RunViewOf } from '../shared/types.js';
import { SqlLiteral } from '../shared/voter-identity.js';
import { VotingNotificationService } from '../shared/voting-notifications.js';
import { LoadElectionEntity } from './person-support.js';

const VOTERS_ENTITY = 'MJ_BizApps_Voting: Eligible Voters';
const PARTICIPATIONS_ENTITY = 'MJ_BizApps_Voting: Participations';
const PEOPLE_ENTITY = 'MJ_BizApps_Common: People';
const BATCH = 200;

export interface ReminderOptions {
    /** MJ Communication provider name (for example 'SendGrid'). Defaults to env VOTING_EMAIL_PROVIDER. */
    ProviderName?: string;
    /** Sender address. Defaults to env VOTING_EMAIL_FROM. */
    From?: string;
    /** Message type on the provider. Default 'Email'. */
    ProviderMessageType?: string;
    /** Public ballot page to link to. */
    BallotUrl?: string;
}

export interface ReminderValue {
    Sent: number;
    Skipped: number;
    /** Internal MJ voters notified via NotificationEngine (subset of Sent). */
    InAppSent?: number;
    /** External non-MJ voters emailed via CommunicationEngine (subset of Sent). */
    ExternalEmailSent?: number;
}

export interface VoterRef {
    ID: string;
    PersonID: string;
}

export interface PartitionedNonVoters {
    /** Non-voters linked to an MJ: Users account -> routed through NotificationEngine. */
    InternalVoters: Array<{ Voter: VoterRef; UserID: string }>;
    /** Non-voters without an MJ: Users account -> stay on CommunicationEngine email delivery. */
    ExternalVoters: VoterRef[];
}

interface PersonContact {
    ID: string;
    Email: string | null;
    DisplayName: string;
}

function escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Roll entries with no poll-book row. Pure. */
export function SelectNonVoters(roll: readonly VoterRef[], votedVoterIDs: ReadonlySet<string>): VoterRef[] {
    return roll.filter((v) => !votedVoterIDs.has(v.ID.toLowerCase()));
}

/** Splits non-voters into internal MJ voters (linked UserID) and external non-MJ voters. Pure. */
export function PartitionNonVotersByAccount(
    nonVoters: readonly VoterRef[],
    userIdByPersonId: ReadonlyMap<string, string>
): PartitionedNonVoters {
    const internal: Array<{ Voter: VoterRef; UserID: string }> = [];
    const external: VoterRef[] = [];
    for (const voter of nonVoters) {
        const userId = userIdByPersonId.get(voter.PersonID.toLowerCase());
        if (userId) {
            internal.push({ Voter: voter, UserID: userId });
        } else {
            external.push(voter);
        }
    }
    return { InternalVoters: internal, ExternalVoters: external };
}

export function BuildReminderText(electionName: string, closesAt: Date | null, ballotUrl: string | undefined): { Subject: string; Text: string; Html: string } {
    const closing = closesAt ? ` Voting closes ${closesAt.toUTCString()}.` : '';
    const link = ballotUrl ? ` Cast your ballot here: ${ballotUrl}` : '';
    const text = `You have not yet voted in "${electionName}".${closing} Please use the personal voting link you were emailed.${link}`;
    const html = `<p>You have not yet voted in <strong>${escapeHtml(electionName)}</strong>.${escapeHtml(closing)} Please use the personal voting link you were emailed.${
        ballotUrl ? ` <a href="${escapeHtml(ballotUrl)}">Open the ballot page</a>.` : ''
    }</p>`;
    return { Subject: `Reminder: vote in ${electionName}`, Text: text, Html: html };
}

export class ReminderEngine extends BaseSingleton<ReminderEngine> {
    protected constructor() {
        super();
    }

    public static get Instance(): ReminderEngine {
        return super.getInstance<ReminderEngine>();
    }

    public async SendReminders(electionID: string, ctx: VotingContext, options: ReminderOptions = {}): Promise<EngineResult<ReminderValue>> {
        const election = await LoadElectionEntity(electionID, ctx);
        if (!election) return Fail('ElectionNotFound', 'The election was not found.');
        if (election.Status !== 'Open') return Fail('NotOpen', 'Reminders are sent only while voting is open.');

        const rv = RunViewOf(ctx);
        const [roll, voted] = await rv.RunViews(
            [
                { EntityName: VOTERS_ENTITY, ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)} AND Status = 'Eligible'`, Fields: ['ID', 'PersonID'], ResultType: 'simple' },
                { EntityName: PARTICIPATIONS_ENTITY, ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)}`, Fields: ['EligibleVoterID'], ResultType: 'simple' },
            ],
            ctx.ContextUser
        );
        if (!roll.Success || !voted.Success) return Fail('LoadFailed', 'The poll book could not be read.');
        const rollRows = roll.Results as VoterRef[];
        const votedRows = voted.Results as Array<{ EligibleVoterID: string }>;
        const nonVoters = SelectNonVoters(rollRows, new Set(votedRows.map((v) => v.EligibleVoterID.toLowerCase())));

        const providerName = options.ProviderName ?? process.env.VOTING_EMAIL_PROVIDER;
        const from = options.From ?? process.env.VOTING_EMAIL_FROM;

        if (nonVoters.length === 0) {
            await ElectionAudit.Record(ctx, election.ID, 'RemindersSent', { Sent: 0, Skipped: 0, InAppSent: 0, ExternalEmailSent: 0 });
            return Ok({ Sent: 0, Skipped: 0, InAppSent: 0, ExternalEmailSent: 0 });
        }

        let userIdByPersonId = new Map<string, string>();
        try {
            userIdByPersonId = await VotingNotificationService.Instance.ResolveUserIDsForPeopleBatched(
                nonVoters.map((v) => v.PersonID),
                ctx
            );
        } catch (e) {
            LogError(`ReminderEngine: user resolution failed (${e instanceof Error ? e.name : 'unknown'}); falling back to external email delivery.`);
            userIdByPersonId = new Map<string, string>();
        }
        const { InternalVoters, ExternalVoters } = PartitionNonVotersByAccount(nonVoters, userIdByPersonId);

        if (ExternalVoters.length > 0 && InternalVoters.length === 0 && (!providerName || !from)) {
            return Fail('NoMailProvider', 'No email provider or sender is configured for reminders.');
        }

        let inAppSent = 0;
        let externalEmailSent = 0;
        let skipped = 0;
        const emailTargets: VoterRef[] = [...ExternalVoters];

        // 1. Internal MJ voters -> Unified Inbox via NotificationEngine (no duplicate CommunicationEngine mail).
        //    If NotificationEngine fails for a recipient (e.g., pre-Edge-10 host or unsynced notification type),
        //    fall back to CommunicationEngine when a mail provider is configured so reminders are never silently lost.
        if (InternalVoters.length > 0) {
            const notifResult = await VotingNotificationService.Instance.SendBallotOpenOrReminderToUsers(
                election,
                InternalVoters.map((v) => v.UserID),
                ctx,
                {
                    isReminder: true,
                    ballotUrl: options.BallotUrl,
                    notifiedVoters: InternalVoters.map((v) => ({ EligibleVoterID: v.Voter.ID, UserID: v.UserID })),
                }
            );
            inAppSent = notifResult.Sent;
            if (notifResult.FailedUserIDs.length > 0 && providerName && from) {
                const failedSet = new Set(notifResult.FailedUserIDs.map((id) => id.toLowerCase()));
                const failedInternal = InternalVoters.filter((v) => failedSet.has(v.UserID.toLowerCase())).map((v) => v.Voter);
                emailTargets.push(...failedInternal);
                skipped += Math.max(0, notifResult.Skipped - failedInternal.length);
            } else {
                skipped += notifResult.Skipped;
            }
        }

        // 2. External non-MJ voters (plus any failed internal fallbacks) -> CommunicationEngine email delivery.
        if (emailTargets.length > 0) {
            if (!providerName || !from) {
                skipped += emailTargets.length;
            } else {
                const contacts = await this.loadContacts(emailTargets.map((v) => v.PersonID), ctx);
                const content = BuildReminderText(election.Name, election.ClosesAt ? new Date(election.ClosesAt) : null, options.BallotUrl);
                const comms = CommunicationEngine.Instance;
                await comms.Config(false, ctx.ContextUser, ctx.Provider);
                for (const voter of emailTargets) {
                    const contact = contacts.get(voter.PersonID.toLowerCase());
                    if (!contact?.Email) {
                        skipped++;
                        continue;
                    }
                    try {
                        const message = new Message();
                        message.From = from;
                        message.To = contact.Email;
                        message.Subject = content.Subject;
                        message.Body = content.Text;
                        message.HTMLBody = content.Html;
                        const result = await comms.SendSingleMessage(providerName, options.ProviderMessageType ?? 'Email', message);
                        if (result.Success) externalEmailSent++;
                        else skipped++;
                    } catch {
                        skipped++;
                    }
                }
            }
        }

        const sent = inAppSent + externalEmailSent;
        await ElectionAudit.Record(ctx, election.ID, 'RemindersSent', {
            Sent: sent,
            Skipped: skipped,
            InAppSent: inAppSent,
            ExternalEmailSent: externalEmailSent,
        });
        return Ok({ Sent: sent, Skipped: skipped, InAppSent: inAppSent, ExternalEmailSent: externalEmailSent });
    }

    private async loadContacts(personIDs: string[], ctx: VotingContext): Promise<Map<string, PersonContact>> {
        const map = new Map<string, PersonContact>();
        if (personIDs.length === 0) return map;
        const rv = RunViewOf(ctx);
        const batches: Array<{ EntityName: string; ExtraFilter: string; Fields: string[]; ResultType: 'simple' }> = [];
        for (let i = 0; i < personIDs.length; i += BATCH) {
            const ids = personIDs.slice(i, i + BATCH).map(SqlLiteral).join(',');
            batches.push({
                EntityName: PEOPLE_ENTITY,
                ExtraFilter: `ID IN (${ids})`,
                Fields: ['ID', 'Email', 'DisplayName'],
                ResultType: 'simple',
            });
        }
        const results = await rv.RunViews(batches, ctx.ContextUser);
        for (const res of results) {
            if (res.Success) {
                for (const p of res.Results as PersonContact[]) {
                    map.set(p.ID.toLowerCase(), p);
                }
            }
        }
        return map;
    }
}
