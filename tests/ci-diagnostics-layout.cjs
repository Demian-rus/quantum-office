// Regress the two current-layout bugs in the actual ordinary HTML.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const {diagnosticSample,fieldsInCard,openBuilderMenu}=require('./diagnostic-workspace-controls.cjs');
(async()=>{
 const html=process.argv[2]||'Quantum-Office.html',out=process.argv[3]||fs.mkdtempSync(path.join(os.tmpdir(),'qo-ci-diagnostics-')),red=process.argv.includes('--expect-red');
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1440,height:950}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());
 await p.goto(pathToFileURL(path.resolve(html)).href);await p.locator('.global-bar [data-target="diagnostics"]').click();await diagnosticSample(p);const before=await p.locator('.qd-workbench-main').boundingBox();
 await p.locator('[data-qd-action="panels"]').click();const after=await p.locator('.qd-workbench-main').boundingBox();
 assert.ok(!await p.locator('.qd-topic-navigator').isVisible()&&!await p.locator('.qd-side-insights').isVisible());
 await p.screenshot({path:path.join(out,'panels-hidden.png')});
 await p.locator('[data-qd-action="panels"]').click();await fieldsInCard(p);await openBuilderMenu(p);await p.locator('[data-qd-action="compact-mode"]').click();await p.setViewportSize({width:390,height:930});
 const card=p.locator('.qd-edit-card.is-compact').first();await card.scrollIntoViewIfNeeded();
 const geometry=await card.evaluate(e=>{const r=e.getBoundingClientRect(),h=e.querySelector('.qd-card-head'),hr=h.getBoundingClientRect(),a=[...h.children].filter(x=>x.checkVisibility()).map(x=>({el:x.className||x.dataset.qdAction||x.tagName,b:x.getBoundingClientRect()}));return {overflow:a.filter(x=>x.b.left<r.left-1||x.b.right>r.right+1||x.b.top<hr.top-1||x.b.bottom>hr.bottom+1).map(x=>x.el),overlap:a.flatMap((x,i)=>a.slice(i+1).filter(y=>Math.min(x.b.right,y.b.right)-Math.max(x.b.left,y.b.left)>1&&Math.min(x.b.bottom,y.b.bottom)-Math.max(x.b.top,y.b.top)>1).map(y=>[x.el,y.el])),screen:document.documentElement.scrollWidth}});
 await card.screenshot({path:path.join(out,'compact-card.png')});
 const result={before:before.width,after:after.width,geometry};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
 if(red){assert.ok(after.width<before.width-200&&geometry.overflow.length&&geometry.overlap.length,'expected old layout defects');console.log('EXPECTED RED',JSON.stringify(result));return;}
 assert.ok(after.width>before.width+100&&after.width>=1400,'workspace expands when hiding sidebars');assert.deepEqual(geometry.overflow,[]);assert.deepEqual(geometry.overlap,[]);assert.ok(geometry.screen<=392);
 await card.locator('.qd-item-tools>summary').click();const duplicate=card.locator('[data-qd-action="duplicate-question"]');assert.ok(await duplicate.isVisible());const count=await p.evaluate(()=>qdQuestionList().length);await duplicate.click();assert.equal(await p.evaluate(()=>qdQuestionList().length),count+1,'mobile menu is actually clickable');assert.deepEqual(errors,[]);
 console.log('PASS diagnostics full-width panel toggle and mobile compact controls',JSON.stringify(result));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
