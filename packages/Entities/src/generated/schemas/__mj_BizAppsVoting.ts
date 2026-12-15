import { z } from "zod";


/**
 * zod schema definition for the entity MJ_BizApps_Voting: Ballot Attributions
 */
export const mjBizAppsVotingBallotAttributionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    CastBallotID: z.string().describe(`
        * * Field Name: CastBallotID
        * * Display Name: Cast Ballot
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Cast Ballots (vwCastBallots.ID)
        * * Description: The ballot.`),
    ParticipationID: z.string().describe(`
        * * Field Name: ParticipationID
        * * Display Name: Participation
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Participations (vwParticipations.ID)
        * * Description: The poll-book entry that cast it. A participation can own several ballots over time when revotes supersede earlier ones.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    CastBallot: z.string().nullable().describe(`
        * * Field Name: CastBallot
        * * Display Name: Cast Ballot
        * * SQL Data Type: nvarchar(64)`),
});

export type mjBizAppsVotingBallotAttributionEntityType = z.infer<typeof mjBizAppsVotingBallotAttributionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Ballot Comments
 */
export const mjBizAppsVotingBallotCommentSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ContestID: z.string().describe(`
        * * Field Name: ContestID
        * * Display Name: Contest ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contests (vwContests.ID)
        * * Description: The standards item commented on.`),
    ParticipationID: z.string().describe(`
        * * Field Name: ParticipationID
        * * Display Name: Participation ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Participations (vwParticipations.ID)
        * * Description: The voter's poll-book entry (standards ballots are Open mode).`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Order of the voter's comments on the item.`),
    CommentType: z.union([z.literal('Editorial'), z.literal('General'), z.literal('Technical')]).describe(`
        * * Field Name: CommentType
        * * Display Name: Comment Type
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Technical
    * * Value List Type: List
    * * Possible Values 
    *   * Editorial
    *   * General
    *   * Technical
        * * Description: General, Technical or Editorial.`),
    DocumentReference: z.string().nullable().describe(`
        * * Field Name: DocumentReference
        * * Display Name: Document Reference
        * * SQL Data Type: nvarchar(255)
        * * Description: Where in the document the comment applies (clause, section, line).`),
    Comment: z.string().describe(`
        * * Field Name: Comment
        * * Display Name: Comment
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The comment.`),
    ProposedChange: z.string().nullable().describe(`
        * * Field Name: ProposedChange
        * * Display Name: Proposed Change
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The change the commenter proposes.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Contest: z.string().nullable().describe(`
        * * Field Name: Contest
        * * Display Name: Contest
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingBallotCommentEntityType = z.infer<typeof mjBizAppsVotingBallotCommentSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Ballot Distributions
 */
export const mjBizAppsVotingBallotDistributionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election whose ballot this distribution serves.`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(255)
        * * Description: Administrator-facing name (for example 'Member portal' or 'Emailed link landing page').`),
    Slug: z.string().describe(`
        * * Field Name: Slug
        * * Display Name: Slug
        * * SQL Data Type: nvarchar(100)
        * * Description: URL slug used by /vote/:slug and the <mj-ballot slug> attribute. Unique across all elections.`),
    DistributionKey: z.string().describe(`
        * * Field Name: DistributionKey
        * * Display Name: Distribution Key
        * * SQL Data Type: nvarchar(100)
        * * Description: Public identifier used as the audience (aud) of host assertions for this distribution.`),
    Status: z.union([z.literal('Active'), z.literal('Draft'), z.literal('Paused'), z.literal('Retired')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Draft
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Draft
    *   * Paused
    *   * Retired
        * * Description: Draft, Active (serving), Paused (temporarily refusing sessions) or Retired.`),
    AllowedOrigins: z.string().nullable().describe(`
        * * Field Name: AllowedOrigins
        * * Display Name: Allowed Origins
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON array of origins allowed to embed the ballot (custom element and iframe frame-ancestors).`),
    AllowedCredentialMethods: z.string().nullable().describe(`
        * * Field Name: AllowedCredentialMethods
        * * Display Name: Allowed Credential Methods
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON array of VoterCredentialMethod codes this distribution accepts.`),
    HostPublicKey: z.string().nullable().describe(`
        * * Field Name: HostPublicKey
        * * Display Name: Host Public Key
        * * SQL Data Type: nvarchar(MAX)
        * * Description: PEM public key, registered by an administrator, that host assertions for this distribution must be signed with. Never taken from a request.`),
    Theme: z.string().nullable().describe(`
        * * Field Name: Theme
        * * Display Name: Theme
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON theme tokens applied to the ballot widget.`),
    DefaultLanguage: z.string().describe(`
        * * Field Name: DefaultLanguage
        * * Display Name: Default Language
        * * SQL Data Type: nvarchar(20)
        * * Default Value: en
        * * Description: Language the ballot opens in when the voter has not chosen one.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingBallotDistributionEntityType = z.infer<typeof mjBizAppsVotingBallotDistributionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Ballot Selections
 */
export const mjBizAppsVotingBallotSelectionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newid()`),
    CastBallotID: z.string().describe(`
        * * Field Name: CastBallotID
        * * Display Name: Cast Ballot
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Cast Ballots (vwCastBallots.ID)
        * * Description: The ballot the selection came from.`),
    ContestID: z.string().describe(`
        * * Field Name: ContestID
        * * Display Name: Contest ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contests (vwContests.ID)
        * * Description: The contest.`),
    ContestOptionID: z.string().nullable().describe(`
        * * Field Name: ContestOptionID
        * * Display Name: Contest Option
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contest Options (vwContestOptions.ID)
        * * Description: The option selected (the write-in placeholder option for a write-in). NULL for an abstention.`),
    Rank: z.number().nullable().describe(`
        * * Field Name: Rank
        * * Display Name: Rank
        * * SQL Data Type: int
        * * Description: For ranked contests: the preference order (1 = first choice).`),
    WriteInText: z.string().nullable().describe(`
        * * Field Name: WriteInText
        * * Display Name: Write-In Text
        * * SQL Data Type: nvarchar(MAX)
        * * Description: For a write-in: the text written. Field-encrypted at rest.`),
    IsAbstain: z.boolean().describe(`
        * * Field Name: IsAbstain
        * * Display Name: Is Abstain
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True for an explicit abstention.`),
    CastBallot: z.string().nullable().describe(`
        * * Field Name: CastBallot
        * * Display Name: Cast Ballot
        * * SQL Data Type: nvarchar(64)`),
    Contest: z.string().nullable().describe(`
        * * Field Name: Contest
        * * Display Name: Contest
        * * SQL Data Type: nvarchar(500)`),
    ContestOption: z.string().nullable().describe(`
        * * Field Name: ContestOption
        * * Display Name: Contest Option
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingBallotSelectionEntityType = z.infer<typeof mjBizAppsVotingBallotSelectionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Cast Ballots
 */
export const mjBizAppsVotingCastBallotSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election. The only reference on a ballot.`),
    BallotStyleHash: z.string().describe(`
        * * Field Name: BallotStyleHash
        * * Display Name: Ballot Style Hash
        * * SQL Data Type: nvarchar(128)
        * * Description: Hash of the ballot style the voter was shown, so the tally can verify every ballot was cast against the published style.`),
    ReceiptCode: z.string().describe(`
        * * Field Name: ReceiptCode
        * * Display Name: Receipt Code
        * * SQL Data Type: nvarchar(64)
        * * Description: Code returned to the voter to confirm the ballot was recorded (tier B: hash of the ciphertext, published after close).`),
    Selections: z.string().describe(`
        * * Field Name: Selections
        * * Display Name: Selections
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The voter's selections, encrypted: an opaque ciphertext envelope (v1:a:… under the app selections key at tier A, v1:b:… under the election public key at tiers B and C). Never plaintext; only the tally engine decrypts it, after close.`),
    VotingClass: z.string().nullable().describe(`
        * * Field Name: VotingClass
        * * Display Name: Voting Class
        * * SQL Data Type: nvarchar(100)
        * * Description: The voter's voting class, needed to count class-limited contests. Reported only for classes of at least the election's minimum size.`),
    WeightClass: z.string().nullable().describe(`
        * * Field Name: WeightClass
        * * Display Name: Weight Class
        * * SQL Data Type: nvarchar(50)
        * * Description: The weight class (bucket) the voter's weight falls in; the exact weight is never stored on the ballot.`),
    Status: z.union([z.literal('Counted'), z.literal('Spoiled'), z.literal('Superseded')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Counted
    * * Value List Type: List
    * * Possible Values 
    *   * Counted
    *   * Spoiled
    *   * Superseded
        * * Description: Counted, Superseded (replaced by a revote, Open and Confidential elections only) or Spoiled (voided by an audited decision).`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election Description
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingCastBallotEntityType = z.infer<typeof mjBizAppsVotingCastBallotSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Comment Resolutions
 */
export const mjBizAppsVotingCommentResolutionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    BallotCommentID: z.string().describe(`
        * * Field Name: BallotCommentID
        * * Display Name: Ballot Comment
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Ballot Comments (vwBallotComments.ID)
        * * Description: The comment resolved.`),
    Disposition: z.union([z.literal('Accepted'), z.literal('AcceptedInPrinciple'), z.literal('Deferred'), z.literal('Rejected'), z.literal('Withdrawn')]).describe(`
        * * Field Name: Disposition
        * * Display Name: Disposition
        * * SQL Data Type: nvarchar(30)
    * * Value List Type: List
    * * Possible Values 
    *   * Accepted
    *   * AcceptedInPrinciple
    *   * Deferred
    *   * Rejected
    *   * Withdrawn
        * * Description: Accepted, AcceptedInPrinciple, Rejected, Withdrawn or Deferred.`),
    Response: z.string().nullable().describe(`
        * * Field Name: Response
        * * Display Name: Committee Response
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The committee's response and the change made, if any.`),
    ResolvedByUserID: z.string().nullable().describe(`
        * * Field Name: ResolvedByUserID
        * * Display Name: Resolved By User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: Who recorded the disposition.`),
    ResolvedAt: z.date().describe(`
        * * Field Name: ResolvedAt
        * * Display Name: Resolved At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When it was recorded.`),
    CommenterResponse: z.union([z.literal('Satisfied'), z.literal('Unsatisfied')]).nullable().describe(`
        * * Field Name: CommenterResponse
        * * Display Name: Commenter Response
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Satisfied
    *   * Unsatisfied
        * * Description: Whether the commenter is Satisfied or Unsatisfied with the resolution (drives recirculation).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    BallotComment: z.string().nullable().describe(`
        * * Field Name: BallotComment
        * * Display Name: Ballot Comment
        * * SQL Data Type: nvarchar(20)`),
    ResolvedByUser: z.string().nullable().describe(`
        * * Field Name: ResolvedByUser
        * * Display Name: Resolved By User
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsVotingCommentResolutionEntityType = z.infer<typeof mjBizAppsVotingCommentResolutionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Contest Option Results
 */
export const mjBizAppsVotingContestOptionResultSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ContestResultID: z.string().describe(`
        * * Field Name: ContestResultID
        * * Display Name: Contest Result
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contest Results (vwContestResults.ID)
        * * Description: The contest result.`),
    ContestOptionID: z.string().describe(`
        * * Field Name: ContestOptionID
        * * Display Name: Contest Option
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contest Options (vwContestOptions.ID)
        * * Description: The option.`),
    Votes: z.number().describe(`
        * * Field Name: Votes
        * * Display Name: Votes
        * * SQL Data Type: decimal(18, 6)
        * * Description: Weighted votes for the option (final round for ranked methods).`),
    Position: z.number().nullable().describe(`
        * * Field Name: Position
        * * Display Name: Position
        * * SQL Data Type: int
        * * Description: Finishing position (1 = most votes or first elected).`),
    Outcome: z.union([z.literal('Counted'), z.literal('Defeated'), z.literal('Elected'), z.literal('Excluded'), z.literal('Tied')]).describe(`
        * * Field Name: Outcome
        * * Display Name: Outcome
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Counted
    *   * Defeated
    *   * Elected
    *   * Excluded
    *   * Tied
        * * Description: Elected, Defeated, Excluded (eliminated in a ranked count), Tied, or Counted (motion and question options, where the outcome is on the contest).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    ContestOption: z.string().nullable().describe(`
        * * Field Name: ContestOption
        * * Display Name: Contest Option
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingContestOptionResultEntityType = z.infer<typeof mjBizAppsVotingContestOptionResultSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Contest Options
 */
export const mjBizAppsVotingContestOptionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ContestID: z.string().describe(`
        * * Field Name: ContestID
        * * Display Name: Contest
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contests (vwContests.ID)
        * * Description: The contest this option belongs to.`),
    Label: z.string().describe(`
        * * Field Name: Label
        * * Display Name: Label
        * * SQL Data Type: nvarchar(500)
        * * Description: The option as shown on the ballot (candidate name, Yes, No, Approve).`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Short text shown with the option.`),
    CandidatePersonID: z.string().nullable().describe(`
        * * Field Name: CandidatePersonID
        * * Display Name: Candidate Person
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The candidate, when the option is a person.`),
    StatementFileID: z.string().nullable().describe(`
        * * Field Name: StatementFileID
        * * Display Name: Statement File
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Files (vwFiles.ID)
        * * Description: The candidate's statement document.`),
    PhotoFileID: z.string().nullable().describe(`
        * * Field Name: PhotoFileID
        * * Display Name: Photo File
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Files (vwFiles.ID)
        * * Description: The candidate's photo.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Position of the option within the contest (rotation, if any, is applied when the ballot style is built).`),
    IsWriteIn: z.boolean().describe(`
        * * Field Name: IsWriteIn
        * * Display Name: Is Write-In
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True for the write-in placeholder option; the written text is captured with the selection.`),
    Status: z.union([z.literal('Active'), z.literal('Withdrawn')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Withdrawn
        * * Description: Active options appear on the ballot; Withdrawn options stay for the record but are not offered.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Contest: z.string().nullable().describe(`
        * * Field Name: Contest
        * * Display Name: Contest
        * * SQL Data Type: nvarchar(500)`),
    CandidatePerson: z.string().nullable().describe(`
        * * Field Name: CandidatePerson
        * * Display Name: Candidate Person
        * * SQL Data Type: nvarchar(250)`),
    StatementFile: z.string().nullable().describe(`
        * * Field Name: StatementFile
        * * Display Name: Statement File
        * * SQL Data Type: nvarchar(500)`),
    PhotoFile: z.string().nullable().describe(`
        * * Field Name: PhotoFile
        * * Display Name: Photo File
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingContestOptionEntityType = z.infer<typeof mjBizAppsVotingContestOptionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Contest Results
 */
export const mjBizAppsVotingContestResultSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ContestID: z.string().describe(`
        * * Field Name: ContestID
        * * Display Name: Contest
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contests (vwContests.ID)
        * * Description: The contest.`),
    Outcome: z.union([z.literal('Decided'), z.literal('Failed'), z.literal('NoQuorum'), z.literal('Passed'), z.literal('Tied'), z.literal('Void')]).describe(`
        * * Field Name: Outcome
        * * Display Name: Outcome
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Decided
    *   * Failed
    *   * NoQuorum
    *   * Passed
    *   * Tied
    *   * Void
        * * Description: Passed or Failed (motions, questions, amendments), Decided (seats filled), Tied (awaiting an administrator tie-break), NoQuorum or Void.`),
    BallotsCounted: z.number().describe(`
        * * Field Name: BallotsCounted
        * * Display Name: Ballots Counted
        * * SQL Data Type: int
        * * Description: Ballots counted in this contest.`),
    Abstentions: z.number().describe(`
        * * Field Name: Abstentions
        * * Display Name: Abstentions
        * * SQL Data Type: decimal(18, 6)
        * * Default Value: 0
        * * Description: Weighted abstentions (count toward participation and quorum, never toward the threshold numerator).`),
    EligibleCount: z.number().describe(`
        * * Field Name: EligibleCount
        * * Display Name: Eligible Count
        * * SQL Data Type: int
        * * Description: Eligible voters for this contest at the time of the tally (the denominator for an Eligible threshold basis).`),
    VotesCast: z.number().describe(`
        * * Field Name: VotesCast
        * * Display Name: Votes Cast
        * * SQL Data Type: decimal(18, 6)
        * * Description: Weighted votes cast, excluding abstentions.`),
    Rounds: z.string().nullable().describe(`
        * * Field Name: Rounds
        * * Display Name: Rounds
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON round-by-round record for ranked methods (IRV/STV transfers and exclusions).`),
    TieBreakSeed: z.string().nullable().describe(`
        * * Field Name: TieBreakSeed
        * * Display Name: Tie-Break Seed
        * * SQL Data Type: nvarchar(128)
        * * Description: The recorded seed used for a tie broken by lot, so the result can be reproduced.`),
    TieBreakNotes: z.string().nullable().describe(`
        * * Field Name: TieBreakNotes
        * * Display Name: Tie-Break Notes
        * * SQL Data Type: nvarchar(MAX)
        * * Description: How a tie was broken when decided by an administrator.`),
    ComputedAt: z.date().describe(`
        * * Field Name: ComputedAt
        * * Display Name: Computed At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the tally was computed.`),
    IsFinal: z.boolean().describe(`
        * * Field Name: IsFinal
        * * Display Name: Is Final
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True for the tally of record; earlier recomputations stay for audit with IsFinal false.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Contest: z.string().nullable().describe(`
        * * Field Name: Contest
        * * Display Name: Contest Name
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingContestResultEntityType = z.infer<typeof mjBizAppsVotingContestResultSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Contest Running Tallies
 */
export const mjBizAppsVotingContestRunningTallySchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newid()`),
    ContestID: z.string().describe(`
        * * Field Name: ContestID
        * * Display Name: Contest
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contests (vwContests.ID)
        * * Description: The contest.`),
    ContestOptionID: z.string().nullable().describe(`
        * * Field Name: ContestOptionID
        * * Display Name: Contest Option
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contest Options (vwContestOptions.ID)
        * * Description: The option counted; NULL is the row counting abstentions.`),
    VoteCount: z.number().describe(`
        * * Field Name: VoteCount
        * * Display Name: Vote Count
        * * SQL Data Type: decimal(18, 6)
        * * Default Value: 0
        * * Description: Weighted votes so far (first preferences for ranked contests).`),
    Contest: z.string().nullable().describe(`
        * * Field Name: Contest
        * * Display Name: Contest Name
        * * SQL Data Type: nvarchar(500)`),
    ContestOption: z.string().nullable().describe(`
        * * Field Name: ContestOption
        * * Display Name: Contest Option
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingContestRunningTallyEntityType = z.infer<typeof mjBizAppsVotingContestRunningTallySchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Contests
 */
export const mjBizAppsVotingContestSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election this contest is on.`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(500)
        * * Description: The contest as shown on the ballot (the motion text, the office title or the question).`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Supporting text shown with the contest (full motion text, the amendment, the question's explanation).`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Position of the contest on the ballot.`),
    Kind: z.union([z.literal('Amendment'), z.literal('Motion'), z.literal('Office'), z.literal('Question'), z.literal('StandardsItem')]).describe(`
        * * Field Name: Kind
        * * Display Name: Kind
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Amendment
    *   * Motion
    *   * Office
    *   * Question
    *   * StandardsItem
        * * Description: Motion, Office, Question, Amendment or StandardsItem.`),
    Seats: z.number().describe(`
        * * Field Name: Seats
        * * Display Name: Seats
        * * SQL Data Type: int
        * * Default Value: 1
        * * Description: Number of options that can win (seats to fill). 1 for motions and single-seat offices.`),
    TallyMethodID: z.string().describe(`
        * * Field Name: TallyMethodID
        * * Display Name: Tally Method
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Tally Methods (vwTallyMethods.ID)
        * * Description: The counting rule for this contest.`),
    Threshold: z.union([z.literal('Custom'), z.literal('Majority'), z.literal('None'), z.literal('ThreeFifths'), z.literal('ThreeQuarters'), z.literal('TwoThirds'), z.literal('Unanimous')]).describe(`
        * * Field Name: Threshold
        * * Display Name: Threshold
        * * SQL Data Type: nvarchar(20)
        * * Default Value: None
    * * Value List Type: List
    * * Possible Values 
    *   * Custom
    *   * Majority
    *   * None
    *   * ThreeFifths
    *   * ThreeQuarters
    *   * TwoThirds
    *   * Unanimous
        * * Description: Share required to pass or win: None (most votes), Majority, ThreeFifths, TwoThirds, ThreeQuarters, Unanimous or Custom.`),
    CustomThreshold: z.number().nullable().describe(`
        * * Field Name: CustomThreshold
        * * Display Name: Custom Threshold
        * * SQL Data Type: decimal(7, 6)
        * * Description: The required share as a fraction between 0 and 1 when Threshold is Custom; NULL otherwise.`),
    ThresholdBasis: z.union([z.literal('Eligible'), z.literal('VotesCast')]).describe(`
        * * Field Name: ThresholdBasis
        * * Display Name: Threshold Basis
        * * SQL Data Type: nvarchar(20)
        * * Default Value: VotesCast
    * * Value List Type: List
    * * Possible Values 
    *   * Eligible
    *   * VotesCast
        * * Description: Whether the threshold is measured against votes cast (abstentions excluded) or against all eligible voters.`),
    AllowAbstain: z.boolean().describe(`
        * * Field Name: AllowAbstain
        * * Display Name: Allow Abstain
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: True when the ballot offers an explicit abstention. Abstentions count toward participation and quorum, never toward the threshold numerator.`),
    AllowWriteIn: z.boolean().describe(`
        * * Field Name: AllowWriteIn
        * * Display Name: Allow Write-In
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when voters may write in an option.`),
    MinSelections: z.number().describe(`
        * * Field Name: MinSelections
        * * Display Name: Minimum Selections
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Fewest options a voter must select (0 allows a blank contest).`),
    MaxSelections: z.number().nullable().describe(`
        * * Field Name: MaxSelections
        * * Display Name: Maximum Selections
        * * SQL Data Type: int
        * * Description: Most options a voter may select or rank. NULL means the number of seats (or every option for approval and ranked methods).`),
    VotingClassFilter: z.string().nullable().describe(`
        * * Field Name: VotingClassFilter
        * * Display Name: Voting Class Filter
        * * SQL Data Type: nvarchar(100)
        * * Description: When set, only voters in this voting class see and vote in the contest (for example seats elected by one class of member).`),
    TieBreakMethod: z.union([z.literal('Administrator'), z.literal('Lot')]).describe(`
        * * Field Name: TieBreakMethod
        * * Display Name: Tie Break Method
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Lot
    * * Value List Type: List
    * * Possible Values 
    *   * Administrator
    *   * Lot
        * * Description: Lot (deterministic draw from a recorded seed) or Administrator (decided and recorded by an administrator).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    TallyMethod: z.string().nullable().describe(`
        * * Field Name: TallyMethod
        * * Display Name: Tally Method Name
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsVotingContestEntityType = z.infer<typeof mjBizAppsVotingContestSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Election Anchors
 */
export const mjBizAppsVotingElectionAnchorSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    EntityID: z.string().describe(`
        * * Field Name: EntityID
        * * Display Name: Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: The MJ entity of the anchored record.`),
    RecordID: z.string().describe(`
        * * Field Name: RecordID
        * * Display Name: Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: Primary key value of the anchored record (concatenated key format for composite keys).`),
    Role: z.string().describe(`
        * * Field Name: Role
        * * Display Name: Role
        * * SQL Data Type: nvarchar(50)
        * * Default Value: Subject
        * * Description: How the record relates to the election (for example Subject, Meeting, Space, Project).`),
    IsPrimary: z.boolean().describe(`
        * * Field Name: IsPrimary
        * * Display Name: Is Primary
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True for the one anchor that represents the election's home; at most one per election.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Display order of the anchors.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    RecordUUID: z.string().nullable().describe(`
        * * Field Name: RecordUUID
        * * Display Name: Record UUID
        * * SQL Data Type: uniqueidentifier`),
    Election: z.string().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    Entity: z.string().describe(`
        * * Field Name: Entity
        * * Display Name: Entity Name
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingElectionAnchorEntityType = z.infer<typeof mjBizAppsVotingElectionAnchorSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Election Audit Events
 */
export const mjBizAppsVotingElectionAuditEventSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    EventType: z.string().describe(`
        * * Field Name: EventType
        * * Display Name: Event Type
        * * SQL Data Type: nvarchar(100)
        * * Description: What happened (for example StatusChanged, RollFrozen, RollAmended, VoterChallenged, CredentialsIssued, ResultsViewed, Tallied, Certified).`),
    ActorUserID: z.string().nullable().describe(`
        * * Field Name: ActorUserID
        * * Display Name: Actor User
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: The user who acted; NULL for scheduled and system actions.`),
    OccurredAt: z.date().describe(`
        * * Field Name: OccurredAt
        * * Display Name: Occurred At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When it happened.`),
    Details: z.string().nullable().describe(`
        * * Field Name: Details
        * * Display Name: Event Details
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON detail of the event. Never ballot content, never a voter's choice.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    ActorUser: z.string().nullable().describe(`
        * * Field Name: ActorUser
        * * Display Name: Actor User Name
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsVotingElectionAuditEventEntityType = z.infer<typeof mjBizAppsVotingElectionAuditEventSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Election Certifications
 */
export const mjBizAppsVotingElectionCertificationSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election certified.`),
    Status: z.union([z.literal('Certified'), z.literal('Draft'), z.literal('Revoked')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Draft
    * * Value List Type: List
    * * Possible Values 
    *   * Certified
    *   * Draft
    *   * Revoked
        * * Description: Draft (awaiting signatures), Certified or Revoked.`),
    CertifiedAt: z.date().nullable().describe(`
        * * Field Name: CertifiedAt
        * * Display Name: Certified At
        * * SQL Data Type: datetimeoffset
        * * Description: When the final required signature was recorded.`),
    ReportFileID: z.string().nullable().describe(`
        * * Field Name: ReportFileID
        * * Display Name: Report File ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Files (vwFiles.ID)
        * * Description: The certification report document.`),
    RollHash: z.string().nullable().describe(`
        * * Field Name: RollHash
        * * Display Name: Roll Hash
        * * SQL Data Type: nvarchar(128)
        * * Description: Hash of the frozen roll the election ran against.`),
    BallotSetHash: z.string().nullable().describe(`
        * * Field Name: BallotSetHash
        * * Display Name: Ballot Set Hash
        * * SQL Data Type: nvarchar(128)
        * * Description: Hash of the counted ballot set, so a recount can prove it used the same ballots.`),
    ResultsTimingDisclosure: z.string().nullable().describe(`
        * * Field Name: ResultsTimingDisclosure
        * * Display Name: Results Timing Disclosure
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Statement of the results timing and audience that applied, required on the certification when results were visible before close.`),
    Notes: z.string().nullable().describe(`
        * * Field Name: Notes
        * * Display Name: Notes
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Certifier notes.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    ReportFile: z.string().nullable().describe(`
        * * Field Name: ReportFile
        * * Display Name: Report File Name
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingElectionCertificationEntityType = z.infer<typeof mjBizAppsVotingElectionCertificationSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Election Certifiers
 */
export const mjBizAppsVotingElectionCertifierSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionCertificationID: z.string().describe(`
        * * Field Name: ElectionCertificationID
        * * Display Name: Election Certification
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Election Certifications (vwElectionCertifications.ID)
        * * Description: The certification.`),
    PersonID: z.string().describe(`
        * * Field Name: PersonID
        * * Display Name: Person
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The certifier.`),
    Role: z.string().nullable().describe(`
        * * Field Name: Role
        * * Display Name: Role
        * * SQL Data Type: nvarchar(100)
        * * Description: The capacity in which they sign (for example Inspector of Elections, Corporate Secretary).`),
    SignedAt: z.date().nullable().describe(`
        * * Field Name: SignedAt
        * * Display Name: Signed At
        * * SQL Data Type: datetimeoffset
        * * Description: When they signed; NULL while pending.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Person: z.string().describe(`
        * * Field Name: Person
        * * Display Name: Person
        * * SQL Data Type: nvarchar(250)`),
});

export type mjBizAppsVotingElectionCertifierEntityType = z.infer<typeof mjBizAppsVotingElectionCertifierSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Election Trustees
 */
export const mjBizAppsVotingElectionTrusteeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    TrusteePersonID: z.string().describe(`
        * * Field Name: TrusteePersonID
        * * Display Name: Trustee Person
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The trustee.`),
    ShareIndex: z.number().describe(`
        * * Field Name: ShareIndex
        * * Display Name: Share Index
        * * SQL Data Type: int
        * * Description: The trustee's share number in the k-of-n scheme (1-based).`),
    Status: z.union([z.literal('Invited'), z.literal('KeyCommitted'), z.literal('Removed'), z.literal('ShareSubmitted')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Invited
    * * Value List Type: List
    * * Possible Values 
    *   * Invited
    *   * KeyCommitted
    *   * Removed
    *   * ShareSubmitted
        * * Description: Invited, KeyCommitted (public share and commitment recorded), ShareSubmitted (took part in the tally ceremony) or Removed.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    TrusteePerson: z.string().nullable().describe(`
        * * Field Name: TrusteePerson
        * * Display Name: Trustee Name
        * * SQL Data Type: nvarchar(250)`),
});

export type mjBizAppsVotingElectionTrusteeEntityType = z.infer<typeof mjBizAppsVotingElectionTrusteeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Election Types
 */
export const mjBizAppsVotingElectionTypeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: Display name of the election type.`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(50)
        * * Description: Stable machine code for the type (for example motion, board-election). Callers create elections by this code; it never changes once published.`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: What this type is for and how it behaves.`),
    ServerDriverClass: z.string().nullable().describe(`
        * * Field Name: ServerDriverClass
        * * Display Name: Server Driver Class
        * * SQL Data Type: nvarchar(255)
        * * Description: ClassFactory key of the server driver registered under BaseElectionTypeServerDriver. NULL uses the base driver. A type naming a driver that is not registered refuses writes to its elections.`),
    UIDriverClass: z.string().nullable().describe(`
        * * Field Name: UIDriverClass
        * * Display Name: UI Driver Class
        * * SQL Data Type: nvarchar(255)
        * * Description: ClassFactory key of the UI driver registered under BaseElectionTypeUIDriver. NULL uses the base driver.`),
    ElectionExtensionEntityID: z.string().nullable().describe(`
        * * Field Name: ElectionExtensionEntityID
        * * Display Name: Election Extension Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: Optional MJ entity that is a disjoint IS-A child of Election and that every election of this type has, for the type's own typed fields and form (for example Standards Ballot Elections).`),
    IconClass: z.string().nullable().describe(`
        * * Field Name: IconClass
        * * Display Name: Icon Class
        * * SQL Data Type: nvarchar(100)
        * * Description: Font Awesome icon class shown for the type in the admin UI.`),
    Configuration: z.string().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON (IElectionTypeConfiguration): the type's defaults (secrecy mode, assurance tier, results timing and audience, allowed contest kinds and sign-in methods, governing-document citation, notice period, paper option) and which keys an election may override.`),
    Status: z.union([z.literal('Active'), z.literal('Disabled')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Disabled
        * * Description: Active types can be chosen for new elections; Disabled types keep their existing elections but cannot start new ones.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    ElectionExtensionEntity: z.string().nullable().describe(`
        * * Field Name: ElectionExtensionEntity
        * * Display Name: Election Extension Entity
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingElectionTypeEntityType = z.infer<typeof mjBizAppsVotingElectionTypeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Elections
 */
export const mjBizAppsVotingElectionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(255)
        * * Description: Display name of the election (for example '2027 Board of Directors Election' or 'Approve the 2027 budget').`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Notice text and background shown to administrators and voters.`),
    ElectionTypeID: z.string().describe(`
        * * Field Name: ElectionTypeID
        * * Display Name: Election Type
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Election Types (vwElectionTypes.ID)
        * * Description: The election type, which supplies drivers, the optional extension entity and default configuration.`),
    Status: z.union([z.literal('Cancelled'), z.literal('Certified'), z.literal('Closed'), z.literal('Draft'), z.literal('Nominations'), z.literal('Open'), z.literal('Ready'), z.literal('Tallied')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Draft
    * * Value List Type: List
    * * Possible Values 
    *   * Cancelled
    *   * Certified
    *   * Closed
    *   * Draft
    *   * Nominations
    *   * Open
    *   * Ready
    *   * Tallied
        * * Description: Lifecycle state: Draft -> Nominations -> Ready -> Open -> Closed -> Tallied -> Certified, or Cancelled at any point before certification. Moves only along this state machine; enforced by the entity server class.`),
    SecrecyMode: z.union([z.literal('Confidential'), z.literal('Open'), z.literal('Secret')]).describe(`
        * * Field Name: SecrecyMode
        * * Display Name: Secrecy Mode
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Secret
    * * Value List Type: List
    * * Possible Values 
    *   * Confidential
    *   * Open
    *   * Secret
        * * Description: Open (roll call: each vote linked to the voter and visible per policy), Confidential (linked to the voter but sealed until close) or Secret (poll book and ballot box unlinkable).`),
    AssuranceTier: z.union([z.literal('HighAssurance'), z.literal('Standard'), z.literal('Verifiable')]).describe(`
        * * Field Name: AssuranceTier
        * * Display Name: Assurance Tier
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Standard
    * * Value List Type: List
    * * Possible Values 
    *   * HighAssurance
    *   * Standard
    *   * Verifiable
        * * Description: Standard (tier A: field encryption at rest and access isolation), HighAssurance (tier B: selections encrypted under an election key split among trustees) or Verifiable (tier C: ElectionGuard).`),
    EligibilitySourceTypeID: z.string().nullable().describe(`
        * * Field Name: EligibilitySourceTypeID
        * * Display Name: Eligibility Source Type
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Eligibility Source Types (vwEligibilitySourceTypes.ID)
        * * Description: Where the voter roll comes from. NULL until the administrator chooses a source.`),
    EligibilitySourceSettings: z.string().nullable().describe(`
        * * Field Name: EligibilitySourceSettings
        * * Display Name: Eligibility Source Settings
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON settings for the eligibility source driver (for example the committee, space or entity query to read).`),
    RecordDate: z.date().nullable().describe(`
        * * Field Name: RecordDate
        * * Display Name: Record Date
        * * SQL Data Type: datetimeoffset
        * * Description: The date and time as of which eligibility is determined; the roll is frozen against it.`),
    TimeZone: z.string().describe(`
        * * Field Name: TimeZone
        * * Display Name: Time Zone
        * * SQL Data Type: nvarchar(64)
        * * Default Value: UTC
        * * Description: IANA time zone used to present the schedule to voters and administrators.`),
    NominationsOpenAt: z.date().nullable().describe(`
        * * Field Name: NominationsOpenAt
        * * Display Name: Nominations Open At
        * * SQL Data Type: datetimeoffset
        * * Description: When nominations open, if the election takes nominations.`),
    NominationsCloseAt: z.date().nullable().describe(`
        * * Field Name: NominationsCloseAt
        * * Display Name: Nominations Close At
        * * SQL Data Type: datetimeoffset
        * * Description: When nominations close.`),
    OpensAt: z.date().nullable().describe(`
        * * Field Name: OpensAt
        * * Display Name: Opens At
        * * SQL Data Type: datetimeoffset
        * * Description: When voting opens.`),
    ClosesAt: z.date().nullable().describe(`
        * * Field Name: ClosesAt
        * * Display Name: Closes At
        * * SQL Data Type: datetimeoffset
        * * Description: When voting closes.`),
    ProxyDeadline: z.date().nullable().describe(`
        * * Field Name: ProxyDeadline
        * * Display Name: Proxy Deadline
        * * SQL Data Type: datetimeoffset
        * * Description: Latest time a proxy designation is accepted. NULL means proxies are not accepted.`),
    ChallengeWindowEndsAt: z.date().nullable().describe(`
        * * Field Name: ChallengeWindowEndsAt
        * * Display Name: Challenge Window Ends At
        * * SQL Data Type: datetimeoffset
        * * Description: End of the post-tally challenge window; certification waits for it.`),
    AllowRevote: z.boolean().describe(`
        * * Field Name: AllowRevote
        * * Display Name: Allow Revote
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: When true a voter may replace their ballot until close. Only Open and Confidential elections may allow it; a Secret ballot is final.`),
    ResultsTiming: z.union([z.literal('AdministratorsOnly'), z.literal('AfterClose'), z.literal('AfterVoting'), z.literal('Live')]).describe(`
        * * Field Name: ResultsTiming
        * * Display Name: Results Timing
        * * SQL Data Type: nvarchar(20)
        * * Default Value: AfterClose
    * * Value List Type: List
    * * Possible Values 
    *   * AdministratorsOnly
    *   * AfterClose
    *   * AfterVoting
    *   * Live
        * * Description: When results are visible: AfterClose (default; turnout only while open), AfterVoting (each voter after casting), Live (results audience throughout) or AdministratorsOnly (audited monitoring). Running results are a tier A feature.`),
    ResultsAudience: z.union([z.literal('Administrators'), z.literal('Eligible'), z.literal('HostMembers'), z.literal('Public'), z.literal('Voters')]).describe(`
        * * Field Name: ResultsAudience
        * * Display Name: Results Audience
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Voters
    * * Value List Type: List
    * * Possible Values 
    *   * Administrators
    *   * Eligible
    *   * HostMembers
    *   * Public
    *   * Voters
        * * Description: Who may see results: Voters, Eligible, HostMembers, Public or Administrators.`),
    ResultsMinCast: z.number().describe(`
        * * Field Name: ResultsMinCast
        * * Display Name: Results Min Cast
        * * SQL Data Type: int
        * * Default Value: 5
        * * Description: Minimum number of ballots cast before running (in-progress) results are shown to non-administrators. Final results, once tallied, are published to their audience regardless.`),
    WeightClassMinSize: z.number().describe(`
        * * Field Name: WeightClassMinSize
        * * Display Name: Weight Class Min Size
        * * SQL Data Type: int
        * * Default Value: 5
        * * Description: Minimum number of voters in a weight class before its tally is reported, so a unique weight cannot re-identify its voter.`),
    LiveRefreshEveryBallots: z.number().nullable().describe(`
        * * Field Name: LiveRefreshEveryBallots
        * * Display Name: Live Refresh Every Ballots
        * * SQL Data Type: int
        * * Description: For running results: publish a new snapshot only after this many further ballots.`),
    LiveRefreshMinMinutes: z.number().nullable().describe(`
        * * Field Name: LiveRefreshMinMinutes
        * * Display Name: Live Refresh Min Minutes
        * * SQL Data Type: int
        * * Description: For running results: publish snapshots no more often than every this many minutes.`),
    PublishPollBook: z.boolean().describe(`
        * * Field Name: PublishPollBook
        * * Display Name: Publish Poll Book
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: When true the poll book (who voted, never how) is visible to voters, as some bylaws require. Default private. Never shown to an audience that also sees running results unless the election is Open.`),
    RollFrozenAt: z.date().nullable().describe(`
        * * Field Name: RollFrozenAt
        * * Display Name: Roll Frozen At
        * * SQL Data Type: datetimeoffset
        * * Description: When the voter roll was frozen; after this only audited amendments change it.`),
    RollHash: z.string().nullable().describe(`
        * * Field Name: RollHash
        * * Display Name: Roll Hash
        * * SQL Data Type: nvarchar(128)
        * * Description: Hash of the frozen roll, recorded on the certification.`),
    TrusteeThreshold: z.number().nullable().describe(`
        * * Field Name: TrusteeThreshold
        * * Display Name: Trustee Threshold
        * * SQL Data Type: int
        * * Description: Tier B: the number of trustee key shares (k of n) required to decrypt.`),
    ElectionPublicKey: z.string().nullable().describe(`
        * * Field Name: ElectionPublicKey
        * * Display Name: Election Public Key
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Tier B/C: the election public key ballots are encrypted under. The private key is never stored.`),
    Configuration: z.string().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON overrides of the election type's configuration, limited to the keys the type allows (quorum, tie-break policy, reminders, languages, inspectors, independent administrator).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    ElectionType: z.string().nullable().describe(`
        * * Field Name: ElectionType
        * * Display Name: Election Type Name
        * * SQL Data Type: nvarchar(100)`),
    EligibilitySourceType: z.string().nullable().describe(`
        * * Field Name: EligibilitySourceType
        * * Display Name: Eligibility Source Type Name
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsVotingElectionEntityType = z.infer<typeof mjBizAppsVotingElectionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Eligibility Source Types
 */
export const mjBizAppsVotingEligibilitySourceTypeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: Display name of the roll source.`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(50)
        * * Description: Stable machine code for the source (for example entity-query, csv).`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: What the source reads and how it decides voting class and weight.`),
    DriverClass: z.string().describe(`
        * * Field Name: DriverClass
        * * Display Name: Driver Class
        * * SQL Data Type: nvarchar(255)
        * * Description: ClassFactory key of the BaseEligibilitySource implementation.`),
    Configuration: z.string().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON describing the settings an election must supply for this source (the settings themselves live on the election).`),
    Status: z.union([z.literal('Active'), z.literal('Disabled')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Disabled
        * * Description: Active sources can be chosen for new elections; Disabled sources cannot.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
});

export type mjBizAppsVotingEligibilitySourceTypeEntityType = z.infer<typeof mjBizAppsVotingEligibilitySourceTypeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Eligible Voters
 */
export const mjBizAppsVotingEligibleVoterSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    PersonID: z.string().describe(`
        * * Field Name: PersonID
        * * Display Name: Person
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The voter. For an organizational voter this is the designated voting representative.`),
    RepresentingOrganizationID: z.string().nullable().describe(`
        * * Field Name: RepresentingOrganizationID
        * * Display Name: Representing Organization
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: Organizations (vwOrganizations.ID)
        * * Description: The organization this entry votes for, when the voter is an organization's representative.`),
    VotingClass: z.string().nullable().describe(`
        * * Field Name: VotingClass
        * * Display Name: Voting Class
        * * SQL Data Type: nvarchar(100)
        * * Description: The voter's class, for contests limited to one class and for per-class reporting.`),
    Weight: z.number().describe(`
        * * Field Name: Weight
        * * Display Name: Weight
        * * SQL Data Type: decimal(18, 6)
        * * Default Value: 1
        * * Description: Vote weight (1 for one-person-one-vote). Never copied onto the ballot; tallies use weight classes.`),
    SourceKey: z.string().nullable().describe(`
        * * Field Name: SourceKey
        * * Display Name: Source Key
        * * SQL Data Type: nvarchar(255)
        * * Description: The voter's identifier in the source system (member number, employee ID, unit number), used to match host assertions and second factors.`),
    Status: z.union([z.literal('Challenged'), z.literal('Eligible'), z.literal('Removed')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Eligible
    * * Value List Type: List
    * * Possible Values 
    *   * Challenged
    *   * Eligible
    *   * Removed
        * * Description: Eligible, Challenged (awaiting a decision) or Removed.`),
    StatusReason: z.string().nullable().describe(`
        * * Field Name: StatusReason
        * * Display Name: Status Reason
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Why the entry was challenged or removed.`),
    AddedAfterFreeze: z.boolean().describe(`
        * * Field Name: AddedAfterFreeze
        * * Display Name: Added After Freeze
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when the entry was added by an audited amendment after the roll was frozen.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    Person: z.string().nullable().describe(`
        * * Field Name: Person
        * * Display Name: Person Name
        * * SQL Data Type: nvarchar(250)`),
    RepresentingOrganization: z.string().nullable().describe(`
        * * Field Name: RepresentingOrganization
        * * Display Name: Representing Organization Name
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingEligibleVoterEntityType = z.infer<typeof mjBizAppsVotingEligibleVoterSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Nomination Endorsements
 */
export const mjBizAppsVotingNominationEndorsementSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    NominationID: z.string().describe(`
        * * Field Name: NominationID
        * * Display Name: Nomination
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Nominations (vwNominations.ID)
        * * Description: The nomination endorsed.`),
    EndorserPersonID: z.string().describe(`
        * * Field Name: EndorserPersonID
        * * Display Name: Endorser Person ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The person endorsing (signing the petition).`),
    EndorsedAt: z.date().describe(`
        * * Field Name: EndorsedAt
        * * Display Name: Endorsed At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the endorsement was given.`),
    Status: z.union([z.literal('Invalid'), z.literal('Valid'), z.literal('Withdrawn')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Valid
    * * Value List Type: List
    * * Possible Values 
    *   * Invalid
    *   * Valid
    *   * Withdrawn
        * * Description: Valid, Invalid (failed an eligibility check) or Withdrawn.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    EndorserPerson: z.string().nullable().describe(`
        * * Field Name: EndorserPerson
        * * Display Name: Endorser Person
        * * SQL Data Type: nvarchar(250)`),
});

export type mjBizAppsVotingNominationEndorsementEntityType = z.infer<typeof mjBizAppsVotingNominationEndorsementSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Nominations
 */
export const mjBizAppsVotingNominationSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ContestID: z.string().describe(`
        * * Field Name: ContestID
        * * Display Name: Contest
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contests (vwContests.ID)
        * * Description: The office contest the person is nominated for.`),
    NomineePersonID: z.string().describe(`
        * * Field Name: NomineePersonID
        * * Display Name: Nominee Person
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The person nominated.`),
    NominatedByPersonID: z.string().nullable().describe(`
        * * Field Name: NominatedByPersonID
        * * Display Name: Nominated By Person
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: Who made the nomination; NULL for a self-nomination or a committee slate.`),
    Status: z.union([z.literal('Accepted'), z.literal('Approved'), z.literal('Declined'), z.literal('Rejected'), z.literal('Submitted'), z.literal('Withdrawn')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Submitted
    * * Value List Type: List
    * * Possible Values 
    *   * Accepted
    *   * Approved
    *   * Declined
    *   * Rejected
    *   * Submitted
    *   * Withdrawn
        * * Description: Submitted, Accepted (by the nominee), Declined (by the nominee), Approved (onto the ballot), Rejected or Withdrawn.`),
    Statement: z.string().nullable().describe(`
        * * Field Name: Statement
        * * Display Name: Statement
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The nominee's statement of candidacy.`),
    SubmittedAt: z.date().describe(`
        * * Field Name: SubmittedAt
        * * Display Name: Submitted At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the nomination was submitted.`),
    DecidedAt: z.date().nullable().describe(`
        * * Field Name: DecidedAt
        * * Display Name: Decided At
        * * SQL Data Type: datetimeoffset
        * * Description: When the nomination was approved or rejected.`),
    DecisionNotes: z.string().nullable().describe(`
        * * Field Name: DecisionNotes
        * * Display Name: Decision Notes
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Reason recorded with the approval or rejection.`),
    ContestOptionID: z.string().nullable().describe(`
        * * Field Name: ContestOptionID
        * * Display Name: Contest Option
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Contest Options (vwContestOptions.ID)
        * * Description: The ballot option created when the nomination was approved.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Contest: z.string().nullable().describe(`
        * * Field Name: Contest
        * * Display Name: Contest
        * * SQL Data Type: nvarchar(500)`),
    NomineePerson: z.string().nullable().describe(`
        * * Field Name: NomineePerson
        * * Display Name: Nominee Person
        * * SQL Data Type: nvarchar(250)`),
    NominatedByPerson: z.string().nullable().describe(`
        * * Field Name: NominatedByPerson
        * * Display Name: Nominated By Person
        * * SQL Data Type: nvarchar(250)`),
    ContestOption: z.string().nullable().describe(`
        * * Field Name: ContestOption
        * * Display Name: Contest Option
        * * SQL Data Type: nvarchar(500)`),
});

export type mjBizAppsVotingNominationEntityType = z.infer<typeof mjBizAppsVotingNominationSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Participations
 */
export const mjBizAppsVotingParticipationSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    EligibleVoterID: z.string().describe(`
        * * Field Name: EligibleVoterID
        * * Display Name: Eligible Voter
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Eligible Voters (vwEligibleVoters.ID)
        * * Description: The roll entry that voted.`),
    CastAt: z.date().describe(`
        * * Field Name: CastAt
        * * Display Name: Cast At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the ballot was cast (or entered, for paper and proxy ballots).`),
    Channel: z.union([z.literal('InPerson'), z.literal('Online'), z.literal('Paper'), z.literal('Proxy')]).describe(`
        * * Field Name: Channel
        * * Display Name: Channel
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * InPerson
    *   * Online
    *   * Paper
    *   * Proxy
        * * Description: Online, Paper, Proxy or InPerson.`),
    VoterCredentialMethodID: z.string().nullable().describe(`
        * * Field Name: VoterCredentialMethodID
        * * Display Name: Voter Credential Method
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Voter Credential Methods (vwVoterCredentialMethods.ID)
        * * Description: For online ballots: the sign-in method used, so the certification can count participation by method.`),
    EnteredByUserID: z.string().nullable().describe(`
        * * Field Name: EnteredByUserID
        * * Display Name: Entered By User
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: For paper, proxy and in-person ballots: the staff user who entered it.`),
    ProxyDesignationID: z.string().nullable().describe(`
        * * Field Name: ProxyDesignationID
        * * Display Name: Proxy Designation
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Proxy Designations (vwProxyDesignations.ID)
        * * Description: For proxy ballots: the designation the proxy voted under.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
    VoterCredentialMethod: z.string().nullable().describe(`
        * * Field Name: VoterCredentialMethod
        * * Display Name: Voter Credential Method Name
        * * SQL Data Type: nvarchar(100)`),
    EnteredByUser: z.string().nullable().describe(`
        * * Field Name: EnteredByUser
        * * Display Name: Entered By User Name
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsVotingParticipationEntityType = z.infer<typeof mjBizAppsVotingParticipationSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Proxy Designations
 */
export const mjBizAppsVotingProxyDesignationSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    GrantorEligibleVoterID: z.string().describe(`
        * * Field Name: GrantorEligibleVoterID
        * * Display Name: Grantor Eligible Voter ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Eligible Voters (vwEligibleVoters.ID)
        * * Description: The roll entry granting the proxy.`),
    ProxyPersonID: z.string().describe(`
        * * Field Name: ProxyPersonID
        * * Display Name: Proxy Person ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The person who will vote on the grantor's behalf.`),
    Scope: z.union([z.literal('Directed'), z.literal('General')]).describe(`
        * * Field Name: Scope
        * * Display Name: Scope
        * * SQL Data Type: nvarchar(20)
        * * Default Value: General
    * * Value List Type: List
    * * Possible Values 
    *   * Directed
    *   * General
        * * Description: General (the proxy decides) or Directed (the grantor's instructions bind the proxy).`),
    Instructions: z.string().nullable().describe(`
        * * Field Name: Instructions
        * * Display Name: Instructions
        * * SQL Data Type: nvarchar(MAX)
        * * Description: For a directed proxy: the grantor's voting instructions.`),
    ReceivedAt: z.date().describe(`
        * * Field Name: ReceivedAt
        * * Display Name: Received At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the designation was received; must be on or before the election's proxy deadline.`),
    Status: z.union([z.literal('Accepted'), z.literal('Pending'), z.literal('Rejected'), z.literal('Revoked'), z.literal('Used')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Pending
    * * Value List Type: List
    * * Possible Values 
    *   * Accepted
    *   * Pending
    *   * Rejected
    *   * Revoked
    *   * Used
        * * Description: Pending, Accepted, Rejected, Revoked or Used (a ballot was cast under it).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().nullable().describe(`
        * * Field Name: Election
        * * Display Name: Election
        * * SQL Data Type: nvarchar(255)`),
    ProxyPerson: z.string().nullable().describe(`
        * * Field Name: ProxyPerson
        * * Display Name: Proxy Person
        * * SQL Data Type: nvarchar(250)`),
});

export type mjBizAppsVotingProxyDesignationEntityType = z.infer<typeof mjBizAppsVotingProxyDesignationSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Result Snapshots
 */
export const mjBizAppsVotingResultSnapshotSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionID: z.string().describe(`
        * * Field Name: ElectionID
        * * Display Name: Election
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: The election.`),
    SnapshotAt: z.date().describe(`
        * * Field Name: SnapshotAt
        * * Display Name: Snapshot At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the snapshot was taken.`),
    BallotCount: z.number().describe(`
        * * Field Name: BallotCount
        * * Display Name: Ballot Count
        * * SQL Data Type: int
        * * Description: Ballots included in the snapshot.`),
    Results: z.string().describe(`
        * * Field Name: Results
        * * Display Name: Results Data
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON of per-contest, per-option totals as published (threshold and weight-class suppression already applied).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Election: z.string().describe(`
        * * Field Name: Election
        * * Display Name: Election Name
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingResultSnapshotEntityType = z.infer<typeof mjBizAppsVotingResultSnapshotSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Standards Ballot Elections
 */
export const mjBizAppsVotingStandardsBallotElectionSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)`),
    DocumentTitle: z.string().describe(`
        * * Field Name: DocumentTitle
        * * Display Name: Document Title
        * * SQL Data Type: nvarchar(500)
        * * Description: Title of the draft standard or document being balloted.`),
    DocumentVersion: z.string().nullable().describe(`
        * * Field Name: DocumentVersion
        * * Display Name: Document Version
        * * SQL Data Type: nvarchar(50)
        * * Description: Version or draft number of the document.`),
    DocumentFileID: z.string().nullable().describe(`
        * * Field Name: DocumentFileID
        * * Display Name: Document File ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Files (vwFiles.ID)
        * * Description: The document balloted.`),
    RecirculationRound: z.number().describe(`
        * * Field Name: RecirculationRound
        * * Display Name: Recirculation Round
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: 0 for the initial ballot; incremented for each recirculation after comment resolution.`),
    PriorElectionID: z.string().nullable().describe(`
        * * Field Name: PriorElectionID
        * * Display Name: Prior Election ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Elections (vwElections.ID)
        * * Description: For a recirculation: the previous ballot on the same document.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(255)`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)`),
    ElectionTypeID: z.string().describe(`
        * * Field Name: ElectionTypeID
        * * Display Name: Election Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Election Types (vwElectionTypes.ID)`),
    Status: z.string().describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)`),
    SecrecyMode: z.string().describe(`
        * * Field Name: SecrecyMode
        * * Display Name: Secrecy Mode
        * * SQL Data Type: nvarchar(20)`),
    AssuranceTier: z.string().describe(`
        * * Field Name: AssuranceTier
        * * Display Name: Assurance Tier
        * * SQL Data Type: nvarchar(20)`),
    EligibilitySourceTypeID: z.string().nullable().describe(`
        * * Field Name: EligibilitySourceTypeID
        * * Display Name: Eligibility Source Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Eligibility Source Types (vwEligibilitySourceTypes.ID)`),
    EligibilitySourceSettings: z.string().nullable().describe(`
        * * Field Name: EligibilitySourceSettings
        * * Display Name: Eligibility Source Settings
        * * SQL Data Type: nvarchar(MAX)`),
    RecordDate: z.date().nullable().describe(`
        * * Field Name: RecordDate
        * * Display Name: Record Date
        * * SQL Data Type: datetimeoffset`),
    TimeZone: z.string().describe(`
        * * Field Name: TimeZone
        * * Display Name: Time Zone
        * * SQL Data Type: nvarchar(64)`),
    NominationsOpenAt: z.date().nullable().describe(`
        * * Field Name: NominationsOpenAt
        * * Display Name: Nominations Open At
        * * SQL Data Type: datetimeoffset`),
    NominationsCloseAt: z.date().nullable().describe(`
        * * Field Name: NominationsCloseAt
        * * Display Name: Nominations Close At
        * * SQL Data Type: datetimeoffset`),
    OpensAt: z.date().nullable().describe(`
        * * Field Name: OpensAt
        * * Display Name: Opens At
        * * SQL Data Type: datetimeoffset`),
    ClosesAt: z.date().nullable().describe(`
        * * Field Name: ClosesAt
        * * Display Name: Closes At
        * * SQL Data Type: datetimeoffset`),
    ProxyDeadline: z.date().nullable().describe(`
        * * Field Name: ProxyDeadline
        * * Display Name: Proxy Deadline
        * * SQL Data Type: datetimeoffset`),
    ChallengeWindowEndsAt: z.date().nullable().describe(`
        * * Field Name: ChallengeWindowEndsAt
        * * Display Name: Challenge Window Ends At
        * * SQL Data Type: datetimeoffset`),
    AllowRevote: z.boolean().describe(`
        * * Field Name: AllowRevote
        * * Display Name: Allow Revote
        * * SQL Data Type: bit`),
    ResultsTiming: z.string().describe(`
        * * Field Name: ResultsTiming
        * * Display Name: Results Timing
        * * SQL Data Type: nvarchar(20)`),
    ResultsAudience: z.string().describe(`
        * * Field Name: ResultsAudience
        * * Display Name: Results Audience
        * * SQL Data Type: nvarchar(20)`),
    ResultsMinCast: z.number().describe(`
        * * Field Name: ResultsMinCast
        * * Display Name: Results Min Cast
        * * SQL Data Type: int`),
    WeightClassMinSize: z.number().describe(`
        * * Field Name: WeightClassMinSize
        * * Display Name: Weight Class Min Size
        * * SQL Data Type: int`),
    LiveRefreshEveryBallots: z.number().nullable().describe(`
        * * Field Name: LiveRefreshEveryBallots
        * * Display Name: Live Refresh Every Ballots
        * * SQL Data Type: int`),
    LiveRefreshMinMinutes: z.number().nullable().describe(`
        * * Field Name: LiveRefreshMinMinutes
        * * Display Name: Live Refresh Min Minutes
        * * SQL Data Type: int`),
    PublishPollBook: z.boolean().describe(`
        * * Field Name: PublishPollBook
        * * Display Name: Publish Poll Book
        * * SQL Data Type: bit`),
    RollFrozenAt: z.date().nullable().describe(`
        * * Field Name: RollFrozenAt
        * * Display Name: Roll Frozen At
        * * SQL Data Type: datetimeoffset`),
    RollHash: z.string().nullable().describe(`
        * * Field Name: RollHash
        * * Display Name: Roll Hash
        * * SQL Data Type: nvarchar(128)`),
    TrusteeThreshold: z.number().nullable().describe(`
        * * Field Name: TrusteeThreshold
        * * Display Name: Trustee Threshold
        * * SQL Data Type: int`),
    ElectionPublicKey: z.string().nullable().describe(`
        * * Field Name: ElectionPublicKey
        * * Display Name: Election Public Key
        * * SQL Data Type: nvarchar(MAX)`),
    Configuration: z.string().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)`),
    DocumentFile: z.string().nullable().describe(`
        * * Field Name: DocumentFile
        * * Display Name: Document File
        * * SQL Data Type: nvarchar(500)`),
    PriorElection: z.string().nullable().describe(`
        * * Field Name: PriorElection
        * * Display Name: Prior Election
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsVotingStandardsBallotElectionEntityType = z.infer<typeof mjBizAppsVotingStandardsBallotElectionSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Tally Methods
 */
export const mjBizAppsVotingTallyMethodSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: Display name of the counting rule.`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(50)
        * * Description: Stable machine code for the method (for example plurality, majority, irv).`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: How the method counts, including the exact variant (an STV row names its rule, such as Meek or Scottish STV, because variants give different results).`),
    DriverClass: z.string().describe(`
        * * Field Name: DriverClass
        * * Display Name: Driver Class
        * * SQL Data Type: nvarchar(255)
        * * Description: ClassFactory key of the BaseTallyMethod implementation.`),
    IsRanked: z.boolean().describe(`
        * * Field Name: IsRanked
        * * Display Name: Is Ranked
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when voters rank options (IRV, STV); ranked contests show first preferences only until close.`),
    SupportsMultipleSeats: z.boolean().describe(`
        * * Field Name: SupportsMultipleSeats
        * * Display Name: Supports Multiple Seats
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when the method can fill more than one seat in a contest.`),
    Configuration: z.string().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON of method-specific settings passed to the driver.`),
    Status: z.union([z.literal('Active'), z.literal('Disabled')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Disabled
        * * Description: Active methods can be chosen for new contests; Disabled methods cannot.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
});

export type mjBizAppsVotingTallyMethodEntityType = z.infer<typeof mjBizAppsVotingTallyMethodSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Trustee Key Commitments
 */
export const mjBizAppsVotingTrusteeKeyCommitmentSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ElectionTrusteeID: z.string().describe(`
        * * Field Name: ElectionTrusteeID
        * * Display Name: Election Trustee
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Election Trustees (vwElectionTrustees.ID)
        * * Description: The trustee.`),
    PublicShare: z.string().describe(`
        * * Field Name: PublicShare
        * * Display Name: Public Share
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The trustee's public key share.`),
    Commitment: z.string().describe(`
        * * Field Name: Commitment
        * * Display Name: Commitment
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The trustee's commitment (polynomial coefficient commitments) used to verify shares.`),
    CommittedAt: z.date().describe(`
        * * Field Name: CommittedAt
        * * Display Name: Committed At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the commitment was recorded.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
});

export type mjBizAppsVotingTrusteeKeyCommitmentEntityType = z.infer<typeof mjBizAppsVotingTrusteeKeyCommitmentSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Voter Credential Methods
 */
export const mjBizAppsVotingVoterCredentialMethodSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: Display name of the sign-in method.`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(50)
        * * Description: Stable machine code for the method (for example emailed-link, host-assertion, sso, mj-session, second-factor).`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: How the voter proves identity with this method and how the result is matched to the roll.`),
    DriverClass: z.string().describe(`
        * * Field Name: DriverClass
        * * Display Name: Driver Class
        * * SQL Data Type: nvarchar(255)
        * * Description: ClassFactory key of the BaseVoterCredentialMethod implementation.`),
    IsSecondFactor: z.boolean().describe(`
        * * Field Name: IsSecondFactor
        * * Display Name: Is Second Factor
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when the method is layered on top of another method rather than used alone (roster identifier plus PIN).`),
    RequiresIssuance: z.boolean().describe(`
        * * Field Name: RequiresIssuance
        * * Display Name: Requires Issuance
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when credentials must be issued per voter before voting (emailed links, control numbers, PINs); false when the method relies on an existing login or assertion.`),
    Configuration: z.string().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * Description: JSON of method-specific settings passed to the driver (for example lockout thresholds).`),
    Status: z.union([z.literal('Active'), z.literal('Disabled')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Disabled
        * * Description: Active methods can be offered by ballot distributions; Disabled methods cannot.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
});

export type mjBizAppsVotingVoterCredentialMethodEntityType = z.infer<typeof mjBizAppsVotingVoterCredentialMethodSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Voting: Voter Credentials
 */
export const mjBizAppsVotingVoterCredentialSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    EligibleVoterID: z.string().describe(`
        * * Field Name: EligibleVoterID
        * * Display Name: Eligible Voter
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Eligible Voters (vwEligibleVoters.ID)
        * * Description: The roll entry the credential belongs to.`),
    VoterCredentialMethodID: z.string().describe(`
        * * Field Name: VoterCredentialMethodID
        * * Display Name: Voter Credential Method
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Voting: Voter Credential Methods (vwVoterCredentialMethods.ID)
        * * Description: The sign-in method the credential is for.`),
    MagicLinkInviteID: z.string().nullable().describe(`
        * * Field Name: MagicLinkInviteID
        * * Display Name: Magic Link Invite
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Magic Link Invites (vwMagicLinkInvites.ID)
        * * Description: For emailed links: the single-use, election-scoped MJ magic link invite.`),
    ControlNumberHash: z.string().nullable().describe(`
        * * Field Name: ControlNumberHash
        * * Display Name: Control Number Hash
        * * SQL Data Type: nvarchar(128)
        * * Description: For paper and proxy ballots: hash of the control number printed on the ballot. The number itself is never stored.`),
    SecretHash: z.string().nullable().describe(`
        * * Field Name: SecretHash
        * * Display Name: Secret Hash
        * * SQL Data Type: nvarchar(256)
        * * Description: For a second factor: salted hash of the PIN or other secret. The secret itself is never stored.`),
    IssuedAt: z.date().describe(`
        * * Field Name: IssuedAt
        * * Display Name: Issued At
        * * SQL Data Type: datetimeoffset
        * * Default Value: sysdatetimeoffset()
        * * Description: When the credential was issued.`),
    ExpiresAt: z.date().nullable().describe(`
        * * Field Name: ExpiresAt
        * * Display Name: Expires At
        * * SQL Data Type: datetimeoffset
        * * Description: When the credential stops working, if earlier than the election close.`),
    RedeemedAt: z.date().nullable().describe(`
        * * Field Name: RedeemedAt
        * * Display Name: Redeemed At
        * * SQL Data Type: datetimeoffset
        * * Description: When the credential was first used to start a voting session.`),
    RevokedAt: z.date().nullable().describe(`
        * * Field Name: RevokedAt
        * * Display Name: Revoked At
        * * SQL Data Type: datetimeoffset
        * * Description: When the credential was revoked; a revoked credential never works again.`),
    FailedAttempts: z.number().describe(`
        * * Field Name: FailedAttempts
        * * Display Name: Failed Attempts
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Consecutive failed verification attempts, for durable lockout (held in the database, not process memory).`),
    LockedUntil: z.date().nullable().describe(`
        * * Field Name: LockedUntil
        * * Display Name: Locked Until
        * * SQL Data Type: datetimeoffset
        * * Description: The credential is refused until this time after too many failed attempts.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    VoterCredentialMethod: z.string().describe(`
        * * Field Name: VoterCredentialMethod
        * * Display Name: Voter Credential Method
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsVotingVoterCredentialEntityType = z.infer<typeof mjBizAppsVotingVoterCredentialSchema>;
