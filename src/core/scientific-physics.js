/* Scientific Workspace 02 — quantitative teaching constructions. The factories produce
 * ordinary editable diagram primitives, not pictures. Wires carry terminal IDs.
 * Optional source metadata remembers the generating parameter, not freehand edits. */
import {ql3Check} from './scientific-physics-lab.js';
export const QW_PHYSICS_PRESETS=Object.freeze({
 atwood:{title:'Механика · машина Атвуда',field:'Масса правого груза, кг',min:2.5,max:6,step:.5,value:3},
 hooke:{title:'Механика · равновесие на пружине',field:'Масса груза, кг',min:.2,max:1,step:.1,value:.6},
 lever:{title:'Механика · равновесие рычага',field:'Правое плечо, м',min:1,max:4,step:.25,value:3},
 parallelCircuit:{title:'Цепь · две параллельные ветви',field:'Сопротивление R₂, Ом',min:3,max:24,step:1,value:12},
 capacitorCharge:{title:'Цепь · заряд конденсатора',field:'Ёмкость, мкФ',min:1,max:20,step:1,value:5},
 opticalBoundary:{title:'Оптика · граница стекло–воздух',field:'Угол падения в стекле, °',min:10,max:75,step:1,value:30},
 stringMode:{title:'Колебания · собственные моды струны',field:'Номер гармоники n',min:1,max:5,step:1,value:3},
 isotherm:{title:'Термодинамика · изотерма газа',field:'Конечный объём, л',min:1.5,max:4,step:.25,value:3},
 hydrostatic:{title:'Гидростатика · давление на глубине',field:'Глубина датчика, см',min:5,max:35,step:1,value:20}
});
export function qwCheckedPhysicsRecipe(raw){
 if(raw?.v===2)return ql3Check(raw);
 if(!raw||raw.v!==1||typeof raw.key!=='string'||!Object.hasOwn(QW_PHYSICS_PRESETS,raw.key))throw Error('Неизвестная физическая модель');
 const spec=QW_PHYSICS_PRESETS[raw.key],n=raw.parameter;
 if(typeof n!=='number'||!Number.isFinite(n)||n<spec.min||n>spec.max||(raw.key==='stringMode'&&!Number.isInteger(n)))throw Error('Параметр физической модели вне допустимого диапазона');
 return {v:1,key:raw.key,parameter:n};
}
export function qwPhysicsConstruction(key,v){
 const source=qwCheckedPhysicsRecipe({v:1,key,parameter:v});
 const C={ink:'#253b4c',primary:'#00766f',second:'#315c94',warm:'#a14e21',muted:'#627485',rule:'#b0bdc4',pale:'#eaf3f3'};
 const rows=[],id=n=>'phy-'+key+'-'+n,style=(stroke,width=1.6,fill)=>({stroke,width,...(fill?{fill}:{})});
 const add=(kind,n,x,y,x2,y2,props={})=>(rows.push({kind,id:id(n),x,y,x2,y2,label:'',...props}),rows.at(-1));
 const line=(n,x,y,x2,y2,color=C.ink,w=1.6,kind='line')=>add(kind,n,x,y,x2,y2,{style:style(color,w)});
 const text=(n,x,y,label,color=C.ink,size=14)=>add('text',n,x,y,x,y,{label,labelSize:size,style:{text:color}});
 const box=(n,x,y,x2,y2,col=C.ink,fill=C.pale)=>add('block',n,x,y,x2,y2,{style:style(col,1.8,fill)});
 const dot=(n,x,y,color=C.ink)=>add('point',n,x,y,x,y,{style:style(color,1.7)});
 const paths=(n,points,color=C.ink,w=1.9)=>add('polyline',n,points[0][0],points[0][1],points.at(-1)[0],points.at(-1)[1],{vertices:points.map(([x,y])=>({x,y})),style:style(color,w)});
 const wire=(n,a,ap,b,bp,bend)=>add('wireOrth',n,1,1,3,3,{links:{start:{id:id(a),port:ap},end:{id:id(b),port:bp}},bend,style:style(C.ink,1.8)});
 const comp=(kind,n,x,y,x2,y2,col=C.ink)=>add(kind,n,x,y,x2,y2,{style:style(col,2)});
 const num=(n,d=2)=>Number(n.toFixed(d)).toLocaleString('ru-RU',{useGrouping:false});
 const title=(n,s)=>{text('section',24,28,n,C.primary,12);text('heading',24,55,s,C.ink,20);};
 const caption=s=>{line('baseline',24,279,496,279,C.rule,.8);text('result',24,302,s,C.ink,14);};
 if(key==='atwood'){
  title('01   /   ДИНАМИКА','Два груза на одной нити');
  const a=10*(v-2)/(v+2),T=40*v/(v+2),cx=218,cy=117,r=32;
  line('support',264,71,172,71,C.ink,2,'ground');
  comp('fixedPulley','wheel',cx-r,cy-r,cx+r,cy+r);
  add('arc','threadArc',cx-r,cy-r,cx+r,cy+r,{startAngle:0,endAngle:180,style:style(C.primary,2.4)});
  line('threadLeft',cx-r,cy,cx-r,178,C.primary,2.4,'rope');line('threadRight',cx+r,cy,cx+r,199,C.primary,2.4,'rope');
  box('left',cx-r-23,178,cx-r+23,211);box('right',cx+r-26,199,cx+r+26,239,C.ink,'#d7e8e7');
  text('m1',106,203,'2 кг');text('m2',288,224,num(v)+' кг');
  const L=18+7*a;
  line('acc1',143,175,143,175-L,C.second,2.2,'accelerationVector');line('acc2',316,185-L,316,185,C.second,2.2,'accelerationVector');
  text('a1',126,168-L,'a',C.second);text('a2',327,178,'a',C.second);
  text('conditions',350,100,'Идеальный блок',C.muted,13);text('conditions2',350,120,'и лёгкая нить',C.muted,13);
  caption('a = '+num(a)+' м/с²     ·     T = '+num(T)+' Н     ·     g = 10 м/с²');
 }else if(key==='hooke'){
  title('02   /   УПРУГОСТЬ','Удлинение из условия равновесия');
  const top=91,y0=159,ext=60*v,end=y0+ext;
  line('support',357,top,111,top,C.ink,2,'ground');
  line('natural',153,top,153,y0,C.muted,1.6,'spring');line('stretched',294,top,294,end,C.primary,2.2,'spring');
  line('initialGuide',159,y0,391,y0,C.muted,1.0,'dashed');line('endGuide',317,end,391,end,C.muted,1.0,'dashed');
  box('mass',274,end,314,end+28);text('massText',235,end+45,'m = '+num(v)+' кг');
  text('freeLabel',94,200,'Без груза',C.muted,13);
  add('dimension','extension',377,y0,377,end,{style:style(C.warm,1.1)});
  text('extensionText',390,(y0+end)/2+5,'Δl',C.warm);
  caption('k = 100 Н/м     ·     g = 10 м/с²     ·     Δl = '+num(10*v)+' см');
 }else if(key==='lever'){
  title('03   /   МОМЕНТ СИЛЫ','Рычаг в равновесии');
  const O=230,y=158,left=O-100,right=O+50*v,Fr=24/v;
  add('rect','beam',74,y-4,460,y+4,{style:style(C.ink,1.8,'#e6eeee')});
  paths('fulcrum',[[O-16,y+29],[O,y+4],[O+16,y+29],[O-16,y+29]],C.ink,1.8);
  line('ground',O-29,y+31,O+29,y+31,C.muted,1.3,'ground');
  line('F1',left,y,left,y+12*3,C.primary,2.4,'forceVector');line('F2',right,y,right,y+Fr*3,C.second,2.4,'forceVector');
  text('F1text',left-29,y+58,'12 Н',C.primary);text('F2text',right+9,y+Fr*3+12,num(Fr)+' Н',C.second);
  for(const [k,x] of [['L',left],['O',O],['R',right]])line('ext'+k,x,119,x,y-9,C.rule,.85,'dashed');
  add('dimension','arm1',left,121,O,121,{style:style(C.muted,1.2)});add('dimension','arm2',O,121,right,121,{style:style(C.muted,1.2)});
  text('length1',(left+O)/2-12,112,'2 м');text('length2',(right+O)/2-14,112,num(v)+' м');
  caption('F₁l₁ = F₂l₂     ·     |M₁| = |M₂| = 24 Н·м');
 }else if(key==='parallelCircuit'){
  title('04   /   ПОСТОЯННЫЙ ТОК','Две ветви под общим напряжением');
  comp('resistor','r1',188,75,323,111);comp('resistor','r2',188,140,323,176,C.primary);
  comp('cell','source',156,206,233,248);comp('ammeter','A',300,202,377,252,C.second);
  comp('junction','L',107,158,107,158);comp('junction','R',408,158,408,158);
  wire('w1','L','U','r1','L',107);wire('w2','r1','R','R','U',408);wire('w3','L','R','r2','L',148);wire('w4','r2','R','R','L',367);
  wire('w5','source','L','L','D',107);wire('w6','source','R','A','L',267);wire('w7','A','R','R','D',408);
  text('label1',233,83,'6 Ом');text('label2',229,147,num(v)+' Ом',C.primary);text('U',165,258,'12 В');
  caption('I₁ = 2 А     ·     I₂ = '+num(12/v)+' А     ·     I = '+num(2+12/v)+' А');
 }else if(key==='capacitorCharge'){
  title('05   /   ЭЛЕКТРИЧЕСКОЕ ПОЛЕ','Конденсатор после зарядки');
  comp('capacitor','cap',187,113,333,185,C.primary);comp('cell','source',200,201,321,254);
  wire('left','source','L','cap','L',96);wire('right','cap','R','source','R',424);
  text('capValue',222,102,'C = '+num(v)+' мкФ',C.primary);
  text('plus',233,128,'+',C.warm);text('minus',276,128,'−',C.second);
  text('supply',242,260,'8 В');text('state',60,82,'Установившийся режим',C.muted,12);
  caption('U = 8 В     ·     |q| = '+num(8*v)+' мкКл     ·     W = '+num(32*v)+' мкДж');
 }else if(key==='opticalBoundary'){
  title('06   /   ГЕОМЕТРИЧЕСКАЯ ОПТИКА','Свет из стекла в воздух');
  const xc=258,yc=176,L=112,rad=v*Math.PI/180,si=Math.sin(rad),co=Math.cos(rad),limit=1.5*si;
  line('boundary',47,yc,475,yc,C.primary,2.1);line('normal',xc,68,xc,262,C.muted,1.0,'dashed');
  text('glass',49,160,'Стекло  ·  1,50',C.ink,14);text('air',49,200,'Воздух  ·  1,00',C.ink,14);
  line('incoming',xc-L*si,yc-L*co,xc,yc,C.ink,2.1,'arrow');
  line('reflected',xc,yc,xc+L*si,yc-L*co,C.warm,1.9,'arrow');
  if(limit<=1){
   line('transmitted',xc,yc,xc+85*limit,yc+85*Math.sqrt(1-limit*limit),C.second,2.0,'arrow');
   caption('α = '+num(v)+'°     ·     β = '+num(Math.asin(limit)*180/Math.PI,1)+'°     ·     n₁ sin α = n₂ sin β');
  }else caption('α = '+num(v)+'° > 41,8°     ·     Полное внутреннее отражение');
 }else if(key==='stringMode'){
  title('07   /   ВОЛНЫ','Стоячая волна на закреплённой струне');
  const x0=65,x1=455,y=168,A=51;
  line('zero',x0,y,x1,y,C.muted,1,'dashed');
  for(let i=0;i<v;i++){
   const ps=Array.from({length:21},(_,j)=>{const u=(i+j/20)/v;return [x0+(x1-x0)*u,y-A*Math.sin(Math.PI*(i+j/20))]});
   paths('opposite'+i,ps.map(([x,yy])=>[x,2*y-yy]),C.rule,1.3);paths('lobe'+i,ps,C.primary,2.6);
  }
  for(let i=0;i<=v;i++)dot('node'+i,x0+(x1-x0)*i/v,y,C.ink);
  line('leftClamp',x0,y-18,x0,y+18,C.ink,2.6);line('rightClamp',x1,y+18,x1,y-18,C.ink,2.6);
  text('waveLabel',69,93,'Крайние положения',C.muted,13);text('len',178,247,'L = 1,2 м     ·     v = 120 м/с',C.ink,14);
  caption('Гармоника '+num(v)+'     ·     λ = '+num(2.4/v,3)+' м     ·     f = '+num(v*50)+' Гц');
 }else if(key==='isotherm'){
  title('08   /   ИДЕАЛЬНЫЙ ГАЗ','Изотермическое расширение');
  const xx=V=>86+85*V,yy=p=>240-p*.49;
  line('vx',86,240,469,240,C.ink,1.5,'arrow');line('py',86,241,86,67,C.ink,1.5,'arrow');
  for(let i=1;i<=4;i++){const x=xx(i);line('tickv'+i,x,237,x,244,C.ink,1);text('v'+i,x-3,260,''+i,C.muted,12);}
  for(const p of [100,200,300]){const y=yy(p);line('tickp'+p,81,y,90,y,C.ink,1);text('p'+p,45,y+4,''+p,C.muted,12);}
  text('yl',29,80,'p, кПа',C.ink,12);text('xl',462,261,'V, л',C.ink,12);
  const pts=Array.from({length:36},(_,j)=>{const V=1+3*j/35;return[xx(V),yy(300/V)]});
  paths('curve',pts,C.rule,1.4);
  paths('process',Array.from({length:36},(_,j)=>{const V=1+(v-1)*j/35;return[xx(V),yy(300/V)]}),C.primary,2.7);
  for(const [n,V,o] of [['A',1,-11],['B',v,9]]){dot(n,xx(V),yy(300/V),n==='A'?C.ink:C.primary);text('letter'+n,xx(V)+o,yy(300/V)-10,n,n==='A'?C.ink:C.primary);}
  caption('T = const     ·     p₁V₁ = p₂V₂     ·     p₂ = '+num(300/v,1)+' кПа');
 }else if(key==='hydrostatic'){
  title('09   /   ЖИДКОСТИ','Избыточное давление под водой');
  const top=101,h=3.45*v,y=top+h;
  add('rect','water',127,top,355,245,{style:style('#e4f0ef',.7,'#e4f0ef')});
  paths('vessel',[[126,84],[126,246],[356,246],[356,84]],C.ink,2.4);line('surface',127,top,355,top,C.primary,1.7);
  line('sensorLead',253,y,303,y,C.muted,1.1,'dashed');dot('sensor',253,y,C.primary);
  add('dimension','depth',310,top,310,y,{style:style(C.warm,1.1)});
  text('atmosphere',158,89,'Атмосферное давление',C.muted,13);
  text('h',369,top+h/2+4,'h = '+num(v)+' см',C.warm,14);text('waterName',143,230,'Вода',C.primary,13);
  caption('ρ = 1000 кг/м³     ·     g = 10 м/с²     ·     Δp = '+num(v/10)+' кПа');
 }
 rows[0].physicsRecipe=source;return rows;
}
