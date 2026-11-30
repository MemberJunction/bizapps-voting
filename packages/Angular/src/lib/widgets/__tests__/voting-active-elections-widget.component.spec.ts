// @vitest-environment jsdom
/**
 * Unit and DOM tests for VotingActiveElectionsWidgetComponent:
 * ClassFactory registration, WidgetDiscoveryMetadata, batched RunView/RunViews loading,
 * VotingEngineBase O(1) type resolution, MJ primitives rendering, empty/error states,
 * Markdown stripping, and static token/hygiene compliance.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
    RunView,
    type EntityInfo,
    type EntityUserPermissionInfo,
    type IMetadataProvider,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { VotingEngineBase } from '@mj-biz-apps/voting-engine-base';
import type { mjBizAppsVotingElectionTypeEntity } from '@mj-biz-apps/voting-entities';
import {
    ComputeActiveElectionsSummary,
    LoadVotingActiveElectionsWidget,
    VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
    VOTING_ACTIVE_ELECTIONS_WIDGET_METADATA,
    VotingActiveElectionsWidgetComponent,
    type ActiveElectionContestRow,
    type ActiveElectionRow,
} from '../voting-active-elections-widget.component';
import { VOTING_SOURCE_APP, type VotingWidgetHostProps } from '../voting-widget-base';

const here = dirname(fileURLToPath(import.meta.url));
const BASE_PATH = resolve(here, '../voting-widget-base.ts');
const WIDGET_PATH = resolve(here, '../voting-active-elections-widget.component.ts');
const RAW_COLOR_PATTERN = new RegExp('#[0-9a-fA-F]{3,8}\\b|\\b(?:rg' + 'ba?|hs' + 'la?)\\(', 'g');

function makeResult<T>(results: T[], success = true, errorMessage = ''): RunViewResult<T> {
    return {
        Success: success,
        Results: results,
        RowCount: results.length,
        TotalRowCount: results.length,
        ExecutionTime: 1,
        ErrorMessage: errorMessage,
    };
}

function makeMockEntityInfo(name: string, canRead: boolean): EntityInfo {
    const perms: Partial<EntityUserPermissionInfo> = {
        CanRead: canRead,
        CanCreate: false,
        CanUpdate: false,
        CanDelete: false,
    };
    const info: Partial<EntityInfo> = {
        Name: name,
        GetUserPermisions: () => perms as EntityUserPermissionInfo,
    };
    return info as EntityInfo;
}

function makeMockProvider(canReadMap?: Record<string, boolean>): IMetadataProvider {
    const mockUser = { ID: 'user-1', Name: 'Test Voter', Email: 'voter@example.org' } as UserInfo;
    const provider: Partial<IMetadataProvider> = {
        CurrentUser: mockUser,
        Entities: canReadMap
            ? Object.entries(canReadMap).map(([name, canRead]) => makeMockEntityInfo(name, canRead))
            : [],
        EntityByName: (name: string) => {
            if (!canReadMap || !(name in canReadMap)) return undefined;
            return makeMockEntityInfo(name, canReadMap[name]);
        },
    };
    return provider as IMetadataProvider;
}

function makeHostProps(overrides: Partial<VotingWidgetHostProps> = {}): VotingWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'home',
        placementId: 'pl-active-1',
        sizeClass: 'md',
        hostContext: { applicationName: 'MJExplorer' },
        userSettings: {},
        onOpenRecord: vi.fn(),
        onInvokeAction: vi.fn(async () => ({ success: true })),
        onNotify: vi.fn(),
        onSaveUserSettings: vi.fn(),
        ...overrides,
    };
}

beforeAll(() => {
    try {
        getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
        // Test environment already initialized in the same worker
    }
});

afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
});

describe('VotingActiveElectionsWidgetComponent', () => {
    it('registers in ClassFactory under BaseDashboardPart and is discoverable via DiscoverCompiledWidgets', () => {
        LoadVotingActiveElectionsWidget();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(VotingActiveElectionsWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const found = discovered.find((w) => w.CompiledWidgetClassName === VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS);
        expect(found).toBeDefined();
        expect(found?.Kind).toBe('compiled-angular');
    });

    it('declares WidgetDiscoveryMetadata matching AC-1 surfaces, icon, kind, and catalog fields', () => {
        const meta = VotingActiveElectionsWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(VOTING_ACTIVE_ELECTIONS_WIDGET_METADATA);
        expect(meta.id).toBe('VotingActiveElectionsWidget');
        expect(meta.title).toBe('Active Elections');
        expect(meta.description.length).toBeGreaterThan(10);
        expect(meta.category).toBe('Governance & Voting');
        expect(meta.icon).toBe('fa-solid fa-check-to-slot');
        expect(meta.Icon).toBe('fa-solid fa-check-to-slot');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.classRegistrationKey).toBe('VotingActiveElectionsWidget');
        expect(meta.CompiledWidgetClassName).toBe('VotingActiveElectionsWidget');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.defaultSpan).toEqual({ colSpan: 6, rowSpan: 2 });
        expect(meta.sourceApp).toBe(VOTING_SOURCE_APP);
    });

    it('computes urgency ordering, Markdown stripping, and caps cleanly in ComputeActiveElectionsSummary', () => {
        const elections: ActiveElectionRow[] = [
            {
                ID: '11111111-1111-1111-1111-111111111111',
                Name: '### **Fall Bylaw Amendment**',
                Description: 'See [charter](https://example.org) for `details`',
                ElectionTypeID: 'type-1',
                Status: 'Ready',
                SecrecyMode: 'Secret',
                AssuranceTier: 'Standard',
                OpensAt: '2026-12-10T00:00:00Z',
                ClosesAt: '2026-12-20T00:00:00Z',
                NominationsCloseAt: null,
            },
            {
                ID: '22222222-2222-2222-2222-222222222222',
                Name: 'Board of Directors 2026',
                Description: 'Annual board election',
                ElectionTypeID: 'type-2',
                Status: 'Open',
                SecrecyMode: 'Secret',
                AssuranceTier: 'HighAssurance',
                OpensAt: '2026-11-20T00:00:00Z',
                ClosesAt: '2026-12-01T12:00:00Z',
                NominationsCloseAt: null,
            },
            {
                ID: '33333333-3333-3333-3333-333333333333',
                Name: 'Committee Chair Nominations',
                Description: null,
                ElectionTypeID: 'type-1',
                Status: 'Nominations',
                SecrecyMode: 'Open',
                AssuranceTier: 'Standard',
                OpensAt: null,
                ClosesAt: null,
                NominationsCloseAt: '2026-12-05T00:00:00Z',
            },
        ];
        const contests: ActiveElectionContestRow[] = [
            { ID: 'c-1', ElectionID: '22222222-2222-2222-2222-222222222222' },
            { ID: 'c-2', ElectionID: '22222222-2222-2222-2222-222222222222' },
            { ID: 'c-3', ElectionID: '11111111-1111-1111-1111-111111111111' },
        ];
        const typeNames = new Map<string, string>([
            ['type-1', 'Motion'],
            ['type-2', 'Board Election'],
        ]);

        const summary = ComputeActiveElectionsSummary({
            elections,
            contests,
            electionTypeNamesById: typeNames,
            maxItems: 2,
            nowMs: Date.parse('2026-11-29T12:00:00Z'),
        });

        expect(summary.TotalCount).toBe(3);
        expect(summary.OpenCount).toBe(1);
        expect(summary.NominationsCount).toBe(1);
        expect(summary.ReadyCount).toBe(1);
        expect(summary.TotalContests).toBe(3);
        expect(summary.ShowingCount).toBe(2);
        expect(summary.HasOverflow).toBe(true);
        expect(summary.VisibleElections.map((e) => e.Status)).toEqual(['Open', 'Nominations']);
        expect(summary.VisibleElections[0]?.ContestCount).toBe(2);
        expect(summary.VisibleElections[0]?.ElectionTypeName).toBe('Board Election');

        const full = ComputeActiveElectionsSummary({
            elections,
            contests,
            electionTypeNamesById: typeNames,
            includeUpcoming: true,
        });
        const readyItem = full.VisibleElections.find((e) => e.Status === 'Ready');
        expect(readyItem?.Name).toBe('Fall Bylaw Amendment');
        expect(readyItem?.Name).not.toContain('###');
        expect(readyItem?.SummaryPreview).toBe('See charter for details');
    });

    it('renders mj-card, mj-stat-tile, mj-row, mj-badge, and mj-icon with batched RunViews and zero N+1', async () => {
        const provider = makeMockProvider();
        const configSpy = vi.spyOn(VotingEngineBase.Instance, 'Config').mockResolvedValue(undefined);
        vi.spyOn(VotingEngineBase.Instance, 'ElectionTypes', 'get').mockReturnValue([
            { ID: 't-board', Name: 'Board Election' } as mjBizAppsVotingElectionTypeEntity,
        ]);

        const mockRv = new RunView(null);
        const runViewSpy = vi.spyOn(mockRv, 'RunView').mockResolvedValue(
            makeResult<ActiveElectionRow>([
                {
                    ID: '11111111-1111-1111-1111-111111111111',
                    Name: '2026 Board Election',
                    Description: 'Select board trustees',
                    ElectionTypeID: 't-board',
                    Status: 'Open',
                    SecrecyMode: 'Secret',
                    AssuranceTier: 'Standard',
                    OpensAt: '2026-11-20T00:00:00Z',
                    ClosesAt: '2026-12-15T00:00:00Z',
                    NominationsCloseAt: null,
                },
            ]),
        );
        const runViewsSpy = vi.spyOn(mockRv, 'RunViews').mockResolvedValue([
            makeResult<ActiveElectionContestRow>([
                { ID: 'c-1', ElectionID: '11111111-1111-1111-1111-111111111111' },
                { ID: 'c-2', ElectionID: '11111111-1111-1111-1111-111111111111' },
            ]),
        ]);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(mockRv);

        const fixture = TestBed.createComponent(VotingActiveElectionsWidgetComponent);
        const component = fixture.componentInstance;
        const hostProps = makeHostProps();
        component.Provider = provider;
        component.WidgetHostProps = hostProps;

        fixture.detectChanges();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await fixture.whenStable();
        fixture.detectChanges();

        expect(configSpy).toHaveBeenCalledTimes(1);
        expect(runViewSpy).toHaveBeenCalledTimes(1);
        expect(runViewSpy.mock.calls[0]?.[0]?.ResultType).toBe('simple');
        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(runViewsSpy.mock.calls[0]?.[0]?.[0]?.EntityName).toBe('MJ_BizApps_Voting: Contests');
        expect(runViewsSpy.mock.calls[0]?.[0]?.[0]?.ResultType).toBe('simple');

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-card')).not.toBeNull();
        expect(host.querySelectorAll('mj-stat-tile').length).toBe(4);
        expect(host.querySelectorAll('mj-row').length).toBe(1);
        expect(host.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(2);
        expect(host.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(1);
        expect(host.textContent).toContain('2026 Board Election');
        expect(host.textContent).toContain('Board Election');
        expect(host.textContent).toContain('2 contests');

        const rowEl = host.querySelector('mj-row') as HTMLElement;
        rowEl.click();
        expect(hostProps.onOpenRecord).toHaveBeenCalledWith({
            entityName: 'MJ_BizApps_Voting: Elections',
            primaryKey: [{ fieldName: 'ID', value: '11111111-1111-1111-1111-111111111111' }],
            openMode: 'default',
        });
    });

    it('renders empty state cleanly when no active elections exist', async () => {
        const provider = makeMockProvider();
        vi.spyOn(VotingEngineBase.Instance, 'Config').mockResolvedValue(undefined);
        vi.spyOn(VotingEngineBase.Instance, 'ElectionTypes', 'get').mockReturnValue([]);

        const mockRv = new RunView(null);
        vi.spyOn(mockRv, 'RunView').mockResolvedValue(makeResult<ActiveElectionRow>([]));
        const runViewsSpy = vi.spyOn(mockRv, 'RunViews');
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(mockRv);

        const fixture = TestBed.createComponent(VotingActiveElectionsWidgetComponent);
        fixture.componentInstance.Provider = provider;
        fixture.componentInstance.WidgetHostProps = makeHostProps();

        await fixture.componentInstance.loadContent();
        fixture.detectChanges();

        expect(runViewsSpy).not.toHaveBeenCalled();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-card')).not.toBeNull();
        expect(host.querySelectorAll('mj-row').length).toBe(0);
        expect(host.textContent).toContain('No open or upcoming elections right now.');
    });

    it('enforces strict hygiene: no raw colors, no localStorage, no any, and FA6 Solid icons only', () => {
        for (const filePath of [BASE_PATH, WIDGET_PATH]) {
            const src = readFileSync(filePath, 'utf8');
            expect(src.match(RAW_COLOR_PATTERN)).toBeNull();
            expect(src).not.toContain('localStorage');
            expect(src).not.toMatch(/:\s*any\b|\bas\s+any\b/);
            expect(src).not.toMatch(/\bfa-(?:regular|light|thin|duotone)\b/);
        }
    });
});
