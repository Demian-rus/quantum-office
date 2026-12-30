/** Quantum Creative · self-contained authoring specimens. Every visual is a native editable layer.
 * Physical page size and decoration are document values, never application theme tokens. */
import {PS03_DESIGNS,ps03Design} from './ps03-art.js';
import {PS_ART_MEDIA} from './ps-art-media.js';
export function psStudioImage(id){return PS_ART_MEDIA[id]||null;}
const GROUPS=[
 ['cover','Обложки видео'],['vertical','Вертикальные публикации'],['lesson','Образовательные посты'],
 ['print','Печать A4'],['teacher','Преподаватель и занятия'],['photo','Фотодизайн']
];
const P={cream:'#f3edda',evergreen:'#153b36',green:'#bae599',coral:'#fe7755',coal:'#192629',white:'#ffffff',mustard:'#f1ca64',blue:'#2751bc',ice:'#e7edf5',red:'#cd463f',sand:'#d5b896'};
const names={heading:'Заголовок',body:'Текст',caption:'Подпись',accent:'Акцент',line:'Линия',ink:'Штрих',paper:'Бумага',science:'Научная графика'};
const M=(id,title,group,w,h,format,summary,design)=>({id,title,categoryId:group,category:GROUPS.find(g=>g[0]===group)[1],width:w,height:h,format,summary,design});
const catalog=[
 M('calculator','Зачем математика, если есть калькулятор?','cover',1280,720,'16:9','Редакционная обложка с предметным натюрмортом','Крупный заголовок и окно фотографии')
];
/** Stable locally unique ids within template clones. Insert/copy commands allocate their own ids. */
function makeDraw(id,width,height,bg){
 const d={version:1,width,height,bg,backgroundOpacity:1,transparent:false,strokes:[]};
 const obj=(tool,name,points,color,size,styleRole,extra={})=>{
  const result={id:id+'-'+String(d.strokes.length+1).padStart(3,'0'),tool,name,points,color,size,opacity:1,styleRole,...extra};d.strokes.push(result);return result;
 };
 const txt=(s,x,y,fs,col,extra={})=>{
  const role=extra.brandRole||'body',colorRole=extra.styleRole||(['heading','body','caption'].includes(role)?'ink':'accent');
  return obj('text',extra.name||names[role]+': '+s.replace(/\s+/g,' ').slice(0,55),[[x,y]],col,fs,colorRole,{font:'Manrope',lineHeight:1.04,brandRole:role,text:s,...extra});
 };
 const h=(s,x,y,fs,col,extra={})=>txt(s,x,y,fs,col,{font:'Oswald',bold:true,brandRole:'heading',...extra});
 const cap=(s,x,y,fs,col,extra={})=>txt(s,x,y,fs,col,{font:'IBM Plex Mono',brandRole:'caption',lineHeight:1.14,...extra});
 const box=(x,y,w,h,col,name='Цветовое поле',role='surface',extra={})=>obj('rect',name,[[x,y],[x+w,y+h]],col,1,role,{fill:true,...extra});
 const circ=(cx,cy,r,col,name='Круг',role='accent',extra={})=>obj('ellipse',name,[[cx-r,cy-r],[cx+r,cy+r]],col,1,role,{fill:true,...extra});
 const path=(p,c,s=2,name='Линия',role='line',extra={})=>obj('line',name,p,c,s,role,extra);
 const line=(x,y,X,Y,c,s=2,name='Линия',role='line',extra={})=>path([[x,y],[X,Y]],c,s,name,role,extra);
 const arrow=(x,y,X,Y,c,w=5,name='Вектор',role='science')=>{const a=Math.atan2(Y-y,X-x),n=Math.min(23,Math.max(9,w*3.1)),p=[[x,y],[X,Y],[X-n*Math.cos(a-.43),Y-n*Math.sin(a-.43)],[X,Y],[X-n*Math.cos(a+.43),Y-n*Math.sin(a+.43)]];return path(p,c,w,name,role);};
 const arc=(cx,cy,rx,ry,a,b,c,s=3,name='Дуга',role='line')=>path(Array.from({length:Math.max(9,Math.ceil(Math.abs(b-a)/5)+1)},(_,i,ar)=>{const a0=(a+(b-a)*i/(Math.max(9,Math.ceil(Math.abs(b-a)/5)+1)-1))*Math.PI/180;return [cx+rx*Math.cos(a0),cy+ry*Math.sin(a0)];}),c,s,name,role);
 const photo=(key,x,y,w,h,extra={})=>{const dim={calculator:[1100,1250],portrait:[512,512],coffee:[600,400],camera:[512,512]}[key],ar=w/h,ir=dim[0]/dim[1],cw=ar<ir?ar/ir:1,ch=ar<ir?1:ir/ar;return obj('image',extra.name||'Фоторамка · '+key,[[x,y]],'#ffffff',1,'photo',{w,h,src:psStudioImage(key),crop:{x:(1-cw)/2,y:(1-ch)/2,w:cw,h:ch},frame:{zoom:1,panX:0,panY:0},mask:'rect',sourceRole:'photo-frame',...extra});};
 return {d,txt,h,cap,box,circ,path,line,arrow,arc,photo};
}
function calculator(){
 const {d,txt,h,cap,box,circ,line,photo}=makeDraw('calculator',1280,720,P.evergreen);
 photo('calculator',744,0,536,720,{name:'Заменяемая рамка · предметный портрет'});
 cap('QX   /   ПРАКТИКА МЫШЛЕНИЯ',53,62,18,P.green,{spacing:1.2,styleRole:'accent'});
 line(54,85,696,85,'#678079',1.8);
 h('Зачем\nматематика,',50,217,96,P.cream,{font:'Oswald',lineHeight:1.02,textBox:{width:660,height:217}});
 txt('если есть\nкалькулятор?',55,413,58,P.green,{brandRole:'heading',font:'Prata',lineHeight:1.05,textBox:{width:653,height:136},styleRole:'accent'});
 line(54,595,694,595,'#678079',1.8);
 cap('01',54,655,39,P.cream); cap('ИНСТРУМЕНТ СЧИТАЕТ.\nЧЕЛОВЕК ВЫБИРАЕТ МОДЕЛЬ.',147,633,18,P.cream);
 box(728,0,16,720,P.coral,'Переплёт','accent');circ(773,54,9,P.coral,'Метка серии');return d;
}
const makers={calculator};
const extraCatalogue=[
 ['error','Ошибка в решении','cover',1280,720,'16:9','Редакторская правка: пропавший корень','Кармин и уголь, крупная типографика'],
 ['kitchen','Физика на кухне','cover',1280,720,'16:9','Теплопередача на примере чашки кофе','Тёплый натюрморт с наборной подписью'],
 ['task12','Разбор задачи №12','cover',1280,720,'16:9','Графическое чтение закона Гука','Кобальтовый плакат и график на миллиметровке'],
 ['timer','Успеешь за 15 секунд?','vertical',1080,1920,'9:16','Мысленный эксперимент со средней скоростью','Циферблат с крупным отсчётом'],
 ['myth','Миф и факт','vertical',1080,1920,'9:16','Как закрытая одежда сохраняет тепло','Два поля: полночь и светлая шерсть'],
 ['formula-day','Формула дня','vertical',1080,1920,'9:16','Энергия растяжения и площадь под графиком','Зелёный научный атлас'],
 ['find-error','Найди ошибку','vertical',1080,1920,'9:16','Проверь превращение квадратного корня','Наборная корректура, сгиб и красный карандаш'],
 ['force','Проекции силы','lesson',1000,1000,'1:1','Знак и величина компоненты силы','Координатный атлас с векторной иллюстрацией'],
 ['journey','Путь и перемещение','lesson',1000,1250,'4:5','Маршрут вдоль двух улиц','Картографическая серия'],
 ['trig','Синус или косинус?','lesson',1000,1000,'1:1','Соотношения в прямоугольном треугольнике','Жёлтая дидактическая обложка'],
 ['function','Функция и её график','lesson',1000,1250,'4:5','Три точки параболы','Типографический атлас, симметрия и оси'],
 ['practice','Лист практики','print',840,1188,'A4','Три задания на чтение графика скорости','Печатный практикум с полем для решения'],
 ['memo','Памятка','print',840,1188,'A4','Как начать решение задачи по физике','Вертикальная навигация и пять шагов'],
 ['poster','Научный плакат','print',840,1188,'A4','Маятник: положения равновесия и отклонения','Лабораторный плакат с точным чертежом'],
 ['certificate','Сертификат','print',840,1188,'A4','Именной сертификат физической мастерской','Тонкая двойная рама и гильош'],
 ['webinar','Анонс вебинара','teacher',1280,720,'16:9','Как читать график движения','Афиша с сигнатурой скорости'],
 ['group','Набор группы','teacher',1000,1250,'4:5','Учебная группа по механике','Линогравюра окружностей с цветным акцентом'],
 ['schedule','Расписание','teacher',1000,1250,'4:5','Редактируемое расписание учебной недели','Календарная сетка: семь дневных полос'],
 ['card','Визитка преподавателя','teacher',1200,720,'5:3','Физика и математика: индивидуальные занятия','Двухполосная персональная карточка'],
 ['portrait','Журнальный портрет','photo',1000,1250,'4:5','Редакционный портрет астронавта Айлин Коллинз','Крупный портрет, узкая журнальная полоса'],
 ['collage','Коллаж из четырёх кадров','photo',1000,1000,'1:1','Четыре наблюдения мастерской','Асимметричная сетка монтажного стола'],
 ['diptych','До и после','photo',1280,860,'≈3:2','Одна сцена: исходник и чёрно-белый этюд','Два независимых, одинаково кадрированных кадра'],
 ['object','Предметная афиша','photo',1000,1250,'4:5','Бумага, металл и настольная машинка','Каталожная афиша предметной коллекции']
];
catalog.push(...extraCatalogue.map(r=>M(...r)));

function editorialPage(id){
 const m=catalog.find(z=>z.id===id), w=m.width,H=m.height;
 const colors={error:'#f3ede2',kitchen:'#301f20',task12:'#1e41a2',timer:'#192e37',myth:'#203436','formula-day':'#e7ecd9','find-error':'#f3efe5',force:'#f0edde',journey:'#173f43',trig:'#f7d96c',function:'#F1EBE5',practice:'#fffdf8',memo:'#fffdf8',poster:'#eff1e5',certificate:'#eee7d7',webinar:'#241f3e',group:'#ebdace',schedule:'#f4efe4',card:'#203c35',portrait:'#d8ebde',collage:'#242b29',diptych:'#ece6db',object:'#e9cfb2'};
 const {d,txt,h,cap,box,circ,path,line,arrow,arc,photo}=makeDraw(id,w,H,colors[id]);
 const ink='#20302e',ivory='#f6efdb',brick='#ab392d',leaf='#b4dc9d',lime='#dcf388',blue='#244789',yellow='#f3cd68',sea='#2a6967',muted='#54615d',midnight='#182e39';
 const serif=(s,x,y,fs,col,extra={})=>txt(s,x,y,fs,col,{font:'Prata',brandRole:'heading',lineHeight:1.04,...extra});
 const body=(s,x,y,fs,col,opt={})=>txt(s,x,y,fs,col,{font:'Manrope',lineHeight:1.23,...opt});
 const rule=(x,y,X,c)=>line(x,y,X,y,c,2,'Разделительная линейка');
 const tag=(s,x,y,col,fs=20)=>cap(s,x,y,fs,col,{spacing:1.3});
 const disc=(x,y,r,c,width=3)=>circ(x,y,r,c,'Контур окружности','line',{fill:false,size:width});
 const frame=(x,y,W,T,c,b=2)=>box(x,y,W,T,c,'Рама','line',{fill:false,size:b});
 const label=(s,x,y,col,fs=22)=>cap(s,x,y,fs,col);
 const pt=(x,y,c,r=8)=>circ(x,y,r,c,'Узловая точка','science');
 const grid=(x,y,W,T,nx,ny,c)=>{for(let i=0;i<=nx;i++)line(x+i*W/nx,y,x+i*W/nx,y+T,c,1,'Сетка · вертикаль');for(let i=0;i<=ny;i++)line(x,y+i*T/ny,x+W,y+i*T/ny,c,1,'Сетка · горизонталь');};
 const band=(s,x,y,col,fs=17)=>tag(s,x,y,col,fs);
 const seg=(x,y,X,Y,dash,col,b=2)=>{const L=Math.hypot(X-x,Y-y),n=Math.max(1,Math.floor(L/(dash*2)));for(let i=0;i<n;i++){const t=i/n,u=(i+.55)/n;line(x+(X-x)*t,y+(Y-y)*t,x+(X-x)*u,y+(Y-y)*u,col,b,'Штрих проекции');}};
 switch(id){
 case 'error':{
  box(0,0,1280,34,brick);tag('АЛГЕБРА    /    РАЗБОР ОШИБКИ',54,97,brick);rule(54,125,1226,ink);
  h('Ошибка\nв решении',49,270,105,ink,{lineHeight:1.04});body('На каком шаге исчез корень?',56,479,32,ink);
  box(712,171,514,381,'#e1d7c6','Поле рукописи');label('ПРОВЕРКА  01',744,216,muted,17);
  serif('x² = 4',780,338,70,ink);serif('x = 2',780,447,61,ink);body('единственный корень',762,520,30,ink);line(756,511,1137,501,brick,5,'Зачёркнуто неверное утверждение о единственности');
  label('Верно: x = −2 или x = 2',734,597,brick,24);rule(54,637,1226,ink);label('ШКОЛА ДОКАЗАТЕЛЬСТВА   /   QX',54,681,ink,18);break;}
 case 'kitchen':{
  photo('coffee',0,0,760,720);box(731,0,25,720,'#cc8154');tag('ФИЗИКА   /   ОПЫТ 02',801,78,'#ebb58c',18);
  serif('Физика\nна кухне',797,237,80,ivory);rule(801,376,1223,'#b67e63');
  body('Почему кофе\nостывает в чашке?',803,450,33,ivory);
  label('ТЕПЛОПЕРЕДАЧА',806,638,'#e3a778',22);line(809,661,1199,661,'#945e50',2);break;}
 case 'task12':{
  box(0,0,619,720,'#1e41a2');tag('ФИЗИКА    /    МЕХАНИКА',54,70,'#e6e9ed',18);
  h('Разбор\nзадачи',51,225,100,ivory);h('№12',51,563,138,yellow);
  body('Жёсткость пружины по графику',57,658,27,ivory);
  box(645,42,583,636,'#eef2dc');label('ЛАБОРАТОРНЫЙ ЛИСТ',679,85,blue,17);
  grid(725,159,407,358,5,4,'#cbd2c8');arrow(725,517,1188,517,ink,3,'Ось удлинения');arrow(725,517,725,114,ink,3,'Ось модуля силы');
  line(725,517,1051,248,blue,6,'Линейный закон Гука');pt(1051,248,brick,11);seg(1051,248,1051,517,12,brick);seg(725,248,1051,248,12,brick);
  label('3',695,254,ink);label('4',1043,551,ink);label('0',694,542,ink);label('F, Н',745,142,ink);label('x, см',1116,555,ink);rule(680,590,1192,ink);body('k = F / x = 75 Н/м',684,641,30,blue);break;}
 case 'timer':{
  tag('МИНУТА ФИЗИКИ    /    01',81,124,leaf,24);rule(80,161,1000,'#72948d');
  h('Успеешь за\n15 секунд?',77,331,100,ivory);
  box(79,627,920,535,'#233c44','Карта маршрута');label('ОДИН И ТОТ ЖЕ ПУТЬ',119,704,'#abd4c3',25);disc(219,915,35,'#c7e4c4',5);disc(851,915,35,'#c7e4c4',5);
  arrow(265,861,801,861,lime,8,'Маршрут туда');arrow(808,975,270,975,'#e1bc8d',8,'Маршрут обратно');label('3 м/с',465,821,lime,42);label('6 м/с',465,1068,'#e1bc8d',42);label('А',199,930,ivory,30);label('Б',838,930,ivory,30);
  rule(80,1346,1000,'#72948d');body('Туда со скоростью 3 м/с,\nобратно по тому же пути 6 м/с.',81,1446,42,ivory);
  h('Средняя путевая скорость?',80,1719,67,lime);break;}
 case 'myth':{
  box(0,947,1080,973,'#ece8d5');tag('ТЕПЛОВЫЕ ЯВЛЕНИЯ    /    02',74,119,leaf,24);
  serif('Миф',73,370,165,ivory);body('«Шерстяной шарф\nсам согревает».',78,547,57,ivory,{font:'Lora'});
  label('БЕЗ ШАРФА',89,701,'#c8debd',22);label('С ШАРФОМ',599,701,'#c8debd',22);for(const X of [90,598]){box(X,735,74,115,'#cb8e6e','Тёплое тело');box(X+79,735,370,115,'#314b50','Холодный воздух');}box(677,735,73,115,'#9baf98','Изоляция');for(let j=0;j<3;j++)arrow(148,755+j*36,413,755+j*36,'#efd39c',4,'Уход тепла');arrow(648,791,900,791,'#efd39c',4,'Меньший тепловой поток');
  box(0,937,1080,18,'#d58f6e');tag('ПРОВЕРЯЕМ ОБЪЯСНЕНИЕ',77,1066,sea,22);serif('Факт',73,1336,167,ink);
  body('Шарф замедляет\nтеплообмен с воздухом.\nИсточник тепла — тело.',80,1489,49,ink);rule(80,1766,995,sea);label('QX   /   МИФ И ФАКТ',79,1838,sea,24);break;}
 case 'formula-day':{
  tag('ЛАБОРАТОРНАЯ ТЕТРАДЬ   03',73,117,sea,22);rule(74,157,1002,sea);h('Формула дня',72,327,100,ink);
  body('Энергия растянутой пружины',76,420,39,sea);serif('E = kx² / 2',76,673,110,ink);
  grid(144,838,762,412,6,4,'#c2d0b7');arrow(144,1250,958,1250,ink,4,'Ось удлинения');arrow(144,1250,144,758,ink,4,'Ось силы');
  for(let j=1;j<=15;j++){const t=j/16;line(144+651*t,1250,144+651*t,1250-337*t,'#9db8a2',4,'Площадь под графиком');}
  line(144,1250,795,913,sea,8,'Сила упругости');pt(795,913,brick,11);label('F',109,790,ink,29);label('x',927,1313,ink,31);
  rule(77,1465,1000,sea);body('Площадь под графиком модуля силы\nравна энергии деформации.\nДля линейно упругой пружины.',77,1561,40,ink);break;}
 case 'find-error':{
  tag('КОРРЕКТУРА    /    АЛГЕБРА',78,122,brick,25);rule(80,163,1001,ink);
  h('Найди\nошибку',69,372,162,ink,{lineHeight:1.15});label('ПОЛЕ РЕЦЕНЗЕНТА',79,696,muted,22);
  box(0,779,w,527,'#e2dac7','Лист с записью');serif('√(a²) = a',93,1099,119,ink);
  path([[551,1114],[608,1161],[855,1161]],brick,5,'Редакторская выноска');circ(548,1109,7,brick);label('А если a < 0?',620,1136,brick,25);
  body('Подставь a = −3.\nСовпадут ли левая и правая части?',80,1468,43,ink);rule(80,1669,1002,brick);h('√(a²) = |a|',78,1806,79,brick);break;}

 case 'force':{
  tag('АТЛАС ВЕКТОРОВ   /   01',60,71,sea);h('Проекции силы',55,189,86,ink);rule(60,225,936,sea);
  const x=182,y=694,X=747,Y=382;grid(x,278,618,416,6,4,'#d1d2be');
  arrow(x,y,884,y,ink,4,'Ось x');arrow(x,y,x,267,ink,4,'Ось y');seg(X,Y,X,y,14,brick);seg(x,Y,X,Y,14,sea);
  arrow(x,y,X,y,brick,7,'Проекция на ось x');arrow(x,y,x,Y,sea,7,'Проекция на ось y');arrow(x,y,X,Y,blue,8,'Сила F');
  arc(x,y,94,94,-29,0,ink,3,'Угол от оси x');label('α',285,670,ink,27);label('F',746,358,blue,38);label('x',892,724,ink,28);label('y',146,273,ink,28);
  rule(61,791,937,sea);serif('F',57,870,48,brick,{styleRole:'science'});serif('x',89,881,26,brick,{styleRole:'science'});serif('= F cos α',120,870,48,brick,{styleRole:'science'});serif('F',546,870,48,sea,{styleRole:'science'});serif('y',578,881,26,sea,{styleRole:'science'});serif('= F sin α',612,870,48,sea,{styleRole:'science'});body('Угол отсчитан от положительного направления x.',61,947,27,ink);break;}
 case 'journey':{
  tag('КИНЕМАТИКА    /    ПОЛЕВОЙ АТЛАС',66,90,leaf,20);serif('Путь и\nперемещение',59,234,86,ivory);
  box(63,411,874,525,'#264e52','Карта кварталов');
  for(let i=0;i<6;i++)for(let j=0;j<4;j++)box(102+i*139,444+j*119,110,86,i%3===j?'#446264':'#35575a','Городской квартал');
  let A=[224,806],B=[659,806],C=[659,574];path([A,B,C],yellow,11,'Маршрут вдоль улиц');arrow(...A,...C,'#b4e1d0',5,'Вектор перемещения');
  for(const [x,y,t] of [[...A,'A'],[...C,'B']]){pt(x,y,ivory,11);label(t,x-37,y-15,ivory,32);}
  label('300 м',382,861,yellow,28);label('160 м',677,697,yellow,27);
  rule(65,998,935,'#9cc1b2');h('460 м',64,1110,72,yellow);h('340 м',535,1110,72,leaf);
  label('ДЛИНА ПУТИ',66,1175,ivory,22);label('МОДУЛЬ ПЕРЕМЕЩЕНИЯ',535,1175,ivory,22);break;}
 case 'trig':{
  box(48,50,53,53,ink,'Марка рубрики');label('Q',59,88,yellow,30);tag('ПРАКТИЧЕСКАЯ ТРИГОНОМЕТРИЯ',127,91,ink,19);
  h('Синус или\nкосинус?',55,227,94,ink,{lineHeight:.96});
  const A=[133,716],B=[845,716],C=[845,419];path([A,B,C,A],ink,6,'Прямоугольный треугольник');path([[809,716],[809,680],[845,680]],ink,3,'Прямой угол');
  line(...A,...C,brick,9,'Гипотенуза');arc(...A,106,106,-22.65,0,ink,3,'Угол при основании');
  label('α',263,688,ink,31);label('c',509,529,brick,33);label('a',870,586,ink,30);label('b',484,762,ink,30);
  rule(58,816,940,ink);serif('sin α = a/c',57,912,48,ink);serif('cos α = b/c',535,912,48,ink);break;}
 case 'function':{
  tag('КООРДИНАТЫ   /   ВЫПУСК 04',58,83,brick);serif('Функция\nи её график',54,211,79,ink);rule(60,344,940,ink);
  body('y = x²',63,446,71,brick,{font:'Lora',bold:true});label('ОСЬ СИММЕТРИИ: x = 0',475,435,muted,21);
  box(60,475,880,583,'#223b3b','Поле графика');const x=510,y=902,k=108;grid(186,578,648,432,6,4,'#536c65');arrow(147,y,892,y,'#b4d2bf',4,'Ось x');arrow(x,1023,x,500,'#b4d2bf',4,'Ось y');
  const g=[];for(let i=0;i<=120;i++){let t=-1.85+3.7*i/120;g.push([x+k*t,y-k*t*t]);}path(g,'#f3bc75',8,'Парабола y = x²');
  for(let t=-1;t<=1;t++){pt(x+k*t,y-k*t*t,'#c5e1bc',10);label(t===0?'(0; 0)':('('+String(t).replace('-','−')+'; 1)'),x+k*t+(t<0?-108:13),y-k*t*t+(t===0?37:-16),'#e0ebca',21);}
  label('x',902,931,'#f5d6a5');label('y',477,519,'#f5d6a5');rule(60,1094,942,ink);body('Для противоположных аргументов\nзначения функции совпадают.',59,1158,30,ink);break;}
 case 'practice':{
  tag('КВАНТ ИКС   /   МЕХАНИКА   /   ПРАКТИКА',50,70,sea,14);rule(49,87,790,sea);
  serif('Лист практики',45,179,64,ink);body('Равномерное и равноускоренное движение',50,232,26,ink);label('Имя',52,296,muted,17);line(102,298,500,298,muted,1);label('Дата',547,296,muted,17);line(599,298,787,298,muted,1);
  const x=150,y=554;grid(x,369,493,185,4,3,'#d8dfd3');arrow(x,y,718,y,ink,2,'Ось времени');arrow(x,y,x,341,ink,2,'Ось скорости');
  path([[x,y],[x+246.5,y-123.3],[x+493,y-123.3]],sea,4,'Скорость во времени');
  for(let i=0;i<5;i++)label(String(i),x+i*123.25-5,y+29,ink,15);
  for(let i=1;i<=3;i++)label(String(i),x-30,y-i*61.67+6,ink,15);
  label('v, м/с',165,359,ink,16);label('t, с',686,587,ink,16);
  const qs=['На каком участке скорость постоянна?','Найди ускорение за первые две секунды.','Какой путь пройден за четыре секунды?'];
  qs.forEach((s,i)=>{const Y=682+i*127;label('0'+(i+1),52,Y,sea,23);body(s,115,Y,24,ink);rule(115,Y+57,786,'#b8c2b9');});
  rule(50,1101,790,sea);label('QX   /   ФИЗИКА',50,1140,muted,15);label('01   /   01',675,1140,muted,15);break;}
 case 'memo':{
  box(0,0,143,1188,'#294c48','Полоса навигации');label('QX',36,79,leaf,30);line(73,134,73,1091,'#789a84',2,'Шкала шагов');
  tag('ФИЗИКА    /    МЕТОД',185,81,sea,17);serif('Памятка',181,197,72,ink);body('Как начать решение задачи',184,258,30,ink);
  const rows=[['Система','Выбери тела и укажи, чем можно пренебречь.'],['Схема','Нарисуй силы, оси и начальное состояние.'],['Закон','Назови закон и проверь условия применимости.'],['Расчёт','Вырази искомую величину, затем подставь числа.'],['Проверка','Сверь единицы, знак и порядок величины.']];
  rows.forEach(([a,b],i)=>{const Y=361+i*155;circ(73,Y-6,29,i===0?yellow:'#b6c8a9','Шаг');label(String(i+1),65,Y+2,ink,22);h(a,182,Y,39,ink);body(b,185,Y+51,19,muted);rule(184,Y+87,793,'#cad2c8');});break;}
 case 'poster':{
  tag('НАУЧНЫЙ ПЛАКАТ    /    МЕХАНИКА',49,74,sea,16);rule(49,96,789,sea);h('Маятник',44,226,98,ink);
  label('ГДЕ СКОРОСТЬ МАКСИМАЛЬНА?',51,288,sea,22);
  const X=417,Y=408,L=405,amp=30;line(252,Y,583,Y,ink,9,'Неподвижная опора');for(let j=0;j<10;j++)line(259+j*34,Y-1,277+j*34,Y-27,ink,2,'Штриховка крепления');
  const pos=a=>[X+L*Math.sin(a*Math.PI/180),Y+L*Math.cos(a*Math.PI/180)];
  const p1=pos(-amp),p2=pos(amp),p0=pos(0);arc(X,Y,L,L,60,120,'#97a69b',2,'Дуга движения');
  seg(X,Y,...p1,15,'#89a093',3);seg(X,Y,...p2,15,'#89a093',3);line(X,Y,...p0,ink,4,'Нить в нижней точке');
  disc(...p1,22,sea,4);disc(...p2,22,sea,4);circ(...p0,24,brick,'Груз в равновесии');circ(X,Y,9,ink,'Точка подвеса');
  label('A',p1[0]-53,p1[1]+13,sea);label('B',p0[0]-8,p0[1]+69,brick);label('C',p2[0]+37,p2[1]+13,sea);
  rule(52,921,788,sea);h('A, C',51,1003,35,sea);body('Крайние положения: скорость равна нулю.',195,1003,24,ink);
  h('B',51,1087,35,brick);body('При отсутствии потерь скорость максимальна.',195,1087,24,ink);break;}
 case 'certificate':{
  frame(30,30,780,1128,'#5d7359',2);frame(43,43,754,1102,'#ac9867',1);tag('КВАНТ ИКС   /   УЧЕБНАЯ МАСТЕРСКАЯ',93,155,sea,17);
  const cx=420,cy=361;for (let k=0;k<6;k++){let pts=[];for(let j=0;j<=360;j++){const a=j*Math.PI/180,r=81+12*Math.cos(8*a+k*.68)+k*2;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}path(pts,k%2?'#91a089':'#a78d55',1.8,'Гильош · розетка');}
  disc(cx,cy,57,'#8e8059',2);serif('Q',391,382,62,sea);serif('Сертификат',93,573,72,ink);
  body('УЧАСТНИКА ФИЗИЧЕСКОЙ МАСТЕРСКОЙ',96,641,22,sea);rule(94,709,746,'#9c8b65');
  body('Выдан за исследовательскую работу',95,787,29,ink);serif('«Графики движения»',93,866,42,ink);
  rule(95,969,745,'#9c8b65');label('Имя участника',95,1008,muted,18);label('Дата',97,1090,muted,17);line(154,1094,365,1094,'#a29779',1);label('Подпись',447,1090,muted,17);line(544,1094,745,1094,'#a29779',1);break;}

 case 'webinar':{
  tag('ОТКРЫТАЯ МАСТЕРСКАЯ    /    ВЕБИНАР',53,72,'#e1bdcb',18);rule(53,99,1225,'#85798f');
  serif('Как читать\nграфик движения',48,274,79,ivory);body('Наклон, площадь и смысл единиц.',55,489,31,'#dfc5cf');
  box(902,151,318,367,'#e2bcac','Карточка графика');grid(933,206,254,241,4,4,'#c29b91');path([[938,423],[1016,306],[1091,306],[1170,238]],'#49315f',7,'Ломаная скорости');
  label('v',924,193,ink,18);label('t',1176,486,ink,22);rule(54,577,1221,'#85798f');h('17:00',54,671,63,'#e7c780');label('СУББОТА    /    ОНЛАЙН',316,655,ivory,25);break;}
 case 'group':{
  tag('КОМПЛЕКТУЕМ ГРУППУ    /    ФИЗИКА',67,92,brick,20);h('Набор\nгруппы',59,278,130,ink,{lineHeight:.98});
  const px=765,py=150,L=536;line(px-58,py,px+60,py,ink,8,'Опора');for(let j=0;j<5;j++){let a=(-26+j*11)*Math.PI/180,X=px+Math.sin(a)*L,Y=py+Math.cos(a)*L;line(px,py,X,Y,j===2?brick:'#86988a',j===2?5:2,'Маятник: последовательное положение');circ(X,Y,j===2?28:17,j===2?brick:'#759284','Положение груза');}arc(px,py,L,L,72,116,'#49685c',2,'Дуга траектории');rule(69,815,935,ink);serif('Механика',66,924,72,ink);
  body('От рисунка сил до уравнений.\nПрактикум для старшеклассников.',70,1014,35,ink);
  rule(68,1132,936,ink);label('QX   /   УЧЕБНАЯ МАСТЕРСКАЯ',69,1191,brick,20);break;}
 case 'schedule':{
  tag('МАСТЕРСКАЯ   /   НЕДЕЛЯ ЗАНЯТИЙ',62,77,sea,18);serif('Расписание',55,205,83,ink);
  const rows=[['ПН','17:00','Графики движения'],['ВТ','18:00','Планиметрия'],['СР','17:00','Законы Ньютона'],['ЧТ','18:00','Алгебра'],['ПТ','17:00','Разбор задач'],['СБ','11:00','Консультация'],['ВС','—','Самостоятельная практика']];
  box(59,274,879,63,sea);label('ДЕНЬ',82,315,ivory,19);label('НАЧАЛО',275,315,ivory,19);label('ТЕМА',505,315,ivory,19);
  rows.forEach(([a,b,c],i)=>{const Y=337+i*102;if(i%2===0)box(59,Y,879,102,'#e5e6d7','Календарная строка');h(a,82,Y+67,39,i>=5?brick:ink);label(b,275,Y+63,ink,27);body(c,506,Y+62,24,ink);rule(60,Y+101,936,'#c5c6b8');});
  rule(62,1120,936,sea);label('СВЕРЬСЯ С РАСПИСАНИЕМ ПЕРЕД УРОКОМ',63,1183,sea,20);break;}
 case 'card':{
  box(868,0,332,720,'#c4d6ae','Правое поле');box(853,0,15,720,'#d98961','Корешок');
  tag('ПРЕПОДАВАТЕЛЬ   /   КВАНТ ИКС',54,89,leaf,18);
  serif('Дмитрий\nСергеевич',50,239,90,ivory,{lineHeight:1.16});rule(55,418,797,'#819d87');body('Репетитор по физике\nи математике',56,496,37,ivory);label('ИНДИВИДУАЛЬНО   /   ОНЛАЙН',56,650,leaf,19);
  box(910,177,238,238,'#294c43','Знак мастерской');for(let j=0;j<8;j++){const a=j*Math.PI/4;line(1028+74*Math.cos(a),296+74*Math.sin(a),1028+91*Math.cos(a),296+91*Math.sin(a),'#abc09d',2,'Деление знака');}line(976,340,1080,244,'#e9c29d',8,'Графитный штрих');line(971,252,1074,351,'#afc7a6',3,'Второй штрих');label('QX',987,540,sea,66);break;}
 case 'portrait':{
  photo('portrait',0,65,1000,705,{name:'Портрет Айлин Коллинз · NASA',crop:{x:0,y:0,w:1,h:.705}});box(0,0,1000,65,'#243b38','Редакционная полоса');tag('ЛИЦА НАУКИ   /   РЕДАКЦИОННЫЙ ПОРТРЕТ',55,44,ivory,17);
  box(0,770,1000,480,'#e2e7d6');box(53,770,87,13,'#c06347');tag('ДОСЬЕ    /    01',59,852,sea,20);serif('Айлин\nКоллинз',53,977,83,ink);
  body('Пилот и командир\nкосмического шаттла.',566,997,31,ink);rule(59,1158,944,sea);label('ФОТО: NASA    /    GREAT IMAGES',60,1210,muted,17);break;}
 case 'collage':{
  tag('КОНТАКТНЫЙ ЛИСТ   /   МАСТЕРСКАЯ',44,63,'#d7c8b3',18);
  const shots=[['calculator',44,96,537,422],['coffee',593,96,363,222],['camera',593,330,363,188],['portrait',44,530,362,297]];
  shots.forEach(([k,x,y,W,T],i)=>{photo(k,x,y,W,T);box(x+9,y+8,47,25,'#253530','Номер кадра');label('0'+(i+1),x+18,y+27,ivory,16);});
  box(418,530,538,297,'#e2b26c');label('СЕРИЯ   /   QX',445,580,ink,20);
  serif('Четыре\nнаблюдения',441,671,55,ink);rule(45,877,956,'#84908a');body('Предмет. Свет. Взгляд. Человек.',44,948,32,ivory);break;}
 case 'diptych':{
  tag('ФОТОЛАБОРАТОРИЯ   /   КОНТРОЛЬНЫЙ ОТПЕЧАТОК',56,67,sea,18);serif('До и после',51,174,79,ink);
  photo('coffee',54,233,574,425,{name:'Оригинальная цветная фотография'});photo('coffee',652,233,574,425,{name:'Редактируемое чёрно-белое преобразование',psPhoto:true,adjust:{saturation:0,contrast:112,whites:5}});
  label('01   ИСХОДНИК',55,711,ink,23);label('02   МОНОХРОМ',654,711,sea,23);
  rule(53,755,1227,ink);body('Одинаковые кадрирование и масштаб. Меняется только цветовая обработка.',55,810,25,ink);break;}
 case 'object':{
  box(0,0,1000,89,'#27332f');tag('АРХИВ ПРЕДМЕТОВ    /    ИНСТРУМЕНТ 01',55,55,ivory,19);
  photo('calculator',182,118,765,749,{name:'Настольный вычислитель · предметная съёмка'});box(46,118,122,749,'#a64430','Числовая полоса');label('01',63,207,ivory,44);
  for(let i=0;i<23;i++){const y=316+i*21;line(66,y,i%5===0?141:116,y,'#eccab4',1.8,'Каталожное деление');}
  label('ПРЕДМЕТНАЯ КОЛЛЕКЦИЯ',52,939,brick,19);serif('Настольный\nвычислитель',46,1049,67,ink);
  rule(53,1170,948,ink);label('QX   /   ПРОМЫШЛЕННЫЙ ДИЗАЙН',54,1218,ink,18);break;}
 default:throw RangeError('Отсутствует композиция '+id);}
 return d;
}
for(const row of extraCatalogue) makers[row[0]]=()=>editorialPage(row[0]);

catalog.push(...PS03_DESIGNS.map(r=>M(...r))); for(const row of PS03_DESIGNS) makers[row[0]]=()=>ps03Design(row[0],makeDraw);
export function psTemplateCatalog(){return catalog.map(x=>({...x}));}
export function psTemplatePage(id){const m=catalog.find(x=>x.id===id);if(!m||!makers[id])throw RangeError('Неизвестный дизайн');const d=makers[id]();d.name=m.title;d.templateId=id;if(m.categoryId==='print'){d.unit='mm';d.dpi=300;d.physicalWidthMM=210;d.physicalHeightMM=297;d.physical={width:210,height:297,unit:'mm',dpi:300};}return d;}
export function psTemplateCompanions(id){if(id!=='qx-myth')return [];const p=ps03Design(id,makeDraw,1);p.name='Факт: свободное падение';p.templateId=id;return [p];}
export const psMakeTemplate=psTemplatePage;

/** A preset is a starting point, not baked pixels. All values are plain project data. */
const back=(id,title,kind,base,accent,more={})=>({id,title,kind,base,accent,scale:1,opacity:.35,angle:0,offsetX:.5,offsetY:.5,stops:[{at:0,color:base},{at:1,color:accent}],...more});
export const PS_BACKGROUNDS=Object.freeze([
 back('clear','Прозрачный','transparent','#ffffff','#ffffff'),back('linen','Лён','solid','#eee9db','#3f4540'),back('night','Ночная доска','solid','#142725','#9cd9ad'),
 back('aurora','Полярное сияние','linear','#082a36','#d2ec86',{angle:33,stops:[{at:0,color:'#092537'},{at:.57,color:'#1d7b71'},{at:1,color:'#cce880'}]}),
 back('clay','Терракота','linear','#6e2b38','#ffd597',{angle:82,stops:[{at:0,color:'#60263b'},{at:.6,color:'#dc7655'},{at:1,color:'#f9d59f'}]}),
 back('spectrum','Спектральный','linear','#3d4389','#fcbd61',{angle:128,stops:[{at:0,color:'#293076'},{at:.42,color:'#3978a1'},{at:.73,color:'#8ecdbd'},{at:1,color:'#f5c46b'}]}),
 back('bloom','Световое пятно','radial','#e6ce86','#15352d',{offsetX:.31,offsetY:.29}),
 back('ultramarine','Ультрамарин','radial','#688ae6','#17294a',{offsetX:.76,offsetY:.23}),
 back('paper','Бумага / тёплая','paper','#f4e9d4','#7b6648',{opacity:.15}),back('vellum','Калька','paper','#e6ece5','#496262',{opacity:.13}),
 back('graph','Инженерная клетка','grid','#e9f2ee','#408179',{scale:.8,opacity:.35}),
 back('blueprint','Синька','grid','#23475e','#a6cdd7',{scale:1.55,opacity:.5}),back('micro','Миллиметровка','microgrid','#f5eede','#cb8c59',{scale:.7,opacity:.42}),
 back('dots','Точечный блокнот','dots','#ebeadd','#586e5f',{scale:.82,opacity:.65}),back('halftone','Растровое поле','halftone','#dfbd88','#2e3531',{scale:1.35,opacity:.6}),
 back('chalk','Графитная пыль','noise','#303b38','#c2d4c2',{opacity:.26}),back('grain','Зерно плёнки','noise','#dfb49e','#653c42',{opacity:.24}),
 back('sound','Фаза волны','waves','#122c38','#88c9cc',{opacity:.55}),back('tide','Линии прилива','waves','#f2d5a5','#af6b66',{scale:1.65,opacity:.6}),
 back('weave','Переплетение','weave','#e0e5d6','#697356',{scale:.85}),back('iso','Изометрия','iso','#1e3847','#91bdca',{opacity:.44}),
 back('coffee-bg','Кофе / тень','photo','#483225','#101a1c',{photoKey:'coffee',opacity:.43}),back('camera-bg','Съёмка / графит','photo','#383d3a','#0d2525',{photoKey:'camera',opacity:.33})
].map(Object.freeze));
export function psBackdrop(id){const p=PS_BACKGROUNDS.find(a=>a.id===id);if(!p)throw RangeError('Неизвестный фон');return structuredClone(p);}
const bgClamp=(x,a,b,d)=>Number.isFinite(+x)?Math.max(a,Math.min(b,+x)):d;
const bgColor=(x,d)=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x)?x:d;
const bgNoise=new Map();
function patternTile(ctx,kind,pitch,accent){
 const key=kind+':'+pitch+':'+accent;
 if(bgNoise.has(key))return bgNoise.get(key);
 const n=kind==='paper'||kind==='noise'?144:kind==='iso'?pitch*4:pitch*2;
 const tile=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(n,n):typeof document!=='undefined'?document.createElement('canvas'):null;
 if(!tile)return null;tile.width=n;tile.height=n;const g=tile.getContext('2d');g.strokeStyle=g.fillStyle=accent;g.lineWidth=Math.max(.65,pitch/25);
 let seed=29856317;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 if(kind==='dots'){for(let x=pitch/2;x<n;x+=pitch)for(let y=pitch/2;y<n;y+=pitch){g.beginPath();g.arc(x,y,Math.max(1,pitch*.075),0,2*Math.PI);g.fill();}}
 else if(kind==='noise'||kind==='paper'){const f=kind==='paper'?pitch/15:1;for(let i=0;i<1200;i++){g.globalAlpha=.16+rand()*.65;const x=rand()*n,y=rand()*n;g.fillRect(x,y,f*(.5+rand()*2),.5+rand()*1.25);}if(kind==='paper'){g.globalAlpha=.13;for(let i=0;i<100;i++){const x=rand()*n,y=rand()*n;g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*11-5,y+rand()*3-1.5);g.stroke();}}}
 else if(kind==='weave'){for(let i=-1;i<4;i++){g.beginPath();g.moveTo(i*pitch,0);g.lineTo(i*pitch+n,n);g.stroke();g.beginPath();g.moveTo(i*pitch,0);g.lineTo(i*pitch-n,n);g.stroke();}}
 else if(kind==='iso'){for(let i=-8;i<12;i++){const y=i*pitch;g.beginPath();g.moveTo(0,y);g.lineTo(n,y+n/2);g.moveTo(0,y);g.lineTo(n,y-n/2);g.stroke();}for(let x=0;x<n;x+=pitch*2){g.beginPath();g.moveTo(x,0);g.lineTo(x,n);g.stroke();}}
 else if(kind==='halftone'){for(let j=0;j<4;j++)for(let i=0;i<4;i++){g.beginPath();g.arc((i+.5)*n/4,(j+.5)*n/4,n*(.015+.01*((i+j)%4)),0,2*Math.PI);g.fill();}}
 else{for(let x=0;x<n;x+=pitch){g.beginPath();g.moveTo(x+.5,0);g.lineTo(x+.5,n);g.moveTo(0,x+.5);g.lineTo(n,x+.5);g.stroke();}if(kind==='microgrid'){g.globalAlpha=.45;g.lineWidth=.5;for(let k=pitch/5;k<n;k+=pitch/5){g.beginPath();g.moveTo(k,0);g.lineTo(k,n);g.moveTo(0,k);g.lineTo(n,k);g.stroke();}}}
 if(bgNoise.size>48)bgNoise.delete(bgNoise.keys().next().value);bgNoise.set(key,tile);return tile;
}
/** Call after clearRect, before author layers, with logical w/h (not export device pixels).
 * For kind photo, supply decoded image. The calling renderer is responsible for awaiting its load. */
export function psPaintBackdrop(ctx,s,w,h,image=null){
 if(!s||!(w>0&&h>0)||s.kind==='transparent')return;
 const base=bgColor(s.base,'#ffffff'),accent=bgColor(s.accent,'#385548'),alpha=bgClamp(s.opacity,0,1,.4),scale=bgClamp(s.scale,.1,10,1),x=bgClamp(s.offsetX,0,1,.5)*w,y=bgClamp(s.offsetY,0,1,.5)*h;
 ctx.save();ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
 if(s.kind==='linear'||s.kind==='radial'){
  const a=bgClamp(s.angle,-36000,36000,0)*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),l=(Math.abs(dx*w)+Math.abs(dy*h))/2*scale;
  const g=s.kind==='linear'?ctx.createLinearGradient(x-dx*l,y-dy*l,x+dx*l,y+dy*l):ctx.createRadialGradient(x,y,0,x,y,Math.max(w,h)*.82*scale);
  const stops=Array.isArray(s.stops)&&s.stops.length>=2?s.stops.slice(0,16):[{at:0,color:base},{at:1,color:accent}];for(const z of stops)g.addColorStop(bgClamp(z.at,0,1,0),bgColor(z.color,base));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 }else if(s.kind==='photo'){
  if(image&&(image.naturalWidth||image.width)>0){const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,zoom=Math.max(w/iw,h/ih)*Math.max(1,scale);const ux=(w-iw*zoom)*bgClamp(s.offsetX,0,1,.5),uy=(h-ih*zoom)*bgClamp(s.offsetY,0,1,.5);ctx.drawImage(image,ux,uy,iw*zoom,ih*zoom);}
  ctx.globalAlpha*=alpha;ctx.fillStyle=accent;ctx.fillRect(0,0,w,h);
 }else if(s.kind==='waves'){
  ctx.globalAlpha*=alpha;ctx.strokeStyle=accent;ctx.lineWidth=Math.max(1,w/850);const gap=Math.max(7,Math.min(w,h)*.043*scale);
  for(let i=-4;i<=h/gap+4;i++){ctx.beginPath();for(let j=0;j<=96;j++){const xx=w*j/96,yy=i*gap+gap*.9*Math.sin((xx-x)/Math.max(w,h)*7/scale+i*.16)+gap*.45*Math.cos(xx/w*6+i*.21);j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();}
 }else if(['grid','microgrid','dots','paper','noise','iso','weave','halftone'].includes(s.kind)){
  ctx.globalAlpha*=alpha;const tile=patternTile(ctx,s.kind,Math.max(5,Math.round(Math.min(w,h)*.028*scale)),accent),pattern=tile&&ctx.createPattern(tile,'repeat');if(pattern){ctx.fillStyle=pattern;ctx.fillRect(0,0,w,h);}
 }
 ctx.restore();
}
export const PS_PALETTES=Object.freeze([
 {id:'botanical',title:'Ботанический архив',paper:'#f4ecd8',ink:'#193a32',accent:'#b94e32',surface:'#d6e5bb',line:'#769785'},
 {id:'cobalt',title:'Ультрамарин и киноварь',paper:'#f1efe6',ink:'#182746',accent:'#bb3c29',surface:'#dce4f9',line:'#647fb2'},
 {id:'nightlab',title:'Ночная лаборатория',paper:'#122931',ink:'#f3ead4',accent:'#e5b968',surface:'#254452',line:'#7296a5'},
 {id:'orchard',title:'Слива и шафран',paper:'#faeddb',ink:'#48283f',accent:'#b94d33',surface:'#efcc8d',line:'#997387'},
 {id:'mono',title:'Чёрная тушь',paper:'#f6f5ee',ink:'#232723',accent:'#474d45',surface:'#dde0d6',line:'#828c7c'},
 {id:'estuary',title:'Балтийский берег',paper:'#eaf0ed',ink:'#243a43',accent:'#28686f',surface:'#d3e2d8',line:'#8caaa8'}
].map(Object.freeze));
/** Selection is explicit: pass null for all semantic design layers. Semantic science colors, user
 * marks and photo data are never remapped implicitly. Does not mutate source/project. */
export function psApplyPalette(strokes,palette,ids=null){const p=typeof palette==='string'?PS_PALETTES.find(x=>x.id===palette):palette;if(!p)return structuredClone(strokes);const chosen=ids==null?null:new Set(ids);return strokes.map(layer=>{const s=structuredClone(layer),role=s.styleRole;if((!chosen||chosen.has(s.id))&&s.tool!=='image'&&['ink','accent','paper','surface','line'].includes(role)){s.color=bgColor(p[role],s.color);}return s;});}
export const PS_ELEMENTS=Object.freeze([['arrow','Стрелка'],['arc','Дуга угла'],['balloon','Выноска'],['target','Метка измерения'],['bracket','Скобка'],['pulse','Импульс'],['wave','Волна'],['frame','Фоторамка'],['collage','Две рамки'],['ticks','Масштаб'],['axes','Оси'],['rounded','Скруглённая плашка'],['brand','Знак QX']].map(([id,title])=>({id,title})));
export function psMakeElement(id,w=1000,h=800){
 const {d,txt,cap,circ,box,line,path,arrow,arc,photo}=makeDraw('el-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)),w,h,'#ffffff');
 const x=w*.5,y=h*.5,k=Math.min(w,h)/9,c='#1f665c',a='#d17b52';
 if(id==='arrow')arrow(x-k,y+k*.3,x+k,y-k*.3,c,k*.065,'Стрелка','accent');
 else if(id==='arc')arc(x,y,k,k,205,340,c,k*.065,'Угол','accent');
 else if(id==='target'){circ(x,y,k*.7,c,'Кольцо','accent',{fill:false,size:k*.05});circ(x,y,k*.2,a,'Центр');line(x-k,y,x-k*.8,y,c,2);line(x+k*.8,y,x+k,y,c,2);}
 else if(id==='bracket')path([[x+k*.6,y-k],[x-k*.3,y-k],[x-k*.3,y+k],[x+k*.6,y+k]],c,k*.06,'Скобка','accent');
 else if(id==='pulse')path([[x-1.5*k,y],[x-.5*k,y],[x-.2*k,y-.8*k],[x+.2*k,y+.8*k],[x+.5*k,y],[x+1.5*k,y]],c,k*.055,'Импульс','accent');
 else if(id==='wave')path(Array.from({length:61},(_,i)=>[x-k*1.5+k*3*i/60,y+Math.sin(i/60*4*Math.PI)*k*.5]),c,k*.06,'Синусоида','accent');
 else if(id==='frame'||id==='collage'){photo('camera',x-k*(id==='collage'?1.85:1.3),y-k*.8,k*(id==='collage'?1.7:2.6),k*1.6);if(id==='collage')photo('coffee',x+k*.15,y-k*.8,k*1.7,k*1.6);}
 else if(id==='axes'){arrow(x-k,y+k*.6,x+k,y+k*.6,c,3,'Ось x');arrow(x-k*.6,y+k,x-k*.6,y-k,c,3,'Ось y');}
 else if(id==='ticks'){line(x-k*1.7,y,x+k*1.7,y,c,3);for(let i=0;i<11;i++){const X=x-k*1.7+k*3.4*i/10;line(X,y,X,y-k*(i%5?.15:.37),c,3);}}
 else if(id==='brand'){circ(x,y,k*.65,c,'Знак · диск');cap('QX',x-.39*k,y+.15*k,k*.45,'#ffffff',{bold:true,styleRole:'paper'});}
 else if(id==='rounded'){line(x-k,y,x+k,y,c,k*.78,'Плашка','surface');}
 else if(id==='balloon'){box(x-k,y-k*.55,2*k,k,c,'Выноска');path([[x,y+k*.3],[x-.45*k,y+k*.95],[x-.4*k,y+k*.3]],c,k*.12,'Указатель','surface');txt('Дано',x-k*.72,y+k*.13,k*.46,'#ffffff',{styleRole:'paper'});}
 else return [];
 return d.strokes;
}

