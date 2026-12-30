const fs=require('node:fs/promises'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), examples=path.join(root,'content','author-kit','examples');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const [file,out,w,h]=process.argv.slice(2),tag='stable-'+w+'x'+h;
assert.ok(file&&out&&w&&h,'Usage: node tests/stable-update-creative-browser.cjs built.html outputFolder width height');const width=+w||1366,height=+h||768, name='Оптический атлас · Два луча';
(async()=>{let b;const m={tag,width,height,errors:[],external:[],checks:[]};
try{ await fs.mkdir(out,{recursive:true});b=await chromium.launch({...(process.env.QO_CHROME_BIN?{executablePath:process.env.QO_CHROME_BIN}:{}),headless:true});
const c=await b.newContext({viewport:{width,height},offline:true,acceptDownloads:true,colorScheme:width<=1100?'dark':'light'});
await c.addInitScript(()=>{Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined})});
const p=await c.newPage(); p.setDefaultTimeout(7500);p.on('request',req=>{if(/^https?:/.test(req.url()))m.external.push(req.url())}); p.on('pageerror',e=>m.errors.push(e.message));p.on('dialog',d=>d.accept());
const go=n=>p.locator('.global-bar [data-target="'+n+'"]').first().click();const shot=n=>p.screenshot({path:path.join(out,tag+'-'+n+'.png')});
const check=(v,n)=>{assert.ok(v,n);m.checks.push(n)};await p.goto(pathToFileURL(file).href);
const lab=await p.locator('html').getAttribute('data-qo-art-direction');check(!lab,'stable build has no art direction');
await go('photo');await p.locator('#qo-photo-file').setInputFiles(path.join(examples,'optics-thin-lens.qstudio'));await p.waitForFunction(()=>qoPhotoFile==='Оптический атлас · Два луча');
const sel=p.locator('.qs-sidebar .qs-layer');if(width<=1100){await p.locator('.qs-rail-btn[data-panel=layers]').click();}else{await p.locator('[data-action=photo-reveal][data-panel=layers]').click();}
await p.locator('#qs-layer-filter').fill('через задний фокус');await sel.first().click();await p.locator('#qs-layer-filter').fill('');
await p.locator('[data-action=photo-show-properties]').click();await p.locator('[data-action=photo-fit]').click();
const png=async()=>{const wait=p.waitForEvent('download');await p.locator('[data-action=photo-export]').first().click();return fs.readFile(await(await wait).path())};
{check(await p.locator('[data-property-set=geometry] #qs-object-x').count()===1,'live geometry section');check(await p.locator('[data-property-set=layer] button').count()>=5,'original layer actions retained');}
{const row=p.locator('.qs-layer[aria-pressed=true]');if(await row.isVisible()){m.labelWidth=await row.locator('.qs-layer-title').evaluate(e=>e.clientWidth);await row.focus();check(await row.evaluate(e=>document.activeElement===e&&!!e.getAttribute('title')),'layer name keyboard focus + label');await p.locator('[data-action=photo-fit]').focus();}}
m.box=await p.locator('.qs-canvas-stage').boundingBox();await shot('01-studio');
const rotation=p.locator('#qs-object-rotation');const state=()=>p.evaluate(()=>qoPhotoState().strokes);const model0=await state();
const visibleId=await p.locator('.qs-layer[aria-pressed=true]').getAttribute('data-id');await rotation.fill('15');await rotation.press('Tab');
const edited=await state();check(edited.find(x=>x.id===visibleId).rotation===15 && JSON.stringify(edited.filter(x=>x.id!==visibleId))===JSON.stringify(model0.filter(x=>x.id!==visibleId)),'property editor changes only selected layer');
await p.locator('[data-action=photo-undo]').first().click();check(JSON.stringify(await state())===JSON.stringify(model0),'Undo restores exact drawing');
await p.locator('[data-action=photo-redo]').first().click();check(JSON.stringify(await state())===JSON.stringify(edited),'Redo restores exact edit');
await p.locator('[data-action=photo-undo]').first().click();
await p.locator('[data-editor=photo][data-tab=file]').click();const pp=await png();
check(pp.readUInt32BE(16)===1200&&pp.readUInt32BE(20)===736,'PNG dimensions');await p.locator('[data-action=photo-rulers]').click();await p.locator('[data-action=photo-screen-grid]').click();const p2=await png();check(pp.equals(p2),'artboard export independent of ruler/grid/theme');
await fs.writeFile(path.join(out,tag+'-lens-export.png'),pp);m.lensPngSha256=require('node:crypto').createHash('sha256').update(pp).digest('hex');
const pre=await p.evaluate(()=>JSON.stringify(qoPhotoState()));let wait=p.waitForEvent('download');await p.locator('[data-action=photo-export-project]').first().click();const saved=await wait, data=JSON.parse(await fs.readFile(await saved.path(),'utf8'));check(data.strokes.length===41,'41 editable layers exported');await p.locator('#qo-photo-file').setInputFiles({name:'Atlas.qstudio',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.waitForFunction(()=>qoPhotoState().strokes.length===41);
check(JSON.stringify(data.strokes)===JSON.stringify(await p.evaluate(()=>qoPhotoState().strokes)),'exact reimport of all geometry/text');
await p.locator('#qo-photo-file').setInputFiles(path.join(examples,'optics-prism.qstudio'));
await p.waitForFunction(()=>qoPhotoFile==='Оптический атлас · Дисперсия');if(await p.locator('[data-action=photo-screen-grid]').getAttribute('aria-pressed')==='true')await p.locator('[data-action=photo-screen-grid]').click();
if(width<=1100){await p.locator('.qs-rail-btn[data-panel=layers]').click();}else{await p.locator('[data-action=photo-reveal][data-panel=layers]').click();}await p.locator('#qs-layer-filter').fill('оптическая пластина');await sel.first().click();await p.locator('#qs-layer-filter').fill('');await p.locator('[data-action=photo-show-properties]').click();await p.locator('[data-action=photo-fit]').click();await p.locator('.qs-photo-properties').waitFor();
check(await p.locator('.qs-canvas-stage').evaluate(e=>getComputedStyle(e).backgroundColor)==='rgb(53, 53, 53)','neutral photo mat');
await p.locator('.qs-photo-properties [data-action=photo-compare]').click();await p.locator('.qs-photo-properties [data-action=photo-compare]').click();{const ctl=p.locator('.qs-photo-properties [data-action=photo-compare]');await ctl.focus();check(await ctl.evaluate(e=>e===document.activeElement&&e.getAttribute('aria-pressed')==='false'),'photo compare keyboard and non-destructive toggle');}
await shot('02-photo');
await go('studio');const ms=k=>p.locator('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill('Оптическая тетрадь · Тонкая линза');await ms('create').click();
const ink=p.frameLocator('.ms-ink-frame'),btn=id=>ink.locator('#'+id),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();await layer.waitFor();const bounds=await layer.boundingBox();
for(const [x1,y1,x2,y2]of[[.12,.25,.78,.25],[.38,.13,.38,.38],[.20,.25,.20,.17],[.20,.17,.38,.17],[.38,.17,.74,.33],[.20,.17,.74,.33]]){await p.mouse.move(bounds.x+bounds.width*x1,bounds.y+bounds.height*y1);await p.mouse.down();await p.mouse.move(bounds.x+bounds.width*x2,bounds.y+bounds.height*y2,{steps:10});await p.mouse.up();}
await btn('add').click();await btn('ink-pages-overview').click();const cards=btn('ink-pages-panel').locator('.ink-page-cards button');check(await cards.count()===2,'two handwritten pages');await shot('03-pages');await cards.first().click();await shot('04-ink');await btn('ink-insert').selectOption('equation');const eq=p.locator('dialog.qw-equation-editor[open]');await eq.waitFor();
await eq.locator('[data-eq-code] summary').click();await eq.locator('[data-eq-code] textarea').fill('\\frac{1}{f}=\\frac{1}{a}+\\frac{1}{b}');await eq.locator('[data-eq-code] summary').click();
await eq.locator('[data-eq-search]').fill('дробь');check(await eq.locator('.eq-shelf [data-eq-item]').count()>0,'search fraction template');await shot('05-formula');await eq.locator('[data-eq-apply]').click();
await btn('back').click();await p.locator('[data-material-id]').filter({hasText:'Оптическая тетрадь · Тонкая линза'}).first().click();await layer.waitFor();await btn('ink-pages-overview').click();
check(await cards.count()===2,'two Ink pages after reopening from library');check(await cards.first().locator('polyline,path:not(.ink-paper *)').count()>0,'saved pen strokes visible in first page thumbnail');check(!m.errors.length,'no page errors');check(!m.external.length,'no external HTTP');
}catch(e){console.error(e);m.failure=String(e);process.exitCode=1}finally{await b?.close();await fs.writeFile(path.join(out,tag+'-checks.json'),JSON.stringify(m,null,2));console.log(JSON.stringify(m))}})();
