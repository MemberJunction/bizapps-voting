// @vitest-environment jsdom
/**
 * Unit tests for StatusChipComponent — MJ Badge primitive adoption, tone mapping,
 * FA6 Free Solid icon rendering, and semantic token hygiene.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { ElectionStatus } from '@mj-biz-apps/voting-entities';
import { StatusChipComponent } from '../status-chip.component';

const here = dirname(fileURLToPath(import.meta.url));
const COMPONENT_PATH = resolve(here, '../status-chip.component.ts');
const RAW_COLOR_PATTERN = new RegExp('#[0-9a-fA-F]{3,8}\\b|\\b(?:rg' + 'ba?|hs' + 'la?)\\(', 'g');

interface StatusExpectation {
    status: ElectionStatus;
    tone: 'warning' | 'info' | 'success' | 'error';
    iconClass: string;
}

const EXPECTED_MAPPINGS: readonly StatusExpectation[] = [
    { status: 'Draft', tone: 'warning', iconClass: 'fa-edit' },
    { status: 'Nominations', tone: 'info', iconClass: 'fa-hand-fist' },
    { status: 'Ready', tone: 'info', iconClass: 'fa-circle-check' },
    { status: 'Open', tone: 'success', iconClass: 'fa-circle-check' },
    { status: 'Closed', tone: 'warning', iconClass: 'fa-lock' },
    { status: 'Tallied', tone: 'info', iconClass: 'fa-calculator' },
    { status: 'Certified', tone: 'success', iconClass: 'fa-certificate' },
    { status: 'Cancelled', tone: 'error', iconClass: 'fa-ban' },
];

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

describe('StatusChipComponent (MJ Primitives)', () => {
    it.each(EXPECTED_MAPPINGS)(
        'renders <mj-badge> with $tone tone and FA6 solid $iconClass for status $status',
        async ({ status, tone, iconClass }) => {
            const fixture = TestBed.createComponent(StatusChipComponent);
            fixture.componentRef.setInput('Status', status);
            fixture.detectChanges();
            await fixture.whenStable();

            const host = fixture.nativeElement as HTMLElement;
            const badge = host.querySelector('mj-badge');
            expect(badge).not.toBeNull();
            expect(badge?.classList.contains('mj-badge')).toBe(true);
            expect(badge?.classList.contains('mj-badge-subtle')).toBe(true);
            expect(badge?.classList.contains('mj-badge-pill')).toBe(true);
            expect(badge?.classList.contains('mj-badge-sm')).toBe(true);
            expect(badge?.getAttribute('data-status')).toBe(status);
            expect(badge?.getAttribute('style')).toContain(`--mj-tone-${tone}-bg`);
            expect(badge?.getAttribute('style')).toContain(`--mj-tone-${tone}-text`);
            expect(badge?.textContent?.trim()).toBe(status);

            const icon = badge?.querySelector('i[mjBadgeIcon]');
            expect(icon).not.toBeNull();
            expect(icon?.classList.contains('fa-solid')).toBe(true);
            expect(icon?.classList.contains(iconClass)).toBe(true);
            expect(icon?.getAttribute('aria-hidden')).toBe('true');
        },
    );

    it('renders nothing when Status is undefined', async () => {
        const fixture = TestBed.createComponent(StatusChipComponent);
        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-badge')).toBeNull();
        expect(host.textContent?.trim()).toBe('');
    });

    it('uses OnPush change detection, semantic --mj-* tokens, and zero raw color literals', () => {
        const source = readFileSync(COMPONENT_PATH, 'utf8');
        expect(source).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(source).toContain('ChangeDetectionStrategy.OnPush');
        expect(source.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
        expect(source).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
    });
});
