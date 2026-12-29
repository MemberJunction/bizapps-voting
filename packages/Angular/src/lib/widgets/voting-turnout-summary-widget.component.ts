import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { RunView, type RunViewParams } from '@memberjunction/core';
import { RegisterClass, SafeJSONParse } from '@memberjunction/global';
import { BaseDashboardPart, BuildWidgetDiscoveryFromCompiledClass } from '@memberjunction/ng-dashboard-viewer';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardFooterDirective,
    MJCardHeaderDirective,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJStatTileComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type {
    mjBizAppsVotingElectionEntity,
    mjBizAppsVotingEligibleVoterEntity,
    mjBizAppsVotingParticipationEntity,
} from '@mj-biz-apps/voting-entities';
import type { IElectionConfiguration } from '@mj-biz-apps/voting-entities/contracts';
import {
    BaseVotingWidgetComponent,
    VOTING_ENTITY_ELECTIONS,
    VOTING_ENTITY_ELIGIBLE_VOTERS,
    VOTING_ENTITY_PARTICIPATIONS,
    VOTING_IN_FILTER_CHUNK_SIZE,
    VOTING_SOURCE_APP,
    VOTING_WIDGET_SHARED_STYLES,
    buildIdInFilter,
    chunkIds,
    isValidUuid,
    quoteUuidLiteral,
    resolveElectionStatusTone,
    stripMarkdownPreview,
    type VotingPrimitiveIconName,
    type VotingPrimitiveTone,
    type VotingWidgetDiscoveryMetadata,
    type VotingWidgetSettingsSchema,
    type VotingWidgetStandardSurface,
    type VotingWidgetSurface,
} from './voting-widget-base';

/** Registered `BaseDashboardPart` ClassFactory key for {@link VotingTurnoutSummaryWidgetComponent}. */
export const VOTING_TURNOUT_SUMMARY_WIDGET_CLASS = 'VotingTurnoutSummaryWidget';

/** Default and maximum row caps for {@link VotingTurnoutSummaryWidgetComponent}. */
export const DEFAULT_TURNOUT_MAX_ITEMS = 5;
export const MAX_TURNOUT_CAP = 15;

/** Catalog surfaces declared for {@link VotingTurnoutSummaryWidgetComponent}. */
export const VOTING_TURNOUT_SUPPORTED_SURFACES: readonly VotingWidgetSurface[] = [
    'home',
    'dashboard',
    'mobile',
    'tray',
];

/** Canonical MJ standard surfaces registered with `BuildWidgetDiscoveryFromCompiledClass`. */
const VOTING_TURNOUT_MJ_SURFACES: readonly VotingWidgetStandardSurface[] = ['home', 'dashboard', 'tray'];

const TURNOUT_ELECTION_FIELDS: string[] = ['ID', 'Name', 'Status', 'OpensAt', 'ClosesAt', 'Configuration'];
const ELIGIBLE_VOTER_FIELDS: string[] = ['ID', 'ElectionID', 'Status'];
const PARTICIPATION_FIELDS: string[] = ['ID', 'ElectionID', 'Channel'];

/** Projected simple-object row for `MJ_BizApps_Voting: Elections`. */
export type TurnoutElectionRow = Pick<mjBizAppsVotingElectionEntity, 'ID' | 'Name' | 'Status' | 'Configuration'> & {
    OpensAt?: Date | string | null;
    ClosesAt?: Date | string | null;
};

/** Projected simple-object row for `MJ_BizApps_Voting: Eligible Voters`. */
export type TurnoutEligibleVoterRow = Pick<mjBizAppsVotingEligibleVoterEntity, 'ID' | 'ElectionID' | 'Status'>;

/** Projected simple-object row for `MJ_BizApps_Voting: Participations`. */
export type TurnoutParticipationRow = Pick<mjBizAppsVotingParticipationEntity, 'ID' | 'ElectionID' | 'Channel'>;

/** Presentation view model for one election turnout row inside {@link VotingTurnoutSummaryWidgetComponent}. */
export interface VotingTurnoutElectionItem {
    readonly ElectionId: string;
    readonly Name: string;
    readonly Status: mjBizAppsVotingElectionEntity['Status'];
    readonly StatusTone: VotingPrimitiveTone;
    readonly EligibleCount: number;
    readonly VotedCount: number;
    readonly TurnoutPercent: number;
    readonly TurnoutLabel: string;
    readonly QuorumTargetLabel: string | null;
    readonly QuorumMet: boolean | null;
    readonly QuorumBadgeText: string;
    readonly QuorumTone: VotingPrimitiveTone;
    readonly IconName: VotingPrimitiveIconName;
    readonly ChannelSummary: string;
}

/** Input accepted by {@link ComputeTurnoutSummary}. */
export interface TurnoutSummaryComputationInput {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    readonly elections: readonly TurnoutElectionRow[];
    readonly eligibleVoters?: readonly TurnoutEligibleVoterRow[];
    readonly participations?: readonly TurnoutParticipationRow[];
    readonly maxItems?: number;
    readonly includeClosed?: boolean;
    readonly scopeElectionId?: string | null;
    readonly accessRestricted?: boolean;
    readonly hasLoadedOnce?: boolean;
}

/** Deterministic summary view model rendered by {@link VotingTurnoutSummaryWidgetComponent}. */
export interface VotingTurnoutSummary {
    readonly HasLoadedOnce: boolean;
    readonly AccessRestricted: boolean;
    readonly TotalElections: number;
    readonly OpenElectionsCount: number;
    readonly TotalEligible: number;
    readonly TotalVoted: number;
    readonly AggregateTurnoutPercent: number;
    readonly AggregateTurnoutLabel: string;
    readonly QuorumMetCount: number;
    readonly QuorumConfiguredCount: number;
    readonly ShowingCount: number;
    readonly HasOverflow: boolean;
    readonly HeaderTone: VotingPrimitiveTone;
    readonly HeaderBadgeText: string;
    readonly VisibleElections: readonly VotingTurnoutElectionItem[];
}

const TURNOUT_SETTINGS_SCHEMA: VotingWidgetSettingsSchema = {
    type: 'object',
    title: 'Turnout Summary Settings',
    properties: {
        electionId: {
            type: 'string',
            title: 'Election ID',
            description: 'Optional Election UUID to focus turnout on one election.',
        },
        maxItems: {
            type: 'integer',
            title: 'Maximum Elections',
            description: 'Maximum number of election turnout rows displayed.',
            minimum: 1,
            maximum: MAX_TURNOUT_CAP,
            default: DEFAULT_TURNOUT_MAX_ITEMS,
        },
        includeClosed: {
            type: 'boolean',
            title: 'Include Closed & Tallied',
            description: 'Include recently closed, tallied, or certified elections alongside open elections.',
            default: true,
        },
    },
    additionalProperties: false,
};

const BASE_TURNOUT_DISCOVERY = BuildWidgetDiscoveryFromCompiledClass(
    VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
    {
        Name: VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
        Title: 'Turnout Summary',
        Description:
            'Live voter turnout percentages, cast ballot counts, and quorum status across elections.',
        Icon: 'fa-solid fa-chart-pie',
        SupportedSurfaces: VOTING_TURNOUT_MJ_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'electionId',
                type: 'string',
                required: false,
                description: 'Optional Election UUID to scope turnout to a single election.',
            },
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_TURNOUT_MAX_ITEMS,
                description: 'Maximum number of election turnout rows displayed.',
            },
            {
                name: 'includeClosed',
                type: 'boolean',
                required: false,
                defaultValue: true,
                description: 'Include Closed, Tallied, and Certified elections alongside Open elections.',
            },
        ],
        SettingsSchema: TURNOUT_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link VotingTurnoutSummaryWidgetComponent}. */
export const VOTING_TURNOUT_SUMMARY_WIDGET_METADATA: VotingWidgetDiscoveryMetadata = {
    ...BASE_TURNOUT_DISCOVERY,
    id: VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
    title: 'Turnout Summary',
    description:
        'Live voter turnout percentages, cast ballot counts, and quorum status across elections.',
    category: 'Governance & Voting',
    icon: 'fa-solid fa-chart-pie',
    kind: 'compiled-angular',
    classRegistrationKey: VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
    supportedSurfaces: VOTING_TURNOUT_SUPPORTED_SURFACES,
    defaultSizeClass: 'md',
    defaultSpan: {
        colSpan: 6,
        rowSpan: 2,
    },
    sourceApp: VOTING_SOURCE_APP,
};

function roundOneDecimal(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 10) / 10;
}

function clampPercent(value: number): number {
    if (!Number.isFinite(value) || value <= 0) return 0;
    if (value >= 100) return 100;
    return roundOneDecimal(value);
}

function formatPercentLabel(pct: number): string {
    const safe = clampPercent(pct);
    return Number.isInteger(safe) ? `${safe}%` : `${safe.toFixed(1)}%`;
}

function parseQuorumConfig(rawConfig: string | null | undefined): IElectionConfiguration['Quorum'] | null {
    if (!rawConfig) return null;
    const parsed = SafeJSONParse<IElectionConfiguration>(rawConfig, false);
    if (!parsed || !parsed.Quorum || typeof parsed.Quorum.Value !== 'number' || !Number.isFinite(parsed.Quorum.Value)) {
        return null;
    }
    if (parsed.Quorum.Kind !== 'Count' && parsed.Quorum.Kind !== 'Percent') {
        return null;
    }
    return parsed.Quorum;
}

function formatChannelSummary(counts: ReadonlyMap<string, number>): string {
    if (counts.size === 0) return 'No ballots cast';
    const parts: string[] = [];
    for (const [channel, count] of counts.entries()) {
        parts.push(`${channel}: ${count}`);
    }
    return parts.join(' · ');
}

function electionPriorityRank(status: mjBizAppsVotingElectionEntity['Status']): number {
    switch (status) {
        case 'Open':
            return 0;
        case 'Closed':
            return 1;
        case 'Tallied':
            return 2;
        case 'Certified':
            return 3;
        default:
            return 4;
    }
}

/**
 * Computes the deterministic turnout summary view model for {@link VotingTurnoutSummaryWidgetComponent}.
 * Pure and DOM-free, safely handling zero eligible voters and zero cast ballots without NaN/Infinity.
 */
export function ComputeTurnoutSummary(input: TurnoutSummaryComputationInput): VotingTurnoutSummary {
    const includeClosed = input.includeClosed !== false;
    const accessRestricted = input.accessRestricted === true;
    const scopeId = input.scopeElectionId?.trim().toLowerCase() || null;
    const maxItems =
        typeof input.maxItems === 'number' && Number.isInteger(input.maxItems) && input.maxItems >= 1
            ? Math.min(input.maxItems, MAX_TURNOUT_CAP)
            : DEFAULT_TURNOUT_MAX_ITEMS;

    const eligibleCountByElection = new Map<string, number>();
    for (const row of input.eligibleVoters ?? []) {
        if (row.Status !== 'Eligible') continue;
        const key = row.ElectionID.trim().toLowerCase();
        eligibleCountByElection.set(key, (eligibleCountByElection.get(key) ?? 0) + 1);
    }

    const votedCountByElection = new Map<string, number>();
    const channelsByElection = new Map<string, Map<string, number>>();
    for (const part of input.participations ?? []) {
        const key = part.ElectionID.trim().toLowerCase();
        votedCountByElection.set(key, (votedCountByElection.get(key) ?? 0) + 1);
        let channelMap = channelsByElection.get(key);
        if (!channelMap) {
            channelMap = new Map<string, number>();
            channelsByElection.set(key, channelMap);
        }
        const channel = part.Channel || 'Online';
        channelMap.set(channel, (channelMap.get(channel) ?? 0) + 1);
    }

    const filteredElections = input.elections.filter((e) => {
        if (scopeId && e.ID.trim().toLowerCase() !== scopeId) return false;
        if (e.Status === 'Open') return true;
        return includeClosed && (e.Status === 'Closed' || e.Status === 'Tallied' || e.Status === 'Certified');
    });

    const sorted = [...filteredElections].sort((a, b) => {
        const rankDiff = electionPriorityRank(a.Status) - electionPriorityRank(b.Status);
        if (rankDiff !== 0) return rankDiff;
        return a.Name.localeCompare(b.Name);
    });

    let openElectionsCount = 0;
    let totalEligible = 0;
    let totalVoted = 0;
    let quorumMetCount = 0;
    let quorumConfiguredCount = 0;

    const rows: VotingTurnoutElectionItem[] = sorted.map((election) => {
        if (election.Status === 'Open') openElectionsCount++;
        const key = election.ID.trim().toLowerCase();
        const eligibleCount = accessRestricted ? 0 : (eligibleCountByElection.get(key) ?? 0);
        const votedCount = accessRestricted ? 0 : (votedCountByElection.get(key) ?? 0);
        const turnoutPercent = eligibleCount > 0 ? clampPercent((votedCount / eligibleCount) * 100) : 0;

        totalEligible += eligibleCount;
        totalVoted += votedCount;

        const quorum = parseQuorumConfig(election.Configuration);
        let quorumMet: boolean | null = null;
        let quorumTargetLabel: string | null = null;
        let quorumBadgeText = accessRestricted ? 'Roll restricted' : formatPercentLabel(turnoutPercent);
        let quorumTone: VotingPrimitiveTone = accessRestricted
            ? 'neutral'
            : turnoutPercent >= 50
              ? 'success'
              : turnoutPercent > 0
                ? 'info'
                : 'warning';

        if (!accessRestricted && quorum) {
            quorumConfiguredCount++;
            if (quorum.Kind === 'Count') {
                quorumTargetLabel = `Quorum ${quorum.Value}`;
                quorumMet = votedCount >= quorum.Value;
            } else {
                quorumTargetLabel = `Quorum ${quorum.Value}%`;
                quorumMet = eligibleCount > 0 ? turnoutPercent >= quorum.Value : quorum.Value <= 0;
            }
            if (quorumMet) {
                quorumMetCount++;
                quorumBadgeText = `${formatPercentLabel(turnoutPercent)} · Quorum met`;
                quorumTone = 'success';
            } else {
                quorumBadgeText = `${formatPercentLabel(turnoutPercent)} · Needs quorum`;
                quorumTone = 'warning';
            }
        }

        const iconName: VotingPrimitiveIconName = accessRestricted
            ? 'info'
            : quorumMet === true
              ? 'check'
              : votedCount > 0
                ? 'chart-line'
                : 'minus';

        const channelCounts = channelsByElection.get(key) ?? new Map<string, number>();

        return {
            ElectionId: election.ID,
            Name: stripMarkdownPreview(election.Name) || 'Untitled Election',
            Status: election.Status,
            StatusTone: resolveElectionStatusTone(election.Status),
            EligibleCount: eligibleCount,
            VotedCount: votedCount,
            TurnoutPercent: turnoutPercent,
            TurnoutLabel: formatPercentLabel(turnoutPercent),
            QuorumTargetLabel: quorumTargetLabel,
            QuorumMet: quorumMet,
            QuorumBadgeText: quorumBadgeText,
            QuorumTone: quorumTone,
            IconName: iconName,
            ChannelSummary: accessRestricted ? 'Observer or administrator role required' : formatChannelSummary(channelCounts),
        };
    });

    const visible = rows.slice(0, maxItems);
    const aggregateTurnoutPercent = totalEligible > 0 ? clampPercent((totalVoted / totalEligible) * 100) : 0;
    const aggregateTurnoutLabel = formatPercentLabel(aggregateTurnoutPercent);

    const headerTone: VotingPrimitiveTone = accessRestricted
        ? 'neutral'
        : totalEligible === 0
          ? 'neutral'
          : aggregateTurnoutPercent >= 50
            ? 'success'
            : totalVoted > 0
              ? 'info'
              : 'warning';
    const headerBadgeText = accessRestricted
        ? 'Restricted'
        : totalEligible === 0
          ? '0% Turnout'
          : `${aggregateTurnoutLabel} Turnout`;

    return {
        HasLoadedOnce: input.hasLoadedOnce ?? true,
        AccessRestricted: accessRestricted,
        TotalElections: rows.length,
        OpenElectionsCount: openElectionsCount,
        TotalEligible: totalEligible,
        TotalVoted: totalVoted,
        AggregateTurnoutPercent: aggregateTurnoutPercent,
        AggregateTurnoutLabel: aggregateTurnoutLabel,
        QuorumMetCount: quorumMetCount,
        QuorumConfiguredCount: quorumConfiguredCount,
        ShowingCount: visible.length,
        HasOverflow: rows.length > visible.length,
        HeaderTone: headerTone,
        HeaderBadgeText: headerBadgeText,
        VisibleElections: visible,
    };
}

/**
 * Compiled Angular `BaseDashboardPart` widget summarizing live voter turnout, cast ballot totals,
 * and quorum attainment across `home`, `dashboard`, `mobile`, and `tray` surfaces.
 */
@RegisterClass(BaseDashboardPart, VOTING_TURNOUT_SUMMARY_WIDGET_CLASS)
@Component({
    standalone: true,
    selector: 'mj-voting-turnout-summary-widget',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJCardFooterDirective,
        MJStatTileComponent,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
    ],
    template: `
        <mj-card
            class="voting-widget-card"
            [class.voting-widget-compact]="IsCompactSurface"
            Level="elevated"
            Elevation="sm"
            [Padding]="IsCompactSurface ? 'sm' : 'md'"
        >
            <div mjCardHeader class="voting-widget-header">
                <div class="voting-widget-title-group">
                    <div class="voting-widget-title-row">
                        <i class="fa-solid fa-chart-pie voting-widget-title-icon" aria-hidden="true"></i>
                        <h3 class="voting-widget-title">Turnout Summary</h3>
                    </div>
                    @if (!IsCompactSurface) {
                        <span class="voting-widget-subtitle">Voter participation &amp; quorum progress</span>
                    }
                </div>
                <div class="voting-widget-header-actions">
                    <mj-badge [Tone]="Summary.HeaderTone" Variant="subtle" Size="sm" [Pill]="true">
                        {{ Summary.HeaderBadgeText }}
                    </mj-badge>
                    <button
                        type="button"
                        class="voting-widget-refresh-btn"
                        aria-label="Refresh turnout summary"
                        [disabled]="IsLoading"
                        (click)="Refresh()"
                    >
                        <i class="fa-solid fa-arrows-rotate" [class.fa-spin]="IsLoading" aria-hidden="true"></i>
                    </button>
                </div>
            </div>

            <div mjCardBody class="voting-widget-body">
                @if (IsLoading && !Summary.HasLoadedOnce) {
                    <div class="voting-widget-skeleton-list" role="status" aria-label="Loading turnout summary">
                        <div class="voting-widget-skeleton-row"></div>
                        <div class="voting-widget-skeleton-row"></div>
                    </div>
                } @else if (ErrorMessage) {
                    <div class="voting-widget-state voting-widget-state-error" role="alert">
                        <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        <span>{{ ErrorMessage }}</span>
                    </div>
                } @else {
                    <div class="voting-widget-kpi-grid">
                        <mj-stat-tile
                            Label="Turnout"
                            [Value]="Summary.AggregateTurnoutLabel"
                            IconName="chart-line"
                            [IconTone]="Summary.HeaderTone"
                            [Tone]="Summary.HeaderTone"
                            Size="sm"
                            Level="base"
                            Elevation="none"
                        />
                        <mj-stat-tile
                            Label="Votes Cast"
                            [Value]="Summary.TotalVoted"
                            IconName="check"
                            [IconTone]="Summary.TotalVoted > 0 ? 'success' : 'neutral'"
                            Size="sm"
                            Level="base"
                            Elevation="none"
                        />
                        @if (!IsCompactSurface) {
                            <mj-stat-tile
                                Label="Eligible Voters"
                                [Value]="Summary.TotalEligible"
                                IconName="user"
                                IconTone="info"
                                Size="sm"
                                Level="base"
                                Elevation="none"
                            />
                            <mj-stat-tile
                                Label="Quorum Met"
                                [Value]="Summary.QuorumConfiguredCount > 0 ? Summary.QuorumMetCount + '/' + Summary.QuorumConfiguredCount : Summary.OpenElectionsCount"
                                IconName="activity"
                                [IconTone]="Summary.QuorumMetCount > 0 ? 'success' : 'neutral'"
                                Size="sm"
                                Level="base"
                                Elevation="none"
                            />
                        }
                    </div>

                    @if (Summary.AccessRestricted) {
                        <div class="voting-widget-state" role="status">
                            <mj-icon Name="info" Size="sm" Tone="info" [Decorative]="true" />
                            <span>Roll and poll-book counts require Voting Administrator or Election Inspector access.</span>
                        </div>
                    } @else if (Summary.VisibleElections.length === 0) {
                        <div class="voting-widget-state" role="status">
                            <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            <span>No open or completed elections available for turnout tracking.</span>
                        </div>
                    } @else {
                        <div class="voting-widget-list" role="list" aria-label="Election turnout breakdown">
                            @for (item of Summary.VisibleElections; track item.ElectionId) {
                                <mj-row
                                    [Density]="IsCompactSurface ? 'sm' : 'md'"
                                    [Interactive]="true"
                                    [Tone]="item.QuorumTone"
                                    (AfterSelect)="OnOpenElection(item.ElectionId)"
                                >
                                    <span mjRowLeading>
                                        <mj-icon [Name]="item.IconName" Size="sm" [Tone]="item.QuorumTone" [Decorative]="true" />
                                    </span>
                                    <div mjRowContent>
                                        <div class="voting-widget-row-primary">{{ item.Name }}</div>
                                        <div class="voting-widget-row-meta">
                                            {{ item.VotedCount }} / {{ item.EligibleCount }} voted · {{ item.ChannelSummary }}
                                        </div>
                                        <div
                                            class="turnout-meter-track"
                                            role="progressbar"
                                            [attr.aria-valuenow]="item.TurnoutPercent"
                                            aria-valuemin="0"
                                            aria-valuemax="100"
                                            [attr.aria-label]="item.Name + ' turnout ' + item.TurnoutLabel"
                                        >
                                            <div class="turnout-meter-fill" [style.width.%]="item.TurnoutPercent"></div>
                                        </div>
                                    </div>
                                    <span mjRowTrailing class="voting-widget-trailing-group">
                                        <mj-badge [Tone]="item.QuorumTone" Variant="subtle" Size="xs" [Pill]="true">
                                            {{ item.QuorumBadgeText }}
                                        </mj-badge>
                                    </span>
                                </mj-row>
                            }
                        </div>
                    }
                }
            </div>

            @if (Summary.HasOverflow) {
                <div mjCardFooter class="voting-widget-footer">
                    <span>Showing {{ Summary.ShowingCount }} of {{ Summary.TotalElections }} elections</span>
                    <span>{{ Summary.TotalVoted }} / {{ Summary.TotalEligible }} ballots cast</span>
                </div>
            }
        </mj-card>
    `,
    styles: [
        VOTING_WIDGET_SHARED_STYLES,
        `
            .turnout-meter-track {
                height: 0.35rem;
                margin-top: var(--mj-space-1, 0.25rem);
                border-radius: var(--mj-radius-full, 9999px);
                background: var(--mj-bg-surface-sunken);
                overflow: hidden;
            }

            .turnout-meter-fill {
                height: 100%;
                border-radius: var(--mj-radius-full, 9999px);
                background: var(--mj-brand-primary);
            }
        `,
    ],
})
export class VotingTurnoutSummaryWidgetComponent extends BaseVotingWidgetComponent {
    /** Canonical MJ P13 {@link VotingWidgetDiscoveryMetadata} descriptor. */
    public static readonly WidgetDiscoveryMetadata: VotingWidgetDiscoveryMetadata =
        VOTING_TURNOUT_SUMMARY_WIDGET_METADATA;

    @Input() public ElectionID: string | null = null;
    @Input() public MaxItems: number = DEFAULT_TURNOUT_MAX_ITEMS;
    @Input() public IncludeClosed = true;

    public Summary: VotingTurnoutSummary = ComputeTurnoutSummary({
        elections: [],
        eligibleVoters: [],
        participations: [],
        hasLoadedOnce: false,
    });

    public get EffectiveElectionId(): string | null {
        const candidate = this.readSettingString('electionId') ?? this.ElectionID?.trim() ?? null;
        return isValidUuid(candidate) ? candidate : null;
    }

    public get EffectiveMaxItems(): number {
        return this.resolveMaxItems(DEFAULT_TURNOUT_MAX_ITEMS, this.MaxItems, MAX_TURNOUT_CAP);
    }

    public get EffectiveIncludeClosed(): boolean {
        return this.readSettingBoolean('includeClosed', this.IncludeClosed);
    }

    public Refresh(): void {
        void this.loadContent();
    }

    public OnOpenElection(electionId: string): void {
        this.openEntityRecord(VOTING_ENTITY_ELECTIONS, electionId);
    }

    public async loadContent(): Promise<void> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        const provider = this.resolveProvider();
        if (!provider) {
            this.Summary = ComputeTurnoutSummary({ elections: [], hasLoadedOnce: true });
            this.setError('Metadata provider is not initialized.');
            return;
        }

        const effectiveUser = provider.CurrentUser;
        if (!this.canReadEntity(provider, VOTING_ENTITY_ELECTIONS, effectiveUser)) {
            this.Summary = ComputeTurnoutSummary({ elections: [], hasLoadedOnce: true });
            this.setError('You do not have permission to read elections.');
            return;
        }

        this.ErrorMessage = null;
        this.setLoading(true);

        try {
            const scopeElectionId = this.EffectiveElectionId;
            const includeClosed = this.EffectiveIncludeClosed;
            const electionFilter = scopeElectionId
                ? `ID = ${quoteUuidLiteral(scopeElectionId)}`
                : includeClosed
                  ? "Status IN ('Open', 'Closed', 'Tallied', 'Certified')"
                  : "Status = 'Open'";

            const rv = RunView.FromMetadataProvider(provider);
            const electionsRes = await rv.RunView<TurnoutElectionRow>(
                {
                    EntityName: VOTING_ENTITY_ELECTIONS,
                    Fields: TURNOUT_ELECTION_FIELDS,
                    ExtraFilter: electionFilter,
                    OrderBy: 'ClosesAt ASC, Name ASC',
                    MaxRows: 25,
                    ResultType: 'simple',
                },
                effectiveUser,
            );

            if (!electionsRes.Success) {
                throw new Error(electionsRes.ErrorMessage || 'Elections could not be loaded for turnout.');
            }

            const elections = Array.isArray(electionsRes.Results) ? electionsRes.Results : [];
            const canReadEligible = this.canReadEntity(provider, VOTING_ENTITY_ELIGIBLE_VOTERS, effectiveUser);
            const canReadParticipations = this.canReadEntity(provider, VOTING_ENTITY_PARTICIPATIONS, effectiveUser);

            if (!canReadEligible || !canReadParticipations) {
                if (this.isDestroyed) return;
                this.Summary = ComputeTurnoutSummary({
                    elections,
                    scopeElectionId,
                    maxItems: this.EffectiveMaxItems,
                    includeClosed,
                    accessRestricted: true,
                    hasLoadedOnce: true,
                });
                this.emitDataChanged(this.Summary);
                return;
            }

            const eligibleVoters: TurnoutEligibleVoterRow[] = [];
            const participations: TurnoutParticipationRow[] = [];

            if (elections.length > 0) {
                const chunks = chunkIds(
                    elections.map((e) => e.ID),
                    VOTING_IN_FILTER_CHUNK_SIZE,
                );
                const queries: RunViewParams[] = [];
                for (const chunk of chunks) {
                    const idInClause = buildIdInFilter('ElectionID', chunk);
                    queries.push({
                        EntityName: VOTING_ENTITY_ELIGIBLE_VOTERS,
                        Fields: ELIGIBLE_VOTER_FIELDS,
                        ExtraFilter: `Status = 'Eligible' AND ${idInClause}`,
                        ResultType: 'simple',
                    });
                    queries.push({
                        EntityName: VOTING_ENTITY_PARTICIPATIONS,
                        Fields: PARTICIPATION_FIELDS,
                        ExtraFilter: idInClause,
                        ResultType: 'simple',
                    });
                }

                if (queries.length > 0) {
                    const responses = await rv.RunViews<TurnoutEligibleVoterRow | TurnoutParticipationRow>(
                        queries,
                        effectiveUser,
                    );
                    for (let i = 0; i < responses.length; i++) {
                        const res = responses[i];
                        if (!res.Success) {
                            throw new Error(res.ErrorMessage || 'Turnout roll or poll-book data could not be loaded.');
                        }
                        const rows = Array.isArray(res.Results) ? res.Results : [];
                        if (i % 2 === 0) {
                            eligibleVoters.push(...(rows as TurnoutEligibleVoterRow[]));
                        } else {
                            participations.push(...(rows as TurnoutParticipationRow[]));
                        }
                    }
                }
            }

            if (this.isDestroyed) return;
            this.Summary = ComputeTurnoutSummary({
                elections,
                eligibleVoters,
                participations,
                scopeElectionId,
                maxItems: this.EffectiveMaxItems,
                includeClosed,
                accessRestricted: false,
                hasLoadedOnce: true,
            });
            this.emitDataChanged(this.Summary);
        } catch (err) {
            if (this.isDestroyed) return;
            this.setError(err instanceof Error ? err.message : 'Unable to load turnout summary.');
            return;
        } finally {
            if (!this.isDestroyed) {
                this.setLoading(false);
            }
        }
    }
}

/**
 * Tree-shaking retention helper ensuring `@RegisterClass(BaseDashboardPart, 'VotingTurnoutSummaryWidget')`
 * stays live in client bundles.
 */
export function LoadVotingTurnoutSummaryWidget(): void {
    void VotingTurnoutSummaryWidgetComponent;
}
