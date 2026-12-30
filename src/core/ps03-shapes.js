/** PS03 native vector specimen geometry. All coordinates in a normalized box.
 * Author-created geometry, no downloaded artwork. The same renderer paints catalogue and document.
 * Existing v1 line envelope and history remain; validated psShape metadata adds parametric geometry.
 */
const PS03_SHAPE_GROUPS=Object.freeze([
 ['lines','Линии и окончания','line'],['basic','Основные фигуры','shapes'],['polygons','Многоугольники','hexagon'],
 ['stars','Звёзды и вспышки','star'],['arrows','Стрелки','arrow-right'],['flow','Блок-схемы','git-branch'],
 ['speech','Облака речи','message-square'],['marks','Скобки и маркеры','brackets']]);
const ps03Def=(key,title,group,d,aspect=1,params={},open=false,search='')=>Object.freeze({id:'shape-'+key,title,group,aspect,params:Object.freeze(params),d,open,search,type:'element'});
const ps03Line=(key,title,d='M .06 .5H .94',params={},search='')=>ps03Def(key,title,'lines',d,2.1,{dash:'solid',start:'none',end:'none',...params},true,search+' линия отрезок штрих');
const ps03Poly=(n,inset=1,start=-90)=>{let p=[];const num=n*(inset<1?2:1);for(let i=0;i<num;i++){const a=(start+i*360/num)*Math.PI/180,r=(i%2&&inset<1?inset:1)*.46;p.push([.5+r*Math.cos(a),.5+r*Math.sin(a)].map(x=>+x.toFixed(5)).join(' '));}return 'M '+p.join('L ')+'Z';};
const ps03Rect=(r=.04)=>'M '+r+' .04H '+(1-r)+'Q .96 .04 .96 '+r+'V '+(1-r)+'Q .96 .96 '+(1-r)+' .96H '+r+'Q .04 .96 .04 '+(1-r)+'V '+r+'Q .04 .04 '+r+' .04Z';
const ps03Sector=a=>{const th=(a-90)*Math.PI/180;return 'M .5 .5L .5 .04A .46 .46 0 '+(a>180?1:0)+' 1 '+(.5+.46*Math.cos(th))+' '+(.5+.46*Math.sin(th))+'Z';};
const ps03Arrow='M .04 .30H .59V .04L .96 .5L .59 .96V .70H .04Z';
const ps03Speech=(tail,ellipse=false)=>{
 const x=tail==='left'?.28:tail==='right'?.72:.5;
 return ellipse?'M .18 .12Q .5 -.01 .82 .12Q 1 .3 .94 .61Q .89 .79 .68 .79L '+(x+.06)+' .79L '+x+' .96L '+(x-.1)+' .79H .30Q .02 .75 .04 .45Q .03 .23 .18 .12Z':
 'M .12 .06H .88Q .96 .06 .96 .14V .68Q .96 .76 .88 .76H '+(x+.12)+'L '+x+' .95L '+(x-.05)+' .76H .12Q .04 .76 .04 .68V .14Q .04 .06 .12 .06Z';
};
export const PS03_SHAPES=Object.freeze([
 ps03Line('line','Сплошная'),ps03Line('dash','Пунктирная',undefined,{dash:'dash'},'пунктир'),
 ps03Line('dot','Точечная',undefined,{dash:'dot'}),ps03Line('dashdot','Штрихпунктирная',undefined,{dash:'dashdot'}),
 ps03Line('end-dot','Точка в конце',undefined,{end:'dot'}),ps03Line('end-ring','Кольцо в конце',undefined,{end:'ring'}),
 ps03Line('square-end','Квадраты на концах',undefined,{start:'square',end:'square'}),
 ps03Line('open-end','Открытая стрелка',undefined,{end:'open'},'стрелка наконечник'),
 ps03Line('arrow-end','Стрелка с наконечником',undefined,{end:'arrow'},'стрелка наконечник'),
 ps03Line('double-end','Две стрелки',undefined,{start:'arrow',end:'arrow'},'стрелка наконечник'),
 ps03Line('measure','Размерные засечки',undefined,{start:'bar',end:'bar'},'размер масштаб'),
 ps03Line('diamond-end','Ромб на конце',undefined,{end:'diamond'}),
 ps03Line('elbow','Коленчатый соединитель','M .06 .5H .3V .11H .7V .5H .94',{},'колено схема'),
 ps03Line('branch-t','Разветвитель Т','M .06 .5H .94M .5 .5V .95',{},'развилка узел'),
 ps03Line('branch-y','Разветвитель Y','M .06 .5H .48L .94 .12M .48 .5L .94 .88',{},'развилка узел'),
 ps03Line('s-curve','S-образная линия','M .06 .5C .27 -.1 .73 1.1 .94 .5',{},'кривая'),
 ps03Line('curve','Дуговая связь','M .06 .5Q .5 -.35 .94 .5',{},'дуга кривая'),
 ps03Def('rect','Прямоугольник','basic','M .04 .04H .96V .96H .04Z',1.45,{},false,'квадрат четырёхугольник'),
 ps03Def('round','Скруглённый прямоугольник','basic',null,1.45,{round:.17},false,'скругление углы'),
 ps03Def('ellipse','Овал','basic','M .04 .5A .46 .46 0 1 0 .96 .5A .46 .46 0 1 0 .04 .5Z',1.45,{},false,'круг эллипс'),
 ps03Def('ring','Кольцо','basic','M .04 .5A .46 .46 0 1 0 .96 .5A .46 .46 0 1 0 .04 .5ZM .29 .5A .21 .21 0 1 1 .71 .5A .21 .21 0 1 1 .29 .5Z',1,{},false,'окружность бублик'),
 ps03Def('sector','Сектор круга','basic',null,1,{angle:120},false,'дуга круг доля'),
 ps03Def('crescent','Полумесяц','basic','M .73 .035A .465 .465 0 1 0 .73 .965A .42 .42 0 0 1 .73 .035Z',1,{},false,'луна'),
 ps03Def('semicircle','Полукруг','basic','M .04 .92A .46 .84 0 0 1 .96 .92Z',1.8),
 ps03Def('capsule','Капсула','basic','M .26 .04H .74A .22 .46 0 0 1 .74 .96H .26A .22 .46 0 0 1 .26 .04Z',1.8,{},false,'пилюля'),
 ps03Def('trapezoid','Трапеция','basic','M .22 .08H .78L .96 .92H .04Z',1.4),
 ps03Def('rhombus','Ромб','basic','M .5 .04L .96 .5 .5 .96 .04 .5Z',1.15),
 ps03Def('parallelogram','Параллелограмм','basic','M .24 .08H .96L .76 .92H .04Z',1.45),
 ps03Def('triangle','Треугольник','basic',null,1,{sides:3},false,'угол'),
 ps03Def('cross','Крест','basic','M .34 .04H .66V .34H .96V .66H .66V .96H .34V .66H .04V .34H .34Z',1),
 ps03Def('heart','Сердце','basic','M .5 .94C .2 .66 0 .5 .04 .28C .08 .02 .35 -.03 .5 .22C .65 -.03 .92 .02 .96 .28C 1 .5 .8 .66 .5 .94Z',1),
 ps03Def('quarter','Четверть круга','basic','M .06 .94H .94A .88 .88 0 0 0 .06 .06Z',1),
 ...[[5,'Пятиугольник'],[6,'Шестиугольник'],[7,'Семиугольник'],[8,'Восьмиугольник'],[9,'Девятиугольник'],[10,'Десятиугольник'],[11,'Одиннадцатиугольник'],[12,'Двенадцатиугольник']].map(([n,s])=>ps03Def('polygon-'+n,s,'polygons',null,1,{sides:n},false,'многоугольник полигон')),
 ps03Def('kite','Дельтоид','polygons','M .50 .04L .92 .37 .50 .96 .08 .37Z',.85,{},false,'воздушный змей'),
 ps03Def('notch','Многоугольник с вырезом','polygons','M .05 .05H .95V .95H .55L .42 .52 .26 .95H .05Z',1),
 ...[[4,.27,'Четырёхлучевая искра'],[5,.43,'Пятиконечная звезда'],[6,.48,'Шестиконечная звезда'],[7,.53,'Семилучевая звезда'],[8,.44,'Восьмилучевая звезда'],[9,.70,'Печать 9 лучей'],[10,.32,'Вспышка 10 лучей'],[12,.58,'Розетка 12 лучей'],[14,.68,'Зубчатая печать'],[16,.42,'Солнечная вспышка']].map(([n,r,s])=>ps03Def('star-'+n,s,'stars',null,1,{rays:n,inner:r},false,'звезда искра солнце лучи вспышка')),
 ps03Def('star-medal','Звезда-награда','stars',null,1,{rays:5,inner:.70},false,'звезда медаль печать'),
 ps03Def('star-burst','Гранёная вспышка','stars',null,1,{rays:8,inner:.22},false,'звезда лучи искра'),
 ps03Def('arrow-filled','Стрелка-плашка','arrows',ps03Arrow,1.6,{},false,'указатель'),
 ps03Def('arrow-double','Двунаправленная плашка','arrows','M .04 .50L .28 .04V .30H .72V .04L .96 .5 .72 .96V .70H .28V .96Z',1.8),
 ps03Def('chevron','Шеврон','arrows','M .12 .04H .52L .96 .5 .52 .96H .12L .56 .5Z',.9),
 ps03Def('chevrons','Двойной шеврон','arrows','M .04 .05H .24L .58 .5 .24 .95H .04L .38 .5ZM .44 .05H .64L .98 .5 .64 .95H .44L .78 .5Z',1.5),
 ps03Def('arrow-hook','Угловая стрелка','arrows','M .04 .96V .3H .6V .06L .96 .5 .60 .94V .68H .35V .96Z',1),
 ps03Def('arrow-curve','Поворотная стрелка','arrows','M .05 .78A .48 .65 0 0 1 .62 .07V .01L .96 .25 .62 .49V .36A .30 .45 0 0 0 .32 .78Z',1.05),
 ps03Def('arrow-u','Стрелка возврата','arrows','M .93 .83V .38Q .93 .08 .63 .08H .32V .01L .04 .25 .32 .50V .39H .62Q .67 .39 .67 .45V .83Z',1.15),
 ps03Def('arrow-fork','Стрелка-развилка','arrows','M .05 .36H .40L .72 .10V .03L .96 .20 .72 .42V .35L .57 .50 .72 .65V .58L .96 .80 .72 .97V .90L .40 .64H .05Z',1.3),
 ps03Def('arrow-outline','Контурная стрелка','arrows',ps03Arrow,1.6,{},true,'пустая указатель'),
 ps03Def('arrow-cross','Четыре направления','arrows','M .5 .02L .69 .22H .59V .41H .78V .31L .98 .5 .78 .69V .59H .59V .78H .69L .5 .98 .31 .78H .41V .59H .22V .69L .02 .5 .22 .31V .41H .41V .22H .31Z',1),
 ps03Def('arrow-tag','Бирка-указатель','arrows','M .06 .08H .64L .96 .50 .64 .92H .06ZM .17 .5A .06 .09 0 1 0 .29 .5A .06 .09 0 1 0 .17 .5Z',1.75),
 ps03Def('arrow-ribbon','Лента направления','arrows','M .04 .08H .75L .96 .5 .75 .92H .04L .20 .5Z',1.8),
 ps03Def('flow-start','Начало / конец','flow','M .20 .04H .80Q .96 .04 .96 .50Q .96 .96 .80 .96H .20Q .04 .96 .04 .50Q .04 .04 .20 .04Z',2.2,{},true,'терминатор блок схема'),
 ps03Def('flow-process','Процесс','flow','M .04 .04H .96V .96H .04Z',1.6,{},true,'блок схема операция'),
 ps03Def('flow-decision','Условие','flow','M .5 .04L .96 .5 .5 .96 .04 .5Z',1.55,{},true,'решение ромб схема'),
 ps03Def('flow-display','Дисплей','flow','M .22 .04H .78Q 1 .20 .96 .5Q 1 .80 .78 .96H .22L .04 .5Z',1.55,{},true),
 ps03Def('flow-database','База данных','flow','M .04 .19A .46 .15 0 1 0 .96 .19A .46 .15 0 1 0 .04 .19ZM .04 .19V .82A .46 .15 0 1 0 .96 .82V .19',1.2,{},true,'цилиндр хранилище'),
 ps03Def('flow-document','Документ','flow','M .04 .04H .96V .82Q .72 .62 .50 .83T .04 .87Z',1.25,{},true),
 ps03Def('flow-input','Ручной ввод','flow','M .04 .28L .96 .04V .96H .04Z',1.45,{},true),
 ps03Def('flow-data','Данные','flow','M .23 .04H .96L .77 .96H .04Z',1.45,{},true,'ввод вывод'),
 ps03Def('flow-delay','Задержка','flow','M .04 .04H .5A .46 .46 0 1 1 .5 .96H .04Z',1.4,{},true),
 ps03Def('flow-predef','Подпроцесс','flow','M .04 .04H .96V .96H .04Z M .19 .04V .96M .81 .04V .96',1.6,{},true),
 ps03Def('flow-connector','Соединительный узел','flow','M .04 .5A .46 .46 0 1 0 .96 .5A .46 .46 0 1 0 .04 .5Z',1,{},true,'узел блоксхема соединитель'),
 ps03Def('flow-page','Внешняя страница','flow','M .04 .04H .96V .69L .5 .96 .04 .69Z',.9,{},true),
 ps03Def('speech-box','Реплика','speech',null,1.5,{tail:'left'},false,'выноска диалог облако речь'),
 ps03Def('speech-round','Овальная реплика','speech',null,1.5,{tail:'right'},false,'выноска диалог облако речь'),
 ps03Def('speech-thought','Мысль','speech','M .17 .20Q .04 .02 .32 .07Q .50 -.1 .69 .08Q .96 .03 .90 .24Q 1 .42 .89 .56Q .99 .82 .72 .76Q .51 .93 .37 .76Q .11 .87 .15 .62Q -.05 .45 .17 .20ZM .22 .86A .065 .065 0 1 0 .35 .86A .065 .065 0 1 0 .22 .86ZM .12 .96A .03 .03 0 1 0 .18 .96A .03 .03 0 1 0 .12 .96Z',1.45,{},false,'облако'),
 ps03Def('speech-exclaim','Возглас','speech','M .06 .24L .20 .06 .38 .19 .56 .02 .67 .18 .92 .06 .84 .28 1 .41 .88 .57 .97 .80 .74 .72 .68 .94 .52 .78 .34 .96 .29 .75 .07 .88 .13 .64 .01 .48 .15 .38Z',1.4,{},false,'выноска вспышка'),
 ps03Def('speech-note','Лист заметки','speech','M .04 .04H .96V .77L .72 .96H .04Z M .72 .96V .77H .96',1.2,{},true,'примечание заметка'),
 ps03Def('speech-pointer','Указатель к детали','speech','M .16 .04H .96V .67H .16V .44L .04 .91V .25H .16Z',1.5),
 ps03Def('speech-outline','Контур реплики','speech',null,1.5,{tail:'center'},true,'выноска облако'),
 ps03Def('speech-flag','Флажок комментария','speech','M .04 .04H .96V .67H .32L .04 .96Z',1.3),
 ps03Def('speech-pin','Булавка','speech','M .5 .96Q .04 .41 .04 .27A .46 .23 0 0 1 .96 .27Q .96 .42 .5 .96ZM .34 .29A .16 .12 0 1 0 .66 .29A .16 .12 0 1 0 .34 .29Z',.82,{},false,'метка геолокация'),
 ps03Def('mark-bracket','Квадратная скобка','marks','M .85 .04H .22V .96H .85',.42,{},true,'скобка'),
 ps03Def('mark-round','Круглая скобка','marks','M .89 .03Q .04 .5 .89 .97',.42,{},true),
 ps03Def('mark-brace','Фигурная скобка','marks','M .92 .03Q .4 .03 .56 .22T .27 .5Q .76 .59 .56 .76T .92 .97',.42,{},true),
 ps03Def('mark-angle','Угловая скобка','marks','M .88 .04L .17 .5 .88 .96',.42,{},true),
 ps03Def('mark-corner','Угловой маркер','marks','M .05 .95V .05H .95',1,{},true,'угол'),
 ps03Def('mark-dimension','Размерная линия','marks','M .04 .25V .75M .04 .50H .96M .96 .25V .75',2.0,{},true,'размер'),
 ps03Def('mark-check','Галочка','marks','M .08 .47L .37 .80 .93 .12',1,{},true,'проверка верно'),
 ps03Def('mark-plus','Плюс','marks','M .5 .06V .94M .06 .5H .94',1,{},true),
 ps03Def('mark-minus','Минус','marks','M .08 .5H .92',1.4,{},true),
 ps03Def('mark-infinity','Бесконечность','marks','M .5 .5C .04 -.30 -.2 .88 .22 .82C .48 .82 .52 .18 .78 .18C 1.2 .12 .96 1.30 .5 .5Z',1.5,{},true,'математика символ'),
 ps03Def('mark-target','Цель','marks','M .04 .5A .46 .46 0 1 0 .96 .5A .46 .46 0 1 0 .04 .5ZM .25 .5A .25 .25 0 1 0 .75 .5A .25 .25 0 1 0 .25 .5ZM .44 .5A .06 .06 0 1 0 .56 .5A .06 .06 0 1 0 .44 .5Z',1,{},true,'мишень прицел'),
]);
const PS03_BY_SHAPE=new Map(PS03_SHAPES.map(s=>[s.id,s]));
const PS03_DASH={solid:[],dash:[5,3],dot:[.1,3],dashdot:[5,3,.1,3]};
const PS03_ENDS=['none','dot','ring','square','open','arrow','bar','diamond'];
export function ps03ValidateShape(o){
 const fail=()=>{throw Error('Некорректные параметры фигуры PS03');};
 const s=o?.psShape,def=PS03_BY_SHAPE.get(s?.id),p=s?.params;
 if(!def||o.tool!=='line'||o.points?.length!==2||!p||typeof p!=='object'||Array.isArray(p)||Object.keys(s).some(k=>!['id','params'].includes(k)))fail();
 if(Object.keys(p).length!==Object.keys(def.params).length||Object.keys(p).some(k=>!Object.hasOwn(def.params,k)))fail();
 const num=(v,a,b,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b&&(!int||Number.isInteger(v));
 for(const [k,v] of Object.entries(p)){
  if(k==='rays'&&!num(v,4,16,true)||k==='inner'&&!num(v,.15,.85)||k==='sides'&&!num(v,3,12,true)||k==='dash'&&!Object.hasOwn(PS03_DASH,v)||['start','end'].includes(k)&&!PS03_ENDS.includes(v)||k==='tail'&&!['left','center','right'].includes(v)||k==='round'&&!num(v,.02,.5)||k==='angle'&&!num(v,10,350))fail();
 }
 if(typeof o.fill!=='boolean'||typeof o.strokeColor!=='string'||!/^#[\da-f]{6}$/i.test(o.strokeColor))fail();
 return true;
}
export function ps03ShapeSpec(shape){
 const def=PS03_BY_SHAPE.get(shape?.id);if(!def)return null;
 const p={...def.params,...shape.params};
 let d=def.d;
 if(Object.hasOwn(p,'rays'))d=ps03Poly(p.rays,p.inner);
 else if(Object.hasOwn(p,'sides'))d=ps03Poly(p.sides);
 else if(Object.hasOwn(p,'round'))d=ps03Rect(Math.min(.48,p.round+.04));
 else if(Object.hasOwn(p,'angle'))d=ps03Sector(p.angle);
 else if(Object.hasOwn(p,'tail'))d=ps03Speech(p.tail,def.id==='shape-speech-round');
 return {d,params:p,open:def.open,aspect:def.aspect,group:def.group};
}
export function ps03MakeShape(id,w=1000,h=800){
 const s=PS03_BY_SHAPE.get(id);if(!s)return [];
 const extent=Math.max(16,Math.min(w,h)*.34),W=s.aspect>=1?extent:extent*s.aspect,H=s.aspect<=1?extent:extent/s.aspect,cx=w/2,cy=h/2;
 return [{id:'el-'+id,name:s.title,tool:'line',points:[[cx-W/2,cy-H/2],[cx+W/2,cy+H/2]],color:'#245949',strokeColor:'#245949',size:Math.max(.7,extent*.024),fill:!s.open,opacity:1,styleRole:'accent',psShape:{id,params:{...s.params}}}];
}
function ps03ShapeMarker(ctx,type,x,y,side,sz){
 if(type==='none')return;
 ctx.beginPath();const k=sz;
 if(type==='dot'||type==='ring'){ctx.arc(x,y,k*.50,0,Math.PI*2);type==='dot'?ctx.fill():ctx.stroke();return;}
 if(type==='square'){ctx.rect(x-k*.48,y-k*.48,k*.96,k*.96);ctx.fill();return;}
 if(type==='bar'){ctx.moveTo(x,y-k*.72);ctx.lineTo(x,y+k*.72);ctx.stroke();return;}
 if(type==='diamond'){ctx.moveTo(x,y-k*.63);ctx.lineTo(x+k*.63,y);ctx.lineTo(x,y+k*.63);ctx.lineTo(x-k*.63,y);ctx.closePath();ctx.fill();return;}
 ctx.moveTo(x-side*k,y-k*.64);ctx.lineTo(x,y);ctx.lineTo(x-side*k,y+k*.64);
 if(type==='arrow'){ctx.closePath();ctx.fill();}else ctx.stroke();
}
export function ps03DrawShape(ctx,o){
 const spec=ps03ShapeSpec(o.psShape);if(!spec)return false;
 const a=o.points[0],b=o.points[1],x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),w=Math.max(.5,Math.abs(a[0]-b[0])),h=Math.max(.5,Math.abs(a[1]-b[1]));
 ctx.save();
 const p=new Path2D(),src=new Path2D(spec.d);p.addPath(src,new DOMMatrix([w,0,0,h,x,y]));
 ctx.lineWidth=Math.max(.1,o.size||1);ctx.strokeStyle=spec.open?o.color:o.strokeColor||o.color;ctx.fillStyle=o.color;
 if(o.fill&&!spec.open)ctx.fill(p,'evenodd');
 if(spec.group==='lines'){const dash=PS03_DASH[spec.params.dash]||[];ctx.setLineDash(dash.map(d=>d*ctx.lineWidth));}
 ctx.stroke(p);ctx.setLineDash([]);ctx.fillStyle=ctx.strokeStyle;
 if(spec.group==='lines'){const k=Math.max(3,Math.min(w*.09,h*.18,ctx.lineWidth*3.2));
 ps03ShapeMarker(ctx,spec.params.start,x+w*.06,y+h*.5,-1,k);
 ps03ShapeMarker(ctx,spec.params.end,x+w*.94,y+h*.5,1,k);}
 ctx.restore();return true;
}
export function ps03ShapeGeometryMarkup(o){
 const shape=o.psShape,def=PS03_BY_SHAPE.get(shape?.id);if(!def)return '';
 const keys=shape.params,off=o.locked?' disabled':'',field=(id,label,min,max,step,v)=>'<label class="qo-field">'+label+'<input type="number" data-ps03-shape-param="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"'+off+'></label>',
 select=(id,label,opts,v)=>'<label class="qo-field">'+label+'<select data-ps03-shape-param="'+id+'"'+off+'>'+opts.map(([k,n])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
 const marks=PS03_ENDS.map((k,i)=>[k,['Нет','Точка','Кольцо','Квадрат','Открытая стрелка','Закрытая стрелка','Засечка','Ромб'][i]]);
 let f='';
 if('rays' in keys)f+=field('rays','Число лучей',4,16,1,keys.rays)+field('inner','Внутренний радиус',.15,.85,.01,keys.inner);
 if('sides' in keys)f+=field('sides','Число сторон',3,12,1,keys.sides);
 if('round' in keys)f+=field('round','Скругление',.02,.5,.01,keys.round);
 if('angle' in keys)f+=field('angle','Угол сектора, °',10,350,1,keys.angle);
 if('tail' in keys)f+=select('tail','Хвост выноски',[['left','Слева'],['center','По центру'],['right','Справа']],keys.tail);
 if('dash' in keys)f+=select('dash','Штрих',[['solid','Сплошная'],['dash','Пунктир'],['dot','Точки'],['dashdot','Штрихпунктир']],keys.dash)+select('start','Начало линии',marks,keys.start)+select('end','Конец линии',marks,keys.end);
 return '<section class="qs-property-set ps03-shape-properties" data-ps03-shape-properties aria-label="Геометрия фигуры"><h4>Фигура · '+def.title+'</h4>'+f+(!def.open?'<label class="qo-choice"><input type="checkbox" data-ps03-shape-fill '+(o.fill?'checked':'')+off+'><span>Заливка</span></label>':'')+'<label class="qo-field">Цвет контура<input type="color" data-ps03-shape-stroke value="'+(def.open?o.color:o.strokeColor)+'"'+off+'></label></section>';
}
export {PS03_SHAPE_GROUPS};
