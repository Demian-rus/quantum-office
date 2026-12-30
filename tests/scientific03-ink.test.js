import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/ink/appearance.js';
import '../src/core/ink/image-geometry.js';
import '../src/core/ink/shape-surface.js';
const {constrained,anchorIndex}=globalThis.QuantumInkShapeSurface,paper={width:210,height:297};
const eq=(a,b)=>assert(Math.abs(a-b)<1e-8);
test('Protractor: exact 15° direction and 50 mm length; free ruler retains angle',()=>{
 const o={x:50,y:80},p={x:78,y:63};const q=constrained(o,p,paper,'protractor',50,15);
 assert(q.valid);eq(q.theta,-Math.PI/6);eq(Math.hypot(q.p.x-o.x,q.p.y-o.y),50);
 const free=constrained(o,p,paper,'ruler');eq(free.p.x,78);eq(free.p.y,63);
});
test('Compass: actual centre, fixed radius; reject impossible fixed length, no off-page coordinates',()=>{
 const o={x:60,y:70},p={x:69,y:78};
 const q=constrained(o,p,paper,'compass',25);assert(q.valid);assert.deepEqual(q.points,[[35,45],[85,45],[85,95],[35,95]]);
 assert.equal(constrained({x:4,y:50},p,paper,'compass',10).valid,false);
 assert.equal(constrained({x:200,y:50},{x:210,y:50},paper,'ruler',20).valid,false);
 assert.equal(constrained(o,o,paper,'ruler',75).valid,false);
});
test('Snap in mm queries only eligible vertices, ellipse cardinal points and excludes self',()=>{
 const rect={id:'a',tool:'shape',shape:'rectangle',points:[[10,20],[30,40]]},ellipse={...rect,id:'b',shape:'ellipse',points:[[40,20],[60,40]]};
 const get=anchorIndex([rect,ellipse,{id:'ink',tool:'pen',points:[[99,99]]}],null,paper);
 assert.deepEqual(get({x:29.3,y:20.6},1.1),{x:30,y:20});
 assert.deepEqual(get({x:50.5,y:30},1.1),{x:50,y:30});assert.deepEqual(get({x:40.1,y:30},1.1),{x:40,y:30});
 assert.equal(get({x:40,y:20},1.1),null);assert.equal(get({x:99,y:99},1),null);
 assert.equal(anchorIndex([rect],'a',paper)({x:10,y:20},2),null);
});
