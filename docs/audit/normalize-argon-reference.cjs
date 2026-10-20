/* Fixture-only normalization: Argon's prototype has no provider field. Populate
   that hidden field so it does not create extra missing-metadata rows. */
const {request}=require('@playwright/test');
const {Pool}=require('pg');
const assert=require('node:assert/strict');
(async()=>{
 const base='http://127.0.0.1:3199', household='reference-argon';
 const client=await request.newContext({baseURL:base});
 const db=new Pool({connectionString:'postgresql://audit:audit-local-only@127.0.0.1:55439/watch_list_audit?sslmode=disable'});
 try {
  assert.equal((await db.query('SELECT current_database() AS name')).rows[0].name,'watch_list_audit');
  const health=await(await client.get('/api/health')).json(); assert.equal(health.billing,false);assert.equal(health.imdb,false);assert.equal(health.tmdb,false);
  const csrf=await(await client.get('/api/auth/csrf')).json();
  await client.post('/api/auth/callback/credentials',{form:{csrfToken:csrf.csrfToken,email:'argon-vincent@example.test',password:'fixture-only-password',callbackUrl:base+'/board'}});
  assert.equal((await(await client.get('/api/auth/session')).json()).user.email,'argon-vincent@example.test');
  const {config}=await(await client.get('/api/customization')).json();
  config.cards.showWhereToWatch=false;
  await db.query("UPDATE titles SET watch_providers='Example streaming service' WHERE household_id=$1",[household]);
  await db.query('INSERT INTO customization_versions(id,household_id,version,config,description,created_by,created_at) VALUES($1,$2,1,$3,$4,$5,$6) ON CONFLICT(household_id,version) DO UPDATE SET config=excluded.config',[household+'-visual-config',household,JSON.stringify(config),'Synthetic reference comparison; hide provider field absent from prototype',household+'-vincent',Date.now()]);
  await db.query('UPDATE households SET active_customization_version=1 WHERE id=$1',[household]);
  console.log('Normalized only reference-argon synthetic provider metadata and display preference.');
 }finally {await client.dispose();await db.end();}
})().catch(e=>{console.error(e);process.exitCode=1});
