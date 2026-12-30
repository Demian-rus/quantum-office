/* Isolated Chromium profile. Never uses the owner's browser or storage.
   Set QO_PS_APP_HTML to exercise a built ordinary Office via file:// as well. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),{pathToFileURL}=require('node:url');
const out=path.resolve(process.env.QO_EVIDENCE_DIR||path.join(os.tmpdir(),'qo-ps01-model-evidence')),root=path.resolve(__dirname,'..');
fs.mkdirSync(out,{recursive:true});const profile=fs.mkdtempSync(path.join(out,'isolated-profile-'));
const boot=()=>chromium.launchPersistentContext(profile,{headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{}),acceptDownloads:true,viewport:{width:1366,height:768},args:['--disable-dev-shm-usage','--no-default-browser-check','--no-first-run']});
const trace=[],pass=(name,meta={})=>{trace.push({name,pass:true,...meta});console.log('PASS',name,meta);};
(async()=>{let b=await boot();try{
 let p=b.pages()[0],h=path.join(out,'model-store.html');fs.writeFileSync(h,'<!doctype html><meta charset=utf-8><title>Synthetic isolated PS01 draft</title>');
 const script=fs.readFileSync(path.join(root,'src/core/studio-drafts.js'),'utf8').replace('export class PsDraftStore','globalThis.PsDraftStore=class PsDraftStore');
 const inject=async()=>{await p.goto(pathToFileURL(h).href);await p.addScriptTag({content:script});};
 await inject();
 const result=await p.evaluate(async()=>{
  const db=new PsDraftStore({name:'isolated-model'}),d={id:'a',activePageId:'p1',name:'Cинтетика',pages:[{id:'p1',width:4000,height:3000}]},first='Z'.repeat(7*1024*1024);
  await db.save(d,first,1);
  const proto=IDBDatabase.prototype,original=proto.transaction;let rejected=false;
  proto.transaction=function(...args){const tx=original.apply(this,args);if(args[1]==='readwrite')queueMicrotask(()=>tx.abort());return tx;};
  try{await db.save({...d,name:'Wrong'},'corrupt',2);}catch{rejected=true;}finally{proto.transaction=original;}
  const unchanged=(await db.read('a'))===first&&(await db.list())[0]?.name==='Cинтетика'&&(await db.active()).updatedAt===1;
  const staged={...d,id:'another'};await db.save(staged,'stage',3,true);
  const hidden=(await db.list()).length===1&&(await db.active()).id==='a'&&(await db.read('another'))==='stage';
  let duplicateRefused=false;try{await db.save(d,'overwrite',4,true);}catch{duplicateRefused=true;}
  await db.discardStaged('another');await db.discardStaged('a');
  return {bytes:first.length,rejected,unchanged,hidden,duplicateRefused,stageGone:await db.read('another')===null,originalStill:(await db.read('a'))===first};
 });
 assert.ok(Object.entries(result).every(([k,v])=>k==='bytes'||v===true),JSON.stringify(result));pass('atomic commit, rollback of byte payload + metadata, nonoverwriting staging',result);
 await b.close();b=await boot();p=b.pages()[0];await inject();
 assert.deepEqual(await p.evaluate(async()=>{const db=new PsDraftStore({name:'isolated-model'});return [await db.active(),(await db.read('a')).length,await db.read('another')];}),[{id:'a',updatedAt:1},7340032,null]);pass('7 MiB survives full Chromium restart after aborted overwrite');
 if(process.env.QO_PS_APP_HTML){
  const app=path.resolve(process.env.QO_PS_APP_HTML),url=pathToFileURL(app).href;const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url);await p.evaluate(()=>route('photo'));
  const info=await p.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=4000;c.height=3000;const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);let v=1;for(let i=0;i<im.data.length;i+=4){v=(Math.imul(1664525,v)+1013904223)|0;im.data[i]=v>>>24;im.data[i+1]=v>>>16;im.data[i+2]=v>>>8;im.data[i+3]=255;}ctx.putImageData(im,0,0);
   const src=c.toDataURL('image/jpeg',.91);if(src.length<5000000)throw Error('large fixture was not large');
   const pages=Array.from({length:5},(_,i)=>({version:1,id:'p'+i,name:'Страница '+i,width:4000,height:3000,bg:'#ffffff',transparent:false,strokes:[],imageRef:'r1'}));
   const packed={version:2,id:'synthetic-PS01',name:'Только испытание',activePageId:'p0',pages,resources:{r1:src}};
   const file=new File([JSON.stringify(packed)],'fixture.qstudio',{type:'application/json'});await qoPhotoFileLoad(file);await psQueue;
   const active=psCurrentProject(),data=JSON.parse(await psDiskStore().read(active.id)),pointer=JSON.parse(localStorage.getItem(qoPhotoStorageKey));
   return {id:active.id,n:active.pages.length,bytes:file.size,resourceBytes:src.length,resources:Object.keys(data.resources).length,pageSize:[active.pages[0].width,active.pages[0].height],same:active.pages.every(q=>q.imageSrc===src),pointer:pointer.psDraftPointer,saveStatus:psDraftStatusText()};
  });
  assert.equal(info.n,5);assert.equal(info.resources,1);assert.equal(info.same,true);assert.equal(info.id,info.pointer);assert.deepEqual(info.pageSize,[4000,3000]);pass('ordinary Office opens 4000×3000 source, 5 pages, one portable original, committed pointer',info);
  const failed=await p.evaluate(async()=>{const id=psProjectActiveId(),old=await psDiskStore().read(psSessionDoc.id),key=localStorage.getItem(qoPhotoStorageKey);const proto=IDBDatabase.prototype,orig=proto.transaction;
   proto.transaction=function(...args){const tx=orig.apply(this,args);if(args[1]==='readwrite')queueMicrotask(()=>tx.abort());return tx;};
   try{psPageCommand('rename','Этот черновик не записан');await psQueue;}finally{proto.transaction=orig;}
   const status=psDraftStatusText(),preserved=(await psDiskStore().read(psSessionDoc.id))===old&&localStorage.getItem(qoPhotoStorageKey)===key;
   let refused=false;try{await qoPhotoFileLoad(new File(['{"version":2}'],'broken.qstudio'));}catch{refused=true;}
   return {status,preserved,refused,active:psProjectActiveId()===id,name:psLivePage().name};
  });
  assert.match(failed.status,/не записан/);assert.equal(failed.preserved,true);assert.equal(failed.refused,true);assert.equal(failed.active,true);assert.equal(failed.name,'Этот черновик не записан');pass('actual failed save has explicit unsaved status and leaves old payload; bad load preserves current edit',failed);
  await b.close();b=await boot();p=b.pages()[0];await p.goto(url);await p.waitForFunction(()=>typeof psSessionDoc==='object'&&psSessionDoc?.pages.length===5,{},{timeout:30000});
  const cold=await p.evaluate(async()=>({n:psCurrentProject().pages.length,active:psLivePage().name,id:psSessionDoc.id,bytes:psLivePage().imageSrc.length,saved:psDraftStatusText(),recent:(await psRecentProjects()).length}));
  assert.equal(cold.active,'Страница 0');assert.equal(cold.id,info.id);assert.equal(cold.bytes,info.resourceBytes);assert.equal(cold.recent,1);assert.deepEqual(errs,[]);pass('ordinary Office full restart recovers last committed page and 12 MP source, not failed new edit',cold);
  const hist=await p.evaluate(async()=>{
   await route('photo');if(typeof qoPsEnterEditor==='function')qoPsEnterEditor();
   const layer=id=>({id,tool:'rect',color:'#118866',points:[[20,10],[80,40]]});
   const doc=psCreateDocument({version:1,width:400,height:200,strokes:[layer('a'),layer('b'),layer('c')]},'История');
   psSetProject(doc,{record:false});qoPhotoHistory=[];qoPhotoRedo=[];qoPhotoSetSelection(['b','a']);
   qoPhotoSnapshot();qoPhotoStrokes.find(o=>o.id==='a').color='#ee2222';qoPhotoRefresh();
   const traces=[],snap=()=>({page:psProjectActiveId(),ids:[...qoPhotoSelectedIds],primary:qoPhotoSelectedId,color:qoPhotoStrokes.find(o=>o.id==='a').color});
   qoPhotoStep(false);traces.push(snap());qoPhotoStep(true);traces.push(snap());
   // A selected layer added by the edit no longer exists on undo; retained siblings do.
   qoPhotoSnapshot();qoPhotoStrokes.push(layer('new'));qoPhotoSetSelection(['a','new']);qoPhotoRefresh();qoPhotoStep(false);traces.push(snap());
   // Duplicate pages deliberately reuse layer IDs. Never inherit selection across them.
   psPageCommand('duplicate');const duplicate=psProjectActiveId();qoPhotoSetSelection(['a','b']);qoPhotoStep(false);traces.push(snap());
   // No selection crosses the historical boundary from one complete project to another.
   const other=psCreateDocument({version:1,width:400,height:200,strokes:[layer('a'),layer('b')]},'Второй проект');
   other.pages[0].id=doc.activePageId;other.activePageId=doc.activePageId;psSetProject(other);qoPhotoSetSelection(['a']);qoPhotoStep(false);traces.push(snap());
   await psQueue;return {traces,duplicate,first:doc.activePageId};
  });
  assert.deepEqual(hist.traces.map(x=>[x.ids,x.primary]),[[['b','a'],'a'],[['b','a'],'a'],[['a'],'a'],[[],null],[[],null]]);
  assert.equal(hist.traces[0].color,'#118866');assert.equal(hist.traces[1].color,'#ee2222');assert.notEqual(hist.duplicate,hist.first);assert.equal(hist.traces[3].page,hist.first);
  pass('real Office: undo/redo preserves live primary/group within a page; removes missing layers; no propagation across IDs',hist);

  const backup=await p.evaluate(async()=>{
   const before=psCurrentProject(),db=psDiskStore(),keys=[STORE_KEY,PREVIOUS_KEY,qoWriterKey,qoSlidesKey,qoPhotoStorageKey],saved=()=>keys.map(key=>localStorage.getItem(key));
   const records=async()=>{const d=await db.open();return new Promise((ok,no)=>{const tx=d.transaction('documents');const req=tx.objectStore('documents').getAllKeys();tx.oncomplete=()=>ok(req.result);tx.onerror=()=>no(tx.error);});};
   const originalKeys=await records(),prev=saved(),oldText=await db.read(before.id);
   const archive=decodeOfficeBackup(encodeOfficeBackup(workspace,{name:'Writer',html:'<p>Backup</p>'},{name:'Slides',slides:[{id:'one',items:[]}],active:0},before));
   const prototype=Storage.prototype,write=prototype.setItem;let blocked=false,rejected=false;
   prototype.setItem=function(k,v){if(!blocked&&k===qoSlidesKey){blocked=true;throw Error('Synthetic store full');}return write.call(this,k,v);};
   try{await psRestoreOfficeEditors(archive);}catch{rejected=true;}finally{prototype.setItem=write;}
   const preserved=JSON.stringify(prev)===JSON.stringify(saved())&&oldText===await db.read(before.id)&&psCurrentProject().id===before.id,stageGone=JSON.stringify(originalKeys)===JSON.stringify(await records());
   await psRestoreOfficeEditors(archive);await psQueue;const restored=psCurrentProject(),pointer=JSON.parse(localStorage.getItem(qoPhotoStorageKey)),r=psUnpackProject(JSON.parse(await db.read(restored.id))),newIds=await records();
   return {blocked,rejected,preserved,stageGone,fresh:restored.id!==before.id,oldUnchanged:oldText===await db.read(before.id),pointsToNew:pointer.psDraftPointer===restored.id,same:r.activePageId===before.activePageId&&JSON.stringify(r.pages)===JSON.stringify(before.pages),onlyOneNew:newIds.length===originalKeys.length+1,info:(await db.list()).filter(x=>x.id===restored.id).length};
  });
  assert.ok(Object.entries(backup).every(([k,v])=>k==='info'?v===1:v===true),JSON.stringify(backup));
  pass('real Office QBACKUP: cross-editor rollback drops staged record and keeps old draft; success uses independent ID, one persisted copy',backup);
  const bigLegacy=await p.evaluate(async sourceId=>{
   const full=psUnpackProject(JSON.parse(await psDiskStore().read(sourceId))),src=full.pages[0].imageSrc;
   const obj={version:1,width:4000,height:3000,name:'Старый большой',strokes:[],imageSrc:src,bg:'#fafafa',transparent:false};
   const file=new File([JSON.stringify(obj)],'legacy-large.qstudio',{type:'application/json'}),original=file.size;
   await route('photo');await qoPhotoFileLoad(file);await psQueue;const doc=psCurrentProject(),data=JSON.parse(await psDiskStore().read(doc.id)),ptr=JSON.parse(localStorage.getItem(qoPhotoStorageKey));
   return {id:doc.id,fork:doc.id!=='doc-legacy',big:original>2_000_000,version:data.version,one:Object.keys(data.resources).length===1,same:Object.values(data.resources)[0]===src,source:JSON.parse(await file.text()).version,committed:ptr.psDraftPointer===doc.id,status:psDraftStatusText()};
  },info.id);
  assert.ok(bigLegacy.fork&&bigLegacy.big&&bigLegacy.one&&bigLegacy.same&&bigLegacy.committed);assert.equal(bigLegacy.version,2);assert.equal(bigLegacy.source,1);
  await b.close();b=await boot();p=b.pages()[0];await p.goto(url);await p.waitForFunction(id=>typeof psSessionDoc==='object'&&psSessionDoc?.id===id,bigLegacy.id,{timeout:30000});
  const afterLegacy=await p.evaluate(()=>({id:psCurrentProject().id,len:psLivePage().imageSrc.length,name:psCurrentProject().name}));
  assert.equal(afterLegacy.len,info.resourceBytes);assert.equal(afterLegacy.name,'Старый большой');pass('large original QSTUDIO v1 remains byte source v1 while its independent v2 local draft survives full browser restart',{...bigLegacy,afterLegacy,htmlSHA256:require('node:crypto').createHash('sha256').update(fs.readFileSync(app)).digest('hex')});
 }
 }finally{await b.close().catch(()=>{});fs.writeFileSync(path.join(out,process.env.QO_PS_APP_HTML?'built-model-checks.json':'store-checks.json'),JSON.stringify(trace,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
