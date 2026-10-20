/* Final selector screenshots: integrated UI, same nonprivate fixture collection. */
const { chromium }=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),base='http://127.0.0.1:3199';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 try {
  const context=await browser.newContext({viewport:{width:1440,height:1080}});
  await context.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const health=await(await context.request.get(base+'/api/health')).json();assert.equal(health.billing,false);assert.equal(health.assistant,false);
  const csrf=await(await context.request.get(base+'/api/auth/csrf')).json();
  await context.request.post(base+'/api/auth/callback/credentials',{form:{csrfToken:csrf.csrfToken,email:'visual@example.test',password:'fixture-only-password',callbackUrl:base+'/board'}});
  const page=await context.newPage();
  for(const colorMode of ['light','dark'])for(const layout of (process.env.CAPTURE_LAYOUT==='board'?['board']:['classic','spotlight','shelves','board'])){
   const saved=await context.request.patch(base+'/api/me/appearance',{data:{layout,colorMode}});assert.equal(saved.status(),200);
   await page.goto(base+'/board');await page.locator('.title-card,.poster-tile').first().waitFor();
   await page.evaluate(()=>localStorage.removeItem('watchlist:quick-start-hidden'));
   await page.reload();await page.locator('.title-card:visible,.poster-tile:visible').first().waitFor();
   await page.waitForLoadState('networkidle');
   await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.locator('.title-card,.poster-tile').count(),18);
   await page.screenshot({path:path.join(root,'public/layouts',`${layout}-${colorMode}.jpg`),type:'jpeg',quality:82});
   console.log(`${layout}-${colorMode}.jpg`);
  }
 if(process.env.CAPTURE_SELECTOR==='1') {
   await page.setViewportSize({width:1280,height:720});
   await page.getByRole('button',{name:/^▦ Layout$/}).click();
   await page.getByRole('dialog',{name:'Make yourself at home'}).waitFor();
   await page.waitForFunction(() => [...document.querySelectorAll('dialog img')].length===4 && [...document.querySelectorAll('dialog img')].every(img=>img.complete && img.naturalWidth>0));
   await page.locator('dialog img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
   await page.screenshot({path:path.join(root,'docs/audit/screenshots/layout-selector-desktop.png')});
   await page.setViewportSize({width:390,height:844});
   await page.screenshot({path:path.join(root,'docs/audit/screenshots/layout-selector-phone.png')});
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
