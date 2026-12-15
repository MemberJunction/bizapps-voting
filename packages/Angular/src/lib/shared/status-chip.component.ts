/**
 * StatusChip — a presentational component for displaying election status.
 * Composes `@memberjunction/ui-primitives-core/angular` (`<mj-badge>`) with semantic tones.
 */
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MJBadgeComponent, MJBadgeIconDirective } from '@memberjunction/ui-primitives-core/angular';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import type { ElectionStatus } from '@mj-biz-apps/voting-entities';

/** Visual presentation mapping for an {@link ElectionStatus}. */
export interface StatusConfig {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    icon: string;
    label: string;
    tone: PrimitiveTone;
}

const STATUS_CONFIG: Record<ElectionStatus, StatusConfig> = {
    Draft: {
        icon: 'fa-solid fa-edit',
        label: 'Draft',
        tone: 'warning',
    },
    Nominations: {
        icon: 'fa-solid fa-hand-fist',
        label: 'Nominations',
        tone: 'info',
    },
    Ready: {
        icon: 'fa-solid fa-circle-check',
        label: 'Ready',
        tone: 'info',
    },
    Open: {
        icon: 'fa-solid fa-circle-check',
        label: 'Open',
        tone: 'success',
    },
    Closed: {
        icon: 'fa-solid fa-lock',
        label: 'Closed',
        tone: 'warning',
    },
    Tallied: {
        icon: 'fa-solid fa-calculator',
        label: 'Tallied',
        tone: 'info',
    },
    Certified: {
        icon: 'fa-solid fa-certificate',
        label: 'Certified',
        tone: 'success',
    },
    Cancelled: {
        icon: 'fa-solid fa-ban',
        label: 'Cancelled',
        tone: 'error',
    },
};

@Component({
    selector: 'voting-status-chip',
    standalone: true,
    imports: [CommonModule, MJBadgeComponent, MJBadgeIconDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (config) {
            <mj-badge
                [Tone]="config.tone"
                Variant="subtle"
                Size="sm"
                [Pill]="true"
                [attr.data-status]="Status"
            >
                <i mjBadgeIcon [class]="config.icon" aria-hidden="true"></i>
                {{ config.label }}
            </mj-badge>
        }
    `,
    styles: [
        `
            :host {
                display: inline-block;
            }
        `,
    ],
})
export class StatusChipComponent {
    @Input() Status?: ElectionStatus;

    /** Resolved tone, icon, and label configuration for the current {@link Status}. */
    public get config(): StatusConfig | undefined {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        return this.Status ? STATUS_CONFIG[this.Status] : undefined;
    }
}
