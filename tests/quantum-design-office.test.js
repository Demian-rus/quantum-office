import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {qoSlidesApplyView} from '../src/core/office-slides.js';
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/styles/office-tiles.css',import.meta.url),'utf8');
function section(a,b){const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j);}
function run(s,context){return vm.runInNewContext(s,context);}
test('Writer and Slides tabs expose active roving stop and connected panels, without changing the existing command ids',()=>{
 for(const kind of ['writer','slides']){
  const box={qoWorkspaceTab:{[kind]:'home'},esc:x=>x};
  run(section('function qoWorkTabBar(','function qoWorkSwitchTab('),box);
  const html=box.qoWorkTabBar(kind,[['home','Главная'],['file','Файл']]);
  assert.match(html,/role="tablist"/);assert.match(html,new RegExp('id="qo-'+kind+'-tab-home" aria-controls="qo-'+kind+'-panel-home" tabindex="0"'));
  assert.match(html,new RegExp('data-action="workspace-tab" data-editor="'+kind+'" data-tab="file"[^>]+tabindex="-1"'));
  assert.match(box.qoWorkPanel(kind,'file','commands'),new RegExp('role="tabpanel" id="qo-'+kind+'-panel-file" aria-labelledby="qo-'+kind+'-tab-file" hidden'));
 }
});
test('Arrow/Home/End only activate the focused ribbon; ignored modifiers, text inputs and IME keep native behavior',()=>{
 const box={};run(section('function qoOfficeRibbonKey(','app.addEventListener(\'keydown\',qoOfficeRibbonKey'),box);
 const active=[],focus=[],tabs=Array.from({length:3},(_,n)=>({dataset:{action:'ribbon'},closest:s=>s==='[role="tablist"]'?{querySelectorAll:()=>tabs}:tabs[n],focus:()=>focus.push(n),click:()=>active.push(n)}));
 const send=(i,key,extra={})=>{let prevented=false;box.qoOfficeRibbonKey({key,target:tabs[i],preventDefault(){prevented=true},stopPropagation(){},...extra});return prevented;};
 assert.equal(send(0,'ArrowLeft'),true);send(2,'ArrowRight');send(1,'End');send(2,'Home');assert.deepEqual(active,[2,0,2,0]);assert.deepEqual(focus,active);
 for(const extra of [{isComposing:true},{altKey:true},{metaKey:true},{shiftKey:true},{ctrlKey:true},{target:{closest:()=>null}}])assert.equal(send(1,'Home',extra),false);
});
test('Slides inspector is view state: collapse releases its grid column and focus without saving anything',()=>{
 const button={focus(){button.focused=true},setAttribute(k,v){button[k]=v}},panel={contains:()=>true},layout={dataset:{}},box={document:{querySelector:()=>layout,getElementById:id=>id==='qo-slide-inspector'?panel:button,activeElement:{}}};
 run(section('function qoSlideInspectorApply(','globalThis.matchMedia?'),box);
 box.qoSlideInspectorApply(false);assert.equal(panel.hidden,true);assert.equal(layout.dataset.inspector,'closed');assert.equal(button['aria-expanded'],'false');assert.equal(button.focused,true);
 box.qoSlideInspectorApply(true);assert.equal(panel.hidden,false);assert.equal(button['aria-expanded'],'true');
 assert.match(css,/\[data-inspector="closed"\]\s*\{\s*grid-template-columns:var\(--qo-slide-rail-w\) minmax\(0,1fr\)/);
});
test('Slides object stepping wraps through overlapping objects, never writes to document storage, and restores initiator focus',()=>{
 const body=section(" if(action==='slides-step-object'"," if(action==='workspace-tab'"),items=[{id:'one'},{id:'two'}],focused=[];
 let renders=0;
 const box={page:'slides',action:'slides-step-object',target:{id:'next',dataset:{direction:'1'}},qoSlides:{slides:[{items}],active:0,selected:null},qoSlide:()=>({items}),qoSlidesApplyView,qoPersistSlides(){assert.fail('View changes must not persist a presentation.')},render(){renders++},document:{getElementById:id=>({focus:()=>focused.push(id)})}};
 run(section('function wfSlideView(','function wfSlideLabel('),box);const fire=()=>run('(function(){'+body+'})()',box);fire();fire();fire();assert.equal(box.qoSlides.selected,'one');assert.deepEqual(focused,['next','next','next']);box.target={id:'prev',dataset:{direction:'-1'}};fire();assert.equal(box.qoSlides.selected,'two');assert.equal(focused.at(-1),'prev');fire();assert.equal(box.qoSlides.selected,'one');assert.equal(renders,5);assert.equal(focused.at(-1),'prev');
});
test('Numeric Slides inspector edits reuse the focused DOM; redraw only positions of selected canvas and thumbnail objects',()=>{
 const objs=[{style:{}},{style:{}},{style:{}},{style:{}}],frames=[{children:objs.slice(0,2)},{children:objs.slice(2)}],box={qoSlide:()=>({items:[{id:'a'},{id:'b'}]}),document:{querySelectorAll:()=>frames}};
 run(section('function qoSlidePaintProperty(','function qoSlideObjectSteps('),box);box.qoSlidePaintProperty('b','x',23);assert.deepEqual(objs.map(o=>o.style.left),[undefined,'23%',undefined,'23%']);box.qoSlidePaintProperty('b','bold',true);assert.equal(objs[3].style.fontWeight,'700');
 const handler=section(" if(t.matches('[data-slide-prop]')){"," if(t.id==='qo-slide-image-picker'");assert.doesNotMatch(handler,/\brender\(/);assert.match(handler,/qoSlideEditItem\(live,item\)/);assert.match(handler,/if\(ok\)qoSlidePaintProperty/);
});
test('Viewport and contrast rules affect editing chrome only, leave print and intrinsic document geometry independent',()=>{
 const design=css.slice(css.indexOf('/* QUANTUM DESIGN 01 | editor chrome only'));assert.ok(design.length>900);
 assert.match(design,/@media screen/);assert.match(design,/\.qo-slide-stage\s*\{[^}]*container-type:size/);assert.match(design,/#formula-input,#name-box\):focus-visible/);assert.match(design,/\.qo-writer-pagewrap\s*\{[^}]*max-content/);
 assert.doesNotMatch(design,/(?:\.qo-paper|\.grid-cell|\.qo-slide-frame)\s*[{,]/);
});
