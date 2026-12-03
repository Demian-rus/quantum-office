// Orthographic school drawings. The square on the sheet sets the diameter
// of the enclosing ball. A change of view never changes the drawing scale.
const QW_SOLIDS={
 solidCube:['Куб',{side:4}],
 solidBox:['Прямоугольный параллелепипед',{length:6,width:3,height:4}],
 solidPyramid:['Четырёхугольная пирамида',{side:5,height:5}],
 solidCylinder:['Цилиндр',{radius:2,height:4}],
 solidCone:['Конус',{radius:2,height:4}],
 solidSphere:['Шар',{radius:2}]
};
const qwIsSolid=kind=>Object.hasOwn(QW_SOLIDS,kind);
function qwSolidDefaults(kind){
 return {projection:'orthographic',azimuth:28,elevation:20,hidden:true,...QW_SOLIDS[kind][1]};
}
function qwValidateSolid(o){
 const p=o.solid;
 if(!p||p.projection!=='orthographic'||typeof p.hidden!=='boolean')throw Error('Проверьте проекцию и видимость линий');
 const result={projection:p.projection,hidden:p.hidden};
 for(const k of ['azimuth','elevation',...Object.keys(QW_SOLIDS[o.kind][1])]){
  const [lo,hi]=k==='azimuth'?[-180,180]:k==='elevation'?[-90,90]:[0.1,100];
  if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw Error('Параметр фигуры вне диапазона '+lo+' … '+hi);
  result[k]=p[k];
 }
 return result;
}
function qwSolidFrame(cx,cy,size){
 const r=Math.min(160,Math.max(4,size/2));
 cx=Math.max(r,Math.min(520-r,cx));cy=Math.max(r,Math.min(320-r,cy));
 return {x:cx-r,y:cy-r,x2:cx+r,y2:cy+r};
}
function qwSolidPaths(o){
 const p=o.solid,rad=Math.PI/180,e=p.elevation*rad,s=Math.sin(e),c=Math.cos(e);
 const R=Math.abs(o.x2-o.x)/2,cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2;
 const paths=[],eps=1e-9;
 const n=x=>+x.toFixed(6),xy=v=>n(v.x)+' '+n(v.y);
 function line(a,b,hidden=false){
  if((hidden&&!p.hidden)||Math.hypot(a.x-b.x,a.y-b.y)<eps)return;
  paths.push({hidden,d:'M'+xy(a)+'L'+xy(b),points:[a,b]});
 }
 if(!p.radius){
  const a=p.azimuth*rad,u=Math.cos(a),v=Math.sin(a),eye=[v*c,-u*c,s];
  const x=(p.length||p.side)/2,y=(p.width||p.side)/2,z=(p.height||p.side)/2;
  const k=R/Math.hypot(x,y,z),base=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z]];
  const pyramid=o.kind==='solidPyramid';
  const vertices=base.concat(pyramid?[[0,0,z]]:base.map(([i,j])=>[i,j,z]));
  const screen=vertices.map(([i,j,h])=>({x:cx+k*(u*i+v*j),y:cy+k*(s*(v*i-u*j)-c*h)}));
  // Faces wind outwards. An edge is visible if either incident face
  // faces the viewer. Draw coincident front edges last in axial views.
  const faces=[[3,2,1,0]];
  if(!pyramid)faces.push([4,5,6,7]);
  for(let i=0;i<4;i++){const j=(i+1)%4;faces.push(pyramid?[i,j,4]:[i,j,j+4,i+4]);}
  const edges=new Map();
  for(const face of faces){
   const [A,B,C]=face.map(i=>vertices[i]);
   const b=B.map((t,i)=>t-A[i]),d=C.map((t,i)=>t-A[i]);
   const normal=b.map((_,i)=>b[(i+1)%3]*d[(i+2)%3]-b[(i+2)%3]*d[(i+1)%3]);
   const front=normal.reduce((sum,t,i)=>sum+t*eye[i],0)>eps*Math.hypot(...normal);
   face.forEach((i,f)=>{
    const j=face[(f+1)%face.length],key=Math.min(i,j)+':'+Math.max(i,j);
    edges.set(key,{i,j,visible:front||!!edges.get(key)?.visible});
   });
  }
  for(const {i,j,visible} of edges.values())line(screen[i],screen[j],!visible);
 }else{
  const sphere=o.kind==='solidSphere',k=R/Math.hypot(p.radius,(p.height||0)/2);
  const r=p.radius*k,h=(p.height||0)*k*c,top=cy-h/2,base=cy+h/2,ry=r*s;
  const at=(y,t,b=ry)=>({x:cx+r*Math.cos(t),y:y+b*Math.sin(t)});
  // Exact SVG ellipse arcs. Samples are used solely for pointer selection.
  function arc(y,t,end,hidden=false,b=ry){
   if(hidden&&!p.hidden)return;
   const count=Math.max(2,Math.ceil((end-t)*16));
   const points=Array.from({length:count+1},(_,i)=>at(y,t+(end-t)*i/count,b));
   let d='M'+xy(points[0]);
   const parts=Math.ceil((end-t)/Math.PI);
   for(let i=1;i<=parts;i++)d+='A'+n(r)+' '+n(Math.abs(b))+' 0 0 '+(b>0?1:0)+' '+xy(at(y,t+(end-t)*i/parts,b));
   paths.push({hidden,d,points});
  }
  function rim(y,full){
   if(Math.abs(ry)<eps)line(at(y,0),at(y,Math.PI));
   else if(full)arc(y,0,2*Math.PI);
   else{arc(y,0,Math.PI);arc(y,Math.PI,2*Math.PI,true);}
  }
  if(sphere){
   arc(cy,0,2*Math.PI,false,r);
   if(c>eps)rim(cy,false);
  }else if(o.kind==='solidCylinder'){
   rim(top,s>=0);
   if(h>eps){
    rim(base,s<=0);
    for(const t of [0,Math.PI])line(at(top,t),at(base,t));
   }
  }else if(Math.abs(ry)>=h-eps)rim(base,true);
  else{
   // Tangents from the projected apex meet the rim at sin(t) = -ry/h.
   const t=Math.asin(-ry/h),apex={x:cx,y:top};
   for(const angle of [t,Math.PI-t])line(apex,at(base,angle));
   if(ry<eps)rim(base,true);
   else{arc(base,t,Math.PI-t);arc(base,Math.PI-t,2*Math.PI+t,true);}
  }
 }
 return paths.sort((a,b)=>Number(b.hidden)-Number(a.hidden));
}
function qwSolidSVG(o,stroke,width){
 const dash=' stroke-dasharray="'+(3*width)+' '+(2.4*width)+'"';
 return '<g fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round">'+
  qwSolidPaths(o).map(path=>'<path d="'+path.d+'"'+(path.hidden?dash:'')+'/>').join('')+'</g>';
}
export {QW_SOLIDS,qwIsSolid,qwSolidDefaults,qwValidateSolid,qwSolidFrame,qwSolidPaths,qwSolidSVG};
