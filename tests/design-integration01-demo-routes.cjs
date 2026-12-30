/* Verify eight real entry points in separate isolated demo profiles. */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const demo=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),checks=[],errors=[];
 try{
 for(const key of ['ink','library','stereo','arrangement','studio','physics','studio-catalog','list']){
  const ctx=await b.newContext({offline:true,viewport:{width:1366,height:768}}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(key+': '+e.message));p.setDefaultTimeout(16000);
  await p.goto(pathToFileURL(demo).href);await p.locator('html[data-qo-demo-ready=true]').waitFor();await p.locator('#qo-demo-try[open]').waitFor();assert.equal(await p.locator('#qo-demo-try .demo-try-card').count(),8);
  if(key==='library'){await p.screenshot({path:path.join(out,'00-acceptance-six.png')});const visible=await p.locator('#qo-demo-try button[data-scenario]').evaluateAll(xs=>xs.map(e=>{const r=e.getBoundingClientRect(),d=e.closest('dialog').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom&&r.bottom<=innerHeight;}));assert.ok(visible.every(Boolean),'All eight starting buttons must be visible');}
  await p.locator('#qo-demo-try-'+key).click();
  try{
   if(key==='ink'){const f=p.frameLocator('[data-bank-ink-mount] iframe');await f.locator('#ink-bank-atlas').waitFor({state:'attached'});assert.equal(await p.locator('[data-qa-search]').count(),0);}
   if(key==='studio-catalog'){await p.waitForFunction(()=>materialSession.ready&&materialSession.screen==='catalog');assert.equal(await p.evaluate(()=>materialSession.screen),'catalog');await p.locator('[data-material-id]').first().waitFor();assert.ok(await p.locator('[data-material-id]').count()>0);}
   if(key==='library'){await p.locator('[data-qa-search]').waitFor();const frame=p.frameLocator('[data-bank-ink-mount] iframe');await frame.locator('#ink-bank-atlas').waitFor({state:'attached'});}
   if(key==='stereo'){await p.locator('dialog.qw-visual-diagram').waitFor();assert.match(await p.locator('dialog.qw-visual-diagram').innerText(),/Куб|Сечение/i);}
   if(key==='arrangement'){await p.locator('[data-ill-editor] [data-ill-field=numbered]').waitFor();await p.locator('[data-ill-editor] [data-ill-field=layout]').waitFor();}
   if(key==='studio'){await p.locator('[data-ms-object="ui01-photo-1"] .ms-object-menu[open]').waitFor();await p.locator('[data-ms-layout-action=mode]').first().waitFor();}
   if(key==='physics'){await p.locator('dialog.qw-visual-diagram').waitFor();await p.locator('[data-time04-action="play"]').waitFor();}
   if(key==='list'){await p.locator('[data-bank-ink]').first().waitFor();assert.equal(await p.evaluate(async()=> (await (await qwBankOpen()).getStatistics()).count),45);}
  }catch(e){await p.screenshot({path:path.join(out,key+'-fail.png')});throw e;}
  await p.screenshot({path:path.join(out,key+'.png')});checks.push(key);await ctx.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'demo-routes.json'),JSON.stringify({checks,errors},null,2));console.log('PASS all eight real demo routes, starter visible, zero page errors.');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
