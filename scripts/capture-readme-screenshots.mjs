#!/usr/bin/env node
/**
 * Deterministic Marketing Screenshot Capture for BizApps Voting (`README.md` & `docs/SHOWCASE_GUIDE.md`)
 *
 * Drives `playwright-cli` at 1440x900 HiDPI (@2x) against a live seeded More Cheese (ICF)
 * MJExplorer instance, asserts 0 console errors on every shot, optimizes PNGs (< 500KB),
 * and writes curated screenshots to `docs/images/readme/`.
 *
 * Usage:
 *   pnpm run screenshots:refresh
 *   node scripts/capture-readme-screenshots.mjs --url http://localhost:4205 --only 1,3,4
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const argVal = (flag, fallback = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
};

const BASE_URL = argVal('--url', 'http://localhost:4205').replace(/\/$/, '');
const OUT_DIR = resolve(argVal('--out', 'docs/images/readme'));
const MIRROR_DIR = argVal('--mirror') ? resolve(argVal('--mirror')) : null;
const SESSION = argVal('--session', 'pod1-pw');
const SKIP_CHAT_LLM = args.includes('--skip-chat') || args.includes('--skip-chat-llm');
const ONLY_SHOTS = argVal('--only')
    ? new Set(argVal('--only').split(',').map((s) => Number(s.trim())).filter(Boolean))
    : null;
const shouldRun = (n) => !ONLY_SHOTS || ONLY_SHOTS.has(n);
const WORK_DIR = join(tmpdir(), `pw-voting-work-${process.pid}`);

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(WORK_DIR, { recursive: true });
if (MIRROR_DIR) mkdirSync(MIRROR_DIR, { recursive: true });

function resolvePlaywrightCli() {
    const which = spawnSync('which', ['playwright-cli'], { encoding: 'utf8' });
    if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
    const nvmDir = join(homedir(), '.nvm', 'versions', 'node');
    if (existsSync(nvmDir)) {
        for (const ver of readdirSync(nvmDir).sort().reverse()) {
            const candidate = join(nvmDir, ver, 'bin', 'playwright-cli');
            if (existsSync(candidate)) return candidate;
        }
    }
    throw new Error('playwright-cli not found in PATH or ~/.nvm. Install via: npm i -g @playwright/cli');
}

const PW = resolvePlaywrightCli();

function pw(...cmdArgs) {
    return execFileSync(PW, [`-s=${SESSION}`, ...cmdArgs], {
        cwd: WORK_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 120_000,
    });
}

function assertZeroConsoleErrors(label) {
    const out = pw('console', 'error');
    const m = out.match(/Returning (\d+) messages for level "error"/);
    const count = m ? Number(m[1]) : 0;
    if (count > 0) throw new Error(`[${label}] Expected 0 console errors, found ${count}:\n${out}`);
}

async function optimizePng(filePath) {
    const maxBytes = 490 * 1024;
    let size = statSync(filePath).size;
    if (size <= maxBytes) return size;
    try {
        const req = createRequire(import.meta.url);
        let sharp;
        try { sharp = req('sharp'); } catch { sharp = req(resolve(process.cwd(), '../node_modules/sharp')); }
        const buf = await sharp(filePath).resize({ width: 2160, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 }).toBuffer();
        if (buf.length < size) { writeFileSync(filePath, buf); size = buf.length; }
        if (size > maxBytes) {
            const buf2 = await sharp(filePath).resize({ width: 1440, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true, quality: 88, effort: 8 }).toBuffer();
            writeFileSync(filePath, buf2); size = buf2.length;
        }
    } catch {
        if (process.platform === 'darwin') {
            spawnSync('sips', ['--resampleWidth', '1440', filePath], { stdio: 'ignore' });
            size = statSync(filePath).size;
        }
    }
    return size;
}

const configPath = join(WORK_DIR, 'pw-config.json');
writeFileSync(configPath, JSON.stringify({ browser: { contextOptions: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } } }));

const shots = [];
async function recordShot(filename, description) {
    const outPath = join(OUT_DIR, filename);
    const bytes = await optimizePng(outPath);
    if (MIRROR_DIR) copyFileSync(outPath, join(MIRROR_DIR, filename));
    const kb = Math.round(bytes / 1024);
    shots.push({ filename, description, kb });
    console.log(`  ✔ ${filename} (${kb} KB) — ${description}`);
}

async function main() {
    console.log(`\n=== BizApps Voting README Screenshot Capture (${BASE_URL}) ===`);
    console.log(`Output: ${OUT_DIR}${MIRROR_DIR ? `  (mirror: ${MIRROR_DIR})` : ''}\n`);

    try {
        try { pw('close'); } catch { /* ignore */ }

        // Open BizApps Voting app (/app/bizapps-voting)
        pw('open', `${BASE_URL}/app/bizapps-voting`, `--config=${configPath}`);

        // 1. Elections Command Center
        if (shouldRun(1)) {
            pw('run-code', `async page => {
                await page.waitForFunction(() => {
                    const txt = document.body.innerText || '';
                    return !txt.includes('Loading workspace') && txt.includes('2026 ICF Executive Board');
                }, undefined, { timeout: 35000 }).catch(() => {});
                await page.waitForTimeout(3500);
                await page.screenshot({ path: '${join(OUT_DIR, '01-voting-elections-dashboard.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('01-voting-elections-dashboard');
            await recordShot('01-voting-elections-dashboard.png', 'Voting Elections Command Center — Open, Certified & Draft ICF Elections');
        } else {
            pw('run-code', `async page => {
                await page.waitForFunction(() => !(document.body.innerText || '').includes('Loading workspace'), undefined, { timeout: 35000 }).catch(() => {});
                await page.waitForTimeout(3000);
            }`);
        }

        // 2. Election Detail, Contests & Turnout
        if (shouldRun(2)) {
            pw('run-code', `async page => {
                const row = page.getByText('2026 ICF Executive Board & Guild Officer Election', { exact: false }).first();
                if (await row.isVisible().catch(() => false)) {
                    await row.click();
                    await page.waitForTimeout(3500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '02-election-detail-and-turnout.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('02-election-detail-and-turnout');
            await recordShot('02-election-detail-and-turnout.png', 'Election Detail & Live Turnout — Contests, Frozen Roll & Distribution Governance');
        }

        // 3. My Ballot — Interactive Secret Voting Booth
        if (shouldRun(3)) {
            pw('run-code', `async page => {
                const nav = page.locator('[data-testid="nav-item-My Ballot"], header button, header a, nav button, nav a').filter({ hasText: /My Ballot/i }).first();
                if (await nav.isVisible().catch(() => false)) {
                    await nav.click();
                    await page.waitForTimeout(3500);
                }
                const voteBtn = page.locator('button').filter({ hasText: /Vote Now|Open Ballot|Cast Ballot|2026 ICF Executive Board/i }).first();
                if (await voteBtn.isVisible().catch(() => false)) {
                    await voteBtn.click();
                    await page.waitForTimeout(3000);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '03-my-ballot-interactive-voting.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('03-my-ballot-interactive-voting');
            await recordShot('03-my-ballot-interactive-voting.png', 'My Ballot — Interactive Secret-by-Construction Voting Booth for Claire Dubois');
        }

        // 4. Results & Certification (Certified Referendum — click Certification tab or open via More menu)
        if (shouldRun(4)) {
            pw('run-code', `async page => {
                // Open Results & Certification via top navbar or "... More" overflow menu
                let nav = page.locator('[data-testid="nav-item-Results & Certification"]').first();
                if (!(await nav.isVisible().catch(() => false))) {
                    const moreEl = page.getByText(/More\\s*3|More/i).first();
                    if (await moreEl.isVisible().catch(() => false)) {
                        await moreEl.click();
                        await page.waitForTimeout(1000);
                    }
                    nav = page.getByText('Results & Certification', { exact: false }).first();
                }
                if (await nav.isVisible().catch(() => false)) {
                    await nav.click();
                    await page.waitForTimeout(3500);
                }
                const sel = page.locator('select').first();
                if (await sel.isVisible().catch(() => false)) {
                    const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => ({ v: e.value, t: e.textContent || '' })));
                    const match = opts.find((o) => o.t.includes('Cave Accreditation Referendum')) || opts.find((o) => o.v);
                    if (match) {
                        await sel.selectOption(match.v);
                        await page.waitForTimeout(3500);
                    }
                }
                await page.screenshot({ path: '${join(OUT_DIR, '04-results-and-certification.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('04-results-and-certification');
            await recordShot('04-results-and-certification.png', 'Results & Certification — Certified Two-Thirds Supermajority Referendum Tally');
        }

        // 5. Election Types Catalog (Metadata-Driven Plug-Ins)
        if (shouldRun(5)) {
            pw('run-code', `async page => {
                const nav = page.locator('[data-testid="nav-item-Election Types"], header button, header a, nav button, nav a').filter({ hasText: /Election Types/i }).first();
                if (await nav.isVisible().catch(() => false)) {
                    await nav.click();
                    await page.waitForTimeout(3500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '05-election-types-catalog.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('05-election-types-catalog');
            await recordShot('05-election-types-catalog.png', 'Election Types Catalog — Metadata-Driven Secrecy Modes & Pluggable Tally Rules');
        }

        // 6. Voting Settings & Governance (via top navbar or "... More" overflow menu)
        if (shouldRun(6)) {
            pw('run-code', `async page => {
                let nav = page.locator('[data-testid="nav-item-Settings"]').first();
                if (!(await nav.isVisible().catch(() => false))) {
                    const moreEl = page.getByText(/More\\s*3|More/i).first();
                    if (await moreEl.isVisible().catch(() => false)) {
                        await moreEl.click();
                        await page.waitForTimeout(1000);
                    }
                    nav = page.getByText('Settings', { exact: true }).first();
                }
                if (await nav.isVisible().catch(() => false)) {
                    await nav.click();
                    await page.waitForTimeout(3000);
                }
                const sel = page.locator('select').first();
                if (await sel.isVisible().catch(() => false)) {
                    const opts = await sel.locator('option').evaluateAll((els) => els.map((e) => ({ v: e.value, t: e.textContent || '' })));
                    const match = opts.find((o) => o.t.includes('Executive Board')) || opts.find((o) => o.v);
                    if (match) {
                        await sel.selectOption(match.v);
                        await page.waitForTimeout(3500);
                    }
                }
                await page.screenshot({ path: '${join(OUT_DIR, '06-voting-settings-governance.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('06-voting-settings-governance');
            await recordShot('06-voting-settings-governance.png', 'Voting Settings — Assurance Tiers, Credential Methods & Host Configuration');
        }

        // 7. Chief of Staff AI Voting Copilot (/app/chat)
        if (!SKIP_CHAT_LLM && shouldRun(7)) {
            pw('goto', `${BASE_URL}/app/chat`);
            pw('run-code', `async page => {
                await page.waitForFunction(() => !(document.body.innerText || '').includes('Loading workspace'), undefined, { timeout: 30000 }).catch(() => {});
                await page.waitForTimeout(3500);
                const newBtn = page.locator('button[title*="New"], button:has-text("New Chat"), button:has(i.fa-plus)').first();
                if (await newBtn.isVisible().catch(() => false)) {
                    await newBtn.click().catch(() => {});
                    await page.waitForTimeout(1500);
                }
                const hasGrounded = () => {
                    const txt = document.body.innerText || '';
                    const working = txt.includes('The agent is working') || txt.includes('thinking through');
                    const facts = txt.includes('Executive Board') && txt.includes('Referendum');
                    return !working && facts && txt.length > 400;
                };
                const textarea = page.locator('textarea, [contenteditable="true"]').first();
                if (await textarea.isVisible().catch(() => false)) {
                    await textarea.click();
                    await textarea.fill('Using the Voting skill, list the current ICF elections with their statuses (Open, Certified, or Draft) and report whether the 2026 Alpine & Raw-Milk Cave Accreditation Referendum passed. Do not modify any records.');
                    await page.waitForTimeout(400);
                    await textarea.press('Control+Enter').catch(() => {});
                    await page.waitForTimeout(300);
                    const val = await textarea.inputValue().catch(() => '');
                    if (val.length > 10) await textarea.press('Enter');
                    await page.waitForTimeout(4000);
                    await page.waitForFunction(hasGrounded, undefined, { timeout: 110000 }).catch(() => {});
                    await page.waitForTimeout(2500);
                }
                await page.evaluate(() => {
                    document.querySelectorAll('.messages-container, .chat-messages, [class*="message-list"], main').forEach((el) => {
                        if (el.scrollHeight > el.clientHeight) el.scrollTop = 0;
                    });
                });
                await page.waitForTimeout(800);
                await page.screenshot({ path: '${join(OUT_DIR, '07-chief-of-staff-voting-copilot.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('07-chief-of-staff-voting-copilot');
            await recordShot('07-chief-of-staff-voting-copilot.png', 'Chief of Staff AI Voting Copilot — Live Grounded ICF Elections & Certification Briefing');
        }

        console.log(`\nPASS — Captured ${shots.length} marketing screenshots (0 console errors).\n`);
    } finally {
        try { pw('close'); } catch { /* ignore */ }
    }
}

main().catch((err) => {
    console.error('[screenshots:refresh] FAILED:', err);
    process.exit(1);
});
