import test from 'node:test';
import assert from 'node:assert/strict';
import {qwAngleMeasure,qwResolveDiagram,qwValidateDiagram} from '../src/core/work-model.js';
import {qwAngleArcPoints,qwAngleGeometry,qwHitObject,qwTranslateObject} from '../src/core/work-geometry.js';
import {qwDiagramSVG} from '../src/core/work-content.js';

const rightAngle=()=>({kind:'angle',id:'angle-a',x:80,y:60,x2:120,y2:100,
 vertices:[{x:80,y:100},{x:120,y:100},{x:120,y:60}],radius:14,reflex:false,label:'A'});
const marker=angleRef=>({kind:'rightAngleMark',id:'marker-a',angleRef,size:12,x:0,y:0,x2:8,y2:8,label:''});

test('PRODUCT-UX-03.1D accepts three-point angles while preserving legacy angles',()=>{
 const next=qwValidateDiagram([rightAngle()]);
 assert.deepEqual(next[0].vertices,[{x:80,y:100},{x:120,y:100},{x:120,y:60}]);
 assert.equal(qwAngleMeasure(next[0]),90);
 const legacy=qwValidateDiagram([{kind:'angle',x:80,y:80,x2:140,y2:130,label:'legacy'}]);
 assert.equal(legacy[0].vertices,undefined);
 assert.equal(qwAngleArcPoints(legacy[0]).length>2,true);
 assert.throws(()=>qwValidateDiagram([{...rightAngle(),vertices:[{x:80,y:100},{x:120,y:100},{x:80,y:100}]}]),/совпадать по направлению/);
});

test('angle sector and radius control the rendered arc and selectable geometry',()=>{
 const normal=qwValidateDiagram([rightAngle()])[0],normalGeometry=qwAngleGeometry(normal);
 const reflex=qwValidateDiagram([{...rightAngle(),reflex:true,radius:28}])[0],reflexGeometry=qwAngleGeometry(reflex);
 assert.ok(Math.abs(Math.abs(normalGeometry.delta)-Math.PI/2)<1e-8);
 assert.ok(Math.abs(Math.abs(reflexGeometry.delta)-Math.PI*1.5)<1e-8);
 assert.ok(Math.abs(reflexGeometry.radius-27.2)<1e-8,'the arc stays within both angle arms');
 assert.ok(qwAngleArcPoints(reflex).length>10);
 const middle=qwAngleArcPoints(normal)[Math.floor(qwAngleArcPoints(normal).length/2)];
 assert.equal(qwHitObject(normal,middle,2),true);
 const svg=qwDiagramSVG([normal]);assert.match(svg,/data-qw-angle-arc="true"/);
});

test('linked right-angle marker follows its source and warns when it is no longer 90 degrees',()=>{
 const initial=qwValidateDiagram([rightAngle(),marker('angle-a')]);
 assert.equal(initial[1].angleValid,true);
 assert.equal(initial[1].markerPoints.length,3);
 const [start,corner,end]=initial[1].markerPoints;
 assert.ok(qwHitObject(initial[1],{x:(start.x+corner.x)/2,y:(start.y+corner.y)/2},2));
 const moved=qwValidateDiagram([qwTranslateObject(initial[0],14,8),initial[1]]);
 assert.equal(moved[1].angleValid,true);
 assert.deepEqual(moved[1].markerPoints.map(({x,y})=>({x:x-14,y:y-8})),initial[1].markerPoints);
 const changed=structuredClone(initial[0]);changed.vertices[2].x+=20;
 const invalid=qwValidateDiagram([changed,initial[1]]);
 assert.equal(invalid[0].vertices[2].x,140,'the source geometry keeps its edited coordinate');
 assert.equal(invalid[1].angleValid,false);
 assert.deepEqual(invalid[1].markerPoints,[]);
 assert.match(qwDiagramSVG(invalid),/data-angle-warning="true"/);
 assert.throws(()=>qwValidateDiagram([rightAngle(),marker('missing-angle')]),/связан с углом/);
 assert.throws(()=>qwValidateDiagram([{kind:'angle',x:80,y:80,x2:140,y2:130,label:''},marker('angle-a')]),/по трём точкам/);
 assert.equal(qwResolveDiagram(initial)[1].angleValid,true);
});
