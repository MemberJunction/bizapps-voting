/**
 * VotingApiService — a thin typed wrapper over the generated Voting Remote Operations.
 *
 * Each operation's `Execute(input)` routes through the active metadata provider, so the service
 * needs no provider of its own. It folds the two failure channels (the envelope's `ErrorMessage`
 * and the output's own `Success`/`Message`) into one {@link OperationResult}.
 */
import { Injectable } from '@angular/core';
import { BaseRemotableOperation } from '@memberjunction/core';
import {
    VotingAmendRollOperation,
    VotingCancelElectionOperation,
    VotingCertifyOperation,
    VotingChallengeVoterOperation,
    VotingCloseElectionOperation,
    VotingCreateElectionOperation,
    VotingFreezeRollOperation,
    VotingGetTurnoutOperation,
    VotingGetMyParticipationOperation,
    VotingIssueCredentialsOperation,
    VotingOpenElectionOperation,
    VotingTallyOperation,
    VotingCloseNominationsOperation,
    VotingDecideNominationOperation,
    VotingDecideProxyOperation,
    VotingIssueControlNumbersOperation,
    VotingIssueSecondFactorPinsOperation,
    VotingOpenNominationsOperation,
    VotingUpdateElectionOperation,
    VotingCreateTrusteeKeysOperation,
    VotingSubmitKeyShareOperation,
    VotingEnterPaperBallotOperation,
    VotingResolveCommentOperation,
    type VotingAmendRollInput,
    type VotingAmendRollOutput,
    type VotingCancelElectionInput,
    type VotingCancelElectionOutput,
    type VotingCertifyInput,
    type VotingCertifyOutput,
    type VotingChallengeVoterInput,
    type VotingChallengeVoterOutput,
    type VotingCloseElectionInput,
    type VotingCloseElectionOutput,
    type VotingCreateElectionInput,
    type VotingCreateElectionOutput,
    type VotingFreezeRollInput,
    type VotingFreezeRollOutput,
    type VotingGetTurnoutInput,
    type VotingGetTurnoutOutput,
    type VotingGetMyParticipationInput,
    type VotingGetMyParticipationOutput,
    type VotingIssueCredentialsInput,
    type VotingIssueCredentialsOutput,
    type VotingOpenElectionInput,
    type VotingOpenElectionOutput,
    type VotingTallyInput,
    type VotingCloseNominationsInput,
    type VotingCloseNominationsOutput,
    type VotingDecideNominationInput,
    type VotingDecideNominationOutput,
    type VotingDecideProxyInput,
    type VotingDecideProxyOutput,
    type VotingIssueControlNumbersInput,
    type VotingIssueControlNumbersOutput,
    type VotingIssueSecondFactorPinsInput,
    type VotingIssueSecondFactorPinsOutput,
    type VotingOpenNominationsInput,
    type VotingOpenNominationsOutput,
    type VotingTallyOutput,
    type VotingUpdateElectionInput,
    type VotingUpdateElectionOutput,
    type VotingCreateTrusteeKeysInput,
    type VotingCreateTrusteeKeysOutput,
    type VotingSubmitKeyShareInput,
    type VotingSubmitKeyShareOutput,
    type VotingEnterPaperBallotInput,
    type VotingEnterPaperBallotOutput,
    type VotingResolveCommentInput,
    type VotingResolveCommentOutput,
} from '@mj-biz-apps/voting-entities';

/** Result of an operation: `Success` is true only when the envelope and the typed output both succeeded. */
export interface OperationResult<T> {
    Success: boolean;
    /** A presentable failure message when `Success` is false; the output's own message otherwise, if any. */
    Message?: string;
    Output?: T;
}

@Injectable({ providedIn: 'root' })
export class VotingApiService {
    public CreateElection(input: VotingCreateElectionInput): Promise<OperationResult<VotingCreateElectionOutput>> {
        return this.run(new VotingCreateElectionOperation(), input, 'The election could not be created.');
    }

    public UpdateElection(input: VotingUpdateElectionInput): Promise<OperationResult<VotingUpdateElectionOutput>> {
        return this.run(new VotingUpdateElectionOperation(), input, 'The election could not be updated.');
    }

    public OpenElection(input: VotingOpenElectionInput): Promise<OperationResult<VotingOpenElectionOutput>> {
        return this.run(new VotingOpenElectionOperation(), input, 'The election could not be opened.');
    }

    public CloseElection(input: VotingCloseElectionInput): Promise<OperationResult<VotingCloseElectionOutput>> {
        return this.run(new VotingCloseElectionOperation(), input, 'The election could not be closed.');
    }

    public CancelElection(input: VotingCancelElectionInput): Promise<OperationResult<VotingCancelElectionOutput>> {
        return this.run(new VotingCancelElectionOperation(), input, 'The election could not be cancelled.');
    }

    public Tally(input: VotingTallyInput): Promise<OperationResult<VotingTallyOutput>> {
        return this.run(new VotingTallyOperation(), input, 'The election could not be tallied.');
    }

    public Certify(input: VotingCertifyInput): Promise<OperationResult<VotingCertifyOutput>> {
        return this.run(new VotingCertifyOperation(), input, 'The election could not be certified.');
    }

    public FreezeRoll(input: VotingFreezeRollInput): Promise<OperationResult<VotingFreezeRollOutput>> {
        return this.run(new VotingFreezeRollOperation(), input, 'The roll could not be frozen.');
    }

    public AmendRoll(input: VotingAmendRollInput): Promise<OperationResult<VotingAmendRollOutput>> {
        return this.run(new VotingAmendRollOperation(), input, 'The roll could not be amended.');
    }

    public ChallengeVoter(input: VotingChallengeVoterInput): Promise<OperationResult<VotingChallengeVoterOutput>> {
        return this.run(new VotingChallengeVoterOperation(), input, 'The challenge could not be recorded.');
    }

    public IssueCredentials(input: VotingIssueCredentialsInput): Promise<OperationResult<VotingIssueCredentialsOutput>> {
        return this.run(new VotingIssueCredentialsOperation(), input, 'Credentials could not be issued.');
    }

    public GetTurnout(input: VotingGetTurnoutInput): Promise<OperationResult<VotingGetTurnoutOutput>> {
        return this.run(new VotingGetTurnoutOperation(), input, 'Turnout could not be retrieved.');
    }

    public CloseNominations(input: VotingCloseNominationsInput): Promise<OperationResult<VotingCloseNominationsOutput>> {
        return this.run(new VotingCloseNominationsOperation(), input, 'Nominations could not be closed.');
    }

    public DecideNomination(input: VotingDecideNominationInput): Promise<OperationResult<VotingDecideNominationOutput>> {
        return this.run(new VotingDecideNominationOperation(), input, 'The nomination could not be decided.');
    }

    public DecideProxy(input: VotingDecideProxyInput): Promise<OperationResult<VotingDecideProxyOutput>> {
        return this.run(new VotingDecideProxyOperation(), input, 'The proxy designation could not be decided.');
    }

    public IssueControlNumbers(input: VotingIssueControlNumbersInput): Promise<OperationResult<VotingIssueControlNumbersOutput>> {
        return this.run(new VotingIssueControlNumbersOperation(), input, 'Control numbers could not be issued.');
    }

    public IssueSecondFactorPins(input: VotingIssueSecondFactorPinsInput): Promise<OperationResult<VotingIssueSecondFactorPinsOutput>> {
        return this.run(new VotingIssueSecondFactorPinsOperation(), input, 'PINs could not be issued.');
    }

    public OpenNominations(input: VotingOpenNominationsInput): Promise<OperationResult<VotingOpenNominationsOutput>> {
        return this.run(new VotingOpenNominationsOperation(), input, 'Nominations could not be opened.');
    }

    public CreateTrusteeKeys(input: VotingCreateTrusteeKeysInput): Promise<OperationResult<VotingCreateTrusteeKeysOutput>> {
        return this.run(new VotingCreateTrusteeKeysOperation(), input, 'Trustee keys could not be created.');
    }

    public SubmitKeyShare(input: VotingSubmitKeyShareInput): Promise<OperationResult<VotingSubmitKeyShareOutput>> {
        return this.run(new VotingSubmitKeyShareOperation(), input, 'The key share could not be submitted.');
    }

    public EnterPaperBallot(input: VotingEnterPaperBallotInput): Promise<OperationResult<VotingEnterPaperBallotOutput>> {
        return this.run(new VotingEnterPaperBallotOperation(), input, 'The ballot could not be recorded.');
    }

    public ResolveComment(input: VotingResolveCommentInput): Promise<OperationResult<VotingResolveCommentOutput>> {
        return this.run(new VotingResolveCommentOperation(), input, 'The comment could not be resolved.');
    }

    /** Whether the signed-in user is on the election's roll and has voted. Declines with a message when not on the roll. */
    public GetMyParticipation(input: VotingGetMyParticipationInput): Promise<OperationResult<VotingGetMyParticipationOutput>> {
        return this.run(new VotingGetMyParticipationOperation(), input, 'Your participation could not be checked.');
    }

    private async run<TInput, TOutput extends { Success: boolean; Message?: string }>(
        operation: BaseRemotableOperation<TInput, TOutput>,
        input: TInput,
        fallbackMessage: string
    ): Promise<OperationResult<TOutput>> {
        try {
            const result = await operation.Execute(input);
            if (!result.Success || !result.Output) {
                return { Success: false, Message: result.ErrorMessage ?? fallbackMessage };
            }
            if (!result.Output.Success) {
                return { Success: false, Message: result.Output.Message ?? fallbackMessage, Output: result.Output };
            }
            return { Success: true, Message: result.Output.Message, Output: result.Output };
        } catch (error) {
            return { Success: false, Message: error instanceof Error ? error.message : fallbackMessage };
        }
    }
}
