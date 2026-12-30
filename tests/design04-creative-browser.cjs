/* Offline acceptance. No owner profile, no network and no installation. Usage:
 node tests/design04-creative-browser.cjs [output-dir] [built-offline-html]
 Optional: QO_CHROME_BIN=/path/to/chrome, PLAYWRIGHT_MODULE_PATH=/path/to/playwright */
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=process.argv[2]||await fs.mkdtemp(path.join(os.tmpdir(),'qo-creative04-'));
 const html=process.argv[3]||path.join(root,'dist','index.html');await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({headless:true,...(process.env.QO_CHROME_BIN?{executablePath:process.env.QO_CHROME_BIN}:{})});
 const runs=[];try{for(const [width,height] of [[2047,746],[1366,768],[1920,1080]]){
  const c=await b.newContext({viewport:{width,height},offline:true,acceptDownloads:true,colorScheme:width===1366?'dark':'light'});
  try{
   const p=await c.newPage(),errors=[];p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
   const shot=n=>p.screenshot({path:path.join(out,'creative-'+width+'x'+height+'-'+n+'.png')});
   const go=n=>p.locator('.global-bar [data-target="'+n+'"]').first().click();
   await p.goto(pathToFileURL(path.resolve(html)).href);await go('photo');
   await p.locator('#qo-photo-file').setInputFiles(path.join(root,'content/author-kit/examples/vector-projections.qstudio'));
   await p.waitForFunction(()=>qoPhotoFile==='Вектор и две проекции');await p.locator('[data-action=photo-fit]').click();
   const snapshot=()=>p.evaluate(()=>JSON.stringify(qoPhotoState()));
   const before=await snapshot(),ruler=p.locator('[data-action=photo-rulers]');
   const ribbonLayout=()=>p.locator('.qs-office-toolbar .qo-work-panel.active').evaluate(el=>({height:el.closest('.qs-office-toolbar').getBoundingClientRect().height, rows:[...new Set(Array.from(el.querySelectorAll('button'),b=>Math.round(b.getBoundingClientRect().top)))], visible:Array.from(el.querySelectorAll('button>span'),s=>s.getBoundingClientRect().width>0&&!s.hidden),scroll:el.parentNode.scrollWidth-el.parentNode.clientWidth}));
   const homeLayout=await ribbonLayout();assert.ok(homeLayout.visible.length>=10&&homeLayout.visible.every(Boolean));assert.equal(homeLayout.rows.length,1);assert.ok(homeLayout.height<=90&&homeLayout.scroll<=2);
   const zoom=await p.locator('#qs-zoom-label').textContent();assert.equal(await ruler.getAttribute('aria-pressed'),'false');await ruler.click();assert.equal(await ruler.getAttribute('aria-pressed'),'true');
   assert.equal(await snapshot(),before);assert.ok(await p.locator('[data-qs-ruler=x] i.major').count()>1);
   await p.locator('[data-action=photo-reveal][data-panel=layers]').click();
   await p.locator('#qs-layer-filter').fill('вектор направление');await p.locator('.qs-layer').first().click();await shot('studio');
   await p.locator('[data-editor=photo][data-tab=file]').click();
   const fileLayout=await ribbonLayout();assert.ok(fileLayout.visible.length>=4&&fileLayout.visible.every(Boolean));assert.equal(fileLayout.rows.length,1);
   const png=async()=>{const wait=p.waitForEvent('download');await p.locator('[data-action=photo-export]').click();return fs.readFile(await(await wait).path());};
   const v1=await png();await ruler.click();await p.locator('[data-action=photo-screen-grid]').click();const v2=await png();
   assert.ok(v1.equals(v2),'rulers/grid must not change actual PNG bytes');assert.equal(v2.readUInt32BE(16),1000);
   const img=await p.evaluate(()=>{const cn=document.createElement('canvas');cn.width=96;cn.height=64;const g=cn.getContext('2d');g.fillStyle='#fe5e42';g.fillRect(0,0,96,64);g.fillStyle='#278696';g.fillRect(10,12,65,21);return cn.toDataURL('image/png').split(',')[1]});
   await p.locator('#qs-image-file').setInputFiles({name:'Два цветовых поля.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});await p.locator('.qs-photo-properties').waitFor();
   const bg=()=>p.locator('.qs-canvas-stage').evaluate(e=>getComputedStyle(e).backgroundColor);
   const a=await bg();assert.equal(a,'rgb(53, 53, 53)');await p.evaluate(()=>document.documentElement.style.setProperty('--qo-workspace-bg','#da2367'));
   assert.equal(await bg(),a);await shot('photo');
   await go('studio');const ms=k=>p.locator('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('handwriting');
   await ms('new-title').fill('Преломление света · DESIGN 04');await ms('create').click();
   const ink=p.frameLocator('.ms-ink-frame'),btn=id=>ink.locator('#'+id),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();
   await layer.waitFor();const bounds=await layer.boundingBox();await p.mouse.move(bounds.x+bounds.width*.25,bounds.y+bounds.height*.3);await p.mouse.down();
   await p.mouse.move(bounds.x+bounds.width*.55,bounds.y+bounds.height*.45,{steps:10});await p.mouse.up();
   await btn('add').click();await btn('ink-pages-overview').click();const overview=btn('ink-pages-panel'),cards=overview.locator('.ink-page-cards button');
   assert.equal(await cards.count(),2);assert.ok(await cards.first().locator('polyline,path:not(.ink-paper *)').count()>0);await shot('ink-overview');
   await cards.first().click();assert.equal(await btn('page').inputValue(),'0');assert.equal(await overview.isVisible(),false);
   await btn('ink-insert').selectOption('equation');const eq=p.locator('dialog.qw-equation-editor[open]');await eq.waitFor();
   await eq.locator('[data-eq-search]').fill('корень');assert.ok(await eq.locator('.eq-shelf [data-eq-item]').count()>0);
   const l=await eq.locator('.qx-math-library').boundingBox(),w=await eq.locator('.qx-math-work').boundingBox();assert.ok(l.x+l.width<=w.x+1);await shot('formula');await eq.locator('[data-eq-cancel]').click();
   await btn('back').click();await p.locator('[data-material-id]').filter({hasText:'Преломление света · DESIGN 04'}).first().click();await layer.waitFor();
   await btn('ink-pages-overview').click();assert.equal(await cards.count(),2);await p.keyboard.press('Escape');
   assert.deepEqual(errors,[]);runs.push({width,height,zoom,pngBytes:v1.length,pngDimensions:[v1.readUInt32BE(16),v1.readUInt32BE(20)],neutralMat:a,reopenedPages:2,consoleErrors:errors});
  }finally{await c.close();}
 }}finally{await b.close();await fs.writeFile(path.join(out,'creative-results.json'),JSON.stringify(runs,null,2));}console.log('PASS',runs,out);
})().catch(e=>{console.error(e);process.exitCode=1;});
