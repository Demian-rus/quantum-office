import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
import {qwEquationCatalogue,qwEquationPaletteMatches} from '../src/core/work-equation.js';
import {validateStudioProject} from '../src/core/studio-model.js';
const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),main=source('src/main.js');
function fn(name){const start=main.indexOf('function '+name+'(');assert.ok(start>=0,name);const t=main.slice(start+1).search(/^(?:async )?function |^(?:const |let |app\.|window\.|document\.)/m);return main.slice(start,start+1+t);}
function harness(){
 const stage={dataset:{}};const ctx=vm.createContext({document:{querySelector:()=>stage},innerWidth:1280,esc:String,qoWorkspaceTab:{photo:'home'},
 qoPhotoSelection:()=>[],qoPhotoObject:()=>null,qoPhotoBounds:()=>({x:1,y:2,w:3,h:4}),qoPhotoImageInspector:()=>'',qoPhotoColorPanel:()=>'',qoPhotoCropBar:()=>'',qoPhotoPickerBar:()=>'',qoPhotoCanvasW:1000,qoPhotoCanvasH:620,qoPhotoZoom:1.25,qoPhotoTool:'select',qoPhotoSidebar:'drawing',qoPhotoStrokes:[],qoPhotoHistory:[],qoPhotoRedo:[],qoPhotoScreenGrid:false,qoPhotoLeftOpen:true,qoPhotoRightOpen:true,qoPhotoDraftSaved:true,qoPhotoColor:'#17395d',qoPhotoSize:7,qoPhotoImageSrc:'',qoPhotoAdjust:{},qoPhotoSelectedId:null});
 vm.runInContext(source('src/core/workspace-icons.js'),ctx);
 for(const k of ['qoWorkButton','qoWorkTabBar','qoWorkGroup','qoWorkPanel','qoPhotoButton','qoPhotoSideButton','qoPhotoElement','qoPhotoContextHTML','qoPhotoSidebarHTML','qoPhotoInspectorHTML','qoPhotoPage','qoPhotoExtraAction'])vm.runInContext(fn(k),ctx);
 return {ctx,stage};
}
test('Design Studio: real page has one brush inspector, import/export and accessible view-only grid',()=>{
 const {ctx,stage}=harness(),html=ctx.qoPhotoPage();
 assert.equal([...html.matchAll(/id="qo-photo-size"/g)].length,1);assert.equal([...html.matchAll(/id="qo-photo-color"/g)].length,1);
 for(const a of ['photo-load','photo-export-project','photo-export','photo-undo','photo-redo','photo-fit','photo-screen-grid'])assert.ok(html.includes('data-action="'+a+'"'),a);
 assert.match(html,/id="qs-zoom" aria-label="[^"]+"/);assert.ok(html.includes('--qs-grid:31.25px'));
 const btn={setAttribute(k,v){this[k]=v;}};assert.equal(ctx.qoPhotoExtraAction('photo-screen-grid',btn),true);assert.equal(stage.dataset.viewGrid,'true');assert.equal(btn['aria-pressed'],'true');ctx.qoPhotoExtraAction('photo-screen-grid',btn);assert.equal(stage.dataset.viewGrid,'false');assert.equal(ctx.qoPhotoHistory.length,0);
 assert.ok(!html.includes('data-photo-adjust='));ctx.qoPhotoImageSrc='synthetic local bitmap';assert.ok(ctx.qoPhotoInspectorHTML().includes('data-photo-adjust='));
 ctx.qoPhotoSelection=()=>[{id:'p',tool:'image',opacity:1}];assert.ok(!ctx.qoPhotoInspectorHTML().includes('id="qs-object-color"'));
});
test('Design Math: semantic search finds category and symbol without changing the editable equation catalogue',()=>{
 const c=qwEquationCatalogue(),before=JSON.stringify(c),lib=new Map([['frac',['Дробь','Дробь']],['sqrt',['Корень','Квадратный корень']]]);
 for(const [category,list] of Object.entries(c))for(const item of list)lib.set(category+'|'+item[0],item);
 assert.deepEqual(qwEquationPaletteMatches(lib,'   \\frac   '),['frac',...qwEquationPaletteMatches(new Map([...lib].slice(2)),'frac')]);
 assert.ok(qwEquationPaletteMatches(lib,'АНАЛИЗ интеграл').length>0);
 assert.deepEqual(qwEquationPaletteMatches(lib,'несуществующий шаблон'),[]);assert.equal(JSON.stringify(c),before);
});
test('Design Ink: arrow, Home and End focus only visible enabled tools without firing actions',()=>{
 const c=vm.createContext({});vm.runInContext(source('demos/ink-bank/tools.js'),c);
 let hit=-1;const list=[0,1,2,3,4].map(i=>({hidden:i===1,disabled:i===3,getClientRects:()=>i===4?[]:[{}],focus(){hit=i;}}));
 const go=(i,key,shiftKey=false)=>{let prevented=false;c.inkFocusRail({querySelectorAll:()=>list},{target:list[i],key,shiftKey,preventDefault:()=>{prevented=true},stopPropagation(){}});return prevented;};
 assert.equal(go(0,'ArrowDown'),true);assert.equal(hit,2);go(2,'ArrowDown');assert.equal(hit,0);go(0,'End');assert.equal(hit,2);go(2,'Home');assert.equal(hit,0);assert.equal(go(0,'Tab'),false);assert.equal(go(0,'ArrowDown',true),false);
});
test('Studio demonstration opens and survives a file round trip as editable scientific objects',()=>{
 const m=validateStudioProject(JSON.parse(source('content/author-kit/examples/vector-projections.qstudio'))),v=m.strokes.find(o=>o.name==='Вектор · направление');assert.equal(v.tool,'line');
 assert.deepEqual([v.points[1][0]-v.points[0][0],v.points[0][1]-v.points[1][1]],[500,300]);assert.ok(m.strokes.some(o=>o.tool==='text'&&o.text==='v = (5; 3)'));
 v.color='#277384';assert.deepEqual(validateStudioProject(JSON.parse(JSON.stringify(m))),m);
});

test('Studio view changes update actual controls without rerendering/persisting the artboard',()=>{
 const writes=[],focus=[],classes={},attrs={};const stage={scrollLeft:295,scrollTop:181};
 const make=(key,data)=>({dataset:data,classList:{toggle:(k,v)=>classes[key+k]=v},setAttribute:(k,v)=>attrs[key+k]=v});
 const rail=[make('layers',{panel:'layers'}),make('elements',{panel:'elements'})],toggles=[make('left',{action:'photo-toggle-left'}),make('right',{action:'photo-toggle-right'})],side={};
 const wrap={classList:{toggle:(k,v)=>classes[k]=v},querySelector:k=>k==='.qs-sidebar'?side:stage,querySelectorAll:k=>k.startsWith('.qs-rail')?rail:toggles};
 const c=vm.createContext({document:{querySelector:q=>q==='.qs-studio'?wrap:{focus:()=>focus.push(q)}},qoPhotoLeftOpen:true,qoPhotoRightOpen:false,qoPhotoSidebar:'layers',innerWidth:766,qoPhotoSidebarHTML:()=>'<aside id="qs-sidebar">Слои</aside>',qoPhotoRefresh:()=>writes.push('R'),qoPhotoPersist:()=>writes.push('P')});
 vm.runInContext(fn('qoPhotoSyncPanels')+fn('qoPhotoExtraAction'),c);c.qoPhotoSyncPanels(true);assert.match(side.outerHTML,/Слои/);assert.equal(attrs['layersaria-expanded'],'true');
 c.qoPhotoExtraAction('photo-toggle-left',{closest:()=>true});assert.equal(attrs['leftaria-expanded'],'false');assert.ok(focus[0].includes('layers'));
 c.qoPhotoExtraAction('photo-show-properties',{});assert.equal(attrs['rightaria-expanded'],'true');assert.deepEqual(writes,[]);assert.deepEqual(stage,{scrollLeft:295,scrollTop:181});
});
test('Studio fit uses actual viewport padding, not a 90px constant',()=>{
 const stage={clientWidth:660,clientHeight:410},z={};const c=vm.createContext({document:{getElementById:k=>k==='qs-stage'?stage:z},getComputedStyle:()=>({paddingLeft:'12px',paddingRight:'12px',paddingTop:'8px',paddingBottom:'8px'}),qoPhotoCanvasW:1000,qoPhotoCanvasH:500,qoPhotoZoom:1,qoPhotoRender:()=>{}});
 vm.runInContext(fn('qoPhotoFit'),c);c.qoPhotoFit();assert.equal(c.qoPhotoZoom,.634);assert.equal(z.textContent,'63%');
});
