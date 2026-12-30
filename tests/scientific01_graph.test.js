import test from 'node:test';
import assert from 'node:assert/strict';
import {qgCompile,qgValue,qgRange,qgCurve,qgAnalyze,qgValidateStudy} from '../src/core/scientific-graph.js';
import {qwValidateGraph,qwTask,qwValidate,qwProject} from '../src/core/work-model.js';
import {qwGraphSVG} from '../src/core/work-content.js';
const graph=()=>({...qwTask('graph').graph,xmin:-4,xmax:4,ymin:-5,ymax:5,xlabel:'x',ylabel:'y',coordinateMode:'math'});
const study=(exprs,opt={})=>({v:1,functions:exprs.map(x=>typeof x==='string'?{expr:x}:x),zeros:true,crossings:true,tangent:true,x:1,...opt});
const near=(a,b,tol=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,`${a} != ${b}`);
test('precedence, right association, supported scientific functions and radians',()=>{
 for(const [expr,x,y] of [['-x^2',-3,-9],['(-x)^2',-3,9],['2^-2',0,.25],['2^3^2',0,512],['sin(pi/2)+ln(e)',0,2],['sqrt(abs(-x)) + log10(100)',4,4],['1e-2*x',20,.2]])near(qgValue(qgCompile(expr),x),y);
});
test('rejects program syntax, unknown grammar, incomplete and oversized input, version, bad numeric domains',()=>{
 for(const s of ['globalThis','x.y','sin x','2x','sin(','sin(x);','1/','x**2','1e999','x'.repeat(161),'1+'.repeat(51)+'1'])assert.throws(()=>qgCompile(s));
 for(const st of [study([]),{v:2,functions:[{expr:'x'}]},study([{expr:'x',from:2,to:1}]),study([{expr:'x',from:'0'}]),study(['x'],{x:NaN})])assert.throws(()=>qgValidateStudy(st));
});
test('a pole and a removable discontinuity never get connected or published as roots',()=>{
 const g=graph();for(const [expr,k] of [['1/(x-0.123)',.123],['(x-0.123)/(x-0.123)',.123],['tan(x)',Math.PI/2]]){
  const tree=qgCompile(expr),segs=qgCurve(tree,g);assert.ok(segs.length>=2,expr);assert.equal(qgRange(tree,k-.01,k+.01),null);
  for(const seg of segs){assert.ok(!(seg[0].x<k&&seg.at(-1).x>k),expr);for(const p of seg)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.y>=g.ymin-1e-9&&p.y<=g.ymax+1e-9);}
  const a=qgAnalyze(study([expr]),g);assert.ok(a.roots.every(p=>Math.abs(p.x-k)>1e-8));}
});
test('domain, zeros/intersections, point, two-sided differentiability; no arbitrary root for coincident functions',()=>{
 const g=graph(),a=qgAnalyze(study([{expr:'x^2',from:0,to:3},'x+2'],{x:1}),g);
 near(a.cross[0].x,2);assert.equal(a.cross.length,1);near(a.probes[0].m,2);near(a.probes[1].m,1);near(a.probes[0].y,1);
 near(qgAnalyze(study(['(x-0.321)^2']),g).roots[0].x,.321);
 assert.equal(qgAnalyze(study(['x^2+0.00000000001']),g).roots.length,0);
 assert.equal(qgAnalyze(study(['x','x']),g).cross.length,0);
 for(const f of ['abs(x)','sqrt(x)'])assert.equal(qgAnalyze(study([f],{x:0}),g).probes[0].m,null);
 assert.equal(qgAnalyze(study([{expr:'x',from:1,to:2}],{x:0}),g).probes.length,0);
 assert.equal(qgAnalyze(study(['1/x'],{x:0}),g).probes.length,0);
 assert.equal(qgAnalyze(study([{expr:'x',from:0,to:3}],{x:0}),g).probes[0].m,null);
});
test('QWORK round trip, legacy graph unchanged, SVG draws independent curves and tangent',()=>{
 const old=graph(),base=qwValidateGraph(old);assert.equal(base.study,undefined);
 const g=qwValidateGraph({...old,study:study(['1/x','x'])}),doc=qwProject(),q=qwTask('graph');q.graph=g;doc.tasks=[q];
 const restored=qwValidate(JSON.parse(JSON.stringify(doc))).tasks[0].graph;
 assert.deepEqual(restored.study,g.study);const svg=qwGraphSVG(restored);
 assert.match(svg,/data-qg-function="1"/);assert.match(svg,/data-qg-tangent="0"/);assert.doesNotMatch(svg,/NaN|Infinity|<script/);
 assert.equal(qwGraphSVG(base),qwGraphSVG(old));assert.doesNotMatch(qwGraphSVG(base),/data-qg/);
});
