#!/usr/bin/env node
/**
 * Self-Contained Idempotent Showcase Seeder — More Cheese (ICF) for BizApps Voting
 *
 * Seeds a public-safe International Cheese Federation (ICF) voting portfolio using
 * MemberJunction's real Voting server Remote Operations (CreateElection, FreezeRoll,
 * OpenElection, GetMyBallot, CastBallot, CloseElection, Tally, Certify):
 *   - 7 ICF voters & administrators (Claire Dubois as Voting Administrator + Inspector;
 *     Bianca Fonseca as Election Inspector; 5 ordinary UI member voters)
 *   - 4 ICF elections spanning every lifecycle state & secrecy mode:
 *     1) Open Secret Board Election (4/6 cast — Claire ready to vote in My Ballot!)
 *     2) Open Confidential Standards Motion (4/5 cast, live results + roll call)
 *     3) Certified Secret Cave Accreditation Referendum (6/6 cast, 5-1 Two-Thirds pass, Tallied & Certified)
 *     4) Draft Secret Charter Amendment (admin-only Draft proving RLS isolation)
 *
 * Usage:
 *   pnpm run seed:showcase
 *   node scripts/seed-more-cheese-voting.mjs
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

function loadEnvFile(filePath) {
    if (!existsSync(filePath)) return;
    for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
        const m = rawLine.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
        if (!m) continue;
        let val = m[2].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        if (process.env[m[1]] === undefined) process.env[m[1]] = val;
    }
}
for (const candidate of [
    resolve(repoRoot, '.env'),
    resolve(repoRoot, '../.env'),
    resolve(repoRoot, '../MJ/.env'),
]) {
    loadEnvFile(candidate);
}

const requireFromServer = createRequire(resolve(repoRoot, 'packages/Server/package.json'));
const importPkg = (spec) => import(pathToFileURL(requireFromServer.resolve(spec)).href);

const { BaseRemotableOperation, Metadata, RunView } = await importPkg('@memberjunction/core');
const { MJGlobal } = await importPkg('@memberjunction/global');
const { SQLServerProviderConfigData, setupSQLServerClient, UserCache } = await importPkg('@memberjunction/sqlserver-dataprovider');
await importPkg('@memberjunction/core-entities-server');
const votingServer = await import(pathToFileURL(resolve(repoRoot, 'packages/Server/dist/index.js')).href);
const { VotingEngineBase } = await importPkg('@mj-biz-apps/voting-engine-base');

// Also load Common entities so People upsert works cleanly
try {
    await importPkg('@mj-biz-apps/common-entities');
    await importPkg('@mj-biz-apps/common-server');
} catch { /* optional in standalone setups */ }

const q = (s) => String(s ?? '').replace(/'/g, "''");

const ICF_USERS = [
    { key: 'claire', email: 'claire.dubois@morecheese.org', first: 'Claire', last: 'Dubois', name: 'Claire Dubois', title: 'Managing Director', roles: ['UI', 'Developer', 'Voting Administrator', 'Election Inspector'] },
    { key: 'bianca', email: 'bianca.fonseca@morecheese.org', first: 'Bianca', last: 'Fonseca', name: 'Bianca Fonseca', title: 'Head of Technical Standards', roles: ['UI', 'Election Inspector'] },
    { key: 'marco', email: 'marco.bellini@morecheese.org', first: 'Marco', last: 'Bellini', name: 'Marco Bellini', title: 'Director of Cave Accreditation', roles: ['UI'] },
    { key: 'haruto', email: 'haruto.yamamoto@morecheese.org', first: 'Haruto', last: 'Yamamoto', name: 'Haruto Yamamoto', title: 'Asia-Pacific Guild Chair', roles: ['UI'] },
    { key: 'astrid', email: 'astrid.lindqvist@morecheese.org', first: 'Astrid', last: 'Lindqvist', name: 'Astrid Lindqvist', title: 'Nordic Creamery Delegate', roles: ['UI'] },
    { key: 'lucas', email: 'lucas.moreau@morecheese.org', first: 'Lucas', last: 'Moreau', name: 'Lucas Moreau', title: 'Loire Valley Standards Reviewer', roles: ['UI'] },
    { key: 'sofia', email: 'sofia.morales@morecheese.org', first: 'Sofia', last: 'Morales', name: 'Sofia Morales', title: 'Iberian Chapter Member', roles: ['UI'] },
];

async function runOp(opName, input, user, provider, label) {
    const opInstance = MJGlobal.Instance.ClassFactory.CreateInstance(BaseRemotableOperation, opName);
    if (!opInstance) throw new Error(`Remote operation not registered: ${opName}`);
    const res = await opInstance.ExecuteServer(input, { user, provider });
    if (!res?.Success || !res.Output?.Success) {
        const err = res?.ErrorMessage || res?.Output?.Message || JSON.stringify(res);
        throw new Error(`${label} failed: ${err}`);
    }
    return res.Output;
}

async function main() {
    console.log('\n=== More Cheese (ICF) — BizApps Voting Showcase Seeder ===');

    const pool = await sql.connect({
        server: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 1433),
        user: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_DATABASE,
        options: { encrypt: false, trustServerCertificate: true },
        requestTimeout: 60000,
    });

    try {
        const config = new SQLServerProviderConfigData(pool, process.env.MJ_CORE_SCHEMA || '__mj', 0);
        await setupSQLServerClient(config);
        votingServer.LoadBizAppsVotingServer();

        const provider = Metadata.Provider;
        await UserCache.Instance.Refresh(provider);
        const systemUser = UserCache.Users.find((u) => u.Type === 'Owner' || u.Name === 'System') ?? UserCache.Users[0];
        await VotingEngineBase.Instance.Config(false, systemUser);

        const rv = new RunView(provider);

        async function findRows(entityName, filter, fields = ['ID'], user = systemUser) {
            const r = await rv.RunView({ EntityName: entityName, ExtraFilter: filter, Fields: fields, ResultType: 'simple', BypassCache: true }, user);
            if (!r.Success) throw new Error(`RunView(${entityName}) failed: ${r.ErrorMessage}`);
            return r.Results ?? [];
        }

        async function upsert(entityName, filter, fillFn, user = systemUser) {
            const existing = await findRows(entityName, filter, ['ID'], user);
            const e = await provider.GetEntityObject(entityName, user);
            const exists = existing.length > 0;
            if (exists) {
                await e.Load(existing[0].ID);
            } else {
                e.NewRecord();
            }
            fillFn(e, exists);
            const ok = await e.Save();
            if (!ok) throw new Error(`Save(${entityName}) failed: ${e.LatestResult?.CompleteMessage || 'unknown'}`);
            return e;
        }

        // 1. Resolve roles
        const allRoles = await findRows('MJ: Roles', '', ['ID', 'Name']);
        const roleByName = new Map(allRoles.map((r) => [r.Name.toLowerCase(), r.ID]));

        // Ensure System user holds Voting Ballot Engine role (required by ballot-box entities)
        const engineRoleId = roleByName.get('voting ballot engine');
        if (engineRoleId && systemUser) {
            await upsert('MJ: User Roles', `UserID = '${systemUser.ID}' AND RoleID = '${engineRoleId}'`, (e) => {
                e.UserID = systemUser.ID;
                e.RoleID = engineRoleId;
            });
        }

        // 2. Ensure all 7 ICF users, roles, and People records exist
        const personByKey = new Map();
        for (const u of ICF_USERS) {
            const usr = await upsert('MJ: Users', `LOWER(Email) = '${q(u.email)}'`, (e, exists) => {
                e.Name = u.name;
                e.FirstName = u.first;
                e.LastName = u.last;
                e.Email = u.email;
                e.Type = 'User';
                e.IsActive = true;
                if (!exists) e.LinkedRecordType = 'None';
            });
            for (const rName of u.roles) {
                const rid = roleByName.get(rName.toLowerCase());
                if (!rid) continue;
                await upsert('MJ: User Roles', `UserID = '${usr.ID}' AND RoleID = '${rid}'`, (e) => {
                    e.UserID = usr.ID;
                    e.RoleID = rid;
                });
            }
            const person = await upsert('MJ_BizApps_Common: People', `LOWER(Email) = '${q(u.email)}'`, (e) => {
                e.FirstName = u.first;
                e.LastName = u.last;
                e.Email = u.email;
                e.Title = u.title;
                e.Status = 'Active';
                if ('LinkedUserID' in e) e.LinkedUserID = usr.ID;
            });
            personByKey.set(u.key, { userId: usr.ID, personId: person.ID, email: u.email, name: u.name });
        }

        await UserCache.Instance.Refresh(provider);
        const userFor = (key) => {
            const email = personByKey.get(key).email.toLowerCase();
            const found = UserCache.Users.find((u) => u.Email?.toLowerCase() === email);
            if (!found) throw new Error(`User not found in UserCache: ${email}`);
            return found;
        };
        const claireUser = userFor('claire');
        const biancaUser = userFor('bianca');

        // Helper: find existing election by Name or create via Voting.CreateElection
        async function ensureElection(spec) {
            const existing = await findRows('MJ_BizApps_Voting: Elections', `Name = '${q(spec.Name)}'`, ['ID', 'Status']);
            if (existing.length > 0) {
                return { id: existing[0].ID, status: existing[0].Status, existed: true };
            }
            const out = await runOp("Voting.CreateElection", spec, claireUser, provider, `CreateElection(${spec.Name})`);
            return { id: out.ElectionID, status: 'Draft', existed: false };
        }

        async function castForUser(electionId, voterKey, chooseOptionFn) {
            const voterUser = userFor(voterKey);
            const part = await runOp("Voting.GetMyParticipation", { ElectionID: electionId }, voterUser, provider, `GetMyParticipation(${voterKey})`);
            if (part.HasVoted) return part.ReceiptCode ?? null;

            const ballot = await runOp("Voting.GetMyBallot", { ElectionID: electionId }, voterUser, provider, `GetMyBallot(${voterKey})`);
            if (ballot.HasVoted) return ballot.ReceiptCode ?? null;
            const style = ballot.Style;
            const contestSubmissions = style.Contests.map((c) => chooseOptionFn(c, voterKey));
            const cast = await runOp(
                "Voting.CastBallot",
                {
                    ElectionID: electionId,
                    BallotStyleHash: style.Hash,
                    Submission: { Contests: contestSubmissions },
                },
                voterUser,
                provider,
                `CastBallot(${voterKey})`,
            );
            return cast.ReceiptCode;
        }

        const sixVoters = ['claire', 'bianca', 'marco', 'haruto', 'astrid', 'lucas'].map((k, i) => ({
            Email: personByKey.get(k).email,
            SourceKey: `icf-member-${i + 1}`,
            Weight: 1,
        }));
        const fiveCommittee = ['claire', 'bianca', 'marco', 'haruto', 'lucas'].map((k, i) => ({
            Email: personByKey.get(k).email,
            SourceKey: `icf-std-${i + 1}`,
            Weight: 1,
        }));

        // ------------------------------------------------------------------
        // Election 1: Open Secret Board Election (Claire ready to vote in My Ballot!)
        // ------------------------------------------------------------------
        const boardSpec = {
            ElectionTypeCode: 'board-election',
            Name: '2026 ICF Executive Board & Guild Officer Election',
            Description: 'Annual secret-ballot election selecting the Chair of the International Cheese Federation and two Technical Standards Directors for the 2026–2028 term.',
            SecrecyMode: 'Secret',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Voters',
            EligibilitySource: { Code: 'csv', Settings: { Rows: sixVoters } },
            Contests: [
                {
                    Name: 'Chair of the International Cheese Federation',
                    Description: 'Select one candidate to serve a two-year executive term leading global chapter coordination and trade advocacy.',
                    Kind: 'Office',
                    Seats: 1,
                    TallyMethodCode: 'plurality',
                    AllowAbstain: true,
                    MinSelections: 1,
                    MaxSelections: 1,
                    Options: [
                        { Label: 'Claire Dubois — Managing Director (Alpine Chapter)', CandidatePersonID: personByKey.get('claire').personId },
                        { Label: 'Haruto Yamamoto — Asia-Pacific Guild Chair', CandidatePersonID: personByKey.get('haruto').personId },
                        { Label: 'Astrid Lindqvist — Nordic Creamery Delegate', CandidatePersonID: personByKey.get('astrid').personId },
                    ],
                },
                {
                    Name: 'Technical Standards Directors (2 Seats)',
                    Description: 'Approve up to two technical leaders to oversee ICF-STD-202 labeling and raw-milk microbiology standards.',
                    Kind: 'Office',
                    Seats: 2,
                    TallyMethodCode: 'approval',
                    AllowAbstain: true,
                    MinSelections: 1,
                    MaxSelections: 2,
                    Options: [
                        { Label: 'Bianca Fonseca — Head of Technical Standards', CandidatePersonID: personByKey.get('bianca').personId },
                        { Label: 'Marco Bellini — Director of Cave Accreditation', CandidatePersonID: personByKey.get('marco').personId },
                        { Label: 'Lucas Moreau — Loire Valley Standards Reviewer', CandidatePersonID: personByKey.get('lucas').personId },
                    ],
                },
            ],
        };
        const e1 = await ensureElection(boardSpec);
        if (e1.status === 'Draft') {
            await runOp("Voting.FreezeRoll", { ElectionID: e1.id }, claireUser, provider, 'FreezeRoll(E1)');
            await runOp("Voting.OpenElection", { ElectionID: e1.id }, claireUser, provider, 'OpenElection(E1)');
        }
        // Ensure a Ballot Distribution exists for the embeddable <mj-ballot> showcase
        await upsert('MJ_BizApps_Voting: Ballot Distributions', `ElectionID = '${e1.id}' AND Slug = 'icf-2026-board'`, (d, exists) => {
            d.ElectionID = e1.id;
            d.Name = 'ICF Member Portal Public Ballot';
            d.Slug = 'icf-2026-board';
            if (!exists) d.DistributionKey = `icf_key_${randomBytes(6).toString('hex')}`;
            d.Status = 'Active';
            d.AllowedCredentialMethods = JSON.stringify(['mj-session', 'emailed-link']);
        }, claireUser);

        // Cast 4 of 6 ballots (leave Claire unvoted so My Ballot shows a live interactive ballot!)
        const e1Choices = {
            bianca: [0, [0, 1]],
            marco: [0, [0, 1]],
            haruto: [1, [0, 2]],
            astrid: [2, [1, 2]],
        };
        for (const [vk, [chairIdx, dirIdxs]] of Object.entries(e1Choices)) {
            await castForUser(e1.id, vk, (contest) => {
                if (contest.Name.includes('Chair')) {
                    return { ContestID: contest.ContestID, Selections: [{ OptionID: contest.Options[chairIdx].OptionID }] };
                }
                return { ContestID: contest.ContestID, Selections: dirIdxs.map((i) => ({ OptionID: contest.Options[i].OptionID })) };
            });
        }
        console.log(`  ✔ Election 1 (Open Secret Board): ${e1.id.slice(0, 8)} — 4/6 ballots cast, Claire ready in My Ballot`);

        // ------------------------------------------------------------------
        // Election 2: Open Confidential Committee Motion (Live results + Roll Call)
        // ------------------------------------------------------------------
        const motionSpec = {
            ElectionTypeCode: 'motion',
            Name: 'ICF Standards Motion: Adopt ICF-STD-202 Cut-Wedge Labeling',
            Description: 'Confidential committee motion adopting v2.0 net-weight tare and 30-day moisture-loss disclosure tables across 42 member countries.',
            SecrecyMode: 'Confidential',
            ResultsTiming: 'Live',
            ResultsAudience: 'Voters',
            EligibilitySource: { Code: 'csv', Settings: { Rows: fiveCommittee } },
            Contests: [
                {
                    Name: 'Adopt ICF-STD-202 v2.0 Labeling Standard',
                    Description: 'Shall the ICF Standards Committee formally adopt ICF-STD-202 v2.0 effective Q1 2027?',
                    Kind: 'Motion',
                    Seats: 1,
                    TallyMethodCode: 'majority',
                    Threshold: 'Majority',
                    ThresholdBasis: 'VotesCast',
                    AllowAbstain: true,
                    MinSelections: 1,
                    MaxSelections: 1,
                    Options: [
                        { Label: 'Approve (Aye)', Description: 'Adopt ICF-STD-202 v2.0 as published.' },
                        { Label: 'Reject (Nay)', Description: 'Return draft to Working Group for revision.' },
                    ],
                },
            ],
        };
        const e2 = await ensureElection(motionSpec);
        if (e2.status === 'Draft') {
            await runOp("Voting.FreezeRoll", { ElectionID: e2.id }, claireUser, provider, 'FreezeRoll(E2)');
            await runOp("Voting.OpenElection", { ElectionID: e2.id }, claireUser, provider, 'OpenElection(E2)');
        }
        const e2Votes = { claire: 0, bianca: 0, marco: 0, haruto: 1 };
        let claireMotionReceipt = null;
        for (const [vk, optIdx] of Object.entries(e2Votes)) {
            const receipt = await castForUser(e2.id, vk, (contest) => ({
                ContestID: contest.ContestID,
                Selections: [{ OptionID: contest.Options[optIdx].OptionID }],
            }));
            if (vk === 'claire') claireMotionReceipt = receipt;
        }
        console.log(`  ✔ Election 2 (Open Confidential Motion): ${e2.id.slice(0, 8)} — 4/5 cast (3 Aye, 1 Nay), Claire receipt=${claireMotionReceipt ?? 'existing'}`);

        // ------------------------------------------------------------------
        // Election 3: Certified Secret Referendum (6/6 cast -> Closed -> Tallied -> Certified!)
        // ------------------------------------------------------------------
        const refSpec = {
            ElectionTypeCode: 'referendum',
            Name: '2026 Alpine & Raw-Milk Cave Accreditation Referendum',
            Description: 'Federation-wide secret referendum establishing mutual recognition of accredited ISO-17025 raw-milk aging laboratories across Alpine, Nordic, and North American chapters.',
            SecrecyMode: 'Secret',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Public',
            EligibilitySource: { Code: 'csv', Settings: { Rows: sixVoters } },
            Contests: [
                {
                    Name: 'Ratify Mutual Lab Accreditation Protocol (Two-Thirds Required)',
                    Description: 'Requires a two-thirds supermajority of votes cast to harmonize microbiological lab certificates across all member chapters.',
                    Kind: 'Question',
                    Seats: 1,
                    TallyMethodCode: 'majority',
                    Threshold: 'TwoThirds',
                    ThresholdBasis: 'VotesCast',
                    AllowAbstain: true,
                    MinSelections: 1,
                    MaxSelections: 1,
                    Options: [
                        { Label: 'Yes — Ratify Mutual Accreditation', Description: 'Accept accredited lab test certificates reciprocally across chapters.' },
                        { Label: 'No — Keep Chapter-Specific Testing', Description: 'Maintain separate national re-testing requirements.' },
                    ],
                },
            ],
        };
        const e3 = await ensureElection(refSpec);
        let e3Status = e3.status;
        if (e3Status === 'Draft') {
            await runOp("Voting.FreezeRoll", { ElectionID: e3.id }, claireUser, provider, 'FreezeRoll(E3)');
            await runOp("Voting.OpenElection", { ElectionID: e3.id }, claireUser, provider, 'OpenElection(E3)');
            e3Status = 'Open';
        }
        if (e3Status === 'Open') {
            const e3Votes = { claire: 0, bianca: 0, marco: 0, haruto: 0, astrid: 0, lucas: 1 };
            for (const [vk, optIdx] of Object.entries(e3Votes)) {
                await castForUser(e3.id, vk, (contest) => ({
                    ContestID: contest.ContestID,
                    Selections: [{ OptionID: contest.Options[optIdx].OptionID }],
                }));
            }
            await runOp("Voting.CloseElection", { ElectionID: e3.id }, claireUser, provider, 'CloseElection(E3)');
            e3Status = 'Closed';
        }
        if (e3Status === 'Closed') {
            await runOp("Voting.Tally", { ElectionID: e3.id }, claireUser, provider, 'Tally(E3)');
            e3Status = 'Tallied';
        }
        if (e3Status === 'Tallied') {
            await runOp(
                "Voting.Certify",
                { ElectionID: e3.id, Notes: 'Reconciled 6/6 cast ballots against frozen poll book (5 Yes / 1 No = 83.3%, surpassing 66.7% Two-Thirds threshold). Certified by ICF Election Inspector.' },
                biancaUser,
                provider,
                'Certify(E3)',
            );
            e3Status = 'Certified';
        }
        console.log(`  ✔ Election 3 (Certified Secret Referendum): ${e3.id.slice(0, 8)} — 6/6 cast (5 Yes / 1 No), status=${e3Status}`);

        // ------------------------------------------------------------------
        // Election 4: Draft Secret Charter Amendment (Proves Admin-only Draft RLS!)
        // ------------------------------------------------------------------
        const draftSpec = {
            ElectionTypeCode: 'amendment',
            Name: '2027 ICF Charter Amendment — Chapter Delegate Apportionment',
            Description: 'Draft bylaw amendment under executive review to weight regional chapter delegates proportionally by certified creamery count. Not yet frozen or visible to ordinary voters.',
            SecrecyMode: 'Secret',
            ResultsTiming: 'AfterClose',
            ResultsAudience: 'Voters',
            EligibilitySource: { Code: 'csv', Settings: { Rows: sixVoters } },
            Contests: [
                {
                    Name: 'Article IV Delegate Formula Update',
                    Description: 'Adopt tiered delegate seats for chapters exceeding 50 accredited creameries.',
                    Kind: 'Amendment',
                    Seats: 1,
                    TallyMethodCode: 'majority',
                    Threshold: 'TwoThirds',
                    ThresholdBasis: 'VotesCast',
                    AllowAbstain: true,
                    MinSelections: 1,
                    MaxSelections: 1,
                    Options: [
                        { Label: 'Adopt Amendment', Description: 'Amend Article IV effective January 2027.' },
                        { Label: 'Retain Current Charter', Description: 'Keep equal 2-delegate representation per chapter.' },
                    ],
                },
            ],
        };
        const e4 = await ensureElection(draftSpec);
        console.log(`  ✔ Election 4 (Draft Secret Amendment): ${e4.id.slice(0, 8)} — status=${e4.status} (hidden from non-admin voters via RLS)`);

        console.log('\nPASS — More Cheese (ICF) BizApps Voting dataset seeded idempotently.\n');
    } finally {
        await pool.close();
    }
}

main().catch((err) => {
    console.error('[seed:showcase] FAILED:', err);
    process.exit(1);
});
