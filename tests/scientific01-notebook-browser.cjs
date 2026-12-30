/* node tests/scientific01-notebook-browser.cjs <exact html> <output> [--baseline]
 * Only a brand-new temporary browser context and synthetic data; no native user DB.
 * Written deliverables are the editable document, rendered review samples and metrics. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),fixture=require('./scientific01-handwriting-fixture.cjs');
const [file,out,mode]=process.argv.slice(2), baseline=mode==='--baseline';
assert.ok(file&&out);const base=path.resolve(out),fn=s=>path.join(base,s),key='sci01-sensors-bank';
(async()=>{await fs.mkdir(base,{recursive:true});
 const b=await chromium.launch({...(process.env.QO_CHROME_BIN?{executablePath:process.env.QO_CHROME_BIN}:{}),headless:true});
 const c=await b.newContext({viewport:{width:1366,height:850},deviceScaleFactor:1,offline:true,acceptDownloads:true});const p=await c.newPage(),errors=[];
 p.setDefaultTimeout(10500);p.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.message)});p.on('dialog',d=>d.accept());
 await c.addInitScript(()=>{Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined})});
 const metrics={baseline,conditions:[],errors},stableURL='http://127.0.0.1/qa-notebook.html';let activeHtml=path.resolve(file);await c.route(stableURL,route=>route.fulfill({path:activeHtml,contentType:'text/html; charset=utf-8'}));try{
 await p.goto(stableURL);const f=await p.evaluate(fixture);
 assert.equal(f.doc.blocks[0].items[0].model.pages.length,2);
 for(const i of [1,3,4])assert.ok(Math.abs((f.math[(i+4)%5]+f.math[(i+1)%5])/2-f.math[i])<1e-10);
 assert.ok(Math.abs(f.math[0]-(f.math[4]+f.math[1])/2-5)<1e-10);assert.ok(Math.abs(f.math[2]-(f.math[1]+f.math[3])/2+5)<1e-10);
 metrics.math={difference:f.math[0]-f.math[2],unchangedByCommonShift:(f.math[0]+5)-(f.math[2]+5)===f.math[0]-f.math[2]||Math.abs((f.math[0]+5)-(f.math[2]+5)-12)<1e-10};
 const material='06-Кольцевая-шкала.qmaterial';await fs.writeFile(fn(material),JSON.stringify(f.doc));
 await p.evaluate(()=>route('studio'));await p.locator('#material-file').setInputFiles(fn(material));
 const sf=p.frameLocator('.ms-ink-frame'),ss=sf.frameLocator('#publication');await ss.locator('.ink-layer').first().waitFor();
 async function settle(){await p.waitForFunction(()=>!materialSession.pending&&!materialSession.busy&&!materialSession.dirty&&!materialInkBusy());}
 await settle();await sf.locator('#zoom').selectOption('0.5');
 assert.equal(await ss.locator('.ink-layer').count(),2);
 const qm=await p.evaluate(()=>{const i=materialSession.doc.blocks[0].items[0];return {pages:i.model.pages.map(p=>({ink:p.strokes.filter(x=>x.tool==='pen').length,shapes:p.strokes.filter(x=>x.tool==='shape').length,refs:p.strokes.filter(x=>x.tool==='image').length})),vectors:i.resources.map(e=>JSON.parse(e.data).kind)};});metrics.material=qm;
 assert.ok(qm.pages.every(x=>x.ink>4));assert.ok(qm.vectors.includes('graph')&&qm.vectors.includes('equation'));
 for(let i=0;i<2;i++){await sf.locator('#page').selectOption({value:String(i)});await ss.locator('[data-ink-page="'+i+'"]').screenshot({path:fn('editable-sheet-'+(i+1)+'.png')});}
 const ex=p.waitForEvent('download');await sf.locator('#ink-export').selectOption('file');const dl=await ex,actual=JSON.parse(await fs.readFile(await dl.path(),'utf8'));
 assert.deepEqual(actual.blocks,f.doc.blocks);metrics.materialRoundTrip=true;
 await p.goto(stableURL);await p.evaluate(()=>route('work'));
 const db=await p.evaluate(async ({t,key})=>{await qwBankRepository.open();const count=(await qwBankRepository.getStatistics()).count;if(count)throw Error('Isolation failed');
 // set only a fixture's sequence so the app itself allocates the real four-digit number.
 const tx=qwBankRepository._db().transaction('meta','readwrite');tx.objectStore('meta').put({key:'sequence',value:1497});await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onerror=no;});
 const saved=await qwBankRepository.createTask({id:key,topic:'Только синтетическая проверка',subject:'mathematics',task:t});return {count,number:saved.bankNumber};
 },{t:f.condition,key});assert.equal(db.number,1498);metrics.isolatedInitialCount=db.count;
 async function open(){await p.evaluate(id=>qwOpenInk({id}),key);await p.frameLocator('.qw-ink-dialog iframe').frameLocator('#publication').locator('.ink-layer').first().waitFor();}
 const ink=p.frameLocator('.qw-ink-dialog iframe'),sheet=ink.frameLocator('#publication');await open();
 async function getMetric(){return sheet.locator('.qw-task-number').first().evaluate(n=>{const t=n.closest('article').querySelector('.qw-task-text'),r=n.ownerDocument.createRange();r.selectNodeContents(n);const a=r.getBoundingClientRect();const walker=n.ownerDocument.createTreeWalker(t,NodeFilter.SHOW_TEXT);while(walker.nextNode()){if(!walker.currentNode.textContent.trim())continue;r.selectNodeContents(walker.currentNode);break;}const b=r.getClientRects()[0];return {label:n.textContent,head:t.textContent.slice(0,40),gap:b.left-a.right,ratio:(b.left-a.right)/Math.max(1,a.height),lineHeight:a.height,inlineBefore:b.left,numberEnd:a.right};});}
 for(const z of ['0.5','1','2']){await ink.locator('#zoom').selectOption(z);await p.waitForTimeout(70);metrics.conditions.push({zoom:z,...await getMetric()});}
 const conditionShot=sheet.locator('.qw-standard-task').first();await ink.locator('#zoom').selectOption('1');await conditionShot.screenshot({path:fn('number-1498-condition.png')});
 const initial=await p.evaluate(async()=>await QuantumOfficeInkHost.captureRecovery());assert.ok(initial.record);
 await p.evaluate(async({key,model,resources,init})=>{const row=await qwBankRepository.getTask(key),{bankId,taskId,born,generation}=init.record;
 const r=await InkContract.attachment({bankId,taskId,born,generation},1,init.record.source,init.record.layout,model);
 QuantumOfficeInkHost.close();await qwBankRepository.saveInk(r,row.revision,null,resources);
 },{key,model:f.bankModel,resources:f.bankResources,init:initial});await open();
 const snapshot=()=>p.evaluate(async k=>{const s=await qwBankRepository.readInk(k);return JSON.stringify({source:s.task.task.prompt,ink:s.ink.sha256,ir:s.ink.revision,revision:s.task.revision,resourceCount:s.resources.length,strokes:s.ink.ink.pages.map(p=>p.strokes.length),count:(await qwBankRepository.getStatistics()).count})},key);
 const before=await snapshot();metrics.before=JSON.parse(before);
 assert.equal(await sheet.locator('main>.qw-print-page').count(),2);
 const pages=sheet.locator('main>.qw-print-page');const original=await ink.locator('#zoom').inputValue();
 if(!baseline){await runScience();assert.ok(metrics.conditions.every(m=>m.ratio>=.19),'insufficient gap: '+JSON.stringify(metrics.conditions));
  if(mode!=='--science-only')await runExports();
 }
 assert.equal(await snapshot(),before,'export or view changed bank record');assert.equal(await ink.locator('#zoom').inputValue(),original,'export changed zoom');
 await p.reload();await p.evaluate(()=>route('work'));await open();assert.equal(await snapshot(),before,'cold browser reopen lost ink');metrics.coldReopen=true;metrics.noPersistentMutation=true;
 if(baseline&&process.argv[5]){
   const measure=()=>sheet.locator('main>.qw-print-page').first().evaluate(s=>{const base=s.getBoundingClientRect(),items=[...s.querySelectorAll('.qw-task-text,.qw-task-flow>figure,.ink-strokes>[data-stroke],.ink-strokes>[data-ink-image]')];return {profile:s.dataset.inkSheetProfile,coords:items.map(e=>{const r=e.getBoundingClientRect();return [e.localName,...[r.left-base.left,r.top-base.top,r.width,r.height].map(v=>Math.round(v*100)/100)];})};});
   const oldCoords=await measure();activeHtml=path.resolve(process.argv[5]);await p.reload();await p.evaluate(()=>route('work'));await open();
   const newCoords=await measure(),gap=await getMetric();assert.equal(await snapshot(),before,'migration wrote bank data');
   assert.equal(newCoords.profile,oldCoords.profile);assert.deepEqual(newCoords.coords,oldCoords.coords,'pinned condition/ink moved');
   assert.ok(gap.ratio>.18,'old number not separated');metrics.legacy={unchangedHash:true,unchangedCoordinates:newCoords.coords.length,preservedProfile:oldCoords.profile,gap};await sheet.locator('.qw-standard-task').first().screenshot({path:fn('legacy-1498-after.png')});
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({metrics:metrics.conditions,export:metrics.exports,material:qm.pages,baseline}));
 async function runScience(){
   const graphDialog=p.locator('.qw-visual-dialog'),apply=()=>p.locator('[data-qw-action="visual-apply"]').click();
   await ink.locator('#select').click(); const n=await sheet.locator('[data-ink-page="0"] [data-ink-image]').count();
   await ink.locator('#ink-bank-science').click();await ink.locator('[data-science="diagram"]').click();await graphDialog.waitFor();
   await p.locator('[data-qw-action="visual-cancel"]').click();await graphDialog.waitFor({state:'hidden'});assert.equal(await sheet.locator('[data-ink-page="0"] [data-ink-image]').count(),n);
   await ink.locator('#ink-bank-science').click();await ink.locator('[data-science="graph"]').click();await p.locator('#qw-graph-preset').selectOption('parabola');await apply();
   await graphDialog.waitFor({state:'hidden'});await ink.locator('#ink-bank-edit-science').waitFor();
   const delta=async()=> p.evaluate(async()=>{const r=await QuantumOfficeInkHost.captureRecovery(),item=r.record.ink.pages[0].strokes.at(-1),v=r.resources.find(e=>e.ref.key===item.resource?.key);return [item.id,item.resource?.key,v?JSON.parse(v.data).model:null];});
   const first=await delta();assert.ok(first[2]);assert.equal(await sheet.locator('[data-ink-page="0"] [data-ink-image]').count(),n+1);
   await ink.locator('#ink-bank-edit-science').click(); await p.locator('#qw-graph-preset').selectOption('sin');await apply();await graphDialog.waitFor({state:'hidden'});await ink.locator('#ink-bank-edit-science').waitFor();
   const second=await delta();assert.equal(second[0],first[0]);assert.notEqual(second[1],first[1]);
   await ink.locator('#undo').click();assert.equal((await delta())[1],first[1]);await ink.locator('#undo').click();
   assert.equal(await sheet.locator('[data-ink-page="0"] [data-ink-image]').count(),n);assert.equal(await snapshot(),before);
   metrics.science={cancelUnchanged:true,insertedAndSelected:true,sameObjectIdAfterEdit:true,distinctResourceAfterEdit:true,undoRestored:true,bankStorageUnwritten:true};
 }
 async function runExports(){
  const openButton=ink.locator('#ink-science-export');await openButton.click();await ink.locator('#ise-dialog').waitFor();
  const select=(id,v)=>ink.locator('#ise-'+id).selectOption(v);
  const close=async()=>{if(await ink.locator('#ise-dialog').isVisible()){await p.keyboard.press('Escape');await ink.locator('#ise-dialog').waitFor({state:'hidden',timeout:2000});}};
  const download=async filename=>{const wait=p.waitForEvent('download',{timeout:45000});await ink.locator('#ise-save').click();const d=await wait;await d.saveAs(fn(filename));await close();return fs.readFile(fn(filename));};
  await select('format','png');await select('range','current');await select('layer','full');await ink.locator('#ise-grid').uncheck();
  await ink.locator('#ise-preview').waitFor();let png=await download('sensor-task-page-1.png');assert.equal(png.readUInt32BE(16),2480);assert.equal(png.readUInt32BE(20),3508);
  await openButton.click();await select('format','png');await select('range','all');await select('layer','solution');await ink.locator('#ise-grid').check();
  const zip=await download('sensor-solution-pages.zip');assert.equal(zip.readUInt32LE(0),0x04034b50);
  const zipped=await p.evaluate(async data=>{const z=await JSZip.loadAsync(data,{base64:true});return Promise.all(Object.keys(z.files).map(async name=>({name,data:await z.file(name).async('base64')})))},zip.toString('base64'));
  assert.equal(zipped.length,2);const pngs=zipped.map(z=>Buffer.from(z.data,'base64'));for(const [i,raw] of pngs.entries()){assert.equal(raw.readUInt32BE(16),2480);assert.equal(raw.readUInt32BE(20),3508);await fs.writeFile(fn('solution-grid-page-'+(i+1)+'.png'),raw);}
  async function pixels(raw){return p.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const cn=document.createElement('canvas');cn.width=img.width;cn.height=img.height;const g=cn.getContext('2d');g.drawImage(img,0,0);function sum(y0,y1){let dark=0,grid=0;const a=g.getImageData(80,Math.round(y0/297*img.height),img.width-160,Math.round((y1-y0)/297*img.height)).data;for(let i=0;i<a.length;i+=4){if(a[i]<130&&a[i+1]<130&&a[i+2]<130)dark++;if(a[i+1]-a[i]>2&&a[i+1]>175&&a[i]<250)grid++;}return {dark,grid};}return {top:sum(5,105),bottom:sum(125,282)};},raw.toString('base64'));}
  const images={whole:await pixels(png),first:await pixels(pngs[0]),second:await pixels(pngs[1])};metrics.layerCoverage=images;
  assert.ok(images.whole.top.dark>1500,'full sheet missing condition');assert.ok(images.first.top.dark<images.whole.top.dark*.025,'condition leaked into solution');assert.ok(images.first.bottom.dark>1000&&images.second.top.dark>1000,'missing handwriting on one page');
  await ink.locator('#page').selectOption({value:'1'});assert.equal(await ink.locator('#page').inputValue(),'1');await openButton.click();await select('format','png');await select('range','current');await select('layer','solution');await ink.locator('#ise-grid').check();
  const cur=await download('sensor-current-page-2.png');assert.ok(cur.equals(pngs[1]),'current page must equal ZIP page 2');
  await openButton.click();await select('format','pdf');await select('range','all');await select('layer','full');await ink.locator('#ise-grid').uncheck();
  const pdf=await download('sensor-task-full.pdf');const sizes=await p.evaluate(async txt=>{const d=await PDFLib.PDFDocument.load(Uint8Array.from(atob(txt),ch=>ch.charCodeAt(0)));return d.getPages().map(p=>p.getSize());},pdf.toString('base64'));assert.equal(sizes.length,2);assert.ok(sizes.every(s=>Math.abs(s.width-595.28)<1.5&&Math.abs(s.height-841.89)<1.5));
  metrics.exports={png:[2480,3508],zipBytes:zip.length,pdfPages:sizes,pdfBytes:pdf.length};
 }
 }catch(e){metrics.failure=String(e);console.error(e);try{await p.screenshot({path:fn('failure.png')});console.error(await p.locator('#qw-bank-edit-error').allTextContents())}catch{};process.exitCode=1;}finally{await fs.writeFile(fn('notebook-evidence.json'),JSON.stringify(metrics,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});