import test from 'node:test';
import assert from 'node:assert/strict';
import {qgAnalyze,qgValidateStudy,qgStudySVG} from '../src/core/scientific-graph.js';
import {qwValidateGraph,qwTask} from '../src/core/work-model.js';
import {qwGraphSVG} from '../src/core/work-content.js';
const g={...qwTask('graph').graph,xmin:-4,xmax:4,ymin:-4,ymax:4};
const box={left:82,right:451,top:46,bottom:262};
const st=(f,p={},extras={})=>({v:1,functions:f.map(v=>typeof v==='string'?{expr:v}:v),pro:{v:1,a:2,min:-4,max:4,legend:true,...p},zeros:true,crossings:true,tangent:true,x:1,...extras});
const near=(a,b,tol=1e-6)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,String(a)+' ≠ '+String(b));
test('parameter changes shape and analytical vertex, tangent, seven observed values',()=>{
 const s=st(['a*x²-1','2x + √(4)'],{extrema:true,table:true}),a=qgAnalyze(s,g);
 near(a.probes[0].y,1);near(a.probes[0].m,4);near(a.probes[1].y,4);near(a.extrema[0].x,0);near(a.extrema[0].y,-1);assert.equal(a.extrema[0].kind,'min');assert.equal(a.table.length,7);
 const b=qgAnalyze({...s,pro:{...s.pro,a:-2}},g);near(b.probes[0].y,-3);near(b.probes[0].m,-4);assert.equal(b.extrema[0].kind,'max');
 near(qgAnalyze(st(['1e-2x + log10(100)']),g).probes[0].y,2.01);
});
test('piecewise boundary: no joining step, crossing, spurious zero at open endpoint or two-sided tangent',()=>{
 for(const [rel,y] of [['<',2],['<=',-2],['>',2],['>=',-2]]){
  const a=qgAnalyze(st(['x '+rel+' a ? -2 : 2','0'],{a:0},{x:0}),g);
  near(a.probes[0].y,y);assert.equal(a.probes[0].m,null);assert.equal(a.cross.length,0);assert.equal(a.roots.length,0);
  assert.deepEqual(a.limits.map(p=>p.closed).sort(),[false,true]);assert.ok(a.curves[0].every(c=>c[0].x>=0||c.at(-1).x<=0));
 }
 const a=qgAnalyze(st(['x < 0 ? x : 1']),g);assert.equal(a.roots.length,0);
 const b=qgAnalyze(st(['x <= 0 ? x : 1']),g);near(b.roots[0].x,0);
});
test('parametric ellipse stays bounded, wraps, x(t) need not be monotone; parameter pole split, no fake y(x) analysis',()=>{
 const s=st([{expr:'a*cos(t) | sin(t)',from:0,to:2*Math.PI}]),a=qgAnalyze(s,g);assert.equal(a.curves[0].length,1);const c=a.curves[0][0];assert.ok(c.length>=128);for(const q of c)near(q.x**2/4+q.y**2,1);near(c[0].x,c.at(-1).x);assert.equal(a.roots.length,0);assert.equal(a.probes.length,0);
 const b=qgAnalyze(st([{expr:'t | 1/(t-0.123)',from:-2,to:2}]),g);assert.ok(b.curves[0].length>=2);for(const seg of b.curves[0]){assert.ok(!(seg[0].x<.123&&seg.at(-1).x>.123));for(const q of seg)assert.ok(q.y>=-4-1e-9&&q.y<=4+1e-9);}
});
test('asymptotes algebraically recognized, holes and finite-domain infinite-limit claims excluded',()=>{
 const cases=[['(x^2+1)/(x-1)',[{kind:'vertical',x:1,i:0},{kind:'oblique',m:1,b:1,i:0}]],['(2*x+1)/(x+3)',[{kind:'vertical',x:-3,i:0},{kind:'horizontal',m:0,b:2,i:0}]],['(x-1)/(x-1)',[]],['sin(x)/x',[]]];
 for(const [f,want] of cases)assert.deepEqual(qgAnalyze(st([f],{asymptotes:true}),g).asymptotes,want);
 const a=qgAnalyze(st([{expr:'1/(x-2)',from:0,to:1}],{asymptotes:true}),g);assert.deepEqual(a.asymptotes,[]);
});
test('styles and regions serialize safely; invalid domains, grammar, curve counts, colours and shader combination fail closed',()=>{
 const s=st([{expr:'x^2',label:'<f & g>',color:'#224466',dash:true},'2'],{shade:{from:-1,to:1}}),n=qwValidateGraph({...g,study:s});
 assert.deepEqual(qwValidateGraph(JSON.parse(JSON.stringify(n))).study,n.study);const svg=qwGraphSVG(n);assert.match(svg,/data-qg-shade/);assert.match(svg,/&lt;f &amp; g&gt;/);assert.match(svg,/stroke="#224466"/);assert.match(svg,/data-qg-legend="1"/);assert.doesNotMatch(svg,/<f & g>|NaN|Infinity/);
 for(const s of [st(['a'],{min:4,max:1}),st([{expr:'cos(t)|sin(t)'}]),st(['x < 1 ? 2 : 3 : 4']),st([{expr:'x',color:'red" onclick="x'}]),st(['x'],{shade:{from:0,to:1}}),st(['alert(x)']),st(['t+1']),st(['x'],{a:Infinity})])assert.throws(()=>qgValidateStudy(s));
});
test('legend and root/probe domains survive figure type; isolated legacy model not rewritten with a pro field',()=>{
 const s={v:1,functions:[{expr:'x'}],zeros:true,crossings:false,tangent:false};
 assert.deepEqual(qgValidateStudy(s),s);const svg=qgStudySVG({...g,study:s},box);assert.match(svg,/data-qg-study="1"/);assert.doesNotMatch(svg,/data-qg-legend|data-qg-b=/);
});

test('degree-two roots and intersections include tangency away from sample grid and a well-conditioned small root',()=>{
 const s=st(['x^2-6*x+9','0','x²-100000*x+1'],{},{}),a=qgAnalyze(s,g);
 assert.deepEqual(a.roots.filter(z=>z.i===0).map(z=>z.x),[3]);near(a.cross.find(z=>z.i===1&&z.j===0).x,3);
 near(a.roots.find(z=>z.i===2).x,1e-5,1e-13);
 assert.equal(qgAnalyze(st(['x^2+0.00000000001']),g).roots.length,0);
});

test('normalization avoids a false double root on tiny coefficients and handles nested constant powers',()=>{
 const A=qgAnalyze(st(['1e-200*x² + 1e-200']),g);assert.equal(A.roots.length,0);
 const deep='('.repeat(20)+'1'+')^2'.repeat(20);const B=qgAnalyze(st([deep+'-x']),g);near(B.roots[0].x,1);
});