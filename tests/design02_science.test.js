import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {studioConstruction,studioLineReadout,validateStudioProject,qoPhotoHistoryStrokes} from '../src/core/studio-model.js';
const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const readFns=(p,keys)=>{const s=source(p);return keys.map(k=>{const a=s.indexOf('function '+k+'(');assert.ok(a>=0,k);const e=s.slice(a+1).search(/^(?:async )?function |^(?:const |let |app\.|window\.|document\.)/m);return s.slice(a,e<0?undefined:a+1+e);}).join('\n');};
test('QSTUDIO Cartesian constructions have signed components, symmetric heads and native editable file round trips',()=>{
 for(const [dx,dy] of [[120,50],[-160,70],[-22,-24],[0,70],[105,0],[.5,-1.25]]){
  const marks=studioConstruction('components',500,240,{dx,dy}),shaft=marks.find(o=>o.name==='Вектор'),[a,b]=shaft.points;
  assert.equal(b[0]-a[0],dx);assert.equal(a[1]-b[1],dy);assert.deepEqual(studioLineReadout(shaft),{dx,dy,length:Math.round(Math.hypot(dx,dy)*100)/100});
  const [l,h,r]=marks.at(-1).points;assert.deepEqual(h,b);assert.ok(Math.abs(Math.hypot(l[0]-b[0],l[1]-b[1])-Math.hypot(r[0]-b[0],r[1]-b[1]))<1e-8);
  assert.ok((l[0]-b[0])*dx-(l[1]-b[1])*dy<0,'both wing tips lie behind the arrow');
  assert.equal(marks.filter(s=>s.name.startsWith('Проекция')).length,Number(dx!==0)+Number(dy!==0));
  const file={version:1,width:500,height:240,strokes:marks.map((o,i)=>({...o,id:'node'+i,groupId:'g-1'}))};
  assert.deepEqual(validateStudioProject(JSON.parse(JSON.stringify(file))),file);
 }
 const rot={tool:'line',points:[[10,10],[13,6]],rotation:90};assert.deepEqual(studioLineReadout(rot),{dx:4,dy:-3,length:5});
 assert.equal(studioLineReadout({tool:'line',points:[[0,0],[1,1],[2,2]]}),null);
 for(const args of [[0,0],[900,0],[NaN,4]])assert.throws(()=>studioConstruction('vector',500,240,{dx:args[0],dy:args[1]}));
 for(const n of [64,125,4096])for(const kind of ['axes','right-angle']){const items=studioConstruction(kind,n,n,{});assert.ok(items.every(o=>o.points.every(([x,y])=>x>=0&&x<=n&&y>=0&&y<=n)));if(kind==='axes'){assert.equal(items[0].points[0][1],n/2);assert.equal(items[2].points[0][0],n/2);}}
});
test('Studio command adds one atomic group; invalid geometry and limits never write or enter undo history',()=>{
 const fields={'qs-vector-dx':{valueAsNumber:-85},'qs-vector-dy':{valueAsNumber:37}};
 const c=vm.createContext({document:{getElementById:id=>fields[id],querySelector:()=>null},structuredClone,studioConstruction,qoPhotoHistoryStrokes,qoPhotoCanvasW:360,qoPhotoCanvasH:240,qoPhotoSize:3,qoPhotoColor:'#336699',qoPhotoBrushOpacity:.8,qoPhotoCounter:1,qoPhotoStrokes:[{id:'ps-2',tool:'line',points:[[1,2],[4,5]],groupId:'g-ps-1'}],qoPhotoHistory:[],qoPhotoRedo:[],qoPhotoSelectedIds:new Set(),qoPhotoSelectedId:null,qoPhotoTool:'brush',qoPhotoRefresh(){c.writes++},writes:0,errors:[],status:(m)=>c.errors.push(m)});
 c.qoPhotoState=()=>({version:1,width:c.qoPhotoCanvasW,height:c.qoPhotoCanvasH,strokes:qoPhotoHistoryStrokes(c.qoPhotoStrokes,c.qoPhotoHistory.at(-1)?.strokes)});
 vm.runInContext(readFns('src/main.js',['qoPhotoId','qoPhotoSetSelection','qoPhotoSnapshot','qoPhotoMakeConstruction']),c);
 const before=JSON.stringify(c.qoPhotoState());c.qoPhotoMakeConstruction('components');assert.equal(c.qoPhotoHistory.length,1);assert.equal(c.writes,1);assert.equal(c.qoPhotoStrokes.length,5);assert.equal(c.qoPhotoSelectedIds.size,4);assert.equal(new Set(c.qoPhotoStrokes.map(o=>o.id)).size,5);assert.notEqual(c.qoPhotoStrokes[1].groupId,c.qoPhotoStrokes[0].groupId);
 assert.equal(JSON.stringify(c.qoPhotoHistory[0]),before);const durable=JSON.parse(JSON.stringify(c.qoPhotoState()));assert.deepEqual(validateStudioProject(durable),durable);
 fields['qs-vector-dx'].valueAsNumber=800;c.qoPhotoMakeConstruction('components');assert.equal(c.writes,1);assert.equal(c.qoPhotoHistory.length,1);assert.equal(c.errors.length,1);
 c.qoPhotoStrokes=Array(4999).fill(c.qoPhotoStrokes[0]);c.qoPhotoMakeConstruction('axes');assert.equal(c.qoPhotoHistory.length,1);assert.equal(c.errors.length,2);
});
test('Material strip inserts at a text bookmark or after a selected figure, and edits the original figure only on explicit action',()=>{
 const calls=[],button={dataset:{msQuick:'formula'}},edit={},classes={};let item={id:'txt',kind:'text'};const root={querySelectorAll:()=>[button],querySelector:()=>edit,classList:{toggle:(k,v)=>classes[k]=v}};
 const c=vm.createContext({materialRoot:()=>root,qoWorkIcon:()=>'<svg></svg>',materialSession:{active:'s'},materialObjectLocation:()=>({item}),materialChooseInsertion:(...v)=>calls.push(v),materialOpenScience:(...v)=>calls.push(v),status:()=>{}});
 vm.runInContext(readFns('src/core/material-studio.js',['materialScienceStrip','materialBindScienceStrip','materialScienceContext']),c);
 for(const k of ['graph','formula','geometry','diagram'])assert.ok(c.materialScienceStrip().includes('data-ms-quick="'+k+'"'));
 c.materialBindScienceStrip(root);button.onclick();assert.deepEqual(calls.pop(),['formula',null]);item={id:'figure',kind:'diagram',drawing:'geometry'};button.onclick();assert.deepEqual(calls.pop(),['formula','figure']);
 c.materialScienceContext(root,item);assert.equal(edit.textContent,'Изменить чертёж');edit.onclick();assert.equal(calls.pop()[1],item);c.materialScienceContext(root,null);assert.equal(edit.hidden,true);assert.equal(edit.onclick,null);
});
test('Ink geometry filter never changes professional visibility, tool selection, styles or document',()=>{
 const buttons=['line','arrow','rightTriangle','rightAngle','ellipse','polygon'].map(kind=>({dataset:{kind},hidden:kind==='rightAngle',toggleAttribute(k,v){this[k]=v;}}));
 const c=vm.createContext({});vm.runInContext(readFns('demos/ink-bank/tools.js',['inkShapeFamily','inkFilterShapes']),c);const list={children:buttons};
 c.inkFilterShapes(list,'angles');assert.deepEqual(buttons.filter(b=>!b.hidden&&!b['data-family-hidden']).map(b=>b.dataset.kind),['rightTriangle']);
 c.inkFilterShapes(list,'paths');assert.deepEqual(buttons.filter(b=>!b['data-family-hidden']).map(b=>b.dataset.kind),['line','arrow']);
 c.inkFilterShapes(list,'all');assert.ok(buttons.every(b=>!b['data-family-hidden']));assert.ok(buttons[3].hidden);
});
test('Layer search preserves stack order, focused button and filter; navigation never persists or replaces the canvas',()=>{
 const values=JSON.parse(source('content/author-kit/examples/vector-projections.qstudio')).strokes;
 const selected=[],set=[],ctxbox={},inspector={},rail={},classes={},btn=values.map(o=>({dataset:{id:o.id},classList:{toggle:(k,v)=>classes[o.id]=v},setAttribute:(k,v)=>set.push([o.id,k,v])}));
 const c=vm.createContext({qoPhotoStrokes:values,qoPhotoContextHTML:()=>'<div>context</div>',qoPhotoInspectorHTML:()=>'<aside></aside>',qoPhotoSelectObject:o=>selected.push(o),qoPhotoSelection:()=>selected,qoPhotoRender:()=>{},qoPhotoTool:'brush',document:{querySelector:q=>q==='.qs-contextbar'?ctxbox:inspector,querySelectorAll:q=>q.startsWith('.qs-layer')?btn:[{dataset:{action:'photo-select-tool'},setAttribute:(k,v)=>rail[k]=v}]},qoPhotoRefresh:()=>assert.fail('rerender'),qoPhotoPersist:()=>assert.fail('draft write')});
 vm.runInContext(readFns('src/main.js',['qoPhotoLayerLabel','qoPhotoVisibleLayers','qoPhotoPickLayer']),c);
 const v=c.qoPhotoVisibleLayers(values,'НАПРАВЛЕНИЕ вектор');assert.equal(v.length,1);const o=v[0].o;
 assert.equal(o.name,'Вектор · направление');assert.equal(values[v[0].number-1].id,o.id);assert.equal(c.qoPhotoVisibleLayers(values,'never').length,0);
 assert.equal(c.qoPhotoVisibleLayers(values,'')[0].o,values.at(-1));c.qoPhotoPickLayer(o.id,false);assert.equal(classes[o.id],true);assert.equal(selected[0],o);assert.equal(rail['aria-pressed'],'true');assert.equal(c.qoPhotoTool,'select');
});
