import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { RunView, type RunViewParams } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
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
import { VotingEngineBase } from '@mj-biz-apps/voting-engine-base';
import type { mjBizAppsVotingContestEntity, mjBizAppsVotingElectionEntity } from '@mj-biz-apps/voting-entities';
import {
    BaseVotingWidgetComponent,
    VOTING_ENTITY_CONTESTS,
    VOTING_ENTITY_ELECTIONS,
    VOTING_IN_FILTER_CHUNK_SIZE,
    VOTING_SOURCE_APP,
    VOTING_WIDGET_SHARED_STYLES,
    buildIdInFilter,
    chunkIds,
    formatScheduleLabel,
    resolveElectionStatusIcon,
    resolveElectionStatusTone,
    stripMarkdownPreview,
    type VotingPrimitiveIconName,
    type VotingPrimitiveTone,
    type VotingWidgetDiscoveryMetadata,
    type VotingWidgetSettingsSchema,
    type VotingWidgetStandardSurface,
} from './voting-widget-base';

/** Registered `BaseDashboardPart` ClassFactory key for {@link VotingActiveElectionsWidgetComponent}. */
export const VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS = 'VotingActiveElectionsWidget';

/** Default and maximum row caps for {@link VotingActiveElectionsWidgetComponent}. */
export const DEFAULT_ACTIVE_ELECTIONS_MAX_ITEMS = 6;
export const MAX_ACTIVE_ELECTIONS_CAP = 20;

/** Supported surfaces declared for {@link VotingActiveElectionsWidgetComponent}. */
export const VOTING_ACTIVE_ELECTIONS_SUPPORTED_SURFACES: readonly VotingWidgetStandardSurface[] = [
    'home',
    'dashboard',
    'desktop-widget',
];

const ACTIVE_ELECTION_FIELDS: string[] = [
    'ID',
    'Name',
    'Description',
    'ElectionTypeID',
    'Status',
    'SecrecyMode',
    'AssuranceTier',
    'OpensAt',
    'ClosesAt',
    'NominationsCloseAt',
    'ElectionType',
];

const CONTEST_COUNT_FIELDS: string[] = ['ID', 'ElectionID'];

/** Projected simple-object row for `MJ_BizApps_Voting: Elections`. */
export type ActiveElectionRow = Pick<
    mjBizAppsVotingElectionEntity,
    'ID' | 'Name' | 'Description' | 'ElectionTypeID' | 'Status' | 'SecrecyMode' | 'AssuranceTier'
> & {
    OpensAt?: Date | string | null;
    ClosesAt?: Date | string | null;
    NominationsCloseAt?: Date | string | null;
    ElectionType?: string | null;
};

/** Projected simple-object row for `MJ_BizApps_Voting: Contests`. */
export type ActiveElectionContestRow = Pick<mjBizAppsVotingContestEntity, 'ID' | 'ElectionID'>;

/** Presentation view model for one active/upcoming election row inside {@link VotingActiveElectionsWidgetComponent}. */
export interface VotingActiveElectionItem {
    readonly ID: string;
    readonly Name: string;
    readonly SummaryPreview: string;
    readonly ElectionTypeName: string;
    readonly Status: mjBizAppsVotingElectionEntity['Status'];
    readonly StatusTone: VotingPrimitiveTone;
    readonly IconName: VotingPrimitiveIconName;
    readonly ContestCount: number;
    readonly ScheduleLabel: string;
    readonly SecrecyLabel: string;
}

/** Input accepted by {@link ComputeActiveElectionsSummary}. */
export interface ActiveElectionsComputationInput {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    readonly elections: readonly ActiveElectionRow[];
    readonly contests?: readonly ActiveElectionContestRow[];
    readonly electionTypeNamesById?: ReadonlyMap<string, string>;
    readonly maxItems?: number;
    readonly includeUpcoming?: boolean;
    readonly hasLoadedOnce?: boolean;
    readonly nowMs?: number;
}

/** Deterministic summary view model rendered by {@link VotingActiveElectionsWidgetComponent}. */
export interface VotingActiveElectionsSummary {
    readonly HasLoadedOnce: boolean;
    readonly TotalCount: number;
    readonly OpenCount: number;
    readonly NominationsCount: number;
    readonly ReadyCount: number;
    readonly TotalContests: number;
    readonly ShowingCount: number;
    readonly HasOverflow: boolean;
    readonly HeaderTone: VotingPrimitiveTone;
    readonly HeaderBadgeText: string;
    readonly VisibleElections: readonly VotingActiveElectionItem[];
}

const ACTIVE_ELECTIONS_SETTINGS_SCHEMA: VotingWidgetSettingsSchema = {
    type: 'object',
    title: 'Active Elections Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum Elections',
            description: 'Maximum number of active or upcoming elections shown.',
            minimum: 1,
            maximum: MAX_ACTIVE_ELECTIONS_CAP,
            default: DEFAULT_ACTIVE_ELECTIONS_MAX_ITEMS,
        },
        includeUpcoming: {
            type: 'boolean',
            title: 'Include Nominations & Ready',
            description: 'Include elections in Nominations or Ready status alongside Open elections.',
            default: true,
        },
    },
    additionalProperties: false,
};

const BASE_ACTIVE_ELECTIONS_DISCOVERY = BuildWidgetDiscoveryFromCompiledClass(
    VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
    {
        Name: VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
        Title: 'Active Elections',
        Description:
            'Open elections, active nomination windows, upcoming scheduled votes, and contest counts.',
        Icon: 'fa-solid fa-check-to-slot',
        SupportedSurfaces: VOTING_ACTIVE_ELECTIONS_SUPPORTED_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_ACTIVE_ELECTIONS_MAX_ITEMS,
                description: 'Maximum number of election rows rendered in the widget.',
            },
            {
                name: 'includeUpcoming',
                type: 'boolean',
                required: false,
                defaultValue: true,
                description: 'Include Nominations and Ready elections alongside Open elections.',
            },
        ],
        SettingsSchema: ACTIVE_ELECTIONS_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link VotingActiveElectionsWidgetComponent}. */
export const VOTING_ACTIVE_ELECTIONS_WIDGET_METADATA: VotingWidgetDiscoveryMetadata = {
    ...BASE_ACTIVE_ELECTIONS_DISCOVERY,
    id: VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
    title: 'Active Elections',
    description:
        'Open elections, active nomination windows, upcoming scheduled votes, and contest counts.',
    category: 'Governance & Voting',
    icon: 'fa-solid fa-check-to-slot',
    kind: 'compiled-angular',
    classRegistrationKey: VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
    supportedSurfaces: VOTING_ACTIVE_ELECTIONS_SUPPORTED_SURFACES,
    defaultSizeClass: 'md',
    defaultSpan: {
        colSpan: 6,
        rowSpan: 2,
    },
    sourceApp: VOTING_SOURCE_APP,
};

function statusUrgencyRank(status: mjBizAppsVotingElectionEntity['Status']): number {
    switch (status) {
        case 'Open':
            return 0;
        case 'Nominations':
            return 1;
        case 'Ready':
            return 2;
        default:
            return 3;
    }
}

function parseOptionalTimestamp(raw: Date | string | null | undefined): number {
    if (!raw) return Number.POSITIVE_INFINITY;
    const ms = (raw instanceof Date ? raw : new Date(raw)).getTime();
    return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
}

/**
 * Computes the deterministic presentation model for {@link VotingActiveElectionsWidgetComponent}.
 * Pure and DOM-free so unit tests can verify sorting, filtering, Markdown stripping, and caps directly.
 */
export function ComputeActiveElectionsSummary(input: ActiveElectionsComputationInput): VotingActiveElectionsSummary {
    const includeUpcoming = input.includeUpcoming !== false;
    const nowMs = input.nowMs ?? Date.now();
    const maxItems =
        typeof input.maxItems === 'number' && Number.isInteger(input.maxItems) && input.maxItems >= 1
            ? Math.min(input.maxItems, MAX_ACTIVE_ELECTIONS_CAP)
            : DEFAULT_ACTIVE_ELECTIONS_MAX_ITEMS;

    const contestsByElectionId = new Map<string, number>();
    for (const contest of input.contests ?? []) {
        const key = contest.ElectionID.trim().toLowerCase();
        contestsByElectionId.set(key, (contestsByElectionId.get(key) ?? 0) + 1);
    }

    const eligible = input.elections.filter((e) => {
        if (e.Status === 'Open') return true;
        return includeUpcoming && (e.Status === 'Nominations' || e.Status === 'Ready');
    });

    let openCount = 0;
    let nominationsCount = 0;
    let readyCount = 0;
    let totalContests = 0;

    const sorted = [...eligible].sort((a, b) => {
        const rankDiff = statusUrgencyRank(a.Status) - statusUrgencyRank(b.Status);
        if (rankDiff !== 0) return rankDiff;
        const aTarget = parseOptionalTimestamp(
            a.Status === 'Nominations' ? (a.NominationsCloseAt ?? a.OpensAt) : a.Status === 'Ready' ? a.OpensAt : a.ClosesAt,
        );
        const bTarget = parseOptionalTimestamp(
            b.Status === 'Nominations' ? (b.NominationsCloseAt ?? b.OpensAt) : b.Status === 'Ready' ? b.OpensAt : b.ClosesAt,
        );
        if (aTarget !== bTarget) return aTarget - bTarget;
        return a.Name.localeCompare(b.Name);
    });

    const mapped: VotingActiveElectionItem[] = sorted.map((row) => {
        if (row.Status === 'Open') openCount++;
        else if (row.Status === 'Nominations') nominationsCount++;
        else if (row.Status === 'Ready') readyCount++;

        const contestCount = contestsByElectionId.get(row.ID.trim().toLowerCase()) ?? 0;
        totalContests += contestCount;

        const typeFromEngine = input.electionTypeNamesById?.get(row.ElectionTypeID.trim().toLowerCase());
        const electionTypeName =
            stripMarkdownPreview(typeFromEngine) || stripMarkdownPreview(row.ElectionType) || 'Election';

        return {
            ID: row.ID,
            Name: stripMarkdownPreview(row.Name) || 'Untitled Election',
            SummaryPreview: stripMarkdownPreview(row.Description),
            ElectionTypeName: electionTypeName,
            Status: row.Status,
            StatusTone: resolveElectionStatusTone(row.Status),
            IconName: resolveElectionStatusIcon(row.Status),
            ContestCount: contestCount,
            ScheduleLabel: formatScheduleLabel(row.Status, row.OpensAt, row.ClosesAt, row.NominationsCloseAt, nowMs),
            SecrecyLabel: row.SecrecyMode,
        };
    });

    const visible = mapped.slice(0, maxItems);
    const totalCount = mapped.length;
    const headerTone: VotingPrimitiveTone = openCount > 0 ? 'success' : totalCount > 0 ? 'info' : 'neutral';
    const headerBadgeText =
        openCount > 0 ? `${openCount} Open` : totalCount > 0 ? `${totalCount} Upcoming` : 'None Active';

    return {
        HasLoadedOnce: input.hasLoadedOnce ?? true,
        TotalCount: totalCount,
        OpenCount: openCount,
        NominationsCount: nominationsCount,
        ReadyCount: readyCount,
        TotalContests: totalContests,
        ShowingCount: visible.length,
        HasOverflow: totalCount > visible.length,
        HeaderTone: headerTone,
        HeaderBadgeText: headerBadgeText,
        VisibleElections: visible,
    };
}

/**
 * Compiled Angular `BaseDashboardPart` widget displaying active and upcoming elections
 * across `home`, `dashboard`, and `desktop-widget` surfaces using MJ UI Primitives.
 */
@RegisterClass(BaseDashboardPart, VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS)
@Component({
    standalone: true,
    selector: 'mj-voting-active-elections-widget',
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
                        <i class="fa-solid fa-check-to-slot voting-widget-title-icon" aria-hidden="true"></i>
                        <h3 class="voting-widget-title">Active Elections</h3>
                    </div>
                    @if (!IsCompactSurface) {
                        <span class="voting-widget-subtitle">Open ballots, nominations &amp; scheduled votes</span>
                    }
                </div>
                <div class="voting-widget-header-actions">
                    <mj-badge [Tone]="Summary.HeaderTone" Variant="subtle" Size="sm" [Pill]="true">
                        {{ Summary.HeaderBadgeText }}
                    </mj-badge>
                    <button
                        type="button"
                        class="voting-widget-refresh-btn"
                        aria-label="Refresh active elections"
                        [disabled]="IsLoading"
                        (click)="Refresh()"
                    >
                        <i class="fa-solid fa-arrows-rotate" [class.fa-spin]="IsLoading" aria-hidden="true"></i>
                    </button>
                </div>
            </div>

            <div mjCardBody class="voting-widget-body">
                @if (IsLoading && !Summary.HasLoadedOnce) {
                    <div class="voting-widget-skeleton-list" role="status" aria-label="Loading active elections">
                        <div class="voting-widget-skeleton-row"></div>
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
                            Label="Open Now"
                            [Value]="Summary.OpenCount"
                            IconName="activity"
                            [IconTone]="Summary.OpenCount > 0 ? 'success' : 'neutral'"
                            [Tone]="Summary.OpenCount > 0 ? 'success' : 'neutral'"
                            Size="sm"
                            Level="base"
                            Elevation="none"
                        />
                        <mj-stat-tile
                            Label="Nominations"
                            [Value]="Summary.NominationsCount"
                            IconName="info"
                            [IconTone]="Summary.NominationsCount > 0 ? 'info' : 'neutral'"
                            Size="sm"
                            Level="base"
                            Elevation="none"
                        />
                        @if (!IsCompactSurface) {
                            <mj-stat-tile
                                Label="Scheduled"
                                [Value]="Summary.ReadyCount"
                                IconName="check"
                                [IconTone]="Summary.ReadyCount > 0 ? 'info' : 'neutral'"
                                Size="sm"
                                Level="base"
                                Elevation="none"
                            />
                            <mj-stat-tile
                                Label="Contests"
                                [Value]="Summary.TotalContests"
                                IconName="chart-line"
                                IconTone="neutral"
                                Size="sm"
                                Level="base"
                                Elevation="none"
                            />
                        }
                    </div>

                    @if (Summary.VisibleElections.length === 0) {
                        <div class="voting-widget-state" role="status">
                            <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            <span>No open or upcoming elections right now.</span>
                        </div>
                    } @else {
                        <div class="voting-widget-list" role="list" aria-label="Active and upcoming elections">
                            @for (item of Summary.VisibleElections; track item.ID) {
                                <mj-row
                                    [Density]="IsCompactSurface ? 'sm' : 'md'"
                                    [Interactive]="true"
                                    [Tone]="item.StatusTone"
                                    (AfterSelect)="OnOpenElection(item.ID)"
                                >
                                    <span mjRowLeading>
                                        <mj-icon [Name]="item.IconName" Size="sm" [Tone]="item.StatusTone" [Decorative]="true" />
                                    </span>
                                    <div mjRowContent>
                                        <div class="voting-widget-row-primary">{{ item.Name }}</div>
                                        <div class="voting-widget-row-meta">
                                            {{ item.ElectionTypeName }} · {{ item.ContestCount }}
                                            {{ item.ContestCount === 1 ? 'contest' : 'contests' }} · {{ item.ScheduleLabel }}
                                        </div>
                                    </div>
                                    <span mjRowTrailing class="voting-widget-trailing-group">
                                        <mj-badge [Tone]="item.StatusTone" Variant="subtle" Size="xs" [Pill]="true">
                                            {{ item.Status }}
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
                    <span>Showing {{ Summary.ShowingCount }} of {{ Summary.TotalCount }} active elections</span>
                    <span>{{ Summary.TotalContests }} contests total</span>
                </div>
            }
        </mj-card>
    `,
    styles: [VOTING_WIDGET_SHARED_STYLES],
})
export class VotingActiveElectionsWidgetComponent extends BaseVotingWidgetComponent {
    /** Canonical MJ P13 {@link VotingWidgetDiscoveryMetadata} descriptor. */
    public static readonly WidgetDiscoveryMetadata: VotingWidgetDiscoveryMetadata =
        VOTING_ACTIVE_ELECTIONS_WIDGET_METADATA;

    @Input() public MaxItems: number = DEFAULT_ACTIVE_ELECTIONS_MAX_ITEMS;
    @Input() public IncludeUpcoming = true;

    public Summary: VotingActiveElectionsSummary = ComputeActiveElectionsSummary({
        elections: [],
        contests: [],
        hasLoadedOnce: false,
    });

    public get EffectiveMaxItems(): number {
        return this.resolveMaxItems(DEFAULT_ACTIVE_ELECTIONS_MAX_ITEMS, this.MaxItems, MAX_ACTIVE_ELECTIONS_CAP);
    }

    public get EffectiveIncludeUpcoming(): boolean {
        return this.readSettingBoolean('includeUpcoming', this.IncludeUpcoming);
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
            this.Summary = ComputeActiveElectionsSummary({
                elections: [],
                contests: [],
                hasLoadedOnce: true,
            });
            this.setError('Metadata provider is not initialized.');
            return;
        }

        const effectiveUser = provider.CurrentUser;
        if (!this.canReadEntity(provider, VOTING_ENTITY_ELECTIONS, effectiveUser)) {
            this.Summary = ComputeActiveElectionsSummary({
                elections: [],
                contests: [],
                hasLoadedOnce: true,
            });
            this.setError('You do not have permission to read elections.');
            return;
        }

        this.ErrorMessage = null;
        this.setLoading(true);

        try {
            await VotingEngineBase.Instance.Config(false, effectiveUser, provider);
            const includeUpcoming = this.EffectiveIncludeUpcoming;
            const statusFilter = includeUpcoming
                ? "Status IN ('Open', 'Nominations', 'Ready')"
                : "Status = 'Open'";

            const rv = RunView.FromMetadataProvider(provider);
            const electionsRes = await rv.RunView<ActiveElectionRow>(
                {
                    EntityName: VOTING_ENTITY_ELECTIONS,
                    Fields: ACTIVE_ELECTION_FIELDS,
                    ExtraFilter: statusFilter,
                    OrderBy: 'ClosesAt ASC, OpensAt ASC, Name ASC',
                    MaxRows: 50,
                    ResultType: 'simple',
                },
                effectiveUser,
            );

            if (!electionsRes.Success) {
                throw new Error(electionsRes.ErrorMessage || 'Active elections could not be loaded.');
            }

            const elections = Array.isArray(electionsRes.Results) ? electionsRes.Results : [];
            const contests: ActiveElectionContestRow[] = [];

            if (elections.length > 0 && this.canReadEntity(provider, VOTING_ENTITY_CONTESTS, effectiveUser)) {
                const chunks = chunkIds(
                    elections.map((e) => e.ID),
                    VOTING_IN_FILTER_CHUNK_SIZE,
                );
                const contestQueries: RunViewParams[] = chunks.map((chunk) => ({
                    EntityName: VOTING_ENTITY_CONTESTS,
                    Fields: CONTEST_COUNT_FIELDS,
                    ExtraFilter: buildIdInFilter('ElectionID', chunk),
                    ResultType: 'simple',
                }));

                if (contestQueries.length > 0) {
                    const contestResponses = await rv.RunViews<ActiveElectionContestRow>(contestQueries, effectiveUser);
                    for (const res of contestResponses) {
                        if (!res.Success) {
                            throw new Error(res.ErrorMessage || 'Election contests could not be loaded.');
                        }
                        if (Array.isArray(res.Results)) {
                            contests.push(...res.Results);
                        }
                    }
                }
            }

            const typeNamesById = new Map<string, string>();
            for (const et of VotingEngineBase.Instance.ElectionTypes) {
                typeNamesById.set(et.ID.trim().toLowerCase(), et.Name);
            }

            if (this.isDestroyed) return;
            this.Summary = ComputeActiveElectionsSummary({
                elections,
                contests,
                electionTypeNamesById: typeNamesById,
                maxItems: this.EffectiveMaxItems,
                includeUpcoming,
                hasLoadedOnce: true,
            });
            this.emitDataChanged(this.Summary);
        } catch (err) {
            if (this.isDestroyed) return;
            this.setError(err instanceof Error ? err.message : 'Unable to load active elections.');
            return;
        } finally {
            if (!this.isDestroyed) {
                this.setLoading(false);
            }
        }
    }
}

/**
 * Tree-shaking retention helper ensuring `@RegisterClass(BaseDashboardPart, 'VotingActiveElectionsWidget')`
 * stays live in client bundles.
 */
export function LoadVotingActiveElectionsWidget(): void {
    void VotingActiveElectionsWidgetComponent;
}
