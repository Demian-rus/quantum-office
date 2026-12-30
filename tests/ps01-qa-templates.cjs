/* Per-template browser acceptance. Each case opens a stock design, changes an
 * actual text layer via the UI, saves and reloads the file in another profile,
 * exports a PNG, then reopens the original in a third context. No state setters. */
const {fs,path,assert,source,out,hash,launch,fresh,waitPaint,controls,goPhoto}=require('./ps01-qa-harness.cjs');
const all=['calculator','error','kitchen','task12','timer','myth','formula-day','find-error','force','journey','trig','function','practice','memo','poster','certificate','webinar','group','schedule','card','portrait','collage','diptych','object'];
const selected=process.argv.slice(2);const ids=selected.length?selected:all;const dataHash=o=>hash(Buffer.from(JSON.stringify(o)));
async function choose(p,candidates,label){for(const s of candidates){const l=typeof s==='string'?p.locator(s):s;if(await l.count()&&await l.first().isVisible()){await l.first().click();return;}}throw Error('Visible control missing: '+label+'; '+JSON.stringify(await controls(p)).slice(0,3500))}
async function fileAction(p,fn,dest){const dl=p.waitForEvent('download',{timeout:30000});let rejected;dl.catch(e=>rejected=e);await fn();if(rejected)throw rejected;const x=await dl;await x.saveAs(dest);assert.ok(fs.statSync(dest).size>90,'tiny download '+dest);return x.suggestedFilename()}
async function exportUI(p,format,filename,{all=false,flatten=false}={}){
 await choose(p,['[data-ps-act="export"]:visible',p.getByRole('button',{name:'Экспорт',exact:true})],'Экспорт');
 const dlg=p.locator('#ps-export-dialog');await dlg.locator('#ps-export-kind').selectOption(format);
 await dlg.locator('#ps-export-scope').selectOption(all?'all':'current');
 await dlg.locator('#ps-export-flatten').setChecked(flatten);
 await fileAction(p,()=>dlg.locator('[type="submit"]').click(),filename);await dlg.waitFor({state:'detached'});
}
async function qstudio(p,file){
 const first=p.locator('[data-action="photo-export-project"]:visible');const plain=p.getByRole('button',{name:/Сохранить QSTUDIO/i});
 if(!await first.count()&&!await plain.count()){const tab=p.locator('[data-action="workspace-tab"][data-editor="photo"][data-tab="file"]:visible');if(await tab.count())await tab.click()}
 return fileAction(p,()=>choose(p,[first,plain,'[data-ps-act="save"]:visible'],'Сохранить QSTUDIO'),file);
}
async function openStock(p,id){const c=p.locator('[data-ps-template="'+id+'"]:visible');await c.first().click();const copy=p.locator('dialog[open] [value=copy]:visible').first();if(await copy.isVisible())await copy.click();await p.locator('#qo-photo-canvas').waitFor({state:'visible',timeout:8500});await p.evaluate(()=>document.fonts.ready);await waitPaint(p);}
async function visibleModel(p){return p.evaluate(()=>typeof psCurrentPage==='function'?psCurrentPage():qoPhotoState())}
function stablePage(d){const {id,...p}=d;return p;}
async function toggleTitle(p,obj){
 const id=String(obj.id).replace(/["\\]/g,'\\$&');
 let toggle=p.locator('[data-action="photo-layer-visibility"][data-id="'+id+'"]:visible');
 if(!await toggle.count())await choose(p,['[data-ps02-dock="layers"]:visible','[data-action="photo-panel"][data-panel="layers"]:visible','[data-action="photo-reveal"][data-panel="layers"]:visible',p.getByRole('button',{name:'Слои',exact:true})],'Слои');
 await toggle.click();
}
async function verify(){
 fs.mkdirSync(out,{recursive:true});const b=await launch(),results=[];
 try{
 for(const id of ids){const active=[];const item={id,steps:[]};try{
 const freshCtx=async()=>{const r=await fresh(b);r.p.setDefaultTimeout(7500);active.push(r);await goPhoto(r.p);return r.p;};
 const p=await freshCtx();await openStock(p,id);const original=await visibleModel(p);assert.ok(original.strokes.length>2);const obj=original.strokes.find(x=>x.tool==='text'&&!x.hidden&&!x.locked);assert.ok(obj,'no visible editable text');const witness=dataHash(stablePage(original));item.steps.push('template-open');
 const work=path.join(out,id);fs.mkdirSync(work,{recursive:true});
 // Reference art is freshly exported from the application, not an external composite.
 await exportUI(p,'png',path.join(work,'original.png'));item.steps.push('stock-png');await toggleTitle(p,obj);
 const edited=await visibleModel(p);assert.equal(Boolean(edited.strokes.find(x=>x.id===obj.id).hidden),true);assert.notEqual(dataHash(stablePage(edited)),witness);item.steps.push('edit-layer-visibility');
 const q=path.join(work,'edited.qstudio');await qstudio(p,q);item.steps.push('save');
 const cold=await freshCtx();await cold.locator('#qo-photo-file').setInputFiles(q);await cold.waitForFunction(id=>{const s=typeof psCurrentPage==='function'?psCurrentPage():qoPhotoState();return s.strokes?.some(o=>o.id===id&&o.hidden)},obj.id);assert.deepEqual((await visibleModel(cold)).strokes,edited.strokes);item.steps.push('foreign-profile-reopen');
 const png=path.join(work,'edited.png');await exportUI(cold,'png',png);const raw=fs.readFileSync(png);assert.equal(raw.readUInt32BE(0),0x89504e47);const dims=[raw.readUInt32BE(16),raw.readUInt32BE(20)];const ref=fs.readFileSync(path.join(work,'original.png'));assert.notEqual(hash(raw),hash(ref),'hiding title did not change exported pixels');assert.deepEqual(dims,[ref.readUInt32BE(16),ref.readUInt32BE(20)]);if(['practice','memo','poster','certificate'].includes(id))assert.deepEqual(dims,[2480,3508],'A4 is not physical 300 dpi');item.steps.push('cold-export');
 const again=await freshCtx();await openStock(again,id);assert.equal(dataHash(stablePage(await visibleModel(again))),witness,'stock template was mutated');item.steps.push('original-intact');assert.ok(active.every(a=>!a.network.length&&!a.errors.length));
 Object.assign(item,{pass:true,sourceWitness:witness,editedFileSha:hash(raw),originalFileSha:hash(ref),png:dims,objects:original.strokes.length});
 }catch(e){item.pass=false;item.error=e.stack;for(let i=0;i<active.length;i++){try{await active[i].p.screenshot({path:path.join(out,id+'-fail'+i+'.png')});fs.writeFileSync(path.join(out,id+'-fail'+i+'.json'),JSON.stringify(await controls(active[i].p),null,2))}catch{}}}
 finally{for(const r of active)await r.ctx.close();results.push(item);console.log(id,item.pass?'PASS':'FAIL',item.error?.slice(0,700)||'');fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({sha256:hash(fs.readFileSync(source)),browser:b.version(),results},null,2));}
 }
 if(results.some(r=>!r.pass))process.exitCode=1;
 }finally{await b.close()}
}
module.exports={openStock,choose,fileAction,qstudio,exportUI,visibleModel,stablePage};
if(require.main===module)verify().catch(e=>{console.error(e);process.exitCode=1});