/**
 * @fileoverview `Voting.SubmitNomination` — nominate a candidate during the Nominations phase.
 *
 * Records a nomination with optional candidate statement.
 */

import { BaseRemotableOperation, type IMetadataProvider, type RemoteOpServerContext, type UserInfo } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import {
    VotingSubmitNominationOperation as VotingSubmitNominationOperationBase,
    type VotingSubmitNominationInput,
    type VotingSubmitNominationOutput,
    type mjBizAppsVotingContestEntity,
} from '@mj-biz-apps/voting-entities';
import { type VotingContext, IsFailure, IsGuestPrincipal, GuestMayAccessElection, SystemContext } from '../shared/index.js';
import { NominationEngine } from '../engines/index.js';
import { FailOperation, HoldsBallotSession, NOT_ON_ROLL_MESSAGE, OpenVoterSession } from './operation-support.js';

const CONTESTS_ENTITY = 'MJ_BizApps_Voting: Contests';

@RegisterClass(BaseRemotableOperation, 'Voting.SubmitNomination')
export class SubmitNominationOperation extends VotingSubmitNominationOperationBase {
    /**
     * A guest ballot session may call this operation. MJ 6.3.0-edge.3 and later refuses a scope-limited session unless the
     * operation opts in; Authorize below holds a guest to the election its session was issued for.
     */
    public readonly AllowScopeLimitedPrincipals = true;

    protected async InternalExecute(
        input: VotingSubmitNominationInput,
        provider: IMetadataProvider,
        user: UserInfo
    ): Promise<VotingSubmitNominationOutput> {
        if (!input?.ContestID || !input?.NomineePersonID) {
            return { Success: false, Message: 'ContestID and NomineePersonID are required.' };
        }

        const ctx: VotingContext = { ContextUser: user, Provider: provider };

        try {
            const electionID = await this.contestElectionID(input.ContestID, ctx);
            if (!electionID) {
                return { Success: false, Message: 'The contest was not found.' };
            }

            // Authorize already held a guest to the contest's election. Checked again here for a caller that reaches
            // InternalExecute another way.
            if (!GuestMayAccessElection(user, electionID)) {
                return { Success: false, Message: 'You are not permitted to nominate in this election.' };
            }

            const session = await OpenVoterSession(electionID, ctx);
            if (!session) {
                return { Success: false, Message: NOT_ON_ROLL_MESSAGE };
            }

            const result = await NominationEngine.Instance.SubmitNomination(input, session.Identity, session.Engine);
            if (IsFailure(result)) {
                return { Success: false, Message: result.ErrorMessage };
            }

            return { Success: true, NominationID: result.Value.NominationID };
        } catch (e) {
            return FailOperation('Voting.SubmitNomination', e);
        }
    }

    /**
     * A non-guest passes here (the roll check follows in InternalExecute). A guest ballot session passes only when the
     * contest the input names belongs to the election the session was issued for. The input carries a ContestID and no
     * ElectionID, so the contest is read to learn its election; a guest whose contest cannot be read is refused.
     */
    protected async Authorize(input: VotingSubmitNominationInput, user: UserInfo, context?: RemoteOpServerContext): Promise<boolean> {
        if (!IsGuestPrincipal(user)) return true;
        if (!HoldsBallotSession(user) || !input?.ContestID || !context?.provider) return false;
        const electionID = await this.contestElectionID(input.ContestID, { ContextUser: user, Provider: context.provider });
        return !!electionID && GuestMayAccessElection(user, electionID);
    }

    /**
     * The election a contest belongs to, or null when there is no such contest. Read as the system principal: neither a
     * guest nor a member has read rights on a contest of an election they are not yet known to be on the roll of, and
     * nothing but the election id is used from it.
     */
    private async contestElectionID(contestID: string, ctx: VotingContext): Promise<string | null> {
        const contest = await ctx.Provider.GetEntityObject<mjBizAppsVotingContestEntity>(CONTESTS_ENTITY, SystemContext(ctx).ContextUser);
        return (await contest.Load(contestID)) ? contest.ElectionID : null;
    }
}

export function LoadSubmitNominationOperation(): void {
    // tree-shaking anchor
}
