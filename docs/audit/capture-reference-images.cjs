/* Reference-image audit: local prototypes and synthetic integrated households only.
 * Requires seeded reference accounts and the local servers documented in prototype-fidelity.md.
 * Set IMAGE_AUDIT_LAYOUT to astra/fable/argon for a focused run; IMAGE_AUDIT_RESUME=1
 * skips pairs already captured in IMAGE_AUDIT_DIR (use only for the same build).
 * Saves personal fixture appearance; never touches production or household titles.
 */
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const base='http://127.0.0.1:3199', out=process.env.IMAGE_AUDIT_DIR||path.join(__dirname,'viewport-comparison');
fs.mkdirSync(out,{recursive:true});
const refs={
 astra:{url:'http://127.0.0.1:3201',layout:'spotlight',tones:['light'],selector:'article.title-card'},
 fable:{url:'http://127.0.0.1:3204',layout:'shelves',tones:['dark','light'],selector:'article.card'},
 argon:{url:'http://127.0.0.1:3202/board',layout:'board',tones:['dark','light'],selector:'article'},
};
(async()=>{
 const browser=await chromium.launch({headless:true,ignoreDefaultArgs:['--hide-scrollbars'],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
 const manifest=process.env.IMAGE_AUDIT_RESUME&&fs.existsSync(path.join(out,'manifest.json'))?JSON.parse(fs.readFileSync(path.join(out,'manifest.json'),'utf8')):[];
 try {
 for(const [name,ref] of Object.entries(refs).filter(([name])=>!process.env.IMAGE_AUDIT_LAYOUT||name===process.env.IMAGE_AUDIT_LAYOUT)) for(const tone of ref.tones) for(const width of [1600,900,390]) {
  if(manifest.some(e=>e.name===name&&e.tone===tone&&e.viewport.width===width))continue;
  const height=width===390?844:1000, entry={name,tone,viewport:{width,height}};
  for(const original of [true,false]) {
   const context=await browser.newContext({viewport:{width,height},colorScheme:name==='astra'?'light':tone});
   if(!original) {
    const health=await(await context.request.get(base+'/api/health')).json();assert.equal(health.billing,false);assert.equal(health.assistant,false);
    const csrf=await(await context.request.get(base+'/api/auth/csrf')).json();
    await context.request.post(base+'/api/auth/callback/credentials',{form:{csrfToken:csrf.csrfToken,email:`${name}-vincent@example.test`,password:'fixture-only-password',callbackUrl:base+'/board'}});
    assert.equal((await(await context.request.get(base+'/api/auth/session')).json()).user.email,`${name}-vincent@example.test`);
    assert.equal((await context.request.patch(base+'/api/me/appearance',{data:{layout:ref.layout,colorMode:tone}})).status(),200);
   }
   const page=await context.newPage();page.setDefaultTimeout(15000);console.log('capture',name,tone,width,original?'reference':'integrated');
   await page.goto(original?(name==='fable'&&tone==='light'?'http://127.0.0.1:3205':ref.url):base+'/board');
   await page.waitForLoadState('networkidle');await page.evaluate(()=>document.fonts.ready);
   if(original&&name!=='astra') {
    const decline=page.getByRole('button',{name:'Decline',exact:true});if(await decline.isVisible()){await decline.click();await page.getByText(name==='fable'?'Invite declined':'Declined invite to \"The Rivera Family Screening Room\"',{exact:true}).waitFor({state:'hidden',timeout:15000});}
   }
   if(original&&name==='fable') {
    const billing=page.getByRole('button',{name:'Billing',exact:true});if(await billing.getAttribute('aria-pressed')==='true')await billing.click();
    await page.getByRole('button',{name:'Hide prototype controls',exact:true}).click();
   }
   if(original&&name==='argon'&&tone==='light') await page.getByRole('button',{name:'Toggle color theme',exact:true}).click();
   // Capture the initial viewport without keyboard smooth scrolling.
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForTimeout(300);
   await page.waitForFunction(()=>scrollY===0,{},{timeout:5000});
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.race([Promise.all([...document.images].filter(i=>i.complete).map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,3000))])});
   await page.mouse.move(width-2,2); // Keep hover styling out of the baseline.
   const label=original?'reference':'integrated',stem=`${name}-${tone}-${width}-${label}`;
   await page.screenshot({path:path.join(out,stem+'.png'),animations:'disabled'});

   entry[label]=await page.evaluate(selector=>({documentWidth:document.documentElement.clientWidth,scrollHeight:document.documentElement.scrollHeight,scrollY,colors:{body:getComputedStyle(document.body).backgroundColor},cards:[...document.querySelectorAll(selector)].filter(e=>e.getBoundingClientRect().width).map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height}})}),original?(name==='fable'&&width<=760?'article.lrow':ref.selector):'.ref-poster-tile,.argon-card');
   await context.close();
  }
  manifest.push(entry);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));console.log(name,tone,width);
 }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
