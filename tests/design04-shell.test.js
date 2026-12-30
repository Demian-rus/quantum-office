import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {qoCreateLayoutPrefs,qoApplyShellLayout,qoFilterHomeBooks,qoShowLayoutSettings,QO_LAYOUT_KEY} from '../src/core/workspace-layout.js';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),map:m};};
test('layout persists real navigation, editor widths and hidden panels independently of documents',()=>{
 const s=memory(),events=[],p=qoCreateLayoutPrefs({storage:()=>s,onChange:e=>events.push(e)});s.setItem('quantum-office-writer-v1','document canary');
 assert.equal(p.get('global','navigation'),'horizontal');p.set('global','navigation','vertical');p.set('writer','leftWidth',291);p.set('slides','rightOpen',false);p.set('slides','leftWidth',178);
 assert.equal(p.get('writer','rightOpen',true),true);assert.equal(p.get('slides','rightOpen',true),false);
 const restored=qoCreateLayoutPrefs({storage:()=>s});assert.equal(restored.get('global','navigation'),'vertical');assert.equal(restored.get('writer','leftWidth'),291);
 p.reset('writer');assert.equal(p.get('writer','leftWidth','auto'),'auto');assert.equal(p.get('slides','leftWidth'),178);assert.equal(p.get('global','navigation'),'vertical');p.reset('global');assert.equal(p.get('global','navigation'),'horizontal');
 assert.equal(s.getItem('quantum-office-writer-v1'),'document canary');assert.deepEqual([...s.map.keys()].sort(),[QO_LAYOUT_KEY,'quantum-office-writer-v1'].sort());assert.equal(events.at(-1).key,null);
});
test('unknown keys, corrupt or future state cannot affect CSS; storage failure stays session-only',()=>{
 for(const bad of ['{','{"v":99,"nav":"vertical"}','{"v":1,"nav":"other","work":{"writer":{"leftWidth":"url(x)","rightOpen":"true"}}}']){
  const s=memory();s.setItem(QO_LAYOUT_KEY,bad);const p=qoCreateLayoutPrefs({storage:()=>s});assert.equal(p.get('global','navigation'),'horizontal');assert.equal(p.get('writer','leftWidth',null),null);
 }
 const p=qoCreateLayoutPrefs({storage:()=>({getItem(){throw Error()},setItem(){throw Error()}})});
 assert.equal(p.set('__proto__','leftWidth',12),false);assert.equal(p.set('writer','constructor',{}),false);assert.equal(p.set('writer','leftWidth',Infinity),false);p.set('writer','leftWidth',999);assert.equal(p.durable,false);assert.equal(p.get('writer','leftWidth'),420);assert.equal(p.get('studio','leftWidth',null),null);
 const css=new Map(),app={dataset:{},style:{setProperty:(k,v)=>css.set(k,v),removeProperty:k=>css.delete(k)}};
 qoApplyShellLayout(app,p,'writer');assert.equal(css.get('--qo-layout-left'),'420px');qoApplyShellLayout(app,p,'studio');assert.equal(css.has('--qo-layout-left'),false);assert.deepEqual([...css.keys()],[]);assert.equal(app.dataset.qoLayoutRoute,'studio');
});
test('Home sorts a copy, keeps exact workbook IDs and validated project picker, and filters without rerender',()=>{
 const src=source('src/main.js'),a=src.indexOf('function homepage(){'),b=src.indexOf('// TASK089:',a),books=[{id:'one',name:'Альфа',sheets:[1],updated:'2023-01-03'},{id:'two',name:'Бета',sheets:[1,2],updated:'2024-01-02'}],ctx={book:()=>null,workspace:{books},qoWriter:{name:'W'},qoSlides:{name:'S'},qoPhotoFile:'P',qoEducationView:{},officeBackupScope:'scope',niceDate:()=>'',esc:s=>s,launcherIcon:()=>'',qoHeaderIcon:()=>''};
 vm.runInNewContext(src.slice(a,b),ctx);const html=ctx.homepage();assert.ok(html.indexOf('data-id="two"')<html.indexOf('data-id="one"'));assert.equal(books[0].id,'one');
 for(const op of ['rename-book','clone','delete','launcher-photo-layer','launcher-writer-open','templates','launcher-work','launcher-bank'])assert.ok(html.includes('data-action="'+op+'"'),op);
 assert.match(html,/data-hub-action="project-import"/);assert.match(html,/id="qo-hub-project-file"/);assert.ok(source('src/core/student-hub.js').includes("type==='project-import'"));
 const cards=books.map(x=>({querySelector:()=>({textContent:x.name}),hidden:false})),empty={},count={},section={querySelectorAll:()=>cards,querySelector:k=>k.includes('empty')?empty:count};qoFilterHomeBooks(section,'  бЕТ ');assert.deepEqual(cards.map(c=>c.hidden),[true,false]);qoFilterHomeBooks(section,'нет');assert.equal(empty.hidden,false);assert.equal(count.textContent,'Найдено: 0');qoFilterHomeBooks(section,'');assert.deepEqual(cards.map(c=>c.hidden),[false,false]);assert.equal(empty.hidden,true);
});
test('vertical arrows move focus inside the same real module list without routing or stealing editor arrows',()=>{
 const src=source('src/main.js'),a=src.indexOf('function qoShellNavKey('),b=src.indexOf('function qoFocusWorkspace',a);let selected=-1,nav={querySelectorAll:()=>buttons};const buttons=[0,1,2].map(n=>({closest:()=>nav,hasAttribute:()=>false,focus:()=>{selected=n;}}));
 const ctx={document:{getElementById:()=>({dataset:{qoNavigation:'vertical'}})},matchMedia:()=>({matches:true})};vm.runInNewContext(src.slice(a,b),ctx);
 const press=(target,key)=>{let blocked=false;ctx.qoShellNavKey({target:{closest:()=>target},key,preventDefault(){blocked=true},stopPropagation(){}});return blocked;};
 assert.equal(press(buttons[0],'ArrowDown'),true);assert.equal(selected,1);assert.equal(press(buttons[2],'ArrowUp'),true);assert.equal(selected,1);assert.equal(press(null,'ArrowDown'),false);ctx.matchMedia=()=>({matches:false});assert.equal(press(buttons[1],'ArrowDown'),false);
});

test('bank layout uses the real task list name, previews width live, and persists only committed changes',()=>{
 class El {constructor(){this.handlers={};this.dataset={};this.isConnected=true;} addEventListener(k,f){(this.handlers[k]??=[]).push(f);} fire(k){(this.handlers[k]||[]).forEach(f=>f());} focus(){this.focused=true;}remove(){this.isConnected=false;}showModal(){this.open=true;}close(){this.open=false;this.fire('close');}setAttribute(){} }
 const nav=new El(),note=new El(),reset=new El(),ok=new El(),left=new El(),right=new El(),dlg=new El(),initiator=new El(),vars=new Map();left.dataset.layoutWidth='leftWidth';right.dataset.layoutWidth='rightWidth';left.nextElementSibling={};right.nextElementSibling={};
 dlg.querySelector=k=>k==='[data-layout-nav]'?nav:k==='.qo-layout-feedback'?note:reset;dlg.querySelectorAll=k=>k==='[data-layout-width]'?[left,right]:[ok];
 const app={dataset:{qoLayoutRoute:'bank'},style:{setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)}},doc={activeElement:initiator,body:{append(){}},getElementById:k=>k==='app'?app:null,createElement:()=>dlg};const s=memory(),p=qoCreateLayoutPrefs({storage:()=>s,onChange:()=>qoApplyShellLayout(app,p,'bank')});
 qoShowLayoutSettings(doc,p,'bank');assert.ok(dlg.open);assert.ok(dlg.innerHTML.includes('Список заданий'));right.value='305';right.fire('input');assert.equal(vars.get('--qo-layout-right'),'305px');assert.equal(p.get('bank','rightWidth','auto'),'auto');right.fire('change');assert.equal(p.get('bank','rightWidth'),305);left.value='400';left.fire('input');ok.fire('click');assert.equal(vars.has('--qo-layout-left'),false);assert.equal(vars.get('--qo-layout-right'),'305px');assert.ok(initiator.focused);
});
