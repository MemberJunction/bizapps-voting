import { ChangeDetectorRef, Directive, EventEmitter, Input, Output, inject } from '@angular/core';
import { CompositeKey, Metadata, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import {
    BaseDashboardPart,
    type CompiledWidgetComponentInstance,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';
import type { mjBizAppsVotingElectionEntity } from '@mj-biz-apps/voting-entities';

/**
 * Widget host contract derived from {@link CompiledWidgetComponentInstance.WidgetHostProps}
 * via `@memberjunction/ng-dashboard-viewer`.
 */
export type VotingWidgetHostProps = NonNullable<CompiledWidgetComponentInstance['WidgetHostProps']>;
export type VotingWidgetStandardSurface = VotingWidgetHostProps['surface'];
export type VotingWidgetSurface = VotingWidgetStandardSurface | 'mobile';
export type VotingWidgetSizeClass = VotingWidgetHostProps['sizeClass'];
export type VotingWidgetStandardSizeClass = Extract<
    VotingWidgetSizeClass,
    'sm' | 'md' | 'lg' | 'wide' | 'tall'
>;
export type VotingWidgetHostContext = VotingWidgetHostProps['hostContext'];
export type VotingWidgetJsonObject = Parameters<VotingWidgetHostProps['onSaveUserSettings']>[0];
export type VotingWidgetJsonValue = VotingWidgetJsonObject[string];
export type VotingWidgetSettingsSchema = NonNullable<VotingWidgetHostProps['settingsSchema']>;
export type VotingWidgetOpenRecordRequest = Parameters<VotingWidgetHostProps['onOpenRecord']>[0];
export type VotingWidgetInvokeActionRequest = Parameters<VotingWidgetHostProps['onInvokeAction']>[0];
export type VotingWidgetInvokeActionResult = Awaited<ReturnType<VotingWidgetHostProps['onInvokeAction']>>;
export type VotingWidgetNotifyRequest = Parameters<VotingWidgetHostProps['onNotify']>[0];
export type VotingPrimitiveTone = PrimitiveTone;

/** Canonical source application identifier for BizApps Voting discovery metadata. */
export const VOTING_SOURCE_APP = 'BizApps Voting' as const;

/** Canonical MJ entity names queried by BizApps Voting compiled dashboard widgets. */
export const VOTING_ENTITY_ELECTIONS = 'MJ_BizApps_Voting: Elections';
export const VOTING_ENTITY_CONTESTS = 'MJ_BizApps_Voting: Contests';
export const VOTING_ENTITY_ELIGIBLE_VOTERS = 'MJ_BizApps_Voting: Eligible Voters';
export const VOTING_ENTITY_PARTICIPATIONS = 'MJ_BizApps_Voting: Participations';

/** Maximum number of IDs placed in a single `IN (...)` clause before chunking. */
export const VOTING_IN_FILTER_CHUNK_SIZE = 50;

/** Icon names supported by `@memberjunction/ui-primitives-core/angular` `<mj-icon>`. */
export type VotingPrimitiveIconName =
    | 'circle'
    | 'check'
    | 'info'
    | 'alert-triangle'
    | 'arrow-up'
    | 'arrow-down'
    | 'minus'
    | 'chart-line'
    | 'activity'
    | 'user';

export type ElectionStatusValue = mjBizAppsVotingElectionEntity['Status'];

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Extended discovery metadata exposed on compiled BizApps Voting dashboard widgets.
 * Satisfies MJ's canonical {@link WidgetDiscoveryMetadata} for `DiscoverCompiledWidgets`
 * while providing catalog fields (`id`, `title`, `description`, `category`, `icon`,
 * `kind`, `classRegistrationKey`, `supportedSurfaces`, `defaultSpan`, and `sourceApp`).
 */
export interface VotingWidgetDiscoveryMetadata extends WidgetDiscoveryMetadata {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: string;
    readonly icon: string;
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: string;
    readonly supportedSurfaces: readonly VotingWidgetSurface[];
    readonly defaultSizeClass: VotingWidgetStandardSizeClass;
    readonly defaultSpan: {
        readonly colSpan: number;
        readonly rowSpan: number;
    };
    readonly sourceApp: typeof VOTING_SOURCE_APP;
}

/** Validates and single-quotes a UUID literal for safe `RunView` `ExtraFilter` inclusion. */
export function quoteUuidLiteral(id: string): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const trimmed = id.trim();
    if (!UUID_PATTERN.test(trimmed)) {
        throw new Error(`Invalid UUID parameter: '${id}'`);
    }
    return `'${trimmed}'`;
}

/** Returns true when `id` is a valid UUID string. */
export function isValidUuid(id: string | null | undefined): id is string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return typeof id === 'string' && UUID_PATTERN.test(id.trim());
}

/** Single-quotes and escapes a string literal for `RunView` `ExtraFilter` clauses. */
export function quoteSqlString(value: string): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return `'${value.replace(/'/g, "''")}'`;
}

/** Splits an array into fixed-size chunks for bounded `IN (...)` batch queries. */
export function chunkIds(ids: readonly string[], chunkSize: number = VOTING_IN_FILTER_CHUNK_SIZE): string[][] {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
        const trimmed = id.trim();
        if (!trimmed) continue;
        const norm = trimmed.toLowerCase();
        if (seen.has(norm)) continue;
        seen.add(norm);
        unique.push(trimmed);
    }
    const chunks: string[][] = [];
    const safeChunkSize = Math.max(1, Math.floor(chunkSize));
    for (let i = 0; i < unique.length; i += safeChunkSize) {
        chunks.push(unique.slice(i, i + safeChunkSize));
    }
    return chunks;
}

/** Builds a safe `<field> IN (...)` filter using UUID quoting when valid, falling back to string quoting. */
export function buildIdInFilter(fieldName: string, ids: readonly string[]): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const literals = ids.map((id) => {
        const trimmed = id.trim();
        return UUID_PATTERN.test(trimmed) ? quoteUuidLiteral(trimmed) : quoteSqlString(trimmed);
    });
    return `${fieldName} IN (${literals.join(', ')})`;
}

/** Maps an election status to a semantic MJ Primitive tone. */
export function resolveElectionStatusTone(status: ElectionStatusValue | string | null | undefined): VotingPrimitiveTone {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    switch (status) {
        case 'Open':
        case 'Certified':
            return 'success';
        case 'Nominations':
        case 'Ready':
        case 'Tallied':
            return 'info';
        case 'Draft':
        case 'Closed':
            return 'warning';
        case 'Cancelled':
            return 'error';
        default:
            return 'neutral';
    }
}

/** Maps an election status to a built-in `<mj-icon>` vector glyph name. */
export function resolveElectionStatusIcon(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    status: ElectionStatusValue | string | null | undefined,
): VotingPrimitiveIconName {
    switch (status) {
        case 'Open':
            return 'activity';
        case 'Certified':
            return 'check';
        case 'Nominations':
        case 'Ready':
        case 'Tallied':
            return 'info';
        case 'Closed':
            return 'minus';
        case 'Cancelled':
            return 'alert-triangle';
        default:
            return 'circle';
    }
}

/** Strips common Markdown syntax so card and row previews render clean plain text. */
export function stripMarkdownPreview(raw: string | null | undefined): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (!raw) return '';
    return raw
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/[*_~>-]{1,3}/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Formats an ISO or Date timestamp as a compact UTC short date label (e.g., `Nov 30`). */
export function formatShortDate(raw: Date | string | null | undefined): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    if (!raw) return '';
    const d = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
}

/** Formats a concise relative closing or opening schedule string. */
export function formatScheduleLabel(  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    status: ElectionStatusValue | string,
    opensAt: Date | string | null | undefined,
    closesAt: Date | string | null | undefined,
    nominationsCloseAt: Date | string | null | undefined,
    nowMs: number = Date.now(),
): string {
    const targetRaw = status === 'Nominations' ? (nominationsCloseAt ?? opensAt) : status === 'Ready' ? opensAt : closesAt;
    if (!targetRaw) {
        return status === 'Open' ? 'Open now' : status;
    }
    const targetMs = (targetRaw instanceof Date ? targetRaw : new Date(targetRaw)).getTime();
    if (!Number.isFinite(targetMs)) {
        return status;
    }

    const diffMs = targetMs - nowMs;
    const prefix = status === 'Ready' ? 'Opens' : status === 'Nominations' ? 'Noms close' : diffMs >= 0 ? 'Closes' : 'Closed';
    const absMs = Math.abs(diffMs);
    const hours = Math.floor(absMs / 3_600_000);

    if (diffMs < 0 && status !== 'Closed' && status !== 'Tallied' && status !== 'Certified') {
        return `${prefix} ${formatShortDate(targetRaw)}`;
    }
    if (hours < 1) {
        const mins = Math.max(1, Math.round(absMs / 60_000));
        return diffMs >= 0 ? `${prefix} in ${mins}m` : `${prefix} ${mins}m ago`;
    }
    if (hours < 48) {
        return diffMs >= 0 ? `${prefix} in ${hours}h` : `${prefix} ${hours}h ago`;
    }
    return `${prefix} ${formatShortDate(targetRaw)}`;
}

/**
 * Shared semantic-token stylesheet for compiled BizApps Voting dashboard widgets.
 * Uses only `--mj-*` CSS custom properties (zero raw color literals).
 */
export const VOTING_WIDGET_SHARED_STYLES = `
    :host {
        display: block;
        width: 100%;
        height: 100%;
        min-width: 0;
        box-sizing: border-box;
        font-family: var(--mj-font-family, inherit);
        color: var(--mj-text-primary);
    }

    .voting-widget-card {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-width: 0;
    }

    .voting-widget-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--mj-space-2, 0.5rem);
        min-width: 0;
    }

    .voting-widget-title-group {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-0-5, 0.125rem);
        min-width: 0;
    }

    .voting-widget-title-row {
        display: flex;
        align-items: center;
        gap: var(--mj-space-1-5, 0.375rem);
        min-width: 0;
    }

    .voting-widget-title-icon {
        color: var(--mj-brand-primary);
        font-size: var(--mj-text-sm, 0.875rem);
        flex-shrink: 0;
    }

    .voting-widget-title {
        margin: 0;
        font-size: var(--mj-text-sm, 0.875rem);
        font-weight: var(--mj-font-semibold, 600);
        color: var(--mj-text-primary);
        line-height: var(--mj-leading-tight, 1.25);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .voting-widget-subtitle {
        font-size: var(--mj-text-xs, 0.75rem);
        color: var(--mj-text-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .voting-widget-header-actions {
        display: flex;
        align-items: center;
        gap: var(--mj-space-1-5, 0.375rem);
        flex-shrink: 0;
    }

    .voting-widget-refresh-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: var(--mj-control-height-xs, 1.75rem);
        height: var(--mj-control-height-xs, 1.75rem);
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-sm, 0.25rem);
        background: var(--mj-bg-surface);
        color: var(--mj-text-secondary);
        cursor: pointer;
        padding: 0;
    }

    .voting-widget-refresh-btn:hover:not(:disabled) {
        background: var(--mj-bg-surface-hover);
        color: var(--mj-text-primary);
    }

    .voting-widget-refresh-btn:disabled {
        opacity: 0.55;
        cursor: default;
    }

    .voting-widget-body {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2-5, 0.625rem);
        min-width: 0;
    }

    .voting-widget-kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(7.25rem, 1fr));
        gap: var(--mj-space-2, 0.5rem);
    }

    .voting-widget-compact .voting-widget-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--mj-space-1-5, 0.375rem);
    }

    .voting-widget-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5, 0.375rem);
        min-width: 0;
    }

    .voting-widget-row-primary {
        font-size: var(--mj-text-sm, 0.875rem);
        font-weight: var(--mj-font-medium, 500);
        color: var(--mj-text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .voting-widget-row-meta {
        font-size: var(--mj-text-xs, 0.75rem);
        color: var(--mj-text-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .voting-widget-trailing-group {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5, 0.375rem);
        flex-shrink: 0;
    }

    .voting-widget-state {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2, 0.5rem);
        padding: var(--mj-space-2, 0.5rem) var(--mj-space-2-5, 0.625rem);
        border-radius: var(--mj-radius-sm, 0.25rem);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs, 0.75rem);
    }

    .voting-widget-state-error {
        background: var(--mj-status-error-bg);
        color: var(--mj-status-error-text);
    }

    .voting-widget-skeleton-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2, 0.5rem);
    }

    .voting-widget-skeleton-row {
        height: 2.25rem;
        border-radius: var(--mj-radius-sm, 0.25rem);
        background: var(--mj-bg-surface-sunken);
    }

    .voting-widget-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2, 0.5rem);
        font-size: var(--mj-text-xs, 0.75rem);
        color: var(--mj-text-muted);
    }
`;

/**
 * Shared abstract base class for compiled BizApps Voting dashboard widgets.
 * Extends {@link BaseDashboardPart} and implements both {@link VotingWidgetHostProps}
 * (`WidgetHostProps`) and {@link CompiledWidgetComponentInstance}.
 */
@Directive()
export abstract class BaseVotingWidgetComponent
    extends BaseDashboardPart
    implements VotingWidgetHostProps, CompiledWidgetComponentInstance
{
    private readonly navigationService = inject(NavigationService, { optional: true });
    private _widgetHostProps: VotingWidgetHostProps | null = null;
    private hasInitialized = false;
    protected isDestroyed = false;

    @Input() public componentRole: 'widget' = 'widget';
    @Input() public surface: VotingWidgetStandardSurface = 'dashboard';
    @Input() public placementId = '';
    @Input() public sizeClass: VotingWidgetSizeClass = 'md';
    @Input() public hostContext: VotingWidgetHostContext = {};
    @Input() public userSettings: Readonly<VotingWidgetJsonObject> = {};
    @Input() public settingsSchema?: VotingWidgetSettingsSchema;

    @Input() public onOpenRecord: (request: VotingWidgetOpenRecordRequest) => void | Promise<void> = () => undefined;
    @Input() public onInvokeAction: (
        request: VotingWidgetInvokeActionRequest,
    ) => Promise<VotingWidgetInvokeActionResult> = async () => ({
        success: false,
        message: 'No action host handler attached.',
    });
    @Input() public onNotify: (request: VotingWidgetNotifyRequest) => void = () => undefined;
    @Input() public onSaveUserSettings: (settings: VotingWidgetJsonObject) => Promise<void> | void = () => undefined;

    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged: EventEmitter<VotingWidgetJsonObject> = new EventEmitter<VotingWidgetJsonObject>();

    /**
     * Unified P13 host contract bound by `ComponentPartComponent`. Syncs `surface`, `placementId`,
     * `sizeClass`, `hostContext`, `userSettings`, `settingsSchema`, and upward intent callbacks.
     */
    @Input()
    public set WidgetHostProps(value: VotingWidgetHostProps | null) {
        this._widgetHostProps = value;
        if (value) {
            this.componentRole = value.componentRole;
            this.surface = value.surface;
            this.placementId = value.placementId;
            this.sizeClass = value.sizeClass;
            this.hostContext = value.hostContext;
            this.userSettings = value.userSettings;
            if (value.settingsSchema) {
                this.settingsSchema = value.settingsSchema;
            }
            this.onOpenRecord = value.onOpenRecord;
            this.onInvokeAction = value.onInvokeAction;
            this.onNotify = value.onNotify;
            this.onSaveUserSettings = value.onSaveUserSettings;
            if (this.hasInitialized && !this.isDestroyed) {
                void this.loadContent();
            }
        }
    }
    public get WidgetHostProps(): VotingWidgetHostProps | null {
        return this._widgetHostProps;
    }

    constructor() {
        super(inject(ChangeDetectorRef));
    }

    /** True when mounted on a compact surface (`desktop-widget`, `tray`, `companion`, `mobile`, `sm`, or `hostContext.isCompact`). */
    public get IsCompactSurface(): boolean {
        return (
            this.surface === 'desktop-widget' ||
            this.surface === 'tray' ||
            this.surface === 'companion' ||
            String(this.surface) === 'mobile' ||
            this.sizeClass === 'sm' ||
            this.hostContext?.isCompact === true
        );
    }

    protected override initialize(): void {
        this.hasInitialized = true;
        // Defer async RunView/RunViews kick-off out of synchronous ngOnInit to prevent NG0100.
        queueMicrotask(() => {
            if (!this.isDestroyed) {
                void this.loadContent();
            }
        });
    }

    protected override cleanup(): void {
        this.isDestroyed = true;
    }

    protected resolveProvider(): IMetadataProvider | null {
        if (this.Provider) {
            return this.Provider;
        }
        try {
            return Metadata.Provider ?? null;
        } catch {
            return null;
        }
    }

    /**
     * Checks whether the effective user can read `entityName` on `provider`.
     * Degrades cleanly to `true` when lightweight unit-test providers omit `Entities` metadata.
     */
    protected canReadEntity(
        provider: IMetadataProvider | null | undefined,
        entityName: string,
        user?: UserInfo,
    ): boolean {
        if (!provider) {
            return false;
        }
        const entities = Array.isArray(provider.Entities) ? provider.Entities : [];
        if (entities.length === 0) {
            return true;
        }
        const entityInfo =
            typeof provider.EntityByName === 'function'
                ? provider.EntityByName(entityName)
                : entities.find((e) => e.Name === entityName);
        if (!entityInfo) {
            return false;
        }
        if (typeof entityInfo.GetUserPermisions === 'function') {
            const perms = entityInfo.GetUserPermisions(user ?? provider.CurrentUser);
            if (perms && perms.CanRead === false) {
                return false;
            }
        }
        return true;
    }

    protected readSettingString(key: string): string | null {
        const candidates: Array<VotingWidgetJsonValue | undefined> = [
            this._widgetHostProps?.userSettings?.[key],
            this.userSettings?.[key],
            this.readPanelPropValue(key),
        ];
        for (const candidate of candidates) {
            if (typeof candidate === 'string' && candidate.trim().length > 0) {
                return candidate.trim();
            }
        }
        return null;
    }

    protected readSettingBoolean(key: string, fallback: boolean): boolean {
        const candidates: Array<VotingWidgetJsonValue | undefined> = [
            this._widgetHostProps?.userSettings?.[key],
            this.userSettings?.[key],
            this.readPanelPropValue(key),
        ];
        for (const candidate of candidates) {
            if (typeof candidate === 'boolean') {
                return candidate;
            }
        }
        return fallback;
    }

    protected resolveMaxItems(defaultMax: number, fallbackInput: number, maxCap: number): number {
        const candidates: Array<VotingWidgetJsonValue | number | undefined> = [
            this._widgetHostProps?.userSettings?.['maxItems'],
            this.userSettings?.['maxItems'],
            this.readPanelPropValue('maxItems'),
            fallbackInput,
        ];
        for (const candidate of candidates) {
            if (typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= 1) {
                return Math.min(candidate, maxCap);
            }
        }
        return Math.min(defaultMax, maxCap);
    }

    private readPanelPropValue(key: string): VotingWidgetJsonValue | undefined {
        const config = this.Panel?.config;
        if (!config || typeof config !== 'object') {
            return undefined;
        }
        const props = config['props'];
        if (!props || typeof props !== 'object' || Array.isArray(props)) {
            return undefined;
        }
        return (props as Record<string, VotingWidgetJsonValue>)[key];
    }

    /**
     * Routes an upward open-record intent via `BaseDashboardPart.NavigationRequested`,
     * `WidgetHostProps.onOpenRecord`, `NavigationService`, or `this.onOpenRecord`.
     */
    protected openEntityRecord(entityName: string, recordId: string): void {
        const trimmedId = recordId.trim();
        if (!trimmedId) {
            return;
        }
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord(entityName, trimmedId, 'view');
            return;
        }
        const request: VotingWidgetOpenRecordRequest = {
            entityName,
            primaryKey: [{ fieldName: 'ID', value: trimmedId }],
            openMode: 'default',
        };
        if (this._widgetHostProps?.onOpenRecord) {
            void this._widgetHostProps.onOpenRecord(request);
            return;
        }
        if (this.navigationService) {
            this.navigationService.OpenEntityRecord(entityName, CompositeKey.FromID(trimmedId));
            return;
        }
        void this.onOpenRecord(request);
    }
}
