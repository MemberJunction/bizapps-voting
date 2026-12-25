/**
 * TurnoutTab — live turnout for an election via Voting.GetTurnout. It shows counts only: no
 * results of any kind. While the election is Open it refreshes every 30 seconds.
 *
 * Composes `@memberjunction/ui-primitives-core/angular` (`<mj-surface>`, `<mj-stat-tile>`,
 * `<mj-card>`) with semantic `--mj-*` tokens.
 */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, OnChanges, OnDestroy, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import {
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJStatTileComponent,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import { BaseElectionAdminTab } from '@mj-biz-apps/voting-ng-widgets';
import type { VotingGetTurnoutOutput } from '@mj-biz-apps/voting-entities';
import { VotingApiService } from '../../shared/voting-api.service';
import { ELECTION_COMMON_STYLES } from '../election-styles';

interface BreakdownRow {
    Label: string;
    Count: number;
    Percent: number;
}

const REFRESH_MS = 30000;

@Component({
    selector: 'election-turnout-tab',
    standalone: true,
    imports: [
        CommonModule,
        SharedGenericModule,
        MJButtonDirective,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJStatTileComponent,
        MJSurfaceComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface Level="bare" [Frameless]="true" Padding="none" class="turnout-shell">
            <div class="head">
                <p class="hint">
                    Turnout shows how many eligible voters have voted. It never shows how anyone voted or how the contests are going.
                    @if (IsPolling) {
                        This view refreshes every 30 seconds while voting is open.
                    }
                </p>
                <button type="button" mjButton variant="secondary" size="sm" (click)="Load()" [disabled]="IsLoading">
                    <i class="fa-solid fa-arrows-rotate" [class.fa-spin]="IsLoading"></i> Refresh
                </button>
            </div>

            <div aria-live="polite" class="turnout-body">
                @if (IsLoading && !Turnout) {
                    <div class="state-box"><mj-loading text="Loading turnout..." size="large"></mj-loading></div>
                } @else if (ErrorMessage) {
                    <div class="banner banner-error" role="alert">
                        <i class="fa-solid fa-triangle-exclamation"></i><span>{{ ErrorMessage }}</span>
                        <button type="button" mjButton variant="secondary" size="sm" (click)="Load()">Retry</button>
                    </div>
                } @else if (Turnout) {
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="kpis-surface" aria-label="Turnout KPIs">
                        <div class="kpis">
                            <mj-stat-tile
                                Level="base"
                                Elevation="none"
                                Size="sm"
                                Label="Eligible voters"
                                [Value]="Turnout.Eligible ?? 0"
                                IconName="user"
                                Tone="neutral"
                            />
                            <mj-stat-tile
                                Level="base"
                                Elevation="none"
                                Size="sm"
                                Label="Voted"
                                [Value]="Turnout.Voted ?? 0"
                                IconName="check"
                                Tone="info"
                            />
                            <mj-stat-tile
                                Level="base"
                                Elevation="none"
                                Size="sm"
                                Label="Turnout"
                                [Value]="TurnoutPercentDisplay"
                                Unit="%"
                                IconName="chart-line"
                                Tone="neutral"
                            />
                            <mj-stat-tile
                                Level="base"
                                Elevation="none"
                                Size="sm"
                                Label="Quorum"
                                [Value]="QuorumLabel"
                                [Tone]="QuorumTone"
                                [BadgeText]="QuorumBadge"
                                [BadgeTone]="QuorumTone"
                                IconName="activity"
                            />
                        </div>
                    </mj-surface>

                    <div class="bar-wrap" role="img" [attr.aria-label]="'Turnout ' + (Turnout.TurnoutPercent ?? 0) + ' percent'">
                        <div class="bar-fill" [style.width.%]="Clamp(Turnout.TurnoutPercent ?? 0)"></div>
                    </div>

                    <div class="breakdowns">
                        @if (ByChannel.length > 0) {
                            <mj-card Level="base" Elevation="none" Padding="md" Gap="sm" aria-labelledby="to-channel">
                                <div mjCardHeader><h3 id="to-channel"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> By channel</h3></div>
                                <div mjCardBody>
                                    <ng-container *ngTemplateOutlet="breakdown; context: { $implicit: ByChannel }"></ng-container>
                                </div>
                            </mj-card>
                        }
                        @if (ByMethod.length > 0) {
                            <mj-card Level="base" Elevation="none" Padding="md" Gap="sm" aria-labelledby="to-method">
                                <div mjCardHeader><h3 id="to-method"><i class="fa-solid fa-key" aria-hidden="true"></i> By sign-in method</h3></div>
                                <div mjCardBody>
                                    <ng-container *ngTemplateOutlet="breakdown; context: { $implicit: ByMethod }"></ng-container>
                                </div>
                            </mj-card>
                        }
                    </div>
                    @if (LastUpdated) {
                        <p class="muted small">Updated {{ LastUpdated | date: 'mediumTime' }}</p>
                    }
                }
            </div>
        </mj-surface>

        <ng-template #breakdown let-rows>
            <ul class="bd">
                @for (r of rows; track r.Label) {
                    <li>
                        <span class="bd-label">{{ r.Label }}</span>
                        <span class="bd-track" aria-hidden="true"><span class="bd-fill" [style.width.%]="r.Percent"></span></span>
                        <span class="bd-count">{{ r.Count }}</span>
                    </li>
                }
            </ul>
        </ng-template>
    `,
    styles: [
        ELECTION_COMMON_STYLES,
        `
            .turnout-body { display: flex; flex-direction: column; gap: 1rem; }
            .head { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
            .head .hint { flex: 1; min-width: min(16rem, 100%); }
            .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr)); gap: 0.75rem; }
            .bar-wrap { height: 0.9rem; background: var(--mj-bg-surface-sunken); border-radius: 999px; overflow: hidden; }
            .bar-fill { height: 100%; background: var(--mj-brand-primary); border-radius: 999px; }
            .breakdowns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: 1rem; }
            .breakdowns > * { min-width: 0; }
            .breakdowns h3 { margin: 0; font-size: 1.05rem; color: var(--mj-text-primary); }
            .breakdowns h3 i { color: var(--mj-brand-primary); margin-right: 0.35rem; }
            .bd { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
            .bd li { display: grid; grid-template-columns: minmax(0, 9rem) 1fr 3rem; gap: 0.6rem; align-items: center; }
            .bd-label { color: var(--mj-text-secondary); font-size: 0.9rem; overflow-wrap: break-word; min-width: 0; }
            .bd-track { height: 0.6rem; background: var(--mj-bg-surface-sunken); border-radius: 999px; overflow: hidden; }
            .bd-fill { display: block; height: 100%; background: var(--mj-brand-primary); }
            .bd-count { text-align: right; font-variant-numeric: tabular-nums; color: var(--mj-text-primary); }
            @media (max-width: 480px) {
                .bd li { grid-template-columns: minmax(0, 7rem) 1fr auto; }
            }
        `,
    ],
})
export class TurnoutTabComponent extends BaseElectionAdminTab implements OnChanges, OnDestroy {
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly api = inject(VotingApiService);

    @Output() Changed = new EventEmitter<void>();

    public Turnout: VotingGetTurnoutOutput | null = null;
    public ByChannel: BreakdownRow[] = [];
    public ByMethod: BreakdownRow[] = [];
    public IsLoading = false;
    public ErrorMessage: string | null = null;
    public LastUpdated: Date | null = null;
    public IsPolling = false;

    private timer: ReturnType<typeof setInterval> | null = null;

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['ElectionID']) {
            this.Turnout = null;
            void this.Load();
        }
        if (changes['ElectionID'] || changes['ElectionStatus']) {
            this.syncPolling();
        }
    }

    ngOnDestroy(): void {
        this.stopPolling();
    }

    public get TurnoutPercentDisplay(): string {
        const pct = this.Turnout?.TurnoutPercent ?? 0;
        return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
    }

    public get QuorumLabel(): string {
        if (this.Turnout?.QuorumMet === undefined) {
            return 'None required';
        }
        return this.Turnout.QuorumMet ? 'Met' : 'Not met';
    }

    public get QuorumTone(): PrimitiveTone {
        if (this.Turnout?.QuorumMet === true) {
            return 'success';
        }
        if (this.Turnout?.QuorumMet === false) {
            return 'warning';
        }
        return 'neutral';
    }

    public get QuorumBadge(): string | null {
        if (this.Turnout?.QuorumMet === true) {
            return 'Met';
        }
        if (this.Turnout?.QuorumMet === false) {
            return 'Pending';
        }
        return null;
    }

    public Clamp(percent: number): number {
        return Math.min(100, Math.max(0, percent));
    }

    public async Load(): Promise<void> {
        if (!this.ElectionID) {
            return;
        }
        this.IsLoading = true;
        try {
            const r = await this.api.GetTurnout({ ElectionID: this.ElectionID });
            if (!r.Success || !r.Output) {
                this.ErrorMessage = r.Message ?? 'Turnout could not be retrieved.';
                return;
            }
            this.ErrorMessage = null;
            this.Turnout = r.Output;
            this.ByChannel = this.toRows(r.Output.ByChannel);
            this.ByMethod = this.toRows(r.Output.ByMethod);
            this.LastUpdated = new Date();
        } finally {
            this.IsLoading = false;
            this.cdr.detectChanges();
        }
    }

    private toRows(map: Record<string, number> | undefined): BreakdownRow[] {
        const entries = Object.entries(map ?? {});
        const max = entries.reduce((m, [, n]) => Math.max(m, n), 0);
        return entries
            .map(([Label, Count]) => ({ Label, Count, Percent: max > 0 ? (Count / max) * 100 : 0 }))
            .sort((a, b) => b.Count - a.Count);
    }

    private syncPolling(): void {
        this.stopPolling();
        if (this.ElectionStatus === 'Open') {
            this.IsPolling = true;
            this.timer = setInterval(() => void this.Load(), REFRESH_MS);
        }
    }

    private stopPolling(): void {
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.IsPolling = false;
    }
}
