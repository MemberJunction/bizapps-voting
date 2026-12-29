/**
 * Printable election results report. Built as a standalone static HTML document and printed via a
 * hidden same-origin iframe (`srcdoc` with `script-src 'none'` CSP), so Explorer's chrome never
 * leaks into the printout, the report keeps working in any theme, and desktop/Electron shells
 * (which restrict `window.open` pop-ups) print cleanly. Colours use CSS system colours only (no
 * hard-coded hex).
 */
import type { VotingContestOutcome } from '@mj-biz-apps/voting-entities';
import type { ContestResultMeta } from './contest-outcome.component';

export interface CertifierView {
    ID: string;
    PersonName: string;
    Role: string;
    SignedAt: Date | null;
}

export interface CertificationView {
    ID: string;
    Status: string;
    CertifiedAt: Date | null;
    RollHash: string;
    BallotSetHash: string;
    ResultsTimingDisclosure: string;
    Notes: string;
    Certifiers: CertifierView[];
}

export interface ReportContest {
    Meta: ContestResultMeta;
    Outcome: VotingContestOutcome;
}

export interface ReportData {
    ElectionName: string;
    ElectionStatus: string;
    ResultsTimingText: string;
    IsRunning: boolean;
    IsFinal: boolean;
    SnapshotAt: string | null;
    BallotCount: number | null;
    Contests: ReportContest[];
    Certification: CertificationView | null;
}

export function EscapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function FormatDate(d: Date | string | null): string {
    if (!d) {
        return 'n/a';
    }
    const date = d instanceof Date ? d : new Date(d);
    return Number.isNaN(date.getTime()) ? String(d) : date.toLocaleString();
}

function ContestSection(c: ReportContest): string {
    const label = (id: string): string => EscapeHtml(c.Meta.OptionLabels[id.toLowerCase()] ?? id);
    const options = [...c.Outcome.Options].sort((a, b) => a.Position - b.Position);
    const rows = options
        .map(
            (o) =>
                `<tr><td>${o.Position}</td><td>${label(o.OptionID)}</td><td class="num">${Number(o.Votes.toFixed(5))}</td><td>${EscapeHtml(o.Outcome)}</td></tr>`
        )
        .join('');
    const rounds = (c.Outcome.Rounds ?? [])
        .map((r) => {
            const tallies = options
                .map((o) => `<td class="num">${r.Tallies[o.OptionID] === undefined ? '' : Number(r.Tallies[o.OptionID].toFixed(5))}</td>`)
                .join('');
            return `<tr><td>${r.Round}</td>${tallies}<td>${r.Elected.map(label).join(', ')}</td><td>${r.Excluded.map(label).join(', ')}</td></tr>`;
        })
        .join('');
    const roundsTable = rounds
        ? `<h4>Counting rounds</h4><table><thead><tr><th>Round</th>${options
              .map((o) => `<th>${label(o.OptionID)}</th>`)
              .join('')}<th>Elected</th><th>Excluded</th></tr></thead><tbody>${rounds}</tbody></table>`
        : '';
    const notes = (c.Outcome.Notes ?? []).map((n) => `<li>${EscapeHtml(n)}</li>`).join('');
    return `<section class="contest">
<h3>${EscapeHtml(c.Meta.Name)} <span class="outcome">${EscapeHtml(c.Outcome.Outcome)}</span></h3>
<p class="meta">${EscapeHtml(c.Meta.Kind)}, ${c.Meta.Seats} seat(s), ${EscapeHtml(c.Meta.TallyMethodName)}. ${c.Outcome.VotesCast} ballots counted, ${c.Outcome.Abstentions} abstentions${c.Outcome.TieBroken ? ', a tie was broken' : ''}.</p>
<table><thead><tr><th>#</th><th>Option</th><th class="num">Votes</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table>
${roundsTable}
${notes ? `<ul>${notes}</ul>` : ''}
</section>`;
}

function CertificationSection(cert: CertificationView): string {
    const certifiers = cert.Certifiers.map(
        (p) => `<tr><td>${EscapeHtml(p.PersonName)}</td><td>${EscapeHtml(p.Role)}</td><td>${EscapeHtml(FormatDate(p.SignedAt))}</td></tr>`
    ).join('');
    return `<section class="cert">
<h2>Certification</h2>
<dl>
<dt>Status</dt><dd>${EscapeHtml(cert.Status)}</dd>
<dt>Certified at</dt><dd>${EscapeHtml(FormatDate(cert.CertifiedAt))}</dd>
<dt>Voter roll hash</dt><dd><code>${EscapeHtml(cert.RollHash || 'n/a')}</code></dd>
<dt>Ballot set hash</dt><dd><code>${EscapeHtml(cert.BallotSetHash || 'n/a')}</code></dd>
<dt>Results timing disclosure</dt><dd>${EscapeHtml(cert.ResultsTimingDisclosure || 'n/a')}</dd>
${cert.Notes ? `<dt>Notes</dt><dd>${EscapeHtml(cert.Notes)}</dd>` : ''}
</dl>
${certifiers ? `<table><thead><tr><th>Certifier</th><th>Role</th><th>Signed</th></tr></thead><tbody>${certifiers}</tbody></table>` : '<p>No certifiers have signed.</p>'}
</section>`;
}

/** Fallback delay before removing a hidden print iframe if the host never fires `afterprint`. */
export const PRINT_IFRAME_CLEANUP_FALLBACK_MS = 60_000;

const REPORT_CSP_META =
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'">`;

const HEAD_OPEN_RE = /<head(?:\s[^>]*)?>/i;
const LEADING_CHARSET_RE = /^\s*(?:<meta\s+charset\s*=\s*["']?utf-8["']?\s*\/?>\s*)?/i;
const HTML_OPEN_RE = /<html(?:\s[^>]*)?>/i;
const DOCTYPE_RE = /^\s*<!doctype\b[^>]*>/i;

/**
 * Ensures the strict no-script CSP `<meta>` tag is present inside `<head>` without displacing any
 * leading `<!doctype ...>` declaration. Because browsers intersect multiple CSP policies, always
 * injecting `REPORT_CSP_META` unless it is already the active policy at the start of `<head>`
 * prevents bypasses via permissive CSP headers, HTML comments, or body text.
 */
function EnsureNoScriptCsp(html: string): string {
    const headMatch = HEAD_OPEN_RE.exec(html);
    if (headMatch) {
        const afterHeadIdx = headMatch.index + headMatch[0].length;
        const afterHead = html.slice(afterHeadIdx);
        const charsetMatch = LEADING_CHARSET_RE.exec(afterHead);
        const afterCharset = afterHead.slice(charsetMatch ? charsetMatch[0].length : 0);
        if (afterCharset.startsWith(REPORT_CSP_META)) {
            return html;
        }
        return `${html.slice(0, afterHeadIdx)}${REPORT_CSP_META}${afterHead}`;
    }
    if (HTML_OPEN_RE.test(html)) {
        return html.replace(HTML_OPEN_RE, (match) => `${match}<head>${REPORT_CSP_META}</head>`);
    }
    if (DOCTYPE_RE.test(html)) {
        return html.replace(DOCTYPE_RE, (match) => `${match}<head>${REPORT_CSP_META}</head>`);
    }
    return `<head>${REPORT_CSP_META}</head>${html}`;
}

export function BuildReportHtml(data: ReportData): string {
    const banner = data.IsRunning
        ? `<p class="banner">Running results. Snapshot ${EscapeHtml(FormatDate(data.SnapshotAt))}, ${data.BallotCount ?? 0} ballots in. Voting is still open; these are not final.</p>`
        : data.IsFinal
          ? ''
          : '<p class="banner">These results are not final.</p>';
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">${REPORT_CSP_META}<title>${EscapeHtml(data.ElectionName)} - Results</title>
<style>
:root { color-scheme: light; }
body { font-family: system-ui, sans-serif; color: CanvasText; background: Canvas; margin: 2rem; line-height: 1.4; }
h1 { margin: 0 0 0.25rem; } h2 { margin-top: 2rem; } h3 { margin-bottom: 0.25rem; } h4 { margin: 1rem 0 0.25rem; }
.meta, .generated { color: GrayText; margin: 0.25rem 0 0.5rem; }
.banner { border: 2px solid CanvasText; padding: 0.5rem 0.75rem; font-weight: 600; }
.outcome { font-size: 0.8rem; border: 1px solid CanvasText; border-radius: 999px; padding: 0.1rem 0.6rem; margin-left: 0.5rem; vertical-align: middle; }
table { width: 100%; border-collapse: collapse; margin: 0.5rem 0; }
th, td { border: 1px solid GrayText; padding: 0.3rem 0.5rem; text-align: left; }
th { font-weight: 700; } .num { text-align: right; }
dl { display: grid; grid-template-columns: 14rem 1fr; gap: 0.25rem 1rem; }
dt { font-weight: 700; } dd { margin: 0; word-break: break-all; }
.contest { break-inside: avoid; margin-bottom: 1.5rem; }
@media print { body { margin: 0.5in; } }
</style></head><body>
<h1>${EscapeHtml(data.ElectionName)}</h1>
<p class="generated">Election status: ${EscapeHtml(data.ElectionStatus)}. Results timing: ${EscapeHtml(data.ResultsTimingText)}. Report generated ${EscapeHtml(new Date().toLocaleString())}.</p>
${banner}
<h2>Results</h2>
${data.Contests.map(ContestSection).join('\n')}
${data.Certification ? CertificationSection(data.Certification) : '<p class="generated">This election has not been certified.</p>'}
</body></html>`;
}

/**
 * Prints the report HTML using a hidden same-origin iframe (`srcdoc` with `script-src 'none'` CSP)
 * so printing works reliably in both browsers and desktop/Electron shells without opening a pop-up
 * window. Returns `false` when no DOM document body is available to mount the print frame.
 */
export function PrintReport(html: string): boolean {
    if (typeof document === 'undefined' || !document.body) {
        return false;
    }

    const iframe = document.createElement('iframe');
    // Use an off-screen 0x0 visibility-hidden box instead of `display: none`, which suppresses
    // the iframe layout box in Firefox and Safari/WebKit and can yield blank printouts.
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    iframe.style.pointerEvents = 'none';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;

    let cleanedUp = false;
    let printTriggered = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let attachedFrameWindow: Window | null = null;
    const hostWindow = typeof window !== 'undefined' ? window : null;

    const scheduleFallbackCleanup = (): void => {
        if (fallbackTimer !== null) {
            clearTimeout(fallbackTimer);
        }
        fallbackTimer = setTimeout(cleanup, PRINT_IFRAME_CLEANUP_FALLBACK_MS);
    };

    const cleanup = (): void => {
        if (cleanedUp) {
            return;
        }
        cleanedUp = true;
        if (fallbackTimer !== null) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
        }
        iframe.onload = null;
        if (attachedFrameWindow) {
            try {
                attachedFrameWindow.removeEventListener('afterprint', cleanup);
            } catch {
                // Frame may already be detached.
            }
            attachedFrameWindow = null;
        }
        if (hostWindow) {
            hostWindow.removeEventListener('afterprint', cleanup);
        }
        if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
        }
    };

    iframe.onload = (): void => {
        if (cleanedUp || printTriggered) {
            return;
        }
        printTriggered = true;
        iframe.onload = null;
        const frameWindow = iframe.contentWindow;
        if (!frameWindow || typeof frameWindow.print !== 'function') {
            cleanup();
            return;
        }
        attachedFrameWindow = frameWindow;
        frameWindow.addEventListener('afterprint', cleanup, { once: true });
        if (hostWindow) {
            hostWindow.addEventListener('afterprint', cleanup, { once: true });
        }
        scheduleFallbackCleanup();
        try {
            frameWindow.focus();
            frameWindow.print();
        } catch {
            cleanup();
        }
    };

    iframe.srcdoc = EnsureNoScriptCsp(html);
    document.body.appendChild(iframe);
    scheduleFallbackCleanup();
    return true;
}
