// @vitest-environment jsdom
/**
 * Public API export and tree-shake retention tests for @mj-biz-apps/voting-ng pluggable widgets.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MJGlobal } from '@memberjunction/global';
import { BaseDashboardPart } from '@memberjunction/ng-dashboard-viewer';
import {
    LoadBizAppsVotingClient,
    LoadVotingActiveElectionsWidget,
    LoadVotingTurnoutSummaryWidget,
    VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS,
    VOTING_ACTIVE_ELECTIONS_WIDGET_METADATA,
    VOTING_TURNOUT_SUMMARY_WIDGET_CLASS,
    VOTING_TURNOUT_SUMMARY_WIDGET_METADATA,
    VotingActiveElectionsWidgetComponent,
    VotingTurnoutSummaryWidgetComponent,
} from '../../../public-api';

const here = dirname(fileURLToPath(import.meta.url));
const PUBLIC_API_PATH = resolve(here, '../../../public-api.ts');

describe('packages/Angular/src/public-api.ts widget exports', () => {
    it('exports both widget components, metadata constants, and retention helpers', () => {
        expect(VotingActiveElectionsWidgetComponent).toBeDefined();
        expect(VotingTurnoutSummaryWidgetComponent).toBeDefined();
        expect(typeof LoadVotingActiveElectionsWidget).toBe('function');
        expect(typeof LoadVotingTurnoutSummaryWidget).toBe('function');
        expect(VOTING_ACTIVE_ELECTIONS_WIDGET_METADATA.id).toBe(VOTING_ACTIVE_ELECTIONS_WIDGET_CLASS);
        expect(VOTING_TURNOUT_SUMMARY_WIDGET_METADATA.id).toBe(VOTING_TURNOUT_SUMMARY_WIDGET_CLASS);
    });

    it('LoadBizAppsVotingClient retains both widgets in ClassFactory under BaseDashboardPart', () => {
        LoadBizAppsVotingClient();

        const activeReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'VotingActiveElectionsWidget',
        );
        const turnoutReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'VotingTurnoutSummaryWidget',
        );

        expect(activeReg?.SubClass).toBe(VotingActiveElectionsWidgetComponent);
        expect(turnoutReg?.SubClass).toBe(VotingTurnoutSummaryWidgetComponent);
    });

    it('has zero cross-package re-exports in public-api.ts', () => {
        const src = readFileSync(PUBLIC_API_PATH, 'utf8');
        expect(src).not.toMatch(/\bexport\s+[\s\S]*?\bfrom\s+['"]@/);
    });
});
