/* Test actual demo entry and gallery, not owner browser. */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const demo=path.resolve(process.argv[2]),gallery=path.resolve(process.argv[3]),out=path.resolve(process.argv[4]);await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 try {
 const ctx=await b.newContext({offline:true,viewport:{width:1440,height:950}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);await p.goto(pathToFileURL(demo).href);
 await p.locator('html[data-qo-demo-ready=true]').waitFor();await p.locator('#qo-demo-try[open]').waitFor();assert.equal(await p.locator('#qo-demo-try .demo-try-card').count(),5);
 for(const key of ['geometry','library','physics','stereo','export'])assert.ok(await p.locator('#qo-demo-try-'+key).isEnabled());
 await p.screenshot({path:path.join(out,'00-five-scenarios.png')});await p.locator('#qo-demo-try button').filter({hasText:'Закрыть'}).click();await p.locator('#qo-demo-open-gallery').click();
 assert.equal(await p.locator('#qo-demo-gallery .demo-card').count(),44);assert.equal(await p.locator('#qo-demo-gallery img').count(),40);assert.equal(await p.locator('#qo-demo-gallery img').evaluateAll(imgs=>imgs.filter(x=>x.complete&&x.naturalWidth>0).length),40);
 await p.locator('#qo-demo-gallery-filter').selectOption('Математика');assert.equal(await p.locator('#qo-demo-gallery .demo-card').count(),3);await p.screenshot({path:path.join(out,'01-math-gallery.png')});
 await p.locator('#qo-demo-gallery button').filter({hasText:'Закрыть'}).click();await p.locator('#qo-demo-open-try').click();await p.locator('#qo-demo-try-geometry').click();
 await p.locator('[data-bank-ink-mount] iframe').waitFor();
 const ink=p.frameLocator('[data-bank-ink-mount] iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first();await layer.waitFor({state:'attached'});
 const blank=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('sci04-demo-41');return{ink:r.ink,subject:r.task.task.topic};});assert.equal(blank.ink,null);assert.equal(blank.subject,'Геометрия с нуля');
 // In SW04 this is an intentionally interactive learner; no data is modified by launch.
 if(process.env.QO_REQUIRE_GUIDE==='1'){await ink.locator('#ink-bank-science[data-ready="true"]').waitFor({state:'attached'});await p.locator('dialog.qw-visual-diagram').waitFor();await p.screenshot({path:path.join(out,'02-geometry-guide.png')});}
 else await p.screenshot({path:path.join(out,'02-geometry-blank.png')});
 const g=await ctx.newPage();g.on('pageerror',e=>errors.push(e.message));await g.goto(pathToFileURL(gallery).href);assert.equal(await g.locator('article').count(),44);assert.equal(await g.locator('article img').count(),40);assert.equal(await g.locator('article img').evaluateAll(imgs=>imgs.filter(x=>x.complete&&x.naturalWidth>0).length),40);await g.locator('nav button[data-section="Симуляции"]').click();assert.equal(await g.locator('article:visible').count(),10);await g.screenshot({path:path.join(out,'03-simulation-gallery.png'),fullPage:true});
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'gallery-proof.json'),JSON.stringify({ready:40,blank:4,specificScenarios:5,filter:true,practiceOpen:true,standaloneFilter:true,guide:process.env.QO_REQUIRE_GUIDE==='1',errors},null,2));console.log('PASS actual demo five scenarios → blank; standalone visual filters, 40 previews, zero errors.');
 await ctx.close();
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});