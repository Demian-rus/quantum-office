import test from 'node:test';
import A from 'node:assert/strict';
import * as S from '../src/core/work-solids.js';
Object.assign(globalThis,S);
for(const file of ['paper','solids','appearance','shapes','ink'])await import('../src/core/ink/'+file+'.js');
const I=QuantumInkSolids,ink=QuantumInk,page={width:210,height:297};
const model=(id='solidCube',point=[80,80])=>I.make(id,point,point,{color:'#293f56'},page);
const set=(o,k,v)=>I.change(o,'solid:'+k,v,page);
const err=1e-8,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),near=(a,b,e=err)=>A.ok(Math.abs(a-b)<e,a+' != '+b);
const pen={id:'written-formula',tool:'pen',profile:'adaptive-pen-v1',color:'#223344',widthMm:.6,captureScale:3,points:[[20,120],[25,125],[38,125]]};
const viaInk=o=>({version:3,pages:[{id:'p1',grid:true,strokes:[pen,o]}]});
test('all 16 original and four added palette entries round-trip through real Ink model and portable SVG',()=>{
 A.equal(I.entries().length,20);
 for(const entry of I.entries()){
  const a=entry.make([80,80],[80,80],{color:'#293f56'},page),doc=viaInk(a),saved=JSON.stringify(doc),copy=ink.restoreModel(saved);
  A.deepEqual(copy,doc);const before=ink.publishStroke(a),after=ink.publishStroke(copy.pages[0].strokes[1]);A.equal(before,after);
  A.match(before,/matrix\(/);A.doesNotMatch(before,/NaN|Infinity|<input|<button|data-view-handle|data-solid-resize/);
  const moved=I.transform(a,1,1,12,-7,page),rot=I.rotate(a,[80,80],25,page);A.deepEqual(moved.solid,a.solid);A.deepEqual(rot.solid,a.solid);
  A.equal(I.frame(rot).length.toFixed(7),I.frame(a).length.toFixed(7));near(I.frame(rot).angle,25);
  A.match(entry.thumbnail(),/<svg/);
 }
});
test('cube PQR lies in its plane AND on actual model edges; move, rotate, degenerate, undo',()=>{
 const cube=set(set(set(model(),'section',true),'sectionMode','points'),'vertexNames',true);
 const moving=set(cube,'point:0:u',.8),angled=set(moving,'azimuth',103);
 A.deepEqual(cube.points,angled.points);A.equal(angled.solid.side,cube.solid.side);
 const cubeSec=x=>S.qs4PolySection(x.solidKind,x.solid);
 A.notDeepEqual(cubeSec(cube).points,cubeSec(moving).points);A.deepEqual(cubeSec(moving).points,cubeSec(angled).points);
 for(const o of [cube,moving,angled]){
  const sec=cubeSec(o),half=o.solid.side/2;
  for(const p of sec.points){
    near(dot(sec.normal,p),sec.d);A.ok(p.every(v=>Math.abs(v)<=half+err));
    A.ok(p.filter(v=>Math.abs(Math.abs(v)-half)<err).length>=2,'not on a cube edge');
  }
  for(const p of sec.anchors) near(dot(sec.normal,p),sec.d);
  A.ok(sec.area>0);A.equal(I.svg(o).match(/data-spatial-anchor/g).length,3);
 }
 const collapsed=set(set(cube,'point:1:ref',cube.solid.sectionPoints[0].ref),'point:2:ref',cube.solid.sectionPoints[0].ref);
 A.match(I.status(collapsed),/плоскость не определена/);
 A.doesNotMatch(I.svg(collapsed),/data-solid-section=|NaN|Infinity/);
 const n=new ink.Notebook(page);n.commit(viaInk(cube));n.editPage('p1',p=>({...p,strokes:[...p.strokes,{...angled,id:'copy'}]}));const saved=n.serialize();n.undo();A.equal(n.model.pages[0].strokes.length,2);
 n.redo();A.equal(n.serialize(),saved);n.editPage('p1',p=>({...p,strokes:p.strokes.filter(x=>x.id!=='copy')}));n.undo();A.equal(n.serialize(),saved);
 A.deepEqual(ink.restoreModel(saved).pages[0].strokes[0],pen);
});
test('new models have true dimensions, planar faces and view-independent topology',()=>{
 for(const k of ['solidRegularPrism','solidRegularPyramid','solidObliquePrism','solidOctahedron']){
  for(const n of [3,5,8,12]){
   const o=model(k),p=o.solid;if('n' in p)p.n=n;
   const m=S.qwSolidMesh(k,p),edges=S.qs4SpatialReferences(k,m).filter(v=>v.id.startsWith('e:'));
   if(k==='solidOctahedron'){A.equal(m.faces.length,8);for(const {indices:[a,b]} of edges)near(Math.hypot(...m.vertices[a].map((x,i)=>x-m.vertices[b][i])),p.side);}
   else{
    const pyramid=k==='solidRegularPyramid';A.equal(m.vertices.length,pyramid?n+1:2*n);
    const v=m.vertices;near(Math.hypot(...v[0].map((x,i)=>x-v[1][i])),p.side);near(v[n][2]-v[0][2],p.height);
    if(k==='solidObliquePrism'){near(v[n][0]-v[0][0],p.shiftX);near(v[n][1]-v[0][1],p.shiftY);}
   }
   const q=set(o,'azimuth',-131);A.deepEqual(S.qwSolidMesh(k,q.solid),m);A.deepEqual(q.points,o.points);
   const diag=S.qwSolidDiagonals(m.vertices,m.faces)[0];if(diag)A.match(I.svg(set(q,'diagonal',diag.id)),/data-solid-diagonal=/);
  }
  A.throws(()=>I.validate({...model(k),solid:{...model(k).solid,inventedDimension:1}},page));
 }
});
test('true axial sections, unavailable hemisphere operation excluded, hidden edges and view vs paper rotation',()=>{
 for(const [k,type] of [['solidCylinder','Прямоугольник'],['solidCone','Треугольник'],['solidConeFrustum','Трапеция'],['solidSphere','Круг']]){
  const o=set(model(k),'axialSection',true),p=o.solid,section=S.qs4RoundSection(k,p);
  for(const pt of section.points)near(dot(section.normal,pt),section.d,1e-6);
  near(section.area,k==='solidSphere'?Math.PI*p.radius**2:k==='solidCone'?p.radius*p.height:k==='solidConeFrustum'?(p.radius+p.topRadius)*p.height:2*p.radius*p.height,1e-6);
  A.deepEqual(set(o,'axis',true).points,o.points);A.match(I.svg(set(o,'axis',true)),/data-solid-axis/);
 }
 A.deepEqual(set(model('solidHemisphere'),'axialSection',true).solid,model('solidHemisphere').solid);
 const q=model(),no=set(q,'hidden',false);A.match(I.svg(q),/pathLength="100"/);A.doesNotMatch(I.svg(no),/pathLength="100"/);
 A.notEqual(I.svg(q),I.svg(set(q,'azimuth',-37)));A.deepEqual(set(q,'planarRotation',37).solid,q.solid);
});
test('native Ink rejects invalid parameters, section anchors, non-square and inverted frames',()=>{
 const a=model();for(const obj of [{...a,points:[a.points[0],a.points[3],a.points[2],a.points[1]]},{...a,points:a.points.map((p,i)=>i===1?[p[0],p[1]+1]:p)},
  {...a,solid:{...a.solid,sectionPoints:[{ref:'e:0:6',u:.5,v:0},{ref:'v:1',u:0,v:0},{ref:'v:2',u:0,v:0}]}},
  {...a,solid:{...a.solid,diagonal:'0:1'}},{...a,solidKind:'unregistered'},{...a,hatchWidth:0}]){
  A.throws(()=>ink.restoreModel(JSON.stringify(viaInk(obj))));
 }
});
test('full editor transactional return, no-op, cancel, stale target and multi-object preservation',async()=>{
 const testDoc=()=>{
  const b=new ink.Notebook(page),c=model();b.commit(viaInk(c));const session={book:b};let how=()=>{},added=0;
  const ui={getSession:()=>session,activeIndex:()=>0,host:{paper:page,science:async(k,seed)=>{A.equal(k,'diagram');const choice=how(seed);return choice?[{data:JSON.stringify({model:choice})}]:[];}},
   insertImages:async()=>{added++},redraw:async()=>{},select:()=>{},history:()=>{}};
  return {b,c,ui,choose:fn=>how=fn,added:()=>added};};
 const x=testDoc();const base=x.b.serialize();x.choose(()=>null);A.equal(await I.openFull(x.c,x.ui),false);A.equal(x.b.serialize(),base);
 x.choose(s=>s);A.equal(await I.openFull(x.c,x.ui),false);A.equal(x.b.serialize(),base);
 x.choose(s=>{s[0].solid.azimuth=-97;return s});A.equal(await I.openFull(x.c,x.ui),true);A.equal(x.b.model.pages[0].strokes[1].solid.azimuth,-97);A.deepEqual(x.b.model.pages[0].strokes[0],pen);
 x.b.undo();A.equal(x.b.serialize(),base);x.choose(s=>[...s,{kind:'text',x:1,y:1,x2:3,y2:4,label:'Моя подпись'}]);A.equal(await I.openFull(x.c,x.ui),true);A.equal(x.added(),1);A.equal(x.b.serialize(),base);
 x.choose(s=>{x.b.editPage('p1',p=>({...p,strokes:[pen,set(x.c,'azimuth',60)]}));s[0].solid.azimuth=-99;return s;});await A.rejects(()=>I.openFull(x.c,x.ui),/изменилось/);A.equal(x.b.model.pages[0].strokes[1].solid.azimuth,60);
});
