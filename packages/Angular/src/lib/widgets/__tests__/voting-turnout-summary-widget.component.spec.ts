// @vitest-environment jsdom
/**
 * Unit and DOM tests for VotingTurnoutSummaryWidgetComponent:
 * ClassFactory registration, WidgetDiscoveryMetadata (including mobile & tray surfaces),
 * stat tiles & MJ primitives rendering, zero-turnout boundary cases, quorum evaluation,
 * batched RunViews loading, permission-restricted fallback, and static hygiene checks.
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
import {
    ComputeTurnoutSummary,
    LoadVotingTurnoutSummaryWidget,
    VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
    VOTING_TURNOUT_SUMMARY_WIDGET_METADATA,
    VotingTurnoutSummaryWidgetComponent,
    type TurnoutElectionRow,
    type TurnoutEligibleVoterRow,
    type TurnoutParticipationRow,
} from '../voting-turnout-summary-widget.component';
import {
    VOTING_ENTITY_ELECTIONS,
    VOTING_ENTITY_ELIGIBLE_VOTERS,
    VOTING_ENTITY_PARTICIPATIONS,
    VOTING_SOURCE_APP,
    type VotingWidgetHostProps,
} from '../voting-widget-base';

const here = dirname(fileURLToPath(import.meta.url));
const WIDGET_PATH = resolve(here, '../voting-turnout-summary-widget.component.ts');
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
    const mockUser = { ID: 'user-1', Name: 'Election Inspector', Email: 'inspector@example.org' } as UserInfo;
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
        surface: 'dashboard',
        placementId: 'pl-turnout-1',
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

describe('VotingTurnoutSummaryWidgetComponent', () => {
    it('registers in ClassFactory under BaseDashboardPart and is discoverable via DiscoverCompiledWidgets', () => {
        LoadVotingTurnoutSummaryWidget();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(VotingTurnoutSummaryWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const found = discovered.find((w) => w.CompiledWidgetClassName === VOTING_TURNOUT_SUMMARY_WIDGET_CLASS);
        expect(found).toBeDefined();
        expect(found?.Kind).toBe('compiled-angular');
    });

    it('declares WidgetDiscoveryMetadata matching AC-1 surfaces, icon, kind, and catalog fields', () => {
        const meta = VotingTurnoutSummaryWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(VOTING_TURNOUT_SUMMARY_WIDGET_METADATA);
        expect(meta.id).toBe('VotingTurnoutSummaryWidget');
        expect(meta.title).toBe('Turnout Summary');
        expect(meta.description.length).toBeGreaterThan(10);
        expect(meta.category).toBe('Governance & Voting');
        expect(meta.icon).toBe('fa-solid fa-chart-pie');
        expect(meta.Icon).toBe('fa-solid fa-chart-pie');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.classRegistrationKey).toBe('VotingTurnoutSummaryWidget');
        expect(meta.CompiledWidgetClassName).toBe('VotingTurnoutSummaryWidget');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'tray']);
        expect(meta.defaultSpan).toEqual({ colSpan: 6, rowSpan: 2 });
        expect(meta.sourceApp).toBe(VOTING_SOURCE_APP);
    });

    it('handles zero-turnout boundary cases cleanly without NaN or Infinity', () => {
        const elections: TurnoutElectionRow[] = [
            {
                ID: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
                Name: 'Zero Roll Election',
                Status: 'Open',
                Configuration: JSON.stringify({ Quorum: { Kind: 'Percent', Value: 50 } }),
            },
            {
                ID: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
                Name: 'Zero Cast Election',
                Status: 'Open',
                Configuration: JSON.stringify({ Quorum: { Kind: 'Count', Value: 2 } }),
            },
        ];
        const eligible: TurnoutEligibleVoterRow[] = [
            { ID: 'ev-1', ElectionID: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', Status: 'Eligible' },
            { ID: 'ev-2', ElectionID: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', Status: 'Eligible' },
            { ID: 'ev-3', ElectionID: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', Status: 'Removed' },
        ];

        const summary = ComputeTurnoutSummary({
            elections,
            eligibleVoters: eligible,
            participations: [],
        });

        expect(summary.TotalEligible).toBe(2);
        expect(summary.TotalVoted).toBe(0);
        expect(summary.AggregateTurnoutPercent).toBe(0);
        expect(summary.AggregateTurnoutLabel).toBe('0%');
        expect(Number.isNaN(summary.AggregateTurnoutPercent)).toBe(false);
        expect(summary.HeaderBadgeText).toBe('0% Turnout');
        expect(summary.QuorumConfiguredCount).toBe(2);
        expect(summary.QuorumMetCount).toBe(0);

        const zeroRollRow = summary.VisibleElections.find(
            (r) => r.ElectionId === 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        );
        expect(zeroRollRow?.EligibleCount).toBe(0);
        expect(zeroRollRow?.VotedCount).toBe(0);
        expect(zeroRollRow?.TurnoutPercent).toBe(0);
        expect(zeroRollRow?.QuorumMet).toBe(false);
        expect(zeroRollRow?.ChannelSummary).toBe('No ballots cast');

        const zeroCastRow = summary.VisibleElections.find(
            (r) => r.ElectionId === 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        );
        expect(zeroCastRow?.EligibleCount).toBe(2);
        expect(zeroCastRow?.VotedCount).toBe(0);
        expect(zeroCastRow?.TurnoutPercent).toBe(0);
        expect(zeroCastRow?.QuorumMet).toBe(false);
    });

    it('renders stat tiles, mj-card, mj-row, mj-badge, and mj-icon with batched RunViews', async () => {
        const provider = makeMockProvider({
            [VOTING_ENTITY_ELECTIONS]: true,
            [VOTING_ENTITY_ELIGIBLE_VOTERS]: true,
            [VOTING_ENTITY_PARTICIPATIONS]: true,
        });

        const mockRv = new RunView(null);
        const runViewSpy = vi.spyOn(mockRv, 'RunView').mockResolvedValue(
            makeResult<TurnoutElectionRow>([
                {
                    ID: '11111111-1111-1111-1111-111111111111',
                    Name: '2026 Annual General Meeting',
                    Status: 'Open',
                    Configuration: JSON.stringify({ Quorum: { Kind: 'Percent', Value: 50 } }),
                },
            ]),
        );
        const runViewsSpy = vi.spyOn(mockRv, 'RunViews').mockResolvedValue([
            makeResult<TurnoutEligibleVoterRow>([
                { ID: 'ev-1', ElectionID: '11111111-1111-1111-1111-111111111111', Status: 'Eligible' },
                { ID: 'ev-2', ElectionID: '11111111-1111-1111-1111-111111111111', Status: 'Eligible' },
                { ID: 'ev-3', ElectionID: '11111111-1111-1111-1111-111111111111', Status: 'Eligible' },
                { ID: 'ev-4', ElectionID: '11111111-1111-1111-1111-111111111111', Status: 'Eligible' },
            ]),
            makeResult<TurnoutParticipationRow>([
                { ID: 'p-1', ElectionID: '11111111-1111-1111-1111-111111111111', Channel: 'Online' },
                { ID: 'p-2', ElectionID: '11111111-1111-1111-1111-111111111111', Channel: 'Online' },
                { ID: 'p-3', ElectionID: '11111111-1111-1111-1111-111111111111', Channel: 'Paper' },
            ]),
        ]);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(mockRv);

        const fixture = TestBed.createComponent(VotingTurnoutSummaryWidgetComponent);
        const component = fixture.componentInstance;
        const hostProps = makeHostProps({ surface: 'dashboard' });
        component.Provider = provider;
        component.WidgetHostProps = hostProps;

        fixture.detectChanges();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await fixture.whenStable();
        fixture.detectChanges();

        expect(runViewSpy).toHaveBeenCalledTimes(1);
        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(runViewsSpy.mock.calls[0]?.[0]?.length).toBe(2);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-card')).not.toBeNull();
        const tiles = host.querySelectorAll('mj-stat-tile');
        expect(tiles.length).toBe(4);
        const tileText = Array.from(tiles).map((t) => t.textContent?.replace(/\s+/g, ' ').trim() ?? '');
        expect(tileText[0]).toContain('Turnout');
        expect(tileText[0]).toContain('75%');
        expect(tileText[1]).toContain('Votes Cast');
        expect(tileText[1]).toContain('3');
        expect(tileText[2]).toContain('Eligible Voters');
        expect(tileText[2]).toContain('4');
        expect(tileText[3]).toContain('Quorum Met');
        expect(tileText[3]).toContain('1/1');

        expect(host.querySelectorAll('mj-row').length).toBe(1);
        expect(host.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(2);
        expect(host.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(1);
        expect(host.textContent).toContain('2026 Annual General Meeting');
        expect(host.textContent).toContain('75% · Quorum met');
    });

    it('degrades gracefully on compact tray surface and when roll/participation CanRead is false', async () => {
        const provider = makeMockProvider({
            [VOTING_ENTITY_ELECTIONS]: true,
            [VOTING_ENTITY_ELIGIBLE_VOTERS]: false,
            [VOTING_ENTITY_PARTICIPATIONS]: false,
        });

        const mockRv = new RunView(null);
        vi.spyOn(mockRv, 'RunView').mockResolvedValue(
            makeResult<TurnoutElectionRow>([
                {
                    ID: '11111111-1111-1111-1111-111111111111',
                    Name: '2026 Annual General Meeting',
                    Status: 'Open',
                    Configuration: null,
                },
            ]),
        );
        const runViewsSpy = vi.spyOn(mockRv, 'RunViews');
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(mockRv);

        const fixture = TestBed.createComponent(VotingTurnoutSummaryWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        component.WidgetHostProps = makeHostProps({
            surface: 'tray',
            sizeClass: 'sm',
            hostContext: { isCompact: true },
        });

        await component.loadContent();
        fixture.detectChanges();

        expect(runViewsSpy).not.toHaveBeenCalled();
        expect(component.Summary.AccessRestricted).toBe(true);
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-card.voting-widget-compact')).not.toBeNull();
        expect(host.querySelectorAll('mj-stat-tile').length).toBe(2);
        expect(host.textContent).toContain('Voting Administrator or Election Inspector');
    });

    it('enforces strict hygiene: no raw colors, no localStorage, no any, and FA6 Solid icons only', () => {
        const src = readFileSync(WIDGET_PATH, 'utf8');
        expect(src.match(RAW_COLOR_PATTERN)).toBeNull();
        expect(src).not.toContain('localStorage');
        expect(src).not.toMatch(/:\s*any\b|\bas\s+any\b/);
        expect(src).not.toMatch(/\bfa-(?:regular|light|thin|duotone)\b/);
    });
});
