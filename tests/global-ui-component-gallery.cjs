const qaField=require('./di05-appearance-field.cjs');
/* Runs the official offline gallery in a disposable Edge/Chromium profile. Pass its
   built HTML and an optional directory for evidence; never touches Office storage. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const root=path.resolve(__dirname,'..'),file=path.resolve(process.argv[2]||path.join(root,'dist/components.html')),out=process.argv[3]&&path.resolve(process.argv[3]);
async function run(){
 if(out)fs.mkdirSync(out,{recursive:true});
 const edge=process.env.EDGE_PATH||[process.env['ProgramFiles(x86)'],process.env.ProgramFiles].filter(Boolean).map(p=>path.join(p,'Microsoft/Edge/Application/msedge.exe')).find(fs.existsSync);
 const browser=await chromium.launch({...edge&&{executablePath:edge},headless:true}),checks=[],errors=[];
 try {
 const context=await browser.newContext({viewport:{width:1366,height:768},acceptDownloads:true});
 const p=await context.newPage();p.on('pageerror',err=>errors.push(err.message));const remote=[];await p.route(/^https?:/,r=>{remote.push(r.request().url());return r.abort();});
 await p.goto(pathToFileURL(file).href);
 await p.locator('#catalog-wrap-check').waitFor();
 await p.waitForFunction(()=>document.querySelector('#tokens')?.children.length===16,{},{timeout:4000});
 for(const theme of ['light','dark','custom'])for(const [density,scale] of [['compact','85'],['standard','100'],['comfortable','130']]){
   await p.selectOption('#catalog-theme',theme);await p.selectOption('#catalog-density',density);await p.selectOption('#catalog-scale',scale);
   const v=await p.evaluate(()=>{
     const root=document.documentElement,i=document.querySelector('#catalog-wrap-check'),row=i.parentElement,s=row.querySelector('span'),box=e=>e.getBoundingClientRect(),a=box(i),b=box(s),c=box(row),st=getComputedStyle(root);
     return {density:root.dataset.qoDensity,scale:root.dataset.qoUiScale,heading:root.dataset.qoAppearance,gap:b.x-a.right,top:b.y-a.y,width:a.width,height:a.height,target:c.height,labelLines:b.height/parseFloat(getComputedStyle(s).lineHeight),tokenIcon:parseFloat(st.getPropertyValue('--qo-icon-sm')),tokenTarget:parseFloat(st.getPropertyValue('--qo-target-min')),overflow:root.scrollWidth-root.clientWidth,icon:document.querySelector('#icon-only svg')?.dataset.qoIcon};});
   assert.equal(v.width,v.tokenIcon);assert.equal(v.height,v.tokenIcon);assert.equal(v.icon,'settings');assert.ok(v.gap>=4&&v.gap<=10,JSON.stringify(v));assert.ok(Math.abs(v.top)<2&&v.labelLines>=1.8&&v.target>=v.tokenTarget,JSON.stringify(v));assert.equal(v.density,density);assert.equal(v.scale,scale);assert.equal(v.overflow,0);checks.push({theme,density,scale,...v});
   if(out&&density==='standard')await p.screenshot({path:path.join(out,'gallery-'+theme+'.png')});
 }
 const wrap=p.locator('#catalog-wrap-check');
 const hidden=await wrap.evaluate(i=>{const l=i.parentElement;l.hidden=true;const invisible=l.getClientRects().length===0;l.hidden=false;return invisible;});assert.ok(hidden,'hidden choice must not become visible because of its layout class');await p.locator('label.qo-choice').filter({has:wrap}).locator('span').click();assert.equal(await wrap.isChecked(),false);
 await wrap.focus();await p.keyboard.press('Space');assert.ok(await wrap.isChecked());assert.equal(await wrap.evaluate(i=>getComputedStyle(i.parentElement).outlineStyle),'solid');
 await p.locator('label.qo-choice').filter({hasText:'В карусели'}).click();assert.equal(await p.locator('input[value=carousel]').isChecked(),true);assert.equal(await p.locator('input[value=row]').isChecked(),false);
 await p.click('#menu-trigger');assert.ok(await p.isVisible('#catalog-menu'));await p.keyboard.press('ArrowDown');assert.match(await p.locator(':focus').innerText(),/уведомление/i);await p.keyboard.press('Escape');assert.ok(!await p.isVisible('#catalog-menu'));
 await p.click('#dialog-trigger');assert.ok(await p.isVisible('#catalog-dialog'));await p.keyboard.press('Escape');assert.ok(!await p.isVisible('#catalog-dialog'));
 await p.click('#appearance-trigger');assert.ok(await p.isVisible('dialog.qa-settings'));await (await qaField(p.locator('#qa-density'))).selectOption('compact');await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('.qa-settings'));assert.equal(await p.locator('#catalog-density').inputValue(),'compact');
 await p.setViewportSize({width:540,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0);
 await p.emulateMedia({forcedColors:'active'});await wrap.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.ok(await wrap.evaluate(i=>getComputedStyle(i.parentElement).outlineStyle==='solid'));
 const noUserStorage=await p.evaluate(()=>localStorage.length);assert.equal(noUserStorage,0);assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 const result={browser:await browser.version(),purpose:'isolated real gallery; not installed Office or hardware Windows scaling',file,checks,interactions:['click wrapped label','Space toggles checkbox','visible focus incl forced-colors','native radio exclusion','menu arrows + Escape','dialog Escape','real QA settings changes density','540px reflow','no network or localStorage writes'],errors,remote};
 if(out)fs.writeFileSync(path.join(out,'component-gallery.json'),JSON.stringify(result,null,2));console.log('PASS',checks.length,'gallery combinations and',result.interactions.length,'interactions');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
