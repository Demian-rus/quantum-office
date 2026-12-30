/* This offline compiler embeds authored QMATERIAL models. Loading the atlas never seeds the user's store. */
import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
import {qwValidateDiagram,qwValidateGraph} from '../../../src/core/work-model.js';
import {qs4ArtSet} from '../../../src/core/scientific-art.js';
import {qs3Node,qs2NewNode} from '../../../src/core/scientific-geometry.js';
const here=import.meta.dirname, root=path.resolve(here,'../../..'),demo=path.join(root,'demos'),read=async f=>JSON.parse((await fs.readFile(f,'utf8')).replace(/^\uFEFF/,''));
const library=[], docs={}, date='2026-12-25T00:00:00.000Z', math='Математика',phys='Физика';
function register(id,doc,subject,section,topic,src,tags=[]){
 const all=doc.blocks.flatMap(b=>b.items),item=all.find(i=>['graph','diagram'].includes(i.kind));if(!item)throw Error('Missing model: '+id);
 const styleById={'pythagoras':'editorial','trig-circle':'academic','beating':'blackboard','central-symmetry':'minimal','sphere-offset':'presentation','vector-projections':'academic'};
 if(styleById[id])qs4ArtSet(item.model,styleById[id]);
 // The native plotting frame is 369 × 216 user units. In these two plane-curve
 // lessons x and y describe the same unit of distance, not independent data.
 if(id==='sw03-05-polar'||id==='sw03-07-parametric'){item.model.xmin=-41/6;item.model.xmax=41/6;item.model.ymin=-4;item.model.ymax=4;}
 item.model=(item.kind==='graph'?qwValidateGraph:qwValidateDiagram)(item.model);
 if(item.kind==='diagram'&&item.model.some(o=>o.geometryValid===false))throw Error('Invalid authored object '+id);
 if(docs[id])throw Error('Duplicate catalog ID: '+id);
 const guide=all.find(i=>i.kind==='text')?.source||item.caption||topic;
 const tagset=[...new Set([subject,section,...tags,...(doc.tags||[])].filter(x=>x&&!/Scientific Workspace|Интерактивная лаборатория|Динамическая математика|Редактируемый график|Исследование$/.test(x)))].slice(0,20);
 docs[id]={...doc,tags:tagset};library.push({id,title:doc.title,subject,section,topic:topic||doc.topic||doc.title,kind:item.kind,grade:doc.grade||'',tags:tagset,guide,source:src,file:id+'.qmaterial'});
}
const sw3=await read(path.join(demo,'scientific03/demo-manifest.json'));
const branches=['Кинематика','Динамика','Колебания и волны','Статика','Динамика','Оптика','Оптика','Электричество'];
for(const e of sw3.filter(e=>e.file)){const upgraded=e.file==='geometry/01-inscribed-triangle.qmaterial',series=upgraded?'scientific04':'scientific03',d=await read(path.join(demo,series,e.file)),id='sw03-'+path.basename(e.file,'.qmaterial');const fname=e.file;let section=fname.startsWith('physics/')?branches[Number(path.basename(fname).slice(0,2))-11]:fname.startsWith('stereo/')?'Стереометрия':fname.startsWith('graph/')?(fname.includes('tangent-normal')||fname.includes('integral')?'Математический анализ':fname.includes('sine')||fname.includes('polar')?'Тригонометрия':'Функции'):'Планиметрия';register(id,d,fname.startsWith('physics/')?phys:math,section,e.topic,series+'/'+fname);}
const prev=[
 ['scientific01/geometry/01-geometry',math,'Планиметрия','Угол, опирающийся на диаметр'],
 ['scientific01/geometry/04-electric',phys,'Электричество','Измерение напряжения'],
 ['scientific01/graph/Function-study',math,'Функции','Уравнение как пересечение графиков'],
 ['scientific02/geometry/Secant-laboratory',math,'Планиметрия','Перпендикуляр из центра к хорде'],
 ['scientific02/graph/02-step',math,'Функции','Разрыв и ступенчатый сигнал'],
 ['scientific02/physics/capacitorCharge',phys,'Электричество','Переходный процесс в RC-цепи'],
 ['scientific02/physics/hooke',phys,'Динамика','Закон Гука и равновесие'],
 ['scientific02/physics/hydrostatic',phys,'Гидростатика','Давление на глубине'],
 ['scientific02/physics/isotherm',phys,'Термодинамика','Изотермическое сжатие'],
 ['scientific02/physics/parallelCircuit',phys,'Электричество','Соединение проводников'],
 ['scientific02/physics/stringMode',phys,'Колебания и волны','Узлы и пучности']];
for(const [file,s,k,t] of prev)register('legacy-'+path.basename(file).toLowerCase(),await read(path.join(demo,file+'.qmaterial')),s,k,t,file+'.qmaterial');
const blue='#244f79',teal='#087b71',rust='#a94d2b',faint='#738795',ink='#294357';
const P=(id,x,y,label=id,fixed=false)=>({...qs3Node('freePoint',id,[],{x,y,label}),fixed});
const D=(op,id,refs,opts={},col=ink)=>{const o=qs3Node(op,id,refs,opts);return {...o,style:{...o.style,stroke:col}};};
const L=(id,i,j,col=blue)=>D('segment2',id,[i,j],{},col);
const obj=(kind,id,x,y,x2,y2,stroke,label='',width=2)=>({id,kind,x,y,x2,y2,label,style:{stroke,width,fill:'none'}});
const text=(id,x,y,s,col,size=14)=>({id,kind:'text',x,y,x2:x,y2:y,label:s,labelSize:size,style:{text:col}});
function original(id,title,subject,section,topic,prompt,answer,model,tags=[],kind='diagram',grade='8–11'){
 const uid='sw04-'+id,doc={format:'quantum-office-material',version:1,id:uid,type:'mini',title,subject,grade,topic,tags,createdAt:date,updatedAt:date,blocks:[{id:'condition',title:'Исследование',items:[{id:'question',kind:'text',source:prompt},{id:'model',kind,model,width:94,align:'center',caption:topic}]},{id:'solution',title:'Объяснение',items:[{id:'answer',kind:'text',source:answer}]}]};register(id,doc,subject,section,topic,'scientific04 / авторская модель',tags);
}
// A right triangle with draggable perpendicular legs. Each of the three squares follows its side.
{
 const nodes=[],append=(...a)=>nodes.push(...a);
 append(obj('line','horizontal',80,161,402,161,faint),obj('line','vertical',237,56,237,254,faint));
 append(P('A',237,161,'A',true),D('onLine','B',['horizontal'],{t:(309-80)/322,label:'B'}),D('onLine','C',['vertical'],{t:(107-56)/198,label:'C'}));
 append(D('triangle3','triangle',['A','B','C'],{},ink));
 for(const [a,b,color,fill] of [['A','B',blue,'#d9e8f2'],['B','C',rust,'#f3e4d8'],['C','A',teal,'#d9eee8']]){
  const i=a+b+'u',j=a+b+'v';append(D('rotatePoint',i,[b,a],{angle:-90}),D('rotatePoint',j,[a,b],{angle:90}));
  const q=D('polygonN','sq'+a+b,[a,b,j,i],{},color);q.style.fill=fill;append(q);
 }
 original('pythagoras','Три квадрата Пифагора',math,'Планиметрия','Площади квадратов на сторонах прямоугольного треугольника','Передвигайте B вправо и C вверх от A, не меняя прямого угла. Как связаны площади трёх квадратов?','Квадраты построены поворотами на 90°. Для прямоугольного ABC выполняется S(AB) + S(AC) = S(BC). При переходе через A направление наружного построения меняется.',nodes,['теорема Пифагора','площади','прямоугольный треугольник']);
}
function projections(isCircle){
 const ox=isCircle?242:156,oy=isCircle?157:220,r=94,ax=obj('arrow','ax',52,oy,455,oy,blue,'x',1.8),ay=obj('arrow','ay',ox,285,ox,24,blue,'y',1.8);
 const O=P('O',ox,oy,'O',true),A=isCircle?D('onCircle','A',['circ'],{t:-Math.PI/3,label:'P'},rust):P('A',344,92,'P');
 const n=[ax,ay,O,...(isCircle?[D('circleRadius','circ',['O'],{radius:r},blue)]:[]),A];
 // Use native perpendicular drop via hidden-free coordinate construction: finite segments + axis intersections.
 n.push(D('perpendicularThrough','px',['ax','A'],{},faint),D('perpendicularThrough','py',['ay','A'],{},faint));
 n.push(D('intersection','X',['ax','px'],{label:'X'},teal),D('intersection','Y',['ay','py'],{label:'Y'},teal),L('ox','O','X',teal),L('oy','O','Y',rust),L('op','O','A',blue));
 if(!isCircle){n.push(D('similarPoint','tip1',['O','A'],{angle:18,factor:.085},blue),D('similarPoint','tip2',['O','A'],{angle:-18,factor:.085},blue));const tip=D('triangle3','arrowhead',['A','tip1','tip2'],{},blue);tip.style.fill=blue;n.push(tip);}
 if(isCircle)n.push(text('legend',31,305,'OX = cos α     •     OY = sin α  (направленные проекции; радиус 1)',ink,12));
 else n.push(text('legend',41,307,'OP задаёт вектор, а OX и OY — его проекции на оси.',ink,13));
 return n;
}
original('vector-projections','Вектор и две проекции',math,'Векторы','Ортогональные координаты вектора','Двигайте точку P. В каких четвертях проекции на x и y имеют разные знаки?','Во II и IV четвертях. Учитывается направление от O; длины отрезков сами по себе неотрицательны.',projections(false),['проекция вектора','декартовы координаты']);
original('trig-circle','Единичная окружность: две координаты угла',math,'Тригонометрия','Синус и косинус как направленные проекции','Перемещайте P по окружности. Когда косинус отрицателен, а синус положителен?','Во II четверти. Для угла α от положительной полуоси x против часовой стрелки координаты P равны (cos α; sin α).',projections(true),['тригонометрическая окружность','синус','косинус']);
// Constructions: each moved source drives its dependent objects.
{
 const n=[P('A',120,228),P('B',406,214),P('C',278,78),D('triangle3','tri',['A','B','C']),{...qs2NewNode('sideMidpoint','tri','M',1),label:'M'},{...qs2NewNode('sideMidpoint','tri','N',0),label:'N'},L('MN','M','N',rust)];
 original('midline','Средняя линия: половина основания',math,'Планиметрия','Середины двух сторон и подобие','Перемещайте вершину C. Как изменяются направление и длина MN относительно AB?','М и N остаются серединами AC и BC, поэтому MN ∥ AB и MN = AB/2.',n,['средняя линия','подобие']);
}
{
 const n=[P('O',235,164),P('A',136,229),P('B',349,191),P('C',300,76),D('triangle3','original',['A','B','C']),...['A','B','C'].map((p,i)=>D('centralMirror','k'+i,[p,'O'],{label:p+'′'},rust)),D('triangle3','image',['k0','k1','k2'],{},rust),L('pair','A','k0',faint)];
 original('central-symmetry','Центральная симметрия треугольника',math,'Координатная геометрия','Симметрия относительно подвижного центра','Сдвиньте O, не трогая вершины. Как перемещается отражение?','Для образа A′ имеем A′ = 2O − A. Перенос центра на вектор u переносит весь образ на 2u.',n,['центральная симметрия','вектор переноса']);
}
{
 const n=[P('A',132,213),P('B',381,213),P('C',239,81),D('triangle3','tri',['A','B','C']),qs2NewNode('median','tri','mA',0),qs2NewNode('median','tri','mB',1),qs2NewNode('median','tri','mC',2),D('intersection','G',['mA','mB'],{label:'G'},rust)];
 original('triangle-centroid','Центр масс трёх одинаковых точек',math,'Векторы','Пересечение медиан и среднее координат','Потяните вершину, оставив две другие на месте. Во сколько раз меньше сместится G?','G = (A + B + C)/3 в векторной записи. Перемещение одной вершины на u смещает G на u/3.',n,['центроид','медианы','векторы']);
}
// Functions in native graph grammar; one parameter at a time, correct plotted domain and units.
const gs=[
 ['distance-sum','Два расстояния на числовой прямой',math,'Координатная геометрия','Сумма расстояний до двух точек','abs(x-a)+abs(x+a)',[-5,5,-1,12],'x','d',2,.2,4,'Почему нижняя часть графика плоская?','Между −a и a сумма расстояний постоянна и равна 2a. Вне этого отрезка она равна 2|x|.'],
 ['exponential','Период полураспада',phys,'Атомная физика','Число нераспавшихся ядер в среднем','8*exp(-ln(2)*x/a)',[0,8,0,9],'t, ч','N, тыс.',2,.5,4,'Меняйте период полураспада a. Когда число ядер станет равным 2 тысячам?','После двух периодов полураспада: 8 → 4 → 2 тысячи. График описывает математическое ожидание.'],
 ['magnetic-flux','Поворот рамки в магнитном поле',phys,'Магнетизм','Поток через плоскую рамку','a*cos(x)',[0,6.3,-4,4],'α, рад','Φ, мВб',2,.5,3.8,'При каком угле поток меняет знак? Меняйте a = BS в мВб.','Угол измеряется от положительной нормали: Φ = BS cos α. Нули при π/2 и 3π/2.'],
 ['ideal-gas-volume','Температурная шкала идеального газа',phys,'Молекулярная физика','Изобарное расширение при фиксированном количестве вещества','a*x/300',[200,450,0,10],'T, K','V, л',4,1,6,'Меняйте объём a при 300 К. Что остаётся неизменным вдоль одной изобары?','V/T = const при фиксированных p и количестве вещества. Ось температуры градуирована в кельвинах.'],
 ['magnetic-force','Проводник между полюсами',phys,'Магнетизм','Модуль силы Ампера в зависимости от угла','a*sin(x)',[0,3.15,0,4],'α, рад','F, Н',2,.5,3.8,'Когда сила максимальна? Параметр a равен BIl.','У прямого проводника в однородном поле F = BIl sin α; максимум при α = π/2. Физический интервал: [0; π].'],
 ['buoyancy','Погружение призмы в воду',phys,'Гидростатика','Архимедова сила до полного погружения','a*(x+1-abs(x-1))/2',[0,2,0,10],'h/H','F, Н',5,1,8,'Может ли сила Архимеда продолжать расти после полного погружения призмы?','До h/H = 1 вытесненный объём растёт линейно. После полного погружения он постоянен; плотность воды считаем неизменной.'],
 ['coulomb','Поле точечного заряда',phys,'Электричество','Обратный квадрат расстояния','a/x^2',[.5,4,0,13],'r, м','E, В/м',3,.5,6,'Сравните модуль E на расстояниях 1 и 2 м.','Для точечного заряда E = k|q|/r². При удвоении расстояния E уменьшается в 4 раза.'],
 ['temperature-mixing','Тепловой баланс без потерь',phys,'Термодинамика','Смешивание воды двух температур','(20*a+80*x)/(a+x)',[0,5,0,85],'m₂, кг','T, °C',1,.3,4,'Сколько горячей воды нужно добавить к a кг холодной, чтобы получить 50 °C?','При одинаковой теплоёмкости воды: m₂ = a. 50 °C — среднее двух температур лишь при равных массах.'],
 ['beating','Биения двух близких частот',phys,'Колебания и волны','Суперпозиция двух гармонических сигналов','sin(10*x)+sin((10+a)*x)',[0,12,-2.5,2.5],'t, с','s, усл.',1,.3,2,'Как разность угловых частот a влияет на повторение максимумов амплитуды?','Период биений T = 2π/a. Сумма равна 2cos(at/2)sin((10+a/2)t).'],
 ['log-tangent','Логарифм и оценка приращения',math,'Математический анализ','Линеаризация натурального логарифма', ['ln(x)','ln(a)+(x-a)/a'],[.2,5,-2,3],'x','y',1,.4,3.5,'Перемещайте a. С какой стороны касательная оценивает ln x?','На x > 0 логарифм строго вогнут: график всюду ниже касательной, кроме точки касания.'],
 ['lens-power','Оптическая сила двух тонких линз',phys,'Оптика','Система тонких линз в контакте','x+a',[-6,6,-10,10],'D₁, дптр','D, дптр',2,-4,4,'Как компенсировать оптическую силу второй линзы a?','В приближении тонких линз в контакте D = D₁ + D₂ = 0 при D₁ = −a. Расстоянием между линзами пренебрегаем.'],
 ['square-root','Область определения и край графика',math,'Функции','Перенос корня вдоль оси x','sqrt(x-a)',[-4,8,-1,4],'x','y',1,-3,4,'Как зависит самая левая точка графика от a?','x − a ≥ 0, поэтому область определения [a; +∞); край находится в (a; 0).']
];
for(const [id,title,s,section,topic,expr,box,xlabel,ylabel,a,min,max,prompt,answer] of gs){
 const [xmin,xmax,ymin,ymax]=box;const functions=(Array.isArray(expr)?expr:[expr]).map((e,i)=>({expr:e,label:i?'Касательная':'Модель',...(i?{dash:true,color:rust}:{color:teal})}));
 const model={xmin,xmax,ymin,ymax,step:Math.max(1,Math.ceil((xmax-xmin)/12)),xlabel,ylabel,points:[],study:{v:1,functions,x:Math.max(xmin,Math.min(xmax,a)),pro:{v:1,a,min,max,legend:false}}};
 original(id,title,s,section,topic,prompt,answer,model,[section,topic],'graph');
}
const sim=[['fall04','Кинематика'],['horizontal04','Кинематика'],['flight04','Кинематика'],['ramp04','Динамика'],['pendulum04','Колебания и волны'],['oscillator04','Колебания и волны'],['orbit04','Кинематика'],['wave04','Колебания и волны'],['interference04','Колебания и волны'],['rc04','Электричество']];
for(const [id,section] of sim){const f='scientific04/physics/'+id+'.qmaterial';try{await fs.stat(path.join(demo,f));}catch(e){if(e.code==='ENOENT')continue;throw e;}const d=await read(path.join(demo,f));register(id,d,phys,section,d.topic,f,['симуляция','время']);}
for(const id of ['cone-axial','cylinder-oblique','section-practice','sphere-offset']){const f='scientific04/stereo/'+id+'.qmaterial',d=await read(path.join(demo,f));register(id,d,math,'Стереометрия',d.topic,f,['пространственная геометрия','сечение']);}
const preferred=['pythagoras','trig-circle','vector-projections','sw03-01-inscribed-triangle','sw03-20-plane-section','pendulum04','magnetic-flux','interference04'];library.sort((a,b)=>(preferred.indexOf(a.id)<0?999:preferred.indexOf(a.id))-(preferred.indexOf(b.id)<0?999:preferred.indexOf(b.id)));
if(library.length<50||library.length>70)throw Error('Wrong count '+library.length);
const models=new Set();for(const e of library){const d=docs[e.id],i=d.blocks.flatMap(b=>b.items).find(o=>o.kind===e.kind),hash=createHash('sha256').update(JSON.stringify(i.model)).digest('hex');if(models.has(hash))throw Error('Duplicate model '+e.id);models.add(hash);await fs.writeFile(path.join(here,e.file),JSON.stringify(d,null,2)+'\n');}
await fs.writeFile(path.join(here,'manifest.json'),JSON.stringify(library,null,2)+'\n');
await fs.writeFile(path.join(root,'src/core/scientific-library04-data.js'),'/* Generated by demos/scientific04/library/build-catalog.mjs; do not hand edit. */\nconst QO_SCI04_META='+JSON.stringify(library)+';\nconst QO_SCI04_DOCUMENTS='+JSON.stringify(docs)+';\n');
console.log('Native catalog:',library.length,'unique models;',library.filter(r=>r.kind==='graph').length,'graphs; simulations:',library.filter(r=>r.tags.includes('симуляция')).length);
