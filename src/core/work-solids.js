// Orthographic school drawings. The square on the sheet sets the diameter
// of the enclosing ball. A change of view never changes the drawing scale.
const QW_SOLIDS={
 solidCube:['Куб',{side:4}],
 solidBox:['Прямоугольный параллелепипед',{length:6,width:3,height:4}],
 solidPyramid:['Четырёхугольная пирамида',{side:5,height:5}],
 solidCylinder:['Цилиндр',{radius:2,height:4}],
 solidCone:['Конус',{radius:2,height:4}],
 solidSphere:['Шар',{radius:2}],
 solidTriPrism:['Треугольная призма',{side:4,height:5}],
 solidTetrahedron:['Правильный тетраэдр',{side:4}],
 solidHexPrism:['Шестиугольная призма',{side:2.5,height:5}],
 solidPyramidFrustum:['Усечённая четырёхугольная пирамида',{side:5,topSide:2.5,height:4}],
 solidConeFrustum:['Усечённый конус',{radius:2.5,topRadius:1.25,height:4}],
 solidHemisphere:['Полушарие',{radius:2}]
};
const qwIsSolid=kind=>Object.hasOwn(QW_SOLIDS,kind);
function qwSolidDefaults(kind){
 const triangular=kind==='solidTriPrism'||kind==='solidTetrahedron';
 return {projection:'orthographic',azimuth:triangular?12:28,elevation:triangular?24:20,hidden:true,...QW_SOLIDS[kind][1]};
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
// Parallel regular rings share their winding. A single top vertex closes
// a pyramid. The tetrahedron uses the height and circumcentre of a regular solid.
function qwSolidMesh(kind,p){
 const tetra=kind==='solidTetrahedron',tri=tetra||kind==='solidTriPrism';
 const count=tri?3:kind==='solidHexPrism'?6:4;
 const height=tetra?p.side*Math.sqrt(2/3):p.height||p.side;
 const bottom=tetra?-height/4:-height/2,top=bottom+height;
 const x=(p.length||p.side)/2,y=(p.width||p.side)/2;
 const base=count===4?[[-x,-y,bottom],[x,-y,bottom],[x,y,bottom],[-x,y,bottom]]:
  Array.from({length:count},(_,i)=>{
   const angle=2*Math.PI*i/count+Math.PI/2,r=p.side/(2*Math.sin(Math.PI/count));
   return [r*Math.cos(angle),r*Math.sin(angle),bottom];
  });
 const pyramid=tetra||kind==='solidPyramid',ratio=p.topSide?p.topSide/p.side:1;
 const vertices=base.concat(pyramid?[[0,0,top]]:base.map(([i,j])=>[i*ratio,j*ratio,top]));
 const ring=base.map((_,i)=>i),faces=[ring.slice().reverse()];
 if(!pyramid)faces.push(ring.map(i=>i+count));
 for(const i of ring){const j=(i+1)%count;faces.push(pyramid?[i,j,count]:[i,j,j+count,i+count]);}
 return {vertices,faces};
}

// In axial views a rear edge can project onto all or part of a front edge.
// Subtract already painted intervals, prioritising visible strokes.
function qwDistinctEdges(edges,emit){
 const painted=[];
 for(const {a,b,visible} of edges.sort((u,v)=>Number(v.visible)-Number(u.visible))){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(len<1e-9)continue;
  const distance=p=>Math.abs((p.x-a.x)*dy-(p.y-a.y)*dx)/len;
  const at=p=>((p.x-a.x)*dx+(p.y-a.y)*dy)/(len*len);
  const point=t=>({x:a.x+t*dx,y:a.y+t*dy});
  let intervals=[[0,1]];
  for(const [u,v] of painted){
   if(distance(u)>1e-8||distance(v)>1e-8)continue;
   const lo=Math.min(at(u),at(v)),hi=Math.max(at(u),at(v));
   intervals=intervals.flatMap(([l,h])=>[[l,Math.min(h,lo)],[Math.max(l,hi),h]].filter(([i,j])=>j-i>1e-10));
  }
  for(const [i,j] of intervals)emit(point(i),point(j),!visible);
  painted.push([a,b]);
 }
}
function qwSolidPaths(o){
 const p=o.solid,rad=Math.PI/180,e=p.elevation*rad,s=Math.sin(e),c=Math.cos(e);
 const R=Math.abs(o.x2-o.x)/2,cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2;
 const paths=[],eps=1e-9;
 const n=x=>+x.toFixed(10),xy=v=>n(v.x)+' '+n(v.y);
 function line(a,b,hidden=false){
  if((hidden&&!p.hidden)||Math.hypot(a.x-b.x,a.y-b.y)<eps)return;
  paths.push({hidden,d:'M'+xy(a)+'L'+xy(b),points:[a,b]});
 }
 if(!p.radius){
  const a=p.azimuth*rad,u=Math.cos(a),v=Math.sin(a),eye=[v*c,-u*c,s];
  const {vertices,faces}=qwSolidMesh(o.kind,p);
  const k=R/Math.max(...vertices.map(v=>Math.hypot(...v)));
  const screen=vertices.map(([i,j,h])=>({x:cx+k*(u*i+v*j),y:cy+k*(s*(v*i-u*j)-c*h)}));
  // An edge is visible if either incident face faces the viewer.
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
  qwDistinctEdges([...edges.values()].map(({i,j,visible})=>({a:screen[i],b:screen[j],visible})),line);
 }else{
  const sphere=o.kind==='solidSphere',half=o.kind==='solidHemisphere';
  const upper=p.topRadius??(o.kind==='solidCylinder'?p.radius:0);
  const scale=R/Math.hypot(Math.max(p.radius,upper),(p.height||0)/2);
  const r=p.radius*scale,q=upper*scale,h=(p.height||0)*scale*c;
  const top=cy-h/2,base=cy+h/2;
  const at=(y,t,rx,ry)=>({x:cx+rx*Math.cos(t),y:y+ry*Math.sin(t)});
  // Arcs of at most a quarter turn avoid numerical ambiguity at a half turn.
  function arc(y,rx,ry,t,end,hidden=false){
   if((hidden&&!p.hidden)||rx<eps||end-t<eps)return;
   const count=Math.max(2,Math.ceil((end-t)*20));
   const points=Array.from({length:count+1},(_,i)=>at(y,t+(end-t)*i/count,rx,ry));
   let d='M'+xy(points[0]);
   const parts=Math.ceil((end-t)/(Math.PI/2));
   for(let i=1;i<=parts;i++)d+='A'+n(rx)+' '+n(Math.abs(ry))+' 0 0 '+(ry>0?1:0)+' '+xy(at(y,t+(end-t)*i/parts,rx,ry));
   paths.push({hidden,d,points,arc:{cx,cy:y,rx,ry,t,end}});
  }
  function rim(y,radius,full,t=0,obscured=false){
   if(radius<eps)return;
   const ry=radius*s;
   if(Math.abs(ry)<eps)line({x:cx-radius,y},{x:cx+radius,y},obscured);
   else if(full)arc(y,radius,ry,0,2*Math.PI,obscured);
   else{arc(y,radius,ry,t,Math.PI-t);arc(y,radius,ry,Math.PI-t,2*Math.PI+t,true);}
  }
  if(sphere||half){
   if(sphere||c<=eps)arc(cy,r,r,0,2*Math.PI);
   else arc(cy,r,r,Math.PI,2*Math.PI);
   if(c>eps)rim(cy,r,half&&s<=0);
  }else{
   // Both generators touch both rims at sin(t) = -(r-q) sin(e) / h.
   // Beyond grazing incidence one projected disk contains the other.
   const delta=(r-q)*s;
   if(Math.abs(delta)>=h-eps){
    if(h<eps&&Math.abs(r-q)<eps)rim(base,r,true);
    else{
     rim(base,r,true,0,s>0&&q>r);
     rim(top,q,true,0,s<0&&r>q);
    }
   }else{
    const t=Math.asin(-delta/h);
    rim(top,q,s>=0,t);rim(base,r,s<=0,t);
    for(const angle of [t,Math.PI-t])line(at(top,angle,q,q*s),at(base,angle,r,r*s));
   }
  }
 }
 return paths.sort((a,b)=>Number(b.hidden)-Number(a.hidden));
}
function qwSolidSVG(o,stroke,width){
 // Fit whole dashes to a hidden edge. Flat ends stop at the mathematical
 // vertices, including at large pen widths. Closed curves get a regular seam.
 function dash(path){
  if(!path.hidden)return '';
  const length=path.points.reduce((sum,p,i,ps)=>i?sum+Math.hypot(p.x-ps[i-1].x,p.y-ps[i-1].y):0,0);
  const closed=path.arc&&Math.abs(path.arc.end-path.arc.t-2*Math.PI)<1e-8;
  const count=Math.max(2,Math.round(length/(5*width)));
  const unit=100/(count*5-(closed?0:2));
  return ' pathLength="100" stroke-linecap="butt" stroke-dasharray="'+3*unit+' '+2*unit+'"';
 }
 return '<g fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round">'+
  qwSolidPaths(o).map(path=>'<path d="'+path.d+'"'+dash(path)+'/>').join('')+'</g>';
}
export {QW_SOLIDS,qwSolidMesh,qwIsSolid,qwSolidDefaults,qwValidateSolid,qwSolidFrame,qwSolidPaths,qwSolidSVG};
