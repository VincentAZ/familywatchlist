/* Fixture-only HTTP/Postgres regression checks for the integrated application.
 * Requires the dedicated audit server/database described in integration-baseline.md.
 * No cookies or production secrets are written to disk. Does not contact providers.
 */
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const requireApp = createRequire(require('node:path').resolve(__dirname, '../../package.json'));
const { Pool } = requireApp('pg');
const base = 'http://127.0.0.1:3199';
const connectionString = 'postgresql://audit:audit-local-only@127.0.0.1:55439/watch_list_audit?sslmode=disable';
assert.equal(new URL(connectionString).pathname, '/watch_list_audit');
assert.equal(new URL(connectionString).port, '55439');
const pool = new Pool({ connectionString });
const results = [];
function client() {
  const cookies = new Map();
  return async (pathname, method = 'GET', body, expected = 200, form = false) => {
    assert.ok(pathname.startsWith('/'));
    const url = new URL(pathname, base);
    assert.equal(url.origin, base);
    const headers = { Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') };
    if (body !== undefined) headers['Content-Type'] = form ? 'application/x-www-form-urlencoded' : 'application/json';
    const response = await fetch(url, {
      method, headers, body: body === undefined ? undefined : form ? new URLSearchParams(body).toString() : JSON.stringify(body),
      redirect: 'manual', signal: AbortSignal.timeout(15000),
    });
    for (const value of response.headers.getSetCookie()) {
      const [pair] = value.split(';'); const at = pair.indexOf('=');
      cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const text = await response.text();
    assert.equal(response.status, expected, `${method} ${pathname}: expected ${expected}, got ${response.status}`);
    if (!text) return null;
    try { return JSON.parse(text); } catch { return text; }
  };
}
async function check(name, run) {
  try { await run(); results.push({ name, result: 'passed' }); }
  catch (error) { results.push({ name, result: 'failed', error: error.message }); throw error; }
}
const anon = client(), owner = client(), member = client(), outsider = client();
const password = 'fixture-only-password';
async function signIn(call, email) {
  const csrf = await call('/api/auth/csrf');
  await call('/api/auth/callback/credentials', 'POST', {
    csrfToken: csrf.csrfToken, email, password, callbackUrl: `${base}/board`,
  }, 302, true);
  const session = await call('/api/auth/session');
  assert.equal(session.user.email, email);
}
(async () => {
  try {
    await check('Dedicated database and all external integrations disabled', async () => {
      const db = await pool.query('SELECT current_database() AS name');
      assert.equal(db.rows[0].name, 'watch_list_audit');
      const health = await anon('/api/health'); assert.equal(health.db, 'up');
      for (const key of ['assistant', 'imdb', 'tmdb', 'inviteEmail', 'billing', 'billingWebhook', 'adsense']) assert.equal(health[key], false, key);
    });
    await check('Unauthenticated protected routes return 401', async () => {
      for (const route of ['/api/titles', '/api/household', '/api/customization', '/api/export', '/api/billing', '/api/admin/settings']) await anon(route, 'GET', undefined, 401);
    });
    await check('Fixture registration, credentials sessions, two households', async () => {
      for (const key of ['owner', 'member', 'outsider']) {
        const email = `audit-${key}@example.test`;
        const existing = await pool.query('SELECT id FROM users WHERE email=$1', [email]);
        if (!existing.rowCount) await anon('/api/register', 'POST', { name: `Audit ${key}`, email, password });
      }
      await pool.query("UPDATE users SET household_id=(SELECT household_id FROM users WHERE email=$1), role='member' WHERE email=$2", ['audit-owner@example.test', 'audit-member@example.test']);
      await signIn(owner, 'audit-owner@example.test');
      await signIn(member, 'audit-member@example.test');
      await signIn(outsider, 'audit-outsider@example.test');
      const a = await owner('/api/household'), b = await member('/api/household'), c = await outsider('/api/household');
      assert.equal(a.household.id, b.household.id); assert.notEqual(a.household.id, c.household.id);
    });
    await check('Preferences default to Classic + household, are per account and survive a second session', async () => {
      assert.deepEqual((await owner('/api/me/appearance')).appearance, {layout:'classic', colorMode:'household'});
      await owner('/api/me/appearance','PATCH',{layout:'shelves',colorMode:'light'});
      assert.deepEqual((await member('/api/me/appearance')).appearance,{layout:'classic',colorMode:'household'});
      await member('/api/me/appearance','PATCH',{layout:'board',colorMode:'dark'});
      const otherDevice=client(); await signIn(otherDevice,'audit-owner@example.test');
      assert.deepEqual((await otherDevice('/api/me/appearance')).appearance,{layout:'shelves',colorMode:'light'});
      await owner('/api/me/appearance','PATCH',{colorMode:'dark'});
      assert.equal((await owner('/api/me/appearance')).appearance.layout,'shelves');
      await owner('/api/me/appearance','PATCH',{layout:'bad'},400);
      await owner('/api/me/appearance','PATCH',{layout:'board',userId:'someone-else'},400);
      await anon('/api/me/appearance','GET',undefined,401);
      await anon('/api/me/appearance','PATCH',{layout:'board'},401);
    });
    await check('Unverified email cannot see or accept invitations; single-use verification is session-scoped', async () => {
      const rows=(await pool.query("SELECT id,email,household_id FROM users WHERE email IN ('audit-owner@example.test','audit-outsider@example.test')")).rows;
      const a=rows.find(r=>r.email==='audit-owner@example.test'), o=rows.find(r=>r.email==='audit-outsider@example.test');
      await pool.query('INSERT INTO invites(id,email,household_id,invited_by,created_at) VALUES ($1,$2,$3,$4,$5)', ['fixture-invite',o.email,a.household_id,a.id,Date.now()]);
      const overview=await outsider('/api/household'); assert.deepEqual(overview.myInvites,[]);
      await outsider('/api/invites','POST',{id:'fixture-invite',action:'accept'},403);
      const token='a'.repeat(64), hash=require('node:crypto').createHash('sha256').update(token).digest('hex');
      await pool.query('INSERT INTO email_verifications(user_id,token_hash,expires_at) VALUES ($1,$2,$3)',[o.id,hash,Date.now()+60000]);
      await owner('/api/me/verify-email/confirm','POST',{token},400);
      await outsider('/api/me/verify-email/confirm','POST',{token});
      await outsider('/api/me/verify-email/confirm','POST',{token},400);
      assert.ok((await pool.query('SELECT email_verified_at FROM users WHERE id=$1',[o.id])).rows[0].email_verified_at);
      // Restore fixture isolation; acceptance/pref persistence is checked after title isolation assertions.
    });
    let movie, second, show;
    await check('Create and share titles with household member', async () => {
      movie = (await owner('/api/titles', 'POST', { title: 'Audit Film A', type: 'movie', status: 'ready' }, 201)).title;
      second = (await member('/api/titles', 'POST', { title: 'Audit Film B', type: 'movie', status: 'ready' }, 201)).title;
      const list = await member('/api/titles');
      assert.ok(list.titles.some(t => t.id === movie.id)); assert.ok(list.titles.some(t => t.id === second.id));
    });
    await check('Other household cannot list, update or delete the title', async () => {
      assert.equal((await outsider('/api/titles')).titles.length, 0);
      await outsider(`/api/titles/${movie.id}`, 'PATCH', { notes: 'not permitted' }, 404);
      await outsider(`/api/titles/${movie.id}`, 'DELETE', undefined, 404);
    });
    await check('Input validation and rating eligibility', async () => {
      await owner('/api/titles', 'POST', { title: '' }, 400);
      await owner(`/api/titles/${movie.id}`, 'PATCH', { rating: 'loved' }, 400);
      await owner(`/api/titles/${movie.id}`, 'PATCH', { status: 'invalid' }, 400);
    });
    await check('Edit notes, explicit order, move and rate persist for both members', async () => {
      await owner(`/api/titles/${movie.id}`, 'PATCH', { notes: 'Fixture note', sortOrder: 4000 });
      await owner(`/api/titles/${second.id}`, 'PATCH', { sortOrder: 3000 });
      const list = (await member('/api/titles')).titles;
      assert.equal(list.find(t => t.id === movie.id).notes, 'Fixture note');
      assert.ok(list.find(t => t.id === movie.id).sortOrder > list.find(t => t.id === second.id).sortOrder);
      await owner(`/api/titles/${movie.id}`, 'PATCH', { status: 'watching' });
      await owner(`/api/titles/${movie.id}`, 'PATCH', { status: 'finished' });
      await member(`/api/titles/${movie.id}`, 'PATCH', { rating: 'liked' });
      const saved = (await owner('/api/titles')).titles.find(t => t.id === movie.id);
      assert.equal(saved.status, 'finished'); assert.equal(saved.rating, 'liked');
    });
    await check('Series fixture: finish frontier advances show to next season', async () => {
      show = (await owner('/api/titles', 'POST', { title: 'Audit Series', type: 'series', status: 'ready' }, 201)).title;
      const now = Date.now();
      for (const n of [1, 2]) await pool.query(`INSERT INTO title_seasons
        (id,title_id,season_number,episode_count,aired_episodes,premiere_date,finale_date,status,status_source,created_at,updated_at,status_changed_at)
        VALUES ($1,$2,$3,10,$4,'2020-01-01',$5,$6,$7,$8,$8,$8)`,
        [`${show.id}-${n}`, show.id, n, n === 1 ? 10 : 1, n === 1 ? '2020-04-01' : '2999-01-01', n === 1 ? 'ready' : 'staging', n === 1 ? 'user' : 'auto', now]);
      const response = await owner(`/api/titles/${show.id}`, 'PATCH', { status: 'finished' });
      assert.deepEqual(response.changedSeasons, [1]); assert.equal(response.title.status, 'staging');
      assert.equal(response.title.seasons.find(s => s.seasonNumber === 1).status, 'finished');
    });
    await check('Per-season ratings enforce eligibility and persist', async () => {
      await owner(`/api/titles/${show.id}/seasons/2`, 'PATCH', { rating: 'loved' }, 400);
      await member(`/api/titles/${show.id}/seasons/1`, 'PATCH', { rating: 'loved' });
      const saved = (await owner('/api/titles')).titles.find(t => t.id === show.id);
      assert.equal(saved.seasons.find(s => s.seasonNumber === 1).rating, 'loved');
    });
    await check('Readiness overrides drive authoritative GET placement', async () => {
      await owner(`/api/titles/${show.id}`, 'PATCH', { readyWhenOverride: 'first_episode' });
      let saved = (await member('/api/titles')).titles.find(t => t.id === show.id);
      assert.equal(saved.status, 'ready');
      await owner(`/api/titles/${show.id}`, 'PATCH', { readyWhenOverride: 'binge' });
      saved = (await member('/api/titles')).titles.find(t => t.id === show.id);
      assert.equal(saved.status, 'staging');
    });
    await check('Explicit season placement is preserved by reconciliation', async () => {
      await owner(`/api/titles/${show.id}/seasons/2`, 'PATCH', { status: 'watching' });
      const saved = (await member('/api/titles')).titles.find(t => t.id === show.id);
      assert.equal(saved.status, 'watching');
      assert.equal(saved.seasons.find(s => s.seasonNumber === 2).statusSource, 'user');
    });
    await check('Household customization is shared, isolated and versioned', async () => {
      await owner('/api/customization', 'PATCH', { column: 'ready', label: 'Audit Ready' });
      assert.equal((await member('/api/customization')).config.columns.ready.label, 'Audit Ready');
      assert.notEqual((await outsider('/api/customization')).config.columns.ready.label, 'Audit Ready');
      const versions = (await owner('/api/customization/versions')).versions;
      assert.ok(versions.length >= 1);
      await outsider(`/api/customization/versions/${versions[0].id}`, 'POST', undefined, 404);
      await member('/api/customization/versions/default', 'POST');
      assert.notEqual((await owner('/api/customization')).config.columns.ready.label, 'Audit Ready');
    });
    await check('Household rename permission and admin boundary', async () => {
      await member('/api/household', 'PATCH', { name: 'Not permitted' }, 403);
      await owner('/api/household', 'PATCH', { name: 'Audit Household' });
      assert.equal((await member('/api/household')).household.name, 'Audit Household');
      await owner('/api/admin/settings', 'GET', undefined, 403);
    });
    await check('Export remains household-scoped', async () => {
      assert.ok((await owner('/api/export')).titles.some(t => t.id === show.id));
      assert.equal((await outsider('/api/export')).titles.length, 0);
    });
    await check('Fixture deletion removes only the requested title', async () => {
      await owner(`/api/titles/${second.id}`, 'DELETE');
      const list = (await member('/api/titles')).titles;
      assert.ok(!list.some(t => t.id === second.id)); assert.ok(list.some(t => t.id === movie.id));
    });
    await check('Verified acceptance changes household while preserving personal layout', async () => {
      await outsider('/api/me/appearance','PATCH',{layout:'spotlight',colorMode:'light'});
      await outsider('/api/invites','POST',{id:'fixture-invite',action:'accept'});
      assert.equal((await outsider('/api/household')).household.id,(await owner('/api/household')).household.id);
      assert.deepEqual((await outsider('/api/me/appearance')).appearance,{layout:'spotlight',colorMode:'light'});
      assert.equal((await owner('/api/me/appearance')).appearance.layout,'shelves');
    });
    await check('Billing disabled state makes no paid subscription claim', async () => {
      const billing = await owner('/api/billing');
      assert.equal(billing.enabled, false); assert.equal(billing.hasSubscription, false);
    });
  } catch (error) { process.exitCode = 1; }
  finally {
    await pool.end();
    console.log(JSON.stringify({ kind: 'integrated application HTTP + dedicated Postgres regression', base,
      database: 'loopback:55439/watch_list_audit', productionAccess: false, externalProviderCalls: false, results }, null, 2));
  }
})();
