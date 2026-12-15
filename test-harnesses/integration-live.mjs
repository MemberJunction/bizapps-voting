#!/usr/bin/env node
/**
 * Live End-to-End Integration Suite for BizApps Voting (More Cheese / ICF)
 *
 * Runs against a live MJAPI (:4135) + SQL Server DB seeded via `pnpm run seed:showcase`:
 *   Pillar 1 (L1–L3): Full Secret Election Lifecycle (Create -> Freeze -> Open -> Cast -> Double-Vote Guard -> Close -> Tally -> Certify -> VerifyReceipt), Ciphertext & Secret-by-Construction Proofs, Clean Teardown
 *   Pillar 2 (R1–R3): Multi-Persona GraphQL Wire RLS & Ballot-Box Isolation (Voting Admin vs Ordinary Voter vs Election Inspector)
 *   Pillar 3 (AI1):   Live-LLM Chief of Staff Voting Skill Execution (grounded ICF turnout & certified results, 0 mutations)
 *
 * Usage:
 *   pnpm run test:integration:live
 *   node test-harnesses/integration-live.mjs --skip-llm
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sql from 'mssql';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

function loadEnvFile(filePath) {
    if (!existsSync(filePath)) return;
    for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
        const m = rawLine.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
        if (!m) continue;
        let val = m[2].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
        if (process.env[m[1]] === undefined) process.env[m[1]] = val;
    }
}
for (const c of [resolve(repoRoot, '.env'), resolve(repoRoot, '../.env'), resolve(repoRoot, '../MJ/.env')]) {
    loadEnvFile(c);
}

const SKIP_LLM = process.argv.includes('--skip-llm');
const MJAPI_URL = (process.env.MJAPI_URL || `http://localhost:${process.env.GRAPHQL_PORT || 4135}`).replace(/\/$/, '');

const requireFromServer = createRequire(resolve(repoRoot, 'packages/Server/package.json'));
const importPkg = (spec) => import(pathToFileURL(requireFromServer.resolve(spec)).href);

const { BaseRemotableOperation, Metadata, RunView } = await importPkg('@memberjunction/core');
const { MJGlobal } = await importPkg('@memberjunction/global');
const { SQLServerProviderConfigData, setupSQLServerClient, UserCache } = await importPkg('@memberjunction/sqlserver-dataprovider');
await importPkg('@memberjunction/core-entities-server');
const votingServer = await import(pathToFileURL(resolve(repoRoot, 'packages/Server/dist/index.js')).href);
const { VotingEngineBase } = await importPkg('@mj-biz-apps/voting-engine-base');

const jwtCache = new Map();
async function mintDevJwt(email) {
    const key = email.toLowerCase();
    if (jwtCache.has(key)) return jwtCache.get(key);
    const res = await fetch(`${MJAPI_URL}/auth/dev-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    const text = await res.text();
    const json = JSON.parse(text);
    const token = json.token ?? json.Token;
    if (!res.ok || !token) throw new Error(`dev-login(${email}) failed (${res.status}): ${json.error ?? text.slice(0, 200)}`);
    jwtCache.set(key, token);
    return token;
}

async function gql(email, query, variables = {}) {
    const token = await mintDevJwt(email);
    const res = await fetch(`${MJAPI_URL}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ query, variables }),
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { throw new Error(`Non-JSON HTTP ${res.status}: ${text.slice(0, 300)}`); }
    return { status: res.status, json };
}

async function runViewAs(email, entityName, extraFilter = '', fields = ['ID', 'Name']) {
    const query = `query RunView($input: RunDynamicViewInput!) {
        RunDynamicView(input: $input) {
            Success
            ErrorMessage
            Results { Data }
        }
    }`;
    const { json } = await gql(
        email,
        query,
        { input: { EntityName: entityName, ExtraFilter: extraFilter, Fields: fields, MaxRows: 50 } },
    );
    const rv = json?.data?.RunDynamicView;
    if (json?.errors?.length && !rv) {
        return { success: false, rows: [], error: json.errors.map((e) => e.message).join('; ') };
    }
    const rows = (rv?.Results ?? []).map((r) => (typeof r.Data === 'string' ? JSON.parse(r.Data) : r.Data));
    return { success: Boolean(rv?.Success), rows, error: rv?.ErrorMessage || null };
}

async function runOp(opName, input, user, provider) {
    const op = MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, opName);
    if (!op) throw new Error(`Operation not registered: ${opName}`);
    return op.ExecuteServer(input, { user, provider });
}

const results = [];
async function check(id, label, fn) {
    const t0 = Date.now();
    try {
        const detail = await fn();
        const ms = Date.now() - t0;
        results.push({ id, label, ok: true, ms, detail });
        console.log(`  ✔ [${id}] ${label} (${ms}ms)${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
        const ms = Date.now() - t0;
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ id, label, ok: false, ms, detail: msg });
        console.error(`  ✘ [${id}] ${label} (${ms}ms) — ${msg}`);
    }
}

async function main() {
    console.log(`\n=== BizApps Voting Live End-to-End Integration Suite (${MJAPI_URL}) ===\n`);

    const pool = await sql.connect({
        server: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 1433),
        user: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_DATABASE,
        options: { encrypt: false, trustServerCertificate: true },
        requestTimeout: 60000,
    });

    let tempElectionId = null;

    try {
        await setupSQLServerClient(new SQLServerProviderConfigData(pool, process.env.MJ_CORE_SCHEMA || '__mj', 0));
        votingServer.LoadBizAppsVotingServer();
        const provider = Metadata.Provider;
        await UserCache.Instance.Refresh(provider);
        const systemUser = UserCache.Users.find((u) => u.Type === 'Owner' || u.Name === 'System') ?? UserCache.Users[0];
        await VotingEngineBase.Instance.Config(false, systemUser);

        const claire = UserCache.Users.find((u) => u.Email?.toLowerCase() === 'claire.dubois@morecheese.org');
        const bianca = UserCache.Users.find((u) => u.Email?.toLowerCase() === 'bianca.fonseca@morecheese.org');
        const marco = UserCache.Users.find((u) => u.Email?.toLowerCase() === 'marco.bellini@morecheese.org');
        if (!claire || !bianca || !marco) {
            throw new Error('ICF showcase personas missing — run `pnpm run seed:showcase` first.');
        }

        // ------------------------------------------------------------------
        // Pillar 1: Full Secret Election Lifecycle, Crypto Proof & Clean Teardown
        // ------------------------------------------------------------------
        console.log('--- Pillar 1: Full Secret Election Lifecycle & Cryptographic Invariants ---');

        let receiptCode = null;

        await check('L1', 'Secret Election Create -> Freeze -> Open -> Cast -> Double-Vote Refusal -> Close -> Tally -> Certify -> VerifyReceipt', async () => {
            const tag = Date.now().toString(36);
            const create = await runOp('Voting.CreateElection', {
                ElectionTypeCode: 'referendum',
                Name: `[Smoke] ICF Live Secret Vote ${tag}`,
                SecrecyMode: 'Secret',
                ResultsTiming: 'AfterClose',
                ResultsAudience: 'Voters',
                EligibilitySource: {
                    Code: 'csv',
                    Settings: {
                        Rows: [
                            { Email: claire.Email, SourceKey: `smk-1-${tag}`, Weight: 1 },
                            { Email: marco.Email, SourceKey: `smk-2-${tag}`, Weight: 1 },
                        ],
                    },
                },
                Contests: [{
                    Name: 'Approve Smoke Protocol',
                    Kind: 'Question',
                    Seats: 1,
                    TallyMethodCode: 'majority',
                    Threshold: 'Majority',
                    ThresholdBasis: 'VotesCast',
                    AllowAbstain: false,
                    MinSelections: 1,
                    MaxSelections: 1,
                    Options: [{ Label: 'Yes' }, { Label: 'No' }],
                }],
            }, claire, provider);
            if (!create.Success || !create.Output?.Success) throw new Error(`Create failed: ${JSON.stringify(create)}`);
            tempElectionId = create.Output.ElectionID;

            const freeze = await runOp('Voting.FreezeRoll', { ElectionID: tempElectionId }, claire, provider);
            if (!freeze.Output?.Success || freeze.Output.VoterCount !== 2) throw new Error(`Freeze failed: ${JSON.stringify(freeze)}`);

            const open = await runOp('Voting.OpenElection', { ElectionID: tempElectionId }, claire, provider);
            if (!open.Output?.Success) throw new Error(`Open failed: ${JSON.stringify(open)}`);

            const b1 = await runOp('Voting.GetMyBallot', { ElectionID: tempElectionId }, marco, provider);
            const style = b1.Output?.Style;
            if (!style?.Contests?.length) throw new Error(`GetMyBallot failed: ${JSON.stringify(b1)}`);

            const cast1 = await runOp('Voting.CastBallot', {
                ElectionID: tempElectionId,
                BallotStyleHash: style.Hash,
                Submission: { Contests: [{ ContestID: style.Contests[0].ContestID, Selections: [{ OptionID: style.Contests[0].Options[0].OptionID }] }] },
            }, marco, provider);
            if (!cast1.Output?.Success || !cast1.Output.ReceiptCode) throw new Error(`Cast 1 failed: ${JSON.stringify(cast1)}`);
            receiptCode = cast1.Output.ReceiptCode;

            // Double-vote refusal invariant
            const doubleCast = await runOp('Voting.CastBallot', {
                ElectionID: tempElectionId,
                BallotStyleHash: style.Hash,
                Submission: { Contests: [{ ContestID: style.Contests[0].ContestID, Selections: [{ OptionID: style.Contests[0].Options[1].OptionID }] }] },
            }, marco, provider);
            if (doubleCast.Output?.Success) throw new Error('Double-vote was unexpectedly accepted!');

            const close = await runOp('Voting.CloseElection', { ElectionID: tempElectionId }, claire, provider);
            if (!close.Output?.Success) throw new Error(`Close failed: ${JSON.stringify(close)}`);

            const tally = await runOp('Voting.Tally', { ElectionID: tempElectionId }, claire, provider);
            if (!tally.Output?.Success) throw new Error(`Tally failed: ${JSON.stringify(tally)}`);

            const cert = await runOp('Voting.Certify', { ElectionID: tempElectionId, Notes: 'Live integration smoke certification' }, bianca, provider);
            if (!cert.Output?.Success) throw new Error(`Certify failed: ${JSON.stringify(cert)}`);

            const verify = await runOp('Voting.VerifyReceipt', { ElectionID: tempElectionId, ReceiptCode: receiptCode }, marco, provider);
            if (!verify.Output?.Success || !verify.Output.Found || !verify.Output.Counted) throw new Error(`VerifyReceipt failed: ${JSON.stringify(verify)}`);

            return `election=${tempElectionId.slice(0, 8)}, receipt=${receiptCode}, doubleVoteBlocked=true, certified=true`;
        });

        await check('L2', 'Secret-by-Construction Proof (AES-256-GCM ciphertext, 0 BallotAttribution rows, ballot-box API closed)', async () => {
            if (!tempElectionId) throw new Error('No tempElectionId from L1');
            const attrCount = await pool.request()
                .input('eid', sql.UniqueIdentifier, tempElectionId)
                .query('SELECT COUNT(*) AS Cnt FROM [__mj_BizAppsVoting].[BallotAttribution] WHERE CastBallotID IN (SELECT ID FROM [__mj_BizAppsVoting].[CastBallot] WHERE ElectionID = @eid)');
            if (attrCount.recordset[0].Cnt !== 0) {
                throw new Error(`Secret election leaked ${attrCount.recordset[0].Cnt} BallotAttribution rows!`);
            }
            const cipherRow = await pool.request()
                .input('eid', sql.UniqueIdentifier, tempElectionId)
                .query('SELECT TOP 1 Selections FROM [__mj_BizAppsVoting].[CastBallot] WHERE ElectionID = @eid');
            const selections = String(cipherRow.recordset[0]?.Selections || '');
            if (!selections.startsWith('v1:a:')) {
                throw new Error(`Expected v1:a: AES-256-GCM ciphertext, got: ${selections.slice(0, 24)}`);
            }
            // Confirm ordinary voter cannot read CastBallot over GraphQL
            const directRead = await runViewAs('lucas.moreau@morecheese.org', 'MJ_BizApps_Voting: Cast Ballots', '', ['ID']);
            if (directRead.success && directRead.rows.length > 0) {
                throw new Error(`Ordinary voter read ${directRead.rows.length} Cast Ballots over GraphQL!`);
            }
            return `attributions=0, ciphertextPrefix=${selections.slice(0, 5)}, directCastBallotReadBlocked=true`;
        });

        await check('L3', 'Clean teardown of temporary live test election', async () => {
            if (!tempElectionId) return 'nothing to clean';
            // Remove child rows cleanly in FK order (temp smoke record only)
            const eid = tempElectionId;
            const stmts = [
                'DELETE FROM [__mj_BizAppsVoting].[ElectionCertifier] WHERE ElectionCertificationID IN (SELECT ID FROM [__mj_BizAppsVoting].[ElectionCertification] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[ElectionCertification] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[ResultSnapshot] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[ContestOptionResult] WHERE ContestResultID IN (SELECT ID FROM [__mj_BizAppsVoting].[ContestResult] WHERE ContestID IN (SELECT ID FROM [__mj_BizAppsVoting].[Contest] WHERE ElectionID = @eid))',
                'DELETE FROM [__mj_BizAppsVoting].[ContestResult] WHERE ContestID IN (SELECT ID FROM [__mj_BizAppsVoting].[Contest] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[ContestRunningTally] WHERE ContestID IN (SELECT ID FROM [__mj_BizAppsVoting].[Contest] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[BallotSelection] WHERE CastBallotID IN (SELECT ID FROM [__mj_BizAppsVoting].[CastBallot] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[BallotAttribution] WHERE CastBallotID IN (SELECT ID FROM [__mj_BizAppsVoting].[CastBallot] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[CastBallot] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[Participation] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[VoterCredential] WHERE EligibleVoterID IN (SELECT ID FROM [__mj_BizAppsVoting].[EligibleVoter] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[EligibleVoter] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[ContestOption] WHERE ContestID IN (SELECT ID FROM [__mj_BizAppsVoting].[Contest] WHERE ElectionID = @eid)',
                'DELETE FROM [__mj_BizAppsVoting].[Contest] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[BallotDistribution] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[ElectionAuditEvent] WHERE ElectionID = @eid',
                'DELETE FROM [__mj_BizAppsVoting].[Election] WHERE ID = @eid',
            ];
            for (const qText of stmts) {
                await pool.request().input('eid', sql.UniqueIdentifier, eid).query(qText);
            }
            tempElectionId = null;
            return 'Temporary smoke election rows cleanly removed';
        });

        // ------------------------------------------------------------------
        // Pillar 2: Multi-Persona GraphQL Wire RLS & Role Isolation (:4135)
        // ------------------------------------------------------------------
        console.log('\n--- Pillar 2: Multi-Persona GraphQL Wire RLS & Role Isolation (:4135) ---');

        await check('R1', 'Voting Administrator (Claire Dubois) sees all 4 ICF elections including Draft Charter Amendment', async () => {
            const r = await runViewAs('claire.dubois@morecheese.org', 'MJ_BizApps_Voting: Elections', '', ['ID', 'Name', 'Status', 'SecrecyMode']);
            if (!r.success) throw new Error(`Claire RunView failed: ${r.error}`);
            const hasDraft = r.rows.some((x) => x.Status === 'Draft' && x.Name.includes('2027 ICF Charter Amendment'));
            const hasCert = r.rows.some((x) => x.Status === 'Certified' && x.Name.includes('Cave Accreditation Referendum'));
            if (!hasDraft || !hasCert || r.rows.length < 4) {
                throw new Error(`Expected >=4 elections with Draft + Certified, got ${r.rows.length}: ${JSON.stringify(r.rows.map((x) => `${x.Name} (${x.Status})`))}`);
            }
            return `visible=${r.rows.length}, draftVisible=true, certifiedVisible=true`;
        });

        await check('R2', 'Ordinary Member Voter (Lucas Moreau, UI only) sees Open/Certified elections, 0 Drafts, 0 Cast Ballots', async () => {
            const r = await runViewAs('lucas.moreau@morecheese.org', 'MJ_BizApps_Voting: Elections', '', ['ID', 'Name', 'Status']);
            if (!r.success) throw new Error(`Lucas RunView failed: ${r.error}`);
            const drafts = r.rows.filter((x) => x.Status === 'Draft');
            if (drafts.length > 0) throw new Error(`RLS leak! Ordinary voter saw ${drafts.length} Draft elections: ${JSON.stringify(drafts)}`);
            const openOrCert = r.rows.filter((x) => x.Status === 'Open' || x.Status === 'Certified');
            if (openOrCert.length < 3) throw new Error(`Expected >=3 frozen Open/Certified elections, got ${openOrCert.length}`);
            const box = await runViewAs('lucas.moreau@morecheese.org', 'MJ_BizApps_Voting: Cast Ballots', '', ['ID']);
            if (box.success && box.rows.length > 0) throw new Error('Ordinary voter accessed Cast Ballots!');
            return `visible=${r.rows.length}, drafts=0, castBallotsBlocked=true`;
        });

        await check('R3', 'Election Inspector (Bianca Fonseca) reads Election Certifications while Cast Ballots remains closed', async () => {
            const certs = await runViewAs('bianca.fonseca@morecheese.org', 'MJ_BizApps_Voting: Election Certifications', '', ['ID', 'ElectionID', 'Notes']);
            if (!certs.success || certs.rows.length < 1) {
                throw new Error(`Inspector could not read Election Certifications: ${certs.error || '0 rows'}`);
            }
            const box = await runViewAs('bianca.fonseca@morecheese.org', 'MJ_BizApps_Voting: Cast Ballots', '', ['ID']);
            if (box.success && box.rows.length > 0) throw new Error('Inspector accessed Cast Ballots directly!');
            return `certifications=${certs.rows.length}, castBallotsBlocked=true`;
        });

        // ------------------------------------------------------------------
        // Pillar 3: Live-LLM Chief of Staff Voting Skill (:4135)
        // ------------------------------------------------------------------
        if (!SKIP_LLM) {
            console.log('\n--- Pillar 3: Live-LLM Chief of Staff Voting Skill (:4135) ---');
            await check('AI1', 'Live-LLM Chief of Staff executes Voting skill with grounded ICF turnout & certified results (0 mutations)', async () => {
                const beforeCount = await pool.request().query('SELECT COUNT(*) AS Cnt FROM [__mj_BizAppsVoting].[Election]');
                const agents = await runViewAs('claire.dubois@morecheese.org', 'MJ: AI Agents', `Name = 'Sage' OR Name = 'Chief of Staff'`, ['ID', 'Name']);
                const agent = agents.rows.find((a) => a.Name === 'Sage') ?? agents.rows[0];
                if (!agent) throw new Error('Chief of Staff / Sage agent not found');

                const mut = `mutation RunCoS($agentId: String!, $messages: String!, $sessionId: String!) {
                    RunAIAgent(agentId: $agentId, messages: $messages, sessionId: $sessionId) {
                        success
                        errorMessage
                        result
                    }
                }`;
                const prompt = 'Using the Voting skill, list the current ICF elections with their statuses (Open, Certified, or Draft) and report whether the 2026 Alpine & Raw-Milk Cave Accreditation Referendum passed. Do not modify any records.';
                let run = null;
                for (let attempt = 1; attempt <= 2; attempt++) {
                    const { json } = await gql(
                        'claire.dubois@morecheese.org',
                        mut,
                        {
                            agentId: 'C05A8E01-4C11-4E8A-9B01-1A2B3C4D5E00',
                            messages: JSON.stringify([{ role: 'user', content: prompt }]),
                            sessionId: `voting-live-${Date.now()}-${attempt}`,
                        },
                    );
                    run = json?.data?.RunAIAgent;
                    if (run?.success) break;
                }
                if (!run?.success) throw new Error(`RunAIAgent failed: ${run?.errorMessage || JSON.stringify(run)}`);
                const parsed = typeof run.result === 'string' ? JSON.parse(run.result) : run.result;
                const payload = String(parsed?.agentRun?.FinalPayload || parsed?.payload || JSON.stringify(parsed));
                const tokens = parsed?.agentRun?.TotalTokensUsed ?? 0;

                const checks = [
                    ['board', /Executive Board|Guild Officer/i.test(payload)],
                    ['motion', /ICF-STD-202|Cut-Wedge/i.test(payload)],
                    ['referendum', /Cave Accreditation Referendum/i.test(payload)],
                    ['status', /Certified|Passed|Ratify|5/i.test(payload)],
                ];
                const hits = checks.filter(([, ok]) => ok).map(([k]) => k);
                if (hits.length < 3) {
                    throw new Error(`Expected >=3 grounded Voting facts, got ${hits.length} (${hits.join(',')}): ${payload.slice(0, 400)}`);
                }
                const afterCount = await pool.request().query('SELECT COUNT(*) AS Cnt FROM [__mj_BizAppsVoting].[Election]');
                if (afterCount.recordset[0].Cnt !== beforeCount.recordset[0].Cnt) {
                    throw new Error(`Unexpected mutation: election count changed from ${beforeCount.recordset[0].Cnt} to ${afterCount.recordset[0].Cnt}`);
                }
                return `tokens=${tokens}, grounded=${hits.length}/4 (${hits.join(',')}), 0 mutations`;
            });
        }
    } finally {
        await pool.close();
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'} — ${passed} passed, ${failed} failed\n`);
    process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
    console.error('[test:integration:live] FATAL:', err);
    process.exit(1);
});
