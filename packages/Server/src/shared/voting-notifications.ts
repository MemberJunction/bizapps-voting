/**
 * Unified Inbox notification service for BizApps Voting (Wave 4B / Edge 10).
 *
 * All in-app / multi-channel notification creation routes strictly through
 * `NotificationEngine.Instance.SendNotification` (never direct entity creation against
 * `MJ: User Notifications`). `ActionCompletedAt` completion stamps open rows via
 * `RunView` (`ResultType: 'entity_object'`) + `row.Set('ActionCompletedAt', now)` + `row.Save()`.
 *
 * SECURITY & BALLOT ANONYMITY INVARIANTS:
 * 1. Zero ballot-box linkage: This module never queries, links, stores, or references ballot-box
 *    or credential tables (`Cast Ballots`, `Ballot Selections`, `Ballot Attributions`,
 *    `Contest Running Tallies`, `Voter Credentials`).
 * 2. Poll-book-only completion: `Voting: Ballot Open / Reminder` notifications auto-complete
 *    (`ActionCompletedAt`) ONLY when a `Participation` row is recorded, scoped strictly to
 *    `(UserID, ElectionID as ResourceRecordID, NotificationTypeID)`.
 * 3. Race reconciliation: After batch dispatch of `Voting: Ballot Open / Reminder` (open or
 *    reminder), the service re-reads `Participations` for the notified voter IDs and stamps
 *    `ActionCompletedAt` for any voter who cast while dispatch was in flight.
 * 4. Zero secret/token leakage: `resourceConfiguration` carries public election metadata ONLY —
 *    never voter credentials, magic-link URL fragments/tokens, ballot IDs, receipt codes, Shamir
 *    shares, or vote choices. `SanitizePublicBallotUrl` uses a strict query-param allowlist and
 *    always strips URL fragments.
 * 5. Internal vs. external voter split: Only voters with a linked `MJ: Users` account (resolved via
 *    Common's `ResolveUserIDsForPeople`) receive Unified Inbox notifications; external non-MJ voters
 *    remain exclusively on `CommunicationEngine` magic-link delivery.
 */

import { type BaseEntity, LogError } from '@memberjunction/core';
import { BaseSingleton, IsValidUUID } from '@memberjunction/global';
import { NotificationEngine, type SendNotificationParams } from '@memberjunction/notifications';
import { UserCache } from '@memberjunction/generic-database-provider';
import { ResolveUserIDForPerson, ResolveUserIDsForPeople } from '@mj-biz-apps/common-entities';
import { SystemContext } from './system-user.js';
import { type VotingContext, RunViewOf } from './types.js';
import { SqlLiteral } from './voter-identity.js';

/** Stable MJ Application ID for BizApps Voting (`metadata/applications/.bizapps-voting-application.json`). */
export const VOTING_APPLICATION_ID = 'FACF0063-4D99-45D4-94F3-0C3CA7A04374';

/** Entity name used for `ResourceRecordID` / `resourceEntityName` on election notifications. */
export const VOTING_ELECTION_ENTITY_NAME = 'MJ_BizApps_Voting: Elections';

/** Stable Role IDs from `metadata/roles/.roles.json`. */
const VOTING_ADMINISTRATOR_ROLE_ID = 'EDA2BC1F-52A2-4E26-AC66-359759CF3F6E';
const ELECTION_INSPECTOR_ROLE_ID = 'F64DACF3-0A57-4B79-83D4-FBB9DCF9C7D4';

const ELIGIBLE_VOTERS_ENTITY = 'MJ_BizApps_Voting: Eligible Voters';
const PARTICIPATIONS_ENTITY = 'MJ_BizApps_Voting: Participations';
const USER_ROLES_ENTITY = 'MJ: User Roles';
const USERS_ENTITY = 'MJ: Users';
const USER_NOTIFICATIONS_ENTITY = 'MJ: User Notifications';

const PEOPLE_RESOLVE_BATCH = 100;
const IN_BATCH = 200;
const RESOLVE_CONCURRENCY = 4;
const DISPATCH_CONCURRENCY = 10;

/** 24-hour window before election close that escalates ballot reminder priority to `High`. */
export const HIGH_PRIORITY_CLOSE_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Exact `MJ: User Notification Types` metadata records shipped by `bizapps-voting`. */
export const VOTING_NOTIFICATION_TYPES = Object.freeze({
    BALLOT_OPEN_REMINDER: Object.freeze({
        ID: '6E7AE72F-C519-4F2E-BB67-A1C37C345E3B',
        Name: 'Voting: Ballot Open / Reminder',
    }),
    TRUSTEE_CERTIFICATION_ACTION: Object.freeze({
        ID: '6B31693F-4D31-40EA-A6BF-6F30D9070BA0',
        Name: 'Voting: Trustee / Certification Action Needed',
    }),
    ELECTION_RESULTS_CERTIFIED: Object.freeze({
        ID: 'E970A26E-77EC-40DC-A03B-57E1A4FBACEF',
        Name: 'Voting: Election Results Certified',
    }),
});

export type VotingNotificationPriority = 'Low' | 'Normal' | 'High';

export type TrusteeOrCertificationActionKind = 'KeyCommitment' | 'KeyShare' | 'CertificationSignature';

/**
 * Edge-10-compatible extension of `SendNotificationParams`.
 * Compiles cleanly against `@memberjunction/notifications@6.3.0-edge.4..8` and passes Edge 10
 * Unified Inbox properties natively at runtime.
 */
export interface VotingSendNotificationParams extends SendNotificationParams {
    priority?: VotingNotificationPriority;
    needsAction?: boolean;
    resourceEntityName?: string;
    sourceApplicationId?: string;
}

/** Election metadata subset needed to construct safe notifications (no ballot/voter secrets). */
export interface ElectionNotificationSummary {
    ID: string;
    Name: string;
    ClosesAt?: Date | string | null;
    ResultsTiming?: string | null;
    ResultsAudience?: string | null;
    ResultsMinCast?: number | null;
}

export interface NotificationDispatchSummary {
    Sent: number;
    Skipped: number;
    /** User IDs whose `NotificationEngine.SendNotification` failed (eligible for fallback where applicable). */
    FailedUserIDs: string[];
}

export interface ActionCompletionSummary {
    Stamped: number;
    Skipped: number;
}

/** Strict allowlist of non-sensitive public query parameters permitted on `ballotUrl`. */
const PUBLIC_BALLOT_QUERY_ALLOWLIST: ReadonlySet<string> = new Set(['lang', 'locale', 'theme']);

/** Strict fail-closed allowlists for voter-visible certified results. */
const VOTER_VISIBLE_RESULTS_TIMINGS: ReadonlySet<string> = new Set(['AfterClose', 'AfterVoting', 'Live']);
const VOTER_VISIBLE_RESULTS_AUDIENCES: ReadonlySet<string> = new Set(['Voters', 'Eligible', 'HostMembers', 'Public']);

/**
 * Returns `true` when `closesAt` is in the future and within 24 hours of `now`.
 * Used to escalate `Voting: Ballot Open / Reminder` from `Normal` to `High` priority.
 */
export function IsWithin24HoursOfClose(closesAt: Date | string | null | undefined, now: Date = new Date()): boolean {
    if (!closesAt) return false;
    const closeDate = closesAt instanceof Date ? closesAt : new Date(closesAt);
    if (Number.isNaN(closeDate.getTime())) return false;
    const remainingMs = closeDate.getTime() - now.getTime();
    return remainingMs > 0 && remainingMs <= HIGH_PRIORITY_CLOSE_WINDOW_MS;
}

/** Priority for `Voting: Ballot Open / Reminder`: `High` within 24 hours of close, else `Normal`. */
export function BallotReminderPriority(closesAt: Date | string | null | undefined, now: Date = new Date()): VotingNotificationPriority {
    return IsWithin24HoursOfClose(closesAt, now) ? 'High' : 'Normal';
}

/**
 * Allowlist-only URL sanitizer for public ballot links stored in notification `resourceConfiguration`.
 * Always strips `#fragment` (where magic-link tokens live), strips every query parameter not in
 * `PUBLIC_BALLOT_QUERY_ALLOWLIST` (`lang`, `locale`, `theme`), and rejects non-HTTP(S) schemes.
 */
export function SanitizePublicBallotUrl(url: string | null | undefined): string | null {
    const trimmed = url?.trim();
    if (!trimmed) return null;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return null;
        }
        parsed.hash = '';
        parsed.username = '';
        parsed.password = '';
        for (const key of Array.from(parsed.searchParams.keys())) {
            if (!PUBLIC_BALLOT_QUERY_ALLOWLIST.has(key.toLowerCase())) {
                parsed.searchParams.delete(key);
            }
        }
        return parsed.toString();
    } catch {
        if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
            return null;
        }
        try {
            const parsed = new URL(trimmed, 'https://ballot.invalid');
            parsed.hash = '';
            for (const key of Array.from(parsed.searchParams.keys())) {
                if (!PUBLIC_BALLOT_QUERY_ALLOWLIST.has(key.toLowerCase())) {
                    parsed.searchParams.delete(key);
                }
            }
            return `${parsed.pathname}${parsed.search}`;
        } catch {
            return null;
        }
    }
}

/** Deduplicates recipient user IDs case-insensitively and removes blanks and an optional excluded ID (e.g. system user). */
export function DedupeRecipientUserIDs(userIDs: readonly (string | null | undefined)[], excludeUserID?: string | null): string[] {
    const excluded = excludeUserID?.trim().toLowerCase() ?? null;
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of userIDs) {
        const trimmed = raw?.trim();
        if (!trimmed) continue;
        const lower = trimmed.toLowerCase();
        if (excluded && lower === excluded) continue;
        if (seen.has(lower)) continue;
        seen.add(lower);
        out.push(trimmed);
    }
    return out;
}

/**
 * Whether participating voters (in addition to election administrators/inspectors) should receive
 * `Voting: Election Results Certified`. Fails closed against strict allowlists of voter-visible
 * `ResultsTiming` and `ResultsAudience` values, and enforces `ResultsMinCast`.
 */
export function ShouldNotifyVotersOfCertifiedResults(election: ElectionNotificationSummary, participationCount: number): boolean {
    if (!election.ResultsTiming || !VOTER_VISIBLE_RESULTS_TIMINGS.has(election.ResultsTiming)) return false;
    if (!election.ResultsAudience || !VOTER_VISIBLE_RESULTS_AUDIENCES.has(election.ResultsAudience)) return false;
    const minCast = typeof election.ResultsMinCast === 'number' ? election.ResultsMinCast : 0;
    if (minCast > 0 && participationCount < minCast) return false;
    return true;
}

function toIsoOrNull(value: Date | string | null | undefined): string | null {
    if (!value) return null;
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function formatClosePhrase(closesAt: Date | string | null | undefined): string {
    if (!closesAt) return '';
    const d = closesAt instanceof Date ? closesAt : new Date(closesAt);
    if (Number.isNaN(d.getTime())) return '';
    return ` Voting closes ${d.toUTCString()}.`;
}

/** Builds a clean, election-metadata-only payload for `Voting: Ballot Open / Reminder`. */
export function BuildBallotNotificationPayload(
    election: ElectionNotificationSummary,
    options: { isReminder?: boolean; ballotUrl?: string; now?: Date } = {}
): Omit<VotingSendNotificationParams, 'userId'> {
    const isReminder = Boolean(options.isReminder);
    const priority = BallotReminderPriority(election.ClosesAt, options.now);
    const closing = formatClosePhrase(election.ClosesAt);
    const safeUrl = SanitizePublicBallotUrl(options.ballotUrl);
    const title = isReminder
        ? priority === 'High'
            ? `Final reminder: vote in ${election.Name}`
            : `Reminder: vote in ${election.Name}`
        : `Ballot open: ${election.Name}`;
    const message = isReminder
        ? `You have not yet voted in "${election.Name}".${closing} Open My Ballot to cast your vote.`
        : `Voting is now open for "${election.Name}".${closing} Open My Ballot to cast your vote.`;

    return {
        typeNameOrId: VOTING_NOTIFICATION_TYPES.BALLOT_OPEN_REMINDER.Name,
        title,
        message,
        priority,
        needsAction: true,
        resourceEntityName: VOTING_ELECTION_ENTITY_NAME,
        resourceRecordId: election.ID,
        sourceApplicationId: VOTING_APPLICATION_ID,
        resourceConfiguration: {
            type: 'VotingBallot',
            electionId: election.ID,
            electionName: election.Name,
            closesAt: toIsoOrNull(election.ClosesAt),
            ballotUrl: safeUrl,
            isReminder,
        },
        templateData: {
            electionId: election.ID,
            electionName: election.Name,
            closesAt: toIsoOrNull(election.ClosesAt),
            ballotUrl: safeUrl,
            isReminder,
        },
    };
}

/** Builds a clean payload for `Voting: Trustee / Certification Action Needed` (zero key/share secrets). */
export function BuildTrusteeOrCertificationNotificationPayload(
    election: ElectionNotificationSummary,
    actionKind: TrusteeOrCertificationActionKind,
    details: { threshold?: number; trusteeCount?: number; resubmission?: boolean } = {}
): Omit<VotingSendNotificationParams, 'userId'> {
    let title: string;
    let message: string;
    if (actionKind === 'KeyCommitment') {
        const quorumText = details.threshold && details.trusteeCount ? ` (${details.threshold}-of-${details.trusteeCount} threshold)` : '';
        title = `Trustee key custody assigned: ${election.Name}`;
        message = `You have been assigned as a High-Assurance trustee for "${election.Name}"${quorumText}. Safeguard your key share until voting closes.`;
    } else if (actionKind === 'KeyShare') {
        const thresholdText = details.threshold ? ` (${details.threshold} shares required)` : '';
        title = details.resubmission
            ? `Action needed: resubmit trustee share for ${election.Name}`
            : `Action needed: submit trustee decryption share for ${election.Name}`;
        message = details.resubmission
            ? `Submitted key shares for "${election.Name}" did not reconstruct the election key and were discarded. Please resubmit your verified trustee share${thresholdText}.`
            : `Voting has closed for "${election.Name}". Submit your trustee decryption share${thresholdText} so the tally can proceed.`;
    } else {
        title = `Certification signature needed: ${election.Name}`;
        message = `Tally is complete for "${election.Name}". Review the final tally and sign the election certification.`;
    }

    return {
        typeNameOrId: VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.Name,
        title,
        message,
        priority: 'High',
        needsAction: true,
        resourceEntityName: VOTING_ELECTION_ENTITY_NAME,
        resourceRecordId: election.ID,
        sourceApplicationId: VOTING_APPLICATION_ID,
        resourceConfiguration: {
            type: 'VotingTrusteeOrCertificationAction',
            electionId: election.ID,
            electionName: election.Name,
            actionKind,
            threshold: details.threshold ?? null,
        },
        templateData: {
            electionId: election.ID,
            electionName: election.Name,
            actionKind,
            threshold: details.threshold ?? null,
        },
    };
}

/** Builds a clean payload for `Voting: Election Results Certified`. */
export function BuildResultsCertifiedNotificationPayload(
    election: ElectionNotificationSummary,
    certificationID: string | null,
    certifiedAt: Date | null
): Omit<VotingSendNotificationParams, 'userId'> {
    const certifiedIso = toIsoOrNull(certifiedAt);
    return {
        typeNameOrId: VOTING_NOTIFICATION_TYPES.ELECTION_RESULTS_CERTIFIED.Name,
        title: `Election results certified: ${election.Name}`,
        message: `Official results for "${election.Name}" have been certified and published.`,
        priority: 'Normal',
        needsAction: false,
        resourceEntityName: VOTING_ELECTION_ENTITY_NAME,
        resourceRecordId: election.ID,
        sourceApplicationId: VOTING_APPLICATION_ID,
        resourceConfiguration: {
            type: 'VotingElectionResults',
            electionId: election.ID,
            electionName: election.Name,
            certificationId: certificationID,
            certifiedAt: certifiedIso,
        },
        templateData: {
            electionId: election.ID,
            electionName: election.Name,
            certificationId: certificationID,
            certifiedAt: certifiedIso,
        },
    };
}

function safeSystemContext(ctx: VotingContext): VotingContext {
    try {
        return SystemContext(ctx);
    } catch {
        return ctx;
    }
}

function getSystemUserIDOrNull(): string | null {
    try {
        return UserCache.Instance.GetSystemUser()?.ID ?? null;
    } catch {
        return null;
    }
}

function chunk<T>(items: readonly T[], size: number): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
        out.push(items.slice(i, i + size));
    }
    return out;
}

/** Runs async work across `items` with bounded concurrency (avoids both sequential waterfalls and unbounded spikes). */
async function runWithConcurrency<T>(items: readonly T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
    if (items.length === 0) return;
    const width = Math.max(1, Math.min(limit, items.length));
    let cursor = 0;
    const runners = Array.from({ length: width }, async () => {
        while (cursor < items.length) {
            const next = cursor++;
            await worker(items[next]);
        }
    });
    await Promise.all(runners);
}

export class VotingNotificationService extends BaseSingleton<VotingNotificationService> {
    protected constructor() {
        super();
    }

    public static get Instance(): VotingNotificationService {
        return super.getInstance<VotingNotificationService>();
    }

    /**
     * Resolves `MJ_BizApps_Common: People` IDs to linked `MJ: Users` IDs in bounded concurrent batches,
     * honoring both modern `User.LinkedEntityID`/`LinkedEntityRecordID` (including People IS-A subtypes)
     * and deprecated `People.LinkedUserID`.
     */
    public async ResolveUserIDsForPeopleBatched(personIDs: readonly string[], ctx: VotingContext): Promise<Map<string, string>> {
        const result = new Map<string, string>();
        const unique = [...new Set(personIDs.filter((id) => IsValidUUID(id)).map((id) => id.toLowerCase()))];
        if (unique.length === 0) return result;

        const sys = safeSystemContext(ctx);
        const groups = chunk(unique, PEOPLE_RESOLVE_BATCH);
        await runWithConcurrency(groups, RESOLVE_CONCURRENCY, async (group) => {
            try {
                const resolved = await ResolveUserIDsForPeople(group, sys.Provider, sys.ContextUser);
                for (const [personID, userID] of resolved) {
                    result.set(personID.toLowerCase(), userID);
                }
            } catch (e) {
                LogError(`VotingNotificationService.ResolveUserIDsForPeopleBatched chunk failed (${e instanceof Error ? e.name : 'unknown'}).`);
            }
        });
        return result;
    }

    /**
     * Sends `Voting: Ballot Open / Reminder` via `NotificationEngine` to the given internal MJ user IDs.
     * When `notifiedVoters` is supplied, reconciles post-dispatch against `Participations` so any voter who
     * cast while dispatch was in flight immediately gets their newly created notification stamped complete.
     */
    public async SendBallotOpenOrReminderToUsers(
        election: ElectionNotificationSummary,
        userIDs: readonly string[],
        ctx: VotingContext,
        options: {
            isReminder?: boolean;
            ballotUrl?: string;
            now?: Date;
            notifiedVoters?: ReadonlyArray<{ EligibleVoterID: string; UserID: string }>;
        } = {}
    ): Promise<NotificationDispatchSummary> {
        const recipients = DedupeRecipientUserIDs(userIDs, getSystemUserIDOrNull());
        if (recipients.length === 0) return { Sent: 0, Skipped: 0, FailedUserIDs: [] };

        const payload = BuildBallotNotificationPayload(election, options);
        const dispatch = await this.dispatchToUsers(recipients, payload, ctx);

        if (dispatch.Sent > 0 && options.notifiedVoters && options.notifiedVoters.length > 0) {
            await this.reconcileInFlightParticipations(election.ID, options.notifiedVoters, dispatch.FailedUserIDs, ctx);
        }
        return dispatch;
    }

    /**
     * Called after an election transitions to `Open`: notifies all eligible internal MJ voters who have not yet
     * participated via `NotificationEngine` (`Voting: Ballot Open / Reminder`), then reconciles any voters who
     * cast during dispatch. External non-MJ voters are untouched.
     */
    public async NotifyElectionOpened(election: ElectionNotificationSummary, ctx: VotingContext): Promise<NotificationDispatchSummary> {
        try {
            const sys = safeSystemContext(ctx);
            const rv = RunViewOf(sys);
            const [rollRes, partRes] = await rv.RunViews(
                [
                    {
                        EntityName: ELIGIBLE_VOTERS_ENTITY,
                        ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)} AND Status = 'Eligible'`,
                        Fields: ['ID', 'PersonID'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: PARTICIPATIONS_ENTITY,
                        ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)}`,
                        Fields: ['EligibleVoterID'],
                        ResultType: 'simple',
                    },
                ],
                sys.ContextUser
            );
            if (!rollRes?.Success || !partRes?.Success) {
                return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
            }
            const votedSet = new Set(
                (partRes.Results as Array<{ EligibleVoterID: string }>).map((p) => p.EligibleVoterID.toLowerCase())
            );
            const nonVoters = (rollRes.Results as Array<{ ID: string; PersonID: string }>).filter(
                (v) => !votedSet.has(v.ID.toLowerCase())
            );
            if (nonVoters.length === 0) {
                return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
            }
            const userIdMap = await this.ResolveUserIDsForPeopleBatched(
                nonVoters.map((v) => v.PersonID),
                sys
            );
            const notifiedVoters: Array<{ EligibleVoterID: string; UserID: string }> = [];
            for (const v of nonVoters) {
                const userId = userIdMap.get(v.PersonID.toLowerCase());
                if (userId) notifiedVoters.push({ EligibleVoterID: v.ID, UserID: userId });
            }
            return await this.SendBallotOpenOrReminderToUsers(
                election,
                notifiedVoters.map((v) => v.UserID),
                sys,
                { isReminder: false, notifiedVoters }
            );
        } catch (e) {
            LogError(`VotingNotificationService.NotifyElectionOpened failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
        }
    }

    /**
     * BALLOT ANONYMITY INVARIANT:
     * Auto-stamps `ActionCompletedAt` on the voter's `Voting: Ballot Open / Reminder` notification(s)
     * strictly when a `Participation` row is recorded — scoped ONLY to `(UserID, ElectionID as ResourceRecordID)`.
     *
     * Accepts ONLY `electionID` and `personID` (poll-book identity); never receives, reads, links, or
     * references ballot-box records, receipt codes, ciphertext, or vote choices.
     */
    public async CompleteBallotNotificationOnParticipation(
        electionID: string,
        personID: string,
        ctx: VotingContext
    ): Promise<ActionCompletionSummary> {
        try {
            const sys = safeSystemContext(ctx);
            const userID = IsValidUUID(personID)
                ? await ResolveUserIDForPerson(personID, sys.Provider, sys.ContextUser)
                : null;
            if (!userID) {
                // External non-MJ voter: no in-app notification exists.
                return { Stamped: 0, Skipped: 0 };
            }
            return await this.StampNotificationsActionCompleted(
                {
                    ElectionID: electionID,
                    NotificationTypeID: VOTING_NOTIFICATION_TYPES.BALLOT_OPEN_REMINDER.ID,
                    UserID: userID,
                },
                sys
            );
        } catch (e) {
            LogError(`VotingNotificationService.CompleteBallotNotificationOnParticipation failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Stamped: 0, Skipped: 0 };
        }
    }

    /** Notifies assigned High-Assurance trustees via `NotificationEngine` (`Voting: Trustee / Certification Action Needed`). */
    public async NotifyTrusteesActionNeeded(
        election: ElectionNotificationSummary,
        trusteePersonIDs: readonly string[],
        actionKind: 'KeyCommitment' | 'KeyShare',
        ctx: VotingContext,
        details: { threshold?: number; trusteeCount?: number; resubmission?: boolean } = {}
    ): Promise<NotificationDispatchSummary> {
        try {
            if (trusteePersonIDs.length === 0) return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
            const sys = safeSystemContext(ctx);
            const userIdMap = await this.ResolveUserIDsForPeopleBatched(trusteePersonIDs, sys);
            const recipients = DedupeRecipientUserIDs(Array.from(userIdMap.values()), getSystemUserIDOrNull());
            if (recipients.length === 0) return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
            const payload = BuildTrusteeOrCertificationNotificationPayload(election, actionKind, details);
            return await this.dispatchToUsers(recipients, payload, sys);
        } catch (e) {
            LogError(`VotingNotificationService.NotifyTrusteesActionNeeded failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
        }
    }

    /**
     * Stamps `ActionCompletedAt` when a trustee submits a valid key share.
     * When `keyReady` is true (threshold reached), resolves all remaining open trustee action items
     * for this election since no additional shares are required.
     */
    public async CompleteTrusteeActionNotification(
        electionID: string,
        trustee: { UserID?: string | null; PersonID?: string | null },
        ctx: VotingContext,
        keyReady: boolean
    ): Promise<ActionCompletionSummary> {
        try {
            const sys = safeSystemContext(ctx);
            if (keyReady) {
                return await this.StampNotificationsActionCompleted(
                    {
                        ElectionID: electionID,
                        NotificationTypeID: VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.ID,
                    },
                    sys
                );
            }
            const userID = await this.resolveHumanActorUserID(trustee, sys);
            if (!userID) return { Stamped: 0, Skipped: 0 };
            return await this.StampNotificationsActionCompleted(
                {
                    ElectionID: electionID,
                    NotificationTypeID: VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.ID,
                    UserID: userID,
                },
                sys
            );
        } catch (e) {
            LogError(`VotingNotificationService.CompleteTrusteeActionNotification failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Stamped: 0, Skipped: 0 };
        }
    }

    /** Notifies active `Election Inspector` and `Voting Administrator` role members that certification signature is needed. */
    public async NotifyCertifiersActionNeeded(election: ElectionNotificationSummary, ctx: VotingContext): Promise<NotificationDispatchSummary> {
        try {
            const sys = safeSystemContext(ctx);
            const roleUsers = await this.loadActiveUserIDsByRoleIDs([ELECTION_INSPECTOR_ROLE_ID, VOTING_ADMINISTRATOR_ROLE_ID], sys);
            const recipients = DedupeRecipientUserIDs(roleUsers, getSystemUserIDOrNull());
            if (recipients.length === 0) return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
            const payload = BuildTrusteeOrCertificationNotificationPayload(election, 'CertificationSignature');
            return await this.dispatchToUsers(recipients, payload, sys);
        } catch (e) {
            LogError(`VotingNotificationService.NotifyCertifiersActionNeeded failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
        }
    }

    /**
     * Stamps `ActionCompletedAt` when a certifier signs an election certification.
     * On final certification (`fullyCertified === true`), stamps all open certification action items for
     * the election; on partial multi-certifier sign-off, stamps only the signing user's action items.
     */
    public async CompleteCertificationActionNotification(
        electionID: string,
        signer: { UserID?: string | null; PersonID?: string | null } | string | null | undefined,
        ctx: VotingContext,
        fullyCertified: boolean
    ): Promise<ActionCompletionSummary> {
        try {
            const sys = safeSystemContext(ctx);
            if (fullyCertified) {
                return await this.StampNotificationsActionCompleted(
                    {
                        ElectionID: electionID,
                        NotificationTypeID: VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.ID,
                    },
                    sys
                );
            }
            const ref = typeof signer === 'string' ? { UserID: signer } : (signer ?? {});
            const userID = await this.resolveHumanActorUserID(ref, sys);
            if (!userID) return { Stamped: 0, Skipped: 0 };
            return await this.StampNotificationsActionCompleted(
                {
                    ElectionID: electionID,
                    NotificationTypeID: VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.ID,
                    UserID: userID,
                },
                sys
            );
        } catch (e) {
            LogError(`VotingNotificationService.CompleteCertificationActionNotification failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Stamped: 0, Skipped: 0 };
        }
    }

    /**
     * Notifies active election administrators/inspectors and (when election audience/timing policy permits)
     * participating MJ voters via `NotificationEngine` (`Voting: Election Results Certified`).
     * Reads `Participations` + `Eligible Voters` only — never reads ballot-box or attribution tables.
     */
    public async NotifyElectionResultsCertified(
        election: ElectionNotificationSummary,
        certificationID: string | null,
        certifiedAt: Date | null,
        ctx: VotingContext
    ): Promise<NotificationDispatchSummary> {
        try {
            const sys = safeSystemContext(ctx);
            const rv = RunViewOf(sys);
            const roleIDs = [VOTING_ADMINISTRATOR_ROLE_ID, ELECTION_INSPECTOR_ROLE_ID];
            const [rolesRes, partRes] = await rv.RunViews(
                [
                    {
                        EntityName: USER_ROLES_ENTITY,
                        ExtraFilter: `RoleID IN (${roleIDs.map(SqlLiteral).join(', ')})`,
                        Fields: ['UserID'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: PARTICIPATIONS_ENTITY,
                        ExtraFilter: `ElectionID = ${SqlLiteral(election.ID)}`,
                        Fields: ['EligibleVoterID'],
                        ResultType: 'simple',
                    },
                ],
                sys.ContextUser
            );

            const rawAdminUserIDs = rolesRes?.Success
                ? ((rolesRes.Results ?? []) as Array<{ UserID: string }>).map((r) => r.UserID).filter((id): id is string => !!id)
                : [];
            const activeAdminUserIDs = await this.filterActiveUserIDs(rawAdminUserIDs, sys);
            const participatingVoterIDs = partRes?.Success
                ? [...new Set(((partRes.Results ?? []) as Array<{ EligibleVoterID: string }>).map((p) => p.EligibleVoterID))]
                : [];

            const recipientUserIDs: string[] = [...activeAdminUserIDs];
            if (ShouldNotifyVotersOfCertifiedResults(election, participatingVoterIDs.length) && participatingVoterIDs.length > 0) {
                const participatingPersonIDs = await this.loadPersonIDsForEligibleVoters(election.ID, participatingVoterIDs, sys);
                if (participatingPersonIDs.length > 0) {
                    const voterUserMap = await this.ResolveUserIDsForPeopleBatched(participatingPersonIDs, sys);
                    recipientUserIDs.push(...voterUserMap.values());
                }
            }

            const recipients = DedupeRecipientUserIDs(recipientUserIDs, getSystemUserIDOrNull());
            if (recipients.length === 0) return { Sent: 0, Skipped: 0, FailedUserIDs: [] };

            const payload = BuildResultsCertifiedNotificationPayload(election, certificationID, certifiedAt);
            return await this.dispatchToUsers(recipients, payload, sys);
        } catch (e) {
            LogError(`VotingNotificationService.NotifyElectionResultsCertified failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0, FailedUserIDs: [] };
        }
    }

    /**
     * Auto-completion sync (`ActionCompletedAt`): queries open `MJ: User Notifications` via `RunView`
     * (`ResultType: 'entity_object'`, sargable `ResourceRecordID = ...` predicate) and stamps
     * `row.Set('ActionCompletedAt', now)` + `row.Save()`.
     *
     * Never constructs or inserts `MJ: User Notifications` entity records directly.
     * Fails gracefully (logs error, never breaks the primary domain transaction or pre-Edge-10 schemas).
     */
    public async StampNotificationsActionCompleted(
        params: { ElectionID: string; NotificationTypeID: string; UserID?: string },
        ctx: VotingContext
    ): Promise<ActionCompletionSummary> {
        if (!params.ElectionID?.trim()) return { Stamped: 0, Skipped: 0 };
        try {
            const sys = safeSystemContext(ctx);
            const filters: string[] = [
                `ResourceRecordID = ${SqlLiteral(params.ElectionID.trim())}`,
                'ActionCompletedAt IS NULL',
                `NotificationTypeID = ${SqlLiteral(params.NotificationTypeID)}`,
            ];
            if (params.UserID?.trim()) {
                filters.push(`UserID = ${SqlLiteral(params.UserID.trim())}`);
            }

            const res = await RunViewOf(sys).RunView<BaseEntity>(
                {
                    EntityName: USER_NOTIFICATIONS_ENTITY,
                    ExtraFilter: filters.join(' AND '),
                    ResultType: 'entity_object',
                    BypassCache: true,
                },
                sys.ContextUser
            );
            if (!res?.Success) {
                if (res?.ErrorMessage) {
                    LogError(`VotingNotificationService.StampNotificationsActionCompleted query failed: ${res.ErrorMessage}`);
                }
                return { Stamped: 0, Skipped: 0 };
            }

            const now = new Date();
            let stamped = 0;
            let skipped = 0;
            for (const row of res.Results ?? []) {
                try {
                    const fields = (row as { EntityInfo?: { Fields?: Array<{ Name: string }> } }).EntityInfo?.Fields;
                    if (Array.isArray(fields) && !fields.some((f) => f.Name === 'ActionCompletedAt')) {
                        skipped++;
                        continue;
                    }
                    row.Set('ActionCompletedAt', now);
                    if (await row.Save()) {
                        stamped++;
                    } else {
                        skipped++;
                    }
                } catch {
                    skipped++;
                }
            }
            return { Stamped: stamped, Skipped: skipped };
        } catch (e) {
            LogError(`VotingNotificationService.StampNotificationsActionCompleted failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Stamped: 0, Skipped: 0 };
        }
    }

    /**
     * Post-dispatch reconciliation against the poll book (`Participations` only): if any voter cast
     * between the initial non-voter snapshot and `SendNotification`, stamp their newly created
     * `Voting: Ballot Open / Reminder` notification immediately so it never orphans as open.
     */
    private async reconcileInFlightParticipations(
        electionID: string,
        notifiedVoters: ReadonlyArray<{ EligibleVoterID: string; UserID: string }>,
        failedUserIDs: readonly string[],
        ctx: VotingContext
    ): Promise<void> {
        try {
            const failedSet = new Set(failedUserIDs.map((id) => id.toLowerCase()));
            const delivered = notifiedVoters.filter((v) => !failedSet.has(v.UserID.toLowerCase()));
            if (delivered.length === 0) return;

            const sys = safeSystemContext(ctx);
            const rv = RunViewOf(sys);
            const voterIDs = [...new Set(delivered.map((v) => v.EligibleVoterID))];
            const groups = chunk(voterIDs, IN_BATCH);
            const batchResults = await rv.RunViews(
                groups.map((group) => ({
                    EntityName: PARTICIPATIONS_ENTITY,
                    ExtraFilter: `ElectionID = ${SqlLiteral(electionID)} AND EligibleVoterID IN (${group.map(SqlLiteral).join(', ')})`,
                    Fields: ['EligibleVoterID'],
                    ResultType: 'simple' as const,
                    BypassCache: true,
                })),
                sys.ContextUser
            );
            const nowVoted = new Set<string>();
            for (const res of batchResults) {
                if (!res?.Success) continue;
                for (const row of (res.Results ?? []) as Array<{ EligibleVoterID: string }>) {
                    if (row.EligibleVoterID) nowVoted.add(row.EligibleVoterID.toLowerCase());
                }
            }
            if (nowVoted.size === 0) return;

            const racedUserIDs = DedupeRecipientUserIDs(
                delivered.filter((v) => nowVoted.has(v.EligibleVoterID.toLowerCase())).map((v) => v.UserID),
                getSystemUserIDOrNull()
            );
            await runWithConcurrency(racedUserIDs, DISPATCH_CONCURRENCY, async (userID) => {
                await this.StampNotificationsActionCompleted(
                    {
                        ElectionID: electionID,
                        NotificationTypeID: VOTING_NOTIFICATION_TYPES.BALLOT_OPEN_REMINDER.ID,
                        UserID: userID,
                    },
                    sys
                );
            });
        } catch (e) {
            LogError(`VotingNotificationService.reconcileInFlightParticipations failed (${e instanceof Error ? e.name : 'unknown'}).`);
        }
    }

    private async resolveHumanActorUserID(
        actor: { UserID?: string | null; PersonID?: string | null },
        sys: VotingContext
    ): Promise<string | null> {
        const systemID = getSystemUserIDOrNull()?.toLowerCase() ?? null;
        let userID = actor.UserID?.trim() || null;
        if (userID && systemID && userID.toLowerCase() === systemID) {
            userID = null;
        }
        if (!userID && actor.PersonID && IsValidUUID(actor.PersonID)) {
            userID = await ResolveUserIDForPerson(actor.PersonID, sys.Provider, sys.ContextUser);
        }
        return userID;
    }

    private async dispatchToUsers(
        userIDs: readonly string[],
        payload: Omit<VotingSendNotificationParams, 'userId'>,
        ctx: VotingContext
    ): Promise<NotificationDispatchSummary> {
        const sys = safeSystemContext(ctx);
        const engine = NotificationEngine.Instance;
        try {
            await engine.Config(false, sys.ContextUser, sys.Provider);
        } catch (e) {
            LogError(`VotingNotificationService: NotificationEngine.Config failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: userIDs.length, FailedUserIDs: [...userIDs] };
        }

        let sent = 0;
        let skipped = 0;
        const failedUserIDs: string[] = [];
        await runWithConcurrency(userIDs, DISPATCH_CONCURRENCY, async (userId) => {
            try {
                const params: VotingSendNotificationParams = {
                    ...payload,
                    userId,
                };
                const result = await engine.SendNotification(params as SendNotificationParams, sys.ContextUser);
                if (result?.success) {
                    sent++;
                } else {
                    skipped++;
                    failedUserIDs.push(userId);
                }
            } catch {
                skipped++;
                failedUserIDs.push(userId);
            }
        });
        return { Sent: sent, Skipped: skipped, FailedUserIDs: failedUserIDs };
    }

    private async loadActiveUserIDsByRoleIDs(roleIDs: readonly string[], sys: VotingContext): Promise<string[]> {
        if (roleIDs.length === 0) return [];
        const res = await RunViewOf(sys).RunView<{ UserID: string }>(
            {
                EntityName: USER_ROLES_ENTITY,
                ExtraFilter: `RoleID IN (${roleIDs.map(SqlLiteral).join(', ')})`,
                Fields: ['UserID'],
                ResultType: 'simple',
            },
            sys.ContextUser
        );
        if (!res?.Success) return [];
        const rawIDs = (res.Results ?? []).map((r) => r.UserID).filter((id): id is string => !!id);
        return this.filterActiveUserIDs(rawIDs, sys);
    }

    /** Filters role-derived user IDs to active accounts (`IsActive = 1`), preserving graceful fallback in minimal mocks. */
    private async filterActiveUserIDs(userIDs: readonly string[], sys: VotingContext): Promise<string[]> {
        const unique = DedupeRecipientUserIDs(userIDs, getSystemUserIDOrNull());
        if (unique.length === 0) return [];
        try {
            const rv = RunViewOf(sys);
            const groups = chunk(unique, IN_BATCH);
            const results = await rv.RunViews(
                groups.map((group) => ({
                    EntityName: USERS_ENTITY,
                    ExtraFilter: `ID IN (${group.map(SqlLiteral).join(', ')}) AND IsActive = 1`,
                    Fields: ['ID'],
                    ResultType: 'simple' as const,
                })),
                sys.ContextUser
            );
            const active: string[] = [];
            let anySuccess = false;
            for (const res of results) {
                if (!res?.Success) continue;
                anySuccess = true;
                for (const row of (res.Results ?? []) as Array<{ ID: string }>) {
                    if (row.ID) active.push(row.ID);
                }
            }
            return anySuccess ? active : unique;
        } catch {
            return unique;
        }
    }

    /** Poll-book read ONLY: `Eligible Voters.PersonID` for participating voter IDs. Never reads ballot-box tables. */
    private async loadPersonIDsForEligibleVoters(electionID: string, voterIDs: readonly string[], sys: VotingContext): Promise<string[]> {
        if (voterIDs.length === 0) return [];
        const rv = RunViewOf(sys);
        const personIDs: string[] = [];
        const groups = chunk(voterIDs, IN_BATCH);
        const batchResults = await rv.RunViews(
            groups.map((group) => ({
                EntityName: ELIGIBLE_VOTERS_ENTITY,
                ExtraFilter: `ElectionID = ${SqlLiteral(electionID)} AND ID IN (${group.map(SqlLiteral).join(', ')})`,
                Fields: ['PersonID'],
                ResultType: 'simple' as const,
            })),
            sys.ContextUser
        );
        for (const res of batchResults) {
            if (!res?.Success) continue;
            for (const row of (res.Results ?? []) as Array<{ PersonID: string }>) {
                if (row.PersonID) personIDs.push(row.PersonID);
            }
        }
        return personIDs;
    }
}
