import {qs4ArtCheck} from './scientific-art.js';
/* TASK144: independent, portable work projects. No diagnostic/student mutations. */
import {QS2_LINEAR,qs2Link,qs2ValidateLink,qs2TriangleFrame,qs2SourceShape,qs2IntersectShapes,qs3Op,qs3Check,qs3Refs,qs3Resolved,qs3MeasureConfig} from './scientific-geometry.js';
import {qc3Refresh} from './scientific-dc03.js';
import {qwCheckedPhysicsRecipe} from './scientific-physics.js';
import {qgValidateStudy} from './scientific-graph.js';
import {QW_SOLIDS_ALL,qwIsSolid,qwValidateSolid} from './work-solids.js';
import {QW_CONSTRUCTION_SYMBOLS,QW_MECHANICS,QW_ELECTRICS,QW_ELECTRIC_TERMINALS,qwDiagramPorts,qwNearestDiagramPort,qwPhysicsPortPoint} from './work-physics.js';
import {qwGradeList,qwTags} from './work-classification.js';
import {QW_PUBLISH_PROFILES,qwTextStyle} from './work-text-style.js';
const QW_TYPES={short:'Краткий ответ',extended:'Развёрнутый ответ',choice:'Тест',matching:'Установление соответствия',graph:'Задание с графиком',diagram:'Рисунок / схема',blanks:'Пустые вставки',combined:'Комбинированное'};
const QW_SUBJECTS={math:'Математика',geometry:'Геометрия',algebra:'Алгебра',physics:'Физика',mixed:'Математика и физика',other:'Авторская подборка'};
const QW_PLOT={left:82,right:451,top:46,bottom:262};
function qwPlotXY(g,p){return {x:QW_PLOT.left+(p.x-g.xmin)/(g.xmax-g.xmin)*(QW_PLOT.right-QW_PLOT.left),y:QW_PLOT.bottom-(p.y-g.ymin)/(g.ymax-g.ymin)*(QW_PLOT.bottom-QW_PLOT.top)};}
const QW_LIMITS={text:16000,points:40,objects:60,pages:500,bytes:18000000};
function qwId(){return 'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);}
function qwText(v,max=16000){return typeof v==='string'?v.slice(0,max):'';}
function qwLabelPosition(raw){
 if(!raw||typeof raw!=='object'||!['auto','manual'].includes(raw.mode))throw Error('Некорректное положение подписи');
 const dx=raw.dx??0,dy=raw.dy??0;if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>1040||Math.abs(dy)>1040)throw Error('Некорректное смещение подписи');
 return {mode:raw.mode,dx,dy};
}
// EXAM-01: legacy booklet documents opt in automatically, but explicit practice
// and notes profiles retain their original rendering. The obsolete compact exam
// layout remains readable independently of the current booklet profile.
function qwExamPublication(project,format=project.layout){
 const profile=project.printSettings?.profile;
 return (!profile||profile==='exam')&&(format==='booklet'||(format==='answers'&&(project.layout==='booklet'||project.layout==='exam'&&profile==='exam'))||format==='exam'&&profile==='exam');
}
function qwExamVariant(value){
 const number=String(value??'').trim();
 return /^\d{1,9}$/.test(number)&&Number(number)>0?String(Number(number)):'1';
}
function qwExamNumberText(index,number){
 const valid=Number.isInteger(number)&&number>0&&number<=999999999;
 return (index+1)+'.'+(valid?' ('+String(number).padStart(5,'0')+')':'');
}
function qwPrintSettings(raw={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Некорректные параметры печати');
 const fontPt=raw.fontPt??10,figurePosition=raw.figurePosition??'auto',topicHeadings=raw.topicHeadings??true;
 if(!Number.isFinite(fontPt)||fontPt<9||fontPt>12||!['auto','left','right','below'].includes(figurePosition)||typeof topicHeadings!=='boolean')throw Error('Проверьте параметры печати');
 const options={fontPt,figurePosition,topicHeadings};
 if(raw.profile!==undefined){
  if(!Object.hasOwn(QW_PUBLISH_PROFILES,raw.profile))throw Error('Неизвестный профиль документа');
  options.profile=raw.profile;
 }
 if(raw.numbering!==undefined){
  if(!['auto','none','continuous'].includes(raw.numbering))throw Error('Неизвестный режим нумерации');
  options.numbering=raw.numbering;
 }
 if(raw.text!==undefined)options.text=qwTextStyle(raw.text);
 const flags=['showTitle','showMeta','showVariant','showPageNumbers','partHeadings','monochrome','examPartHeadings','examTopicHeadings'];
 for(const key of flags)if(raw[key]!==undefined){if(typeof raw[key]!=='boolean')throw Error('Некорректный переключатель оформления');options[key]=raw[key];}
 const textKeys={titleText:160};
 for(const [key,max] of Object.entries(textKeys))if(raw[key]!==undefined){
  if(typeof raw[key]!=='string'||raw[key].length>max)throw Error('Некорректный текст заголовка');
  options[key]=raw[key];
 }
 const choices={titleFont:['sans','serif'],titleAlign:['left','center','right'],bodyFont:['serif','sans'],theme:['','academic','scientific','minimal'],orientation:['portrait','landscape'],landscapeLayout:['spread','wide']};
 for(const [key,values] of Object.entries(choices))if(raw[key]!==undefined){
  if(!values.includes(raw[key]))throw Error('Некорректный шрифт или выравнивание');
  options[key]=raw[key];
 }
 if(raw.titlePt!==undefined){if(!Number.isFinite(raw.titlePt)||raw.titlePt<11||raw.titlePt>26)throw Error('Размер заголовка: 11–26 пт');options.titlePt=raw.titlePt;}
 for(const key of ['titleColor','bodyColor'])if(raw[key]!==undefined){
  if(typeof raw[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(raw[key]))throw Error('Цвет должен быть #RRGGBB');
  options[key]=raw[key].toLowerCase();
 }
 return options;
}
// Width is stored in CSS pixels (96 dpi); the optional manual flag preserves legacy automatic sizing.
function qwSetFigureWidth(task,mode,width=task.figureWidth){
 if(mode==='auto'){delete task.figureWidthMode;task.figureWidth=220;return true;}
 if(mode!=='manual'||width===null||width===undefined||String(width).trim()===''||!Number.isFinite(Number(width))||Number(width)<=0)return false;
 task.figureWidth=qwNum(width,120,470,220);task.figureWidthMode='manual';return true;
}
// Preserve the publication setting of existing files, including conflicting legacy mirrors.
function qwFigurePosition(task,preferences){
 if(task.publishing?.figure)return task.publishing.figure.position;
 if(preferences?.figurePosition&&preferences.figurePosition!=='auto')return preferences.figurePosition;
 return task.position;
}
const QW_FIGURE_PUBLISH={width:40,maxMm:95,position:'auto',align:'center',gapMm:2};
const QW_TABLE_PUBLISH={width:0,columns:[],align:'left',fontPt:9,padMm:1,borderPt:.5,header:'shade'};
function qwPublishStyle(raw,kind){
 const defaults=kind==='figure'?QW_FIGURE_PUBLISH:QW_TABLE_PUBLISH;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Некорректное оформление объекта');
 const normalized={...defaults};
 const ranges=kind==='figure'?{width:[15,100],maxMm:[20,190],gapMm:[0,8]}:
  {width:[0,100],fontPt:[7,14],padMm:[0,4],borderPt:[.25,2]};
 for(const [key,[min,max]] of Object.entries(ranges))if(raw[key]!==undefined){
  if(!Number.isFinite(raw[key])||raw[key]<min||raw[key]>max)throw Error('Некорректный размер оформления');
  normalized[key]=raw[key];
 }
 const choices={align:['left','center','right'],...(kind==='figure'?{position:['auto','left','right','below']}:{header:['plain','bold','shade']})};
 for(const [key,options] of Object.entries(choices))if(raw[key]!==undefined){
  if(!options.includes(raw[key]))throw Error('Некорректное выравнивание или стиль');
  normalized[key]=raw[key];
 }
 if(kind==='table'&&raw.columns!==undefined){
  if(!Array.isArray(raw.columns)||raw.columns.length>12||raw.columns.some(n=>!Number.isFinite(n)||n<1||n>100))throw Error('Не более 12 положительных ширин столбцов');
  normalized.columns=raw.columns.slice();
 }
 return normalized;
}
function qwPublishSettings(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Некорректное издательское оформление');
 const result={};
 if(raw.figure!==undefined)result.figure=qwPublishStyle(raw.figure,'figure');
 if(raw.text!==undefined)result.text=qwTextStyle(raw.text);
 if(raw.tables!==undefined){
  if(!raw.tables||typeof raw.tables!=='object'||Array.isArray(raw.tables))throw Error('Некорректное оформление таблиц');
  const styled={};
  for(const key of ['prompt','comment','answer','criteria'])if(raw.tables[key]!==undefined){
   const list=raw.tables[key];
   if(!Array.isArray(list)||list.length>40)throw Error('Не более 40 настроек таблиц в разделе');
   const tables=list.map(style=>style===null?null:qwPublishStyle(style,'table'));
   while(tables.length&&tables.at(-1)===null)tables.pop();
   if(tables.length)styled[key]=tables;
  }
  if(Object.keys(styled).length)result.tables=styled;
 }
 return result;
}
function qwNum(v,min,max,fallback){return Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;}
function qwGraphDefault(){return {xmin:0,xmax:10,ymin:0,ymax:10,step:1,xlabel:'t, с',ylabel:'v, м/с',coordinateMode:'first',grid:true,connected:true,smooth:false,snapToGrid:true,curveFamily:'points',curve:{a:1,b:0,c:0,amplitude:3,frequency:1,phase:0,offset:0,trig:'sin'},points:[],elements:[]};}
function qwTask(type='short'){
 return {id:qwId(),type:Object.hasOwn(QW_TYPES,type)?type:'short',...(type==='matching'?{matching:qwNewMatching()}:{}),...(type==='choice'?{choices:['Вариант 1','Вариант 2','Вариант 3','Вариант 4']}:{}),part:'Часть 1',prompt:'',answer:'',criteria:'',comment:'',grade:'',exam:'general',topic:'',subtopic:'',origin:'original',points:2,answerVisible:true,answerStyle:'line',boxes:6,solutionVisible:['extended','combined'].includes(type),solutionHeight:110,solutionStyle:'lines',figure:['graph','diagram','combined'].includes(type)?type==='diagram'?'diagram':'graph':'none',position:'auto',figureWidth:220,pageBreak:false,graph:qwGraphDefault(),diagram:[],image:''};
}
function qwQuickTask(preset){const q=qwTask(preset==='text'?'short':preset==='test'?'choice':preset);if(preset==='text')q.answerVisible=false;return q;}
function qwNewMatching(){
 const make=(text)=>({id:qwId(),text,figure:''}),right=[make('Вариант 1'),make('Вариант 2')];
 return {leftTitle:'',rightTitle:'',layout:'parallel',response:'table',repeat:false,right,
  left:right.map((r,i)=>({...make('Утверждение '+(i+1)),target:r.id}))};
}
function qwMatchingKey(m){
 const numbers=m.left.map(r=>m.right.findIndex(o=>o.id===r.target)+1);
 return numbers.join(m.right.length>9?' ':'');
}
function qwValidateMatching(m,illustrations=[]){
 if(!m||!['parallel','stacked'].includes(m.layout)||!['table','line'].includes(m.response)||typeof m.repeat!=='boolean')throw Error('Проверьте оформление соответствий');
 const figures=new Set(illustrations.filter(a=>a.part==='matching').map(a=>a.id)),ids=new Set();
 const str=(s,max)=>{if(typeof s!=='string'||s.length>max)throw Error('Проверьте текст соответствия');return s;};
 const result={leftTitle:str(m.leftTitle,120),rightTitle:str(m.rightTitle,120),layout:m.layout,response:m.response,repeat:m.repeat};
 for(const side of ['right','left']){
  if(!Array.isArray(m[side])||!m[side].length||m[side].length>32)throw Error('В списке соответствий должно быть от 1 до 32 элементов');
  result[side]=m[side].map(raw=>{if(!raw||typeof raw.id!=='string'||!raw.id||raw.id.length>80||ids.has(raw.id))throw Error('Повторяющийся или пустой ID элемента соответствия');ids.add(raw.id);
   const item={id:raw.id,text:str(raw.text,4000),figure:str(raw.figure??'',80)};
   if(item.figure&&!figures.has(item.figure)||!item.text.trim()&&!item.figure)throw Error('Проверьте текст или иллюстрацию элемента соответствия');
   if(side==='left'){if(!result.right.some(r=>r.id===raw.target))throw Error('Выберите существующий вариант для каждого утверждения');item.target=raw.target;}
   return item;
  });
 }
 if(!m.repeat&&new Set(result.left.map(r=>r.target)).size!==result.left.length)throw Error('Повторное использование варианта отключено');
 return result;
}
function qwIllustrations(raw){
 if(!Array.isArray(raw)||raw.length>32)throw Error('До 32 иллюстраций в задании');
 const ids=new Set();
 return raw.map(a=>{
  if(!a||typeof a.id!=='string'||!a.id||a.id.length>80||ids.has(a.id))throw Error('Некорректный ID иллюстрации');ids.add(a.id);
  if(!['graph','diagram','image'].includes(a.kind)||!['prompt','answer','solution','criteria','matching'].includes(a.part)||!['below','row','left','right'].includes(a.layout)||!['left','center','right'].includes(a.align))throw Error('Некорректные параметры иллюстрации');
  if(!Number.isFinite(a.width)||a.width<10||a.width>100||typeof a.caption!=='string'||a.caption.length>300||typeof a.numbered!=='boolean')throw Error('Проверьте размер или подпись иллюстрации');
  if(a.kind==='image'&&(typeof a.data!=='string'||a.data.length>6000000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(a.data)))throw Error('Повреждён рисунок');
  const item={id:a.id,kind:a.kind,part:a.part,layout:a.layout,align:a.align,width:a.width,caption:a.caption,numbered:a.numbered};
  if(a.rowAlign!==undefined){if(!['flex-start','center','flex-end'].includes(a.rowAlign))throw Error('Проверьте выравнивание строки');item.rowAlign=a.rowAlign;}
  if(a.rowGap!==undefined){if(!Number.isInteger(a.rowGap)||a.rowGap<0||a.rowGap>30)throw Error('Промежуток от 0 до 30%');item.rowGap=a.rowGap;}
  if(a.afterBlock!==undefined){
   if(!Number.isInteger(a.afterBlock)||a.afterBlock<0||a.afterBlock>QW_LIMITS.text)throw Error('Проверьте позицию рисунка');
   item.afterBlock=a.afterBlock;
  }
  if(a.kind==='image'){
   item.data=a.data;
   if(a.illustration!==undefined){illustrationValidate(a.illustration);item.illustration=structuredClone(a.illustration);}
  }else item.model=a.kind==='graph'?qwValidateGraph(a.model):qwValidateDiagram(a.model);
  return item;
 });
}
function qwProject(){return {format:'quantum-work',version:1,id:qwId(),title:'Новая работа',subject:'physics',grade:'8',topic:'',variant:'1',instructions:'',identity:false,layout:'worksheet',exam:'ege',tasks:[]};}
function qwValidate(raw){
 if(!raw||raw.format!=='quantum-work'||![1,2].includes(raw.version)||!Array.isArray(raw.tasks))throw Error('Неподдерживаемый проект QWORK');
 const d=qwProject(),ids=new Set();
 for(const key of ['title','grade','topic','variant','instructions'])d[key]=qwText(raw[key],key==='instructions'?4000:key==='title'||key==='topic'?160:24);
 d.title=d.title.trim()||'Новая работа';d.id=qwText(raw.id,80)||qwId();d.subject=Object.hasOwn(QW_SUBJECTS,raw.subject)?raw.subject:'physics';d.identity=raw.identity===true;d.layout=['compact','practice','booklet','exam'].includes(raw.layout)?raw.layout:'worksheet';d.exam=raw.exam==='oge'?'oge':'ege';
 if(raw.examYear!==undefined){
  if(!Number.isInteger(raw.examYear)||raw.examYear<1900||raw.examYear>2099)throw Error('Некорректный год экзаменационной модели');
  d.examYear=raw.examYear;
 }
 if(raw.practice!==undefined){
  const p=raw.practice;if(!p||typeof p!=='object'||![1,2,3,4].includes(p.perPage)||!['none','fine','normal'].includes(p.grid))throw Error('Некорректные параметры листа для решения');
  d.practice={perPage:p.perPage,grid:p.grid};
 }
 if(raw.printSettings!==undefined)d.printSettings=qwPrintSettings(raw.printSettings);
 d.tasks=raw.tasks.map(raw=>{
  if(!raw||typeof raw!=='object'||!Object.hasOwn(QW_TYPES,raw.type)||typeof raw.prompt!=='string'||raw.prompt.length>QW_LIMITS.text)throw Error('Повреждено задание');
  const q=qwTask(raw.type);q.id=qwText(raw.id,80)||qwId();if(ids.has(q.id))throw Error('Повторяющийся ID задания');ids.add(q.id);
  if(q.type==='choice'){if(!Array.isArray(raw.choices)||raw.choices.length<2||raw.choices.length>12||raw.choices.some(s=>typeof s!=='string'||!s.trim()||s.length>300))throw Error('Тест: от 2 до 12 непустых вариантов, до 300 символов');q.choices=raw.choices.map(s=>s.trim());}
  for(const key of ['part','prompt','answer','criteria','comment'])q[key]=qwText(raw[key],key==='part'?120:QW_LIMITS.text);
  if(raw.title!==undefined){
   if(typeof raw.title!=='string'||raw.title.length>120)throw Error('Название задания: до 120 символов');
   if(raw.title.trim())q.title=raw.title.trim();
  }
  if(raw.olympiad!==undefined&&typeof raw.olympiad!=='boolean')throw Error('Олимпиадная категория должна быть логическим значением');
  if(raw.olympiad===true)q.olympiad=true;
  if(raw.tags!==undefined){
   const tags=qwTags(raw.tags);if(tags.length)q.tags=tags;
  }
  if(raw.publishing!==undefined){const layout=qwPublishSettings(raw.publishing);if(Object.keys(layout).length)q.publishing=layout;}
   for(const key of ['grade','topic','subtopic'])q[key]=qwText(key==='grade'?qwGradeList(raw.grade).join(','):raw[key],key==='grade'?24:120).trim();
   q.exam=['general','oge','ege'].includes(raw.exam)?raw.exam:'general';q.origin=['original','adapted','generated'].includes(raw.origin)?raw.origin:'original';
  q.points=qwNum(raw.points,0,100,2);q.answerVisible=raw.answerVisible!==false;q.solutionVisible=raw.solutionVisible===true;q.pageBreak=raw.pageBreak===true;
  q.answerStyle=['line','box','boxes'].includes(raw.answerStyle)?raw.answerStyle:'line';q.boxes=Math.round(qwNum(raw.boxes,1,30,6));q.solutionHeight=qwNum(raw.solutionHeight,24,500,110);q.solutionStyle=['lines','grid','blank'].includes(raw.solutionStyle)?raw.solutionStyle:'lines';
  q.figure=['none','graph','diagram','image'].includes(raw.figure)?raw.figure:'none';q.position=['auto','left','right','below'].includes(raw.position)?raw.position:'right';q.figureWidth=qwNum(raw.figureWidth,120,470,220);if(raw.figureWidthMode==='manual'&&Number.isFinite(Number(raw.figureWidth))&&Number(raw.figureWidth)>0)q.figureWidthMode='manual';
  const g=raw.graph||qwGraphDefault();q.graph=qwValidateGraph(g);q.diagram=qwValidateDiagram(raw.diagram||[]);
  if(raw.illustrations!==undefined)q.illustrations=qwIllustrations(raw.illustrations);
  if(q.type==='matching'){q.matching=qwValidateMatching(raw.matching,q.illustrations);q.answer=qwMatchingKey(q.matching);}
  if(raw.image){if(typeof raw.image!=='string'||raw.image.length>6000000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw.image))throw Error('Недопустимое изображение');q.image=raw.image;}
  if(raw.source&&typeof raw.source==='object'){
   q.source={kind:qwText(raw.source.kind,30),id:qwText(raw.source.id,80)};
   if(q.source.kind==='diagnostic'){
    if(['physics','math','informatics','other'].includes(raw.source.subject))q.source.subject=raw.source.subject;
    if(['basic','advanced','high'].includes(raw.source.difficulty))q.source.difficulty=raw.source.difficulty;
   }
   if(raw.source.textBase!==undefined){
    q.source.textBase={};
    for(const key of ['prompt','answer','comment','criteria']){
     const digest=raw.source.textBase?.[key];
     if(typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest))throw Error('Повреждены сведения об исходном тексте задания');
     q.source.textBase[key]=digest;
    }
   }
   const number=raw.source.number,slot=raw.source.slot;
   if(raw.source.createdAt!==undefined){
    const stamp=raw.source.createdAt;
    if(typeof stamp!=='string'||stamp.length>40||!/^\d{4}-\d\d-\d\dT/.test(stamp)||!Number.isFinite(Date.parse(stamp)))throw Error('Некорректная дата создания записи банка');
    q.source.createdAt=stamp;
   }
   if(number!==undefined){
    if(!Number.isInteger(number)||number<1||number>999999999)throw Error('Некорректный постоянный номер задания банка');
    q.source.number=number;
   }
   if(slot!==undefined){
    if(!/^(?:[1-9]|[1-3]\d|40)$/.test(String(slot)))throw Error('Некорректный тип экзаменационного задания');
    q.source.slot=String(slot);
   }
  }
  return q;
 });
 if(d.tasks.some(q=>q.illustrations?.length||q.type==='matching'))d.version=2;
 if(new TextEncoder().encode(JSON.stringify(d)).length>QW_LIMITS.bytes)throw Error('Проект больше 18 МБ');return d;
}
function qwValidateGraph(raw){
 const g=qwGraphDefault();
 if(raw.scienceArt!==undefined)g.scienceArt=qs4ArtCheck(raw.scienceArt);
 for(const k of ['xmin','xmax','ymin','ymax','step']){const n=Number(raw[k]);if(!Number.isFinite(n)||Math.abs(n)>1000000)throw Error('Некорректный диапазон графика');g[k]=n;}
 if(g.xmax<=g.xmin||g.ymax<=g.ymin||g.step<=0)throw Error('Проверьте диапазоны и шаг сетки');
 g.coordinateMode=['first','positiveX','math','custom'].includes(raw.coordinateMode)?raw.coordinateMode:(g.xmin===0&&g.ymin===0?'first':'custom');
 for(const key of ['xlabelMath','ylabelMath'])if(raw[key]===3)g[key]=3;
 g.xlabel=qwText(raw.xlabel,120);g.ylabel=qwText(raw.ylabel,120);g.grid=raw.grid!==false;g.connected=raw.connected!==false;g.smooth=raw.smooth===true;g.snapToGrid=raw.snapToGrid!==false;g.curveFamily=['points','quadratic','trigonometric'].includes(raw.curveFamily)?raw.curveFamily:'points';
 const c=raw.curve&&typeof raw.curve==='object'?raw.curve:{};
 for(const k of ['a','b','c','amplitude','frequency','phase','offset']){
  const value=c[k]===undefined?g.curve[k]:Number(c[k]);
  if(!Number.isFinite(value)||Math.abs(value)>1000)throw Error('Некорректный параметр функции');
  g.curve[k]=value;
 }
 g.curve.trig=c.trig==='cos'?'cos':'sin';
 if(!Array.isArray(raw.points)||raw.points.length>QW_LIMITS.points)throw Error('Максимум 40 точек');
 g.points=raw.points.map(p=>{if(!p||!Number.isFinite(Number(p.x))||!Number.isFinite(Number(p.y))||Number(p.x)<g.xmin||Number(p.x)>g.xmax||Number(p.y)<g.ymin||Number(p.y)>g.ymax)throw Error('Точка вне диапазона графика');return {x:Number(p.x),y:Number(p.y),label:qwText(p.label,30),...(p.mathVersion===3?{mathVersion:3}:{}),...(p.style!==undefined?{style:qwValidateStyle(p.style)}:{}),...(p.labelPosition!==undefined?{labelPosition:qwLabelPosition(p.labelPosition)}:{})};});
 g.elements=qwValidateGraphElements(raw.elements||[]);
 if(raw.study!==undefined)g.study=qgValidateStudy(raw.study);
 for(const k of ['curveStyle','lineStyle'])if(raw[k]!==undefined)g[k]=qwValidateStyle(raw[k]);
 return g;
}
function qwValidateGraphElements(raw){
 if(!Array.isArray(raw)||raw.length>QW_LIMITS.objects)throw Error('Максимум 60 объектов графика');
 const coord=n=>{if(!Number.isFinite(n)||Math.abs(n)>1000000)throw Error('Некорректная координата объекта графика');return n;};
 return raw.map(o=>{
  if(!o||!['point','line','arrow','polyline','text','function'].includes(o.kind))throw Error('Неизвестный объект графика');
  const result={kind:o.kind,label:qwText(o.label,80)};
  if(o.mathVersion===3)result.mathVersion=3;
  if(o.kind==='function'){
   if(!['quadratic','trigonometric'].includes(o.family))throw Error('Неизвестная функция');
   const base=qwGraphDefault(),g=qwValidateGraph({...base,curveFamily:o.family,curve:o.curve});result.family=o.family;result.curve=g.curve;
  }else if(o.kind==='polyline'){
   if(!Array.isArray(o.vertices)||o.vertices.length<2||o.vertices.length>40)throw Error('Ломаная: 2–40 вершин');
   result.vertices=o.vertices.map(p=>({x:coord(p.x),y:coord(p.y)}));
  }else{
   result.x=coord(o.x);result.y=coord(o.y);
   if(['line','arrow'].includes(o.kind)){result.x2=coord(o.x2);result.y2=coord(o.y2);if(Math.hypot(o.x2-o.x,o.y2-o.y)<1e-9)throw Error('Отрезок должен иметь длину');}
  }
  if(o.labelPosition!==undefined)result.labelPosition=qwLabelPosition(o.labelPosition);
  if(o.style!==undefined)result.style=qwValidateStyle(o.style);return result;
 });
}
// Match physical X/Y units without cropping the old graph; independent axes remain default.
function qwEqualAxisRange(g){
 const w=QW_PLOT.right-QW_PLOT.left,h=QW_PLOT.bottom-QW_PLOT.top,dx=g.xmax-g.xmin,dy=g.ymax-g.ymin;
 if(!(dx>0&&dy>0))throw Error('Проверьте диапазоны осей.');
 const scale=Math.max(dx/w,dy/h),expand=(lo,hi,span)=>{
  if(Math.abs(span-(hi-lo))<=1e-12*(hi-lo))return [lo,hi];
  if(lo===0)return [0,span];if(hi===0)return [-span,0];const c=(lo+hi)/2;return [c-span/2,c+span/2];
 },[xmin,xmax]=expand(g.xmin,g.xmax,scale*w),[ymin,ymax]=expand(g.ymin,g.ymax,scale*h);
 return {xmin,xmax,ymin,ymax,coordinateMode:'custom'};
}
export {qwEqualAxisRange};
function qwCoordinatePreset(mode){
 return mode==='first'?{xmin:0,xmax:10,ymin:0,ymax:10}:mode==='positiveX'?{xmin:0,xmax:10,ymin:-5,ymax:5}:mode==='math'?{xmin:-5,xmax:5,ymin:-5,ymax:5}:null;
}
function qwGraphGridStep(g,axis){const span=g[axis+'max']-g[axis+'min'];return Math.max(g.step,span/20);}
function qwSnapGraphPoint(g,x,y){
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 const snap=(v,axis)=>{
  const lo=g[axis+'min'],hi=g[axis+'max'],step=qwGraphGridStep(g,axis);
  const value=clamp(Number(v),lo,hi);
  if(!g.snapToGrid)return Number(value.toFixed(6));
  // Grid lines are anchored at multiples of the visible tick spacing.
  const first=Math.ceil((lo-1e-9)/step),last=Math.floor((hi+1e-9)/step);
  if(first>last)return Number(value.toFixed(6));
  const snapped=Math.min(last,Math.max(first,Math.round(value/step)))*step;
  return Number(clamp(snapped,lo,hi).toFixed(6));
 };
 return {x:snap(x,'x'),y:snap(y,'y')};
}
function qwEvaluateCurve(graph,x){
 const p=graph.curve;
 if(graph.curveFamily==='quadratic')return p.a*x*x+p.b*x+p.c;
 if(graph.curveFamily==='trigonometric')return p.amplitude*Math[p.trig==='cos'?'cos':'sin'](p.frequency*x+p.phase)+p.offset;
 return NaN;
}
function qwRegularPolygonVertices(object){
 const x=Math.min(object.x,object.x2),x2=Math.max(object.x,object.x2),y=Math.min(object.y,object.y2),y2=Math.max(object.y,object.y2);
 const n=object.sides||6,cx=(x+x2)/2,cy=(y+y2)/2,r=Math.min(x2-x,y2-y)/2;
 return Array.from({length:n},(_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n;return {x:cx+r*Math.cos(a),y:cy+r*Math.sin(a),label:''};});
}
function qwGeometryVertices(object){
 if(object.kind==='regularPolygon')return qwRegularPolygonVertices(object);
 if(Array.isArray(object.vertices)&&object.vertices.length>=3)return object.vertices;
 const x=Math.min(object.x,object.x2),x2=Math.max(object.x,object.x2),
  y=Math.min(object.y,object.y2),y2=Math.max(object.y,object.y2);
 if(object.kind==='triangle')return [{x,y:y2,label:'A'},{x:x2,y:y2,label:'B'},{x:(x+x2)/2,y,label:'C'}];
 if(object.kind==='rightTriangle')return [{x,y:y2,label:'A'},{x:x2,y:y2,label:'B'},{x,y,label:'C'}];
 return [{x,y:y2,label:'A'},{x:x2,y:y2,label:'B'},{x:x2,y,label:'C'},{x,y,label:'D'}];
}
function qwAngleVertices(object){
 if(Array.isArray(object.vertices)&&object.vertices.length===3)return object.vertices;
 return [{x:object.x2,y:object.y},{x:object.x,y:object.y},{x:object.x2,y:object.y2}];
}
function qwAngleMeasure(object){
 const [a,v,b]=qwAngleVertices(object),u={x:a.x-v.x,y:a.y-v.y},w={x:b.x-v.x,y:b.y-v.y},lu=Math.hypot(u.x,u.y),lw=Math.hypot(w.x,w.y);
 if(lu<.01||lw<.01)return NaN;
 return Math.acos(Math.max(-1,Math.min(1,(u.x*w.x+u.y*w.y)/(lu*lw))))*180/Math.PI;
}
// Side references store the edge index and the chosen direction along that edge.
// Resolve in canvas coordinates so rotations and reversed endpoints stay meaningful.
function qwAnnotationSides(o){
 if(!o)return [];
 let points,closed=false;
 if(['triangle','rightTriangle','quadrilateral','regularPolygon','rect','incline'].includes(o.kind)){
  points=qwGeometryVertices(o);
  if(o.kind==='incline')points=points.slice(0,3);
  closed=true;
 }else if(o.kind==='polyline')points=o.vertices;
 else if(['line','dashed','arrow','doubleArrow','dimension','ray','infiniteLine','forceVector','velocityVector','accelerationVector','opticalAxis','ground'].includes(o.kind))
  points=[{x:o.x,y:o.y},{x:o.x2,y:o.y2}];
 else return [];
 const cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2,r=(o.rotation||0)*Math.PI/180;
 const world=points.map(p=>({x:cx+(p.x-cx)*Math.cos(r)-(p.y-cy)*Math.sin(r),y:cy+(p.x-cx)*Math.sin(r)+(p.y-cy)*Math.cos(r)}));
 return world.slice(0,closed?world.length:-1).map((a,i)=>{
  const b=world[(i+1)%world.length],length=Math.hypot(b.x-a.x,b.y-a.y);
  return {a,dx:(b.x-a.x)/(length||1),dy:(b.y-a.y)/(length||1),min:o.kind==='infiniteLine'?-Infinity:0,max:['ray','infiniteLine'].includes(o.kind)?Infinity:length};
 });
}
function qwSideProjection(side,p){
 const {a,dx,dy,min,max}=side,t=Math.max(min,Math.min(max,(p.x-a.x)*dx+(p.y-a.y)*dy));
 return {x:a.x+t*dx,y:a.y+t*dy};
}
function qwSideIntersection(a,b){
 const det=a.dx*b.dy-a.dy*b.dx;
 if(Math.abs(det)<1e-9)return null;
 const x=b.a.x-a.a.x,y=b.a.y-a.a.y,t=(x*b.dy-y*b.dx)/det,u=(x*a.dy-y*a.dx)/det;
 if(t<a.min-1e-6||t>a.max+1e-6||u<b.min-1e-6||u>b.max+1e-6)return null;
 return {x:a.a.x+t*a.dx,y:a.a.y+t*a.dy};
}
function qwSideMarkerAngle(refs,byId){
 const sides=refs.map(ref=>qwAnnotationSides(byId.get(ref.id))[ref.edge]);
 if(sides.some(side=>!side))throw Error('Не найдена сторона маркера прямого угла');
 const v=qwSideIntersection(...sides);
 if(!v)return null;
 const ends=sides.map(({dx,dy,a,min,max},i)=>{
  const t=(v.x-a.x)*dx+(v.y-a.y)*dy,sign=refs[i].sign;
  if((sign>0?max-t:t-min)<.01)return null;
  return {x:v.x+sign*dx,y:v.y+sign*dy};
 });
 return ends.every(Boolean)?{kind:'angle',vertices:[ends[0],v,ends[1]]}:null;
}
// 1e-5 degrees absorbs floating point rotation error without accepting visible skew.
function qwRightAngleMarkerPoints(angle,size=12){
 if(!angle||angle.kind!=='angle'||!Array.isArray(angle.vertices)||angle.vertices.length!==3||angle.reflex===true||Math.abs(qwAngleMeasure(angle)-90)>1e-5)return null;
 let [a,v,b]=angle.vertices;
 if(angle.rotation){
  const xs=angle.vertices.map(p=>p.x),ys=angle.vertices.map(p=>p.y),center={x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2},r=angle.rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  [a,v,b]=angle.vertices.map(p=>{const x=p.x-center.x,y=p.y-center.y;return {x:center.x+x*c-y*s,y:center.y+x*s+y*c};});
 }
 const u={x:a.x-v.x,y:a.y-v.y},w={x:b.x-v.x,y:b.y-v.y},lu=Math.hypot(u.x,u.y),lw=Math.hypot(w.x,w.y);
 if(lu<.01||lw<.01)return null;
 u.x/=lu;u.y/=lu;w.x/=lw;w.y/=lw;
 return [
  {x:v.x+u.x*size,y:v.y+u.y*size},
  {x:v.x+(u.x+w.x)*size,y:v.y+(u.y+w.y)*size},
  {x:v.x+w.x*size,y:v.y+w.y*size}
 ];
}
/** Exact median/altitude from a triangle vertex to the opposite side. Returns a static
 * auxiliary dashed line; subsequent vertex moves do not automatically mutate it. */
function qwTriangleConstruction(object,kind,vertexIndex=0){
 if(!object||!['triangle','rightTriangle'].includes(object.kind))throw Error('Сначала выберите треугольник');
 if(!['median','altitude'].includes(kind)||![0,1,2].includes(vertexIndex))throw Error('Неизвестное построение');
 const vs=qwGeometryVertices(object),a=vs[vertexIndex],b=vs[(vertexIndex+1)%3],c=vs[(vertexIndex+2)%3];
 const dx=c.x-b.x,dy=c.y-b.y,length2=dx*dx+dy*dy;
 if(length2<1e-8)throw Error('Противоположная сторона должна иметь ненулевую длину');
 const t=kind==='median'?.5:((a.x-b.x)*dx+(a.y-b.y)*dy)/length2;
 const x=b.x+t*dx,y=b.y+t*dy;
 if(x<0||x>520||y<0||y>320)throw Error('Основание высоты вне холста — измените расположение фигуры');
 return {kind:'dashed',x:a.x,y:a.y,x2:Number(x.toFixed(4)),y2:Number(y.toFixed(4)),label:''};
}
/* Anchor drawing endpoints to nearby vertices/edges before falling back to the grid. */
function qwSnapDiagramPoint(point,objects,step=20,excludeIndex=-1,grid=true,sides=false){
 const target={x:qwNum(point.x,0,520,0),y:qwNum(point.y,0,320,0)};
 const anchors=[];
 (Array.isArray(objects)?objects:[]).forEach((o,i)=>{
  if(i===excludeIndex||!o||o.geometryValid===false)return;
  const x=Math.min(o.x,o.x2),x2=Math.max(o.x,o.x2),
   y=Math.min(o.y,o.y2),y2=Math.max(o.y,o.y2);
  let local=[];
  if(o.kind==='regularPolygon')local.push(...qwGeometryVertices(o),{x:(x+x2)/2,y:(y+y2)/2});
  else if(Array.isArray(o.vertices))local.push(...o.vertices);
  else if(['block','rect','incline'].includes(o.kind)){
   local.push(...(o.kind==='incline'?[{x,y:y2},{x:x2,y:y2},{x:x2,y}]:[{x,y},{x:x2,y},{x,y:y2},{x:x2,y:y2}]),
    {x:(x+x2)/2,y:y2},{x:x2,y:(y+y2)/2});
   if(o.kind==='incline')local.push({x:(x+x2)/2,y:(y+y2)/2});
   else local.push({x:(x+x2)/2,y},{x,y:(y+y2)/2});
  }else if(['circle','ellipse','pulley','fixedPulley','movablePulley'].includes(o.kind)){
   const cx=(x+x2)/2,cy=(y+y2)/2,r=Math.max(8,Math.min(x2-x,y2-y)/2);
   local.push({x:cx,y:cy},{x:cx,y:['circle','ellipse'].includes(o.kind)?y:cy-r},{x:cx,y:['circle','ellipse'].includes(o.kind)?y2:cy+r},{x:['circle','ellipse'].includes(o.kind)?x:cx-r,y:cy},{x:['circle','ellipse'].includes(o.kind)?x2:cx+r,y:cy});
   if(o.kind==='movablePulley')local.push({x:cx-r,y:cy-r-32},{x:cx+r,y:cy-r-32},{x:cx,y:cy+r+18});
   else if(!['circle','ellipse'].includes(o.kind))local.push({x:cx,y:cy-r-14});
  }else if(['ground','rope'].includes(o.kind)){
   const dx=o.x2-o.x,dy=o.y2-o.y,length2=dx*dx+dy*dy;
   const t=length2?Math.min(1,Math.max(0,((target.x-o.x)*dx+(target.y-o.y)*dy)/length2)):0;
   local.push({x:o.x,y:o.y},{x:o.x2,y:o.y2},{x:o.x+dx*t,y:o.y+dy*t});
  }else local.push({x:o.x,y:o.y},{x:o.x2,y:o.y2});
  const cx=(x+x2)/2,cy=(y+y2)/2,a=(o.rotation||0)*Math.PI/180;
  anchors.push(...local.map(p=>({x:cx+(p.x-cx)*Math.cos(a)-(p.y-cy)*Math.sin(a),y:cy+(p.x-cx)*Math.sin(a)+(p.y-cy)*Math.cos(a)})));
 });
 let best=null,distance=Infinity;
 for(const a of anchors){
  const n=Math.hypot(target.x-a.x,target.y-a.y);
  if(n<distance){distance=n;best=a;}
 }
 if(best&&distance<=Math.min(step*.9,16))
  return {x:qwNum(best.x,0,520,0),y:qwNum(best.y,0,320,0)};
 if(sides){
  let nearest=null,distance=6;
  objects.forEach((o,i)=>{if(i!==excludeIndex)for(const side of qwAnnotationSides(o)){
   const p=qwSideProjection(side,target),d=Math.hypot(p.x-target.x,p.y-target.y);
   if(d<distance){nearest=p;distance=d;}
  }});
  if(nearest)return nearest;
 }
 return grid?{x:Math.round(target.x/step)*step,y:Math.round(target.y/step)*step}:target;
}
function qwValidateStyle(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Некорректное оформление');
 const style={};
 for(const k of ['stroke','fill','text'])if(raw[k]!==undefined){
  if(typeof raw[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(raw[k])&&!(k==='fill'&&raw[k]==='none'))throw Error('Цвет должен быть в формате #RRGGBB');
  style[k]=raw[k].toLowerCase();
 }
 if(raw.width!==undefined){if(!Number.isFinite(raw.width)||raw.width<.5||raw.width>12)throw Error('Толщина линии: 0,5–12');style.width=raw.width;}
 return style;
}
function qwValidateDiagram(raw){
 if(!Array.isArray(raw)||raw.length>QW_LIMITS.objects)throw Error('Максимум 60 фигур');
 const ids=new Set(),result=raw.map(o=>{
  if(!o||!['ray','infiniteLine','line','arrow','doubleArrow','dimension','polyline','arc','dashed','rect','circle','ellipse','regularPolygon','point','text','angle','triangle','rightTriangle','quadrilateral','block','incline','pulley','fixedPulley','movablePulley','spring','ground','rope',...QW_MECHANICS,...QW_ELECTRICS,...QW_CONSTRUCTION_SYMBOLS,...Object.keys(QW_SOLIDS_ALL)].includes(o.kind))throw Error('Неизвестная фигура');
  for(const k of ['x','y','x2','y2'])if(!Number.isFinite(o[k]))throw Error('Повреждены координаты фигуры');
  const value={kind:o.kind,x:qwNum(o.x,0,520,0),y:qwNum(o.y,0,320,0),x2:qwNum(o.x2,0,520,0),y2:qwNum(o.y2,0,320,0),label:qwText(o.label,80)};
  if(o.scienceArt!==undefined)value.scienceArt=qs4ArtCheck(o.scienceArt);
  const driven=qs3Op(o.construction);
  if(o.fixed!==undefined){if(typeof o.fixed!=='boolean')throw Error('Закрепление: укажите да или нет');if(o.fixed)value.fixed=true;}
  if(o.measurement!==undefined)value.measurement=qs3MeasureConfig(o.measurement);
  if(o.diagramScale!==undefined)value.diagramScale=qs3MeasureConfig(o.diagramScale);
  for(const [key,allowed] of [['angleMarks',o.kind==='angle'],['parallelMarks',QS2_LINEAR.includes(o.kind)]]){
   if(o[key]!==undefined){if(!allowed||!Number.isInteger(o[key])||o[key]<0||o[key]>3)throw Error('Недопустимый маркер чертежа');if(o[key])value[key]=o[key];}
  }
  if(o.electricValue!==undefined){if(!['resistor','cell','battery'].includes(o.kind)||!Number.isFinite(o.electricValue)||o.electricValue<.01||o.electricValue>100000)throw Error('Недопустимый номинал элемента');value.electricValue=o.electricValue;}
  if(o.physicsRecipe!==undefined)value.physicsRecipe=qwCheckedPhysicsRecipe(o.physicsRecipe);
  if(o.mathVersion===3)value.mathVersion=3;
  if(o.kind==='text'&&o.labelSize!==undefined){
   if(!Number.isFinite(o.labelSize)||o.labelSize<8||o.labelSize>72)throw Error('Размер подписи: 8–72');
   value.labelSize=o.labelSize;
  }
  if(o.canvasFrame!==undefined){
   if(!['ink','full'].includes(o.canvasFrame))throw Error('Неизвестная область схемы');
   value.canvasFrame=o.canvasFrame;
  }
  if(qwIsSolid(o.kind)){
   const size=o.x2-o.x;
   if(o.x<0||o.y<0||o.x2>520||o.y2>320||size<7.999999||Math.abs(o.y2-o.y-size)>1e-6)
    throw Error('Задайте квадратную область фигуры внутри холста');
   value.solid=qwValidateSolid(o);
  }
  if(o.kind==='regularPolygon'){
   if(!Number.isInteger(o.sides)||o.sides<3||o.sides>12)throw Error('Правильный многоугольник: 3–12 сторон');
   value.sides=o.sides;
  }
  if(o.id!==undefined){if(typeof o.id!=='string'||!o.id||o.id.length>80||ids.has(o.id))throw Error('Некорректный или повторный ID фигуры');value.id=o.id;ids.add(o.id);}
  if(o.kind==='angle'&&!driven){
   if(o.arcOnly!==undefined){
    if(typeof o.arcOnly!=='boolean'||!o.vertices)throw Error('Для обозначения угла нужны три точки');
    value.arcOnly=o.arcOnly;
   }
   if(o.vertices!==undefined){
    if(!Array.isArray(o.vertices)||o.vertices.length!==3)throw Error('Угол: задайте первую точку, вершину и вторую точку');
    value.vertices=o.vertices.map(p=>{
     if(!p||!Number.isFinite(Number(p.x))||!Number.isFinite(Number(p.y))||p.x<0||p.x>520||p.y<0||p.y>320)throw Error('Точка угла вне холста');
     return {x:qwNum(p.x,0,520,0),y:qwNum(p.y,0,320,0)};
    });
    const [a,v,b]=value.vertices;if(Math.hypot(a.x-v.x,a.y-v.y)<.01||Math.hypot(b.x-v.x,b.y-v.y)<.01)throw Error('Стороны угла должны иметь длину');
    if(qwAngleMeasure(value)<.1)throw Error('Стороны угла не должны совпадать по направлению');
    value.x=Math.min(...value.vertices.map(p=>p.x));value.y=Math.min(...value.vertices.map(p=>p.y));
    value.x2=Math.max(...value.vertices.map(p=>p.x));value.y2=Math.max(...value.vertices.map(p=>p.y));
   }
   if(o.radius!==undefined){if(!Number.isFinite(o.radius)||o.radius<8||o.radius>80)throw Error('Радиус дуги: 8–80');value.radius=o.radius;}
   if(o.reflex!==undefined){if(typeof o.reflex!=='boolean')throw Error('Область угла должна быть обычной или развёрнутой');value.reflex=o.reflex;}
  }
  if(o.kind==='rightAngleMark'&&o.sideRefs!==undefined){
   if(o.angleRef!==undefined||!Array.isArray(o.sideRefs)||o.sideRefs.length!==2)throw Error('Укажите две стороны маркера');
   value.sideRefs=o.sideRefs.map(ref=>{
    if(!ref||typeof ref.id!=='string'||!Number.isInteger(ref.edge)||ref.edge<0||![1,-1].includes(ref.sign))throw Error('Некорректная сторона маркера');
    return {id:ref.id,edge:ref.edge,sign:ref.sign};
   });
   if(!Number.isFinite(o.size)||o.size<6||o.size>60)throw Error('Размер маркера: 6–60');
   value.size=o.size;
  }
  if(o.kind==='rightAngleMark'&&o.angleRef!==undefined){
   if(typeof o.angleRef!=='string'||!o.angleRef||o.angleRef.length>80)throw Error('Некорректная связь маркера с углом');
   if(o.size!==undefined&&(!Number.isFinite(o.size)||o.size<6||o.size>60))throw Error('Размер маркера: 6–60');
   value.angleRef=o.angleRef;value.size=qwNum(o.size,6,60,12);
  }
  if(['ray','infiniteLine'].includes(o.kind)&&!driven){if(Math.abs(o.x2)>1040||Math.abs(o.y2)>1040||Math.hypot(o.x2-o.x,o.y2-o.y)<.01)throw Error('Построение: задайте ненулевое направление');value.x2=o.x2;value.y2=o.y2;}
  if(driven){value.construction=qs3Check(o.construction,o.kind);}
  else if(qs2Link(o.construction)){value.construction=qs2ValidateLink(o.construction,o.kind);}
  else if(o.construction!==undefined){const c=o.construction;if(!c||!['parallel','perpendicular','midpoint','angleBisector','perpendicularBisector'].includes(c.kind)
   ||typeof c.reference!=='string'||!c.reference
   ||(['parallel','perpendicular','perpendicularBisector'].includes(c.kind)&&o.kind!=='infiniteLine')
   ||(c.kind==='midpoint'&&o.kind!=='point')||(c.kind==='angleBisector'&&o.kind!=='ray'))
   throw Error('Некорректная связь построения');value.construction={kind:c.kind,reference:c.reference};}
  if(o.ticks!==undefined){if(!['line','arrow','dashed','dimension','doubleArrow','ray','infiniteLine'].includes(o.kind)||![0,1,2,3].includes(o.ticks))throw Error('Засечки: от 0 до 3 на линейном объекте');value.ticks=o.ticks;}
  if(o.kind==='block'||QW_MECHANICS.includes(o.kind)||QW_ELECTRICS.includes(o.kind)||QW_CONSTRUCTION_SYMBOLS.includes(o.kind)||o.rotation!==undefined){
   if(o.rotation!==undefined&&!Number.isFinite(o.rotation))throw Error('Некорректный угол');
   value.rotation=qwNum(o.rotation,-180,180,0);
  }
  if(o.kind==='torque'){
   if(o.direction!==undefined&&!['cw','ccw'].includes(o.direction))throw Error('Некорректное направление момента');
   value.direction=o.direction||'cw';
  }
  if(o.kind==='weightSet'){
   if(o.count!==undefined&&(!Number.isInteger(o.count)||o.count<2||o.count>6))throw Error('Количество грузов: 2–6');
   value.count=o.count||2;
  }
  if(o.kind==='dynamometer'){
   if(o.reading!==undefined&&(!Number.isFinite(o.reading)||o.reading<0||o.reading>100))throw Error('Показания динамометра: 0–100');
   value.reading=o.reading||0;
  }
  if(o.kind==='wireOrth'){
   if(o.bend!==undefined){
    if(!Number.isFinite(o.bend)||o.bend<0||o.bend>520)throw Error('Угол изгиба проводника вне холста');
    value.bend=o.bend;
   }
   if(o.links!==undefined){
    if(!o.links||typeof o.links!=='object'||Array.isArray(o.links))throw Error('Некорректные соединения проводника');
    const links={};
    for(const side of ['start','end'])if(o.links[side]!==undefined){
     const p=o.links[side];
     if(!p||typeof p.id!=='string'||!p.id||p.id.length>80||!['L','R','U','D'].includes(p.port))
      throw Error('Некорректный порт подключения');
     links[side]={id:p.id,port:p.port};
    }
    value.links=links;
   }
  }
  if(QW_MECHANICS.includes(o.kind)||QW_ELECTRICS.includes(o.kind)||QW_CONSTRUCTION_SYMBOLS.includes(o.kind)){
   if(o.kind!=='junction'&&!(o.kind==='wireOrth'&&o.links&&o.links.start&&o.links.end)&&Math.hypot(value.x2-value.x,value.y2-value.y)<4)
    throw Error('Размер или длина физического объекта слишком малы');
  }
  if(o.style!==undefined)value.style=qwValidateStyle(o.style);
  if(o.labelPosition!==undefined)value.labelPosition=qwLabelPosition(o.labelPosition);
  if(['polyline','arc','dimension','doubleArrow'].includes(o.kind)&&!driven){
   if(o.x<0||o.x>520||o.x2<0||o.x2>520||o.y<0||o.y>320||o.y2<0||o.y2>320)throw Error('Фигура вне холста');
   if(o.kind==='polyline'){
    if(!Array.isArray(o.vertices)||o.vertices.length<2||o.vertices.length>40)throw Error('Ломаная: 2–40 вершин');
    value.vertices=o.vertices.map(p=>{
     if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>520||p.y<0||p.y>320)throw Error('Некорректная вершина ломаной');
     return {x:p.x,y:p.y,label:qwText(p.label,20),...(p.labelPosition!==undefined?{labelPosition:qwLabelPosition(p.labelPosition)}:{})};
    });
    if(!value.vertices.some(p=>Math.hypot(p.x-value.vertices[0].x,p.y-value.vertices[0].y)>.01))throw Error('Ломаная должна иметь длину');
    value.x=Math.min(...value.vertices.map(p=>p.x));value.y=Math.min(...value.vertices.map(p=>p.y));
    value.x2=Math.max(...value.vertices.map(p=>p.x));value.y2=Math.max(...value.vertices.map(p=>p.y));
   }else if(o.kind==='arc'){
    const w=o.x2-o.x,h=o.y2-o.y;
    if(w<2||Math.abs(w-h)>.001)throw Error('Дуга: задайте окружность с радиусом от 1');
    for(const k of ['startAngle','endAngle'])if(!Number.isFinite(o[k])||Math.abs(o[k])>360)throw Error('Углы дуги: от −360 до 360°');
    if(Math.abs(o.endAngle-o.startAngle)<.01||Math.abs(o.endAngle-o.startAngle)>360)throw Error('Дуга должна иметь ненулевой угол до 360°');
    value.startAngle=o.startAngle;value.endAngle=o.endAngle;
   }else{
    if(Math.hypot(o.x2-o.x,o.y2-o.y)<.01)throw Error('Линия должна иметь длину');
    if(o.kind==='dimension'&&o.labelOffset!==undefined){
     if(!Number.isFinite(o.labelOffset)||Math.abs(o.labelOffset)<12||Math.abs(o.labelOffset)>80)throw Error('Отступ подписи: от 12 до 80 по модулю');
     value.labelOffset=o.labelOffset;
    }
   }
  }
  if(['triangle','rightTriangle','quadrilateral'].includes(o.kind)&&!driven){
   if(o.vertices!==undefined&&(!Array.isArray(o.vertices)||o.vertices.length!==(o.kind==='quadrilateral'?4:3)))throw Error('Некорректные вершины геометрической фигуры');
   const vertices=qwGeometryVertices(o);
   value.vertices=vertices.map(p=>{
    if(!p||!Number.isFinite(Number(p.x))||!Number.isFinite(Number(p.y)))throw Error('Неверные координаты вершины');
    return {x:qwNum(p.x,0,520,0),y:qwNum(p.y,0,320,0),label:qwText(p.label,20),...(p.labelPosition!==undefined?{labelPosition:qwLabelPosition(p.labelPosition)}:{})};
   });
   if(o.edgeLabels!==undefined&&(!Array.isArray(o.edgeLabels)||o.edgeLabels.length!==vertices.length))throw Error('Некорректные подписи сторон');
   value.edgeLabels=vertices.map((_,i)=>qwText(o.edgeLabels?.[i],40));
   if(o.edgeLabelPositions!==undefined){if(!Array.isArray(o.edgeLabelPositions)||o.edgeLabelPositions.length!==vertices.length)throw Error('Некорректные положения подписей сторон');value.edgeLabelPositions=o.edgeLabelPositions.map(p=>p===null?null:qwLabelPosition(p));}
  }
  return value;
 });
 const byId=new Map(result.filter(o=>o.id).map(o=>[o.id,o]));
 for(const o of result)if(o.kind==='wireOrth'&&o.links){
  for(const linked of Object.values(o.links)){
   const target=byId.get(linked.id);
   if(!target||!QW_ELECTRIC_TERMINALS.includes(target.kind)||
    !qwDiagramPorts(target).some(p=>p.port===linked.port))throw Error('Соединение с несуществующим контактом');
  }
 }
 for(const o of result)if(o.kind==='rightAngleMark'&&o.angleRef){
  const angle=byId.get(o.angleRef);
  if(!angle||angle.kind!=='angle'||!Array.isArray(angle.vertices)||angle.vertices.length!==3)throw Error('Маркер должен быть связан с углом по трём точкам');
 }
 return qwResolveDiagram(result);
}
function qwResolveDiagram(objects){
 const result=objects.map(o=>({...o})),byId=new Map(result.filter(o=>o.id).map(o=>[o.id,o])),done=new Set(),active=new Set();
 function resolve(o){if(done.has(o))return;if(active.has(o))throw Error('Циклическая связь построений');active.add(o);
  if(o.construction){
   const c=o.construction,ref=byId.get(c.reference);
   if(!ref)throw Error('Не найдена исходная фигура построения');
   resolve(ref);
   const theta=(ref.rotation||0)*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta);
   const center={x:(Math.min(ref.x,ref.x2)+Math.max(ref.x,ref.x2))/2,y:(Math.min(ref.y,ref.y2)+Math.max(ref.y,ref.y2))/2};
   const rotate=p=>({x:center.x+(p.x-center.x)*cs-(p.y-center.y)*sn,y:center.y+(p.x-center.x)*sn+(p.y-center.y)*cs});
   if(qs3Op(c)){
    const sources=qs3Refs(c).map(id=>{const target=byId.get(id);if(!target)throw Error('Не найдена опора построения: '+id);resolve(target);return target;});
    const frame=qs3Resolved(c,sources);
    if(frame&&[frame.x,frame.y,frame.x2,frame.y2].every(Number.isFinite)){Object.assign(o,frame);delete o.geometryValid;}
    else{delete o.vertices;Object.assign(o,{x:0,y:0,x2:1,y2:0,geometryValid:false});}
    o.rotation=0;
   }else if(qs2Link(c)){
    let frame=null;
    if(c.kind==='circleCenter'||c.kind==='tangentAt'){
     if(ref.kind!=='circle')throw Error('Нужна исходная окружность');
     const circle=qs2SourceShape(ref);
     if(c.kind==='circleCenter'){
      if(circle)frame={x:circle.x,y:circle.y,x2:circle.x,y2:circle.y};
     }else{
      const P=byId.get(c.other);if(P?.kind!=='point')throw Error('Для касательной нужна исходная точка');resolve(P);
      if(circle&&P.geometryValid!==false){
       const dx=P.x-circle.x,dy=P.y-circle.y,len=Math.hypot(dx,dy);
       if(len>0&&Math.abs(len-circle.r)<=1e-7*Math.max(1,circle.r))frame={x:P.x,y:P.y,x2:P.x-dy/len*40,y2:P.y+dx/len*40};
      }
     }
    }else if(c.kind==='intersection'){
     const other=byId.get(c.other);if(!other)throw Error('Не найдена вторая исходная фигура');resolve(other);
     if(![...QS2_LINEAR,'circle'].includes(ref.kind)||![...QS2_LINEAR,'circle'].includes(other.kind))throw Error('Для пересечения выберите линейный объект или окружность');
     const found=qs2IntersectShapes(qs2SourceShape(ref,qwAnnotationSides(ref)[0]),qs2SourceShape(other,qwAnnotationSides(other)[0]));
     const at=found[c.branch??0];
     if(at&&at.x>=0&&at.x<=520&&at.y>=0&&at.y<=320)frame={x:at.x,y:at.y,x2:at.x,y2:at.y};
    }else{
     if(!['triangle','rightTriangle'].includes(ref.kind))throw Error('Построение связано не с треугольником');
     if(ref.geometryValid!==false)frame=qs2TriangleFrame(qwGeometryVertices(ref).map(rotate),c.kind,c.vertex??0);
    }
    if(frame&&Object.values(frame).every(Number.isFinite)){Object.assign(o,frame);delete o.geometryValid;}
    else{Object.assign(o,{x:0,y:0,x2:o.kind==='infiniteLine'?1:0,y2:0,geometryValid:false});}
    o.rotation=0;
   }else if(ref.geometryValid===false){
    Object.assign(o,{x:0,y:0,x2:['ray','infiniteLine'].includes(o.kind)?1:0,y2:0,geometryValid:false});
   }else if(c.kind==='angleBisector'){
    delete o.geometryValid;
    if(ref.kind!=='angle')throw Error('Для биссектрисы нужен угол');
    const [start,vertex,end]=qwAngleVertices(ref),v=rotate(vertex),b=rotate(start),d=rotate(end);
    const u={x:b.x-v.x,y:b.y-v.y},w={x:d.x-v.x,y:d.y-v.y},lu=Math.hypot(u.x,u.y),lw=Math.hypot(w.x,w.y);
    if(lu<.01||lw<.01)throw Error('Стороны угла должны иметь длину');
    const sign=ref.reflex===true?-1:1,direction={x:(u.x/lu+w.x/lw)*sign,y:(u.y/lu+w.y/lw)*sign},length=Math.hypot(direction.x,direction.y);
    if(length<.01)throw Error('Нельзя построить биссектрису развёрнутого угла');
    o.x=v.x;o.y=v.y;o.x2=v.x+direction.x/length*40;o.y2=v.y+direction.y/length*40;o.rotation=0;
   }else{
    delete o.geometryValid;
    if(!['line','dashed','arrow','dimension','doubleArrow','ray','infiniteLine'].includes(ref.kind))
     throw Error('Не найдена опорная линия построения');
    if(['midpoint','perpendicularBisector'].includes(c.kind)&&!['line','dashed','arrow','dimension','doubleArrow'].includes(ref.kind))
     throw Error('Для середины или серединного перпендикуляра нужен конечный отрезок');
    const p=rotate({x:ref.x,y:ref.y}),q=rotate({x:ref.x2,y:ref.y2});
    const dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);
    if(length<.01)throw Error('Опорная линия должна иметь длину');
    if(c.kind==='midpoint'){o.x=(p.x+q.x)/2;o.y=(p.y+q.y)/2;o.x2=o.x;o.y2=o.y;}
    else if(c.kind==='perpendicularBisector'){
     o.x=(p.x+q.x)/2;o.y=(p.y+q.y)/2;o.x2=o.x-dy/length*40;o.y2=o.y+dx/length*40;
    }else{
     const perpendicular=c.kind==='perpendicular';
     o.x2=o.x+(perpendicular?-dy:dx)/length*40;o.y2=o.y+(perpendicular?dx:dy)/length*40;
    }
    o.rotation=0;
   }
  }active.delete(o);done.add(o);
 }result.forEach(resolve);
 for(const o of result)if(o.kind==='rightAngleMark'&&(o.angleRef||o.sideRefs)){
  const angle=o.sideRefs?qwSideMarkerAngle(o.sideRefs,byId):byId.get(o.angleRef);
  delete o.rotation;
  const points=qwRightAngleMarkerPoints(angle,o.size||12);
  o.angleValid=!!points;
  if(points){o.markerPoints=points;o.x=Math.min(...points.map(p=>p.x));o.y=Math.min(...points.map(p=>p.y));o.x2=Math.max(...points.map(p=>p.x));o.y2=Math.max(...points.map(p=>p.y));}
  else{const vertex=angle?.vertices[1]||{x:o.x,y:o.y};o.markerPoints=[];o.x=vertex.x;o.y=vertex.y;o.x2=vertex.x+10;o.y2=vertex.y+10;}
 }
 // A wire has geometry determined by its referenced component ports. Recompute
 // in the model before rendering, hit testing and exporting, never in CSS.
 for(const o of result)if(o.kind==='wireOrth'&&o.links){
  for(const [side,fieldX,fieldY] of [['start','x','y'],['end','x2','y2']]){
   const reference=o.links[side],target=reference&&byId.get(reference.id);
   if(!target)continue;
   const p=qwPhysicsPortPoint(target,reference.port);
   o[fieldX]=p.x;o[fieldY]=p.y;
  }
 }
 return qc3Refresh(result);
}
function qwReorder(d,id,gap,part){const i=d.tasks.findIndex(q=>q.id===id);if(i<0||!Number.isInteger(gap)||gap<0||gap>d.tasks.length)return false;const j=gap>i?gap-1:gap,q=d.tasks[i],nextPart=part===undefined?q.part:qwText(part,120);if(i===j&&q.part===nextPart)return false;d.tasks.splice(i,1);q.part=nextPart;d.tasks.splice(j,0,q);return true;}
function qwMove(d,id,delta){const i=d.tasks.findIndex(q=>q.id===id),j=i+delta;if(i<0||j<0||j>=d.tasks.length)return false;return qwReorder(d,id,delta>0?j+1:j,d.tasks[j].part);}
function qwDuplicate(d,id){const i=d.tasks.findIndex(q=>q.id===id);if(i<0)return null;const q=structuredClone(d.tasks[i]);q.id=qwId();d.tasks.splice(i+1,0,q);return q;}
function qwFromDiagnostic(q,meta={}){
 const choice=['single','multiple'].includes(q.type),options=choice?(q.choices||[]).filter(x=>x.text?.trim()):[];
 const t=qwTask(q.type==='practice'?'extended':options.length>=2?'choice':'short');
 if(t.type==='choice')t.choices=options.map(x=>x.text.trim());
 const correct=options.map((x,i)=>x.correct?i+1:null).filter(Boolean);
 t.prompt=qwText(q.prompt);if(options.length===1)t.prompt+='\n'+options[0].text;
 t.answer=qwText(q.answer);t.criteria=qwText(q.criteria);t.points=qwNum(q.points,0,100,2);
 if(q.type==='numeric'&&q.numericAnswer||correct.length){
  // Separate machine key from the teacher's explanation. Neither is pupil text.
  t.comment=t.answer;t.answer=q.type==='numeric'?qwText(q.numericAnswer,60):correct.join(', ');
  if(q.type==='numeric'&&Number(q.tolerance)>0)t.criteria=[t.criteria,'Допустимая погрешность: ±'+Number(q.tolerance)].filter(Boolean).join('\n');
 }
 t.topic=qwText(meta.topic,120);t.grade=qwText(meta.grade,24).replace(/^5[–-]6$/,'5,6');
 const difficulty={easy:'basic',medium:'advanced',hard:'high'}[meta.difficulty];
 t.source={kind:'diagnostic',id:qwText(meta.id||q.id,65),...(['physics','math','informatics','other'].includes(meta.subject)?{subject:meta.subject}:{}),...(difficulty?{difficulty}:{})};
 return t;
}
export {qwAnnotationSides,qwSideProjection,qwSideIntersection,qwFigurePosition,qwExamPublication,qwExamVariant,qwExamNumberText,qwSetFigureWidth,qwPublishSettings,qwPublishStyle,qwLabelPosition,qwPrintSettings,QW_TYPES,QW_SUBJECTS,QW_LIMITS,qwProject,qwTask,qwQuickTask,qwValidate,qwValidateGraph,qwValidateDiagram,qwMove,qwReorder,qwResolveDiagram,qwDuplicate,qwFromDiagnostic,qwGraphGridStep,qwSnapGraphPoint,qwEvaluateCurve,qwGeometryVertices,qwRegularPolygonVertices,qwAngleVertices,qwAngleMeasure,qwRightAngleMarkerPoints,qwTriangleConstruction,qwSnapDiagramPoint,qwValidateStyle,qwValidateGraphElements,qwCoordinatePreset,QW_PLOT,qwPlotXY,QW_MECHANICS,QW_ELECTRICS,qwDiagramPorts,qwNearestDiagramPort};
