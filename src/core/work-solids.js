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
// v0.4 readers and migration fixtures rely on the original twelve-entry registry.
// Current rendering, model checks and both interactive editors use this superset.
const QW_SOLIDS_ALL={...QW_SOLIDS,
 solidRegularPrism:['Правильная n-угольная призма',{n:5,side:3,height:5}],
 solidRegularPyramid:['Правильная n-угольная пирамида',{n:5,side:3,height:5}],
 solidOctahedron:['Правильный октаэдр',{side:4}],
 solidIcosahedron:['Правильный икосаэдр',{side:3}],
 solidDodecahedron:['Правильный додекаэдр',{side:2}],
 solidObliquePrism:['Наклонная призма',{n:4,side:4,height:5,shiftX:2,shiftY:1}]
};
const qwIsSolid=kind=>Object.hasOwn(QW_SOLIDS_ALL,kind);
const qwSolidRange=key=>key==='azimuth'?[-180,180]:key==='elevation'?[-90,90]:key==='n'?[3,12]:['shiftX','shiftY'].includes(key)?[-100,100]:[.1,100];
const qwSolidDimensionLabels={side:'Сторона',length:'Длина',width:'Ширина',height:'Высота',radius:'Радиус',topRadius:'Верхний радиус',topSide:'Верхняя сторона',n:'Сторон основания',shiftX:'Сдвиг X',shiftY:'Сдвиг Y'};
const qwSolidN=(kind,p={})=>['solidTetrahedron','solidTriPrism'].includes(kind)?3:kind==='solidHexPrism'?6:(['solidRegularPrism','solidRegularPyramid','solidObliquePrism'].includes(kind)?p.n||5:4);
const qwSolidNamedN=(kind,m)=>['solidRegularPrism','solidObliquePrism'].includes(kind)?m.vertices.length/2:kind==='solidRegularPyramid'?m.vertices.length-1:undefined;
const qwSolidRoundSectionSupported=kind=>['solidSphere','solidCylinder','solidCone','solidConeFrustum'].includes(kind);

function qwSolidDefaults(kind){
 const triangular=kind==='solidTriPrism'||kind==='solidTetrahedron';
 return {projection:'orthographic',azimuth:triangular?12:28,elevation:triangular?24:20,hidden:true,...QW_SOLIDS_ALL[kind][1]};
}
function qwValidateSolid(o){
 const p=o.solid;
 if(!p||!['orthographic','perspective'].includes(p.projection)||(p.radius&&p.projection==='perspective')||typeof p.hidden!=='boolean')throw Error('Проверьте проекцию и видимость линий');
 const result={projection:p.projection,hidden:p.hidden};
 for(const k of ['azimuth','elevation',...Object.keys(QW_SOLIDS_ALL[o.kind][1])]){
  const [lo,hi]=qwSolidRange(k);
  if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi||(k==='n'&&!Number.isInteger(p[k])))throw Error('Параметр фигуры вне диапазона '+lo+' … '+hi);
  result[k]=p[k];
 }
 if(!p.radius){
  const mesh=qwSolidMesh(o.kind,result);
  if(p.sectionPoints!==undefined){qs4ResolvePoints(o.kind,mesh,p.sectionPoints);result.sectionPoints=p.sectionPoints.map(({ref,u,v})=>({ref,u,v}));}
  for(const key of ['measureLine','compareLine'])if(p[key]!==undefined){if(!qs4SpaceLines(o.kind,mesh).some(line=>line.id===p[key]))throw Error('Недопустимая измеряемая прямая');result[key]=p[key];}
 }
 if(p.radius&&p.axis!==undefined){if(typeof p.axis!=='boolean')throw Error('Неверный переключатель оси');result.axis=p.axis;}
 if(!p.radius||qwSolidRoundSectionSupported(o.kind)){
  for(const key of (p.radius?['section']:['vertexNames','section']))if(p[key]!==undefined){if(typeof p[key]!=='boolean')throw Error('Неверный переключатель: '+key);result[key]=p[key];}
  for(const [key,min,max] of [['faceOpacity',0,100],['sectionTilt',0,180],['sectionAzimuth',-180,180],['sectionOffset',-100,100]])if(p[key]!==undefined){if(!Number.isFinite(p[key])||p[key]<min||p[key]>max)throw Error('Недопустимый параметр сечения: '+key);result[key]=p[key];}
  if(!p.radius&&p.diagonal!==undefined&&p.diagonal!==''){const m=qwSolidMesh(o.kind,result);if(!qwSolidDiagonals(m.vertices,m.faces).some(v=>v.id===p.diagonal))throw Error('Эти вершины не задают диагональ');result.diagonal=p.diagonal;}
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
 const count=qwSolidN(kind,p);
 if(kind==='solidIcosahedron'||kind==='solidDodecahedron'){
  const phi=(1+Math.sqrt(5))/2,d=kind==='solidDodecahedron',sig=[-1,1],vertices=[];
  if(d)for(const x of sig)for(const y of sig)for(const z of sig)vertices.push([x,y,z]);
  const a=d?1/phi:1;
  for(const x of sig)for(const y of sig)vertices.push([0,x*a,y*phi]);
  for(const x of sig)for(const y of sig)vertices.push([x*a,y*phi,0]);
  for(const x of sig)for(const y of sig)vertices.push([x*phi,0,y*a]);
  const scale=p.side*(d?phi/2:.5),faces=d?[[0,12,1,17,16],[0,16,2,10,8],[0,8,4,14,12],[1,9,11,3,17],[1,12,14,5,9],[2,16,17,3,13],[2,13,15,6,10],[3,11,7,15,13],[4,18,19,5,14],[4,8,10,6,18],[5,19,7,11,9],[6,15,7,19,18]]:[[0,8,2],[0,2,10],[0,6,4],[0,4,8],[0,10,6],[1,3,9],[1,11,3],[1,4,6],[1,9,4],[1,6,11],[2,5,7],[2,8,5],[2,7,10],[3,7,5],[3,5,9],[3,11,7],[4,9,8],[5,8,9],[6,10,11],[7,11,10]];
  return {vertices:vertices.map(v=>v.map(x=>x*scale)),faces};
 }
 if(kind==='solidOctahedron'){
  const r=p.side/2,h=p.side/Math.sqrt(2),vertices=[[-r,-r,0],[r,-r,0],[r,r,0],[-r,r,0],[0,0,h],[0,0,-h]],faces=[];
  for(let i=0;i<4;i++){const j=(i+1)%4;faces.push([i,j,4],[j,i,5]);}
  return {vertices,faces};
 }
 const height=tetra?p.side*Math.sqrt(2/3):p.height||p.side;
 const bottom=tetra?-height/4:-height/2,top=bottom+height;
 const x=(p.length||p.side)/2,y=(p.width||p.side)/2;
 const base=count===4?[[-x,-y,bottom],[x,-y,bottom],[x,y,bottom],[-x,y,bottom]]:
  Array.from({length:count},(_,i)=>{
   const angle=2*Math.PI*i/count+Math.PI/2,r=p.side/(2*Math.sin(Math.PI/count));
   return [r*Math.cos(angle),r*Math.sin(angle),bottom];
  });
 const pyramid=tetra||kind==='solidPyramid'||kind==='solidRegularPyramid',ratio=p.topSide?p.topSide/p.side:1;
 const sx=kind==='solidObliquePrism'?p.shiftX:0,sy=kind==='solidObliquePrism'?p.shiftY:0;
 const vertices=base.map(([i,j,h])=>[i-sx/2,j-sy/2,h]).concat(pyramid?[[0,0,top]]:base.map(([i,j])=>[i*ratio+sx/2,j*ratio+sy/2,top]));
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
  const camera=p.projection==='perspective'?qs4SpatialProject(o,vertices):null;
  const screen=camera?vertices.map(v=>{const [x,y]=camera.project(v);return {x,y};}):vertices.map(([i,j,h])=>({x:cx+k*(u*i+v*j),y:cy+k*(s*(v*i-u*j)-c*h)}));
  // An edge is visible if either incident face faces the viewer.
  const edges=new Map();
  for(const face of faces){
   const [A,B,C]=face.map(i=>vertices[i]);
   const b=B.map((t,i)=>t-A[i]),d=C.map((t,i)=>t-A[i]);
   const normal=b.map((_,i)=>b[(i+1)%3]*d[(i+2)%3]-b[(i+2)%3]*d[(i+1)%3]);
   const view=camera?eye.map((x,i)=>4*camera.radius*x-A[i]):eye;
   const front=normal.reduce((sum,t,i)=>sum+t*view[i],0)>eps*Math.hypot(...normal);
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
// Convex-polyhedron sections are intersections of a one-parameter family of
// planes with the model's real edges. Projection is performed only afterwards.
function qwSolidSection(vertices,faces,tilt=54.735610317,azimuth=45,offset=0){
 const rad=Math.PI/180,t=tilt*rad,a=azimuth*rad,n=[Math.sin(t)*Math.cos(a),Math.sin(t)*Math.sin(a),Math.cos(t)];
 const dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0),sub=(u,v)=>u.map((x,i)=>x-v[i]);
 const distances=vertices.map(v=>dot(v,n)),lo=Math.min(...distances),hi=Math.max(...distances),d=(lo+hi)/2+offset/200*(hi-lo);
 const eps=1e-8*Math.max(1,...vertices.map(p=>Math.hypot(...p))),points=[],unique=new Set();
 const add=p=>{if(!points.some(q=>Math.hypot(...sub(p,q))<=eps))points.push(p);};
 for(const face of faces)for(let k=0;k<face.length;k++){
  const i=face[k],j=face[(k+1)%face.length],key=Math.min(i,j)+':'+Math.max(i,j);if(unique.has(key))continue;unique.add(key);
  const x=distances[i]-d,y=distances[j]-d,P=vertices[i],Q=vertices[j];
  if(Math.abs(x)<=eps)add(P);if(Math.abs(y)<=eps)add(Q);
  if((x>eps&&y< -eps)||(x< -eps&&y>eps)){const u=x/(x-y);add(P.map((v,k)=>v+u*(Q[k]-v)));}
 }
 if(points.length<3)return {normal:n,d,points,area:0};
 const e1=[-Math.sin(a),Math.cos(a),0],e2=[-Math.cos(t)*Math.cos(a),-Math.cos(t)*Math.sin(a),Math.sin(t)],center=n.map((_,k)=>points.reduce((s,p)=>s+p[k],0)/points.length);
 const uv=p=>[dot(sub(p,center),e1),dot(sub(p,center),e2)];
 points.sort((p,q)=>{const u=uv(p),v=uv(q);return Math.atan2(u[1],u[0])-Math.atan2(v[1],v[0]);});
 const area=Math.abs(points.reduce((sum,p,i)=>{const u=uv(p),v=uv(points[(i+1)%points.length]);return sum+u[0]*v[1]-u[1]*v[0];},0))/2;
 return {normal:n,d,points,area};
}
// Spatial constructions use real model coordinates. A face location is a convex
// combination in a triangle of its fan; edge points survive changes in dimensions.
const qs4Sub=(a,b)=>a.map((v,i)=>v-b[i]),qs4Dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),qs4Mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const qs4Cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function qs4SpatialReferences(kind,m){
 const name=i=>qwSolidVertexName(kind,i,qwSolidNamedN(kind,m)),refs=m.vertices.map((_,i)=>({id:'v:'+i,name:'Вершина '+name(i),indices:[i]})),edges=new Set();
 m.faces.forEach((face,fi)=>{
  face.forEach((u,i)=>{const v=face[(i+1)%face.length],lo=Math.min(u,v),hi=Math.max(u,v),k='e:'+lo+':'+hi;if(!edges.has(k)){edges.add(k);refs.push({id:k,name:'Ребро '+name(lo)+name(hi),indices:[lo,hi]});}});
  for(let i=1;i<face.length-1;i++){const indices=[face[0],face[i],face[i+1]];refs.push({id:'f:'+fi+':'+i,name:'Грань '+face.map(name).join('')+' · △'+indices.map(name).join(''),indices});}
 });return refs;
}
function qs4DefaultPoints(kind,m){
 const ids=kind==='solidCube'||kind==='solidBox'?['e:1:2','e:3:7','e:4:5']:['v:0','v:1','v:2'];
 return ids.map(ref=>({ref,u:.5,v:1/3}));
}
function qs4ResolvePoints(kind,m,specs){
 const refs=new Map(qs4SpatialReferences(kind,m).map(x=>[x.id,x]));
 if(!Array.isArray(specs)||specs.length!==3)throw Error('Для плоскости нужны ровно три точки');
 return specs.map(s=>{
  if(!s||!refs.has(s.ref)||![s.u,s.v].every(k=>Number.isFinite(k)&&k>=0&&k<=1))throw Error('Недопустимая опорная точка сечения');
  const [a,b,c]=refs.get(s.ref).indices.map(i=>m.vertices[i]);return c?qs4Mix(qs4Mix(a,b,s.u),c,s.v):b?qs4Mix(a,b,s.u):a.slice();
 });
}
function qs4PolySection(kind,p,m=qwSolidMesh(kind,p)){
 if(!p.sectionPoints)return qwSolidSection(m.vertices,m.faces,p.sectionTilt??54.735610317,p.sectionAzimuth??45,p.sectionOffset??0);
 const anchors=qs4ResolvePoints(kind,m,p.sectionPoints),[a,b,c]=anchors,ab=qs4Sub(b,a),ac=qs4Sub(c,a),cross=qs4Cross(ab,ac),len=Math.hypot(...cross);
 if(len<=1e-10*Math.max(...m.vertices.map(v=>Math.hypot(...v)))**2)return {anchors,points:[],area:0,error:'Точки совпадают или лежат на одной прямой: плоскость не определена.'};
 const n=cross.map(x=>x/len),d=qs4Dot(a,n),dist=m.vertices.map(v=>qs4Dot(v,n)),lo=Math.min(...dist),hi=Math.max(...dist),deg=180/Math.PI;
 return {...qwSolidSection(m.vertices,m.faces,Math.atan2(Math.hypot(n[0],n[1]),n[2])*deg,Math.atan2(n[1],n[0])*deg,100*(2*d-lo-hi)/(hi-lo)),anchors};
}
function qs4SpaceLines(kind,m){
 const lines=[];m.vertices.forEach((v,i)=>{for(let j=i+1;j<m.vertices.length;j++){const dir=qs4Sub(m.vertices[j],v);lines.push({id:i+':'+j,name:qwSolidVertexName(kind,i,qwSolidNamedN(kind,m))+qwSolidVertexName(kind,j,qwSolidNamedN(kind,m)),dir,length:Math.hypot(...dir)});}});return lines;
}
function qs4SpaceMeasure(line,other,section){
 const clamp=v=>Math.min(1,Math.max(0,Math.abs(v))),deg=180/Math.PI;
 return {length:line.length,lineAngle:other?Math.acos(clamp(qs4Dot(line.dir,other.dir)/line.length/other.length))*deg:null,
  planeAngle:section?.normal?Math.asin(clamp(qs4Dot(line.dir,section.normal)/line.length))*deg:null};
}
function qs4SpatialProject(o,vertices){
 const p=o.solid,rad=Math.PI/180,a=rad*p.azimuth,e=rad*p.elevation,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e),R=(o.x2-o.x)/2;
 const cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2,w=vertices?Math.max(...vertices.map(v=>Math.hypot(...v))):Math.hypot(Math.max(p.radius,p.topRadius||0),(p.height||0)/2),k=R/w;
 const eye=[sa*ce,-ca*ce,se],depth=v=>qs4Dot(eye,v);
 function project([x,y,z]){const gain=p.projection==='perspective'?Math.sqrt(15)/(4-depth([x,y,z])/w):1;
  return [cx+k*gain*(ca*x+sa*y),cy+k*gain*(se*(sa*x-ca*y)-ce*z)];}
 return {depth,eye,project,radius:w};
}
// Solid of revolution: n=(sin(t),0,cos(t)) in a rotated horizontal basis.
// At any height z the chord satisfies x=(d−z cos(t))/sin(t) and
// y²<=r(z)²−x². The finite end caps are retained; r(z) is affine.
function qs4RoundSection(kind,p){
 const rad=Math.PI/180,t=(p.sectionTilt??35)*rad,a=(p.sectionAzimuth??35)*rad,S=Math.sin(t),C=Math.cos(t),ca=Math.cos(a),sa=Math.sin(a),n=[S*ca,S*sa,C],offset=(p.sectionOffset??0)/100;
 const R=p.radius,radial=(x,y,z)=>[x*ca-y*sa,x*sa+y*ca,z],N=80,enc=(normal,d,points,area,type)=>({normal,d,points,area,type});
 if(kind==='solidSphere'){
  const d=offset*R,r=Math.sqrt(Math.max(0,(R-d)*(R+d))),mid=n.map(x=>x*d);
  const pts=r===0?[mid]:Array.from({length:2*N},(_,i)=>{const w=i*Math.PI/N;return radial(d*S+r*C*Math.cos(w),r*Math.sin(w),d*C-r*S*Math.cos(w));});
  return enc(n,d,pts,Math.PI*r*r,r?'Круг':'Точка касания');
 }
 if(!['solidCylinder','solidCone','solidConeFrustum'].includes(kind))return null;
 const h=p.height/2,A=R,B=p.topRadius??(kind==='solidCylinder'?R:0),lo=Math.min(-h*C-S*A,h*C-S*B),hi=Math.max(-h*C+S*A,h*C+S*B),d=(lo+hi+offset*(hi-lo))/2;
 const radius=z=>(A+B)/2+(B-A)*z/(2*h),eps=1e-10*Math.max(1,R,h,B);
 if(Math.abs(S)<1e-8){
  const z=Math.min(h,Math.max(-h,d/C)),r=radius(z);
  return enc(n,d,r<=eps?[radial(0,0,z)]:Array.from({length:2*N},(_,j)=>radial(r*Math.cos(Math.PI*j/N),r*Math.sin(Math.PI*j/N),z)),Math.PI*r*r,r<=eps?'Вершина':'Круг');
 }
 let z0=-h,z1=h;
 // Two linear half-spaces: S r(z) ± (d−z C) >= 0.
 for(const sign of [-1,1]){
  const g0=S*A+sign*(d+h*C),g1=S*B+sign*(d-h*C);
  if(g0< -eps&&g1< -eps)return enc(n,d,[],0,'Нет пересечения');
  if(Math.abs(g1-g0)>eps){const z=-h-2*h*g0/(g1-g0);if(g0< -eps)z0=Math.max(z0,z);if(g1< -eps)z1=Math.min(z1,z);}
 }
 if(z0>z1+eps)return enc(n,d,[],0,'Нет пересечения');
 const x=z=>(d-C*z)/S,half=z=>Math.sqrt(Math.max(0,(radius(z)-Math.abs(x(z)))*(radius(z)+Math.abs(x(z)))));
 if(z1-z0<=eps){const z=(z0+z1)/2,y=half(z);return enc(n,d,y<=Math.sqrt(eps)*2?[radial(x(z),0,z)]:[radial(x(z),-y,z),radial(x(z),y,z)],0,y<=Math.sqrt(eps)*2?'Точка касания':'Отрезок');}
 if(half((z1+z0)/2)<=eps)return enc(n,d,[radial(x(z0),0,z0),radial(x(z1),0,z1)],0,'Отрезок касания');
 const upper=[],lower=[];let integral=0;
 for(let j=0;j<=N;j++){const w=j*Math.PI/N,z=z0+(z1-z0)*(1-Math.cos(w))/2,y=half(z);upper.push(radial(x(z),y,z));if(j!==0&&j!==N||y>eps)lower.push(radial(x(z),-y,z));
  integral+=(j===0||j===N?1:j%2?4:2)*y*Math.sin(w);
 }
 const area=integral*Math.PI/(3*N)*(z1-z0)/S;
 const cap=z=>Math.abs(Math.abs(z)-h)<eps&&half(z)>1e-6*Math.max(1,R,B);
 const type=Math.abs(C)<1e-10&&kind==='solidCylinder'?'Прямоугольник':Math.abs(C)<1e-10&&kind==='solidCone'&&Math.abs(d)<eps?'Треугольник':
  !cap(z0)&&!cap(z1)?'Эллипс':'Сечение с границей на основании';
 return enc(n,d,upper.concat(lower.reverse()),area,type);
}
function qs4ShowRoundPlate(o){
 const section=qs4RoundSection(o.kind,o.solid);if(!section)return {back:'',front:''};
 const {project}=qs4SpatialProject(o,null),pts=section.points.map(project),xy=pts.map(p=>p.map(c=>Number(c.toFixed(5))).join(',')).join(' ');
 if(pts.length>2)return {back:'<polygon data-round-section="1" points="'+xy+'" fill="#d79c32" fill-opacity=".32" stroke="#996315" stroke-width="1.45" stroke-linejoin="round"/>',front:''};
 return {back:'',front:pts.length===2?'<polyline data-round-section="1" points="'+xy+'" stroke="#996315" stroke-width="2"/>':pts.length?'<circle data-round-section="1" cx="'+pts[0][0]+'" cy="'+pts[0][1]+'" r="2.4" fill="#996315"/>':''};
}
// Ink's physical, printable labels use the same projected vertices, but unlike
// the full-size diagram editor their screen bounds may be only 30–40 mm.
function inkSolidLabels(o,vertices,project,physicalSize) {
 if(!physicalSize)return null;
 const used=[],clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),all=vertices.map(project),
   fs=clamp(2.8*(o.x2-o.x)/physicalSize,9,20),w=o.x2-o.x,cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2;
 return (x,y,text,anchor=false)=>{
  const font=anchor?fs*1.04:fs,hw=font*(text.length>1?.59:.39),hh=font*.51,rad=Math.atan2(y-cy,x-cx);let best;
  // Choose the closest outward position which does not collide with another
  // label, cover an incident vertex, or drift outside the physical frame.
  for(const dist of [.9,1.35,1.8])for(const offset of [0,.5,-.5,1,-1,1.6,-1.6,2.4,-2.4,Math.PI]){
   const X=clamp(x+font*dist*Math.cos(rad+offset),o.x+hw+1,o.x+w-hw-1),Y=clamp(y+font*dist*Math.sin(rad+offset),o.y+hh+1,o.y+w-hh-1);
   const coll=used.reduce((n,[a,b,u,v])=>n+Math.max(0,hw+u+1-Math.abs(X-a))*Math.max(0,hh+v+1-Math.abs(Y-b)),0);
   const cover=all.reduce((n,[a,b])=>n+Math.max(0,hw+2-Math.abs(X-a))*Math.max(0,hh+2-Math.abs(Y-b)),0);
   const cost=dist+Math.abs(offset)*.12+(5*coll+2*cover)/(font*font);
   if(!best||cost<best.cost)best={X,Y,cost};
  }
  used.push([best.X,best.Y,hw,hh]);
  return '<text x="'+best.X.toFixed(3)+'" y="'+(best.Y+font*.33).toFixed(3)+'" font-size="'+font.toFixed(3)+'" font-family="Cambria,Georgia,serif" text-anchor="middle" '+(anchor?'':'font-style="italic" ')+
   'fill="'+(anchor?'#67390e':'#233b51')+'" stroke="white" stroke-width="'+(font*.18).toFixed(2)+'" stroke-linejoin="round" paint-order="stroke">'+text+'</text>';
 };
}
function qwSpatialPlate(o,inkPhysicalSize){
 const p=o.solid;
 if(p.radius){
  const round=p.section&&qwSolidRoundSectionSupported(o.kind)?qs4ShowRoundPlate(o):{back:'',front:''};
  if(p.axis){
   const {project}=qs4SpatialProject(o,null),h=p.height||2*p.radius;
   const a=project([0,0,o.kind==='solidHemisphere'?0:-h/2]),b=project([0,0,h/2]);
   if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-8)round.front+='<path data-solid-axis="1" d="M'+a.join(' ')+'L'+b.join(' ')+'" stroke="#56717c" stroke-dasharray="5 3" stroke-width="1" fill="none"/>';
  }
  return round;
 }
 if(!(p.faceOpacity||p.section||p.vertexNames||p.diagonal||p.measureLine))return {back:'',front:''};
 const {vertices,faces}=qwSolidMesh(o.kind,p),r=Math.PI/180,a=p.azimuth*r,e=p.elevation*r,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
 const cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2,k=(o.x2-o.x)/2/Math.max(...vertices.map(v=>Math.hypot(...v)));
 const project=p.projection==='perspective'?qs4SpatialProject(o,vertices).project:([x,y,z])=>[cx+k*(ca*x+sa*y),cy+k*(se*(sa*x-ca*y)-ce*z)];
 const xy=v=>project(v).map(n=>Number(n.toFixed(5))).join(','),color=o.style?.stroke||'#285a66';
 const depth=v=>sa*ce*v[0]-ca*ce*v[1]+se*v[2],head=faces.map((f,i)=>({f,i,depth:f.reduce((s,j)=>s+depth(vertices[j]),0)/f.length})).sort((u,v)=>u.depth-v.depth);
 const inkLabel=inkSolidLabels(o,vertices,project,inkPhysicalSize);
 let back='',front='';
 if(p.faceOpacity)for(const {f,i} of head)back+='<polygon data-solid-face="'+i+'" points="'+f.map(j=>xy(vertices[j])).join(' ')+'" fill="'+color+'" opacity="'+(p.faceOpacity/100*.65)+'"/>';
 if(p.section){const section=qs4PolySection(o.kind,p,{vertices,faces});
  if(section.anchors){const seen=[];section.anchors.forEach((v,i)=>{const [x,y]=project(v);if(seen.some(s=>Math.hypot(s[0]-x,s[1]-y)<1.5))return;seen.push([x,y]);front+='<g data-spatial-anchor="'+i+'"><circle cx="'+x+'" cy="'+y+'" r="2.65" fill="#844c12" stroke="white" stroke-width="1"/>'+(inkLabel?inkLabel(x,y,['P','Q','R'][i],true):'<text x="'+(x+5)+'" y="'+(y-5)+'" font-size="10" font-family="Cambria,Georgia,serif" fill="#6a3b12" stroke="white" stroke-width="2" paint-order="stroke">'+['P','Q','R'][i]+'</text>')+'</g>';});}
  if(section.points.length>=3&&section.area>1e-10)back+='<polygon data-solid-section="'+section.points.length+'" points="'+section.points.map(xy).join(' ')+'" fill="#d79c32" fill-opacity="0.35" stroke="#996315" stroke-width="1.45" stroke-linejoin="round"/>';
  else if(section.points.length===2)front+='<polyline data-solid-section="2" points="'+section.points.map(xy).join(' ')+'" fill="none" stroke="#996315" stroke-width="2"/>';
  else if(section.points.length===1){const [x,y]=project(section.points[0]);front+='<circle data-solid-section="1" cx="'+x+'" cy="'+y+'" r="2.4" fill="#996315"/>';}
 }
 if(p.diagonal){const pair=p.diagonal.split(':').map(Number);front+='<polyline data-solid-diagonal="'+p.diagonal+'" points="'+pair.map(j=>xy(vertices[j])).join(' ')+'" fill="none" stroke="#775099" stroke-width="1.55" stroke-dasharray="5 2"/>';}
 if(p.measureLine)for(const [i,pair] of [p.measureLine,p.compareLine].entries()){if(!pair)continue;front+='<polyline data-measure-line="'+i+'" points="'+pair.split(':').map(j=>xy(vertices[+j])).join(' ')+'" fill="none" stroke="'+(i?'#286495':'#137769')+'" stroke-width="1.7" stroke-dasharray="'+(i?'2 2':'6 2')+'"/>';}
 if(p.vertexNames){const seen=[];for(const j of vertices.map((_,j)=>j).sort((i,j)=>depth(vertices[j])-depth(vertices[i]))){
  const [x,y]=project(vertices[j]);if(seen.some(q=>Math.hypot(q[0]-x,q[1]-y)<4))continue;seen.push([x,y]);const dx=x-cx,dy=y-cy,L=Math.max(1,Math.hypot(dx,dy));
  if(inkLabel){front+=inkLabel(x,y,qwSolidVertexName(o.kind,j,qwSolidN(o.kind,p)));continue;}
  front+='<text x="'+(x+10*dx/L)+'" y="'+(y+10*dy/L+3.1)+'" font-size="9" font-family="Cambria,Georgia,serif" font-style="italic" text-anchor="middle" fill="#233b51" stroke="white" stroke-width="1.8" paint-order="stroke">'+qwSolidVertexName(o.kind,j,qwSolidN(o.kind,p))+'</text>';
 }}
 return {back,front};
}
function qwSolidVertexName(kind,i,count){
 if(kind==='solidIcosahedron'||kind==='solidDodecahedron')return 'ABCDEFGHIJKLMNOPQRST'[i];
 if(kind==='solidOctahedron')return 'ABCDST'[i];
 const n=count||qwSolidN(kind),apex=['solidTetrahedron','solidPyramid','solidRegularPyramid'].includes(kind);
 return apex&&i===n?'S':'ABCDEFGHIJKL'[i%n]+(i>=n?'₁':'');
}
function qwSolidDiagonals(vertices,faces){
 const adjacent=new Set();for(const f of faces)for(let h=0;h<f.length;h++){const i=f[h],j=f[(h+1)%f.length];adjacent.add(Math.min(i,j)+':'+Math.max(i,j));}
 const pairs=[];vertices.forEach((v,i)=>{for(let j=i+1;j<vertices.length;j++)if(!adjacent.has(i+':'+j))pairs.push({id:i+':'+j,spatial:!faces.some(f=>f.includes(i)&&f.includes(j)),length:Math.hypot(...v.map((x,k)=>x-vertices[j][k]))});});return pairs.sort((u,v)=>Number(v.spatial)-Number(u.spatial));
}

function qwSolidSVG(o,stroke,width,inkPhysicalSize){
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
 const spatial=qwSpatialPlate(o,inkPhysicalSize);
 return spatial.back+'<g fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round">'+
  qwSolidPaths(o).map(path=>'<path d="'+path.d+'"'+dash(path)+'/>').join('')+'</g>'+spatial.front;
}
export {QW_SOLIDS,QW_SOLIDS_ALL,qwSolidRange,qwSolidDimensionLabels,qwSolidN,qwSolidNamedN,qwSolidRoundSectionSupported,qwSolidMesh,qwIsSolid,qwSolidDefaults,qwValidateSolid,qwSolidFrame,qwSolidPaths,qwSolidSVG,qwSolidSection,qwSolidVertexName,qwSolidDiagonals,qs4SpatialReferences,qs4DefaultPoints,qs4ResolvePoints,qs4PolySection,qs4SpaceLines,qs4SpaceMeasure,qs4SpatialProject,qs4RoundSection};
