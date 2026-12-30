import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {qwScientificConstruction as make,qwScientificPanel as panel} from '../src/core/scientific-constructions.js';
import {qwValidateDiagram as validate,qwDiagramPorts} from '../src/core/work-model.js';
import {QW_PHYSICS_PRESETS as specs} from '../src/core/scientific-physics.js';
const get=(a,k,n)=>a.find(o=>o.id==='phy-'+k+'-'+n),near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const fmt=(n,d=2)=>Number(n.toFixed(d)).toLocaleString('ru-RU',{useGrouping:false});
test('Every exercise = native material, exact model round trip and recalled parameter on reopen', async()=>{
 for(const [k,d] of Object.entries(specs)){
  const doc=JSON.parse(await readFile(new URL('../demos/scientific02/physics/'+k+'.qmaterial',import.meta.url)));
  assert.deepEqual(doc.blocks[0].items[1].model,make(k));assert.ok(doc.blocks[1].items[0].source.length>64);
  for(const n of [d.min,d.value,d.max]){
   const rows=make(k,n);assert.deepEqual(validate(structuredClone(rows)),rows);assert.deepEqual(rows[0].physicsRecipe,{v:1,key:k,parameter:n});
   const html=panel(rows);assert.ok(html.includes('value="'+k+'" selected'));assert.ok(html.includes('value="'+n+'"'));assert.ok(rows.length<60);
  }
  assert.throws(()=>validate([{...make(k)[0],physicsRecipe:{v:1,key:k,parameter:Infinity}}]));
 }
 assert.throws(()=>make('stringMode',2.2));assert.throws(()=>make('atwood',null));
});
test('Atwood acceleration / tension satisfy both scalar Newton equations; rope contacts both masses and wheel',()=>{
 const k='atwood';for(let m=2.5;m<=6;m+=.5){const r=make(k,m),a=10*(m-2)/(m+2),T=2*(10+a);near(m*(10-a),T);
  const c=get(r,k,'result').label;assert.ok(c.includes(fmt(a)+' м/с²'));assert.ok(c.includes(fmt(T)+' Н'));
  for(const [n,b] of [['threadLeft','left'],['threadRight','right']]){const thread=get(r,k,n),block=get(r,k,b),wheel=get(r,k,'wheel');
   near(thread.y,(wheel.y+wheel.y2)/2);near(thread.y2,block.y);near(thread.x,(block.x+block.x2)/2);near(thread.x,wheel[n==='threadLeft'?'x':'x2']);}
  const a1=get(r,k,'acc1'),a2=get(r,k,'acc2');near(a1.y-a1.y2,a2.y2-a2.y);assert.ok(a1.y>a1.y2&&a2.y<a2.y2);
 }
});
test('Vertical spring equilibrium: extension proportional to mass, spring connected to mass',()=>{
 const k='hooke';for(const m of [.2,.4,.6,.8,1]){
  const r=make(k,m),free=get(r,k,'natural'),loaded=get(r,k,'stretched'),mass=get(r,k,'mass'),dim=get(r,k,'extension');
  near(free.y,loaded.y);near(loaded.y2,mass.y);near((loaded.y2-free.y2)/600,m*10/100);near(dim.y2-dim.y,loaded.y2-free.y2);assert.ok(get(r,k,'result').label.includes(fmt(10*m)+' см'));
 }
});
test('Lever arm distances and arrow lengths yield equal opposing torques',()=>{
 const k='lever';for(const v of [1,1.25,2,2.5,3,4]){const r=make(k,v),a=get(r,k,'F1'),b=get(r,k,'F2'),O=230;near((O-a.x)*(a.y2-a.y),(b.x-O)*(b.y2-b.y));assert.ok(a.x<O&&b.x>O);near((b.x-O)/50,v);}
});
test('Parallel circuit topology remains connected through moves, current labels satisfy Kirchhoff; capacitor units and polarity',()=>{
 for(const k of ['parallelCircuit','capacitorCharge']){
  for(const n of [specs[k].min,specs[k].value,specs[k].max]){
   const r=make(k,n),byId=new Map(r.map(o=>[o.id,o]));
   for(const w of r.filter(x=>x.kind==='wireOrth'))for(const [s,x,y] of [['start','x','y'],['end','x2','y2']]){
    const ref=w.links[s],p=qwDiagramPorts(byId.get(ref.id)).find(p=>p.port===ref.port);near(p.x,w[x]);near(p.y,w[y]);}
   const links=r.filter(q=>q.kind==='wireOrth').map(q=>[q.links.start.id,q.links.start.port,q.links.end.id,q.links.end.port].join(':'));
   if(k==='parallelCircuit'){
    assert.equal(links.length,7);assert.equal(r.filter(x=>x.kind==='junction').length,2);
    const pairs=[['L','U','r1','L'],['r1','R','R','U'],['L','R','r2','L'],['r2','R','R','L'],['source','L','L','D'],['source','R','A','L'],['A','R','R','D']];
    for(const [a,ap,b,bp] of pairs)assert.ok(links.includes(['phy-'+k+'-'+a,ap,'phy-'+k+'-'+b,bp].join(':')));
    assert.ok(get(r,k,'result').label.includes('I = '+fmt(2+12/n)+' А'));const rr=get(r,k,'r2');rr.y+=8;rr.y2+=8;near(get(validate(r),k,'w3').y2,166);
   }else{
    assert.equal(links.length,2);assert.equal(links[0],'phy-capacitorCharge-source:L:phy-capacitorCharge-cap:L');assert.equal(links[1],'phy-capacitorCharge-cap:R:phy-capacitorCharge-source:R');
    assert.ok(get(r,k,'result').label.includes(fmt(n*8)+' мкКл'));assert.ok(get(r,k,'result').label.includes(fmt(n*32)+' мкДж'));
   }
  }
 }
});
test('Refraction + reflection: vector Snell law, signed normal, critical grazing and no fictitious ray under TIR',()=>{
 const k='opticalBoundary',cut=Math.asin(2/3)*180/Math.PI;
 for(const angle of [10,30,40,cut-1e-6,cut+1e-6,50,75]){
  const r=make(k,angle),a=get(r,k,'incoming'),b=get(r,k,'reflected'),c=get(r,k,'transmitted');
  near(a.x2-a.x,b.x2-b.x);near(a.y2-a.y,b.y-b.y2);const s=(a.x2-a.x)/Math.hypot(a.x2-a.x,a.y2-a.y);
  if(angle<cut){assert.ok(c&&c.y2>=c.y&&c.x2>c.x);near((c.x2-c.x)/Math.hypot(c.x2-c.x,c.y2-c.y),1.5*s);}
  else {assert.equal(c,undefined);assert.ok(get(r,k,'result').label.includes('Полное внутреннее'));}
 }
});
test('String: every endpoint a stationary node; opposite envelope symmetric; dispersion and units',()=>{
 const k='stringMode';for(let n=1;n<=5;n++){const r=make(k,n);assert.equal(r.filter(o=>o.kind==='point').length,n+1);
  for(let i=0;i<n;i++){const a=get(r,k,'lobe'+i),b=get(r,k,'opposite'+i);near(a.vertices[0].y,168);near(a.vertices.at(-1).y,168);
   for(let j=0;j<a.vertices.length;j++){near(a.vertices[j].x,b.vertices[j].x);near(a.vertices[j].y+b.vertices[j].y,336);}}
  const l=get(r,k,'result').label;assert.ok(l.includes(fmt(2*1.2/n,3)+' м'));assert.ok(l.includes(fmt(120/(2*1.2/n))+' Гц'));
 }
});
test('Isotherm is hyperbolic, calibrated axes and sampled process have constant pV; hydrostatic gauge uses depth',()=>{
 const k='isotherm';for(const V of [1.5,2,2.75,3,4]){
  const r=make(k,V);for(const p of get(r,k,'process').vertices){near(((p.x-86)/85)*((240-p.y)/.49),300);}
  const b=get(r,k,'B');near((b.x-86)/85,V);near((240-b.y)/.49,300/V);
 }
 for(const v of [5,17,20,35]){const r=make('hydrostatic',v),h=get(r,'hydrostatic','depth');near((h.y2-h.y)/3.45,v);assert.ok(get(r,'hydrostatic','result').label.includes(fmt(1000*10*v/100/1000)+' кПа'));}
});
