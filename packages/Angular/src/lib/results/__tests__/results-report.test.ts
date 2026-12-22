// @vitest-environment jsdom
/**
 * Unit tests for election results report HTML generation and hidden-iframe printing
 * (desktop/Electron compatibility — no window.open pop-ups).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    BuildReportHtml,
    EscapeHtml,
    PRINT_IFRAME_CLEANUP_FALLBACK_MS,
    PrintReport,
    type ReportData,
} from '../results-report';

function makeReportData(overrides: Partial<ReportData> = {}): ReportData {
    return {
        ElectionName: 'Annual Board Election',
        ElectionStatus: 'Certified',
        ResultsTimingText: 'Results are released only after voting closes.',
        IsRunning: false,
        IsFinal: true,
        SnapshotAt: null,
        BallotCount: 42,
        Contests: [
            {
                Meta: {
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
                },
                Outcome: {
                    ContestID: 'c-1',
                    Outcome: 'Passed',
                    VotesCast: 40,
                    Abstentions: 2,
                    QuorumMet: true,
                    ThresholdMet: true,
                    TieBroken: false,
                    Options: [
                        { OptionID: 'opt-1', Votes: 28, Position: 1, Outcome: 'Elected' },
                        { OptionID: 'opt-2', Votes: 12, Position: 2, Outcome: 'Defeated' },
                    ],
                },
            },
        ],
        Certification: {
            ID: 'cert-1',
            Status: 'Certified',
            CertifiedAt: new Date('2026-06-01T12:00:00Z'),
            RollHash: 'abc123',
            BallotSetHash: 'def456',
            ResultsTimingDisclosure: 'Published after close',
            Notes: 'Unanimous verification',
            Certifiers: [
                {
                    ID: 'p-1',
                    PersonName: 'Ada Lovelace',
                    Role: 'Inspector',
                    SignedAt: new Date('2026-06-01T12:00:00Z'),
                },
            ],
        },
        ...overrides,
    };
}

describe('EscapeHtml', () => {
    it('escapes HTML special characters', () => {
        expect(EscapeHtml(`<script>alert("x" & 'y')</script>`)).toBe(
            '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;',
        );
    });
});

describe('BuildReportHtml', () => {
    it('includes a no-script CSP meta tag and escapes untrusted report content', () => {
        const html = BuildReportHtml(
            makeReportData({
                ElectionName: '<script>evil()</script> Election',
                Certification: {
                    ID: 'cert-1',
                    Status: 'Certified',
                    CertifiedAt: null,
                    RollHash: '<b>hash</b>',
                    BallotSetHash: 'hash2',
                    ResultsTimingDisclosure: '<i>disclosure</i>',
                    Notes: '<img src=x onerror=alert(1)>',
                    Certifiers: [
                        {
                            ID: 'p-1',
                            PersonName: '<svg onload=alert(1)>',
                            Role: 'Chair & Inspector',
                            SignedAt: null,
                        },
                    ],
                },
            }),
        );

        expect(html).toContain(
            `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'">`,
        );
        expect(html).not.toContain('<script>');
        expect(html).not.toContain('<img ');
        expect(html).not.toContain('<svg ');
        expect(html).toContain('&lt;script&gt;evil()&lt;/script&gt; Election');
        expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
        expect(html).toContain('&lt;svg onload=alert(1)&gt;');
    });

    it('renders running banner when IsRunning is true and omits banner when IsFinal is true', () => {
        const finalHtml = BuildReportHtml(makeReportData({ IsRunning: false, IsFinal: true }));
        expect(finalHtml).not.toContain('class="banner"');

        const runningHtml = BuildReportHtml(
            makeReportData({
                IsRunning: true,
                IsFinal: false,
                SnapshotAt: '2026-06-01T10:00:00Z',
                BallotCount: 15,
            }),
        );
        expect(runningHtml).toContain('Running results.');
        expect(runningHtml).toContain('15 ballots in.');
    });
});

describe('PrintReport', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        for (const iframe of Array.from(document.body.querySelectorAll('iframe'))) {
            iframe.onload = null;
            iframe.remove();
        }
        vi.clearAllTimers();
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('mounts a hidden same-origin srcdoc iframe without calling window.open, prints on load, and cleans up on afterprint', () => {
        const openSpy = vi.spyOn(window, 'open');
        const html = BuildReportHtml(makeReportData());

        const started = PrintReport(html);
        expect(started).toBe(true);
        expect(openSpy).not.toHaveBeenCalled();

        const iframe = document.body.querySelector('iframe');
        expect(iframe).not.toBeNull();
        expect(iframe?.style.display).not.toBe('none');
        expect(iframe?.style.position).toBe('fixed');
        expect(iframe?.style.right).toBe('0px');
        expect(iframe?.style.bottom).toBe('0px');
        expect(iframe?.style.width).toBe('0px');
        expect(iframe?.style.height).toBe('0px');
        expect(iframe?.style.border).toMatch(/^0(px)?/);
        expect(iframe?.style.visibility).toBe('hidden');
        expect(iframe?.style.pointerEvents).toBe('none');
        expect(iframe?.getAttribute('aria-hidden')).toBe('true');
        expect(iframe?.tabIndex).toBe(-1);
        expect(iframe?.getAttribute('sandbox')).toBeNull();
        expect(iframe?.srcdoc).toContain("script-src 'none'");
        expect(iframe?.srcdoc).toContain('Annual Board Election');

        const frameWindow = iframe?.contentWindow;
        expect(frameWindow).not.toBeNull();
        if (!iframe || !frameWindow) {
            return;
        }

        const callOrder: string[] = [];
        const focusSpy = vi.spyOn(frameWindow, 'focus').mockImplementation(() => {
            callOrder.push('focus');
        });
        const printSpy = vi.spyOn(frameWindow, 'print').mockImplementation(() => {
            callOrder.push('print');
        });

        iframe.onload?.(new Event('load'));

        expect(focusSpy).toHaveBeenCalledTimes(1);
        expect(printSpy).toHaveBeenCalledTimes(1);
        expect(callOrder).toEqual(['focus', 'print']);
        expect(document.body.contains(iframe)).toBe(true);

        frameWindow.dispatchEvent(new Event('afterprint'));
        expect(document.body.contains(iframe)).toBe(false);
        expect(document.body.querySelector('iframe')).toBeNull();

        // Subsequent afterprint or fallback timeout must remain a safe no-op.
        frameWindow.dispatchEvent(new Event('afterprint'));
        vi.advanceTimersByTime(PRINT_IFRAME_CLEANUP_FALLBACK_MS * 2);
        expect(document.body.querySelector('iframe')).toBeNull();
    });

    it('injects a no-script CSP meta tag if caller passes raw HTML without one', () => {
        const started = PrintReport('<!doctype html><html><head><title>Raw</title></head><body><p>Hello</p></body></html>');
        expect(started).toBe(true);

        const iframe = document.body.querySelector('iframe');
        expect(iframe?.srcdoc).toContain(
            `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'"><title>Raw</title>`,
        );
    });

    it('still injects strict no-script CSP when input contains a permissive CSP meta tag', () => {
        const permissiveHtml =
            '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="script-src \'unsafe-inline\'"><title>Bypass</title></head><body><script>alert(1)</script></body></html>';
        expect(PrintReport(permissiveHtml)).toBe(true);

        const iframe = document.body.querySelector('iframe');
        expect(iframe?.srcdoc).toContain(
            `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'"><meta http-equiv="Content-Security-Policy" content="script-src 'unsafe-inline'">`,
        );
    });

    it('still injects strict no-script CSP when CSP text appears in a comment or body', () => {
        const commentBypassHtml =
            '<!doctype html><html><head><!-- <meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'"> --><title>Comment</title></head><body>http-equiv="Content-Security-Policy"</body></html>';
        expect(PrintReport(commentBypassHtml)).toBe(true);

        const iframe = document.body.querySelector('iframe');
        expect(iframe?.srcdoc).toContain(
            `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'"><!-- `,
        );
    });

    it('preserves leading <!doctype html> when <head> is absent', () => {
        expect(PrintReport('<!doctype html><html><body><p>No head</p></body></html>')).toBe(true);
        const firstIframe = document.body.querySelector('iframe');
        expect(firstIframe?.srcdoc.startsWith('<!doctype html>')).toBe(true);
        expect(firstIframe?.srcdoc).toBe(
            `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'"></head><body><p>No head</p></body></html>`,
        );

        if (firstIframe) {
            firstIframe.onload = null;
        }
        document.body.innerHTML = '';

        expect(PrintReport('<!doctype html><body><p>No html or head</p></body>')).toBe(true);
        const secondIframe = document.body.querySelector('iframe');
        expect(secondIframe?.srcdoc.startsWith('<!doctype html>')).toBe(true);
        expect(secondIframe?.srcdoc).toBe(
            `<!doctype html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'"></head><body><p>No html or head</p></body>`,
        );
    });

    it('removes the hidden iframe via fallback timeout if afterprint never fires', () => {
        const html = BuildReportHtml(makeReportData());
        expect(PrintReport(html)).toBe(true);

        const iframe = document.body.querySelector('iframe');
        const frameWindow = iframe?.contentWindow;
        expect(iframe).not.toBeNull();
        expect(frameWindow).not.toBeNull();
        if (!iframe || !frameWindow) {
            return;
        }

        vi.spyOn(frameWindow, 'focus').mockImplementation(() => {});
        vi.spyOn(frameWindow, 'print').mockImplementation(() => {});

        iframe.onload?.(new Event('load'));
        expect(document.body.contains(iframe)).toBe(true);

        vi.advanceTimersByTime(PRINT_IFRAME_CLEANUP_FALLBACK_MS - 1);
        expect(document.body.contains(iframe)).toBe(true);

        vi.advanceTimersByTime(1);
        expect(document.body.contains(iframe)).toBe(false);
    });

    it('removes the hidden iframe via fallback timeout even if onload never fires', () => {
        expect(PrintReport(BuildReportHtml(makeReportData()))).toBe(true);
        const iframe = document.body.querySelector('iframe');
        expect(iframe).not.toBeNull();
        // Prevent jsdom's queued srcdoc load event from firing so we test the pre-load fallback timer directly.
        if (iframe) {
            iframe.onload = null;
        }

        vi.advanceTimersByTime(PRINT_IFRAME_CLEANUP_FALLBACK_MS);
        expect(document.body.querySelector('iframe')).toBeNull();
    });

    it('cleans up immediately when contentWindow.print throws', () => {
        expect(PrintReport(BuildReportHtml(makeReportData()))).toBe(true);

        const iframe = document.body.querySelector('iframe');
        const frameWindow = iframe?.contentWindow;
        if (!iframe || !frameWindow) {
            throw new Error('Expected hidden print iframe with contentWindow');
        }

        vi.spyOn(frameWindow, 'focus').mockImplementation(() => {});
        vi.spyOn(frameWindow, 'print').mockImplementation(() => {
            throw new Error('print unavailable');
        });

        iframe.onload?.(new Event('load'));
        expect(document.body.contains(iframe)).toBe(false);
    });

    it('returns false when document.body is unavailable', () => {
        const originalBodyDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'body');
        Object.defineProperty(document, 'body', {
            configurable: true,
            get: () => null,
        });

        try {
            expect(PrintReport('<p>Test</p>')).toBe(false);
        } finally {
            if (originalBodyDescriptor) {
                Object.defineProperty(document, 'body', originalBodyDescriptor);
            } else {
                Reflect.deleteProperty(document, 'body');
            }
        }
    });
});
