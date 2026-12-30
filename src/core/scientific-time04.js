/* Scientific Workspace 04. SI solver and editable native diagram frames.
 * A frame is a function of its saved parameters and physical time, never an animation tween.
 * The optional common timeline is measured in seconds; phase is the persisted fraction. */
const qt04f=(label,min,max,step,value,choices)=>({label,min,max,step,value,...(choices?{choices}:{})});
const qt04fields=(title,tag,fields,channels=['Координата','Скорость','Ускорение','Кинетическая энергия','Потенциальная энергия'])=>({title,tag,fields:{...fields,plot:qt04f('Величина на графике',0,channels.length-1,1,0,channels),phase:qt04f('Положение на шкале времени',0,1,.000001,.25)}});
const qt04m=()=>qt04f('Масса, кг',.1,5,.1,1);
const qt04h=()=>qt04f('Начальная высота, м',2,35,.5,12);
const qt04v=()=>qt04f('Начальная скорость, м/с',2,20,.5,10);
const qt04wave={amp:qt04f('Амплитуда волны, см',.5,4,.1,2),lambda:qt04f('Длина волны, м',1.5,5,.1,3),frequency:qt04f('Частота, Гц',.2,2,.1,.8),probe:qt04f('Координата датчика, м',0,5,.1,2)};
const qt04waveChannels=['Смещение датчика','Скорость датчика','Ускорение датчика'];
export const QW_TIME04=Object.freeze({
 fall04:qt04fields('Свободное падение','КИНЕМАТИКА',{height:qt04h(),mass:qt04m()}),
 horizontal04:qt04fields('Горизонтальный бросок','КИНЕМАТИКА',{height:qt04h(),speed:qt04v(),mass:qt04m()}),
 flight04:qt04fields('Мяч под углом к горизонту','КИНЕМАТИКА',{speed:qt04v(),angle:qt04f('Угол броска, °',10,75,1,42),mass:qt04m()}),
 ramp04:qt04fields('Скольжение по наклонной','ДИНАМИКА',{angle:qt04f('Угол наклона, °',8,48,1,30),mu:qt04f('Коэффициент трения',0,.8,.01,.2),length:qt04f('Длина пути, м',1,5,.1,3),mass:qt04m()}),
 pendulum04:qt04fields('Математический маятник','КОЛЕБАНИЯ',{length:qt04f('Длина нити, м',.2,2,.05,1),amplitude:qt04f('Амплитуда, °',2,12,.5,10),mass:qt04m()}),
 oscillator04:qt04fields('Пружинный маятник','КОЛЕБАНИЯ',{k:qt04f('Жёсткость, Н/м',5,50,1,20),amp:qt04f('Амплитуда, см',2,18,.5,10),mass:qt04m()}),
 orbit04:qt04fields('Равномерное движение по окружности','КИНЕМАТИКА',{radius:qt04f('Радиус, м',.2,2,.1,1),period:qt04f('Период, с',.5,6,.1,3),mass:qt04m()},['Координата x','Проекция скорости','Проекция ускорения','Кинетическая энергия']),
 wave04:qt04fields('Бегущая поперечная волна','ВОЛНЫ',{...qt04wave},qt04waveChannels),
 interference04:qt04fields('Интерференция встречных волн','ВОЛНЫ',{...qt04wave,delta:qt04f('Начальный сдвиг фаз, °',0,360,5,0)},qt04waveChannels),
 rc04:qt04fields('Заряд конденсатора','ЭЛЕКТРИЧЕСТВО',{emf:qt04f('Напряжение источника, В',2,20,.5,10),R:qt04f('Сопротивление, кОм',1,20,.5,5),C:qt04f('Ёмкость, мкФ',10,500,10,200)},['Напряжение на C','Ток через R','Заряд на C','Энергия поля'])
});
const qt04g=9.81, qt04tau=2*Math.PI, qt04rad=v=>v*Math.PI/180;
export function qt04Spring(m,k,A,t){const w=Math.sqrt(k/m),x=A*Math.cos(w*t),v=-A*w*Math.sin(w*t);return {w,T:2*Math.PI/w,x,v,F:-k*x,Ek:m*v*v/2,Ep:k*x*x/2,E:k*A*A/2};}
export function qt04Pendulum(length,amplitude,t){const w=Math.sqrt(qt04g/length),theta=qt04rad(amplitude)*Math.cos(w*t);return {w,theta,T:2*Math.PI/w,v:-length*w*qt04rad(amplitude)*Math.sin(w*t)};}
export function qt04Slope(mass,angle,mu){const a=qt04rad(angle),W=mass*qt04g,N=W*Math.cos(a),drive=W*Math.sin(a),friction=Math.min(drive,mu*N),accel=Math.max(0,(drive-friction)/mass);return {a,W,N,drive,friction,accel,rests:accel<1e-10};}
export function qt04Duration(key,p){
 switch(key){
  case 'fall04':case 'horizontal04':return Math.sqrt(2*p.height/qt04g);
  case 'flight04':return 2*p.speed*Math.sin(qt04rad(p.angle))/qt04g;
  case 'ramp04':{const r=qt04Slope(p.mass,p.angle,p.mu);return r.rests?4:Math.sqrt(2*p.length/r.accel);}
  case 'pendulum04':return 2*qt04Pendulum(p.length,p.amplitude,0).T;
  case 'oscillator04':return 2*qt04Spring(p.mass,p.k,p.amp/100,0).T;
  case 'orbit04':return 2*p.period;
  case 'wave04':case 'interference04':return 2/p.frequency;
  case 'rc04':return 5*p.R*p.C/1000;
  default:throw Error('Для этой модели нет временного процесса');
 }
}
export function qt04Wave(key,p,x,t){
 const k=qt04tau/p.lambda,w=qt04tau*p.frequency,A=p.amp/100,phi=k*x-w*t,psi=k*x+w*t+qt04rad(p.delta||0),pair=key==='interference04';
 const y1=A*Math.sin(phi),y2=pair?A*Math.sin(psi):0,y=y1+y2,v=A*w*(-Math.cos(phi)+(pair?Math.cos(psi):0));
 return {y1,y2,y,v,a:-w*w*y};
}
export function qt04State(key,p,time){
 const end=qt04Duration(key,p),t=Math.max(0,Math.min(end,time??p.phase*end)),m=p.mass,g=qt04g;
 if(key==='rc04'){const tau=end/5,q=p.C*p.emf*(1-Math.exp(-t/tau)),U=q/p.C,I=(p.emf-U)/p.R,E=.5*p.C*U*U/1000;return {t,end,tau,U,I,q,E,values:[U,I,q,E]};}
 if(key==='wave04'||key==='interference04'){const r=qt04Wave(key,p,p.probe,t);return {...r,t,end,c:p.lambda*p.frequency,values:[r.y*100,r.v*100,r.a*100]};}
 let x=0,y=0,vx=0,vy=0,ax=0,ay=0,coord=0,vel=0,acc=0,Ek=0,Ep=0,extra={};
 if(['fall04','horizontal04','flight04'].includes(key)){
  const ang=qt04rad(p.angle||0),v0=p.speed||0,vy0=v0*Math.sin(ang);vx=v0*Math.cos(ang);x=vx*t;y=Math.max(0,(p.height||0)+vy0*t-g*t*t/2);vy=vy0-g*t;ay=-g;
  coord=y;vel=vy;acc=ay;Ep=m*g*y;
 }else if(key==='ramp04'){
  const r=qt04Slope(m,p.angle,p.mu),a=r.accel,s=Math.min(p.length,.5*a*t*t),v=a*t;x=s*Math.cos(r.a);y=(p.length-s)*Math.sin(r.a);vx=v*Math.cos(r.a);vy=-v*Math.sin(r.a);ax=a*Math.cos(r.a);ay=-a*Math.sin(r.a);
  coord=s;vel=v;acc=a;Ep=m*g*y;extra={...r,s,heat:r.friction*s};
 }else if(key==='pendulum04'){
  const {theta,v,w,T}=qt04Pendulum(p.length,p.amplitude,t),co=Math.cos(theta),si=Math.sin(theta);x=p.length*si;y=p.length*(1-co);
  vx=v*co;vy=v*si;const at=-p.length*w*w*theta;ax=at*co-v*v/p.length*si;ay=at*si+v*v/p.length*co;
  coord=p.length*theta;vel=v;acc=at;Ep=.5*m*g*p.length*theta*theta;extra={theta,T};
 }else if(key==='oscillator04'){
  const r=qt04Spring(m,p.k,p.amp/100,t);x=r.x;vx=r.v;ax=r.F/m;coord=x;vel=vx;acc=ax;Ep=r.Ep;extra={T:r.T};
 }else if(key==='orbit04'){
  const w=qt04tau/p.period,ph=w*t;x=p.radius*Math.cos(ph);y=p.radius*Math.sin(ph);vx=-w*y;vy=w*x;ax=-w*w*x;ay=-w*w*y;coord=x;vel=vx;acc=ax;
 }
 Ek=.5*m*(vx*vx+vy*vy);return {t,end,x,y,vx,vy,ax,ay,coord,vel,acc,Ek,Ep,...extra,values:[coord,vel,acc,Ek,Ep]};
}
const qt04fmt=(v,n=2)=>Number((Math.abs(v)<.5*10**(-n)?0:v).toFixed(n)).toLocaleString('ru-RU',{useGrouping:false});
export function qt04Quantity(key,q){
 if(key==='rc04')return [['Uс','В'],['I','мА'],['q','мкКл'],['W','мДж']][q];
 if(key==='wave04'||key==='interference04')return [['y','см'],['vᵧ','см/с'],['aᵧ','см/с²']][q];
 const dir=key==='orbit04'||key==='oscillator04'?'x':key==='ramp04'||key==='pendulum04'?'s':'y';
 return [[dir,'м'],[dir==='x'?'vₓ':dir==='y'?'vᵧ':'vₛ','м/с'],[dir==='x'?'aₓ':dir==='y'?'aᵧ':'aₛ','м/с²'],['Eк','Дж'],['Eп','Дж']][q];
}
export function qt04Diagram(key,p){
 const s=qt04State(key,p),spec=QW_TIME04[key],items=[],pr='lab3-'+key+'-',ink='#243c50',teal='#087d74',blue='#315e9d',warm='#ac542b',muted='#627783',light='#b8cacf',pale='#e0eeeb',fmt=qt04fmt;
 const add=(kind,id,x,y,x2,y2,ext={})=>(items.push({kind,id:pr+id,x,y,x2,y2,label:'',...ext}),items.at(-1));
 const line=(id,x,y,X,Y,color=ink,width=1.5,kind='line')=>add(kind,id,x,y,X,Y,{style:{stroke:color,width}});
 const text=(id,x,y,label,color=ink,labelSize=12)=>add('text',id,x,y,x,y,{label,labelSize,style:{text:color}});
 const shape=(kind,id,x,y,X,Y,color=ink,fill=pale)=>add(kind,id,x,y,X,Y,{style:{stroke:color,width:1.75,fill}});
 const dot=(id,x,y,r,color=teal)=>shape('circle',id,x-r,y-r,x+r,y+r,color,color);
 const path=(id,pts,color=teal,w=2)=>add('polyline',id,...pts[0],...pts.at(-1),{vertices:pts.map(([x,y])=>({x,y})),style:{stroke:color,width:w}});
 const points=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)));
 const vec=(id,x,y,dx,dy,color)=>{if(Math.hypot(dx,dy)>1)line(id,x,y,x+dx,y+dy,color,2,'arrow');};
 // Compact 2-column scientific plate: framing, physical geometry and a calibrated time trace.
 text('section',18,19,'ОПЫТ    /    '+spec.tag,teal,10);text('title',18,44,spec.title,ink,18);
 line('separator',282,66,282,236,light,.8);
 text('scheme-head',18,67,key==='rc04'?'01    ИДЕАЛЬНАЯ ЦЕПЬ':'01    МОДЕЛЬ',muted,10);
 text('graph-head',298,67,'02    ПОКАЗАНИЯ',muted,10);
 let read='',note='';
 if(['fall04','horizontal04','flight04'].includes(key)){
  const vy0=(p.speed||0)*Math.sin(qt04rad(p.angle||0)),H=(p.height||0)+vy0*vy0/(2*qt04g),R=s.vx*s.end,scale=Math.min(175/Math.max(R,1e-8),110/Math.max(H,.1)),x0=key==='fall04'?138:37,Y=211;
  const pos=(t)=>{const a=qt04State(key,p,t);return [x0+scale*a.x,Y-scale*a.y];};const [x,y]=pos(s.t);
  line('ground',22,Y,266,Y,ink,1.7);line('ground-light',24,Y+4,265,Y+4,light,1);if(p.height&&key!=='fall04')line('ledge',19,Y-p.height*scale,x0,Y-p.height*scale,ink,2.4);
  path('trajectory',points(32,f=>pos(f*s.end)),light,1.4);dot('ball',x,y,4.7);
  const maxv=Math.hypot(s.vx,Math.max(vy0,Math.abs(vy0-qt04g*s.end))),vs=25/Math.max(maxv,.1);vec('velocity',x,y,vs*s.vx,-vs*s.vy,blue);vec('acceleration',x-6,y,0,20,warm);
  read='vₓ = '+fmt(s.vx)+' м/с     ·     vᵧ = '+fmt(s.vy)+' м/с';note='Без сопротивления воздуха. Ось y вверх. До первого касания опоры.';
 }else if(key==='ramp04'){
  const ang=qt04rad(p.angle),L=169,co=Math.cos(ang),si=Math.sin(ang),ex=242,ey=219,x0=ex-L*co,y0=ey-L*si;
  path('ramp',[[x0,y0],[ex,ey],[x0,ey],[x0,y0]],muted,1.4);
  const z=s.s/p.length,xc=x0+L*z*co+7*si,yc=y0+L*z*si-7*co;shape('block','mass',xc-12,yc-7,xc+12,yc+7,ink,pale).rotation=p.angle;
  const fac=27/(p.mass*qt04g);vec('gravity',xc,yc,0,s.W*fac,warm);vec('normal',xc,yc,s.N*si*fac,-s.N*co*fac,blue);vec('friction',xc,yc,-s.friction*co*fac,-s.friction*si*fac,teal);
  text('legend1',24,88,'mg',warm,11);text('legend2',60,88,'N',blue,11);text('legend3',86,88,'Fтр',teal,11);
  read=(s.rests?'Покой':'Скольжение')+'     ·     s = '+fmt(s.coord)+' м     ·     v = '+fmt(s.vel)+' м/с';note='Отпущен без толчка. Трение покоя и скольжения: одинаковый коэффициент.';
 }else if(key==='pendulum04'){
  const X=140,Y=92,L=112,ang=qt04rad(p.amplitude),x=X+L*Math.sin(s.theta),y=Y+L*Math.cos(s.theta);
  line('support',106,Y-4,173,Y-4,muted,2.5,'ground');line('axis',X,Y,X,Y+L+11,light,1,'dashed');
  path('swing',points(28,f=>[X+L*Math.sin((2*f-1)*ang),Y+L*Math.cos((2*f-1)*ang)]),muted,1);
  line('string',X,Y,x,y,ink,1.8);dot('pivot',X,Y,2.2,ink);dot('bob',x,y,6);
  const maxv=p.length*Math.sqrt(qt04g/p.length)*ang;vec('velocity',x,y,29*s.vx/maxv,-29*s.vy/maxv,blue);
  read='θ = '+fmt(s.theta*180/Math.PI)+'°     ·     vₛ = '+fmt(s.vel)+' м/с     ·     T = '+fmt(s.T)+' с';note='Малые углы: s = ℓθ, Eп ≈ mgℓθ²/2. Нить невесома, потерь нет.';
 }else if(key==='oscillator04'){
  const A=p.amp/100,X=155,Y=172,x=X+51*s.x/A;line('base',25,Y+13,266,Y+13,muted,1.4);line('wall',37,Y-36,37,Y+13,ink,2.4,'ground');
  line('spring',37,Y,x-15,Y,teal,2.2,'spring');line('equilibrium',X,112,X,206,light,1,'dashed');shape('block','mass',x-15,Y-12,x+15,Y+12,ink,pale);
  vec('velocity',x,Y-21,31*s.vel/(A*Math.sqrt(p.k/p.mass)),0,blue);vec('force',x,Y-34,-31*s.x/A,0,warm);
  read='x = '+fmt(100*s.x)+' см     ·     F = '+fmt(-p.k*s.x)+' Н     ·     T = '+fmt(s.T)+' с';note='Идеальная горизонтальная пружина. Начало: x = A, v = 0.';
 }else if(key==='orbit04'){
  const X=144,Y=159,L=56,x=X+L*s.x/p.radius,y=Y-L*s.y/p.radius,w=qt04tau/p.period;
  shape('circle','orbit',X-L,Y-L,X+L,Y+L,light,'none');line('axis',X-L-13,Y,X+L+16,Y,light,1,'arrow');line('radius',X,Y,x,y,muted,1.2);dot('centre',X,Y,2,ink);dot('body',x,y,5);
  vec('velocity',x,y,24*s.vx/(p.radius*w),-24*s.vy/(p.radius*w),blue);vec('acceleration',x,y,24*s.ax/(p.radius*w*w),-24*s.ay/(p.radius*w*w),warm);
  read='|v| = '+fmt(p.radius*w)+' м/с     ·     |a| = '+fmt(p.radius*w*w)+' м/с²';note='Скорость направлена по касательной, ускорение к центру. График проекции на x.';
 }else if(key==='rc04'){
  shape('cell','source',26,156,61,187,ink,'none');shape('resistor','resistor',74,105,143,130,ink,pale);shape('capacitor','capacitor',180,107,225,129,teal,'none');
  const wire=(id,a,ap,b,bp,bend)=>add('wireOrth',id,1,1,3,3,{links:{start:{id:pr+a,port:ap},end:{id:pr+b,port:bp}},bend,style:{stroke:ink,width:1.6}});
  wire('left','source','L','resistor','L',24);wire('series','resistor','R','capacitor','L',158);wire('right','capacitor','R','source','R',244);
  text('R',86,95,'R = '+fmt(p.R)+' кОм',ink,10);text('C',169,95,'C = '+fmt(p.C)+' мкФ',teal,10);text('emf',28,205,'ℰ = '+fmt(p.emf)+' В',ink,11);
  read='Uс = '+fmt(s.U)+' В     ·     I = '+fmt(s.I)+' мА     ·     τ = '+fmt(s.tau)+' с';note='До t = 0 конденсатор разряжен. Идеальный источник подаёт ступень напряжения.';
 }else{
  const sum=key==='interference04',x0=22,X=264,Y=157,length=5,maxA=p.amp/100*(sum?2:1),ys=43/maxA;
  line('axis',x0,Y,X,Y,light,1);for(const n of [0,1,2,3,4,5])line('tick'+n,x0+(X-x0)*n/length,Y-2,x0+(X-x0)*n/length,Y+2,muted,.9);
  const wave=(part,col,w)=>{for(let seg=0;seg<2;seg++)path(part+(seg?'-right':''),points(40,u=>{const f=(seg+u)/2;return [x0+f*(X-x0),Y-ys*qt04Wave(key,p,f*length,s.t)[part]];}),col,w);};
  if(sum){wave('y1',blue,1.05);wave('y2',warm,1.05);}wave('y',teal,2.15);
  const x=x0+(X-x0)*p.probe/length,y=Y-ys*s.y;line('probe-guide',x,103,x,217,muted,1,'dashed');dot('probe',x,y,3.8,ink);text('start',x0,227,'0',muted,10);text('end',X-24,227,'5 м',muted,10);
  read='Датчик: x = '+fmt(p.probe)+' м     ·     y = '+fmt(100*s.y)+' см     ·     c = '+fmt(s.c)+' м/с';note=sum?'Два тонких профиля: встречные волны. Толстый: сумма. Датчик неподвижен по x.':'Синусоидальная волна идёт вправо. Частицы среды колеблются поперёк движения.';
 }
 if(['fall04','horizontal04','flight04','orbit04','oscillator04','pendulum04'].includes(key)){
  line('v-key',21,84,38,84,blue,1.4,'arrow');text('v-label',43,87,'скорость',blue,10);
  if(key!=='pendulum04'){line('a-key',128,84,145,84,warm,1.4,'arrow');text('a-label',150,87,key==='oscillator04'?'сила пружины':'ускорение',warm,10);}
 }
 const q=p.plot,qv=s.values[q],[symbol,unit]=qt04Quantity(key,q),chart=points(79,f=>qt04State(key,p,f*s.end).values[q]),rawMax=Math.max(...chart.map(Math.abs)),vmax=rawMax<1e-9?1:rawMax,both=q<3&&!['rc04'].includes(key)&&chart.some(v=>v < -vmax*.00001),hasPos=chart.some(v=>v>vmax*.00001),hi=(!hasPos&&both)?0:vmax*1.04,lo=both?-vmax*1.04:0;
 const gx=332,gy=98,GX=496,GY=204,px=f=>gx+(GX-gx)*f,py=v=>GY-(GY-gy)*(v-lo)/(hi-lo);
 line('graph-x',gx,py(0),GX+4,py(0),muted,1);line('graph-y',gx,gy-4,gx,GY,muted,1.15);
 text('channel',299,86,symbol+', '+unit,ink,12);text('timeaxis',399,219,'t, с',muted,10);
 const tick=v=>fmt(v,Math.min(5,Math.max(1,1-Math.floor(Math.log10(vmax)))));text('high',291,gy+4,tick(hi),muted,10);text('low',291,GY+3,tick(lo),muted,10);text('t0',gx-2,219,'0',muted,10);text('tEnd',GX-20,219,fmt(s.end),muted,10);
 const plotted=chart.map((v,i)=>[px(i/(chart.length-1)),py(v)]);path('trace',plotted.slice(0,40),teal,1.9);path('trace2',plotted.slice(39),teal,1.9);line('cursor',px(s.t/s.end),gy,px(s.t/s.end),GY,light,.9,'dashed');dot('reading',px(s.t/s.end),py(qv),3.7,warm);
 line('rule',18,246,502,246,light,.9);text('readout',18,267,read,ink,13);text('sample',18,286,'t = '+fmt(s.t)+' с     ·     '+symbol+' = '+fmt(qv)+' '+unit,teal,12);text('model',18,306,note,muted,11);
 items[0].physicsRecipe={v:2,key,parameters:{...p}};return items;
}
// Classroom view reuses the active editor's native SVG geometry and the same SI solver.
// The overlay has no schema, persistence or export path. Toggling it does not edit the diagram.
function qt04Classroom(d,bar,focus,api,setParameter){
 const pane=document.createElement('section');pane.className='qt04-presentation';pane.hidden=true;pane.setAttribute('aria-label','Показ физического опыта');
 pane.innerHTML='<header class="qt04-heading"><div><div class="qt04-kicker"><span>Физическая лаборатория</span><i></i><span data-qt04-topic></span></div><h2 data-qt04-title></h2></div></header>'+
 '<div class="qt04-split"><article class="qt04-model"><div class="qt04-section"><span>01</span><h3>Модель опыта</h3><small data-qt04-key-legend></small></div><svg xmlns="http://www.w3.org/2000/svg" viewBox="7 72 265 167" role="img" aria-label="Модель опыта в текущий момент"></svg></article>'+
 '<article class="qt04-trace"><div class="qt04-section"><span>02</span><h3>График во времени</h3></div><label class="qt04-channel-label"><span>Величина</span><select data-qt04-channel aria-label="Величина на графике"></select></label><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 142" role="img" aria-label="График выбранной величины и текущая точка"></svg></article></div>'+
 '<div class="qt04-readings"></div><div class="qt04-lower"><div class="qt04-fieldset"><div class="qt04-section"><span>03</span><h3>Параметры опыта</h3></div><div class="qt04-params"></div></div><aside class="qt04-assumptions"><div class="qt04-section"><h3>Условия модели</h3></div><p></p></aside></div>';
 bar.before(pane);let key='',fieldSig='',plotSig='',mapY=null,model=[];
 const $=s=>pane.querySelector(s),modelArea=$('.qt04-model svg'),trace=$('.qt04-trace svg'),channel=$('[data-qt04-channel]'),fields=$('.qt04-params'),readings=$('.qt04-readings'),tag=$('[data-qt04-topic]'),title=$('[data-qt04-title]'),note=$('.qt04-assumptions p');
 const fmt=(n,d=2)=>Number.isFinite(n)?qt04fmt(n,d):'—';
 // Read-only instrument overlays. Dot positions are samples of the same solver at equal
 // times (not extra physical particles). These never enter the editable or exported model.
 const ns='http://www.w3.org/2000/svg',svgNode=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
 const legend=$('[data-qt04-key-legend]'),inkLayer=svgNode('g',{'data-instrument-ink':''}),under=svgNode('g',{'aria-hidden':'true','class':'qt04-instrument-under'});
 modelArea.replaceChildren(under,inkLayer);
 function instrument(k,p,st){
  const sim=v=>qt04State(k,p,v),rounded=(x)=>Number(x.toFixed(3));let label='';
  const ring=(x,y,r=2)=>svgNode('circle',{cx:rounded(x),cy:rounded(y),r,class:'qt04-sampling-ring'});
  const line=(x,y,X,Y,cls='qt04-guide-line')=>svgNode('line',{x1:x,y1:y,x2:X,y2:Y,class:cls});
  const rect=(x,y,w,h,cls)=>svgNode('rect',{x,y,width:w,height:h,class:cls});
  let project=null;const ground=[];
  if(['fall04','horizontal04','flight04'].includes(k)){
   const vy0=(p.speed||0)*Math.sin(qt04rad(p.angle||0)),H=(p.height||0)+vy0*vy0/(2*qt04g),R=st.vx*st.end,scale=Math.min(175/Math.max(R,1e-8),110/Math.max(H,.1)),x0=k==='fall04'?138:37,Y=211;
   project=o=>[x0+scale*o.x,Y-scale*o.y];const [x,y]=project(st);
   // Height gauge follows the actual physical height; ruled ticks in SI metres.
   const ax=k==='fall04'?82:23,step=10**Math.floor(Math.log10(Math.max(H/3,.01))),u=H/step>9?5*step:H/step>4?2*step:step;
   ground.push(line(ax,Y,ax,Y-scale*H));for(let i=0;i*u<=H+1e-8&&i<12;i++){const py=Y-scale*i*u;ground.push(line(ax-2,py,ax+2,py));}
   if(y<Y-1){ground.push(line(ax,y,x,y,'qt04-station-guide'),line(ax-3,y,ax+3,y,'qt04-station-index'));}
   label='Риски по высоте: '+fmt(u,2)+' м · точки через '+fmt(st.end/8,2)+' с';
  }else if(k==='ramp04'){
   const a=qt04rad(p.angle),L=169,co=Math.cos(a),si=Math.sin(a),x0=242-L*co,y0=219-L*si;
   for(let j=0;j<=8;j++){const v=j/8,x=x0+L*v*co,y=y0+L*v*si;ground.push(line(x,y,x-3*si,y+3*co));}
   project=o=>[x0+L*o.s/p.length*co+7*si,y0+L*o.s/p.length*si-7*co];label='Положения центра через '+fmt(st.end/8,2)+' с';
  }else if(k==='oscillator04'){project=o=>[155+51*o.x/(p.amp/100),172];label='Фазы колебания через '+fmt(st.end/8,2)+' с';}
  else if(k==='wave04'||k==='interference04'){
   // Samples of the displacement field at fixed positions, never tangential velocities.
   for(let i=1;i<20;i++){const x=i/4,r=qt04Wave(k,p,x,st.t),px=22+242*x/5,py=157-43*r.y/(p.amp/100*(k==='interference04'?2:1));ground.push(line(px,157,px,py,'qt04-wave-stem'));}
   label='Срез среды · шаг отметок 0,25 м';
  }else if(k==='rc04'){
   // A dimensionless meter of charge relative to capacitance times source voltage.
   const z=Math.max(0,Math.min(1,st.q/(p.C*p.emf))),X=90,Y=182,W=84,H=4;
   ground.push(rect(X,Y,W,H,'qt04-meter-track'));if(z>0)ground.push(rect(X,Y,W*z,H,'qt04-meter-fill'));
   const caption=svgNode('text',{x:X,y:Y+14,class:'qt04-meter-text'});caption.textContent='q / (Cℰ) = '+fmt(z,2);ground.push(caption);label='Относительный заряд конденсатора';
  }else if(k==='pendulum04'||k==='orbit04'){
   if(k==='orbit04'){project=o=>[144+56*o.x/p.radius,159-56*o.y/p.radius];}
   else{const bob=model.find(o=>o.id==='lab3-'+k+'-bob'),pivot=model.find(o=>o.id==='lab3-'+k+'-pivot');if(bob&&pivot){const X=(pivot.x+pivot.x2)/2,Y=(pivot.y+pivot.y2)/2,L=Math.hypot((bob.x+bob.x2)/2-X,(bob.y+bob.y2)/2-Y);project=o=>[X+L*Math.sin(o.theta),Y+L*Math.cos(o.theta)];}}
   label='Фазы колебания через '+fmt(st.end/8,2)+' с';if(k==='orbit04')label='Положения через '+fmt(st.end/8,2)+' с';
  }
  if(project){const prior=[];for(let i=0;i<=8;i++){const ts=i*st.end/8;if(ts>st.t+1e-8)break;const o=sim(ts);const [x,y]=project(o);if(prior.some(a=>Math.hypot(x-a[0],y-a[1])<.7))continue;prior.push([x,y]);ground.push(ring(x,y));}}
  under.replaceChildren(...ground);if(legend.textContent!==label)legend.textContent=label;
 }
 function switchView(on){d.classList.toggle('qt04-focus',on);pane.hidden=!on;focus.setAttribute('aria-pressed',String(on));focus.textContent=on?'Вернуться к редактированию':'Показать ученику';}
 function channelName(k,i){
  if(i<3&&!['rc04','wave04','interference04'].includes(k)){
   const axis=qt04Quantity(k,0)[0];if(!i)return axis==='y'?'Высота':axis==='x'?'Координата x':k==='pendulum04'?'Дуговая координата':'Путь по наклонной';
   if(axis==='s')return k==='pendulum04'?(i===1?'Скорость по касательной':'Касательное ускорение'):(i===1?'Скорость вдоль пути':'Ускорение вдоль пути');
   return (i===1?'Проекция скорости':'Проекция ускорения')+' на '+axis;
  }
  return QW_TIME04[k].fields.plot.choices[i];
 }
 function numberRows(k,source,q){
  const indices=[0,1,Math.max(2,q)];return [['Время','t','с',source.t],...indices.map(i=>{const [sym,u]=qt04Quantity(k,i);return [channelName(k,i),sym,u,source.values[i]];})];
 }
 function refreshPlot(k,p,state){
  const sig=k+':'+JSON.stringify({...p,phase:0}),q=p.plot,end=state.end;
  if(plotSig!==sig){plotSig=sig;
   const wave=Array.from({length:121},(_,i)=>qt04State(k,p,end*i/120).values[q]),max=Math.max(0,...wave),min=Math.min(0,...wave),span=Math.max(max-min,Math.abs(max)*.05,Math.abs(min)*.05,1e-10);
   let lo=min<0?min-span*.06:0,hi=max>0?max+span*.06:0;if(max===min&&min===0){lo=-1;hi=1;}
   const l=48,r=338,t=18,b=113,px=i=>l+(r-l)*i,py=v=>b-(b-t)*(v-lo)/(hi-lo),prec=Math.min(6,Math.max(1,1-Math.floor(Math.log10(Math.max(Math.abs(min),Math.abs(max),.00001)))));mapY=py;
   const line=(x,y,X,Y,cls)=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" class="'+cls+'"/>',txt=(x,y,v,anchor='start')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+v+'</text>';
   const rangeTicks=min<0&&max>0?[max,0,min]:max===min&&max===0?[1,0,-1]:min<0?[0,min/2,min]:[max,max/2,0];
   trace.innerHTML=rangeTicks.map(v=>line(l,py(v),r,py(v),v===0?'qt04-axis':'qt04-grid')+txt(l-7,py(v)+4,fmt(v,prec),'end')).join('')+
    [0,.5,1].map(f=>line(px(f),t,px(f),b,'qt04-grid')+txt(px(f),b+17,fmt(f*end),f===1?'end':f===0?'start':'middle')).join('')+
    txt(l,12,qt04Quantity(k,q).join(', '))+txt(r+2,b+28,'t, с','end')+
    '<path class="qt04-curve" d="'+wave.map((v,i)=>(i?'L':'M')+px(i/120).toFixed(2)+' '+py(v).toFixed(2)).join(' ')+'"/><line class="qt04-cursor" y1="'+t+'" y2="'+b+'"/><circle class="qt04-probe" r="4.3"/>';
  }
  const x=48+290*state.t/state.end,y=mapY(state.values[q]),cursor=trace.querySelector('line'),probe=trace.querySelector('circle');cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);probe.setAttribute('cx',x);probe.setAttribute('cy',y);
 }
 function update(src,t,objects){
  if(!src){switchView(false);return;}if(pane.hidden)return;
  const k=src.key,p=src.parameters,spec=QW_TIME04[k],state=qt04State(k,p,t);model=objects||api.value();
  if(key!==k){key=k;fieldSig='';plotSig='';modelArea.setAttribute('viewBox',k==='rc04'?'15 79 238 135':k==='wave04'||k==='interference04'?'14 93 258 145':'12 73 260 155');tag.textContent=spec.tag.toLocaleLowerCase('ru');title.textContent=spec.title;channel.replaceChildren(...spec.fields.plot.choices.map((s,i)=>new Option(channelName(k,i),String(i))));
   fields.replaceChildren(...Object.entries(spec.fields).filter(([a])=>a!=='phase'&&a!=='plot').map(([a,f])=>{const label=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input');name.textContent=f.label;input.type='number';input.min=f.min;input.max=f.max;input.step=f.step;input.dataset.qt04Param=a;input.setAttribute('aria-label',f.label);label.append(name,input);return label;}));
   readings.replaceChildren(...numberRows(k,state,p.plot).map(([name,symbol,u])=>{const div=document.createElement('div'),caption=document.createElement('span'),val=document.createElement('b'),unit=document.createElement('small');caption.textContent=name+' · '+symbol;val.dataset.qt04Read='';unit.textContent=u;div.append(caption,val,unit);return div;}));
  }
  const sig=JSON.stringify({...p,phase:0});if(sig!==fieldSig){channel.value=String(p.plot);for(const el of fields.querySelectorAll('input'))el.value=String(p[el.dataset.qt04Param]);fieldSig=sig;numberRows(k,state,p.plot).forEach(([name,sym,u],i)=>{const row=readings.children[i];row.firstElementChild.textContent=name+' · '+sym;row.lastElementChild.textContent=u;});}
  numberRows(k,state,p.plot).forEach((row,i)=>{readings.children[i].querySelector('b').textContent=fmt(row[3]);});
  refreshPlot(k,p,state);
  // Only clone visible native objects belonging to the model. The authored sheet is untouched.
  const source=d.querySelector('#qw-visual-stage svg'),prefix='lab3-'+k+'-',from=model.findIndex(o=>o.id===prefix+'graph-head')+1,to=model.findIndex(o=>o.id===prefix+'graph-x');
  if(source&&from>0&&to>from){const groups=new Map([...source.querySelectorAll('g[data-qw-object]')].map(e=>[Number(e.dataset.qwObject),e]));
   inkLayer.replaceChildren(...model.slice(from,to).map((_,i)=>groups.get(i+from)?.cloneNode(true)).filter(Boolean));instrument(k,p,state);}
  const text=model.find(o=>o.id===prefix+'model')?.label||'';if(note.textContent!==text)note.textContent=text;
 }
 pane.addEventListener('change',e=>{const t=e.target,field=t.dataset.qt04Param||(t===channel?'plot':'');if(field&&t.value!==''&&t.reportValidity())setParameter(field,Number(t.value));});
 fields.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();e.target.blur();}});
 return {update,switchView,shown:()=>!pane.hidden};
}

// Per-dialog clock: display-only animation, with ONE undo record when a frame is accepted.
// Rendering uses absolute elapsed monotonic time; hidden tabs pause instead of skipping ahead.
export function qt04Transport(d,api){
 const bar=document.createElement('section');bar.dataset.time04Transport='';bar.setAttribute('aria-label','Время физического опыта');bar.hidden=true;
 bar.className='qt04-transport';
 bar.innerHTML='<div class="qt04-transport-heading"><strong>Шкала времени</strong><button type="button" class="qt04-focus-toggle" data-qo-command="mode" data-qt04-focus aria-pressed="false">Показать ученику</button></div><div class="qt04-transport-controls"><div class="qt04-buttons" role="group" data-qo-command-group="toolbar" aria-label="Управление опытом">'+
 [['play','▶','Пуск'],['pause','Ⅱ','Пауза'],['stop','■','Стоп: к началу'],['back','−0,1','Шаг назад на 0,1 с'],['step','+0,1','Шаг вперёд на 0,1 с'],['reset','↺','Вернуть исходные параметры']].map(([a,s,n])=>'<button type="button" data-time04-action="'+a+'" data-qo-command="'+(a==='reset'?'command':'tool')+'" aria-label="'+n+'" title="'+n+'">'+s+'</button>').join('')+
 '</div><select data-time04-speed aria-label="Скорость воспроизведения" title="Скорость воспроизведения">'+[.25,.5,1,2,4].map(n=>'<option value="'+n+'"'+(n===1?' selected':'')+'>'+String(n).replace(".",",")+'×</option>').join('')+'</select><input data-time04-seek aria-label="Момент опыта, секунды" type="range" min="0" step="any"><output data-time04-clock></output></div>';
 const transportIcons={play:'play',stop:'square',reset:'rotate-ccw'};
 for(const [a,icon] of Object.entries(transportIcons))bar.querySelector('[data-time04-action="'+a+'"]').innerHTML=qoWorkIcon(icon,16);
 bar.querySelector('[data-time04-action="pause"]').innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8.5 5v14m7-14v14"/></svg>';
 const mount=d.querySelector('.qw-visual-canvas');mount.append(bar);
 const seek=bar.querySelector('[data-time04-seek]'),speed=bar.querySelector('[data-time04-speed]'),clock=bar.querySelector('output');
 let raf=0,active=false,position=0,last=0,rate=1,paintAt=-1,src=null,base=null,scrubbing=false;
 const focus=bar.querySelector('[data-qt04-focus]');
 const classroom=qt04Classroom(d,bar,focus,api,(field,newValue)=>{if(!src)return;const spec=QW_TIME04[src.key].fields[field];if(!spec||!Number.isFinite(newValue)||newValue<spec.min||newValue>spec.max)return;if(active||scrubbing)pauseAtNow();
  const key=src.key,p={...src.parameters,[field]:newValue};if(src.parameters[field]!==newValue)api.accept(api.frame(key,p,api.value()));});
 focus.addEventListener('click',()=>{if(!src)return;classroom.switchView(!classroom.shown());classroom.update(src,position,api.value());});

 d.addEventListener('keydown',e=>{if(e.key==='Escape'&&classroom.shown()&&e.target.tagName!=='SELECT'){e.preventDefault();e.stopImmediatePropagation();classroom.switchView(false);focus.focus();}},true);
 const recipe=()=>api.value()?.find(o=>Object.hasOwn(QW_TIME04,o.physicsRecipe?.key))?.physicsRecipe;
 function controls(){if(!src)return;const end=qt04Duration(src.key,src.parameters);seek.max=String(end);seek.value=String(position);clock.value=qt04fmt(position)+' / '+qt04fmt(end)+' с';bar.querySelector('[data-time04-action="pause"]').disabled=!active;bar.querySelector('[data-time04-action="play"]').disabled=active;bar.dataset.playing=String(active);}
 function halt(){if(raf)cancelAnimationFrame(raf);raf=0;active=false;}
 function sample(){if(!src)return null;const p={...src.parameters,phase:Math.max(0,Math.min(1,position/qt04Duration(src.key,src.parameters)))};return api.frame(src.key,p,base||api.value());}
 function frame(now){if(!active||!src||!d.isConnected||!d.open){halt();return;}const end=qt04Duration(src.key,src.parameters);position=Math.min(end,position+(now-last)*rate/1000);last=now;
  if(position>=end){finish();return;}if(now-paintAt>=30){const shot=sample();api.preview(shot);classroom.update(src,position,shot);controls();paintAt=now;}raf=requestAnimationFrame(frame);}
 let shelfBeforeLab=null;
 function sync(){if(active||scrubbing)return;src=recipe();bar.hidden=!src;
  if(src&&!shelfBeforeLab){const shelves=[...d.querySelectorAll('.sci-command-shelf details.sci-shelf-group')];shelfBeforeLab=shelves.map(x=>[x,x.open]);shelves.slice(1).forEach(x=>x.open=false);}
  if(!src&&shelfBeforeLab){shelfBeforeLab.forEach(([x,open])=>x.open=open);shelfBeforeLab=null;}
  d.classList.toggle('qt04-lab',!!src);if(!src){classroom.update(null);return;}position=src.parameters.phase*qt04Duration(src.key,src.parameters);controls();classroom.update(src,position,api.value());}
 function snapshot(){if(!src)return false;if(!base)base=api.value();return true;}
 function finish(){halt();scrubbing=false;if(base){const next=sample();base=null;if(next)api.accept(next);}sync();}
 function dispatch(action){const o=recipe();if(o)d.dispatchEvent(new CustomEvent('qo-science-transport',{bubbles:true,detail:{action,time:position,key:o.key}}));}
 function pauseAtNow(){if(active&&src){const end=qt04Duration(src.key,src.parameters);position=Math.min(end,position+(performance.now()-last)*rate/1000);}finish();}
 bar.addEventListener('click',e=>{const action=e.target.closest('button')?.dataset.time04Action;if(!action||!src)return;
  if(action==='play'){if(active)return;snapshot();const end=qt04Duration(src.key,src.parameters);if(position>=end-1e-8)position=0;active=true;last=performance.now();paintAt=-1;controls();raf=requestAnimationFrame(frame);}
  else if(action==='pause'){pauseAtNow();}
  else if(action==='reset'){halt();scrubbing=false;base=null;const key=src.key,p=Object.fromEntries(Object.entries(QW_TIME04[key].fields).map(([k,f])=>[k,k==='phase'?0:f.value]));api.accept(api.frame(key,p,api.value()));speed.value='1';rate=1;sync();}
  else{snapshot();halt();const dur=qt04Duration(src.key,src.parameters);position=action==='stop'?0:Math.min(dur,Math.max(0,position+(action==='back'?-.1:.1)));finish();}
  dispatch(action);
 });
 speed.addEventListener('change',()=>{if(active&&src){const now=performance.now();position=Math.min(qt04Duration(src.key,src.parameters),position+(now-last)*rate/1000);last=now;}rate=Number(speed.value);});
 seek.addEventListener('input',()=>{if(!snapshot())return;scrubbing=true;halt();position=Number(seek.value);const shot=sample();api.preview(shot);classroom.update(src,position,shot);controls();});
 seek.addEventListener('change',()=>{if(scrubbing){finish();dispatch('seek');}});
 const interrupt=e=>{if((active||scrubbing)&&!bar.contains(e.target))pauseAtNow();};
 d.addEventListener('pointerdown',interrupt,true);d.addEventListener('keydown',e=>{if((active||scrubbing)&&!bar.contains(e.target))pauseAtNow();},true);
 function visibility(){if(document.hidden&&(active||scrubbing))pauseAtNow();}
 document.addEventListener('visibilitychange',visibility);d.addEventListener('close',()=>{halt();base=null;document.removeEventListener('visibilitychange',visibility);},{once:true});
 return {sync,settle:()=>{if(active||scrubbing)pauseAtNow();}};
}

