import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {newWorkbook,setTypedCell} from '../src/core/workbook.js';
import {addDataRule} from '../src/core/validation.js';
import * as store from '../src/core/store.js';
import * as direct from '../src/core/direct-file.js';
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const section=(begin,end)=>{const a=source.indexOf(begin),z=source.indexOf(end,a+begin.length);assert.ok(a>=0&&z>a);return source.slice(a,z)};
const fake=values=>({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)});
test('QO-003: a stale loaded model cannot displace another tab from either generation',()=>{
 const values=new Map(),storage=fake(values),w=store.newWorkspace();w.books.push(newWorkbook('Исходная'));store.saveWorkspace(w,storage);
 const a=store.loadWorkspace(storage),b=store.loadWorkspace(storage);a.books[0].name='Из первой';store.saveWorkspace(a,storage);
 const saved=new Map(values);b.books[0].name='Не потерять';assert.throws(()=>store.saveWorkspace(b,storage),/друг|измен/i);assert.deepEqual(values,saved);
 b.books[0].name+='!';assert.throws(()=>store.saveWorkspace(b,storage));assert.deepEqual(values,saved);assert.equal(b.books[0].name,'Не потерять!');
});
test('QO-004: UTF-8 bytes over 15 MB cannot acquire a writer or replace the old QBOOK',async()=>{
 const b=newWorkbook('Урок'),old=store.encodeBook(b);
 for(let i=1;i<=152;i++)b.sheets[0].cells['A'+i]={value:'я'.repeat(50000),style:{}};
 const raw=store.encodeBook(b);assert.ok(raw.length<direct.DIRECT_FILE_LIMIT&&Buffer.byteLength(raw)>direct.DIRECT_FILE_LIMIT);
 let disk=old,acquired=0;const handle={getFile:async()=>new Blob([disk]),createWritable:async()=>{acquired++;return {write:async data=>{disk=data},close:async()=>{}}}};
 await assert.rejects(direct.writeVerifiedQBook(handle,old,raw));assert.equal(acquired,0);assert.equal(disk,old);
});
test('QO-007: restore establishes a new undo/redo epoch only on success',()=>{
 const values=new Map(),storage=fake(values),b=newWorkbook('До'),current={version:3,active:b.id,books:[b]};
 let authorReset=0;const prior=new Map([[b.id,[structuredClone(b)]]]);const c=vm.createContext({...store,qdResetAuthorDesk:()=>authorReset++,workspace:current,localStorage:storage,saveWorkspace:w=>store.saveWorkspace(w,storage),assertWorkspaceWritable:w=>store.assertWorkspaceWritable?.(w,storage),qoWriterKey:'w',qoSlidesKey:'s',qoPhotoStorageKey:'p',qoWriter:{},qoSlides:{},qoPhotoState:()=>({}),qoPhotoApplyState:()=>{},qoSafeRich:x=>x,directFiles:new Map(),dirtyFiles:new Set(),qoNativeDesktop:false,render:()=>{},status:()=>{},structuredClone,undoStacks:new Map(prior),redoStacks:new Map(prior),snap:{workspace:structuredClone(current),writer:{html:'<p>test</p>'},slides:{},studio:{}}});
 const diagnostics=readFileSync(new URL('../src/core/diagnostics.js',import.meta.url),'utf8');const reset=diagnostics.match(/function qdForgetAuthorPosition\(\)\{[^}]*\}/)?.[0];assert.ok(reset);vm.runInContext(reset,c);
 vm.runInContext(section('function qoRestoreOfficeBackup(snapshot)','async function importFile('),c);
 const save=c.saveWorkspace;c.saveWorkspace=()=>{throw Error('quota')};assert.throws(()=>vm.runInContext('qoRestoreOfficeBackup(snap)',c));assert.equal(c.undoStacks.size,1);assert.equal(c.redoStacks.size,1);assert.equal(authorReset,0);
 c.saveWorkspace=save;vm.runInContext('qoRestoreOfficeBackup(snap)',c);assert.equal(c.undoStacks.size,0);assert.equal(c.redoStacks.size,0);assert.equal(authorReset,1);
});
test('QO-011: Ctrl+S commit rejection leaves entry focused and never encodes, picks or downloads the old value',async()=>{
 let focused=0,encoded=0,downloads=0;
 const workbook=newWorkbook('Урок'),sheet=workbook.sheets[0];addDataRule(sheet,'A1','A1','list','saved;allowed');setTypedCell(sheet,'A1','saved');
 const c=vm.createContext({editing:{node:{value:'not accepted',focus(){focused++}},ref:'A1',initial:'saved'},transact:fn=>fn(),sheet:()=>sheet,setTypedCell,book:()=>workbook,encodeBook:()=>{encoded++;return '{}'},safeFile:x=>x,savingBooks:new Set(),directFiles:new Map(),qoNativeDesktop:true,download:async()=>{downloads++},status(){}});
 vm.runInContext(section('function commitEditor(cancel=false)','function editCell(seed=')+section('async function saveBook(asNew=false)','async function openBookFromDisk()'),c);
 await vm.runInContext('saveBook()',c);assert.equal(focused,1);assert.ok(c.editing);assert.equal(encoded,0);assert.equal(downloads,0);assert.equal(sheet.cells.A1.value,'saved');
});
test('QO-003: actual Web Locks elect one writer for the same origin lock; stale bfcache page cannot retake draft', {skip:!globalThis.navigator?.locks},async()=>{
 const values=new Map(),storageA=fake(values),storageB=fake(values);
 const lifeA=new EventTarget(),lifeB=new EventTarget();
 const a=store.loadWorkspace(storageA),b=store.loadWorkspace(storageB);
 const owner=store.beginWorkspaceWriter(storageA,navigator.locks,lifeA);
 const wait=async s=>{for(let i=0;i<200&&s.state==='pending';i++)await new Promise(r=>setTimeout(r,3));};
 const hide=l=>l.dispatchEvent(new Event('pagehide'));
 const show=l=>l.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
 try{
  await wait(owner);assert.equal(owner.state,'owned');
  const competitor=store.beginWorkspaceWriter(storageB,navigator.locks,lifeB);await wait(competitor);assert.equal(competitor.state,'busy');
  b.books.push(newWorkbook('Копия B'));assert.throws(()=>store.saveWorkspace(b,storageB));assert.equal(values.size,0);
  a.books.push(newWorkbook('Копия A'));store.saveWorkspace(a,storageA);
  const bytes=new Map(values);assert.throws(()=>store.saveWorkspace(b,storageB));assert.deepEqual(values,bytes);assert.equal(b.books[0].name,'Копия B');
  hide(lifeA);hide(lifeB);await new Promise(r=>setTimeout(r,5));show(lifeB);await wait(competitor);assert.equal(competitor.state,'owned');
  assert.throws(()=>store.saveWorkspace(b,storageB),/измен/);assert.deepEqual(values,bytes);
 }finally{hide(lifeA);hide(lifeB);}
});
test('QO-003: when no safe browser lock exists, even the first writer leaves storage and its model intact',()=>{
 const values=new Map(),storage=fake(values),s=store.beginWorkspaceWriter(storage,null,new EventTarget()),b=store.loadWorkspace(storage);
 assert.equal(s.state,'unavailable');b.books.push(newWorkbook('Моя копия'));assert.throws(()=>store.saveWorkspace(b,storage),/qbook/);assert.equal(values.size,0);assert.equal(b.books[0].name,'Моя копия');
});
test('QO-004: the preflight permits exactly 15,000,000 UTF-8 bytes but not one byte more',()=>{
 const boundary='я'.repeat(direct.DIRECT_FILE_LIMIT/2);direct.assertQBookByteSize(boundary);assert.throws(()=>direct.assertQBookByteSize(boundary+'a'),/15 МБ/);
});
test('QO-007: legacy import preserves existing histories on cancellation/failure; accepted same-id document cannot resurrect previous data',async()=>{
 const old=store.newWorkspace(),before=newWorkbook('Прежняя книга');old.books.push(before);
 const wanted=structuredClone(old);wanted.books[0].name='Восстановленная';
 const bytes=store.encodeWorkspace(wanted),values=new Map(),storage=fake(values);
 store.saveWorkspace(old,storage);
 const c=vm.createContext({workspace:old,OFFICE_BACKUP_V3:'fixture-v3',decodeOfficeBackup:s=>({legacy:true,workspace:store.decodeWorkspace(s)}),commitEditor:()=>true,confirm:()=>false,assertWorkspaceWritable:w=>store.assertWorkspaceWritable(w,storage),saveWorkspace:w=>store.saveWorkspace(w,storage),directFiles:new Map(),dirtyFiles:new Set(),undoStacks:new Map([[before.id,[before]]]),redoStacks:new Map([[before.id,[before]]]),render(){},status(){},file:{name:'saved.qbackup',size:bytes.length,text:async()=>bytes}});
 vm.runInContext(section('async function importFile(file)','function selectedRects()'),c);
 await vm.runInContext('importFile(file)',c);assert.equal(c.workspace,old);assert.equal(c.undoStacks.size,1);assert.equal(c.redoStacks.size,1);
 c.confirm=()=>true;const save=c.saveWorkspace;c.saveWorkspace=()=>{throw Error('quota')};await vm.runInContext('importFile(file)',c);
 assert.equal(c.workspace,old);assert.equal(c.undoStacks.size,1);assert.equal(c.redoStacks.size,1);assert.equal(store.loadWorkspace(storage).books[0].name,'Прежняя книга');
 c.saveWorkspace=save;await vm.runInContext('importFile(file)',c);
 assert.equal(c.workspace.books[0].id,before.id);assert.equal(store.loadWorkspace(storage).books[0].name,'Восстановленная');assert.equal(c.undoStacks.size,0);assert.equal(c.redoStacks.size,0);
});
test('finite quota restore: exact previous bytes and all other keys',async()=>{
const {encodeOfficeBackup,decodeOfficeBackup}=await import('../src/core/office-backup.js');
const b=newWorkbook('Урок'),w={version:3,active:b.id,books:[b]},oldWriter={name:'Документ',html:'<p>'+'a'.repeat(8000)+'LAST-OLD</p>'},slides={name:'Slides',slides:[{items:[]}],active:0};
const studio={version:1,name:'Photo',width:1280,height:720,bg:'#000000',transparent:false,strokes:[],adjust:{brightness:100,contrast:100,saturation:100},imageSrc:''};
const next=structuredClone(w);next.books[0].sheets[0].cells.A1={value:'x'.repeat(12000),style:{}};
const snap=decodeOfficeBackup(encodeOfficeBackup(next,{name:'New',html:'<p>New text</p>'},{...slides,slides:[{items:[{type:'text',text:'b'.repeat(6500)}]}]},studio));
const size=m=>[...m].reduce((n,[k,v])=>n+k.length+v.length,0);
for(const older of [null,JSON.stringify({...w,active:null})]){
const values=new Map([[store.STORE_KEY,JSON.stringify(w)],['writer',JSON.stringify(oldWriter)],['slides',JSON.stringify(slides)],['studio',JSON.stringify(studio)],['unrelated','untouched']]);if(older)values.set(store.PREVIOUS_KEY,older);
const old=new Map(values),cap=size(values)+220,storage={...fake(values),setItem(k,v){const prospective=new Map(values).set(k,v);if(size(prospective)>cap)throw Error('finite quota');values.set(k,v)}};
const c=vm.createContext({...store,workspace:store.loadWorkspace(storage),localStorage:storage,saveWorkspace:w=>store.saveWorkspace(w,storage),assertWorkspaceWritable:w=>store.assertWorkspaceWritable(w,storage),qoWriterKey:'writer',qoSlidesKey:'slides',qoPhotoStorageKey:'studio',qoWriter:oldWriter,qoSlides:slides,qoPhotoState:()=>studio,qoPhotoApplyState(){},qoSafeRich:x=>x,directFiles:new Map(),dirtyFiles:new Set(),qoNativeDesktop:false,render(){},status(){},structuredClone,undoStacks:new Map(),redoStacks:new Map(),snap});
vm.runInContext(section('function qoRestoreOfficeBackup(snapshot)','async function importFile('),c);
assert.throws(()=>vm.runInContext('qoRestoreOfficeBackup(snap)',c),/finite quota/);assert.deepEqual(values,old);assert.equal(c.qoWriter,oldWriter);assert.equal(store.loadWorkspace(storage).books[0].sheets[0].cells.A1,undefined);
}});
test('QO-030: QTEACHER restore is not a success with session-only results after quota rejection',()=>{
 const b=newWorkbook('Урок'),s=b.sheets[0];setTypedCell(s,'A1','Ученики');const prefix=b.id+'|'+s.id+'|';const packet=JSON.stringify({format:'quantum-office-teacher-project-v1',version:1,book:b,sheetId:s.id,results:Array.from({length:30},(_,i)=>({id:prefix+'r'+i,studentKey:prefix+i,percent:45,topics:[],title:'x'.repeat(100)}))});
 const values=new Map(),storage={...fake(values),setItem(k,v){const m=new Map(values).set(k,v);if([...m.values()].reduce((a,v)=>a+v.length,0)>2200)throw Error('finite quota');values.set(k,v)}};const w=store.loadWorkspace(storage);store.saveWorkspace(w,storage);const old=new Map(values);
 const hub=readFileSync(new URL('../src/core/student-hub.js',import.meta.url),'utf8').split('async function qoHubReadProjectFile(')[0];const c=vm.createContext({...store,newWorkbook,structuredClone,confirm:()=>true,status(){},render(){},workspace:w,localStorage:storage,saveWorkspace:w=>store.saveWorkspace(w,storage),assertWorkspaceWritable:w=>store.assertWorkspaceWritable(w,storage),packet});vm.runInContext(hub,c);assert.throws(()=>vm.runInContext('qoHubRestoreProject(packet)',c),/quota/);assert.deepEqual(values,old);assert.equal(store.loadWorkspace(storage).books.length,0);assert.equal(vm.runInContext('qoHubResults().length',c),0);
});
test('finite quota rollback retries failed writes after other keys shrink under different byte metrics',()=>{
 for(const size of [v=>Buffer.byteLength(v),v=>v.length*(/[^\x00-\xff]/.test(v)?2:1)]){
  const before=new Map([['writer','漢'.repeat(4000)],['slides','s']]);const now=new Map([['writer','x'.repeat(4700)],['slides','b'.repeat(3100)]]);
  const cap=[...before.values()].reduce((a,v)=>a+size(v),220);const storage={getItem:k=>now.get(k)??null,removeItem:k=>now.delete(k),setItem:(k,v)=>{const copy=new Map(now).set(k,v);if([...copy.values()].reduce((a,x)=>a+size(x),0)>cap)throw Error('finite quota');now.set(k,v)}};
  assert.equal(store.restoreStorageSnapshot(storage,before),true);assert.deepEqual(now,before);
 }
});
