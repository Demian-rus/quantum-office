/* Ink 01: finite-page, typed 2D construction model. All coordinates in mm.
 * New compound figures have one stable editable object; triangle-derived
 * components are functions of its three vertices, not disconnected strokes.
 * Historical types and their renderer are unchanged. */
(() => {
 'use strict';
 const TAU=2*Math.PI,EPS=1e-6,deg=Math.PI/180;
 const v=(a,b)=>[b[0]-a[0],b[1]-a[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,n)=>a.map(x=>x*n),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],length=a=>Math.hypot(...a),norm=a=>mul(a,1/(length(a)||1)),perp=a=>[-a[1],a[0]],mix=(a,b,t)=>add(a,mul(v(a,b),t)),dist=(a,b)=>length(v(a,b)),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),avg=(...a)=>mul(a.reduce(add,[0,0]),1/a.length);
 const finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,colour=s=>typeof s==='string'&&/^#[a-f\d]{6}$/i.test(s);
 const f=n=>Math.round(n*1e5)/1e5,xy=p=>p.map(f).join(' '),pstr=(...p)=>'M'+p.map(xy).join('L'),poly=p=>pstr(...p)+'Z';
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const deriv=['height','median','bisector','incircle','circumcircle'];
 const triangles=['triangle','rightTriangle','isosceles','equilateral'];
 const frameTypes=['rectangle','square','roundRect','ellipse','circle','rightTriangle','isosceles','equilateral','rhombus','parallelogram','trapezoid','regular','sector','segment','ring','arcAngle','axes','angle','rightAngle','callout','trapezoidMid'];
 const lineTypes=['line','dashLine','arrow','doubleArrow','vector','dimension','numberline','ticks','parallel','numberInterval'];
 const multiTypes=['perpendicular','tangent','arc','polyline','curve','chordPerp','twoTangents','sharedAngles'];
 const closedTypes=['rectangle','square','roundRect','ellipse','circle','triangle','rightTriangle','isosceles','equilateral','rhombus','parallelogram','trapezoid','regular','sector','segment','ring','callout','polygon','trapezoidMid'];
 const equalTypes=['square','circle','regular','equilateral','sector','segment','ring','arcAngle','rhombus'];
 const definitions=[
 ['line','Отрезок','Линии и направления','линия прямая'],
 ['dashLine','Пунктирный отрезок','Линии и направления','пунктир штрих'],
 ['arrow','Стрелка','Линии и направления','вектор направление'],
 ['doubleArrow','Двусторонняя стрелка','Линии и направления','размер'],
 ['vector','Вектор','Линии и направления','направленный вектор'],
 ['dimension','Размерная линия','Линии и направления','длина размер'],
 ['polyline','Ломаная','Линии и направления','узлы'],['curve','Кривая','Линии и направления','безье'],
 ['circle','Окружность','Круг и дуги','круг циркуль радиус'],
 ['ellipse','Эллипс','Круг и дуги','овал'],
 ['sector','Сектор','Круг и дуги','круг угол'],
 ['segment','Сегмент','Круг и дуги','хорда'],
 ['ring','Кольцо','Круг и дуги','две окружности'],
 ['arcAngle','Дуга с углом','Круг и дуги','окружность радиус угол'],
 ['arc','Дуга через три точки','Круг и дуги','точное построение'],
 ['triangle','Треугольник','Многоугольники','три вершины'],
 ['rightTriangle','Прямоугольный треугольник','Многоугольники','треугольник катет гипотенуза'],
 ['isosceles','Равнобедренный треугольник','Многоугольники','равные стороны'],
 ['equilateral','Равносторонний треугольник','Многоугольники','правильный'],
 ['rectangle','Прямоугольник','Многоугольники','прямые углы'],
 ['square','Квадрат','Многоугольники','равные стороны'],
 ['roundRect','Скруглённый прямоугольник','Многоугольники','рамка'],
 ['rhombus','Ромб','Многоугольники','четыре стороны'],
 ['parallelogram','Параллелограмм','Многоугольники','параллельные стороны'],
 ['trapezoid','Трапеция','Многоугольники','основания'],
 ['polygon','Произвольный многоугольник','Многоугольники','пятиугольник редактировать вершины произвольный'],
 ['regular','Правильный n-угольник','Многоугольники','пятиугольник многоугольник шестиугольник'],
 ['angle','Угол','Обозначения','угловая дуга'],
 ['rightAngle','Прямой угол','Обозначения','квадрат отметка'],
 ['ticks','Равные отрезки','Обозначения','засечки отметка равенства'],
 ['parallel','Параллельность','Обозначения','отметка параллельных'],
 ['callout','Выноска','Обозначения','подпись'],
 ['axes','Координатные оси','Координаты','график x y координаты'],
 ['numberline','Числовая прямая','Координаты','числа шкала'],
 ['height','Высота треугольника','Треугольник','перпендикуляр',true],
 ['median','Медиана треугольника','Треугольник','середина',true],
 ['bisector','Биссектриса треугольника','Треугольник','угол',true],
 ['incircle','Вписанная окружность','Треугольник','центр радиус',true],
 ['circumcircle','Описанная окружность','Треугольник','центр радиус',true],
 ['perpendicular','Перпендикуляр','Точные построения','основание прямой угол',true],
 ['tangent','Касательная к окружности','Точные построения','радиус круг',true],
 ['chordPerp','Хорда и серединный перпендикуляр','Планиметрия','хорда середина перпендикуляр радиус',true],
 ['twoTangents','Две касательные из внешней точки','Планиметрия','окружность радиус внешняя точка',true],
 ['sharedAngles','Вписанный и центральный углы','Планиметрия','одна дуга теорема углов',true],
 ['trapezoidMid','Средняя линия трапеции','Планиметрия','трапеция середины основание',true],
 ['numberInterval','Числовой промежуток','Координаты','интервал открытая закрытая граница неравенство']
 ];
 const byType=new Map(definitions.map(d=>[d[0],d]));
 function box(a,b,paper,equal=false){
  let dx=b[0]-a[0],dy=b[1]-a[1];
  if(equal){const size=Math.min(Math.max(Math.abs(dx),Math.abs(dy)),dx<0?a[0]:paper.width-a[0],dy<0?a[1]:paper.height-a[1]);dx=(dx<0?-1:1)*size;dy=(dy<0?-1:1)*size;}
  const l=Math.min(a[0],a[0]+dx),r=Math.max(a[0],a[0]+dx),t=Math.min(a[1],a[1]+dy),z=Math.max(a[1],a[1]+dy);
  return [[l,t],[r,t],[r,z],[l,z]];
 }
 function frame(p){const [a,b,c,d]=p,U=v(a,b),V=v(a,d),w=length(U),h=length(V),at=(x,y)=>add(a,add(mul(U,x),mul(V,y)));return {a,b,c,d,w,h,U,V,at,center:at(.5,.5)};}
 function arcPath(center,r,start,sweep,close=''){
  const at=t=>add(center,[r*Math.cos(t),r*Math.sin(t)]),a=at(start),b=at(start+sweep);
  return {d:'M'+xy(a)+'A'+f(r)+' '+f(r)+' 0 '+Number(Math.abs(sweep)>Math.PI)+' '+Number(sweep>=0)+' '+xy(b)+close,a,b};
 }
 function circle(c,r){return r>EPS?'M'+xy(add(c,[r,0]))+'A'+f(r)+' '+f(r)+' 0 0 1 '+xy(add(c,[-r,0]))+'A'+f(r)+' '+f(r)+' 0 0 1 '+xy(add(c,[r,0]))+'Z':'';}
 function triangleData(p){
  const [A,B,C]=p,ab=v(A,B),ac=v(A,C),bc=v(B,C),area=Math.abs(cross(ab,ac))/2,a=length(bc),b=length(ac),c=length(ab),per=a+b+c;
  if(area<.002||Math.min(a,b,c)<.05)return null;
  const foot=add(B,mul(bc,dot(v(B,A),bc)/dot(bc,bc))),med=avg(B,C),bis=mix(B,C,c/(b+c)),inc=mul(add(add(mul(A,a),mul(B,b)),mul(C,c)),1/per);
  const K=2*cross(ab,ac),Q=add(A,[(ac[1]*dot(ab,ab)-ab[1]*dot(ac,ac))/K,(ab[0]*dot(ac,ac)-ac[0]*dot(ab,ab))/K]);
  return {A,B,C,foot,med,bis,inc,inradius:2*area/per,circ:Q,circRadius:dist(A,Q)};
 }
 function arrow(a,b,w,double=false){const n=norm(v(b,a)),d=Math.min(dist(a,b)*.24,Math.max(2.4,w*4.5)),one=(q,t)=>pstr(add(q,mul(add(t,mul(perp(t),.45)),d)),q,add(q,mul(add(t,mul(perp(t),-.45)),d)));return pstr(a,b)+one(b,n)+(double?one(a,mul(n,-1)):'');}
 function rightMark(p,a,b,size=2.2){const u=norm(v(p,a)),w=norm(v(p,b));return pstr(add(p,mul(u,size)),add(p,mul(add(u,w),size)),add(p,mul(w,size)));}
 function trianglePoints(s){
  const type=s.geom.type;
  if(!triangles.includes(type))return null;
  if(type==='triangle')return s.points;
  const F=frame(s.points),at=F.at;
  if(type==='rightTriangle')return [at(0,0),at(1,1),at(0,1)];
  if(type==='isosceles')return [at(.5,0),at(1,1),at(0,1)];
  if(type==='equilateral')return [at(.5,0),at(.9330127018922193,.75),at(.0669872981077807,.75)];
  return null;
 }
 function data(s){
  const {type,sides,angle,inner,derived}=s.geom,P=s.points;let outline='',secondary='',vertices=[],labels=[],markers=[],emphasis='',warning='';
  const F=frameTypes.includes(type)?frame(P):null,at=F?.at,A=P[0],B=P[1],C=P[2],mid=avg(A,B);
  const addLabel=(text,p)=>labels.push({text,p});
  const tri=trianglePoints(s);
  if(tri){vertices=tri;outline=poly(tri);const T=triangleData(tri);
   if(derived.length&&!T)warning='Вырожденный треугольник: переместите вершину';
   if(T){
    for(const k of derived){
     if(k==='height'){secondary+=pstr(T.A,T.foot);if(dot(v(T.B,T.foot),v(T.C,T.foot))>0)secondary+=pstr(T.foot,dist(T.foot,T.B)<dist(T.foot,T.C)?T.B:T.C);secondary+=rightMark(T.foot,T.A,dist(T.foot,T.B)>EPS?T.B:T.C,Math.min(2.4,dist(T.foot,T.A)*.25));}
     if(k==='median')secondary+=pstr(T.A,T.med);
     if(k==='bisector')secondary+=pstr(T.A,T.bis);
     if(k==='incircle')secondary+=circle(T.inc,T.inradius);
     if(k==='circumcircle')secondary+=circle(T.circ,T.circRadius);
    }
   }
  }else if(lineTypes.includes(type)){
   vertices=[A,B];const u=norm(v(A,B)),n=perp(u),len=dist(A,B),m=Math.min(3,len*.2);
   if(type==='line'||type==='dashLine')outline=pstr(A,B);
   if(['arrow','doubleArrow','vector'].includes(type))outline=arrow(A,B,s.widthMm,type==='doubleArrow');
   if(type==='dimension')outline=arrow(A,B,s.widthMm,true)+pstr(add(A,mul(n,m)),add(A,mul(n,-m)))+pstr(add(B,mul(n,m)),add(B,mul(n,-m)));
   if(type==='numberline'){outline=arrow(A,B,s.widthMm);for(let i=0;i<7;i++){const p=mix(A,B,i/7+.05);secondary+=pstr(add(p,mul(n,m*.55)),add(p,mul(n,-m*.55)));addLabel(String(i-3),add(p,mul(n,m+2)));}}
   if(type==='ticks'){outline=pstr(A,B);for(const d of [-1,1]){const p=add(mid,mul(u,d*m*.35));secondary+=pstr(add(p,mul(n,m)),add(p,mul(n,-m)));}}
   if(type==='parallel'){outline=pstr(A,B);secondary=pstr(add(mid,mul(add(u,n),-m)),mid,add(mid,mul(add(mul(u,-1),n),m)));}
   if(type==='numberInterval'){
    const r=Math.min(1.7,len*.14),l=add(A,mul(u,-Math.max(3,len*.24))),q=add(B,mul(u,Math.max(3,len*.24)));
    outline=pstr(l,add(A,mul(u,-r)))+arrow(add(B,mul(u,r)),q,s.widthMm);
    emphasis=pstr(add(A,mul(u,r)),add(B,mul(u,-r)));
    markers=[{p:A,r,closed:s.geom.marked.includes(0)},{p:B,r,closed:s.geom.marked.includes(1)}];
   }
  }else if(type==='perpendicular'){
   vertices=P;const u=v(A,B),len=length(u);
   if(len<EPS||dist(A,C)<EPS){outline=pstr(A,B);warning='Недостаточно разных точек для перпендикуляра';}
   else{const q=add(A,mul(u,dot(v(A,C),u)/dot(u,u)));outline=pstr(A,B);secondary=pstr(C,q)+((dot(v(A,q),v(B,q))>0)?pstr(q,dist(q,A)<dist(q,B)?A:B):'');if(dist(C,q)>EPS)secondary+=rightMark(q,C,dist(q,A)>EPS?A:B,Math.min(2.4,dist(C,q)*.3));}
  }else if(type==='tangent'){
   vertices=P;const r=dist(A,B),u=norm(v(A,C));
   if(r<EPS||dist(A,C)<EPS){outline=circle(A,r);warning='Центр и точка касания должны отличаться';}
   else{const q=add(A,mul(u,r)),n=perp(u),end=Math.max(3,r*.65);outline=circle(A,r);secondary=pstr(A,q)+pstr(add(q,mul(n,end)),add(q,mul(n,-end)))+rightMark(q,A,add(q,n),Math.min(2.2,r*.18));}
  }else if(['chordPerp','twoTangents','sharedAngles'].includes(type)){
   vertices=P;const r=dist(A,B),len=dist(A,C),u=norm(v(A,C)),t0=Math.atan2(B[1]-A[1],B[0]-A[0]);
   outline=circle(A,r);
   if(r<.05||len<.05){warning='Центр и исходные точки должны различаться';}
   else if(type==='chordPerp'){
    const Q=add(A,mul(u,r)),M=avg(B,Q),d=dist(B,Q);
    if(d<.05)warning='Концы хорды совпали';
    else{const n=perp(norm(v(B,Q))),l=r*1.08;emphasis=pstr(B,Q);secondary=pstr(add(M,mul(n,-l)),add(M,mul(n,l)))+rightMark(M,B,add(M,n),Math.min(1.8,d*.17));markers=[{p:M,r:.65,closed:true}];vertices=[A,B,Q,M];}
   }else if(type==='twoTangents'){
    if(len<=r+.02)warning='Внешняя точка должна находиться вне окружности';
    else{const a=r*r/len,b=r*Math.sqrt(Math.max(0,1-r*r/(len*len))),T=add(A,add(mul(u,a),mul(perp(u),b))),S=add(A,add(mul(u,a),mul(perp(u),-b)));
     emphasis=pstr(T,C,S);secondary=pstr(T,A,S)+rightMark(T,A,C,Math.min(1.8,b*.3))+rightMark(S,A,C,Math.min(1.8,b*.3));vertices=[A,B,C,T,S];}
   }else{
    const sw=angle*deg,Q=add(A,[r*Math.cos(t0+sw),r*Math.sin(t0+sw)]),V=add(A,mul(u,r)),delta=((Math.atan2(u[1],u[0])-t0)%TAU+TAU)%TAU;
    if(dist(V,B)<.04||dist(V,Q)<.04)warning='Вершина вписанного угла совпала с концом дуги';
    else{const central=delta<=sw?sw-TAU:sw,va=Math.atan2(B[1]-V[1],B[0]-V[0]),vb=Math.atan2(Q[1]-V[1],Q[0]-V[0]),vs=((vb-va+Math.PI)%TAU+TAU)%TAU-Math.PI;
     emphasis=arcPath(A,r,t0,central).d;secondary=pstr(B,A,Q)+pstr(B,V,Q)+arcPath(A,r*.23,t0,central).d+arcPath(V,Math.min(dist(V,B),dist(V,Q),r)*.25,va,vs).d;
     addLabel(String(Math.round(Math.abs(central)/deg*10)/10)+'°',add(A,[r*.42*Math.cos(t0+central/2),r*.42*Math.sin(t0+central/2)]));
     addLabel(String(Math.round(Math.abs(central)/deg*5)/10)+'°',add(V,[r*.31*Math.cos(va+vs/2),r*.31*Math.sin(va+vs/2)]));vertices=[A,B,Q,V];
    }
   }
  }else if(type==='polygon'){vertices=P;outline=poly(P);}
  else if(type==='polyline'){vertices=P;outline=pstr(...P);}
  else if(type==='curve'){vertices=P;outline='M'+xy(A)+'Q'+xy(B)+' '+xy(C);}
  else if(type==='arc'){vertices=P;const t=triangleData(P);if(!t){outline=pstr(A,C);warning='Три точки на одной прямой: дуга вырождена';}else{
   const a=Math.atan2(A[1]-t.circ[1],A[0]-t.circ[0]),b=Math.atan2(B[1]-t.circ[1],B[0]-t.circ[0]),c=Math.atan2(C[1]-t.circ[1],C[0]-t.circ[0]),delta=x=>((x-a)%TAU+TAU)%TAU,sw=delta(b)<=delta(c)?delta(c):delta(c)-TAU;outline=arcPath(t.circ,t.circRadius,a,sw).d;}}
  else if(F){
   const {w,h,center}=F,rot=Math.atan2(F.U[1],F.U[0]),r=w/2;
   if(['rectangle','square'].includes(type)){vertices=P;outline=poly(P);}
   if(type==='roundRect'){vertices=P;const r=.15;outline='M'+xy(at(r,0))+'L'+xy(at(1-r,0))+'Q'+xy(at(1,0))+' '+xy(at(1,r))+'L'+xy(at(1,1-r))+'Q'+xy(at(1,1))+' '+xy(at(1-r,1))+'L'+xy(at(r,1))+'Q'+xy(at(0,1))+' '+xy(at(0,1-r))+'L'+xy(at(0,r))+'Q'+xy(at(0,0))+' '+xy(at(r,0))+'Z';}
   if(type==='ellipse'||type==='circle'){vertices=[at(.5,0),at(1,.5),at(.5,1),at(0,.5)];outline=type==='circle'?circle(center,r):'M'+xy(vertices[0])+'A'+f(w/2)+' '+f(h/2)+' '+f(rot/deg)+' 0 1 '+xy(vertices[2])+'A'+f(w/2)+' '+f(h/2)+' '+f(rot/deg)+' 0 1 '+xy(vertices[0])+'Z';}
   const quadrilaterals={rhombus:[[.5,0],[1,.5],[.5,1],[0,.5]],parallelogram:[[.27,0],[1,0],[.73,1],[0,1]],trapezoid:[[.25,0],[.75,0],[1,1],[0,1]],callout:[[0,0],[1,0],[1,.7],[.55,.7],[.23,1],[.31,.7],[0,.7]]};
   if(type==='trapezoidMid'){const t=(1-inner)/2;vertices=[at(t,0),at(1-t,0),at(1,1),at(0,1)];outline=poly(vertices);const L=avg(vertices[0],vertices[3]),R=avg(vertices[1],vertices[2]);emphasis=pstr(L,R);markers=[{p:L,r:.65,closed:true},{p:R,r:.65,closed:true}];}
   if(quadrilaterals[type]){vertices=quadrilaterals[type].map(q=>at(...q));outline=poly(vertices);if(type==='callout')addLabel(s.geom.caption||'Текст',at(.5,.4));}
   if(type==='regular'){vertices=Array.from({length:sides},(_,i)=>at(.5+.5*Math.sin(i*TAU/sides),.5-.5*Math.cos(i*TAU/sides)));outline=poly(vertices);}
   if(['sector','segment','ring','arcAngle'].includes(type)){
    const start=rot-Math.PI/2,sw=angle*deg,arc=arcPath(center,r,start,sw);
    vertices=[arc.a,arc.b];outline=type==='ring'?circle(center,r)+circle(center,r*inner):arc.d+(type==='sector'?'L'+xy(center)+'Z':type==='segment'?'Z':'');
   }
   if(type==='axes'){const O=at(.34,.66),X=at(1,.66),Y=at(.34,0);outline=arrow(at(0,.66),X,s.widthMm)+arrow(at(.34,1),Y,s.widthMm);vertices=[O,X,Y];addLabel('0',at(.29,.75));addLabel('x',at(.94,.78));addLabel('y',at(.44,.07));for(let i=1;i<5;i++){const x=.34+i*.12,y=.66-i*.12;secondary+=pstr(at(x,.635),at(x,.685))+pstr(at(.315,y),at(.365,y));}}
   if(type==='angle'||type==='rightAngle'){
    if(type==='rightAngle'){const a=at(1,1),b=at(0,1),c=at(0,0),m=Math.min(w,h)*.32;vertices=[a,b,c];outline=pstr(a,b,c);secondary=rightMark(b,a,c,m);}
    else{const len=Math.min(w,h)*.47,c=F.center,a=add(c,mul(norm(F.U),len)),z=rot-angle*deg,b=add(c,[len*Math.cos(z),len*Math.sin(z)]);vertices=[a,c,b];outline=pstr(a,c,b);secondary=arcPath(c,len*.41,rot,-angle*deg).d;}
   }
  }
  if(s.geom.labels.length&&vertices.length){const cen=avg(...vertices);vertices.forEach((p,i)=>{const label=s.geom.labels[i];if(label){const u=norm(v(cen,p));addLabel(label,add(p,mul(length(u)<EPS?[1,-1]:u,3.8)));}});}
  return {outline,secondary,vertices,labels,markers,emphasis,warning};
 }
 function validate(s,paper){
  const g=s.geom,t=g?.type,points=s.points,n=points?.length;
  const expected=t==='polygon'&&Number.isInteger(n)&&n>=3&&n<=16?n:t==='triangle'||multiTypes.includes(t)?3:lineTypes.includes(t)?2:frameTypes.includes(t)?4:0;
  if(!['open','solid','bar'].includes(s.head)||!colour(s.second)||!['solid','diagonal','cross','horizontal','vertical','linear','radial'].includes(s.paint)||!finite(s.angle,0,360)||!finite(s.spacing,.5,20)||!finite(s.hatchWidth,.05,4))throw Error('Некорректное оформление фигуры');
  if(!expected||n!==expected||typeof g!=='object'||!points.every(p=>Array.isArray(p)&&p.length===2&&finite(p[0],0,paper.width)&&finite(p[1],0,paper.height))||
     !colour(s.color)||!finite(s.widthMm,.1,25)||!finite(s.opacity,.05,1)||!['solid','dash','dot','dashDot'].includes(s.lineStyle)||!(s.fill===null||closedTypes.includes(t)&&colour(s.fill))||!finite(s.fillAlpha,0,1)||
     !Number.isInteger(g.sides)||g.sides<3||g.sides>16||!finite(g.angle,1,359)||!finite(g.inner,.1,.95)||!Array.isArray(g.labels)||g.labels.length>16||g.labels.some(x=>typeof x!=='string'||x.length>24)||typeof g.caption!=='string'||g.caption.length>80||!Array.isArray(g.marked)||g.marked.some(i=>!Number.isInteger(i)||i<0||i>15)||new Set(g.marked).size!==g.marked.length||
     !Array.isArray(g.derived)||g.derived.length>5||g.derived.some(k=>!deriv.includes(k))||new Set(g.derived).size!==g.derived.length||(!triangles.includes(t)&&g.derived.length))throw Error('Некорректная геометрия Ink 01');
  if(frameTypes.includes(t)){
   const F=frame(points);if(F.w<EPS||F.h<EPS||Math.abs(dot(F.U,F.V))>Math.max(1,F.w*F.h)*1e-6||dist(add(F.b,F.V),F.c)>1e-5||equalTypes.includes(t)&&Math.abs(F.w-F.h)>1e-5)throw Error('Нарушена точность рамки фигуры');
  }else if(lineTypes.includes(t)&&dist(points[0],points[1])<.03)throw Error('Укажите разные точки');
  return s;
 }
 function path(s){const q=data(s);return (q.outline+q.secondary+q.emphasis)||'M'+xy(s.points[0]);}
 function svg(s){
  const q=data(s),w=s.widthMm,dash={dash:[4,3],dot:[.01,2.4],dashDot:[6,2,.1,2]}[s.lineStyle],stroke=' stroke="'+s.color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+(dash?' stroke-dasharray="'+dash.map(x=>x*w).join(' ')+'"':'');
  // First path is the union used solely for selection geometry. Visible
  // outline, construction and labels retain their distinct paint semantics.
  let html='<path data-ink-shape="art" d="'+path(s)+'" fill="none"'+stroke+' opacity="0" pointer-events="none"/>';
  html+='<path d="'+q.outline+'" fill="'+(s.fill||'none')+'" fill-opacity="'+s.fillAlpha+'" fill-rule="'+(s.geom.type==='ring'?'evenodd':'nonzero')+'"'+stroke+' opacity="'+s.opacity+'"/>';
  if(q.secondary)html+='<path d="'+q.secondary+'" fill="none" stroke="'+s.color+'" stroke-width="'+f(w*.78)+'" stroke-linecap="round" stroke-linejoin="round" opacity="'+s.opacity+'"/>';
  if(q.emphasis)html+='<path d="'+q.emphasis+'" fill="none" stroke="'+s.color+'" stroke-width="'+f(w*1.5)+'" stroke-linecap="round" stroke-linejoin="round" opacity="'+s.opacity+'"/>';
  for(const m of q.markers)html+='<circle cx="'+f(m.p[0])+'" cy="'+f(m.p[1])+'" r="'+f(m.r)+'" fill="'+(m.closed?s.color:'none')+'" stroke="'+s.color+'" stroke-width="'+f(Math.min(m.r*.6,Math.max(.24,w*.7)))+'"/>';
  for(const [i,p] of q.vertices.entries())if(s.geom.type!=='numberInterval'&&s.geom.marked.includes(i))html+='<circle cx="'+f(p[0])+'" cy="'+f(p[1])+'" r="'+f(Math.max(.9,w*1.25))+'" fill="#fff" stroke="#07847f" stroke-width="'+f(Math.max(.42,w*.78))+'"/>';
  for(const l of q.labels)html+='<text x="'+f(l.p[0])+'" y="'+f(l.p[1])+'" font-size="3.7" font-family="Arial, sans-serif" text-anchor="middle" dominant-baseline="central" fill="'+s.color+'" opacity="'+s.opacity+'">'+esc(l.text)+'</text>';
  return html;
 }
 function make(id,a,b,style,paper,points=null){
  let type=deriv.includes(id)?'triangle':id;
  a=Array.isArray(a)?a:[a.x,a.y];b=Array.isArray(b)?b:[b.x,b.y];
  let p;
  if(points)p=points.map(q=>[q.x??q[0],q.y??q[1]]);
  else if(type==='triangle'){const boxp=box(a,b,paper),F=frame(boxp);p=[F.at(.42,0),F.at(1,1),F.at(0,1)];}
  else if(multiTypes.includes(type)){const F=frame(box(a,b,paper));p=type==='chordPerp'?[F.at(.5,.5),F.at(.5,.12),F.at(.87,.64)]:type==='twoTangents'?[F.at(.31,.5),F.at(.31,.24),F.at(.92,.5)]:type==='sharedAngles'?[F.at(.5,.5),F.at(.82,.5),F.at(.28,.2)]:type==='tangent'?[F.at(.35,.5),F.at(.35,.12),F.at(.92,.24)]:type==='perpendicular'?[F.at(0,.8),F.at(1,.8),F.at(.46,.13)]:[F.at(0,.8),F.at(.48,.1),F.at(1,.73)];}
  else if(type==='polygon'){const F=frame(box(a,b,paper));p=Array.from({length:5},(_,i)=>F.at(.5+.5*Math.sin(i*TAU/5),.5-.5*Math.cos(i*TAU/5)));}
  else if(lineTypes.includes(type))p=type==='numberInterval'&&!points?[[a[0],(a[1]+b[1])/2],[b[0],(a[1]+b[1])/2]]:[a,b];
  else p=box(a,b,paper,equalTypes.includes(type));
  return {id:style?.id||crypto.randomUUID(),tool:'shape',shape:'art',kind:'geometry2d',...QuantumInkAppearance.defaults,points:p,color:colour(style?.color)?style.color:'#1d2633',widthMm:finite(style?.widthMm,.1,25)?style.widthMm:.6,opacity:finite(style?.opacity,.05,1)?style.opacity:1,fill:closedTypes.includes(type)&&colour(style?.fill)?style.fill:null,fillAlpha:finite(style?.fillAlpha,0,1)?style.fillAlpha:1,lineStyle:id==='dashLine'?'dash':(['solid','dash','dot','dashDot'].includes(style?.lineStyle)?style.lineStyle:'solid'),geom:{type,sides:5,angle:105,inner:.57,labels:type==='numberInterval'?['−2','3']:[],marked:type==='numberInterval'?[1]:[],caption:'',derived:deriv.includes(id)?[id]:[]}};
 }
 const withPoints=(s,p,paper)=>{const next={...s,points:p};return validate(next,paper);};
 function transform(s,sx,sy,dx,dy,paper){
  if(frameTypes.includes(s.geom.type)&&Math.abs(sx-sy)>1e-6)throw Error('Пропорции фигуры сохраняются при масштабировании');
  return withPoints(s,s.points.map(([x,y])=>[x*sx+dx,y*sy+dy]),paper);
 }
 function rotate(s,pivot,angle,paper){const c=Math.cos(angle*deg),d=Math.sin(angle*deg);return withPoints(s,s.points.map(q=>{const [x,y]=v(pivot,q);return add(pivot,[c*x-d*y,d*x+c*y]);}),paper);}
 function vertex(s,i,p,paper){
  if(!frameTypes.includes(s.geom.type))return withPoints(s,s.points.map((q,j)=>i===j?p:q),paper);
  const F=frame(s.points),op=(i+2)%4,origin=s.points[op],old=s.points[i],X=norm(F.U),Y=norm(F.V),d=v(origin,p),base=v(origin,old),x=dot(d,X),y=dot(d,Y),bx=dot(base,X),by=dot(base,Y);
  let sx=x/bx,sy=y/by;if(equalTypes.includes(s.geom.type))sx=sy=(x*bx+y*by)/(bx*bx+by*by);
  if(sx<=.015||sy<=.015)throw Error('Рамка должна иметь ненулевые размеры');
  return withPoints(s,s.points.map(q=>{const w=v(origin,q);return add(origin,add(mul(X,dot(w,X)*sx),mul(Y,dot(w,Y)*sy)));}),paper);
 }
 function change(s,key,value,paper){
  let next={...s,geom:{...s.geom}};
  if(key.startsWith('geom:')){
   const k=key.slice(5);
   if(k==='derived'){const d=next.geom.derived;next.geom.derived=d.includes(value)?d.filter(x=>x!==value):[...d,value];}
   else if(k==='labels')next.geom.labels=value.split(',').map(x=>x.trim()).slice(0,16);
   else if(k==='marked')next.geom.marked=[...new Set(value.split(',').map(x=>x.trim()).filter(x=>/^\d+$/.test(x)).map(Number))];
   else if(k==='vertex-add'&&s.geom.type==='polygon'&&s.points.length<16){
    let idx=0;for(let i=1;i<s.points.length;i++)if(dist(s.points[i],s.points[(i+1)%s.points.length])>dist(s.points[idx],s.points[(idx+1)%s.points.length]))idx=i;
    next.points=[...s.points];next.points.splice(idx+1,0,avg(s.points[idx],s.points[(idx+1)%s.points.length]));next.geom.labels=[...s.geom.labels];if(next.geom.labels.length>idx+1)next.geom.labels.splice(idx+1,0,'');
    next.geom.marked=s.geom.marked.map(v=>v>idx?v+1:v).filter(v=>v<16);
   }else if(k==='vertex-drop'&&s.geom.type==='polygon'&&s.points.length>3){next.points=s.points.slice(0,-1);next.geom.labels=s.geom.labels.slice(0,next.points.length);next.geom.marked=s.geom.marked.filter(v=>v<next.points.length);}
   else if(k==='width'||k==='height'){
    const F=frame(s.points),isW=k==='width',scale=value/(isW?F.w:F.h),C=F.center,U=norm(F.U),V=norm(F.V);
    next.points=s.points.map(q=>{const a=v(C,q);return add(C,add(mul(U,dot(a,U)*(isW||equalTypes.includes(s.geom.type)?scale:1)),mul(V,dot(a,V)*(!isW||equalTypes.includes(s.geom.type)?scale:1))));});
   }else if(['sides','angle','inner','caption'].includes(k))next.geom[k]=value;
   else return s;
  }else if(['color','widthMm','opacity','lineStyle','fill','fillAlpha'].includes(key)){
   if(key==='fill'&&!closedTypes.includes(s.geom.type))return s;next[key]=value;
  }else return s;
  return validate(next,paper);
 }
 function anchors(s){
  const d=data(s),p=d.vertices.length?d.vertices:s.points,curved=['ellipse','circle','ring','arcAngle','sector','segment'].includes(s.geom.type),edges=curved?[]:p.length>2?p.map((a,i)=>avg(a,p[(i+1)%p.length])):[avg(...p)];return [...p,...edges,frameTypes.includes(s.geom.type)?frame(s.points).center:avg(...p)];
 }
 function entry(id){
  const def=byType.get(id);if(!def)return null;
  const isMulti=multiTypes.includes(id)||deriv.includes(id),group=def[4]?'construction':'2d';
  return {id,group,name:def[1],section:def[2],keywords:def[3],frequent:['line','arrow','circle','triangle','rectangle','angle'].includes(id),
   steps:isMulti?3:0,attachTriangle:deriv.includes(id)?id:null,
   instructions:id==='chordPerp'?['Центр окружности','Первая точка окружности (радиус)','Направление к концу хорды']:id==='twoTangents'?['Центр окружности','Точка окружности (радиус)','Внешняя точка']:id==='sharedAngles'?['Центр окружности','Начало дуги (радиус)','Вершина вписанного угла']:id==='perpendicular'?['Начало опорной прямой','Вторая точка прямой','Точка, через которую проходит перпендикуляр']:id==='tangent'?['Центр окружности','Точка окружности (радиус)','Направление к точке касания']:['Первая точка','Вторая точка','Третья точка'],
   make:(a,b,style,paper,points)=>make(id,a,b,style,paper,points),
   thumbnail:()=>{const p={width:64,height:48},wide=['ellipse','rectangle','roundRect'].includes(id),pointer=['arrow','doubleArrow','vector','dimension'].includes(id),a=wide?[8,11]:pointer?[7,35]:[14,7],b=wide?[56,38]:pointer?[56,13]:[50,41],s=make(id,a,b,{color:'#345c53',widthMm:pointer?2.45:1.55},p);return '<svg viewBox="0 0 64 48" aria-hidden="true">'+svg(s)+'</svg>';}
  };
 }
 globalThis.QuantumInkGeometry2D=Object.freeze({definitions,entries:()=>definitions.map(d=>entry(d[0])),make,validate,data,path,svg,transform,rotate,vertex,change,anchors,triangleData,triangles,deriv,closed:s=>closedTypes.includes(s.geom.type),equalTypes,frameTypes,frame});
})();
