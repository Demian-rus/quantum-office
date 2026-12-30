import test from 'node:test';
import assert from 'node:assert/strict';
import {qwSolidMesh,qwSolidDefaults,qwValidateSolid,qwSolidSVG,qs4DefaultPoints,qs4ResolvePoints,qs4PolySection,qs4SpaceMeasure,qs4SpaceLines,qs4RoundSection,qs4SpatialProject} from '../src/core/work-solids.js';
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' != '+b),p=(kind,o={})=>({...qwSolidDefaults(kind),section:true,...o}),obj=(kind,solid)=>({kind,solid,x:10,y:15,x2:280,y2:285}),dot=(u,v)=>u.reduce((s,n,i)=>s+n*v[i],0),spec=(ref,u=.5,v=1/3)=>({ref,u,v}),cp=p('solidCube'),mesh=qwSolidMesh('solidCube',cp);
test('three actual edge midpoints cut the cube into a regular hexagon; facet coordinates, face/line inclination and real lengths remain invariant under perspective',()=>{
 const s={...cp,sectionPoints:qs4DefaultPoints('solidCube',mesh),measureLine:'0:6',compareLine:'0:1',projection:'perspective'};
 const t=qs4PolySection('solidCube',s,mesh);assert.equal(t.points.length,6);near(t.area,12*Math.sqrt(3));for(const v of t.anchors)near(dot(v,t.normal),t.d);
 const lines=qs4SpaceLines('solidCube',mesh),m=qs4SpaceMeasure(lines.find(x=>x.id==='0:6'),lines.find(x=>x.id==='0:1'),t);near(m.length,4*Math.sqrt(3));near(m.planeAngle,90);near(m.lineAngle,Math.atan(Math.sqrt(2))*180/Math.PI);near(qs4SpaceMeasure(lines[0],lines[0],null).lineAngle,0);
 const model=obj('solidCube',s);assert.deepEqual(qwValidateSolid(model),s);const svg=qwSolidSVG(model,'#345',1.8);assert.ok(svg.includes('data-solid-section="6"')&&svg.includes('data-spatial-anchor="2"')&&svg.includes('data-measure-line="1"'));assert.ok(!/NaN|Infinity|undefined/.test(svg));
 const cam=qs4SpatialProject(model,mesh.vertices);for(const v of mesh.vertices){const xy=cam.project(v);assert.ok(Math.hypot(xy[0]-145,xy[1]-150)<=135+1e-7);}
 const t2=qs4PolySection('solidCube',{...s,sectionPoints:[spec('f:0:1',.3,.4),spec('e:0:4',.24),spec('v:6')]});assert.ok(t2.area>0);for(const a of t2.anchors)near(dot(t2.normal,a),t2.d);
 const small=qs4PolySection('solidCube',{...s,side:2});near(small.area,t.area/4);assert.deepEqual(t.anchors,[[2,0,-2],[-2,2,0],[0,-2,2]]);
});
test('degenerate through-three-point input gives no fabricated plane; invalid references/weights cannot enter saved model',()=>{
 for(const a of [[spec('v:0'),spec('v:0'),spec('v:0')],[spec('v:0'),spec('v:1'),spec('e:0:1')]]){const s=qs4PolySection('solidCube',{...cp,sectionPoints:a});assert.match(s.error,/плоскость не определена/);assert.equal(s.points.length,0);assert.equal(s.normal,undefined);}
 for(const bad of [[spec('v:99'),spec('v:0'),spec('v:1')],[spec('v:0'),spec('e:0:1',2),spec('v:1')],[spec('v:0')]])assert.throws(()=>qs4ResolvePoints('solidCube',mesh,bad));
 assert.throws(()=>qwValidateSolid(obj('solidCube',{...cp,measureLine:'0:99'})));assert.throws(()=>qwValidateSolid(obj('solidCylinder',p('solidCylinder',{projection:'perspective'}))));
});
test('sphere: every perimeter point lies on both the exact sphere and plane, arbitrary orientations, central, offset and tangent sections',()=>{
 for(const tilt of [0,39.12,90,150,180])for(const offset of [-100,-65,0,60,100]){
  const o=p('solidSphere',{radius:5,sectionTilt:tilt,sectionAzimuth:-132,sectionOffset:offset}),s=qs4RoundSection('solidSphere',o);near(s.area,Math.PI*(25-(5*offset/100)**2));assert.equal(s.points.length,Math.abs(offset)===100?1:160);
  for(const a of s.points){near(dot(a,s.normal),s.d);near(Math.hypot(...a),5);}
 }
});
test('finite cylinder: oblique ellipse, rectangle, cap, tangency, clipped ellipse and unrounded published model',()=>{
 const o=p('solidCylinder',{height:8,radius:2,sectionAzimuth:45,sectionTilt:30,sectionOffset:0}),s=qs4RoundSection('solidCylinder',o);assert.equal(s.type,'Эллипс');near(s.area,Math.PI*4/Math.cos(Math.PI/6));
 for(const [tilt,off,area] of [[0,0,4*Math.PI],[180,100,4*Math.PI],[90,0,32],[90,50,16*Math.sqrt(3)],[90,100,0],[90,-100,0],[45,100,0],[135,-100,0]]){const c=qs4RoundSection('solidCylinder',{...o,sectionTilt:tilt,sectionOffset:off});near(c.area,area,1e-6);if(area===0)assert.ok(c.points.length<=2,c.points.length);}
 const cap=qs4RoundSection('solidCylinder',{...o,sectionTilt:65,sectionOffset:12});assert.match(cap.type,/основан/);assert.ok(cap.area>0);for(const a of cap.points){near(dot(a,cap.normal),cap.d);assert.ok(Math.hypot(...a.slice(0,2))<=2+1e-7&&Math.abs(a[2])<=4+1e-7);}
 assert.ok(qwSolidSVG(obj('solidCylinder',o),'#123',2).includes('data-round-section='));assert.deepEqual(qwValidateSolid(obj('solidCylinder',o)),o);
});
test('finite cone: central axial triangle, horizontal circle, apex, oblique boundaries and a frustum; all sampled points stay on the true body',()=>{
 const base=p('solidCone',{height:5,radius:3,sectionAzimuth:20,sectionTilt:90,sectionOffset:0}),q=(tilt,off)=>qs4RoundSection('solidCone',{...base,sectionTilt:tilt,sectionOffset:off});near(q(90,0).area,15);near(q(0,0).area,2.25*Math.PI);near(q(0,-100).area,9*Math.PI);near(q(0,100).area,0);assert.equal(q(90,0).type,'Треугольник');
 for(const tilt of [5,31,67,90,127,162])for(const off of [-99,-60,0,40,90,100]){const s=q(tilt,off);for(const a of s.points){near(dot(s.normal,a),s.d);assert.ok(Math.abs(a[2])<=2.5+1e-6);assert.ok(Math.hypot(a[0],a[1])<=3*(2.5-a[2])/5+1e-6);}}
 const f=qs4RoundSection('solidConeFrustum',p('solidConeFrustum',{height:6,radius:3,topRadius:1,sectionTilt:90,sectionOffset:0}));near(f.area,24,1e-6);
});
