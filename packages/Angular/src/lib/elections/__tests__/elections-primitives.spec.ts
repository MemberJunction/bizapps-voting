// @vitest-environment jsdom
/**
 * Unit tests for Elections dashboard, overview, and turnout shells —
 * bare frameless <mj-surface> wrappers, <mj-stat-tile> KPIs, <mj-card>,
 * <mj-badge>, <mj-row>, <mj-icon>, package caret pins, and token hygiene.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { RunView } from '@memberjunction/core';
import { VotingEngineBase } from '@mj-biz-apps/voting-engine-base';
import { VotingApiService } from '../../shared/voting-api.service';
import { TurnoutTabComponent } from '../tabs/turnout.tab';
import { OverviewTabComponent } from '../tabs/overview.tab';
import { VotingElectionsResource } from '../elections.resource';

const here = dirname(fileURLToPath(import.meta.url));
const ELECTIONS_RESOURCE_PATH = resolve(here, '../elections.resource.ts');
const OVERVIEW_TAB_PATH = resolve(here, '../tabs/overview.tab.ts');
const TURNOUT_TAB_PATH = resolve(here, '../tabs/turnout.tab.ts');
const WIZARD_PATH = resolve(here, '../election-wizard.component.ts');
const PACKAGE_JSON_PATH = resolve(here, '../../../../package.json');
const RAW_COLOR_PATTERN = new RegExp('#[0-9a-fA-F]{3,8}\\b|\\b(?:rg' + 'ba?|hs' + 'la?)\\(', 'g');

beforeAll(() => {
    try {
        getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
        // Test environment already initialized in the same worker
    }
});

afterEach(() => {
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
});

describe('Elections Primitives Adoption', () => {
    it('TurnoutTabComponent renders bare frameless <mj-surface> KPI wrapper, 4 <mj-stat-tile> KPIs, and <mj-card> breakdowns', async () => {
        const mockApi: Pick<VotingApiService, 'GetTurnout'> = {
            GetTurnout: vi.fn().mockResolvedValue({
                Success: true,
                Output: {
                    Eligible: 120,
                    Voted: 78,
                    TurnoutPercent: 65,
                    QuorumMet: true,
                    ByChannel: { Online: 70, Paper: 8 },
                    ByMethod: { 'Magic link': 70, 'Control number': 8 },
                },
            }),
        };

        TestBed.configureTestingModule({
            providers: [{ provide: VotingApiService, useValue: mockApi }],
        });

        const fixture = TestBed.createComponent(TurnoutTabComponent);
        const component = fixture.componentInstance;
        component.ElectionID = 'el-1';
        component.ElectionStatus = 'Open';
        await component.Load();
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const shell = host.querySelector('mj-surface.turnout-shell');
        expect(shell).not.toBeNull();
        expect(shell?.classList.contains('mj-surface-bare')).toBe(true);
        expect(shell?.classList.contains('mj-surface-frameless')).toBe(true);
        expect(shell?.getAttribute('style')).toContain('--_mj-surface-explicit-padding: var(--mj-space-0)');

        const kpiSurface = host.querySelector('mj-surface.kpis-surface');
        expect(kpiSurface).not.toBeNull();
        expect(kpiSurface?.classList.contains('mj-surface-bare')).toBe(true);
        expect(kpiSurface?.classList.contains('mj-surface-frameless')).toBe(true);
        expect(kpiSurface?.getAttribute('style')).toContain('--_mj-surface-explicit-padding: var(--mj-space-0)');

        const tiles = kpiSurface?.querySelectorAll('mj-stat-tile');
        expect(tiles?.length).toBe(4);
        const tileText = Array.from(tiles ?? []).map((t) => t.textContent?.replace(/\s+/g, ' ').trim() ?? '');
        expect(tileText[0]).toContain('Eligible voters');
        expect(tileText[0]).toContain('120');
        expect(tileText[1]).toContain('Voted');
        expect(tileText[1]).toContain('78');
        expect(tileText[2]).toContain('Turnout');
        expect(tileText[2]).toContain('65');
        expect(tileText[3]).toContain('Quorum');
        expect(tileText[3]).toContain('Met');
        expect(tiles?.[3]?.querySelector('mj-badge')?.textContent?.trim()).toBe('Met');

        const cards = host.querySelectorAll('.breakdowns mj-card');
        expect(cards.length).toBe(2);
        expect(cards[0]?.textContent).toContain('By channel');
        expect(cards[1]?.textContent).toContain('By sign-in method');

        // Verify warning and neutral quorum states through real Load() updates
        const getTurnoutSpy = mockApi.GetTurnout as ReturnType<typeof vi.fn>;
        getTurnoutSpy.mockResolvedValueOnce({
            Success: true,
            Output: { Eligible: 100, Voted: 15, TurnoutPercent: 15, QuorumMet: false },
        });
        await component.Load();
        fixture.detectChanges();
        const warnQuorumTile = host.querySelectorAll('mj-surface.kpis-surface mj-stat-tile')[3];
        expect(warnQuorumTile?.textContent).toContain('Not met');
        expect(warnQuorumTile?.querySelector('mj-badge')?.textContent?.trim()).toBe('Pending');
        expect(warnQuorumTile?.getAttribute('style')).toContain('--mj-tone-warning-bg');

        getTurnoutSpy.mockResolvedValueOnce({
            Success: true,
            Output: { Eligible: 100, Voted: 15, TurnoutPercent: 15 },
        });
        await component.Load();
        fixture.detectChanges();
        const neutralQuorumTile = host.querySelectorAll('mj-surface.kpis-surface mj-stat-tile')[3];
        expect(neutralQuorumTile?.textContent).toContain('None required');
        expect(neutralQuorumTile?.querySelector('mj-badge')).toBeNull();
    });

    it('OverviewTabComponent renders bare frameless <mj-surface> shell, <mj-stat-tile> KPIs, <mj-card> sections, <mj-badge>, and <mj-row>', async () => {
        const mockApi: Partial<VotingApiService> = {};
        TestBed.configureTestingModule({
            providers: [{ provide: VotingApiService, useValue: mockApi }],
        });

        const fixture = TestBed.createComponent(OverviewTabComponent);
        const component = fixture.componentInstance;
        component.IsAdministrator = true;
        component.Election = {
            ID: 'el-1',
            Name: '2026 Board Election',
            Description: 'Annual board election',
            Status: 'Open',
            ElectionType: 'Board Election',
            SecrecyMode: 'Secret',
            AssuranceTier: 'Standard',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Voters',
            ResultsMinCast: 5,
            AllowRevote: false,
            TimeZone: 'UTC',
            RecordDate: null,
            OpensAt: null,
            ClosesAt: null,
            RollFrozenAt: null,
            RollHash: null,
            Configuration: null,
        };
        component.Contests = [
            { ID: 'c-1', Name: 'Chair', Kind: 'Office', Seats: 1, TallyMethod: 'Plurality', Threshold: 'None' },
            { ID: 'c-2', Name: 'Directors', Kind: 'Office', Seats: 2, TallyMethod: 'Approval', Threshold: 'None' },
        ];
        component.Nominations = [
            {
                ID: 'n-1',
                ContestID: 'c-1',
                Contest: 'Chair',
                NomineePerson: 'Ada Lovelace',
                NominatedByPerson: 'Grace Hopper',
                Status: 'Approved',
                Statement: 'Platform statement',
                SubmittedAt: '2026-11-01T00:00:00Z',
                DecidedAt: '2026-11-02T00:00:00Z',
                DecisionNotes: null,
            },
        ];
        component.Anchors = [
            { ID: 'a-1', Entity: 'MJ_BizApps_Committees: Meetings', RecordID: 'm-1', Role: 'Agenda', IsPrimary: true },
        ];
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const shell = host.querySelector('mj-surface.overview-shell');
        expect(shell).not.toBeNull();
        expect(shell?.classList.contains('mj-surface-bare')).toBe(true);
        expect(shell?.classList.contains('mj-surface-frameless')).toBe(true);

        const kpiSurface = host.querySelector('mj-surface.overview-kpis');
        expect(kpiSurface).not.toBeNull();
        expect(kpiSurface?.classList.contains('mj-surface-bare')).toBe(true);
        expect(kpiSurface?.classList.contains('mj-surface-frameless')).toBe(true);

        const tiles = kpiSurface?.querySelectorAll('mj-stat-tile');
        expect(tiles?.length).toBe(4);
        expect(tiles?.[0]?.textContent).toContain('Contests');
        expect(tiles?.[0]?.textContent).toContain('2');
        expect(tiles?.[1]?.textContent).toContain('Total seats');
        expect(tiles?.[1]?.textContent).toContain('3');

        const cards = host.querySelectorAll('mj-card.overview-card');
        expect(cards.length).toBe(5);
        expect(host.querySelector('voting-status-chip mj-badge')?.textContent?.trim()).toBe('Open');

        const anchorRows = host.querySelectorAll('.anchor-list mj-row');
        expect(anchorRows.length).toBe(1);
        const anchorBadges = anchorRows[0]?.querySelectorAll('mj-badge');
        expect(anchorBadges?.length).toBe(2);
        expect(anchorBadges?.[0]?.textContent?.trim()).toBe('Agenda');
        expect(anchorBadges?.[1]?.textContent?.trim()).toBe('Primary');
    });

    it('VotingElectionsResource renders bare frameless <mj-surface> KPI wrapper and <mj-stat-tile> summary KPIs', async () => {
        const configSpy = vi.spyOn(VotingEngineBase.Instance, 'Config').mockResolvedValue(true);
        const typesSpy = vi.spyOn(VotingEngineBase.Instance, 'ElectionTypes', 'get').mockReturnValue([]);
        const mockRunViewInstance = new RunView(null);
        const runViewMethodSpy = vi.spyOn(mockRunViewInstance, 'RunView').mockResolvedValue({
            Success: true,
            Results: [
                {
                    ID: 'e-1',
                    Name: 'Board Election',
                    ElectionTypeID: 't-1',
                    Status: 'Open',
                    SecrecyMode: 'Secret',
                    AssuranceTier: 'Standard',
                    RecordDate: null,
                    OpensAt: null,
                    ClosesAt: null,
                },
                {
                    ID: 'e-2',
                    Name: 'Charter Amendment',
                    ElectionTypeID: 't-2',
                    Status: 'Draft',
                    SecrecyMode: 'Secret',
                    AssuranceTier: 'Standard',
                    RecordDate: null,
                    OpensAt: null,
                    ClosesAt: null,
                },
                {
                    ID: 'e-3',
                    Name: 'Accreditation Referendum',
                    ElectionTypeID: 't-3',
                    Status: 'Certified',
                    SecrecyMode: 'Secret',
                    AssuranceTier: 'Standard',
                    RecordDate: null,
                    OpensAt: null,
                    ClosesAt: null,
                },
            ],
            UserView: null!,
            RowCount: 3,
            TotalRowCount: 3,
            ExecutionTime: 1,
            ErrorMessage: '',
        });
        const rvSpy = vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(mockRunViewInstance);

        try {
            const fixture = TestBed.createComponent(VotingElectionsResource);
            fixture.detectChanges();
            await fixture.componentInstance.ngOnInit();
            fixture.detectChanges();
            await fixture.whenStable();

            const host = fixture.nativeElement as HTMLElement;
            const dashboardShell = host.querySelector('mj-surface.elections-dashboard-shell');
            expect(dashboardShell).not.toBeNull();
            expect(dashboardShell?.classList.contains('mj-surface-bare')).toBe(true);
            expect(dashboardShell?.classList.contains('mj-surface-frameless')).toBe(true);
            expect(dashboardShell?.getAttribute('style')).toContain('--_mj-surface-explicit-padding: var(--mj-space-0)');

            const kpiStrip = host.querySelector('mj-surface.elections-kpi-strip');
            expect(kpiStrip).not.toBeNull();
            expect(kpiStrip?.classList.contains('mj-surface-bare')).toBe(true);
            expect(kpiStrip?.classList.contains('mj-surface-frameless')).toBe(true);

            const tiles = kpiStrip?.querySelectorAll('mj-stat-tile');
            expect(tiles?.length).toBe(4);
            expect(tiles?.[0]?.textContent).toContain('3');
            expect(tiles?.[1]?.textContent).toContain('Open voting');
            expect(tiles?.[1]?.textContent).toContain('1');
            expect(tiles?.[2]?.textContent).toContain('In setup');
            expect(tiles?.[2]?.textContent).toContain('1');
            expect(tiles?.[3]?.textContent).toContain('Certified');
            expect(tiles?.[3]?.textContent).toContain('1');

            const statusBadges = host.querySelectorAll('table.grid voting-status-chip mj-badge');
            expect(statusBadges.length).toBe(3);
        } finally {
            rvSpy.mockRestore();
            runViewMethodSpy.mockRestore();
            typesSpy.mockRestore();
            configSpy.mockRestore();
        }
    });

    it('declares @memberjunction/ui-primitives-core and @memberjunction/ng-dashboard-viewer on the 6.3 line and enforces token/icon rules', () => {
        const pkg = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8')) as {
            peerDependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
        };
        expect(pkg.peerDependencies?.['@memberjunction/ui-primitives-core']).toBe('>=6.3.0-edge.4 <6.4.0');
        expect(pkg.peerDependencies?.['@memberjunction/ng-dashboard-viewer']).toBe('>=6.3.0-edge.4 <6.4.0');
        expect(pkg.devDependencies?.['@memberjunction/ui-primitives-core']).toBe('6.3.0-edge.4');
        expect(pkg.devDependencies?.['@memberjunction/ng-dashboard-viewer']).toBe('6.3.0-edge.4');

        for (const filePath of [ELECTIONS_RESOURCE_PATH, OVERVIEW_TAB_PATH, TURNOUT_TAB_PATH, WIZARD_PATH]) {
            const source = readFileSync(filePath, 'utf8');
            expect(source.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
            expect(source).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
            expect(source).not.toMatch(/fa-regular|fa-light|fa-duotone|fa-thin|fa-ballot/);
        }
    });
});
