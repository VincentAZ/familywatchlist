/* Read-only audit probes. Only the supplied source tree is read. All app I/O is mocked.
 * Run: node reproduce.cjs /path/to/watch-list
 * These assert existing defects, NOT passing regression behavior after remediation.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const root = path.resolve(process.argv[2] || '/tmp/watch-list-audit-20261019');
const localRequire = createRequire(path.join(root, 'package.json'));
const ts = localRequire('typescript');
const pure = new Set(['lib/types.ts', 'lib/seasons.ts', 'lib/validation.ts', 'lib/customization.ts']);
const evidence = [];
function source(file) { return fs.readFileSync(path.join(root, file), 'utf8'); }
function execute(code, imports = {}, globals = {}, file = 'probe.ts') {
  const mod = { exports: {} };
  const context = vm.createContext({
    exports: mod.exports, module: mod, Response, Request, URL, AbortSignal,
    console, process: { env: {} },
    fetch: async () => { throw new Error('Unexpected network attempt blocked'); },
    require: name => {
      if (Object.hasOwn(imports, name)) return imports[name];
      if (name === 'zod') return localRequire(name);
      const file = name.startsWith('@/') ? name.slice(2) + '.ts' : '';
      if (pure.has(file)) return load(file);
      throw new Error('Unmocked import blocked: ' + name);
    }, ...globals,
  });
  const js = ts.transpileModule(code, { fileName: file, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } }).outputText;
  vm.runInContext(js, context, { filename: file, timeout: 3000 });
  return mod.exports;
}
function load(file, imports = {}, globals = {}, extra = '') {
  return execute(source(file) + '\n' + extra, imports, globals, file);
}
function extract(file, name, globals) {
  const code = source(file);
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let found;
  function visit(n) {
    if (ts.isFunctionDeclaration(n) && n.name?.text === name) found = n.getText(ast);
    if (ts.isVariableDeclaration(n) && n.name.getText(ast) === name && n.initializer && ts.isCallExpression(n.initializer)) {
      const first = n.initializer.arguments[0];
      if (first && ts.isArrowFunction(first)) found = `const ${name} = ${first.getText(ast)};`;
    }
    ts.forEachChild(n, visit);
  }
  visit(ast);
  assert.ok(found, `Function ${file}:${name} not found`);
  return execute('export ' + found, {}, globals)[name];
}
async function probe(id, test) {
  try { const detail = await test(); evidence.push({ id, result: 'reproduced', detail }); }
  catch (err) { evidence.push({ id, result: 'probe-failed', error: err.message }); process.exitCode = 1; }
}
const noOp = async () => {};
const fakeUser = { id: 'fixture-user', householdId: 'fixture-household', email: 'fixture@example.test', isAdmin: false };
(async () => {
  await probe('WL-A01', async () => {
    let inserted, inviteDeleted = false;
    const repo = load('lib/repo.ts', { '@/lib/db': {
      dbReady: noOp, newId: () => 'fixture-user', db: { execute: async ({ sql, args }) => {
        if (sql.startsWith('SELECT * FROM invites')) return { rows: [{ id: 'fixture-invite', household_id: 'invited-household' }] };
        if (sql.startsWith('DELETE FROM invites')) inviteDeleted = true;
        if (sql.startsWith('INSERT INTO users')) inserted = { id: args[0], email: args[1], household_id: args[5], role: args[6] };
        if (sql.startsWith('SELECT * FROM users')) return { rows: inserted ? [inserted] : [] };
        return { rows: [] };
      } },
    } });
    const registration = load('app/api/register/route.ts', {
      bcryptjs: { hash: async () => 'fixture-hash' }, '@/lib/repo': repo,
      '@/lib/ratelimit': { rateLimit: () => true, clientIp: () => 'fixture' },
    });
    const response = await registration.POST(new Request('http://audit.invalid/register', {
      method: 'POST', body: JSON.stringify({ email: fakeUser.email, password: 'fixture-password' }),
    }));
    assert.equal(response.status, 200);
    assert.equal(inserted.household_id, 'invited-household');
    assert.equal(inviteDeleted, true);
    const session = load('lib/session.ts', {
      react: { cache: fn => fn }, '@/auth': { auth: async () => ({ user: { id: fakeUser.id } }) },
      '@/lib/repo': { getUserWithHousehold: async () => ({ ...fakeUser }) },
    }, { process: { env: { ADMIN_EMAILS: fakeUser.email } } });
    assert.equal((await session.getSessionUser()).isAdmin, true);
    return 'Registration joined mocked invited household without email proof; matching ADMIN_EMAILS promoted mocked credentials session.';
  });
  await probe('WL-A03', async () => {
    const address = 'http://127.0.0.1:8080/audit-probe';
    const validation = load('lib/validation.ts');
    assert.equal(validation.titleUpdateSchema.safeParse({ posterUrl: address }).success, true);
    const calls = [];
    const enrich = load('lib/enrich.ts', { '@/lib/omdb': {}, '@/lib/tmdb': {}, '@/lib/repo': {} }, {
      fetch: async (url, options) => { calls.push({ url, method: options.method, redirect: options.redirect }); return { ok: true }; },
    });
    assert.equal(await enrich.urlAlive(address), true);
    assert.equal(calls[0].url, address);
    return { acceptedPrivateUrl: true, mockedFetch: calls[0], actualNetworkRequests: 0 };
  });
  await probe('WL-A04', async () => {
    let state = { id: 'show', title: 'Fixture Show', type: 'series', status: 'ready', rating: null,
      seasons: [{ seasonNumber: 1, status: 'ready', statusSource: 'user', rating: null }] };
    const repo = { getTitle: async () => state, updateTitle: async (id, household, patch) => state = { ...state, ...patch },
      getActiveCustomization: async () => ({ config: { columns: { watching: { label: 'Watching' } } } }),
      syncSeasonStatuses: async (id, household, seasons) => { state.seasons = seasons; } };
    const imports = Object.fromEntries(['openai', '@/lib/session', '@/lib/ratelimit', '@/lib/db', '@/lib/omdb', '@/lib/enrich', '@/lib/openrouter', '@/lib/billing', '@/lib/credits'].map(k => [k, {}]));
    imports['@/lib/repo'] = repo;
    const chat = load('app/api/chat/route.ts', imports, {}, 'export { runTool };');
    const result = await chat.runTool(fakeUser, 'update_title', { id: 'show', status: 'watching' });
    assert.equal(result.isError, undefined);
    assert.equal(state.status, 'watching');
    assert.equal(state.seasons[0].status, 'ready');
    assert.equal(load('lib/seasons.ts').deriveShowStatus(state.seasons), 'ready');
    const route = load('app/api/titles/[id]/route.ts', {
      '@/lib/session': { getSessionUser: async () => fakeUser }, '@/lib/repo': repo,
    });
    state.status = 'ready';
    const response = await route.PATCH(new Request('http://audit.invalid/title', {
      method: 'PATCH', body: JSON.stringify({ status: 'watching' }),
    }), { params: Promise.resolve({ id: 'show' }) });
    assert.equal(response.status, 200);
    assert.equal(state.seasons[0].status, 'watching');
    return 'Same move: assistant left S1 Ready; ordinary PATCH set S1 Watching. Derived status would undo assistant move.';
  });
  await probe('WL-A05', async () => {
    let callbacks = 0;
    const rate = extract('components/RatePrompt.tsx', 'rate', {
      title: { id: 'fixture' }, seasonNumber: undefined, onRated: () => callbacks++, fetch: async () => ({ ok: false, status: 500 }),
    });
    await rate('liked');
    assert.equal(callbacks, 1);
    return 'HTTP 500 still invokes onRated success callback.';
  });
  await probe('WL-A06', async () => {
    let titles = [{ id: 'fixture', title: 'Fixture' }], reloads = 0;
    const remove = extract('components/Board.tsx', 'remove', {
      window: { confirm: () => true }, setTitles: fn => { titles = fn(titles); },
      fetch: async () => { throw new TypeError('mock offline'); }, load: () => reloads++,
    });
    await assert.rejects(remove(titles[0]));
    assert.equal(titles.length, 0);
    assert.equal(reloads, 0);
    return 'Rejected DELETE leaves title absent in local state; no recovery reload.';
  });
  await probe('WL-A08', async () => {
    const titles = ['A', 'B', 'C', 'D'].map((id, i) => ({ id, status: 'ready', sortOrder: (4 - i) * 100 }));
    let requests = 0;
    const moveTo = extract('components/Board.tsx', 'moveTo', {
      titles, setDragOver: () => {}, fetch: async () => { requests++; return { ok: false }; }, load: () => {}, SORT_STEP: 100,
    });
    // Visible A,C,D: C's move-down handler supplies visual index 1 + 2.
    await moveTo(titles[2], 'ready', 3);
    assert.equal(requests, 0);
    return 'Visible A,C,D from full A,B,C,D: move C down is treated as unchanged; no request occurs.';
  });
  await probe('WL-A10', async () => {
    const pending = []; let state;
    const loadList = extract('components/Board.tsx', 'load', {
      fetch: () => new Promise(resolve => pending.push(resolve)), setTitles: value => { state = value; },
      setWatchSettings: () => {}, setAutoMoveNote: () => {}, setError: () => {},
    });
    const first = loadList(), second = loadList();
    pending[1]({ ok: true, json: async () => ({ titles: ['new'] }) }); await second;
    pending[0]({ ok: true, json: async () => ({ titles: ['old'] }) }); await first;
    assert.equal(state[0], 'old');
    return 'Older list response overwrote a newer response after out-of-order completion.';
  });
  await probe('WL-A11', async () => {
    const user = { ...fakeUser, stripeSubscriptionId: 'sub_fixture', plan: 'premium' };
    const writes = [];
    const billing = load('lib/billing.ts', { stripe: {}, '@/lib/repo': {
      getUserByStripeCustomerId: async () => user,
      setUserPlan: async (id, plan, expiry, subId) => { user.plan = plan; user.stripeSubscriptionId = subId; writes.push(plan); },
    } }, { process: { env: { STRIPE_PRICE_PREMIUM: 'price_fixture' } } });
    const sub = { id: 'sub_fixture', customer: 'cus_fixture', items: { data: [{ price: { id: 'price_fixture' }, current_period_end: 2000000000 }] } };
    await billing.syncSubscriptionToUser({ ...sub, status: 'canceled' });
    await billing.syncSubscriptionToUser({ ...sub, status: 'active' });
    assert.deepEqual(writes, ['free', 'premium']);
    return 'Canceled snapshot followed by stale active snapshot re-enabled Premium.';
  });
  await probe('WL-A12', async () => {
    const sub = { id: 'sub_fixture' }, grants = [], refs = new Set();
    const user = { ...fakeUser, plan: 'premium', stripeCustomerId: 'cus_fixture', stripeSubscriptionId: sub.id,
      aiUsageItemId: 'si_fixture', aiPeriodStart: null };
    const stripe = { subscriptions: { retrieve: async () => sub }, billing: {
      creditGrants: { create: async data => { grants.push(data.amount.monetary.value); return { id: 'cg_fixture' }; } },
      creditBalanceSummaries: { retrieve: async () => ({ balances: [] }) },
    } };
    const credits = load('lib/credits.ts', { '@/lib/openrouter': {}, '@/lib/billing': {
      billingEnabled: () => true, effectivePlan: () => 'premium', stripeClient: () => stripe,
      subscriptionPeriodStart: () => 1900000000000, subscriptionPeriodEnd: () => 1902600000000,
    }, '@/lib/repo': {
      insertAiCreditGrant: async (id, kind, ref) => { if (refs.has(ref)) return null; refs.add(ref); return 'grant-' + refs.size; },
      setAiGrantStripeId: noOp, adjustAiBalance: noOp, setAiPeriodStart: noOp,
      sumAiUsageSince: async () => 0, setAiBalance: noOp,
    } }, { process: { env: { STRIPE_PRICE_AI_USAGE: 'price_usage', AI_CREDITS_MONTHLY_PREMIUM: '100' } } });
    await credits.ensureUserMetered(user);
    await credits.grantMonthlyCredits(user, sub, 'invoice_fixture');
    assert.deepEqual(grants, [100, 100]);
    return { samePeriodGrants: grants, total: 200, configuredMonthlyAllowance: 100, sourceRefs: [...refs], actualStripeCalls: 0 };
  });
  await probe('WL-A16', async () => {
    let attempts = 0;
    class Pool { async connect() { attempts++; if (attempts === 1) throw new Error('mock temporary outage'); return { query: noOp, release: () => {} }; } }
    const imports = { pg: { Pool }, 'node:tls': { rootCertificates: [] }, '@/lib/supabase-ca': { SUPABASE_CA: '' } };
    const db = load('lib/db.ts', imports, { process: { env: { DATABASE_URL: 'postgresql://audit.invalid/fixture' } } });
    await assert.rejects(db.dbReady()); await assert.rejects(db.dbReady());
    assert.equal(attempts, 1);
    return 'After transient first connection failure, second dbReady returns cached rejection without retry.';
  });
  await probe('WL-A17', async () => {
    assert.throws(() => load('lib/db.ts', { pg: {}, 'node:tls': {}, '@/lib/supabase-ca': {} }, {
      process: { env: { DATABASE_URL: 'file:/data/watchlist.db' } },
    }), /must be a Postgres/);
    return 'Docker runtime DATABASE_URL=file:/data/watchlist.db is rejected during DB module import.';
  });
  await probe('WL-A18', async () => {
    const messages = Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'Fixture' }));
    assert.equal(load('lib/validation.ts').chatRequestSchema.safeParse({ messages }).success, false);
    return 'Full 21st-turn history (41 nonempty user/assistant messages) exceeds API schema limit.';
  });
  console.log(JSON.stringify({ sourceRoot: root, method: 'production modules/functions with mocked I/O; not browser or live-database tests', results: evidence }, null, 2));
})();
