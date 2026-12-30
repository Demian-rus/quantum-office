/* Workspace 03: physical quantities in SI unless the control explicitly says cm.
 * Pure typed parameter surface, numeric solver, independent native diagram view. */
import {QW_TIME04,qt04State,qt04Diagram,qt04Spring,qt04Pendulum,qt04Slope} from './scientific-time04.js';
const ql3F=(label,min,max,step,value,choices)=>({label,min,max,step,value,...(choices?{choices}:{})});
export const QW_LAB03=Object.freeze({...QW_TIME04,
 ball03:{title:'Мяч · полёт под углом',tag:'МЕХАНИКА',fields:{speed:ql3F('Начальная скорость, м/с',4,24,.5,14),angle:ql3F('Угол броска, °',10,80,1,42),phase:ql3F('Доля времени полёта',0,1,.01,.35)}},
 slope03:{title:'Наклонная плоскость · силы',tag:'МЕХАНИКА',fields:{mass:ql3F('Масса, кг',.5,4,.1,2),angle:ql3F('Угол наклона, °',5,52,1,30),mu:ql3F('Коэффициент трения',0,1,.01,.25)}},
 spring03:{title:'Пружинный осциллятор',tag:'КОЛЕБАНИЯ',fields:{mass:ql3F('Масса, кг',.2,3,.1,1),k:ql3F('Жёсткость, Н/м',5,100,1,25),amp:ql3F('Амплитуда, см',2,14,.5,10),time:ql3F('Время, с',0,5,.01,.3)}},
 lever03:{title:'Рычаг · моменты сил',tag:'СТАТИКА',fields:{left:ql3F('Левое плечо, м',.5,3,.1,2),right:ql3F('Правое плечо, м',.5,3,.1,1.5),f1:ql3F('Левая сила, Н',2,16,.5,9),f2:ql3F('Правая сила, Н',2,16,.5,12)}},
 block03:{title:'Нить и два груза',tag:'ДИНАМИКА',fields:{m1:ql3F('Левый груз, кг',1,5,.1,2),m2:ql3F('Правый груз, кг',1,5,.1,3),phase:ql3F('Доля первого хода',0,1,.01,.55)}},
 lens03:{title:'Тонкая линза · два луча',tag:'ОПТИКА',fields:{type:ql3F('Тип линзы',0,1,1,0,['Собирающая','Рассеивающая']),f:ql3F('Модуль фокуса, см',5,16,.5,10),u:ql3F('От предмета до линзы, см',5,32,.5,24),h:ql3F('Высота предмета, см',1,5,.25,3)}},
 tir03:{title:'Граница сред · преломление и ПВО',tag:'ОПТИКА',fields:{n1:ql3F('Показатель первой среды',1,2,.01,1.5),n2:ql3F('Показатель второй среды',1,2,.01,1),angle:ql3F('Угол падения, °',0,80,.1,50)}},
 pend03:{title:'Маятник · малые колебания',tag:'КОЛЕБАНИЯ',fields:{length:ql3F('Длина нити, м',.2,2,.05,1),amplitude:ql3F('Амплитуда угла, °',1,12,.5,8),time:ql3F('Время, с',0,8,.01,.4)}},
 mirror03:{title:'Плоское зеркало · изображение',tag:'ОПТИКА',fields:{distance:ql3F('Расстояние до зеркала, см',3,20,.5,12),height:ql3F('Высота точки, см',-6,6,.25,2),ray:ql3F('Угол луча к нормали, °',-30,30,1,16)}},
 prism03:{title:'Стеклянная призма · путь луча',tag:'ОПТИКА',fields:{n:ql3F('Показатель призмы',1.1,1.8,.01,1.5),angle:ql3F('Преломляющий угол, °',25,55,1,40),incidence:ql3F('Угол к нормали входа, °',18,60,1,40)}},
 mixed03:{title:'Смешанная цепь · ключ и приборы',tag:'ПОСТОЯННЫЙ ТОК',fields:{U:ql3F('ЭДС источника, В',1,24,.5,12),r1:ql3F('Последовательно R₁, Ом',1,30,1,4),r2:ql3F('Ветвь R₂, Ом',1,30,1,6),r3:ql3F('Ветвь R₃, Ом',1,30,1,3),closed:ql3F('Ключ в ветви R₃',0,1,1,1,['Разомкнут','Замкнут'])}}
});
export function ql3Parameters(key,raw){
 if(!Object.hasOwn(QW_LAB03,key))throw Error('Неизвестная лабораторная модель');
 const spec=QW_LAB03[key].fields;
 if(raw!==undefined&&(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!Object.hasOwn(spec,k))))throw Error('Некорректный набор параметров модели');
 return Object.fromEntries(Object.entries(spec).map(([k,f])=>{
  const n=raw===undefined?f.value:raw[k];
  if(typeof n!=='number'||!Number.isFinite(n)||n<f.min||n>f.max||(f.choices&&!Number.isInteger(n)))throw Error('Недопустимый параметр: '+f.label);
  return [k,n];
 }));
}
export function ql3Check(raw){
 if(!raw||raw.v!==2||raw.parameters===undefined)throw Error('Ошибка сохранённой физической модели');
 return {v:2,key:raw.key,parameters:ql3Parameters(raw.key,raw.parameters)};
}
const ql3rad=d=>d*Math.PI/180;
export function ql3Solve(key,raw){
 const p=ql3Parameters(key,raw),g=9.81;
 if(Object.hasOwn(QW_TIME04,key))return qt04State(key,p);
 if(key==='ball03'){const a=ql3rad(p.angle),vx=p.speed*Math.cos(a),vy0=p.speed*Math.sin(a),T=2*vy0/g,t=T*p.phase;return {vx,vy0,T,t,vy:vy0-g*t,x:vx*t,y:Math.max(0,vy0*t-g*t*t/2),range:vx*T,H:vy0**2/(2*g)};}
 if(key==='slope03')return qt04Slope(p.mass,p.angle,p.mu);
 if(key==='spring03')return qt04Spring(p.mass,p.k,p.amp/100,p.time);
 if(key==='lever03'){const M1=p.f1*p.left,M2=p.f2*p.right;return {M1,M2,net:M1-M2,required:M1/p.right};}
 if(key==='block03'){const a=g*(p.m2-p.m1)/(p.m1+p.m2),T=2*g*p.m1*p.m2/(p.m1+p.m2);return {a,T,t:Math.abs(a)>1e-12?p.phase*Math.sqrt(2*.6/Math.abs(a)):0,shift:Math.sign(a)*.6*p.phase**2};}
 if(key==='lens03'){const f=p.type?-p.f:p.f,denom=p.u-f;if(Math.abs(denom)<1e-10)return {f,atInfinity:true};const v=f*p.u/denom,mag=-v/p.u;return {f,atInfinity:false,v,mag,imageH:mag*p.h};}
 if(key==='tir03'){const a=ql3rad(p.angle),s=p.n1*Math.sin(a)/p.n2,tir=s>1+1e-12;return {a,tir,critical:p.n1>p.n2?Math.asin(p.n2/p.n1)*180/Math.PI:null,b:tir?null:Math.asin(Math.min(1,s))};}
 if(key==='pend03')return qt04Pendulum(p.length,p.amplitude,p.time);
 if(key==='mirror03')return {object:p.distance,image:-p.distance,angle:p.ray};
 if(key==='prism03'){const i=ql3rad(p.incidence),A=ql3rad(p.angle),r1=Math.asin(Math.sin(i)/p.n),i2=A-r1,s=p.n*Math.sin(i2),tir=Math.abs(s)>1+1e-12,e=tir?null:Math.asin(Math.max(-1,Math.min(1,s)));return {i,A,r1,i2,e,tir,deviation:tir?null:i+e-A};}
 const parallel=p.closed?p.r2*p.r3/(p.r2+p.r3):p.r2,R=p.r1+parallel,I=p.U/R,V=I*parallel;return {parallel,R,I,V,I2:V/p.r2,I3:p.closed?V/p.r3:0,P:p.U*I};
}
const ql3fmt=(v,n=2)=>Number(v.toFixed(n)).toLocaleString('ru-RU',{useGrouping:false});
export function ql3Diagram(key,raw){
 if(Object.hasOwn(QW_TIME04,key))return qt04Diagram(key,ql3Parameters(key,raw));
 const p=ql3Parameters(key,raw),r=ql3Solve(key,p),spec=QW_LAB03[key],rows=[],prefix='lab3-'+key+'-',ink='#23394c',teal='#087d74',blue='#315e9d',warm='#a64e23',soft='#8496a0',pale='#e8f2f1',fmt=ql3fmt;
 const add=(kind,id,x,y,x2,y2,props={})=>(rows.push({kind,id:prefix+id,x,y,x2,y2,label:'',...props}),rows.at(-1));
 const line=(id,a,b,c,d,col=ink,w=1.7,kind='line')=>add(kind,id,a,b,c,d,{style:{stroke:col,width:w}});
 const shape=(kind,id,x,y,X,Y,col=ink,fill)=>add(kind,id,x,y,X,Y,{style:{stroke:col,width:1.9,...(fill?{fill}:{})}});
 const text=(id,x,y,label,color=ink,labelSize=13)=>add('text',id,x,y,x,y,{label,labelSize,style:{text:color}});
 const path=(id,ps,c=teal)=>add('polyline',id,...ps[0],...ps.at(-1),{vertices:ps.map(([x,y])=>({x,y})),style:{stroke:c,width:2.4}});
 const wire=(id,s,sp,e,ep,bend)=>add('wireOrth',id,1,1,3,3,{links:{start:{id:prefix+s,port:sp},end:{id:prefix+e,port:ep}},bend,style:{stroke:ink,width:1.6}});
 text('section',20,21,'ЛАБОРАТОРИЯ   /   '+spec.tag,teal,11);text('title',20,47,spec.title,ink,19);
 const summary=(a,b)=>{line('rule',20,260,500,260,soft,.8);text('result',20,281,a,teal,14);text('note',20,305,b,ink,12);};
 if(key==='ball03'){
  const sx=450/(24**2/9.81),sy=145/(24**2/(2*9.81)),x0=35,y0=231;
  line('ground',x0,y0,496,y0,ink,1.3);line('vertical',x0,y0,x0,66,soft,1.1,'arrow');
  path('trajectory',Array.from({length:31},(_,i)=>{const t=r.T*i/30;return [x0+sx*r.vx*t,y0-sy*(r.vy0*t-9.81*t*t/2)];}));
  const x=x0+r.x*sx,y=y0-r.y*sy;shape('circle','ball',x-4,y-4,x+4,y+4,warm,'#d7894f');
  line('velocity',x,y,x+.32*sx*r.vx,y-.32*sy*r.vy,blue,1.8,'arrow');text('v',x+8,y-7,'v',blue);
  text('scales',52,244,'x и y в метрах; масштабы осей различны',soft,11);
  summary('Дальность '+fmt(r.range)+' м     ·     Высота '+fmt(r.H)+' м     ·     Полёт '+fmt(r.T)+' с','Без сопротивления воздуха. Старт и приземление на одном уровне. g = 9,81 м/с².');
 }else if(key==='slope03'){
  const a=r.a,s=Math.sin(a),c=Math.cos(a),x0=56,y0=239,L=215,bx=x0+L*c,by=y0-L*s,xc=x0+L*.55*c-10*s,yc=y0-L*.55*s-10*c,k=2.1;
  shape('incline','plane',x0,by,bx,y0,soft,pale);const o=shape('block','mass',xc-19,yc-10,xc+19,yc+10,ink,'#cfe4df');o.rotation=-p.angle;
  const vec=(name,dx,dy,col)=>{if(Math.hypot(dx,dy)>.03)line(name,xc,yc,xc+dx*k,yc+dy*k,col,2.1,'arrow');};
  vec('gravity',0,r.W,warm);vec('reaction',-r.N*s,-r.N*c,blue);vec('friction',r.friction*c,-r.friction*s,teal);
  const tw=[xc-k*r.drive*c,yc+k*r.drive*s],nw=[xc+k*r.N*s,yc+k*r.N*c],wg=[xc,yc+k*r.W];
  line('componentT',xc,yc,...tw,soft,1.1,'dashed');line('componentN',xc,yc,...nw,soft,1.1,'dashed');
  line('completeT',...tw,...wg,soft,.8,'dashed');line('completeN',...nw,...wg,soft,.8,'dashed');
  text('comp1',293,192,'mg·sin α = '+fmt(r.drive)+' Н',soft);text('comp2',293,214,'mg·cos α = '+fmt(r.N)+' Н',soft);
  text('w',293,102,'Тяжесть  '+fmt(r.W)+' Н',warm);text('n',293,131,'Опора  '+fmt(r.N)+' Н',blue);text('fr',293,160,'Трение  '+fmt(r.friction)+' Н',teal);
  summary((r.rests?'Покой':'Скольжение вниз')+'     ·     a = '+fmt(r.accel)+' м/с²','Отпускаем из покоя; коэффициенты трения покоя и скольжения считаем равными.');
 }else if(key==='spring03'){
  const x0=271,x=x0+5*r.x*100;
  line('rail',68,214,465,214,soft,1.4);line('wall',76,106,76,214,ink,2.5);
  line('spring',76,179,x-26,179,teal,2.4,'spring');line('eq',x0,116,x0,213,soft,1,'dashed');
  shape('block','mass',x-26,151,x+26,208,ink,pale);text('label',x-10,182,'m');text('O',x0-4,233,'O',soft);
  if(Math.abs(r.F)>.025)line('force',x,139,x+5.5*r.F,139,warm,2,'arrow');
  summary('x = '+fmt(100*r.x)+' см     ·     v = '+fmt(r.v)+' м/с     ·     T = '+fmt(r.T)+' с','F = '+fmt(r.F)+' Н;   E = '+fmt(r.E,3)+' Дж. Горизонтальная пружина без трения, x(0) = A.');
 }else if(key==='lever03'){
  const X=256,Y=153,l=X-p.left*57,h=X+p.right*57;
  line('beam',70,Y,442,Y,ink,4);shape('triangle','fulcrum',X-15,Y,X+15,Y+28,soft,pale);
  line('left',l,Y,l,Y+p.f1*4.7,warm,2.4,'arrow');line('right',h,Y,h,Y+p.f2*4.7,blue,2.4,'arrow');text('F1',l-14,135,fmt(p.f1)+' Н',warm);text('F2',h-13,135,fmt(p.f2)+' Н',blue);
  line('arm1',l,107,X,107,soft,1);line('arm2',X,91,h,91,soft,1);text('l1',(l+X)/2-12,100,fmt(p.left)+' м');text('l2',(X+h)/2-12,85,fmt(p.right)+' м');
  summary('ΣM = '+fmt(r.net)+' Н·м     ·     '+(Math.abs(r.net)<1e-8?'Равновесие':r.net>0?'Момент против часовой':'Момент по часовой'),'Мгновенные моменты на горизонтальном невесомом рычаге; вращение не моделируется.');
 }else if(key==='block03'){
  const x=238,y=108,R=32,yl=175-r.shift*65,yr=175+r.shift*65;
  line('support',186,72,290,72,ink,2,'ground');shape('fixedPulley','wheel',x-R,y-R,x+R,y+R,ink);
  add('arc','thread',x-R,y-R,x+R,y+R,{startAngle:0,endAngle:180,style:{stroke:teal,width:2}});
  line('rope1',x-R,y,x-R,yl,teal,2,'rope');line('rope2',x+R,y,x+R,yr,teal,2,'rope');
  shape('block','m1',x-R-16,yl,x-R+16,yl+24,ink,pale);shape('block','m2',x+R-16,yr,x+R+16,yr+24,ink,pale);
  text('left',x-R-96,yl+15,fmt(p.m1)+' кг',blue);text('right',x+R+26,yr+15,fmt(p.m2)+' кг',warm);
  summary('a справа вниз = '+fmt(r.a)+' м/с²     ·     T = '+fmt(r.T)+' Н','Идеальные блок и нить; грузы отпущены из покоя. Разность высот меняется, длина нити нет.');
 }else if(key==='lens03'){
  // Keep the entire object and finite image in a fixed physical window.
  // Very distant images are explicitly off screen rather than rescaled or falsely clipped into view.
  const X=269,Y=163,k=7,A={x:X-p.u*k,y:Y-p.h*k},f=r.f*k;
  line('axis',24,Y,496,Y,soft,1.05);shape(p.type?'divergingLens':'convergingLens','lens',X-7,71,X+7,242,teal);
  for(const [name,xx] of [['L',X-Math.abs(f)],['R',X+Math.abs(f)]]){line('tick'+name,xx,Y-4,xx,Y+4,ink,1.3);text('f'+name,xx-5,Y+16,'F',soft,11);}
  for(const [name,xx] of [['L2',X-2*Math.abs(f)],['R2',X+2*Math.abs(f)]])if(xx>=36&&xx<=483){line('tick'+name,xx,Y-3,xx,Y+3,soft,1);text('f'+name,xx-7,Y+16,'2F',soft,10);}
  line('object',A.x,Y,A.x,A.y,ink,2.2,'arrow');text('obj',A.x-6,A.y-9,'A');
  line('prePar',A.x,A.y,X,A.y,warm,1.7);line('preCentral',A.x,A.y,X,Y,blue,1.5);
  const clipped=(id,x,y,dx,dy,color,kind)=>{const ts=[dx>0?(494-x)/dx:dx<0?(26-x)/dx:Infinity,dy>0?(246-y)/dy:dy<0?(65-y)/dy:Infinity];const t=Math.min(...ts);if(t>.0001)line(id,x,y,x+t*dx,y+t*dy,color,1.6,kind);};
  clipped('par',X,A.y,1,p.h/r.f,warm);clipped('central',X,Y,1,p.h/p.u,blue);
  if(!r.atInfinity&&r.v<0){clipped('extPar',X,A.y,-1,-p.h/r.f,warm,'dashed');clipped('extCent',X,Y,-1,-p.h/p.u,blue,'dashed');}
  const ix=X+(r.v||0)*k,iy=Y-(r.imageH||0)*k,visible=!r.atInfinity&&ix>=26&&ix<=494&&iy>=65&&iy<=246;
  if(visible){line('image',ix,Y,ix,iy,teal,2.2,'arrow');text('imageLabel',ix>478?ix-19:ix+5,Math.min(247,Math.max(75,iy-6)),'A′',teal);}
  summary(r.atInfinity?'Предмет в фокусе: выходящие лучи параллельны':(r.v>0?'Действительное':'Мнимое')+'     ·     b = '+fmt(r.v)+' см     ·     Γ = '+fmt(r.mag),
   r.atInfinity?'Конечное изображение отсутствует.':visible?((r.mag<0?'Перевёрнутое':'Прямое')+'; высота '+fmt(Math.abs(r.imageH))+' см. Пунктир: продолжение луча.'):'Изображение вне кадра. Масштаб чертежа не меняется.');
 }else if(key==='tir03'){
  const x=245,y=165,L=92,s=Math.sin(r.a),c=Math.cos(r.a);
  line('boundary',38,y,481,y,teal,2.2);line('normal',x,62,x,246,soft,1,'dashed');text('n1',45,121,'n₁ = '+fmt(p.n1));text('n2',45,198,'n₂ = '+fmt(p.n2));
  line('in',x-L*s,y-L*c,x,y,ink,2.2,'arrow');
  if(p.n1!==p.n2)line('reflection',x,y,x+L*s,y-L*c,warm,1.8,'arrow');
  if(!r.tir)line('refraction',x,y,x+80*Math.sin(r.b),y+80*Math.cos(r.b),blue,2,'arrow');
  summary(r.tir?'Полное внутреннее отражение':Math.abs(r.b-Math.PI/2)<1e-7?'Критический угол: преломлённый луч идёт вдоль границы':'Угол преломления β = '+fmt(r.b*180/Math.PI)+'°',r.critical===null?'Критического угла нет: n₁ ≤ n₂. Углы от нормали.':'Критический угол '+fmt(r.critical)+'°. Углы от нормали; интенсивность лучей не моделируется.');
 }else if(key==='pend03'){
  const X=246,Y=81,L=65+55*p.length,x=X+L*Math.sin(r.theta),y=Y+L*Math.cos(r.theta);
  line('fixture',202,Y,289,Y,soft,2,'ground');line('normal',X,Y,X,Y+L,soft,1,'dashed');
  line('thread',X,Y,x,y,teal,2.1,'rope');shape('circle','bob',x-8,y-8,x+8,y+8,ink,pale);
  summary('Период '+fmt(r.T)+' с     ·     θ = '+fmt(r.theta*180/Math.PI)+'°     ·     v = '+fmt(r.v)+' м/с','Математический маятник: малая амплитуда (до 12°), потерь нет. Отпущен без толчка.');
 }else if(key==='mirror03'){
  const X=258,Y=160,k=5.1,d=p.distance*k,sy=Y-p.height*k,ray=ql3rad(p.ray),oy=sy-d*Math.tan(ray),x=X-d;
  line('mirror',X,59,X,252,teal,3.0);for(let i=0;i<7;i++)line('hatch'+i,X,73+24*i,X+8,68+24*i,soft,1);
  shape('circle','object',x-3,sy-3,x+3,sy+3,ink,ink);shape('circle','image',X+d-3,sy-3,X+d+3,sy+3,blue,pale);
  text('labelO',x-10,sy+20,'A');text('labelI',X+d-7,sy+20,'A′',blue);
  line('normal',X-d,oy,X+d,oy,soft,1,'dashed');line('incoming',x,sy,X,oy,warm,1.9,'arrow');
  const dl=Math.min(d,Math.abs(Math.tan(ray))<1e-8?d:(Math.tan(ray)>0?oy-62:249-oy)/Math.abs(Math.tan(ray)));
  if(dl>.1)line('reflected',X,oy,X-dl,oy-dl*Math.tan(ray),teal,2,'arrow');
  line('virtual',X,oy,X+d,sy,blue,1.2,'dashed');
  summary('Расстояние от зеркала до изображения = '+fmt(p.distance)+' см','Плоское идеальное зеркало. Мнимое изображение симметрично предмету; пунктир — продолжение.');
 }else if(key==='prism03'){
  const ax=267,ay=65,baseY=240,d=baseY-ay,m=Math.tan(r.A/2),xL=ax-d*m,xR=ax+d*m;
  path('prism',[[ax,ay],[xR,baseY],[xL,baseY],[ax,ay]],soft);
  const inputTheta=r.A/2-r.i,insideTheta=r.A/2-r.r1;
  const ix=ax-60*m,iy=ay+60,sl=Math.tan(insideTheta),t=2*60*m/(1-m*sl),ox=ix+t,oy=iy+t*sl;
  const inLen=89;line('in',ix-inLen*Math.cos(inputTheta),iy-inLen*Math.sin(inputTheta),ix,iy,warm,2,'arrow');
  line('inside',ix,iy,ox,oy,teal,2,'arrow');
  const outTheta=r.tir?Math.PI-r.A*1.5+r.r1:-r.A/2+r.e;
  let outLen=77;if(r.tir){const hitLeft=-(ox-ax+(oy-ay)*m)/(Math.cos(outTheta)+m*Math.sin(outTheta)),hitBase=(baseY-oy)/Math.sin(outTheta);outLen=Math.min(77,...[hitLeft,hitBase].filter(z=>z>1e-6));}
  line('exit',ox,oy,ox+outLen*Math.cos(outTheta),oy+outLen*Math.sin(outTheta),blue,2,'arrow');
  summary(r.tir?'Полное внутреннее отражение на второй грани':'Отклонение луча δ = '+fmt(r.deviation*180/Math.PI)+'°','Призма в воздухе, один цвет. Луч прослежен до первого взаимодействия со второй гранью.');
 }else{
  shape('cell','source',71,184,147,220);shape('ammeter','A',177,181,228,223,blue);shape('resistor','r1',67,96,145,126);shape('resistor','r2',272,68,353,96);shape('resistor','r3',309,119,380,147);shape(p.closed?'switchClosed':'switchOpen','switch',244,119,290,147,teal);shape('voltmeter','V',293,171,345,212,blue);
  shape('junction','L',203,108,203,108);shape('junction','R',427,108,427,108);
  wire('wa','source','L','r1','L',48);wire('wb','r1','R','L','L',174);wire('wc','L','U','r2','L',203);wire('wd','r2','R','R','U',427);
  wire('we','L','D','switch','L',203);wire('wf','switch','R','r3','L',299);wire('wg','r3','R','R','D',427);wire('wh','R','D','A','R',449);wire('wi','A','L','source','R',162);
  wire('wv1','L','D','V','L',251);wire('wv2','V','R','R','D',402);
  text('r1label',66,89,'R₁ '+p.r1+' Ом');text('r2label',275,64,'R₂ '+p.r2+' Ом');text('r3label',310,158,'R₃ '+p.r3+' Ом');text('readA',146,242,fmt(r.I)+' А',blue);text('readV',306,232,fmt(r.V)+' В',blue);text('sourceValue',77,235,fmt(p.U)+' В');
  summary('R = '+fmt(r.R)+' Ом     ·     I₂ = '+fmt(r.I2)+' А     ·     I₃ = '+fmt(r.I3)+' А','Идеальные источник и приборы. Ключ управляет только ветвью R₃.');
 }
 rows[0].physicsRecipe={v:2,key,parameters:p};return rows;
}
