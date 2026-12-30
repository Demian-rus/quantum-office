import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {qwScientificConstruction as make,QW_SCIENTIFIC_PRESETS as specs} from '../src/core/scientific-constructions.js';
import {qwValidateDiagram as validate,qwDiagramPorts} from '../src/core/work-model.js';
const get=(rows,id)=>rows.find(o=>o.id==='sci-'+id),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≠ ${b}`);
for(const [kind,d] of Object.entries(specs))test('Native editable round trip + bounds '+kind,()=>{
 for(const n of [d.min,d.value,d.max]){
  const a=make(kind,n);assert.deepEqual(validate(JSON.parse(JSON.stringify(a))),a);
  assert.equal(new Set(a.map(x=>x.id)).size,a.length);
  for(const o of a)for(const [k,max] of [['x',520],['x2',520],['y',320],['y2',320]])assert.ok(o[k]>=0&&o[k]<=max);
 }
 for(const v of [d.min-1,d.max+1,null,Infinity,'',NaN])assert.throws(()=>make(kind,v));
});
test('Thales: circle, perpendicular sides, following midpoint and marker',()=>{
 for(let angle=22;angle<=68;angle++){
  const a=make('thales',angle),AB=get(a,'ab'),AC=get(a,'ac'),CB=get(a,'cb'),O=get(a,'mid');
  near((AC.x2-AC.x)*(CB.x2-CB.x)+(AC.y2-AC.y)*(CB.y2-CB.y),0);
  near(Math.hypot(CB.x-O.x,CB.y-O.y),Math.hypot(AB.x-O.x,AB.y-O.y));
  assert.equal(get(a,'at-c').angleValid,true);AB.x-=4;
  near(get(validate(a),'mid').x,O.x-2);CB.y2+=4;
  assert.equal(get(validate(a),'at-c').angleValid,false);
 }
});
test('Weight vector, true perpendicular/tangential decomposition and block contact',()=>{
 for(let angle=18;angle<=48;angle++){
  const a=make('incline',angle),t=get(a,'tangent'),n=get(a,'normal-component'),w=get(a,'weight'),p=get(a,'plane'),b=get(a,'mass');
  near(t.x2-t.x+n.x2-n.x,w.x2-w.x);near(t.y2-t.y+n.y2-n.y,w.y2-w.y);near((t.x2-t.x)*(n.x2-n.x)+(t.y2-t.y)*(n.y2-n.y),0);
  const rad=angle*Math.PI/180,cy=(b.y+b.y2)/2,cx=(b.x+b.x2)/2,h=(b.y2-b.y)/2;
  for(const t of [-1,1]){const xx=cx+t*Math.cos(rad)*(b.x2-b.x)/2+Math.sin(rad)*h,yy=cy-t*Math.sin(rad)*(b.x2-b.x)/2+Math.cos(rad)*h;
   near(yy,p.y2-(xx-p.x)*Math.tan(rad));}
 }
});
test('Thin lens: both rays meet tip, principal ray passes through image-side focus, 1/f=1/u+1/v',()=>{
 for(const v of [1.6,1.8,2,2.4,2.5,3]){
  const a=make('lens',v),o=get(a,'object'),i=get(a,'image'),F=get(a,'f-right'),l=get(a,'lens'),cx=(l.x2+l.x)/2,ff=(F.x+F.x2)/2,
  r=get(a,'parallel-after'),c=get(a,'central-through'),lineY=(q,x)=>q.y+(q.y2-q.y)*(x-q.x)/(q.x2-q.x);
  near(1/(ff-cx),1/(cx-o.x)+1/(i.x-cx));near(lineY(r,i.x),i.y2);near(lineY(c,i.x),i.y2);near(lineY(r,ff),i.y);near(lineY(c,cx),i.y);
 }
});
test('Divider and ideal voltmeter: connections follow components, values follow ratio',()=>{
 for(const v of [1,3,6,12]){
  const a=make('bridge',v),dest=id=>a.find(o=>o.id===id);
  for(const w of a.filter(o=>o.kind==='wireOrth'))for(const [key,x,y] of [['start','x','y'],['end','x2','y2']]){
   const ref=w.links[key],port=qwDiagramPorts(dest(ref.id)).find(p=>p.port===ref.port);near(port.x,w[x]);near(port.y,w[y]);
  }
  assert.equal(a.filter(o=>o.kind==='wireOrth').length,7);
  const v1=get(a,'v-left'),v2=get(a,'v-right');
  assert.equal(v1.links.start.id,'sci-j1');assert.equal(v2.links.end.id,'sci-j2');
  const label=get(a,'meter-reading').label;near(Number(label.replace(/^U₂ = | В$/g,'').replace(',','.')),Number((9*v/(3+v)).toFixed(2)));
  get(a,'r2').y+=12;get(a,'r2').y2+=12;near(get(validate(a),'j1-r2').y2,105);
 }
});
test('All supplied user files are current native material examples',async()=>{
 for(const [name,kind] of [['01-geometry','thales'],['02-mechanics','incline'],['03-optics','lens'],['04-electric','bridge']]){
  const doc=JSON.parse(await readFile(new URL('../demos/scientific01/geometry/'+name+'.qmaterial',import.meta.url)));
  assert.equal(doc.format,'quantum-office-material');assert.deepEqual(doc.blocks[0].items[1].model,make(kind));assert.ok(doc.blocks[1].items[0].source.length>64);
 }
});
