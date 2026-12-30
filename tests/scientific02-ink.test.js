import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/ink/board-geometry.js';
import '../src/core/ink/appearance.js';
import '../src/core/ink/shapes.js';
import '../src/core/ink/ink.js';
const {recognizeHandwriting:recognize,validateModel,clipHandwriting}=QuantumInk;
const line=(points,extra={})=>({id:'s',groupId:'g',tool:'pen',profile:'adaptive-pen-v1',color:'#205270',widthMm:.6,captureScale:3,points,...extra});
const brush=p=>line([[20,80],[150,80]],{tool:'brush',profile:'brush-v2',widthMm:10,angle:45,opacity:1,pressure:p});
function draw(vertices,steps){
 const pts=[];for(let i=1;i<vertices.length;i++){const a=vertices[i-1],b=vertices[i],n=Array.isArray(steps)?steps[i-1]:steps;
  for(let j=0;j<n;j++){const f=j/n;pts.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);}}return [...pts,vertices.at(-1)];
}
function kind(points,expected){
 const s=line(points),source=JSON.stringify(s),a=recognize(s);assert.equal(a?.kind,expected);assert.equal(JSON.stringify(s),source);assert.equal(a.id,s.id);assert.equal(a.groupId,s.groupId);validateModel({version:3,pages:[{id:'p',grid:true,strokes:[a]}]});return a;
}
test('A hand stroke is converted only on request, preserving its id and group',()=>{
 kind([[20,20],[22,20.9],[40,30],[55,38]],'line');
 kind(draw([[20,40],[100,40],[82,31],[100,40],[83,49]],[80,8,7,9]),'arrow');
 const p=Array.from({length:87},(_,i)=>{const a=i/86*Math.PI*2;return [50+18.2*Math.cos(a),57+18*Math.sin(a)];});
 kind(p,'circle');kind(draw([[40,18],[93,46],[42,72],[40,18]],[6,55,11]),'triangle');
});
test('Skewed, rotated rectangle snaps to right angles; scribbles/taps stay unchanged',()=>{
 const a=kind(draw([[30,40],[67,52],[60,75],[23,63],[30,40]],18),'rectangle');
 const [p,q,h]=a.points;assert(Math.abs((p[0]-q[0])*(h[0]-q[0])+(p[1]-q[1])*(h[1]-q[1]))<1e-8);
 assert.equal(recognize(line([[10,10]])),null);assert.equal(recognize(line(draw([[20,60],[28,22],[38,58],[48,25],[57,63],[65,20]],7))),null);
});
test('Pressure-aware capsule keeps low-pressure ink that the nominal radius would cut',()=>{
 const thin=brush([0,0]);const a={x:83,y:83},b={x:90,y:83};assert(clipHandwriting(thin,a,b,.6));assert.equal(clipHandwriting(thin,a,b,.6,true),null);
 const heavy=brush([1,1]),split=clipHandwriting(heavy,a,b,.6,true);assert.equal(split.length,2);assert.deepEqual(split.map(s=>s.points),clipHandwriting(heavy,a,b,.6).map(s=>s.points));
});
test('Eraser uses interpolated pressure, handles a stationary contact and leaves other profiles unchanged',()=>{
 const s=brush([.1,.9]),a={x:85,y:70},b={x:85,y:90},orig=JSON.stringify(s),parts=clipHandwriting(s,a,b,1,true);
 assert.equal(parts.length,2);assert.equal(parts[0].id,s.id);assert.notEqual(parts[1].id,s.id);
 for(const [p,i] of [[parts[0],1],[parts[1],0]]){const x=p.points[i][0],pressure=.1+.8*(x-20)/130;assert(Math.abs(p.pressure[i]-pressure)<1e-8);assert(Math.abs(Math.abs(x-85)-(1+5*(.1+.9*pressure)))<1e-7);}
 assert.equal(JSON.stringify(s),orig);const q={x:85,y:80};assert.equal(clipHandwriting(s,q,q,1,true).length,2);
 const plain=line([[20,80],[150,80]]);assert.deepEqual(clipHandwriting(plain,a,b,1,true).map(x=>x.points),clipHandwriting(plain,a,b,1).map(x=>x.points));
});
