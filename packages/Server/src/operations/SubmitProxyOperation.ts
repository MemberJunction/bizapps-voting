/**
 * @fileoverview `Voting.SubmitProxy` — designate another eligible voter as a proxy.
 *
 * The calling voter designates a proxy to vote on their behalf,
 * with optional scope limiting and instructions.
 */

import { BaseRemotableOperation, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import {
    VotingSubmitProxyOperation as VotingSubmitProxyOperationBase,
    type VotingSubmitProxyInput,
    type VotingSubmitProxyOutput,
} from '@mj-biz-apps/voting-entities';
import { type VotingContext, IsFailure, GuestMayAccessElection } from '../shared/index.js';
import { FailOperation, NOT_ON_ROLL_MESSAGE, OpenVoterSession } from './operation-support.js';
import { VoterRollEngine } from '../engines/index.js';

@RegisterClass(BaseRemotableOperation, 'Voting.SubmitProxy')
export class SubmitProxyOperation extends VotingSubmitProxyOperationBase {
    /**
     * A guest ballot session may call this operation. MJ 6.3.0-edge.3 and later refuses a scope-limited session unless the
     * operation opts in; Authorize below holds a guest to the election its session was issued for.
     */
    public readonly AllowScopeLimitedPrincipals = true;

    protected async InternalExecute(
        input: VotingSubmitProxyInput,
        provider: IMetadataProvider,
        user: UserInfo
    ): Promise<VotingSubmitProxyOutput> {
        if (!input?.ElectionID || !input?.ProxyPersonID) {
            return { Success: false, Message: 'ElectionID and ProxyPersonID are required.' };
        }

        const ctx: VotingContext = { ContextUser: user, Provider: provider };

        const session = await OpenVoterSession(input.ElectionID, ctx);
        if (!session) {
            return { Success: false, Message: NOT_ON_ROLL_MESSAGE };
        }

        try {
            const result = await VoterRollEngine.Instance.SubmitProxy(input, session.Identity, session.Engine);

            if (IsFailure(result)) {
                return { Success: false, Message: result.ErrorMessage };
            }

            return {
                Success: true,
                ProxyDesignationID: result.Value.ProxyDesignationID,
            };
        } catch (e) {
            return FailOperation('Voting.SubmitProxy', e);
        }
    }

    protected async Authorize(input: VotingSubmitProxyInput, user: UserInfo): Promise<boolean> {
        return GuestMayAccessElection(user, input.ElectionID);
    }
}

export function LoadSubmitProxyOperation(): void {
    // tree-shaking anchor
}
