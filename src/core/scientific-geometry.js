/* Scientific Workspace 02 — small constraint kernels. Coordinates are SVG units.
 * All references use stable model ids; no hidden solver, timers or eval. */
const QS2_TRIANGLE_KINDS={median:'dashed',altitude:'dashed',internalBisector:'dashed',sideMidpoint:'point',altitudeFoot:'point',circumcircle:'circle',incircle:'circle',circumcenter:'point',incenter:'point'};
const QS2_NAMES={median:'Медиана',altitude:'Высота',internalBisector:'Биссектриса',sideMidpoint:'Середина стороны',altitudeFoot:'Основание высоты',circumcircle:'Описанная окружность',incircle:'Вписанная окружность',circumcenter:'Центр описанной окружности',incenter:'Центр вписанной окружности',intersection:'Пересечение',circleCenter:'Центр окружности',tangentAt:'Касательная'};
const QS2_LINEAR=['line','dashed','arrow','dimension','doubleArrow','ray','infiniteLine'];
function qs2Link(c){return !!c&&(Object.hasOwn(QS2_TRIANGLE_KINDS,c.kind)||['intersection','circleCenter','tangentAt'].includes(c.kind));}
function qs2ValidateLink(c,kind){
 const id=x=>typeof x==='string'&&x.length>0&&x.length<=80;
 if(!qs2Link(c)||!id(c.reference))throw Error('Не указана исходная фигура построения');
 if(c.kind==='circleCenter'){if(kind!=='point')throw Error('Центр — это точка');return {kind:c.kind,reference:c.reference};}
 if(c.kind==='tangentAt'){
  if(kind!=='infiniteLine'||!id(c.other)||c.other===c.reference)throw Error('Для касательной нужны окружность и точка на ней');
  return {kind:c.kind,reference:c.reference,other:c.other};
 }
 if(c.kind==='intersection'){
  if(kind!=='point'||!id(c.other)||c.other===c.reference||![0,1].includes(c.branch??0))throw Error('Пересечение требует двух различных объектов');
  return {kind:c.kind,reference:c.reference,other:c.other,branch:c.branch??0};
 }
 if(kind!==QS2_TRIANGLE_KINDS[c.kind]||![0,1,2].includes(c.vertex??0))throw Error('Неверный тип производной фигуры или номер вершины');
 return {kind:c.kind,reference:c.reference,vertex:c.vertex??0};
}
function qs2Frame(a,b=a){return {x:a.x,y:a.y,x2:b.x,y2:b.y};}
function qs2Circle(c,r){return {x:c.x-r,y:c.y-r,x2:c.x+r,y2:c.y+r};}
function qs2TriangleMetrics(vertices){
 const lengths=vertices.map((p,i)=>Math.hypot(vertices[(i+1)%3].x-p.x,vertices[(i+1)%3].y-p.y));
 const angles=vertices.map((p,i)=>{const a=vertices[(i+1)%3],b=vertices[(i+2)%3],u=[a.x-p.x,a.y-p.y],v=[b.x-p.x,b.y-p.y];return Math.atan2(Math.abs(u[0]*v[1]-u[1]*v[0]),u[0]*v[0]+u[1]*v[1])*180/Math.PI;});
 return {lengths,angles};
}
function qs2TriangleFrame(vs,kind,index=0){
 const A=vs[index],B=vs[(index+1)%3],C=vs[(index+2)%3],x=B.x-A.x,y=B.y-A.y,u=C.x-A.x,v=C.y-A.y;
 const bx=C.x-B.x,by=C.y-B.y,a=Math.hypot(bx,by),b=Math.hypot(u,v),c=Math.hypot(x,y),cross=x*v-y*u;
 if(Math.abs(cross)<=1e-8*Math.max(a*a,b*b,c*c,1))return null;
 const circle=['incircle','circumcircle'].includes(kind),inner=['incircle','incenter'].includes(kind);
 if(circle||kind==='incenter'||kind==='circumcenter'){
  const centre=inner?{x:(a*A.x+b*B.x+c*C.x)/(a+b+c),y:(a*A.y+b*B.y+c*C.y)/(a+b+c)}:{x:A.x+(c*c*v-b*b*y)/(2*cross),y:A.y+(x*b*b-u*c*c)/(2*cross)};
  const r=inner?Math.abs(cross)/(a+b+c):Math.hypot(centre.x-A.x,centre.y-A.y);
  if(!Number.isFinite(r)||r>100000)return null;
  return circle?qs2Circle(centre,r):qs2Frame(centre);
 }
 const t=kind==='altitude'||kind==='altitudeFoot'?((A.x-B.x)*bx+(A.y-B.y)*by)/(a*a):kind==='internalBisector'?c/(b+c):.5;
 const D={x:B.x+t*bx,y:B.y+t*by};
 return kind==='altitudeFoot'||kind==='sideMidpoint'?qs2Frame(D):qs2Frame(A,D);
}
function qs2SourceShape(o,side){
 if(!o||o.geometryValid===false)return null;
 if(QS2_LINEAR.includes(o.kind))return side&&Math.hypot(o.x2-o.x,o.y2-o.y)>1e-7?{type:'line',...side}:null;
 if(o.kind==='circle'){
  const w=Math.abs(o.x2-o.x),h=Math.abs(o.y2-o.y);
  // A legacy freely stretched circle is drawn as an ellipse. Never substitute a circle.
  if(Math.abs(w-h)>1e-6*Math.max(w,h,1)||w<2)return null;
  return {type:'circle',x:(o.x+o.x2)/2,y:(o.y+o.y2)/2,r:w/2};
 }
 return null;
}
function qs2IntersectShapes(a,b){
 if(!a||!b)return [];
 if(a.type==='circle'&&b.type==='line')return qs2IntersectShapes(b,a);
 const tol=1e-8,belongs=(l,t)=>t>=l.min-tol&&t<=l.max+tol,pt=(l,t)=>({x:l.a.x+t*l.dx,y:l.a.y+t*l.dy});
 if(a.type==='line'&&b.type==='line'){
  const det=a.dx*b.dy-a.dy*b.dx;if(Math.abs(det)<tol)return [];
  const x=b.a.x-a.a.x,y=b.a.y-a.a.y,t=(x*b.dy-y*b.dx)/det,s=(x*a.dy-y*a.dx)/det;
  return belongs(a,t)&&belongs(b,s)?[pt(a,t)]:[];
 }
 if(a.type==='line'){
  const x=b.x-a.a.x,y=b.y-a.a.y,q=x*a.dx+y*a.dy,z=x*a.dy-y*a.dx,h2=b.r*b.r-z*z,e=tol*Math.max(1,b.r*b.r);
  if(h2< -e)return [];
  const h=Math.sqrt(Math.max(0,h2));return (h2<=e?[q]:[q-h,q+h]).map(t=>belongs(a,t)?pt(a,t):null);
 }
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),e=tol*Math.max(1,d,a.r,b.r);
 if(d<=e||d>a.r+b.r+e||d<Math.abs(a.r-b.r)-e)return [];
 const t=(a.r*a.r-b.r*b.r+d*d)/(2*d),h=Math.sqrt(Math.max(0,a.r*a.r-t*t)),cx=a.x+t*dx/d,cy=a.y+t*dy/d;
 return h<=e?[{x:cx,y:cy}]:[{x:cx-h*dy/d,y:cy+h*dx/d},{x:cx+h*dy/d,y:cy-h*dx/d}];
}
function qs2NewNode(op,ref,id,vertex=0,other,branch=0){
 const kind=['intersection','circleCenter'].includes(op)?'point':op==='tangentAt'?'infiniteLine':QS2_TRIANGLE_KINDS[op],construction=op==='circleCenter'?{kind:op,reference:ref}:op==='tangentAt'?{kind:op,reference:ref,other}:op==='intersection'?{kind:op,reference:ref,other,branch}:{kind:op,reference:ref,vertex};
 const colors={median:'#375f9b',altitude:'#a14e2e',internalBisector:'#705991',circumcircle:'#24847d',incircle:'#24847d'};
 return {id,kind,construction,x:0,y:0,x2:op==='tangentAt'?1:0,y2:0,label:'',style:{stroke:colors[op]||'#344c58',width:kind==='circle'?1.5:2,...(kind==='circle'?{fill:'none'}:{})}};
}
export {QS2_NAMES,QS2_TRIANGLE_KINDS,QS2_LINEAR,qs2Link,qs2ValidateLink,qs2TriangleMetrics,qs2TriangleFrame,qs2SourceShape,qs2IntersectShapes,qs2NewNode};

// SW03. Dependency recipes are the source of truth; rendered coordinates are a cache.
// Free coordinates and screen-space angles use SVG axes; transform angles are mathematical (positive CCW).
const QS3_SPEC={
 segmentPolar:['line',1],circleRadius:['circle',1],circleThrough:['circle',2],circle3:['circle',3],onCircle:['point',1],onLine:['point',1],
 triangle3:['triangle',3],segment2:['line',2],line2:['infiniteLine',2],ray2:['ray',2],parallelThrough:['infiniteLine',2],
 perpendicularThrough:['infiniteLine',2],angle3:['angle',3],arc3:['arc',3],sector3:['arc',3],polygonN:['polyline',0],
 rotatePoint:['point',2],homothetyPoint:['point',2],similarPoint:['point',2],mirrorPoint:['point',2],centralMirror:['point',2]
};
const qs3Op=c=>!!c&&Object.hasOwn(QS3_SPEC,c.kind);
const qs3Refs=c=>!c?[]:[c.reference,c.other,c.third,...(Array.isArray(c.extra)?c.extra:[])].filter(x=>x!==undefined);
function qs3Check(c,kind){
 const spec=qs3Op(c)&&QS3_SPEC[c.kind];if(!spec||kind!==spec[0])throw Error('Несовместимый тип зависимого объекта');
 const ids=qs3Refs(c);
 if(!c.reference||(ids.length>1&&!c.other)||(ids.length>2&&!c.third)||c.extra!==undefined&&!Array.isArray(c.extra)||!ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=80)||new Set(ids).size!==ids.length||
    ids.length!==(spec[1]||ids.length)||(!spec[1]&&(ids.length<3||ids.length>16)))throw Error('Неверные ссылки построения');
 const r={kind:c.kind,reference:ids[0],...(ids.length>1?{other:ids[1]}:{}),...(ids.length>2?{third:ids[2]}:{}),...(ids.length>3?{extra:ids.slice(3)}:{})};
 const number=(field,min,max,base)=>{const n=c[field]??base;if(!Number.isFinite(n)||n<min||n>max)throw Error('Недопустимый параметр построения: '+field);r[field]=n;};
 if(c.kind==='segmentPolar'){number('distance',.001,2000,80);number('bearing',-36000,36000,30);}
 if(c.kind==='circleRadius')number('radius',1,2000,80);
 if(c.kind==='onCircle'||c.kind==='onLine')number('t',-1e6,1e6,0);
 if(c.kind==='rotatePoint'||c.kind==='similarPoint')number('angle',-36000,36000,45);
 if(c.kind==='homothetyPoint'||c.kind==='similarPoint')number('factor',-1000,1000,1.5);
 return r;
}
function qs3Node(op,id,refs=[],opts={}){
 const label=opts.label??'',paint={stroke:'#285a66',width:1.9,fill:'none'};
 if(op==='freePoint'){const {x=260,y=160}=opts;return {id,kind:'point',...qs2Frame({x,y}),label,style:{stroke:'#167a73',width:2.4}};}
 if(op==='intersection'||op==='tangentAt')return {...qs2NewNode(op,refs[0],id,0,refs[1],opts.branch??0),label};
 if(!Object.hasOwn(QS3_SPEC,op))throw Error('Неизвестный геометрический инструмент');
 const [reference,other,third,...extra]=refs,kind=QS3_SPEC[op][0],c=qs3Check({kind:op,reference,other,third,extra,...opts},kind);
 return {id,kind,construction:c,x:0,y:0,x2:2,y2:2,label,style:{...paint,...(kind==='point'?{stroke:'#167a73',width:2.4}:kind==='triangle'?{stroke:'#2d4d69',width:2.4}:op==='sector3'?{fill:'#dfefe9'}:{})}};
}
function qs3Axis(o){
 if(!o||!QS2_LINEAR.includes(o.kind)||o.geometryValid===false) return null;
 const theta=(o.rotation||0)*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta),x=(o.x2-o.x)/2,y=(o.y2-o.y)/2;
 const vx=cs*x-sn*y,vy=sn*x+cs*y;
 return Math.hypot(vx,vy)<1e-8?null:{x:(o.x+o.x2)/2-vx,y:(o.y+o.y2)/2-vy,dx:2*vx,dy:2*vy};
}
function qs3ClampT(o,t){return o.kind==='infiniteLine'?t:o.kind==='ray'?Math.max(0,t):Math.max(0,Math.min(1,t));}
function qs3DragPoint(node,p,objects){
 if(node?.kind!=='point'||node.fixed||![p?.x,p?.y].every(Number.isFinite))return node;
 if(!node.construction)return {...node,...qs2Frame({x:Math.min(520,Math.max(0,p.x)),y:Math.min(320,Math.max(0,p.y))})};
 const c=node.construction,ref=objects.find(o=>o.id===c.reference);let t;
 if(c.kind==='onCircle'){const circle=qs2SourceShape(ref);if(!circle||Math.hypot(p.y-circle.y,p.x-circle.x)<1e-8)return node;t=Math.atan2(p.y-circle.y,p.x-circle.x);}
 else if(c.kind==='onLine'){const a=qs3Axis(ref);if(!a)return node;t=qs3ClampT(ref,((p.x-a.x)*a.dx+(p.y-a.y)*a.dy)/(a.dx*a.dx+a.dy*a.dy));}
 else return node;
 return {...node,construction:{...c,t}};
}
// A self-crossing outline has no single classroom polygon area. Suppress it until the points form a simple boundary again.
function qs3SimplePolygon(pts){
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const orient=(a,b,c)=>{const k=cross(a,b,c),e=1e-10*Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)*Math.hypot(c.x-a.x,c.y-a.y));return Math.abs(k)<=e?0:Math.sign(k);};
 const inside=(a,b,p)=>p.x>=Math.min(a.x,b.x)-1e-8&&p.x<=Math.max(a.x,b.x)+1e-8&&p.y>=Math.min(a.y,b.y)-1e-8&&p.y<=Math.max(a.y,b.y)+1e-8;
 const touch=(a,b,c,d)=>{const t=orient(a,b,c),u=orient(a,b,d),v=orient(c,d,a),w=orient(c,d,b);return (t*u<0&&v*w<0)||(!t&&inside(a,b,c))||(!u&&inside(a,b,d))||(!v&&inside(c,d,a))||(!w&&inside(c,d,b));};
 for(let i=0;i<pts.length;i++)for(let j=i+2;j<pts.length;j++)if(!(i===0&&j===pts.length-1)&&touch(pts[i],pts[(i+1)%pts.length],pts[j],pts[(j+1)%pts.length]))return false;
 return true;
}
function qs3Resolved(c,objects){
 const pts=objects.map(o=>({x:o.x,y:o.y})),[P,Q,R]=pts,[one,two]=objects;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const points=(...list)=>{if(!list.every(o=>o.kind==='point'))throw Error('Для построения нужны точки');};
 const line=o=>{if(!QS2_LINEAR.includes(o.kind))throw Error('Нужна прямая, луч или отрезок');return qs3Axis(o);};
 const circle=o=>{if(o.kind!=='circle')throw Error('Нужна окружность');return qs2SourceShape(o);};
 const box=vertices=>({x:Math.min(...vertices.map(v=>v.x)),y:Math.min(...vertices.map(v=>v.y)),x2:Math.max(...vertices.map(v=>v.x)),y2:Math.max(...vertices.map(v=>v.y)),vertices:vertices.map(p=>({...p,label:''}))});
 if(objects.some(o=>o.geometryValid===false))return null;
 switch(c.kind){
  case 'onCircle':{const k=circle(one);return k?qs2Frame({x:k.x+k.r*Math.cos(c.t),y:k.y+k.r*Math.sin(c.t)}):null;}
  case 'onLine':{const a=line(one),t=qs3ClampT(one,c.t);return a?qs2Frame({x:a.x+t*a.dx,y:a.y+t*a.dy}):null;}
  case 'segmentPolar':{points(one);const theta=-c.bearing*Math.PI/180;return qs2Frame(P,{x:P.x+c.distance*Math.cos(theta),y:P.y+c.distance*Math.sin(theta)});}
  case 'circleRadius':points(one);return qs2Circle(P,c.radius);
  case 'circleThrough':points(one,two);return dist(P,Q)>=1?qs2Circle(P,dist(P,Q)):null;
  case 'circle3':points(...objects);return qs2TriangleFrame(pts,'circumcircle');
  case 'triangle3':case 'polygonN':{
   points(...objects);const area2=pts.reduce((a,p,i)=>{const q=pts[(i+1)%pts.length];return a+p.x*q.y-p.y*q.x;},0);
   const extent=Math.max(1,...pts.map(p=>dist(p,P)));if(Math.abs(area2)<1e-10*extent*extent||pts.some((p,i)=>dist(p,pts[(i+1)%pts.length])<1e-7)||(c.kind==='polygonN'&&!qs3SimplePolygon(pts)))return null;
   return box(c.kind==='polygonN'?[...pts,P]:pts);
  }
  case 'segment2':case 'line2':case 'ray2':points(one,two);return dist(P,Q)>1e-7?qs2Frame(P,Q):null;
  case 'perpendicularThrough':case 'parallelThrough':{
   const a=line(one);points(two);if(!a)return null;const length=Math.hypot(a.dx,a.dy),k=40/length,v=c.kind==='parallelThrough'?{x:a.dx*k,y:a.dy*k}:{x:-a.dy*k,y:a.dx*k};
   return qs2Frame(Q,{x:Q.x+v.x,y:Q.y+v.y});
  }
  case 'angle3':points(...objects);return dist(P,Q)>1e-7&&dist(Q,R)>1e-7?{...box(pts),arcOnly:true}:null;
  case 'arc3':case 'sector3':{
   points(...objects);const r=dist(P,Q),r2=dist(P,R);if(r<1||r2<1e-7)return null;
   const alpha=Math.atan2(P.y-Q.y,Q.x-P.x)*180/Math.PI,beta=Math.atan2(P.y-R.y,R.x-P.x)*180/Math.PI;
   const delta=(beta-alpha+360)%360;if(delta<1e-7)return null;
   return {...qs2Circle(P,r),startAngle:alpha,endAngle:alpha+delta};
  }
  case 'mirrorPoint':{
   points(one);const a=line(two);if(!a)return null;const t=((P.x-a.x)*a.dx+(P.y-a.y)*a.dy)/(a.dx*a.dx+a.dy*a.dy);
   return qs2Frame({x:2*(a.x+t*a.dx)-P.x,y:2*(a.y+t*a.dy)-P.y});
  }
  case 'centralMirror':case 'rotatePoint':case 'homothetyPoint':case 'similarPoint':{
   points(one,two);const theta=-(c.angle??0)*Math.PI/180,k=c.kind==='centralMirror'?-1:(c.factor??1),vx=P.x-Q.x,vy=P.y-Q.y;
   return qs2Frame({x:Q.x+k*(vx*Math.cos(theta)-vy*Math.sin(theta)),y:Q.y+k*(vx*Math.sin(theta)+vy*Math.cos(theta))});
  }
  default:throw Error('Неизвестное зависимое построение');
 }
}
// A circle has one dimension. Old free boxes retain their archival semantics.
function qs4DragCircle(start,p){const dx=p.x-start.x,dy=p.y-start.y,sx=dx<0?-1:1,sy=dy<0?-1:1;
 const size=Math.max(0,Math.min(Math.max(Math.abs(dx),Math.abs(dy)),sx>0?520-start.x:start.x,sy>0?320-start.y:start.y));
 return {x:start.x,y:start.y,x2:start.x+sx*size,y2:start.y+sy*size};
}
function qs4ScaleOf(model){return model.find(v=>v.diagramScale)?.diagramScale||null;}
// Never translate a dependent cache or silently move an unselected support.
function qs4GroupRoots(model,indices){const selected=new Set(indices.map(i=>model[i]?.id).filter(Boolean));
 if(!indices.length||indices.some(i=>{const o=model[i];return !o||o.fixed||o.sideRefs||o.angleRef||o.links||o.construction&&(!qs3Op(o.construction)&&!qs2Link(o.construction)||qs3Refs(o.construction).some(id=>!selected.has(id)));}))return null;
 return indices.filter(i=>!model[i].construction);
}
// Positive similarities on a closed Euclidean point construction, about the centroid of its free supports.
function qs4Similarity(model,indices,degrees,k,validate){
 const roots=qs4GroupRoots(model,indices),ids=new Set(indices.map(i=>model[i]?.id).filter(Boolean));
 if(!roots?.length||indices.length<2||roots.some(i=>model[i].kind!=='point')||!Number.isFinite(degrees)||Math.abs(degrees)>360||!Number.isFinite(k)||k<.01||k>100)throw Error('Выберите целое связанное построение с опорными точками. Угол от −360 до 360°, масштаб от 0,01 до 100.');
 if(model.some((o,i)=>!indices.includes(i)&&qs3Refs(o.construction).some(id=>ids.has(id))))throw Error('Выделите также все зависимые объекты.');
 const c={x:roots.reduce((a,i)=>a+model[i].x,0)/roots.length,y:roots.reduce((a,i)=>a+model[i].y,0)/roots.length},a=-degrees*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
 const dest=p=>({x:c.x+k*((p.x-c.x)*cs-(p.y-c.y)*sn),y:c.y+k*((p.x-c.x)*sn+(p.y-c.y)*cs)}),next=structuredClone(model);
 for(const i of indices){const o=next[i],r=o.construction;if(o.geometryValid===false)throw Error('В выделении есть неопределённое построение.');
  if(!r){const p=dest(o);if(p.x<0||p.y<0||p.x>520||p.y>320)throw Error('Опорная точка выходит за лист.');Object.assign(o,qs2Frame(p));}
  else if(r.kind==='circleRadius')r.radius*=k;else if(r.kind==='onCircle')r.t+=a;else if(r.kind==='segmentPolar'){r.distance*=k;r.bearing+=degrees;}
 }
 const checked=validate(next);for(const i of indices){const o=checked[i];if(o.geometryValid===false)throw Error('В результате построение перестаёт существовать.');
  if(o.kind==='point'){const want=dest(model[i]);if(Math.hypot(o.x-want.x,o.y-want.y)>1e-5)throw Error('Масштаб этой связи зависит от параметризации опоры. Разделите построение.');}
  if(!['infiniteLine','ray'].includes(o.kind)&&[o.x,o.y,o.x2,o.y2].some((v,j)=>v<-.00001||v>(j%2?320:520)+.00001))throw Error('Построение выходит за границы листа.');
 }
 return checked;
}
export {qs4DragCircle,qs4ScaleOf,qs4GroupRoots,qs4Similarity};
function qs3MeasureConfig(raw){
 if(!raw||!['мм','см','м','ед.'].includes(raw.unit)||!Number.isFinite(raw.pxPerUnit)||raw.pxPerUnit<.001||raw.pxPerUnit>100000)throw Error('Задайте единицу (мм, см, м, ед.) и положительный масштаб');
 return {unit:raw.unit,pxPerUnit:raw.pxPerUnit};
}
function qs3Metrics(o,cfg=o?.measurement||{unit:'ед.',pxPerUnit:1}){
 if(!o||o.geometryValid===false)return {};
 const s=qs3MeasureConfig(cfg).pxPerUnit,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),vs=o.vertices;
 if(o.kind==='circle'){const k=qs2SourceShape(o);if(!k)return {};const r=k.r/s;return {radius:r,perimeter:2*Math.PI*r,area:Math.PI*r*r};}
 if(o.kind==='rect'){const a=Math.abs(o.x2-o.x)/s,b=Math.abs(o.y2-o.y)/s;return {perimeter:2*(a+b),area:a*b};}
 if(o.kind==='regularPolygon'){const n=o.sides??6,r=Math.min(Math.abs(o.x2-o.x),Math.abs(o.y2-o.y))/(2*s);return {perimeter:2*n*r*Math.sin(Math.PI/n),area:n*r*r*Math.sin(2*Math.PI/n)/2};}
 if(o.kind==='arc'){const r=Math.abs(o.x2-o.x)/(2*s),t=Math.abs(o.endAngle-o.startAngle)*Math.PI/180;return {length:r*t,...(o.construction?.kind==='sector3'?{area:r*r*t/2,perimeter:r*(2+t)}:{})};}
 if(o.kind==='angle'&&vs?.length===3){const [p,q,r]=vs,ux=p.x-q.x,uy=p.y-q.y,vx=r.x-q.x,vy=r.y-q.y;return {angle:Math.atan2(Math.abs(ux*vy-uy*vx),ux*vx+uy*vy)*180/Math.PI};}
 if(vs&&(['triangle','rightTriangle','quadrilateral'].includes(o.kind)||o.construction?.kind==='polygonN')){
  let a=0,p=0;vs.forEach((v,i)=>{const q=vs[(i+1)%vs.length];p+=dist(v,q);a+=v.x*q.y-v.y*q.x;});return {perimeter:p/s,area:Math.abs(a)/(2*s*s)};
 }
 if(['line','dimension','doubleArrow','arrow','dashed'].includes(o.kind))return {length:Math.hypot(o.x2-o.x,o.y2-o.y)/s};
 return {};
}
function qs3MetricText(o){
 if(!o.measurement)return '';
 const m=qs3Metrics(o),u=o.measurement.unit,fmt=n=>Number(n.toFixed(2)).toString().replace('.',',');
 const show=(key,tag,suffix)=>m[key]===undefined?'':tag+' '+fmt(m[key])+suffix;
 return [show('angle','∠','°'),show('radius','R =',' '+u),show('length','l =',' '+u),show('perimeter','P =',' '+u),show('area','S =',' '+u+'²')].filter(Boolean).join(' · ');
}
export {QS3_SPEC,qs3Op,qs3Refs,qs3Check,qs3Node,qs3DragPoint,qs3Resolved,qs3MeasureConfig,qs3Metrics,qs3MetricText};
