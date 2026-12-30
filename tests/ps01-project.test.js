import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {psCreateDocument,psEncodeProject,psPackProject,psUnpackProject,psVerifyPixels,psSnapshotDocument,psCopy,psReadProjectFile,psForkDocument,PS_PROJECT_LIMIT} from '../src/core/studio-project.js';
import {PsDraftStore} from '../src/core/studio-drafts.js';
const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/rZsAAAAASUVORK5CYII=';
const page={version:1,width:100,height:65,bg:'#fafafa',imageSrc:pixel,transparent:true,strokes:[{id:'im',tool:'image',src:pixel,w:55,h:46,points:[[15,8]]},{id:'tex',tool:'text',text:'Ёж, Й, № 12, 45°, −3,5 м/с²',size:22,points:[[0,22]],runs:[{start:0,end:2,bold:true,color:'#123456'}]}]};
function make(){const doc=psCreateDocument(page,'Пример'),p=psCopy(doc.pages[0]);p.id='duplicate';p.name='Ответ';doc.pages.push(p);return doc;}
test('PS01: two pages reference an identical original once; all editable values recover',()=>{
 const d=make(),s=psEncodeProject(d),raw=JSON.parse(s);assert.equal(s.split(pixel).length-1,1);assert.equal(Object.keys(raw.resources).length,1);assert(!('src' in raw.pages[1].strokes[0]));assert.deepEqual(psUnpackProject(raw),d);assert(Object.isFrozen(page)===false);assert.equal(page.strokes[0].src,pixel);
});
test('PS01: v1 documents migrate in memory, without altering original model',()=>{
 for(const fixture of ['task093-legacy','task094-legacy']){const raw=readFileSync(new URL('./fixtures/'+fixture+'.qstudio',import.meta.url),'utf8'),v=JSON.parse(raw),saved=structuredClone(v),doc=psUnpackProject(v);assert.deepEqual(v,saved);assert.equal(doc.pages.length,1);assert.deepEqual(doc.pages[0].strokes,v.strokes);assert.equal(doc.name,v.name);assert.equal(psForkDocument(doc).activePageId,doc.activePageId);assert.notEqual(psForkDocument(doc).id,doc.id);}
});
test('PS01: detached history shares unchanged pages; current edit cannot mutate earlier artifact',()=>{
 const first=make(),snapshot=psSnapshotDocument(first),previous=JSON.stringify(snapshot);first.pages[0].strokes[1].text='Обновлено';const second=psSnapshotDocument(first,snapshot);
 assert.equal(JSON.stringify(snapshot),previous);assert.equal(second.pages[1],snapshot.pages[1]);assert.equal(second.pages[0].strokes[0],snapshot.pages[0].strokes[0]);first.pages[0].strokes[1].text='Ещё раз';assert.equal(second.pages[0].strokes[1].text,'Обновлено');
});
test('PS01: damaged resources, pages and refs reject before commit',()=>{
 for(const change of [x=>delete x.resources.r1,x=>x.pages[1].id=x.pages[0].id,x=>x.pages[0].strokes[0].resourceId='missing',x=>x.pages[0].width=0,x=>x.activePageId='missing',x=>x.resources.orphan=pixel,x=>x.pages[0].strokes[0].src='https://invalid.invalid/no-photo',x=>x.pages[0].strokes[0].w=-3]){const raw=psPackProject(make());change(raw);assert.throws(()=>psUnpackProject(raw));}
});
test('PS01: actual byte cap and unique decoded originals enforce file load preflight',async()=>{
 const raw=psEncodeProject(make()),seen=[];const read=await psReadProjectFile(new Blob([raw]),async src=>seen.push(src));assert.equal(read.pages.length,2);assert.deepEqual(seen,[pixel]);await assert.rejects(psReadProjectFile({size:PS_PROJECT_LIMIT+1,text:async()=>raw}));
 await assert.rejects(psReadProjectFile(new Blob([raw]),async()=>{throw Error('image decode failed');}),/decode failed/);
});
test('PS01: unavailable IndexedDB and oversized drafts report failure',async()=>{
 await assert.rejects(new PsDraftStore({factory:null}).open(),/IndexedDB/);
 await assert.rejects(new PsDraftStore({factory:null,limit:2}).save(make(),'abc'),/64/);
});
test('PS01: media used for a custom page background also shares one resource',async()=>{
 const d=make();d.pages[1].backgroundStyle={kind:'photo',photoSrc:pixel};const raw=psPackProject(d);assert(!('photoSrc' in raw.pages[1].backgroundStyle));assert(Object.keys(raw.resources).length===1);const live=psUnpackProject(raw);assert.deepEqual(live,d);let count=0;await psVerifyPixels(live,()=>++count);assert.equal(count,1);
});

test('PS01: native export resolution survives encoded project, history and office backup; edges are bounded',async()=>{
 const {psExportSize}=await import('../src/core/ps-export.js');
 const {newWorkspace}=await import('../src/core/store.js');
 const {encodeOfficeBackup,decodeOfficeBackup}=await import('../src/core/office-backup.js');
 const d=make(),p=d.pages[0];Object.assign(p,{width:4096,height:2048,exportWidth:8000,exportHeight:4000});
 const past=psSnapshotDocument(d),backup=decodeOfficeBackup(encodeOfficeBackup(newWorkspace(),{name:'Writer',html:'<p>Test</p>'},{name:'Slides',slides:[{id:'one',items:[]}],active:0},d));
 const restored=psUnpackProject(backup.studio);
 assert.deepEqual(restored,d);assert.equal(JSON.stringify(backup.studio).split(pixel).length-1,1);
 for(const q of [past.pages[0],restored.pages[0],psUnpackProject(JSON.parse(psEncodeProject(d))).pages[0]]){
  assert.deepEqual([psExportSize(q).width,psExportSize(q).height],[8000,4000]);
 }
 for(const [w,h] of [[16384,100],[10000,4000],[1,1]]){const r=psPackProject(d);Object.assign(r.pages[0],{exportWidth:w,exportHeight:h});assert.equal(psUnpackProject(r).pages[0].exportWidth,w);}
 for(const [w,h] of [[16385,1],[1,16385],[10000,4001],[100.1,50],[-1,4],[12,undefined],[undefined,12],['8000',4000],[null,100]]){const r=psPackProject(d);Object.assign(r.pages[0],{exportWidth:w,exportHeight:h});assert.throws(()=>psUnpackProject(r),/QSTUDIO/);}
});
test('PS01: malformed custom backgrounds fail before a file can be written or replace current work',async()=>{
 const d=make(),p=d.pages[0];
 for(const invalid of [{kind:'unknown'},{kind:'grid',scale:0},{kind:'grid',opacity:1.2},{kind:'solid',base:'transparent'},{kind:'linear',stops:[{at:.9,color:'#222222'},{at:.1,color:'#cccccc'}]},{kind:'photo',photoSrc:''},{kind:'photo',photoSrc:0},{kind:'photo',photoRef:'orphan'},{kind:'photo',photoSrc:'https://example.invalid/a.png'}]){
  p.backgroundStyle=invalid;assert.throws(()=>psEncodeProject(d),/QSTUDIO/,JSON.stringify(invalid));
 }
 p.backgroundStyle={kind:'photo',photoSrc:pixel};const intact=psEncodeProject(d);
 for(const change of [style=>style.photoRef='missing',style=>style.photoRef=42,style=>style.photoSrc=pixel]){
  const disk=JSON.parse(intact);change(disk.pages[0].backgroundStyle);assert.throws(()=>psUnpackProject(disk),/QSTUDIO/);
 }
 assert.equal(psEncodeProject(d),intact);
 const backdropOnly=psCreateDocument({...page,imageSrc:'',strokes:[]});backdropOnly.pages[0].backgroundStyle={kind:'photo',photoSrc:pixel};
 const seen=[];await assert.rejects(psReadProjectFile(new Blob([psEncodeProject(backdropOnly)]),async src=>{seen.push(src);throw Error('damaged bitmap');}),/damaged bitmap/);assert.deepEqual(seen,[pixel]);
});
test('PS01: editable Office equation metadata survives project save/load and declines malformed data',()=>{
 const d=make(),o=d.pages[0].strokes[0];o.psEquation={version:3,source:'x²+1',color:'#123abc'};
 assert.deepEqual(psUnpackProject(psPackProject(d)),d);
 for(const q of [null,[],{...o.psEquation,version:2},{...o.psEquation,source:'  '},{...o.psEquation,source:'x'.repeat(4097)},{...o.psEquation,color:'red'}]){
  const raw=psPackProject(d);raw.pages[0].strokes[0].psEquation=q;assert.throws(()=>psUnpackProject(raw),/QSTUDIO/);
 }
 d.pages[0].strokes[1].psEquation={...o.psEquation};assert.throws(()=>psPackProject(d),/QSTUDIO/);
});
test('PS01: writer and reader use the same unique resource limit; never create a project that cannot re-open',()=>{
 const d=make(),p=d.pages[0];p.imageSrc='';d.pages.splice(1);const o=p.strokes[0];
 p.strokes=Array.from({length:5000},(_,i)=>({...o,id:'im'+i,src:'data:image/png;base64,'+Buffer.from('fixture-'+i).toString('base64')}));
 const encoded=psPackProject(d);assert.equal(Object.keys(encoded.resources).length,5000);assert.equal(psUnpackProject(encoded).pages[0].strokes.length,5000);
 p.backgroundStyle={kind:'photo',photoSrc:pixel};assert.throws(()=>psEncodeProject(d),/5000/);
});
