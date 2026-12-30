import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {bankStableJSON} from '../src/core/bank-backup.js';

function setup(){
 const values=new Map(),jobs=[],storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const durable=new Map(),idb=new Map(),local={get length(){return durable.size},key:i=>[...durable.keys()][i],getItem:k=>durable.get(k)??null,setItem:(k,v)=>durable.set(k,v),removeItem:k=>durable.delete(k)};
 const passive={addEventListener(){},getElementById(){return null;}};
 const box={Date,Promise,structuredClone,clearTimeout,setTimeout,console,window:passive,document:passive,sessionStorage:storage,localStorage:local,materialId:randomUUID,bankStableJSON,
  sha256:s=>createHash('sha256').update(s).digest('hex'),materialEmptyDirectory:()=>({}),materialInkBusy:()=>false,materialMeta:d=>({id:d.id,title:d.title}),
  materialCheckImages:async d=>d,materialValidate:d=>d,materialStore:(op,p)=>new Promise((resolve,reject)=>jobs.push({op,p,resolve,reject}))};
 vm.createContext(box);
 for(const file of ['material-ink','material-studio'])vm.runInContext(readFileSync(new URL('../src/core/'+file+'.js',import.meta.url),'utf8'),box);
 const call=s=>vm.runInContext(s,box),session=call('materialSession');
 box.materialInkRecoveryIDB=async(op,v)=>op==='list'?[...idb.values()]:op==='put'?idb.set(v.id,structuredClone(v)):idb.delete(v);
 const doc=(id)=>({id,type:'handwriting',title:id,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z',tags:[],blocks:[{id:'block-'+id,items:[{id:'item-'+id,model:{version:3,pages:[{id:'page-'+id,grid:false,strokes:[]}]},resources:[]}]}]});
 function stroke(name){const i=session.doc.blocks[0].items[0],p=i.model.pages[0];i.model={...i.model,pages:[{...p,strokes:[...p.strokes,{id:name,points:[[3,5]]}]}]};box.materialChanged(null,true);}
 return {box,session,doc,stroke,jobs,values,storage,durable,local,idb,call,select:(d,rev)=>box.materialSelect(d,rev),tick:()=>new Promise(resolve=>setImmediate(resolve))};
}
test('completion from an older binding cannot acknowledge, repaint, or clear a newer material, even with reused id',async()=>{
 for(const same of [true,false]){
  const h=setup();h.select(h.doc('A'),2);h.stroke('old');await h.tick();const old=h.session.pending;
  h.select(h.doc(same?'A':'B'),11);h.stroke('new');await h.tick();const fresh=h.session.pending;
  h.jobs[1].resolve(12);await fresh;await h.tick();
  h.jobs[0].resolve(3);await old;await h.tick();
  assert.equal(h.session.revision,12);assert.equal(h.session.ackSeq,1);assert.equal(h.session.editSeq,1);assert.equal(h.session.doc.blocks[0].items[0].model.pages[0].strokes[0].id,'new');assert.equal(h.box.materialSaveLabel(),'Сохранено в библиотеке');
 }
});
test('late rejection cannot poison another open material; unacknowledged writes have no success status',async()=>{
 const h=setup();h.select(h.doc('A'),1);h.stroke('old');await h.tick();const old=h.session.pending;
 h.select(h.doc('B'),9);h.stroke('new');await h.tick();const next=h.session.pending;
 h.jobs[0].reject(Error('controlled'));await assert.rejects(old);assert.equal(h.session.error,'');assert.notEqual(h.box.materialSaveLabel(),'Сохранено в библиотеке');assert.equal(h.session.pending,next);
 h.jobs[1].resolve(10);await next;await h.tick();assert.equal(h.box.materialSaveLabel(),'Сохранено в библиотеке');
});
test('a later replaced/undone stroke invalidates previous temporary journal if the latest snapshot exceeds quota',async()=>{
 const h=setup();h.select(h.doc('A'),2);h.stroke('first');await h.tick();assert.equal(h.values.size,1);
 h.storage.setItem=()=>{throw Error('quota');};h.local.setItem=()=>{throw Error('quota');};h.stroke('later');assert.equal(h.values.size,0);assert.match(h.session.journalWarning,/недоступно/);assert.notEqual(h.box.materialSaveLabel(),'Сохранено в библиотеке');
 h.jobs[0].resolve(3);await h.tick();h.jobs[1].resolve(4);await h.tick();assert.equal(h.session.journalWarning,'');
});
test('recovery rejects wrong owner, revision collision, corrupted patch and missing anchors',async()=>{
 const h=setup();const initial=h.doc('A');h.select(initial,1);h.stroke('one');await h.tick();h.stroke('two');
 const key=h.call("materialInkJournalKey('A')"),entry=JSON.parse(h.values.get(key));const variant=entry.variants[1];
 const rival=structuredClone(h.jobs[0].p.doc);rival.title='other author';
 let r=await h.box.materialInkRecover({doc:rival,revision:variant.rev});assert.match(r.note,/другой версии/);assert.equal(r.doc,undefined);
 const root=structuredClone(h.session.inkBase),bad=structuredClone(entry);bad.variants[0].patch.id='B';h.values.set(key,JSON.stringify(bad));r=await h.box.materialInkRecover({doc:root,revision:1});assert.match(r.note,/не прошёл/);
 bad.variants[0].patch.id='A';bad.variants[0].patch.blocks[0].items[0].model.pages=['missing'];h.values.set(key,JSON.stringify(bad));r=await h.box.materialInkRecover({doc:root,revision:1});assert.match(r.note,/не прошёл/);
 h.values.set(key,'{"format":');r=await h.box.materialInkRecover({doc:root,revision:1});assert.match(r.note,/не прошёл/);assert.equal(root.blocks[0].items[0].model.pages[0].strokes.length,0);
});
test('conflicting operation survives library overwrite, new binding and separate ACK; complete document is retained',async()=>{
 const h=setup();h.select(h.doc('A'),2);h.stroke('B-only');await h.tick();const id=h.session.recoveryId,expected=structuredClone(h.session.doc);
 const key=h.call("materialInkJournalKey('A')");const rival=structuredClone(h.session.inkBase);rival.updatedAt=expected.updatedAt;rival.blocks[0].items[0].model.pages[0].strokes=[{id:'A-only',points:[[1,2]]}];
 const r=await h.box.materialInkRecover({doc:rival,revision:3});assert.match(r.note,/другой версии/);assert.equal(h.values.get(key),undefined);
 let versions=await h.box.materialInkRecoveryList('A');assert.equal(versions.length,1);assert.equal(versions[0].id,id);assert.deepEqual(structuredClone(versions[0].doc),expected);
 const pending=h.session.pending;h.jobs[0].reject(Error('Материал изменён в другом окне'));await assert.rejects(pending);await h.tick();h.select(rival,3);h.stroke('new-library');await h.tick();h.jobs[1].resolve(4);await h.tick();
 versions=await h.box.materialInkRecoveryList('A');assert.equal(versions.length,1);assert.equal(versions[0].id,id);assert.deepEqual(structuredClone(versions[0].doc),expected);
 await h.box.materialInkRecoveryRemove(id);assert.equal((await h.box.materialInkRecoveryList('A')).length,0);
});


test('quota fallback is committed before the library CAS, double failure blocks CAS and allows retry',async()=>{
 const h=setup();h.select(h.doc('A'),3);h.local.setItem=()=>{throw Error('quota-local')};h.storage.setItem=()=>{throw Error('quota-session')};
 const native=h.box.materialInkRecoveryIDB;let allow;h.box.materialInkRecoveryIDB=(op,v)=>op==='put'?new Promise(ok=>allow=()=>{native(op,v).then(ok)}):native(op,v);
 h.stroke('fallback');await h.tick();assert.equal(h.jobs.length,0);assert.equal(typeof allow,'function');allow();await h.tick();assert.equal(h.jobs.length,1);assert.equal(h.idb.size,1);
 h.jobs[0].resolve(4);await h.tick();assert.equal(h.idb.size,0);
 h.box.materialInkRecoveryIDB=async(op,v)=>{if(op==='put')throw Error('quota-idb');return native(op,v);};h.stroke('failed');const p=h.session.pending;await assert.rejects(p,/quota-idb/);assert.equal(h.jobs.length,1);assert.equal(h.session.dirty,true);assert.match(h.session.error,/quota-idb/);
 h.box.materialInkRecoveryIDB=native;const retry=h.box.materialFlush();await h.tick();assert.equal(h.jobs.length,2);h.jobs[1].resolve(5);await retry;assert.equal(h.box.materialSaveLabel(),'Сохранено в библиотеке');assert.equal(h.idb.size,0);
});
test('legacy C03 unresolvable journal remains byte-exact and unrelated ACK does not remove it',async()=>{
 const h=setup();h.select(h.doc('A'),1);h.stroke('legacy');await h.tick();const key=h.call("materialInkJournalKey('A')"),legacy=JSON.parse(h.values.get(key));delete legacy.recoveryId;delete legacy.witness;delete legacy.seq;const raw=JSON.stringify(legacy);h.values.set(key,raw);
 const original=h.session.recoveryId;await h.box.materialInkRecoveryRemove(original);const rival=structuredClone(h.session.inkBase);rival.updatedAt=legacy.at;
 const result=await h.box.materialInkRecover({doc:rival,revision:99});assert.equal(result.doc,undefined);assert.match(result.note,/другой версии/);
 const [entry]=await h.box.materialInkRecoveryList('A');assert.equal(entry.raw,raw);assert.match(entry.id,/^legacy-/);assert.equal(h.values.get(key),undefined);
 h.jobs[0].resolve(2);await h.tick();h.select(rival,99);h.stroke('new');await h.tick();h.jobs[1].resolve(100);await h.tick();assert.equal((await h.box.materialInkRecoveryList('A'))[0].raw,raw);
});
test('exact recovery returns the prior edit sequence and an acknowledged fallback cannot reappear after temporary IDB failure',async()=>{
 const h=setup();h.select(h.doc('A'),1);h.stroke('one');await h.tick();h.stroke('two');const id=h.session.recoveryId;
 const got=await h.box.materialInkRecover({doc:structuredClone(h.session.inkBase),revision:1});assert.equal(got.seq,2);assert.notEqual(got.recoveryId,id);assert.deepEqual(structuredClone(got.doc),structuredClone(h.session.doc));
 const native=h.box.materialInkRecoveryIDB,[entry]=await h.box.materialInkRecoveryList('A');await native('put',{...entry,seq:1});h.box.materialInkRecoveryIDB=async(op,v)=>{if(op==='delete')throw Error('unavailable');return native(op,v);};
 await h.box.materialInkRecoveryRemove(entry.id);h.box.materialInkRecoveryIDB=native;assert.equal(h.idb.size,1);assert.equal((await h.box.materialInkRecoveryList('A')).length,0);
 const pending=h.session.pending;h.jobs[0].resolve(2);await h.tick();h.jobs[1].resolve(3);await pending;
});


test('copied stale session journal cannot delete a newer complete recovery snapshot with the same ID',async()=>{
 const h=setup();h.select(h.doc('A'),1);h.stroke('first');await h.tick();const key=h.call("materialInkJournalKey('A')"),firstRaw=h.values.get(key),firstDoc=structuredClone(h.session.doc),id=h.session.recoveryId;
 h.stroke('second');const expected=structuredClone(h.session.doc);h.values.set(key,firstRaw);
 const recovered=await h.box.materialInkRecover({doc:firstDoc,revision:2});assert.equal(recovered,null);assert.equal(h.values.get(key),undefined);
 const [entry]=await h.box.materialInkRecoveryList('A');assert.equal(entry.id,id);assert.equal(entry.seq,2);assert.deepEqual(structuredClone(entry.doc),expected);
 const pending=h.session.pending;h.jobs[0].resolve(2);await h.tick();h.jobs[1].resolve(3);await pending;
});
test('dense 600-stroke snapshot uses asynchronous bounded fallback, not synchronous full serialization',async()=>{
 const h=setup(),d=h.doc('A');d.blocks[0].items[0].model.pages[0].strokes=Array.from({length:600},(_,i)=>({id:'s'+i,points:Array.from({length:30},(_,j)=>[j,i])}));
 h.select(d,1);const t=performance.now();h.stroke('next');const ms=performance.now()-t;
 assert.equal(h.durable.size,0);assert.equal(h.values.size,0);assert.match(h.session.journalWarning,/недоступно/);await h.tick();assert.equal(h.idb.size,1);assert.equal(h.jobs.length,1);
 console.log('SR01.1 dense synthetic 600x30 points, completed-operation synchronous stage ms:',ms.toFixed(3));h.jobs[0].resolve(2);await h.tick();assert.equal(h.idb.size,0);
});
