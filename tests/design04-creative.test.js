import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),main=src('src/main.js'),ink=src('src/core/ink/creative.js');
const slice=(s,name,until)=>s.slice(s.indexOf('function '+name+'('),s.indexOf(until,s.indexOf('function '+name+'(')+1));
test('Studio ruler ticks scale in source pixels; last edge, major/minor spacing and render budget',()=>{
 const c={};vm.runInNewContext(slice(main,'qoStudioRulerTicks','function qoStudioViewRulers'),c);
 for(const length of [64,650,1100,4096])for(const zoom of [.1,.35,.7,1,1.5,2]){
  const t=c.qoStudioRulerTicks(length,zoom),m=t.filter(x=>x.major);
  assert.equal(t[0].at,0);assert.ok(t.at(-1).at<=length);
  assert.ok(t.length<length*zoom/10+2);
  if(m.length>1){assert.ok(m[1].at*zoom>=55.99);assert.ok(m[1].at*zoom<=140);assert.equal(m[1].at,t[1].at*5);}
 }
 assert.equal(c.qoStudioRulerTicks(200,0).length,0);
});
test('Docked Studio rulers calibrate viewport CSS pixels, refresh scale, reuse marks and do not touch authored content',async()=>{
 const {ps02PaintRulers}=await import('../src/core/ps02-viewport.js');
 const node=()=>({dataset:{},children:[],style:{},classList:{add(x){this.name=x}},append(n){this.children.push(n)},replaceChildren(...a){this.children=a;this.firstElementChild=a[0]},ownerDocument:{createElement:()=>node()}});
 const axis=(width,height)=>Object.assign(node(),{offsetWidth:width,offsetHeight:height,getBoundingClientRect:()=>({left:20,top:20,width,height})});
 const x=axis(350,20),y=axis(20,300),doc={width:400,height:300};let scale=1,origin=24;
 doc.getBoundingClientRect=()=>({left:origin,top:45,width:doc.width*scale,height:doc.height*scale});
 const host={dataset:{rulers:'true'},querySelector:s=>s.includes('x')?x:y},stage={closest:()=>host,querySelector:()=>doc};
 ps02PaintRulers(stage);const track=x.firstElementChild,mark=(t,v)=>t.children.find(n=>n.dataset.value===String(v));
 assert.equal(mark(track,100).style.left,'100px');assert.equal(mark(track,100).children[0].textContent,'100');assert.equal(track.style.transform,'translateX(4px)');
 assert.equal(mark(y.firstElementChild,150).dataset.ref,'middle');assert.equal(mark(y.firstElementChild,300).dataset.ref,'end');
 ps02PaintRulers(stage);assert.equal(x.firstElementChild,track);scale=.5;origin=6;ps02PaintRulers(stage);
 assert.notEqual(x.firstElementChild,track);assert.equal(mark(x.firstElementChild,200).style.left,'100px');assert.equal(x.firstElementChild.style.transform,'translateX(-14px)');
 for(const [f,next] of [['qoPhotoState','function qoPhotoSnapshot'],['qoPhotoPaint','function qoPhotoRender']])assert.doesNotMatch(slice(main,f,next),/Ruler|proof-mat/);
});
test('Saved Studio panels use module-scoped layout preferences; both overlays never open on compact screens',()=>{
 const c={innerWidth:1000,qoLayoutPrefs:{get:(route,key,def)=>{assert.equal(route,'photo');return true;}}};vm.runInNewContext(slice(main,'qoStudioReadLayout',"window.addEventListener('qo-layout-changed'"),c);c.qoStudioReadLayout();assert.equal(c.qoPhotoLeftOpen,false);assert.equal(c.qoPhotoRightOpen,true);c.innerWidth=1366;c.qoStudioReadLayout();assert.equal(c.qoPhotoLeftOpen,true);
});
test('Ink previews cap arbitrary work, retain original first and last objects, and do not mutate history',()=>{
 const c={};vm.runInNewContext(slice(ink,'inkPreviewSample','function inkApplyCreativeChrome'),c);
 for(const limit of [48,64]){const a=Object.freeze(Array.from({length:5000},(_,i)=>Object.freeze([i,i+2])));const v=c.inkPreviewSample(a,limit);assert.equal(v.length,limit);assert.equal(v[0],a[0]);assert.equal(v.at(-1),a.at(-1));assert.ok(v.every((x,i)=>!i||x[0]>v[i-1][0]));}
 assert.match(ink,/ui\.navigate\(Number\(b\.dataset\.index\)\)/);assert.match(ink,/dialog\.onclose=.*replaceChildren/);
});
test('Ink appearance bridge whitelists chrome only and removes stale palette values; original document colors stay independent',()=>{
 const c={CSS:{supports:(_,v)=>v[0]==='#'}};vm.runInNewContext(slice(ink,'inkApplyCreativeChrome','// Studio supplies'),c);
 const el=()=>{const values={};return {values,style:{setProperty:(k,v)=>values[k]=v,removeProperty:k=>delete values[k]}}};
 const a=el(),b=el();c.inkApplyCreativeChrome({'--qo-panel':'#123456','--qo-accent':'#bbbbbb','--paper':'#deadde','--qo-fake':'var(--x)'},a,b);
 for(const n of [a,b])assert.deepEqual(n.values,{'--bar':'#123456','--panel':'#123456','--accent':'#bbbbbb'});
 c.inkApplyCreativeChrome({'--qo-panel':'invalid!'},a,b);assert.deepEqual(a.values,{});assert.deepEqual(b.values,{});
 const host=src('src/core/material-ink.js');assert.match(host,/removeEventListener\('qo-appearance-change',appearance\)/);
});
