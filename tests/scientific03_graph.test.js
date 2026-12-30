import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {qgAnalyze,qgValidateStudy,qgStudySVG} from '../src/core/scientific-graph.js';
import {qwValidateGraph,qwTask} from '../src/core/work-model.js';
const g={...qwTask('graph').graph,xmin:-4,xmax:4,ymin:-4,ymax:4};
const B={left:50,right:510,top:28,bottom:260},L=(opts={})=>({v:1,params:{},...opts}),par=(value)=>({min:-6,max:6,value}),S=(f,lab={},rest={})=>({v:1,pro:{v:1,a:2,min:-6,max:6,lab:L(lab)},functions:f.map(expr=>typeof expr==='string'?{expr}:expr),x:1,...rest});
const near=(x,y,t=1e-6)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<t,x+' ≠ '+y);
test('literal teacher notation: four independent values survive validation and control amplitude, period, translation',()=>{
 const s=S(['y = a·sin(bx + c) + d'],{params:{b:par(2),c:par(1),d:par(-.5)}});
 const y=(s)=>qgAnalyze(s,g).probes[0].y;near(y(s),2*Math.sin(3)-.5);
 for(const [k,v,want] of [['a',3,3*Math.sin(3)-.5],['b',1.25,2*Math.sin(2.25)-.5],['c',-.3,2*Math.sin(1.7)-.5],['d',1.4,2*Math.sin(3)+1.4]]){const t=structuredClone(s);if(k==='a')t.pro.a=v;else t.pro.lab.params[k].value=v;near(y(t),want);}
 const s2=qwValidateGraph({...g,study:s});assert.deepEqual(qwValidateGraph(JSON.parse(JSON.stringify(s2))).study,s2.study);
 assert.throws(()=>qgValidateStudy(S(['x'],{params:{b:{min:1,max:4,value:0}}})));assert.throws(()=>qgValidateStudy(S(['x'],{animation:{target:'x',seconds:0}})));
});
test('multi-branch ownership, no false line or roots at open boundaries; intersection and table',()=>{
 const f='x < -1 ? -2 : x <= 1 ? x : 2',s=S([f,'0'],{},{zeros:true,crossings:true,pro:{v:1,a:1,min:-2,max:2,table:true,lab:L()}});
 const z=qgAnalyze(s,g);assert.deepEqual(z.roots.filter(p=>p.i===0).map(p=>p.x),[0]);assert.deepEqual(z.cross.map(p=>p.x),[0]);assert.equal(z.table.length,7);
 for(const [x,y] of [[-1,-1],[1,1],[1.01,2],[-1.01,-2]])near(qgAnalyze({...s,x},g).probes[0].y,y);
 assert.ok(z.curves[0].every(c=>!c.some((p,i)=>i>0&&Math.abs(p.y-c[i-1].y)>1)));
 assert.throws(()=>qgValidateStudy(S(['x < 1 ? 2 : x < -1 ? 0 : 1'])));
});
test('polar sampler and independent parametric curves remain finite (including bounded domain holes)',()=>{
 const a=qgAnalyze(S([{expr:'r(t)=2',from:0,to:2*Math.PI}]),g);
 for(const v of a.curves[0].flat())near(Math.hypot(v.x,v.y),2);
 const b=qgAnalyze(S([{expr:'a*cos(t) | b*sin(t)',from:0,to:2*Math.PI}],{params:{b:par(3)}}),g);
 for(const v of b.curves[0].flat())near(v.x**2/4+v.y**2/9,1);
 assert.throws(()=>qgValidateStudy(S([{expr:'r(t)=cos(t)'}])));
 assert.throws(()=>qgValidateStudy(S([{expr:'r(t)=2',from:0,to:5}],{integral:{from:0,to:1}})));
});
test('derivative, tangent and normal, same probe; cusp not silently smoothed and normal not mistaken for tangent',()=>{
 const s=S(['x^2/2'],{derivative:true,normal:true,point:true},{tangent:true}),A=qgAnalyze(s,g);near(A.probes[0].m,1);near(A.probes[0].y,.5);
 for(const pt of A.derivatives[0].flat())near(pt.y,pt.x,2e-6);
 let svg=qgStudySVG({...g,study:{...s,x:0}},B);assert.match(svg,/data-qg-normal="0"[^>]+d="M280 260L280 28"/);assert.match(svg,/data-qg-drag=/);
 svg=qgStudySVG({...g,study:{...s,tangent:false}},B);assert.match(svg,/data-qg-normal/);assert.doesNotMatch(svg,/data-qg-tangent/);
 assert.equal(qgAnalyze({...s,functions:[{expr:'abs(x)'}],x:0},g).probes[0].m,null);
});
test('numerical signed integral and geometric area distinguish canceling regions, reverse bounds, reject divergence/gaps',()=>{
 const run=(expr,from,to,extra={})=>qgAnalyze(S([{expr,...extra}],{integral:{from,to}}),g).integral;
 const z=run('x',-2,2);assert.ok(z.ok);near(z.signed,0);near(z.area,4);near(run('x^2',2,0).signed,-8/3);near(run('x^2',2,0).area,8/3);
 near(run('sin(x)',0,Math.PI).signed,2);near(run('x < -1 ? -1 : x < 1 ? 0 : 2',-2,2).signed,1);
 for(const [e,a,b,d] of [['1/(x-.123)',-1,2],['sqrt(x)',-1,1],['x',-1,2,{from:0,to:1}]])assert.equal(run(e,a,b,d).ok,false);
 assert.equal(run('1/x',0,0).ok,false);const svg=qgStudySVG({...g,study:S(['1/x'],{integral:{from:-1,to:1}})},B);assert.doesNotMatch(svg,/data-qg-integral-area/);
});
test('all seven editable materials preserve original study, valid SVG and stable independently identified objects',()=>{
 const ids=new Set(),paths=fs.readdirSync(new URL('../demos/scientific03/graph/',import.meta.url)).filter(p=>p.endsWith('.qmaterial'));assert.equal(paths.length,7);
 for(const file of paths){const m=JSON.parse(fs.readFileSync(new URL('../demos/scientific03/graph/'+file,import.meta.url),'utf8')), graph=m.blocks[0].items.find(o=>o.kind==='graph').model;for(const id of [m.id,m.blocks[0].id,...m.blocks[0].items.map(o=>o.id)]){assert.ok(!ids.has(id));ids.add(id);}
 const v=qwValidateGraph(graph);assert.equal(v.study.functions[0].expr,graph.study.functions[0].expr);const svg=qgStudySVG(v,B);assert.match(svg,/data-qg-function="0"/);assert.doesNotMatch(svg,/NaN|Infinity|undefined/);}
});
