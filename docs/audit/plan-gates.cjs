const {chromium}=require('playwright'),{Pool}=require('pg'),assert=require('node:assert/strict'),fs=require('node:fs');
const pool=new Pool({connectionString:'postgresql://audit:audit-local-only@127.0.0.1:55439/watch_list_audit?sslmode=disable'}),base='http://127.0.0.1:3202';
(async()=>{let browser;const results=[];try{
 assert.equal((await pool.query('SELECT current_database() AS n')).rows[0].n,'watch_list_audit');
 browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 for(const plan of ['free','plus','premium']){
  await pool.query('UPDATE users SET plan=$1,plan_expires_at=$2 WHERE id=$3',[plan,Date.now()+86400000,'visual-fixture-user']);
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  await context.route('**/*',route=>new URL(route.request().url()).origin===base||new URL(route.request().url()).origin==='http://127.0.0.1:3199'?route.continue():route.abort());
  const health=await(await context.request.get(base+'/api/health')).json();assert.equal(health.billing,true);assert.equal(health.assistant,false);
  const csrf=await(await context.request.get(base+'/api/auth/csrf')).json();
  await context.request.post(base+'/api/auth/callback/credentials',{form:{csrfToken:csrf.csrfToken,email:'visual@example.test',password:'fixture-only-password',callbackUrl:base+'/board'}});
  const page=await context.newPage();await page.goto(base+'/board');
  await page.getByRole('button',{name:/^▦ Layout$/}).click();const dialog=page.getByRole('dialog',{name:'Make yourself at home'});
  await dialog.getByRole('radio',{name:/Shelves/}).check();await dialog.getByRole('button',{name:'Apply',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal((await(await context.request.get(base+'/api/me/appearance')).json()).appearance.layout,'shelves');
  await page.getByRole('button',{name:'Open assistant'}).click();
  assert.equal(await page.getByText('The assistant is a Premium feature',{exact:true}).isVisible(),plan!=='premium');
  if(plan==='premium')assert.equal(await page.getByPlaceholder('Ask about shows, or say “add …”').isVisible(),true);
  results.push({plan,layoutAvailable:true,assistantLocked:plan!=='premium'});await context.close();
 }
 console.log(JSON.stringify({result:'passed',fakeStripeConfiguration:true,externalProviderCalls:false,productionAccess:false,results},null,2));
}finally{await pool.query("UPDATE users SET plan='free',plan_expires_at=NULL WHERE id='visual-fixture-user'");await pool.end();if(browser)await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
