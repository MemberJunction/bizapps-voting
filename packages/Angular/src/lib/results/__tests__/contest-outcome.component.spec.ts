// @vitest-environment jsdom
/**
 * Unit tests for ContestOutcomeComponent — MJ Card, Row, Badge, and Icon primitive adoption
 * across passed, tied, empty, and ranked running contest outcomes.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { VotingContestOutcome } from '@mj-biz-apps/voting-entities';
import { ContestOutcomeComponent, type ContestResultMeta } from '../contest-outcome.component';

const here = dirname(fileURLToPath(import.meta.url));
const COMPONENT_PATH = resolve(here, '../contest-outcome.component.ts');
const RAW_COLOR_PATTERN = new RegExp('#[0-9a-fA-F]{3,8}\\b|\\b(?:rg' + 'ba?|hs' + 'la?)\\(', 'g');

function makeMeta(overrides: Partial<ContestResultMeta> = {}): ContestResultMeta {
    return {
        ContestID: 'c-1',
        Name: 'Board Chair',
        Kind: 'Office',
        Seats: 1,
        Threshold: 'Majority',
        CustomThreshold: null,
        ThresholdBasis: 'VotesCast',
        TallyMethodName: 'Plurality',
        IsRanked: false,
        OptionLabels: {
            'opt-1': 'Alice',
            'opt-2': 'Bob',
        },
        ...overrides,
    };
}

function makeOutcome(overrides: Partial<VotingContestOutcome> = {}): VotingContestOutcome {
    return {
        ContestID: 'c-1',
        Outcome: 'Passed',
        VotesCast: 10,
        Abstentions: 1,
        QuorumMet: true,
        ThresholdMet: true,
        TieBroken: false,
        Options: [
            { OptionID: 'opt-1', Votes: 7, Position: 1, Outcome: 'Elected' },
            { OptionID: 'opt-2', Votes: 3, Position: 2, Outcome: 'Defeated' },
        ],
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
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
});

describe('ContestOutcomeComponent (MJ Primitives)', () => {
    it('renders <mj-card>, <mj-row>, <mj-badge>, and <mj-icon> for a decided contest outcome', async () => {
        const fixture = TestBed.createComponent(ContestOutcomeComponent);
        fixture.componentRef.setInput('Meta', makeMeta());
        fixture.componentRef.setInput('Outcome', makeOutcome());
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const card = host.querySelector('mj-card.contest');
        expect(card).not.toBeNull();
        expect(card?.classList.contains('mj-card-base')).toBe(true);
        expect(card?.querySelector('[mjCardHeader]')).not.toBeNull();
        expect(card?.querySelector('[mjCardBody]')).not.toBeNull();

        const outcomeBadge = card?.querySelector('mj-badge.outcome-chip');
        expect(outcomeBadge).not.toBeNull();
        expect(outcomeBadge?.getAttribute('style')).toContain('--mj-tone-success-bg');
        expect(outcomeBadge?.textContent?.trim()).toBe('Passed');
        expect(outcomeBadge?.querySelector('i.fa-solid.fa-circle-check')).not.toBeNull();

        const rows = card?.querySelectorAll('mj-row');
        expect(rows?.length).toBeGreaterThanOrEqual(2);
        expect(card?.querySelector('mj-row.threshold')?.textContent).toContain('Passes with more than half');
        expect(card?.querySelector('mj-row.tally-row')?.textContent).toContain('10 ballots counted');
        expect(card?.querySelector('mj-row.tally-row')?.textContent).toContain('1 abstained');

        const icon = card?.querySelector('mj-row.tally-row mj-icon[data-icon-name="check"]');
        expect(icon).not.toBeNull();
        expect(icon?.querySelector('svg')).not.toBeNull();

        const optionBadges = card?.querySelectorAll('table.grid tbody mj-badge');
        expect(optionBadges?.length).toBe(2);
        expect(optionBadges?.[0]?.textContent?.trim()).toBe('Elected');
        expect(optionBadges?.[0]?.getAttribute('style')).toContain('--mj-tone-success-bg');
        expect(optionBadges?.[1]?.textContent?.trim()).toBe('Defeated');
    });

    it('renders warning <mj-badge>, warning <mj-row>, and alert-triangle <mj-icon> for tie cases', async () => {
        const fixture = TestBed.createComponent(ContestOutcomeComponent);
        fixture.componentRef.setInput('Meta', makeMeta({ Threshold: 'None' }));
        fixture.componentRef.setInput(
            'Outcome',
            makeOutcome({
                Outcome: 'Tied',
                TieBroken: true,
                Options: [
                    { OptionID: 'opt-1', Votes: 5, Position: 1, Outcome: 'Tied' },
                    { OptionID: 'opt-2', Votes: 5, Position: 1, Outcome: 'Tied' },
                ],
            }),
        );
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const card = host.querySelector('mj-card.contest');
        expect(card).not.toBeNull();

        const outcomeBadge = card?.querySelector('mj-badge.outcome-chip');
        expect(outcomeBadge?.getAttribute('style')).toContain('--mj-tone-warning-bg');
        expect(outcomeBadge?.textContent?.trim()).toBe('Tied');
        expect(outcomeBadge?.querySelector('i.fa-solid.fa-equals')).not.toBeNull();

        const tallyRow = card?.querySelector('mj-row.tally-row');
        expect(tallyRow).not.toBeNull();
        expect(tallyRow?.getAttribute('style')).toContain('--mj-tone-warning-bg');
        expect(tallyRow?.querySelector('.tie-note')).not.toBeNull();
        expect(tallyRow?.querySelector('i.fa-solid.fa-dice')).not.toBeNull();

        const tieIcon = tallyRow?.querySelector('mj-icon[data-icon-name="alert-triangle"]');
        expect(tieIcon).not.toBeNull();

        const optionBadges = card?.querySelectorAll('table.grid tbody mj-badge');
        expect(optionBadges?.length).toBe(2);
        expect(optionBadges?.[0]?.getAttribute('style')).toContain('--mj-tone-warning-bg');
    });

    it('renders <mj-card>, <mj-row>, and <mj-icon> cleanly when there are no options (empty case)', async () => {
        const fixture = TestBed.createComponent(ContestOutcomeComponent);
        fixture.componentRef.setInput('Meta', makeMeta({ Threshold: 'None', OptionLabels: {} }));
        fixture.componentRef.setInput(
            'Outcome',
            makeOutcome({
                Outcome: 'NoQuorum',
                VotesCast: 0,
                Abstentions: 0,
                QuorumMet: false,
                ThresholdMet: false,
                Options: [],
            }),
        );
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-card.contest')).not.toBeNull();
        expect(host.querySelector('table.grid')).toBeNull();

        const emptyRow = host.querySelector('mj-row.empty-row');
        expect(emptyRow).not.toBeNull();
        expect(emptyRow?.textContent).toContain('No option results are available for this contest.');
        expect(emptyRow?.querySelector('mj-icon[data-icon-name="info"]')).not.toBeNull();
        expect(host.querySelector('mj-badge.outcome-chip')?.textContent?.trim()).toBe('No quorum');
    });

    it('renders running ranked notice and round-by-round IRV table when rounds exist', async () => {
        const fixture = TestBed.createComponent(ContestOutcomeComponent);
        fixture.componentRef.setInput('Meta', makeMeta({ IsRanked: true, TallyMethodName: 'IRV' }));
        fixture.componentRef.setInput('IsRunning', true);
        fixture.componentRef.setInput(
            'Outcome',
            makeOutcome({
                Outcome: 'Running',
                Rounds: [
                    {
                        Round: 1,
                        Tallies: { 'opt-1': 6, 'opt-2': 4 },
                        Elected: ['opt-1'],
                        Excluded: [],
                        Exhausted: 0,
                        Note: 'Majority reached',
                    },
                ],
            }),
        );
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const noteRow = host.querySelector('mj-row.note-row');
        expect(noteRow).not.toBeNull();
        expect(noteRow?.querySelector('mj-icon[data-icon-name="info"]')).not.toBeNull();
        expect(host.querySelector('details.rounds table.rounds-grid')).not.toBeNull();
    });

    it('uses OnPush change detection, semantic --mj-* tokens, FA6 solid icons, and zero raw color literals', () => {
        const source = readFileSync(COMPONENT_PATH, 'utf8');
        expect(source).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(source).toContain('ChangeDetectionStrategy.OnPush');
        expect(source.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
        expect(source).not.toMatch(/fa-regular|fa-light|fa-duotone|fa-thin/);
        expect(source).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
    });
});
