/**
 * Unified Inbox notification service for BizApps Voting (Wave 4B / Edge 10).
 *
 * All in-app / multi-channel notifications route strictly through `NotificationEngine.Instance.SendNotification`
 * (never direct entity creation against `MJ: User Notifications`).
 *
 * SECURITY & BALLOT ANONYMITY INVARIANTS:
 * 1. Zero ballot-box linkage: This module NEVER reads, links, stores, or references `Cast Ballots`,
 *    `Ballot Selections`, `Ballot Attributions`, `Contest Running Tallies`, or `Voter Credentials`.
 * 2. Poll-book-only completion: `Voting: Ballot Open / Reminder` notifications auto-complete
 *    (`ActionCompletedAt`) ONLY when a `Participation` row is recorded, scoped strictly to
 *    `(UserID, ElectionID as ResourceRecordID, NotificationTypeID)`.
 * 3. Zero secret/token leakage: `resourceConfiguration` carries public election metadata ONLY —
 *    never voter credentials, magic-link fragments/tokens, ballot IDs, receipt codes, Shamir shares,
 *    or vote choices. Any public `BallotUrl` is stripped of fragments and sensitive query parameters.
 * 4. Internal vs. external voter split: Only voters with a linked `MJ: Users` account (resolved via
 *    Common's `ResolveUserIDsForPeople`) receive Unified Inbox notifications; external non-MJ voters
 *    remain exclusively on `CommunicationEngine` magic-link email delivery.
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
const USER_NOTIFICATIONS_ENTITY = 'MJ: User Notifications';

const PEOPLE_RESOLVE_BATCH = 100;
const IN_BATCH = 200;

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
    allowFallbackEmail?: boolean;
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
}

export interface ActionCompletionSummary {
    Stamped: number;
    Skipped: number;
}

const SENSITIVE_QUERY_PARAM_RE = /^(t|token|secret|pin|code|credential|auth|key|sig|signature)$/i;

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
 * Strips URL fragments (`#t=<token>`) and sensitive query parameters so a personal voting token
 * can NEVER leak into an in-app notification record. Rejects non-HTTP(S) schemes (e.g. `javascript:`).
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
        for (const key of Array.from(parsed.searchParams.keys())) {
            if (SENSITIVE_QUERY_PARAM_RE.test(key)) {
                parsed.searchParams.delete(key);
            }
        }
        return parsed.toString();
    } catch {
        const withoutHash = trimmed.split('#')[0];
        const withoutQuery = withoutHash.split('?')[0];
        return withoutQuery.startsWith('/') ? withoutQuery : null;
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
 * `Voting: Election Results Certified`. Respects `ResultsTiming`, `ResultsAudience`, and `ResultsMinCast`.
 */
export function ShouldNotifyVotersOfCertifiedResults(election: ElectionNotificationSummary, participationCount: number): boolean {
    if (election.ResultsTiming === 'AdministratorsOnly') return false;
    if (election.ResultsAudience === 'Administrators') return false;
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

export class VotingNotificationService extends BaseSingleton<VotingNotificationService> {
    protected constructor() {
        super();
    }

    public static get Instance(): VotingNotificationService {
        return super.getInstance<VotingNotificationService>();
    }

    /**
     * Resolves `MJ_BizApps_Common: People` IDs to linked `MJ: Users` IDs in batches,
     * honoring both modern `User.LinkedEntityID`/`LinkedEntityRecordID` (including People IS-A subtypes)
     * and deprecated `People.LinkedUserID`.
     */
    public async ResolveUserIDsForPeopleBatched(personIDs: readonly string[], ctx: VotingContext): Promise<Map<string, string>> {
        const result = new Map<string, string>();
        const unique = [...new Set(personIDs.filter((id) => IsValidUUID(id)).map((id) => id.toLowerCase()))];
        if (unique.length === 0) return result;

        const sys = safeSystemContext(ctx);
        for (const group of chunk(unique, PEOPLE_RESOLVE_BATCH)) {
            const resolved = await ResolveUserIDsForPeople(group, sys.Provider, sys.ContextUser);
            for (const [personID, userID] of resolved) {
                result.set(personID.toLowerCase(), userID);
            }
        }
        return result;
    }

    /** Sends `Voting: Ballot Open / Reminder` via `NotificationEngine` to the given internal MJ user IDs. */
    public async SendBallotOpenOrReminderToUsers(
        election: ElectionNotificationSummary,
        userIDs: readonly string[],
        ctx: VotingContext,
        options: { isReminder?: boolean; ballotUrl?: string; now?: Date } = {}
    ): Promise<NotificationDispatchSummary> {
        const recipients = DedupeRecipientUserIDs(userIDs, getSystemUserIDOrNull());
        if (recipients.length === 0) return { Sent: 0, Skipped: 0 };

        const payload = BuildBallotNotificationPayload(election, options);
        return this.dispatchToUsers(recipients, payload, ctx);
    }

    /**
     * Called after an election transitions to `Open`: notifies all eligible internal MJ voters who have not yet
     * participated via `NotificationEngine` (`Voting: Ballot Open / Reminder`). External non-MJ voters are untouched.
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
                return { Sent: 0, Skipped: 0 };
            }
            const votedSet = new Set(
                (partRes.Results as Array<{ EligibleVoterID: string }>).map((p) => p.EligibleVoterID.toLowerCase())
            );
            const nonVoterPersonIDs = (rollRes.Results as Array<{ ID: string; PersonID: string }>)
                .filter((v) => !votedSet.has(v.ID.toLowerCase()))
                .map((v) => v.PersonID);
            if (nonVoterPersonIDs.length === 0) {
                return { Sent: 0, Skipped: 0 };
            }
            const userIdMap = await this.ResolveUserIDsForPeopleBatched(nonVoterPersonIDs, sys);
            return await this.SendBallotOpenOrReminderToUsers(election, Array.from(userIdMap.values()), sys, { isReminder: false });
        } catch (e) {
            LogError(`VotingNotificationService.NotifyElectionOpened failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0 };
        }
    }

    /**
     * BALLOT ANONYMITY INVARIANT:
     * Auto-stamps `ActionCompletedAt` on the voter's `Voting: Ballot Open / Reminder` notification(s)
     * strictly when a `Participation` row is recorded — scoped ONLY to `(UserID, ElectionID as ResourceRecordID)`.
     *
     * Accepts ONLY `electionID` and `personID` (poll-book identity); never receives, reads, links, or
     * references `CastBallot`, `BallotID`, encrypted ciphertext, receipt codes, or vote choices.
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
            if (trusteePersonIDs.length === 0) return { Sent: 0, Skipped: 0 };
            const sys = safeSystemContext(ctx);
            const userIdMap = await this.ResolveUserIDsForPeopleBatched(trusteePersonIDs, sys);
            const recipients = DedupeRecipientUserIDs(Array.from(userIdMap.values()), getSystemUserIDOrNull());
            if (recipients.length === 0) return { Sent: 0, Skipped: 0 };
            const payload = BuildTrusteeOrCertificationNotificationPayload(election, actionKind, details);
            return await this.dispatchToUsers(recipients, payload, sys);
        } catch (e) {
            LogError(`VotingNotificationService.NotifyTrusteesActionNeeded failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0 };
        }
    }

    /**
     * Stamps `ActionCompletedAt` when a trustee submits a valid key share.
     * When `keyReady` is true (threshold reached), also resolves all remaining open trustee action items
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
            const systemID = getSystemUserIDOrNull()?.toLowerCase() ?? null;
            let userID = trustee.UserID?.trim() || null;
            if (userID && systemID && userID.toLowerCase() === systemID) {
                userID = null;
            }
            if (!userID && trustee.PersonID && IsValidUUID(trustee.PersonID)) {
                userID = await ResolveUserIDForPerson(trustee.PersonID, sys.Provider, sys.ContextUser);
            }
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

    /** Notifies `Election Inspector` and `Voting Administrator` role members that certification signature is needed. */
    public async NotifyCertifiersActionNeeded(election: ElectionNotificationSummary, ctx: VotingContext): Promise<NotificationDispatchSummary> {
        try {
            const sys = safeSystemContext(ctx);
            const roleUsers = await this.loadUserIDsByRoleIDs([ELECTION_INSPECTOR_ROLE_ID, VOTING_ADMINISTRATOR_ROLE_ID], sys);
            const recipients = DedupeRecipientUserIDs(roleUsers, getSystemUserIDOrNull());
            if (recipients.length === 0) return { Sent: 0, Skipped: 0 };
            const payload = BuildTrusteeOrCertificationNotificationPayload(election, 'CertificationSignature');
            return await this.dispatchToUsers(recipients, payload, sys);
        } catch (e) {
            LogError(`VotingNotificationService.NotifyCertifiersActionNeeded failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0 };
        }
    }

    /**
     * Stamps `ActionCompletedAt` when a certifier signs an election certification.
     * On final certification (`fullyCertified === true`), stamps all open certification action items for
     * the election; on partial multi-certifier sign-off, stamps only the signing user's action items.
     */
    public async CompleteCertificationActionNotification(
        electionID: string,
        signerUserID: string | null | undefined,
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
            const trimmed = signerUserID?.trim();
            if (!trimmed) return { Stamped: 0, Skipped: 0 };
            return await this.StampNotificationsActionCompleted(
                {
                    ElectionID: electionID,
                    NotificationTypeID: VOTING_NOTIFICATION_TYPES.TRUSTEE_CERTIFICATION_ACTION.ID,
                    UserID: trimmed,
                },
                sys
            );
        } catch (e) {
            LogError(`VotingNotificationService.CompleteCertificationActionNotification failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Stamped: 0, Skipped: 0 };
        }
    }

    /**
     * Notifies election administrators/inspectors and (when election audience/timing policy permits)
     * participating MJ voters via `NotificationEngine` (`Voting: Election Results Certified`).
     * Reads `Participations` + `Eligible Voters` only — NEVER reads `CastBallot` or `BallotAttribution`.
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

            const adminUserIDs = rolesRes?.Success
                ? ((rolesRes.Results ?? []) as Array<{ UserID: string }>).map((r) => r.UserID).filter((id): id is string => !!id)
                : [];
            const participatingVoterIDs = partRes?.Success
                ? [...new Set(((partRes.Results ?? []) as Array<{ EligibleVoterID: string }>).map((p) => p.EligibleVoterID))]
                : [];

            const recipientUserIDs: string[] = [...adminUserIDs];
            if (ShouldNotifyVotersOfCertifiedResults(election, participatingVoterIDs.length) && participatingVoterIDs.length > 0) {
                const participatingPersonIDs = await this.loadPersonIDsForEligibleVoters(election.ID, participatingVoterIDs, sys);
                if (participatingPersonIDs.length > 0) {
                    const voterUserMap = await this.ResolveUserIDsForPeopleBatched(participatingPersonIDs, sys);
                    recipientUserIDs.push(...voterUserMap.values());
                }
            }

            const recipients = DedupeRecipientUserIDs(recipientUserIDs, getSystemUserIDOrNull());
            if (recipients.length === 0) return { Sent: 0, Skipped: 0 };

            const payload = BuildResultsCertifiedNotificationPayload(election, certificationID, certifiedAt);
            return await this.dispatchToUsers(recipients, payload, sys);
        } catch (e) {
            LogError(`VotingNotificationService.NotifyElectionResultsCertified failed (${e instanceof Error ? e.name : 'unknown'}).`);
            return { Sent: 0, Skipped: 0 };
        }
    }

    /**
     * Auto-completion sync (`ActionCompletedAt`): queries open `MJ: User Notifications` via `RunView`
     * (`ResultType: 'entity_object'`) and stamps `row.Set('ActionCompletedAt', now)` + `row.Save()`.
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
                `LOWER(ResourceRecordID) = ${SqlLiteral(params.ElectionID.trim().toLowerCase())}`,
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
            return { Sent: 0, Skipped: userIDs.length };
        }

        let sent = 0;
        let skipped = 0;
        for (const userId of userIDs) {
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
                }
            } catch {
                skipped++;
            }
        }
        return { Sent: sent, Skipped: skipped };
    }

    private async loadUserIDsByRoleIDs(roleIDs: readonly string[], sys: VotingContext): Promise<string[]> {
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
        return (res.Results ?? []).map((r) => r.UserID).filter((id): id is string => !!id);
    }

    /** Poll-book read ONLY: `Eligible Voters.PersonID` for participating voter IDs. Never reads `Cast Ballots`. */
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
