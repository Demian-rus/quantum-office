/* Actual demo UI and independent visual gallery. Only disposable file:// profiles. */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const demo=path.resolve(process.argv[2]),gallery=path.resolve(process.argv[3]),out=path.resolve(process.argv[4]);await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 try {
 const ctx=await b.newContext({offline:true,viewport:{width:1440,height:950}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);await p.goto(pathToFileURL(demo).href);
 await p.locator('html[data-qo-demo-ready=true]').waitFor();await p.locator('#qo-demo-open-gallery').click();await p.locator('#qo-demo-gallery[open]').waitFor();assert.equal(await p.locator('#qo-demo-gallery .demo-card').count(),26);assert.equal(await p.locator('#qo-demo-gallery img').count(),23);
 assert.equal(await p.locator('#qo-demo-gallery img').evaluateAll(imgs=>imgs.filter(x=>x.complete&&x.naturalWidth>0).length),23);
 await p.locator('#qo-demo-gallery-filter').selectOption('Планиметрия');assert.equal(await p.locator('#qo-demo-gallery .demo-card').count(),6);
 await p.screenshot({path:path.join(out,'demo-gallery-planimetry.png')});
 await p.locator('#qo-demo-practice').click();await p.locator('[data-bank-ink-mount] iframe').waitFor();
 const ink=p.frameLocator('[data-bank-ink-mount] iframe');await ink.frameLocator('#publication').locator('.ink-layer').first().waitFor();
 const blank=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('sci03-demo-24');return{ink:r.ink,subject:r.task.task.topic};});assert.equal(blank.ink,null);assert.equal(blank.subject,'Геометрия с нуля');
 await p.screenshot({path:path.join(out,'demo-gallery-practice.png')});
 await p.locator('[data-qw-action=bank-edit-back]').click();await p.locator('[data-bank-ink]').first().waitFor();
 await p.evaluate(()=>route('home'));await p.locator('#qo-demo-open-gallery').click();await p.locator('#qo-demo-gallery-filter').selectOption('Стереометрия');await p.locator('[data-demo-task="sci03-demo-20"]').click();await p.locator('[data-bank-ink-mount] iframe').waitFor();
 const layer=ink.frameLocator('#publication').locator('.ink-layer').first();await layer.locator('[data-ink-image]').first().waitFor();assert.equal(await layer.locator('[data-ink-image]').count(),1);
 const ready=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('sci03-demo-20');return {version:r.ink.version,resources:r.resources.map(x=>x.ref.kind)};});assert.deepEqual(ready,{version:3,resources:['vector']});
 await p.screenshot({path:path.join(out,'demo-stereo-solution.png')});
 const g=await ctx.newPage();g.on('pageerror',e=>errors.push(e.message));await g.goto(pathToFileURL(gallery).href);assert.equal(await g.locator('article').count(),26);assert.equal(await g.locator('article img').count(),23);assert.equal(await g.locator('article img').evaluateAll(imgs=>imgs.filter(x=>x.complete&&x.naturalWidth>0).length),23);
 await g.locator('nav button[data-section="Графики"]').click();assert.equal(await g.locator('article:visible').count(),7);await g.locator('article:visible details summary').first().click();assert.equal(await g.locator('article:visible details[open]').count(),1);
 await g.screenshot({path:path.join(out,'standalone-graph-gallery.png'),fullPage:true});
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'gallery-proof.json'),JSON.stringify({ready:23,blank:3,filter:true,practiceOpen:true,vectorOpen:true,standaloneFilter:true,errors},null,2));console.log('PASS actual demo gallery → blank and editable vector; standalone visual filters, 23 previews, zero errors.');
 await ctx.close();
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});