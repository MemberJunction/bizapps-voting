/**
 * @fileoverview `Voting.OpenElection` — open an election for voting.
 *
 * Transitions from Ready to Open.
 */

import { BaseRemotableOperation, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import {
    VotingOpenElectionOperation as VotingOpenElectionOperationBase,
    type VotingOpenElectionInput,
    type VotingOpenElectionOutput,
} from '@mj-biz-apps/voting-entities';
import { type VotingContext, IsFailure } from '../shared/index.js';
import { FailOperation } from './operation-support.js';
import { VotingAuthorization } from '../shared/authorization.js';
import { ElectionAdministrationEngine } from '../engines/index.js';

@RegisterClass(BaseRemotableOperation, 'Voting.OpenElection')
export class OpenElectionOperation extends VotingOpenElectionOperationBase {
    protected async InternalExecute(
        input: VotingOpenElectionInput,
        provider: IMetadataProvider,
        user: UserInfo
    ): Promise<VotingOpenElectionOutput> {
        if (!input?.ElectionID) {
            return { Success: false, Message: 'ElectionID is required.' };
        }

        const ctx: VotingContext = { ContextUser: user, Provider: provider };

        try {
            const result = await ElectionAdministrationEngine.Instance.OpenElection(input.ElectionID, ctx);

            if (IsFailure(result)) {
                return { Success: false, Message: result.ErrorMessage };
            }

            return {
                Success: true,
                Status: result.Value.Status,
            };
        } catch (e) {
            return FailOperation('Voting.OpenElection', e);
        }
    }

    /** Not a voter operation: MJ refuses scoped or anonymous magic-link (guest ballot) sessions before it runs. */
    public override get DisallowMagicLinkScope(): boolean {
        return true;
    }

    protected async Authorize(input: VotingOpenElectionInput, user: UserInfo): Promise<boolean> {
        return VotingAuthorization.IsAdministrator(user);
    }
}

export function LoadOpenElectionOperation(): void {
    // tree-shaking anchor
}
