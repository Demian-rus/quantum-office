import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const {inventory,verifyRulers}=createRequire(import.meta.url)('./design04-validation-browser.cjs');

test('inventory: closed details exclude hidden controls, not the first summary or visible nameless buttons',()=>{
 const box={x:10,y:10,width:18,height:20,left:10,top:10,right:28,bottom:30};
 const details=parent=>({open:false,children:[],parentElement:{closest:()=>parent&&!parent.open?parent:null}});
 const outer=details(null),inner=details(outer);
 function el(id,text,chain,tag='BUTTON'){
  return {id,tagName:tag,dataset:{},innerText:text,className:'',getAttribute:()=>null,
   getBoundingClientRect:()=>box,querySelector:()=>null,closest:q=>q==='[hidden]'?null:chain.find(d=>!d.open)||null};
 }
 const head=el('outer-summary','Раздел',[outer],'SUMMARY'),trigger=el('inside-summary','Справка',[outer]);
 const body=el('collapsed-body','',[outer]),nested=el('nested-summary','',[inner,outer],'SUMMARY'),visible=el('real-unnamed','',[]);
 outer.children=[head,body,inner];inner.children=[nested];head.contains=e=>e===head||e===trigger;nested.contains=e=>e===nested;
 const nodes=[head,trigger,body,nested,visible];
 const scan=()=>vm.runInNewContext('('+inventory.toString()+')()',{
  document:{querySelectorAll:()=>nodes,documentElement:{dataset:{},scrollWidth:800}},
  getComputedStyle:()=>({display:'block',visibility:'visible'}),innerWidth:800,innerHeight:600});
 assert.deepEqual(Array.from(scan().buttons,b=>b.identity),['outer-summary','inside-summary','real-unnamed']);
 assert.deepEqual(Array.from(scan().unnamed,b=>b.identity),['real-unnamed']);
 outer.open=true;body.innerText='Сохранить';nested.innerText='Вложенный раздел';
 assert.deepEqual(Array.from(scan().buttons,b=>b.identity),nodes.map(e=>e.id));
});

test('ruler acceptance verifies both axes and both action states, from either initial state',async()=>{
 function fake(initial,bug){
  let on=initial;const snaps=[];
  const toggle={getAttribute:async()=>String(on),click:async()=>{if(bug!=='stuck')on=!on}};
  const stage={getAttribute:async()=>String(on),locator:selector=>{
   const y=selector.includes('=y');return {count:async()=>1,locator:kind=>({
    count:async()=>on||bug==='leak'?12:0,
    first:()=>({waitFor:async()=>{if(!on||(y&&bug==='no-y'))throw Error('missing major ticks')}}),
    locator:()=>({allTextContents:async()=>bug==='no-scale'?['0']:['0','100','200']})
   })};
  }};
  return {page:{locator:s=>s==='.ps02-viewport'?stage:toggle},snap:async n=>snaps.push(n),snaps,state:()=>on};
 }
 for(const initial of [true,false]){
  const h=fake(initial);
  await verifyRulers(h.page,h.snap);
  assert.deepEqual(h.snaps,initial?['studio-rulers','studio-rulers-off']:['studio-rulers-off','studio-rulers']);
  assert.equal(h.state(),initial);
 }
 for(const defect of ['stuck','leak','no-y','no-scale']){
  const h=fake(true,defect);await assert.rejects(verifyRulers(h.page,h.snap),undefined,defect);
 }
});
