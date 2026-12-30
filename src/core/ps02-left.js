/** PHOTO STUDIO 02 · reusable native plate geometry, independent of DOM & current project. */
import {PS_ELEMENTS, psMakeElement, psStudioImage} from './ps-catalog.js';
import {PS03_SHAPES, PS03_SHAPE_GROUPS, ps03MakeShape, ps03ValidateShape, ps03ShapeSpec} from './ps03-shapes.js';
const ps02Units=[
 ['fig','Фигуры',[['tile-rectangle','Прямоугольник'],['tile-ellipse','Овал'],['tile-triangle','Треугольник'],['tile-diamond','Ромб'],['tile-hexagon','Шестиугольник'],['tile-ring','Кольцо']]],
 ['line','Линии и стрелки',[['arrow','Стрелка'],['tile-line','Линия'],['tile-double','Двунаправленная'],['tile-elbow','Колено'],['tile-dashed','Пунктир'],['arc','Дуга угла']]],
 ['icon','Значки',[['target','Прицел'],['brand','Знак QX'],['tile-pin','Метка карты'],['tile-bulb','Лампа'],['tile-check','Проверено']]],
 ['label','Выноски',[['balloon','Дано'],['tile-pointer','Указатель'],['tile-ordinal','Номер шага'],['tile-brace','Размерная скоба']]],
 ['frame','Рамки',[['frame','Классическая'],['tile-round','Скруглённая'],['tile-circle','Круглый портрет'],['tile-polaroid','Моментальный кадр']]],
 ['collage','Коллажи',[['collage','Диптих'],['tile-triptych','Триптих'],['tile-duo','Разворот 2 : 1'],['tile-roll','Контактный лист']]],
 ['decor','Декор',[['wave','Волна'],['bracket','Скобка'],['rounded','Плашка'],['tile-rosette','Розетка'],['tile-hatch','Штриховка']]],
 ['scheme','Схемы',[['axes','Оси'],['ticks','Шкала'],['pulse','Импульс'],['tile-orbit','Орбита'],['tile-circuit','Электрическая цепь']]]
];
export const PS02_ELEMENTS=Object.freeze(ps02Units.flatMap(([group,groupName,items])=>items.map(([id,title])=>Object.freeze({id,title,group,groupName,type:group==='frame'?'frame':'element'}))));
const ps02Groups=[['templates','layout-template','Шаблоны','tasks:По задачам|mine:Мои|formats:По форматам|last:Недавние'],['elements','shapes','Элементы','all:Обзор|'+ps02Units.map(x=>x[0]+':'+x[1]).join('|')],['text','type','Текст','add:Добавить|fonts:Шрифты|pairs:Пары|compositions:Композиции|mine:Мои стили'],['photos','image','Фото','add:Добавление|crop:Кадрирование|adjust:Коррекция|preset:Пресеты|mask:Локальная маска'],['drawing','brush','Рисование','brush:Кисти|eraser:Ластик|picker:Пипетка|color:Цвет|mine:Сохранённые кисти'],['background','image','Фоны','color:Цвет|gradient:Градиенты|texture:Фактуры|geometry:Геометрия|photo:Фото'],['styles','palette','Стили','palette:Палитры|typography:Оформление текста|mine:Мои наборы'],['science','chart-line','Наука','construction:Построения|axes:Оси|vector:Векторы|symbol:Обозначения|formula:Формулы'],['uploads','upload','Загрузки','photos:Мои изображения|fonts:Шрифты|resources:Пакеты ресурсов|recent:Недавние']];
export const PS02_LEFT_SECTIONS = Object.freeze(ps02Groups.map(([id,icon,label,subs])=>Object.freeze({id,icon,label,tabs:subs.split('|').map(s=>s.split(':'))})));
export function ps02MakeElement(id,w=1000,h=800){
 if(String(id).startsWith('shape-'))return ps03MakeShape(id,w,h);
 if(!String(id).startsWith('tile-'))return psMakeElement(id,w,h);
 if(!PS02_ELEMENTS.some(x=>x.id===id))return [];
 const k=Math.min(w,h)*.00115, cx=w/2,cy=h/2, ink='#245949', tea='#cf774e',mint='#b6d59f',ivory='#fff9e3', data=[], xy=(x,y)=>[cx+x*k,cy+y*k];
 function add(tool,name,pts,color=ink,size=3,other={}){data.push({id:'el-'+id+'-'+(data.length+1),name,tool,color,size:Math.max(.1,size*k),opacity:1,points:pts.map(p=>xy(...p)),styleRole:'accent',...other});return data.at(-1);}
 const ln=(pts,c=ink,s=3,n='Линия')=>add('line',n,pts,c,s);
 const box=(x,y,W,H,c=ink,fill=true,n='Поле')=>add('rect',n,[[x,y],[x+W,y+H]],c,3,{fill});
 const ell=(x,y,rx,ry,c=ink,fill=false,s=3,n='Овал')=>add('ellipse',n,[[x-rx,y-ry],[x+rx,y+ry]],c,s,{fill});
 const text=(x,y,t,s,c=ink)=>add('text',t,[[x,y]],c,s,{font:'Manrope',text:t,bold:true,brandRole:'caption'});
 const photo=(key,x,y,W,H,mask='none')=>{const src=psStudioImage(key),ratio=key==='coffee'?1.5:1,r=W/H,cw=Math.min(1,r/ratio),ch=Math.min(1,ratio/r);return add('image','Фото · '+key,[[x,y]],'#ffffff',1,{w:W*k,h:H*k,src,mask,crop:{x:(1-cw)/2,y:(1-ch)/2,w:cw,h:ch},psPhoto:true});};
 const arr=(x,y,X,Y,both=false)=>{const a=Math.atan2(Y-y,X-x),wing=(u,v,b)=>ln([[u-13*Math.cos(b-.44),v-13*Math.sin(b-.44)],[u,v],[u-13*Math.cos(b+.44),v-13*Math.sin(b+.44)]],ink,4,'Наконечник');ln([[x,y],[X,Y]],ink,4);wing(X,Y,a);if(both)wing(x,y,a+Math.PI);};
 switch(id.slice(5)){
 case 'rectangle':box(-54,-33,108,66);break;case 'ellipse':ell(0,0,55,33,ink,true);break;case 'triangle':add('triangle','Треугольник',[[-52,-43],[52,43]],ink,3,{fill:true});break;case 'diamond':ln([[0,-40],[54,0],[0,40],[-54,0],[0,-40]],ink,6,'Ромб');break;
 case 'hexagon':ln(Array.from({length:7},(_,i)=>[Math.cos(i*Math.PI/3)*53,Math.sin(i*Math.PI/3)*43]),ink,5,'Шестиугольник');break;case 'ring':ell(0,0,38,38,ink,false,10,'Кольцо');break;
 case 'line':ln([[-65,16],[65,-16]],ink,5);break;case 'double':arr(-69,14,69,-14,true);break;case 'elbow':ln([[-63,24],[-63,-24],[54,-24]],ink,4,'Колено');arr(0,-24,54,-24);break;case 'dashed':for(let i=0;i<5;i++)ln([[-65+i*29,12-i*5],[-50+i*29,9-i*5]],ink,5,'Штрих');break;
 case 'pin':ell(0,-8,24,24,ink,false,5);ln([[-20,7],[0,34],[20,7]],ink,5);ell(0,-8,6,6,tea,true);break;
 case 'bulb':ell(0,-7,22,22,ink,false,4);ln([[-12,12],[-9,24],[9,24],[12,12]],ink,4);ln([[-6,31],[6,31]],tea,4);for(let i=0;i<5;i++){const a=(205+i*32)*Math.PI/180;ln([[31*Math.cos(a),-7+31*Math.sin(a)],[39*Math.cos(a),-7+39*Math.sin(a)]],tea,3);}break;
 case 'check':ell(0,0,31,31,ink,true);ln([[-15,0],[-4,11],[17,-12]],ivory,5,'Галочка');break;
 case 'pointer':ell(-62,20,5,5,tea,true);ln([[-57,17],[-21,-17],[60,-17]],ink,3,'Полка выноски');break;case 'ordinal':ell(-30,0,22,22,ink,true);text(-42,6,'01',16,ivory);ln([[-4,0],[47,0]],tea,3);break;
 case 'brace':ln([[-65,-10],[-65,8],[65,8],[65,-10]],ink,4);ln([[0,8],[0,19]],ink,4);break;
 case 'round':photo('coffee',-60,-36,120,72,'round').roundness=.25;break;case 'circle':photo('portrait',-44,-44,88,88,'circle');break;
 case 'polaroid':box(-48,-53,96,106,'#ede7d4',true,'Паспарту');photo('camera',-41,-46,82,72);ln([[-33,39],[3,39]],tea,2);break;
 case 'triptych':for(const [i,p] of ['camera','portrait','coffee'].entries())photo(p,-76+i*52,-32,48,64);break;
 case 'duo':photo('coffee',-75,-40,91,80);photo('camera',21,-40,54,80);break;
 case 'roll':box(-90,-40,180,80,'#28332e',true,'Киноплёнка');for(let i=0;i<12;i++){box(-85+i*14.8,-36,6,4,ivory);box(-85+i*14.8,32,6,4,ivory);}for(const [i,p] of ['portrait','coffee','camera'].entries())photo(p,-84+57*i,-25,54,50);break;
 case 'rosette':ln(Array.from({length:151},(_,i)=>{const a=i/150*Math.PI*2,r=25+10*Math.cos(8*a);return [r*Math.cos(a),r*Math.sin(a)];}),ink,3,'Розетка');ell(0,0,7,7,tea,true);break;
 case 'hatch':for(let i=0;i<9;i++)ln([[-53+i*12,24],[-36+i*12,-24]],ink,3,'Штрих');break;
 case 'orbit':ell(0,0,60,23);ell(-17,0,8,8,tea,true);ell(44,-16,5,5,ink,true);break;
 case 'circuit':ln([[-67,0],[-67,-22],[67,-22],[67,22],[22,22]],ink,3,'Проводник');ln([[-67,0],[-67,22],[-22,22]],ink,3,'Проводник');box(-22,15,44,14,ink,false,'Резистор');break;
 }
 return data;
}
const ps02LeftState=Object.create(null),ps02RecentDisplays={},ps02ThumbMap=new Map();
const ps02Safe=s=>String(s??'').replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]));
const ps02GetState=id=>ps02LeftState[id]??=( {tab:PS02_LEFT_SECTIONS.find(x=>x.id===id)?.tabs[0]?.[0]||'all',q:'',scope:'all',scroll:{},cat:null,group:null,closed:{},shelf:null} );
const ps02Quick=[['select','Выбор','mouse-pointer','select-tool'],['hand','Рука','hand','hand-tool'],['brush','Кисть','brush','brush-tool'],['picker','Пипетка','pipette','picker-start'],['text','Текст','type','add-text'],['image','Изображение','image','insert-image']];
function ps02Rail(){
 const q=ps02Quick.map(([id,n,icon,action])=>'<button type="button" class="ps02-quick-tool" data-qo-command="tool" data-action="photo-'+action+'" data-ps02-track="tool" data-ps02-key="'+id+'" data-ps02-label="'+n+'" aria-label="'+n+'" title="'+n+'" '+(['select','hand','brush','picker'].includes(id)?'aria-pressed="'+(qoPhotoTool===id)+'"':'')+'>'+qoWorkIcon(icon,16)+'</button>').join('');
 return '<div class="ps02-quick" role="toolbar" aria-label="Быстрые инструменты">'+q+'</div><button type="button" data-qo-command="tool" data-ps02-pins aria-label="Закреплённое из всех разделов" title="Закреплённое" class="ps02-pins">'+qoWorkIcon('star',15)+'<span>Избранное</span></button>'+PS02_LEFT_SECTIONS.map(x=>qoPhotoSideButton(x.id,x.icon,x.label)).join('');
}
function ps02Favorite(type,id){return typeof psLibHas==='function'&&psLibHas(type,id);}
function ps02Items(view,type){return typeof psLibItems==='function'?psLibItems(view,type):[];}
const ps02Row=(type,id,title,attrs,art='',extra={})=>({type,id,title,attrs,art,...extra});
const ps02Attr=(data,v)=>' '+data+'="'+ps02Safe(v)+'" ';
const ps02Action=(id,n,icon,action,attrs='',details={})=>ps02Row('tool',id,n,ps02Attr('data-action','photo-'+action)+attrs,qoWorkIcon(icon||'plus',20),{row:true,...details});
const ps02Cmd=(id,n,cmd,icon='plus',extra={})=>ps02Row('tool',id,n,ps02Attr('data-ps02-command',cmd),qoWorkIcon(icon,20),{row:true,...extra});
const ps02LibCmd=(id,n,cmd)=>ps02Row('tool',id,n,ps02Attr('data-ps-libcmd',cmd),qoWorkIcon('folder-open',18),{row:true});
function ps02Card(r){
 if(r.type==='template'&&(r.detail||r.id?.startsWith('u-'))){
  const id=ps02Safe(r.id),name=ps02Safe(r.title),fav=ps02Favorite('template',r.id),art=r.detail?ps03ImmediateThumb(r.id)+r.art:r.art;
  return '<article class="ps02-card ps03-template-card ps04-library-template" data-ps02-card="'+id+'" style="--ps03-template-ratio:'+Number(r.ratio||1.3)+'"><button class="ps02-insert" type="button" data-qo-command="launch" data-qo-lift="none" data-ps-template="'+id+'" data-ps03-detail="'+id+'" aria-label="Просмотр шаблона: '+name+'"><span class="ps02-sample" aria-hidden="true">'+art+'</span><span class="ps02-caption">'+name+'</span></button><button type="button" class="ps02-star" data-qo-command="mode" data-ps02-star="template" data-ps02-key="'+id+'" data-ps02-label="'+name+'" aria-pressed="'+fav+'" aria-label="'+(fav?'Убрать из избранного: ':'В избранное: ')+name+'">'+qoWorkIcon('star',15)+'</button><button type="button" class="ps04-side-menu" data-ps04-menu="'+id+'" data-qo-command="command" aria-haspopup="dialog" aria-label="Действия: '+name+'">'+qoWorkIcon('ellipsis',15)+'</button></article>';
 }
 const s=ps02Safe,pinned=ps02Favorite(r.type,r.id),lab=s(r.title),detail=r.type==='template'&&r.detail?'<button type="button" class="ps03-sidebar-detail" data-qo-command="command" data-ps03-detail="'+s(r.id)+'" aria-label="Рассмотреть: '+lab+'">Рассмотреть '+qoWorkIcon('arrow-right',12)+'</button>':'',track=ps02Attr('data-ps02-track',r.type)+ps02Attr('data-ps02-key',r.id)+ps02Attr('data-ps02-label',r.title);
 return '<article class="ps02-card '+(r.row?'ps02-row ':'')+(r.wide?'ps02-wide ':'')+(detail?'ps03-template-card ':'')+'"'+(r.ratio?' style="--ps03-template-ratio:'+Number(r.ratio)+'"':'')+ps02Attr('data-ps02-card',r.id)+'><button type="button" class="ps02-insert" data-qo-command="command" data-qo-lift="none"'+track+' '+r.attrs+' aria-label="'+s(r.verb||r.title)+'" '+(r.disabled?'disabled title="'+s(r.reason||'Сначала выберите подходящий слой на холсте')+'"':'title="'+s(r.verb||r.title)+'"')+'><span class="ps02-sample" aria-hidden="true">'+r.art+'</span><span class="ps02-caption">'+lab+(r.note?'<small>'+s(r.note)+'</small>':'')+'</span></button><button type="button" class="ps02-star" data-qo-command="tool" data-ps02-star="'+s(r.type)+'"'+ps02Attr('data-ps02-key',r.id)+ps02Attr('data-ps02-label',r.title)+' aria-pressed="'+pinned+'" aria-label="'+(pinned?'Убрать из избранного: ':'В избранное: ')+lab+'" title="'+(pinned?'Убрать из избранного':'В избранное')+'">'+qoWorkIcon('star',13)+'</button>'+detail+'</article>';
}
const ps02ElementRow=e=>ps02Row(e.type,e.id,e.title,ps02Attr('data-ps-element',e.id)+' draggable="true"','<canvas width="156" height="76" data-ps02-element-thumb="'+e.id+'"></canvas>',{wide:e.group==='collage',verb:'Вставить: '+e.title});
const ps02LightEmpty=(s,why='')=>'<div class="ps02-empty"><b>'+ps02Safe(s)+'</b>'+(why?'<p>'+ps02Safe(why)+'</p>':'')+'</div>';
const ps02Note=s=>'<p class="ps02-note">'+ps02Safe(s)+'</p>';
const ps02Sec=(n,rows)=>({n,rows});
function ps02Editables(kind){const t=kind==='brush'?'brush':'text-style';return (typeof psLibStyles==='function'?psLibStyles(t):[]).map(x=>({...x.value,id:x.id,title:x.label}));}
function ps02SavedText(){return ps02Editables('text').map(x=>ps02Row('text-style',x.id,x.title,ps02Attr('data-ps02-command','style:'+x.id),'<b class="ps02-type-mark">Aa</b>',{row:true,note:x.font}));}
const ps02Brushes=[{id:'pencil',title:'Карандаш',size:3,opacity:1},{id:'fine',title:'Лайнер',size:6,opacity:1},{id:'marker',title:'Маркер',size:22,opacity:.38},{id:'flat',title:'Плакатная кисть',size:34,opacity:1}];
function ps02BrushRow(x){const t=Math.min(15,Math.max(1.3,Number(x.size)*.4)),c=/^#[\da-f]{6}$/i.test(x.color||'')?x.color:'#286452';return ps02Row('brush',x.id,x.title,ps02Attr('data-ps02-command','brush:'+x.id),'<svg viewBox="0 0 124 40" aria-hidden="true"><path d="M8 28 C31 31 32 5 61 14 S94 29 116 11" fill="none" stroke="'+c+'" stroke-width="'+t+'" opacity="'+Number(x.opacity)+'" stroke-linecap="round"/></svg>');}
function ps02TemplateRows(rows){return rows.map(r=>ps02Row('template',r.id,r.title,ps02Attr('data-ps-template',r.id),'<canvas width="180" height="88" data-ps-preview="'+ps02Safe(r.id)+'"></canvas>',{note:r.format,wide:r.width/r.height>=1.35,ratio:r.width/r.height,detail:true}));}
function ps02PersonalCards(kind){return (typeof psLibRows==='function'?psLibRows(kind):[]).map(r=>ps02Row('template',r.id,r.title,'data-ps-libcmd="open"'+ps02Attr('data-ps-libid',r.id),r.preview&&/^data:image\/(?:webp|png|jpeg);base64,/.test(r.preview)?'<img alt="" src="'+ps02Safe(r.preview)+'">':qoWorkIcon('layout-template',25),{wide:true,note:r.kind==='group'?'Группа объектов':r.kind==='project'?'Проект':'Страница'}));}
function ps02PanelData(id,tab,s,legacy){
 const o=qoPhotoObject(),img=o?.tool==='image'&&!o.locked,txt=o?.tool==='text'&&!o.locked, d={sets:[],lead:'',tail:''},set=(n,r)=>d.sets.push(ps02Sec(n,r)),tool=ps02Cmd,lc=ps02LibCmd;
 const inx=()=>ps02Action('image','Добавить фото слоем','image','insert-image'),custom=()=>ps02Cmd('custom-fonts','Подключить шрифт','to:uploads:fonts','type');
 const noImg=()=>{if(!img)d.lead=ps02Note('Выберите незаблокированный фотослой на холсте.');};
 if(id==='elements'){
  const group=g=>PS02_ELEMENTS.filter(e=>e.group===g).map(ps02ElementRow);
  if(tab==='all'){const feature=['arrow','arc','target','balloon','tile-circle','tile-rosette','collage'];set('Под рукой',feature.map(i=>ps02ElementRow(PS02_ELEMENTS.find(e=>e.id===i))));for(const [g,n] of ps02Units)set(n,group(g).filter(x=>!feature.includes(x.id)));const mine=ps02PersonalCards('group');if(mine.length)set('Мои элементы',mine);}
  else set('',group(tab));return d;
 }
 if(id==='templates'){
  const base=psTemplateCatalog();if(tab==='mine'){set('Сохранить заготовку',[lc('store-page','Текущая страница','save-page'),lc('store-work','Весь проект','save-project'),lc('store-group','Выделенная группа','save-group')]);set('Моя библиотека',ps02PersonalCards());d.tail='<button type="button" data-qo-command="command" data-ps-libcmd="mine">Управление шаблонами</button>';}
  else if(tab==='last'){const order=ps02Items('recent','template').map(x=>x.id);set('',ps02TemplateRows(base).concat(ps02PersonalCards()).filter(x=>order.includes(x.id)).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)));}
  else {const k=tab==='tasks'?'category':'format';for(const val of new Set(base.map(r=>r[k])))set(val,ps02TemplateRows(base.filter(r=>r[k]===val)));}return d;
 }
 if(id==='text'||id==='styles'&&tab==='typography'){if(id==='styles'){set('',[tool('type-shelf','Пары шрифтов','to:text:pairs','type'),tool('comp-shelf','Текстовые композиции','to:text:compositions','type'),tool('mytype-shelf','Мои стили текста','to:text:mine','type')]);return d;}
 if(['fonts','pairs','compositions'].includes(tab)&&typeof ps02TypePanel==='function'){d.external=ps02TypePanel(tab,s.q,s.scope);return d;}
 if(tab==='mine'){set('Сохранение',[{...lc('save-text-style','Сохранить стиль надписи','save-text-style'),disabled:!txt}]);set('Личные стили',ps02SavedText());}
 else set('Добавить на холст',[[70,'Заголовок'],[38,'Подзаголовок'],[24,'Основной текст']].map(([size,n])=>ps02Action('text-'+size,n,'type','add-text',ps02Attr('data-size',size))));return d;}
 if(id==='photos'){
 if(tab==='add'){set('',[inx(),ps02Row('tool','replace','Заменить в рамке','data-ps-act="replace"',qoWorkIcon('image'),{row:true,disabled:!img}),ps02Row('tool','photo-doc','Открыть как фотопроект','data-ps-act="load"',qoWorkIcon('folder-open'),{row:true})]);}
 else if(tab==='preset'){noImg();set('Личная коллекция',[{...lc('save-look','Сохранить обработку','save-preset'),disabled:!img},...(typeof psLibStyles==='function'?psLibStyles('preset'):[]).map(x=>ps02Row('preset',x.id,x.label,ps02Attr('data-ps02-command','user-look:'+x.id),qoWorkIcon('image'),{row:true,disabled:!img}))]);set('Обработка кадра',PS_PHOTO_LOOKS.map(([n,v])=>ps02Row('preset',n,v,ps02Attr('data-ps02-command','look:'+n),qoWorkIcon('image',18),{row:true,disabled:!img})));}
 else {noImg();const m={crop:['Кадрировать на холсте','photo-crop-start','crop'],adjust:['Открыть коррекцию','section:basic','sliders-horizontal'],mask:['Локальная маска','section:ps-local','brush']}[tab];set('',[{...tool(m[1],m[0],m[1],m[2]),disabled:!img}]);}return d;}
 if(id==='drawing'){if(tab==='brush')set('',ps02Brushes.map(ps02BrushRow));if(tab==='eraser')set('',[tool('eraser','Ластик штрихов','eraser','eraser')]);if(tab==='eraser')d.lead=ps02Note('Коснитесь линии, нарисованной кистью. Один щелчок удаляет один незаблокированный штрих. Действие можно отменить.');
 if(tab==='picker')set('',[ps02Action('picker','Взять цвет с холста','pipette','picker-start')]);if(tab==='color') {set('',[tool('brush-color','Выбрать цвет кисти','brush-color','palette')]);d.tail='<input type="color" data-ps02-color aria-label="Свой цвет кисти" value="'+ps02Safe(qoPhotoColor)+'">';}if(tab==='mine'){set('Сохранить',[tool('save-brush','Сохранить текущую кисть','save-brush','save')]);set('Мои кисти',ps02Editables('brush').map(ps02BrushRow));}return d;}
 if(id==='background'){const cls=x=>['transparent','solid'].includes(x.kind)?'color':['radial','linear'].includes(x.kind)?'gradient':x.photoKey||x.kind==='photo'?'photo':['paper','grain','noise','fabric','brush','cloud','fiber'].includes(x.kind)?'texture':'geometry';
 set('',PS_BACKGROUNDS.filter(x=>cls(x)===tab).map(x=>ps02Row('background',x.id,x.title,ps02Attr('data-ps-background',x.id),'<canvas width="128" height="62" data-ps-bg-thumb="'+x.id+'"></canvas>')));if(tab==='color')d.tail='<label class="ps02-field">Свой цвет <input type="color" id="qs-background-color" value="'+ps02Safe(qoPhotoBG)+'"></label>';return d;}
 if(id==='styles'){let p=qoPsPalettes();if(tab==='mine'){p=qoPsBrands();set('Сохранение',[ps02Row('tool','save-palette','Сохранить текущую палитру','data-ps-act="store-brand"',qoWorkIcon('save'),{row:true})]);}set('Палитры',p.map(x=>ps02Row('palette',x.id,x.title,ps02Attr('data-ps-palette',x.id),'<i class="ps02-chips">'+['paper','ink','accent','surface'].map(k=>'<b style="background:'+ps02Safe(x[k])+'"></b>').join('')+'</i>')));d.lead='<label class="ps02-field">Применять к<select id="ps-style-scope"><option value="all">Странице</option><option value="selection">Выделению</option></select></label>';return d;}
 if(id==='science'){if(tab==='vector'||tab==='construction'){d.lead='<div class="qs-dual"><label>ΔX, px<input id="qs-vector-dx" type="number" step="any" value="'+Math.round(qoPhotoCanvasW*.3)+'"></label><label>ΔY, px<input id="qs-vector-dy" type="number" step="any" value="'+Math.round(qoPhotoCanvasH*.25)+'"></label></div>';set('',[['vector','Вектор'],['components','Вектор с проекциями'],...(tab==='construction'?[['right-angle','Прямой угол'],['axes','Оси координат']]:[])].map(([k,n])=>ps02Action('science-'+k,n,'chart-line','construct',ps02Attr('data-kind',k))));}else if(tab==='axes')set('',PS02_ELEMENTS.filter(x=>['axes','ticks'].includes(x.id)).map(ps02ElementRow));else {const a=tab==='formula'?['E = mc²','F = ma','p = mv','U = IR','A = Fs cos α']:['α','β','Δ','λ','µ','Ω','⌀','±'];set('Редактируемый текст',a.map(v=>ps02Row('element','symbol-'+v,v,ps02Attr('data-ps02-command','symbol:'+v),'<b class="ps02-type-mark">'+ps02Safe(v)+'</b>')));}return d;}
 if(id==='uploads'){if(tab==='fonts'&&typeof ps02TypePanel==='function'){d.external=ps02TypePanel('import',s.q,s.scope);return d;}if(tab==='photos'||tab==='recent'){if(tab==='photos')set('',[inx()]);let layers=qoPhotoStrokes.filter(x=>x.tool==='image'&&!x.hidden);if(tab==='recent')layers=layers.slice().reverse().slice(0,12);set('Изображения этой страницы',layers.map(x=>ps02Row('tool','uploaded-'+x.id,x.name||'Изображение',ps02Attr('data-ps02-command','find-layer:'+x.id),'<canvas width="144" height="74" data-ps02-upload-thumb="'+ps02Safe(x.id)+'"></canvas>',{verb:'Выделить фотослой',note:'Перейти к слою'})));}else set('',[lc('import-asset','Импорт шаблона','import-template'),lc('import-profile','Импорт личной библиотеки','import-profile'),lc('export-profile','Экспорт личной библиотеки','export-profile'),custom()]);return d;}
 return d;
}
const ps02ScopeNames={all:'Все',favorites:'Избранное',recent:'Недавние'};
const ps02SelSafe=v=>CSS.escape(String(v));
function ps02Results(id,s,legacy){
 if(id==='elements')return ps03ElementsResults(s);
 const d=ps02PanelData(id,s.tab,s,legacy),term=s.q.trim().toLocaleLowerCase('ru'),recent=ps02Items('recent'),rank=r=>recent.findIndex(x=>x.id===r.id&&x.type===r.type);
 if(d.external!==undefined)return d.external;let out=d.lead||'',count=0;
 for(const set of d.sets){if(s.shelf&&s.shelf!==set.n)continue;let rows=set.rows.filter(r=>(!term||(r.title+' '+(r.note||'')+' '+set.n).toLocaleLowerCase('ru').includes(term))&&(s.scope==='all'||(s.scope==='favorites'?ps02Favorite(r.type,r.id):rank(r)>=0)));
 if(s.scope==='recent')rows.sort((a,b)=>rank(a)-rank(b));if(!rows.length)continue;count+=rows.length;const rich=id==='templates'&&set.n&&s.scope==='all'&&!term&&rows.length>3;out+='<section class="ps02-shelf">'+(set.n?'<h5>'+ps02Safe(set.n)+'</h5>':'')+(rich&&!s.shelf?'<button type="button" class="ps03-show-all" data-qo-command="command" data-ps03-shelf-all="'+ps02Safe(set.n)+'">Показать все · '+rows.length+'</button>':'')+'<div class="ps02-grid">'+(rich&&!s.shelf?rows.slice(0,3):rows).map(ps02Card).join('')+'</div></section>';}
 if(!count)out+=s.scope==='favorites'?ps02LightEmpty('Пока нет избранного','Отметьте звезду у нужного инструмента или материала.'):s.scope==='recent'?ps02LightEmpty('Ещё не использовано','Здесь появятся выбранные инструменты и материалы.'):term?ps02LightEmpty('Ничего не найдено','Измените запрос или выберите другую группу.'):ps02LightEmpty('Коллекция пока пуста');return out+(s.scope==='all'&&!term?d.tail||'':'');
}
function ps02LeftPanel(legacy){
 const group=PS02_LEFT_SECTIONS.find(x=>x.id===qoPhotoSidebar);if(!group)return legacy;const s=ps02GetState(group.id);
 if(group.id==='elements')return '<div class="ps02-lib ps03-elements" data-ps02-section="elements">'+ps03ElementsMarkup(s)+'</div>';
 return '<div class="ps02-lib" data-ps02-section="'+group.id+'"><div class="ps02-query"><span>'+qoWorkIcon('search',15)+'</span><input type="search" data-ps02-search aria-label="Поиск: '+group.label+'" value="'+ps02Safe(s.q)+'" placeholder="Поиск в разделе"></div><div class="ps02-scopes" role="group" aria-label="Показать">'+Object.entries(ps02ScopeNames).map(([v,n])=>'<button type="button" data-qo-command="mode" data-ps02-scope="'+v+'" aria-pressed="'+(s.scope===v)+'">'+n+'</button>').join('')+'</div><label class="ps02-group"><span>Группа</span><select data-ps02-tab aria-label="Группа: '+group.label+'">'+group.tabs.map(([v,n])=>'<option value="'+v+'" '+(v===s.tab?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+(s.shelf?'<button type="button" data-qo-command="command" class="ps03-back" data-ps03-shelf-back>← '+ps02Safe(s.shelf)+'</button>':'')+'<div class="ps02-results">'+ps02Results(group.id,s,legacy)+'</div></div>';
}
export function ps02LeftOpen(cat,tab,query){
 const g=PS02_LEFT_SECTIONS.find(x=>x.id===cat);if(!g)return false;const s=ps02GetState(cat);if(tab&&(g.tabs.some(a=>a[0]===tab)||cat==='elements'&&ps03Categories.some(x=>x[0]===tab))){s.tab=tab;s.shelf=null;if(cat==='elements'){s.cat=tab==='all'?null:tab==='line'?'fig':tab;s.group=null;}}if(query!==undefined)s.q=String(query);qoPhotoSidebar=cat;qoPhotoLeftOpen=true;if(innerWidth<=1100)qoPhotoRightOpen=false;qoPhotoSyncPanels(true);return true;
}
function ps02Redraw(focus='',restore=false){const node=document.querySelector('.ps02-lib');if(!node)return;const id=node.dataset.ps02Section,s=ps02GetState(id),box=node.parentElement,top=box.scrollTop;node.outerHTML=ps02LeftPanel('');box.scrollTop=restore?(s.scroll[ps03ScrollKey(id,s)]||0):top;if(typeof qoPsAfterRender==='function')qoPsAfterRender();else ps02After();if(focus)box.querySelector(focus)?.focus({preventScroll:true});}
async function ps02NativeThumb(id){
 if(ps02ThumbMap.has(id))return ps02ThumbMap.get(id);
 const job=(async()=>{const p={width:640,height:420,bg:'#fff',transparent:true,strokes:ps02MakeElement(id,640,420)};if(!p.strokes.length)throw Error('Элемент отсутствует: '+id);const src=await psRenderPage(p,{width:640,height:420}),d=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,640,420).data;let x0=640,y0=420,x1=-1,y1=-1;for(let j=0;j<420;j++)for(let i=0;i<640;i++)if(d[(j*640+i)*4+3]>16){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j;}if(x1<x0)throw Error('Пустой образец: '+id);const out=document.createElement('canvas'),sw=x1-x0+5,sh=y1-y0+5;out.width=180;out.height=136;const factor=Math.min(158/sw,113/sh);out.getContext('2d').drawImage(src,x0-2,y0-2,sw,sh,(out.width-sw*factor)/2,(out.height-sh*factor)/2,sw*factor,sh*factor);return out;})();ps02ThumbMap.set(id,job);job.catch(()=>ps02ThumbMap.delete(id));return job;
}
let ps02Observer=null,ps02Mounted=false;
function ps02After(){
 if(typeof document==='undefined'||!document.querySelector('.ps02-lib'))return;if(!ps02Mounted){ps02Mounted=true;ps02Install();}
 if(!ps02Observer)ps02Observer=new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;const c=e.target;ps02Observer.unobserve(c);if(!c.isConnected)continue;ps02NativeThumb(c.dataset.ps02ElementThumb).then(art=>{if(c.isConnected){c.width=art.width;c.height=art.height;c.getContext('2d').drawImage(art,0,0);c.dataset.ps02Ready='true';if(c.dataset.ps02ElementThumb.startsWith('shape-')&&c.closest('.ps02-sample')){c.closest('.ps02-sample').style.setProperty('--ps04-ink-mask','url("'+art.toDataURL('image/png')+'")');c.closest('.ps02-sample').dataset.ps04Ink='';}}}).catch(err=>{c.setAttribute('aria-label',err.message);c.closest('article')?.setAttribute('data-art-error','1');});}},{rootMargin:'90px'});
 for(const c of document.querySelectorAll('canvas[data-ps02-element-thumb]:not([data-ps02-observed])')){c.dataset.ps02Observed='1';ps02Observer.observe(c);}
 for(const c of document.querySelectorAll('canvas[data-ps02-upload-thumb]:not([data-ps02-observed])')){c.dataset.ps02Observed='1';const o=qoPhotoStrokes.find(o=>o.id===c.dataset.ps02UploadThumb&&o.tool==='image');if(!o?.src)continue;const img=qoPhotoImages.get(o.src)||new Image();if(!img.src)img.src=o.src;const draw=()=>{if(!c.isConnected||!img.naturalWidth)return;const f=Math.min(c.width/img.naturalWidth,c.height/img.naturalHeight),w=img.naturalWidth*f,h=img.naturalHeight*f;c.getContext('2d').drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);};if(img.complete)draw();else img.addEventListener('load',draw,{once:true});}
 const el=document.querySelector('.ps02-lib'),side=el.closest('.qs-sidebar');if(side&&!side.querySelector('[data-ps03-resize]')){const h=document.createElement('span');h.dataset.ps03Resize='';h.setAttribute('role','separator');h.tabIndex=0;h.setAttribute('aria-label','Ширина левой панели');h.setAttribute('aria-orientation','vertical');h.setAttribute('aria-valuemin','160');h.setAttribute('aria-valuemax','420');h.setAttribute('aria-valuenow',String(side.offsetWidth||300));side.append(h);}const sc=el.closest('.qs-sidebar-scroll'),s=ps02GetState(el.dataset.ps02Section);if(sc&&!sc.dataset.ps02Restore){sc.dataset.ps02Restore='1';sc.scrollTop=s.scroll[ps03ScrollKey(el.dataset.ps02Section,s)]||0;}
}
async function ps02Run(cmd){
 if(cmd.startsWith('to:')){const [,cat,tab]=cmd.split(':');ps02LeftOpen(cat,tab);return;}
 if(cmd==='brush-color'){document.querySelector('[data-ps02-color]')?.click();return;}
 if(cmd==='eraser'){qoPhotoTool='eraser';qoPhotoSetSelection([]);render();return;}
 if(cmd.startsWith('brush:')){const b=ps02Brushes.concat(ps02Editables('brush')).find(x=>x.id===cmd.slice(6));if(!b)return;qoPhotoTool='brush';qoPhotoSize=Math.max(1,Math.min(200,+b.size||3));qoPhotoBrushOpacity=Math.max(0,Math.min(1,Number(b.opacity)));if(/^#[\da-f]{6}$/i.test(b.color||''))qoPhotoColor=b.color;qoPhotoSetSelection([]);render();return;}
 if(cmd==='save-brush'){const r=await qoPsModal('Сохранить кисть','<label>Название<input name="title" maxlength="70" required placeholder="Например, эскизный карандаш"></label>',[['cancel','Отмена'],['ok','Сохранить']]);if(r.id==='ok'&&r.values.title.trim()){psLibSaveStyle('brush',r.values.title.trim(),{color:qoPhotoColor,size:qoPhotoSize,opacity:qoPhotoBrushOpacity});ps02Redraw();}return;}
 if(cmd.startsWith('style:')||cmd.startsWith('user-look:')){return psLibApplyStyle(cmd.startsWith('style:')?'text-style':'preset',cmd.slice(cmd.indexOf(':')+1));}
 if(cmd.startsWith('find-layer:')){const id=cmd.slice(11);if(qoPhotoStrokes.some(x=>x.id===id)){qoPhotoSetSelection([id]);qoPhotoTool='select';render();}return;}
 if(cmd.startsWith('symbol:')){const text=cmd.slice(7);qoPhotoAdd('text',{size:40,text});return;}
 const o=qoPhotoObject();if(!o||o.tool!=='image'||o.locked)return status('Сначала выделите незаблокированный фотослой');
 if(cmd==='photo-crop-start'){qoPhotoStartCrop();return;}
 if(cmd.startsWith('look:')){const id=cmd.slice(5);qoPhotoSnapshot();o.photoLook={id,intensity:100};o.adjust={...psPhotoNeutral,...psLookAdjust(id,100)};qoPhotoRefresh();return;}
 if(cmd.startsWith('section:')){const id=cmd.slice(8);qoPhotoRightOpen=true;qoPhotoOpenSections.add(id);if(typeof ps02OpenPhotoProperties==='function'){ps02OpenPhotoProperties(id);}else{qoPhotoSyncPanels();const ins=document.querySelector('.qs-inspector');if(!ins)return;for(const p of ins.querySelectorAll('[data-photo-section]'))if(p.dataset.photoSection===id){let a=p;while(a&&a!==ins){if(a.tagName==='DETAILS')a.open=true;a=a.parentElement;}p.scrollIntoView({block:'nearest'});p.querySelector('summary')?.focus();}}}
}
function ps02EraserHit(pos){
 for(let i=qoPhotoStrokes.length-1;i>=0;i--){const o=qoPhotoStrokes[i];if(o.tool!=='brush'||o.hidden||o.locked||!o.points?.length)continue;const b=qoPhotoBounds(o),p=rotatePoint(pos,[b.x+b.w/2,b.y+b.h/2],-(o.rotation||0)),r=Math.max(4/Math.max(.05,qoPhotoZoom),Number(o.size)/2||2);
 for(let j=0;j<o.points.length;j++){const a=o.points[Math.max(j-1,0)],z=o.points[j],dx=z[0]-a[0],dy=z[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)<=r)return o;}}return null;
}
function ps02FindPinned(r){
 const shape=PS03_SHAPES.find(e=>e.id===r.id&&r.type==='element');if(shape)return ['elements','fig'];const e=PS02_ELEMENTS.find(e=>e.id===r.id&&e.type===r.type);if(e){const cat=ps03Categories.find(([id])=>ps03LegacyRows(id).some(x=>x.id===e.id))?.[0]||e.group;return ['elements',cat];}
 const map={font:['text','fonts'],pair:['text','pairs'],composition:['text','compositions'],'text-style':['text','mine'],template:['templates',psTemplateCatalog().some(x=>x.id===r.id)?'tasks':'mine'],palette:['styles','palette'],brush:['drawing',ps02Brushes.some(x=>x.id===r.id)?'brush':'mine'],preset:['photos','preset']};if(map[r.type])return map[r.type];
 for(const c of PS02_LEFT_SECTIONS)for(const [tab] of c.tabs){if(['fonts','pairs','compositions','last'].includes(tab)||c.id==='uploads'&&tab==='fonts')continue;const k=ps02PanelData(c.id,tab,{q:'',scope:'all'},'');if(k.sets.some(s=>s.rows.some(x=>x.type===r.type&&x.id===r.id)))return [c.id,tab];}return null;
}
function ps02Pins(){
 let dialog=document.querySelector('dialog.ps02-pinned');if(!dialog){dialog=document.createElement('dialog');dialog.className='ps-dialog ps02-pinned';dialog.setAttribute('aria-label','Закреплённое');document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();}
 const arr=ps02Items('favorites');dialog.innerHTML='<header><small>ЛИЧНАЯ БИБЛИОТЕКА</small><h2>Закреплённое</h2></header><div class="ps02-pin-list">'+(arr.length?arr.map((r,i)=>'<div><button type="button" data-qo-command="tool" data-ps02-go="'+i+'">'+ps02Safe(r.label||r.id)+'</button><button type="button" data-qo-command="tool" data-ps02-move="'+i+'" data-delta="-1" aria-label="Выше: '+ps02Safe(r.label||r.id)+'" '+(!i?'disabled':'')+'>↑</button><button type="button" data-qo-command="tool" data-ps02-move="'+i+'" data-delta="1" aria-label="Ниже: '+ps02Safe(r.label||r.id)+'" '+(i===arr.length-1?'disabled':'')+'>↓</button><button type="button" data-qo-command="tool" data-ps02-unpin="'+i+'" aria-label="Открепить: '+ps02Safe(r.label||r.id)+'">×</button></div>').join(''):ps02LightEmpty('Полка пока пуста','Отметьте звездой материал или инструмент в любой категории.'))+'</div><details class="ps02-pin-tools"><summary>Быстрые инструменты</summary>'+ps02Quick.map(([id,n,icon])=>'<button type="button" data-qo-command="tool" data-ps02-pin-quick="'+id+'" aria-pressed="'+ps02Favorite('tool',id)+'" aria-label="'+(ps02Favorite('tool',id)?'Открепить: ':'Закрепить: ')+n+'">'+qoWorkIcon(icon,14)+' '+n+' '+qoWorkIcon('star',13)+'</button>').join('')+'</details><form method="dialog"><button data-qo-command="command">Закрыть</button></form>';
 dialog.onclick=ev=>{const el=ev.target.closest('button');if(!el)return;try{if(el.hasAttribute('data-ps02-pin-quick')){const q=ps02Quick.find(v=>v[0]===el.dataset.ps02PinQuick);if(q)psLibStar('tool',q[0],q[1]);ps02Pins();dialog.querySelector('.ps02-pin-tools').open=true;dialog.querySelector('[data-ps02-pin-quick="'+ps02SelSafe(q[0])+'"]')?.focus();return;}if(el.hasAttribute('data-ps02-move')){const r=arr[+el.dataset.ps02Move],delta=+el.dataset.delta;psLibMove(r.type,r.id,delta);ps02Pins();dialog.querySelector('[data-ps02-go="'+(+el.dataset.ps02Move+delta)+'"]')?.focus();return;}
 if(el.hasAttribute('data-ps02-unpin')){const r=arr[+el.dataset.ps02Unpin];psLibStar(r.type,r.id,r.label);ps02Pins();ps02Redraw();return;}
 if(el.hasAttribute('data-ps02-go')){const r=arr[+el.dataset.ps02Go],pair=ps02FindPinned(r);if(!pair){const quick=ps02Quick.find(v=>v[0]===r.id&&r.type==='tool');if(quick){dialog.close();document.querySelector('.ps02-quick-tool[data-ps02-key="'+ps02SelSafe(r.id)+'"]')?.click();return;}status('Ресурс сейчас недоступен. Его можно открепить здесь.',true);return;}dialog.close();const s=ps02GetState(pair[0]);s.scope='all';ps02LeftOpen(...pair,r.label||'');}}
 catch(err){status(err.message,true);}};
}
function ps02Install(){
 ps03InstallEvents();
 document.addEventListener('scroll',ev=>{const sc=ev.target;if(!sc?.matches?.('.qs-sidebar-scroll'))return;const el=sc.querySelector('.ps02-lib');if(!el)return;const s=ps02GetState(el.dataset.ps02Section);s.scroll[ps03ScrollKey(el.dataset.ps02Section,s)]=sc.scrollTop;},true);
 document.addEventListener('click',ev=>{const t=ev.target.closest?.('button');if(!t||t.disabled||!t.closest('.qs-sidebar,.qs-nav'))return;
 try{const id=qoPhotoSidebar,s=ps02GetState(id);
 if(t.hasAttribute('data-ps02-pins')){ps02Pins();return;}if(t.hasAttribute('data-ps02-star')){ev.stopImmediatePropagation();psLibStar(t.dataset.ps02Star,t.dataset.ps02Key,t.dataset.ps02Label);const key=t.dataset.ps02Key;ps02Redraw('[data-ps02-star][data-ps02-key="'+ps02SelSafe(key)+'"]');return;}
 if(t.hasAttribute('data-ps02-scope')){s.scope=t.dataset.ps02Scope;ps02Redraw('[data-ps02-scope="'+s.scope+'"]');return;}
 if(t.hasAttribute('data-ps02-track')&&typeof psLibTouch==='function'){psLibTouch(t.dataset.ps02Track,t.dataset.ps02Key,t.dataset.ps02Label);}
 if(t.hasAttribute('data-ps02-command')){ev.stopImmediatePropagation();ps02Run(t.dataset.ps02Command).catch(err=>status(err.message,true));}}
 catch(err){status(err.message,true);}
 },true);
 document.addEventListener('change',ev=>{const t=ev.target,root=t.closest?.('.ps02-lib');if(!root)return;const s=ps02GetState(root.dataset.ps02Section);if(t.hasAttribute('data-ps02-tab')){s.tab=t.value;s.shelf=null;ps02Redraw('[data-ps02-tab]');const sc=document.querySelector('.qs-sidebar-scroll');if(sc)sc.scrollTop=s.scroll[s.tab]||0;}
 if(t.hasAttribute('data-ps02-color')&&/^#[a-f0-9]{6}$/i.test(t.value)){qoPhotoColor=t.value;qoPhotoTool='brush';qoPhotoSetSelection([]);render();}});
 document.addEventListener('input',ev=>{const t=ev.target;if(!t.matches?.('[data-ps02-search]'))return;const root=t.closest('.ps02-lib'),id=root.dataset.ps02Section,s=ps02GetState(id);s.q=t.value;root.querySelector('.ps02-results').innerHTML=ps02Results(id,s,'');ps02After();if(typeof qoPsAfterRender==='function')qoPsAfterRender();});
 document.addEventListener('pointerdown',ev=>{if(qoPhotoTool!=='eraser'||ev.target.id!=='qo-photo-canvas'||ev.button!==0)return;ev.preventDefault();ev.stopImmediatePropagation();const o=ps02EraserHit(qoPhotoCoords(ev));if(!o)return;qoPhotoSnapshot();qoPhotoStrokes=qoPhotoStrokes.filter(x=>x.id!==o.id);qoPhotoSetSelection([]);qoPhotoRefresh();},true);
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&qoPhotoTool==='eraser'&&document.querySelector('#qo-photo-canvas')&&!document.querySelector('dialog[open]')){qoPhotoTool='select';render();}});
}


/** PS03: navigable shelves, independent node state, original IDs retained. */
const ps03Categories=[
 ['fig','Фигуры','shapes'],['graphic','Графика','brush'],['frame','Рамки','image'],
 ['collage','Коллажи и сетки','grid-2x2'],['icon','Значки','star'],['label','Выноски','annotation-arrow'],
 ['decor','Декор','sun'],['scheme','Графики','chart-line'],['science','Научные обозначения','triangle'],['mine','Мои элементы','folder-open']
];
const ps03CategoryLabel=id=>ps03Categories.find(x=>x[0]===id)?.[1]||'Элементы';
const ps03GroupLabel=id=>PS03_SHAPE_GROUPS.find(x=>x[0]===id)?.[1]||'Классические фигуры';
const ps03ShapeItem=def=>({...def,groupName:ps03GroupLabel(def.group)});
function ps03LegacyRows(cat){
 const ids={fig:['tile-rectangle','tile-ellipse','tile-triangle','tile-diamond','tile-hexagon','tile-ring','arrow','tile-line','tile-double','tile-elbow','tile-dashed'],
 graphic:['wave','pulse','tile-rosette'],frame:PS02_ELEMENTS.filter(e=>e.group==='frame').map(e=>e.id),
 collage:PS02_ELEMENTS.filter(e=>e.group==='collage').map(e=>e.id),icon:PS02_ELEMENTS.filter(e=>e.group==='icon').map(e=>e.id),
 label:PS02_ELEMENTS.filter(e=>e.group==='label').map(e=>e.id),decor:['bracket','rounded','tile-hatch'],scheme:['axes','ticks'],science:['arc','tile-orbit','tile-circuit']}[cat]||[];
 return ids.map(id=>PS02_ELEMENTS.find(e=>e.id===id)).filter(Boolean).map(ps02ElementRow);
}
function ps03CategoryRows(cat){return cat==='fig'?[...PS03_SHAPES.map(s=>ps02ElementRow(ps03ShapeItem(s))),...ps03LegacyRows(cat)]:cat==='mine'?ps02PersonalCards('group'):ps03LegacyRows(cat);}
function ps03AllRows(){return ps03Categories.flatMap(([id])=>ps03CategoryRows(id));}
function ps03FoldText(t){return String(t??'').toLocaleLowerCase('ru').replace(/ё/g,'е');}
function ps03Matches(r,q,heading=''){
 const spec=PS03_SHAPES.find(s=>s.id===r.id),text=ps03FoldText([r.title,r.note,heading,spec?.search,spec?.id==='shape-star-5'?'пентаграмма пятиконечная':null,spec&&ps03GroupLabel(spec.group)].filter(Boolean).join(' '));
 return ps03FoldText(q).trim().split(/\s+/).every(word=>text.includes(word));
}
function ps03FilterRows(rows,s,heading=''){
 const recent=ps02Items('recent'),rank=r=>recent.findIndex(x=>x.type===r.type&&x.id===r.id);
 let result=rows.filter(r=>ps03Matches(r,s.q,heading)&&(s.scope==='all'||(s.scope==='favorites'?ps02Favorite(r.type,r.id):rank(r)>=0)));
 if(s.scope==='recent')result.sort((a,b)=>rank(a)-rank(b));return result;
}
const ps03Path=s=>s.cat?('cat:'+s.cat+(s.group?'/'+s.group:'')):'root';
function ps03ScrollKey(id,s){return id==='elements'?ps03Path(s):s.tab+(s.shelf?'/'+s.shelf:'');}
function ps03SaveScroll(id,s){const sc=document.querySelector('.qs-sidebar-scroll');if(sc)s.scroll[ps03ScrollKey(id,s)]=sc.scrollTop;}
function ps03NavButton(target,title,icon,count){
 const specimen={fig:['shape-ellipse','shape-triangle','shape-round'],graphic:['wave','tile-rosette'],frame:['tile-polaroid','tile-circle'],collage:['tile-triptych','tile-roll'],icon:['tile-bulb','target'],label:['balloon','tile-ordinal'],decor:['tile-hatch','bracket'],scheme:['axes','pulse'],science:['tile-orbit','tile-circuit']}[target];
 const art=specimen?specimen.map(id=>'<canvas aria-hidden="true" width="100" height="80" data-ps02-element-thumb="'+id+'"></canvas>').join(''):qoWorkIcon('folder-open',28);
 return '<button type="button" class="ps03-category" data-qo-command="launch" data-ps03-cat="'+ps02Safe(target)+'" aria-label="'+ps02Safe(title)+'">'+'<span class="ps04-category-art" aria-hidden="true">'+art+'</span><span class="ps04-category-name"><strong>'+ps02Safe(title)+'</strong></span>'+'</button>';
}
function ps03Grid(rows,compact=false){return '<div class="ps02-grid '+(compact?'ps03-preview-row':'ps03-full-grid')+'">'+rows.map(ps02Card).join('')+'</div>';}
function ps03Section(key,title,rows,s){
 const open=!s.closed?.[key],sequence={basic:['rect','ellipse','triangle','ring','heart'],lines:['line','dash','end-dot','elbow','double-end'],arrows:['arrow-filled','arrow-double','arrow-hook','arrow-fork','arrow-u'],polygons:['polygon-5','polygon-6','polygon-8','kite'],stars:['star-4','star-5','star-7','star-12'],flow:['flow-start','flow-process','flow-decision','flow-database','flow-document'],marks:['mark-brace','mark-dimension','mark-check','mark-infinity','mark-target']}[key]||[],priority=sequence.map(id=>rows.find(r=>r.id==='shape-'+id)).filter(Boolean),sample=[...new Set([...priority,...rows])].slice(0,5);
 return '<section class="ps03-shelf" data-ps03-group="'+ps02Safe(key)+'"><header class="ps03-shelf-head"><button type="button" data-qo-command="mode" data-ps03-collapse="'+ps02Safe(key)+'" aria-expanded="'+open+'" aria-controls="ps03-group-'+ps02Safe(key)+'">'+qoWorkIcon(open?'chevron-down':'chevron-right',14)+'<span>'+ps02Safe(title)+'</span><small>'+rows.length+'</small></button><button type="button" class="ps03-show-all" data-qo-command="command" data-ps03-all="'+ps02Safe(key)+'" aria-label="Показать все: '+ps02Safe(title)+'">Показать все</button></header><div id="ps03-group-'+ps02Safe(key)+'" '+(open?'':'hidden')+'>'+ps03Grid(sample,true)+'</div></section>';
}
function ps03ElementsResults(s){
 const q=s.q.trim(),path=s.cat,group=s.group;
 if(!path&&!q&&s.scope==='all'){
 const all=ps03AllRows(),recent=ps03FilterRows(all,{q:'',scope:'recent'}).slice(0,3),fav=ps03FilterRows(all,{q:'',scope:'favorites'}).slice(0,3);
 return (recent.length?'<section class="ps03-shelf"><header class="ps03-shelf-head"><b>Недавно использованные</b></header>'+ps03Grid(recent,true)+'</section>':'')+'<h4 class="ps03-heading">Просмотр категорий</h4><div class="ps03-categories">'+ps03Categories.map(([id,n,icon])=>ps03NavButton(id,n,icon,ps03CategoryRows(id).length)).join('')+'</div>'+(fav.length?'<section class="ps03-shelf"><header class="ps03-shelf-head"><b>Избранное</b></header>'+ps03Grid(fav,true)+'</section>':'');
 }
 const rows=path?ps03CategoryRows(path):ps03AllRows();
 const ret=ps03FilterRows(rows,s,path?ps03CategoryLabel(path):'');
 if(!ret.length)return ps02LightEmpty(q?'Ничего не найдено':s.scope==='favorites'?'Пока нет избранного':s.scope==='recent'?'Ещё не использовано':'Коллекция пока пуста',q?'Попробуйте другое название или синоним.':'Отметьте или добавьте материал, чтобы он появился в коллекции.');
 if(path==='fig'&&!q&&s.scope==='all'&&!group){
  return ['basic','lines','arrows','polygons','stars','flow','speech','marks'].map(id=>PS03_SHAPE_GROUPS.find(([k])=>k===id)).map(([id,n])=>ps03Section(id,n,ret.filter(r=>PS03_SHAPES.find(e=>e.id===r.id)?.group===id),s)).join('')+ps03Section('legacy','Классические фигуры',ret.filter(x=>!String(x.id).startsWith('shape-')),s);
 }
 if(path==='fig'&&group){
 const chosen=group==='legacy'?ret.filter(x=>!String(x.id).startsWith('shape-')):ret.filter(r=>PS03_SHAPES.find(e=>e.id===r.id)?.group===group);
 return '<p class="ps03-result-count">'+chosen.length+' образцов · '+ps02Safe(ps03GroupLabel(group))+'</p>'+ps03Grid(chosen);
 }
 return '<p class="ps03-result-count">'+ret.length+' образцов</p>'+ps03Grid(ret);
}
function ps03ElementsMarkup(s){
 const path=s.cat?'<button type="button" class="ps03-back" data-qo-command="command" data-ps03-back aria-label="Назад">'+qoWorkIcon('chevron-left',16)+'</button><div class="ps03-trail"><span>Элементы'+(s.group?' / '+ps02Safe(ps03CategoryLabel(s.cat)):'')+'</span><strong>'+ps02Safe(s.group?ps03GroupLabel(s.group):ps03CategoryLabel(s.cat))+'</strong></div>':'';
 return '<div class="ps03-lib-head">'+(path?'<div class="ps03-breadcrumb">'+path+'</div>':'')+'<div class="ps02-query"><span>'+qoWorkIcon('search',15)+'</span><input type="search" data-ps02-search aria-label="Поиск элементов" value="'+ps02Safe(s.q)+'" placeholder="Например, пентаграмма"></div><div class="ps02-scopes" role="group" aria-label="Показать">'+Object.entries(ps02ScopeNames).map(([v,n])=>'<button type="button" data-qo-command="mode" data-ps02-scope="'+v+'" aria-pressed="'+(s.scope===v)+'">'+n+'</button>').join('')+'</div></div><div class="ps02-results">'+ps03ElementsResults(s)+'</div>';
}
export function ps03InsertElement(id,position=null){
 const a=ps02MakeElement(id,qoPhotoCanvasW,qoPhotoCanvasH);if(!a.length)return false;
 if(qoPhotoStrokes.length+a.length>5000||qoPhotoStrokes.concat(a).reduce((sum,o)=>sum+o.points.length,0)>300000){status('Недостаточно места для этого элемента',true);return false;}
 if(position&&position.every(Number.isFinite)){const x=position[0]-qoPhotoCanvasW/2,y=position[1]-qoPhotoCanvasH/2;for(const o of a)qoPhotoMove(o,x,y);}
 qoPhotoSnapshot();const group=a.length>1?'g-'+psGuid():null;for(const x of a){x.id=qoPhotoId();if(group)x.groupId=group;}qoPhotoStrokes.push(...a);qoPhotoSetSelection(a.map(x=>x.id));qoPhotoTool='select';qoPhotoRefresh();return true;
}
let ps03DragId=null,ps03Resize=null;
function ps03InstallEvents(){
 document.addEventListener('click',ev=>{
 const t=ev.target.closest?.('[data-ps03-cat],[data-ps03-back],[data-ps03-all],[data-ps03-collapse],[data-ps03-shelf-all],[data-ps03-shelf-back]');if(!t||!t.closest('.qs-sidebar')||t.disabled)return;
 const id=qoPhotoSidebar,s=ps02GetState(id);ps03SaveScroll(id,s);
 if(t.hasAttribute('data-ps03-shelf-all')){s.shelf=t.dataset.ps03ShelfAll;ps02Redraw('',true);return;}
 if(t.hasAttribute('data-ps03-shelf-back')){s.shelf=null;ps02Redraw('',true);return;}
 if(id!=='elements')return;
 ev.preventDefault();ev.stopImmediatePropagation();
 // Each node owns its search and scope. Searching within Stars must not
 // replace the parent's Figures overview when the user goes back.
 s.nodeViews??={};s.nodeViews[ps03Path(s)]={q:s.q,scope:s.scope};
 if(t.hasAttribute('data-ps03-cat')){s.cat=t.dataset.ps03Cat;s.group=null;s.tab=s.cat==='mine'?'all':s.cat;}
 else if(t.hasAttribute('data-ps03-all')){s.group=t.dataset.ps03All;}
 else if(t.hasAttribute('data-ps03-back')){if(s.group)s.group=null;else{s.cat=null;s.tab='all';}}
 else{s.closed??={};s.closed[t.dataset.ps03Collapse]=!s.closed[t.dataset.ps03Collapse];ps02Redraw('[data-ps03-collapse="'+ps02SelSafe(t.dataset.ps03Collapse)+'"]');return;}
 const saved=s.nodeViews[ps03Path(s)];s.q=saved?.q||'';s.scope=saved?.scope||'all';
 ps02Redraw('',true);document.querySelector('.ps03-back,.ps03-category')?.focus({preventScroll:true});
 },true);
 document.addEventListener('change',ev=>{
 const el=ev.target;if(!el.matches?.('[data-ps03-shape-param],[data-ps03-shape-fill],[data-ps03-shape-stroke]'))return;
 const o=qoPhotoObject();if(!o?.psShape||o.locked||qoPhotoSelection().length!==1)return;
 const candidate=structuredClone(o);
 if(el.hasAttribute('data-ps03-shape-fill'))candidate.fill=el.checked;
 else if(el.hasAttribute('data-ps03-shape-stroke')){candidate.strokeColor=el.value;if(ps03ShapeSpec(candidate.psShape).open)candidate.color=el.value;}
 else{const k=el.dataset.ps03ShapeParam;candidate.psShape.params[k]=el.type==='number'?el.valueAsNumber:el.value;}
 try{ps03ValidateShape(candidate);}catch(e){status(e.message,true);qoPhotoUpdateSelectionInspector();return;}
 if(qoPhotoSameData(o,candidate))return;
 qoPhotoSnapshot();Object.assign(o,candidate);qoPhotoRefresh();
 },true);
 document.addEventListener('dragstart',e=>{const b=e.target.closest?.('.ps02-insert[data-ps-element]');if(!b||!b.closest('.qs-sidebar'))return;ps03DragId=b.dataset.psElement;e.dataTransfer.setData('application/x-quantum-element',ps03DragId);e.dataTransfer.effectAllowed='copy';});
 document.addEventListener('dragend',()=>{ps03DragId=null;});
 document.addEventListener('dragover',e=>{if(ps03DragId&&e.target.id==='qo-photo-canvas'&&e.dataTransfer.types.includes('application/x-quantum-element')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 document.addEventListener('drop',e=>{if(!ps03DragId||e.target.id!=='qo-photo-canvas'||e.dataTransfer.getData('application/x-quantum-element')!==ps03DragId)return;e.preventDefault();e.stopImmediatePropagation();const id=ps03DragId;ps03DragId=null;psLibTouch('element',id,PS03_SHAPES.find(x=>x.id===id)?.title||PS02_ELEMENTS.find(x=>x.id===id)?.title||id);ps03InsertElement(id,qoPhotoCoords(e));},true);
 function resizeAt(e){if(!ps03Resize)return;const w=Math.round(Math.max(160,Math.min(420,ps03Resize.width+(e.clientX-ps03Resize.x)/ps03Resize.scale)));ps03Resize.value=w;document.getElementById('app').style.setProperty('--qo-layout-left',w+'px');}
 document.addEventListener('pointerdown',e=>{const h=e.target.closest?.('[data-ps03-resize]');if(!h||e.button!==0)return;e.preventDefault();const side=h.closest('.qs-sidebar'),r=side.getBoundingClientRect();ps03Resize={width:side.offsetWidth,x:e.clientX,scale:r.width/side.offsetWidth,value:side.offsetWidth,id:e.pointerId};h.setPointerCapture?.(e.pointerId);},true);
 document.addEventListener('pointermove',resizeAt);
 const finish=()=>{if(!ps03Resize)return;const v=ps03Resize.value;ps03Resize=null;globalThis.qoLayoutPrefs?.set('photo','leftWidth',v);const h=document.querySelector('[data-ps03-resize]');h?.setAttribute('aria-valuenow',String(v));};
 document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);
 document.addEventListener('keydown',e=>{const h=e.target.closest?.('[data-ps03-resize]');if(!h||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const w=h.closest('.qs-sidebar').offsetWidth,v=e.key==='Home'?160:e.key==='End'?420:Math.max(160,Math.min(420,w+(e.key==='ArrowRight'?16:-16)));globalThis.qoLayoutPrefs?.set('photo','leftWidth',v);h.setAttribute('aria-valuenow',String(v));});
}
