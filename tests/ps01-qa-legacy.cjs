/* Ordinary standalone: public file chooser, independent downloaded bytes, fresh contexts.
 * Can be rerun on DI05 or PS01. Does not use demo seeds, state setters, or clipboard. */
const {fs,path,assert,source,out,url,hash,launch,fresh,waitPaint,controls,goPhoto,procMetrics}=require('./ps01-qa-harness.cjs');
const files=path.resolve(process.env.QO_QA_FIXTURES||path.join(path.dirname(out),'fixtures'));
const fixture=read=>path.join(files,read);
async function save(p){
 const action=p.locator('[data-action="photo-export-project"]:visible');
 if(!await action.count()){
   const tab=p.locator('[data-action="workspace-tab"][data-editor="photo"][data-tab="file"]:visible');
   if(await tab.count())await tab.click();
 }
 const btn=await action.count()?action.first():p.getByRole('button',{name:/Сохранить QSTUDIO/i}).first();
 const got=p.waitForEvent('download',{timeout:10000});await btn.click();return await got;
}
function hydratedFirst(q){return (q.pages||[])[0]||q}
async function inspectLoad(p){return p.evaluate(()=>({canvas:document.querySelector('#qo-photo-canvas')?.getBoundingClientRect().toJSON(),state:qoPhotoState(),controls:[...document.querySelectorAll('button')].map(e=>e.getAttribute('aria-label')||e.innerText?.trim()).filter(Boolean).slice(-12)}))}
async function run(){
 fs.mkdirSync(out,{recursive:true});const b=await launch(),steps=[];const inputFile=fixture('legacy-synthetic.qstudio');const original=JSON.parse(fs.readFileSync(inputFile)),sha0=hash(fs.readFileSync(inputFile));try{
 const {ctx,p,errors,network}=await fresh(b);await goPhoto(p);
 // File selection on the editor's public control, not a document-state injection.
 const picker=p.locator('#qo-photo-file');await picker.setInputFiles(inputFile);
 await p.waitForFunction(()=>{const q=qoPhotoState();return (q.pages?.[0]||q).strokes?.some(s=>s.id==='legacy-a')});await waitPaint(p);
 const before=await inspectLoad(p);assert.ok(before.canvas?.width>50&&before.canvas?.height>50);
 const orig=hydratedFirst(before.state);assert.equal(orig.strokes.length,2);assert.equal(orig.transparent,true);assert.equal(orig.strokes[1].text,original.strokes[1].text);
 steps.push('DI05 v1 opens, two IDs/ref geometry retained');
 const alert=[];p.on('dialog',async d=>{alert.push(d.message());await d.accept()});
 await picker.setInputFiles(fixture('bad-json.qstudio'));await p.waitForTimeout(300);const b2=await inspectLoad(p);assert.deepEqual(b2.state,before.state,'bad input changed open document');steps.push('malformed file leaves current project unchanged');
 const dl=await save(p);const saved=path.join(out,'legacy-reopened.qstudio');await dl.saveAs(saved);const written=JSON.parse(fs.readFileSync(saved,'utf8'));const first=hydratedFirst(written);
 assert.equal(first.strokes[1].text,original.strokes[1].text);assert.equal(first.strokes[0].id,'legacy-a');assert.ok(first.transparent);
 assert.equal(sha0,hash(fs.readFileSync(inputFile)));await ctx.close();
 const second=await fresh(b);await goPhoto(second.p);await second.p.locator('#qo-photo-file').setInputFiles(saved);await second.p.waitForFunction(()=>{const q=qoPhotoState();return (q.pages?.[0]||q).strokes?.some(s=>s.id==='legacy-a')});const reopened=hydratedFirst((await inspectLoad(second.p)).state);assert.deepEqual(reopened.strokes,first.strokes);await second.p.screenshot({path:path.join(out,'cold-open.png')});steps.push('actual QSTUDIO downloaded and opened in second clean profile; original file unchanged');
 assert.deepEqual(network,[]);assert.deepEqual(second.network,[]);assert.deepEqual(errors,[]);assert.deepEqual(second.errors,[]);
 const data={sourceSha:hash(fs.readFileSync(source)),browser:b.version(),steps,originalSha:sha0,savedSha:hash(fs.readFileSync(saved)),savedVersion:written.version,errors:[...errors,...second.errors],blockedRequests:[...network,...second.network],alerts:alert};
 fs.writeFileSync(path.join(out,'legacy-evidence.json'),JSON.stringify(data,null,2));console.log(JSON.stringify(data));await second.ctx.close();
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;});