/* Shared classroom examples. The shelf creates a new native, editable material using
 * the ordinary Studio transaction. No samples enter the owner's library at startup. */
const Q5_LESSONS=[
 {key:'motion',serial:'01',domain:'Механика',type:'lecture',grade:'9–10',title:'Путь и перемещение',brief:'Один график скорости, два разных ответа.',caption:'Лекция с разбором',tags:['Физика','Кинематика','Графики']},
 {key:'roots',serial:'02',domain:'Алгебра',type:'mini',grade:'9–10',title:'Когда уравнение имеет два корня?',brief:'Парабола, касание и параметр прямой.',caption:'Мини-лекция',tags:['Математика','Квадратное уравнение','Параметр']},
 {key:'battery',serial:'03',domain:'Электродинамика',type:'script',grade:'10–11',title:'Что скрывает батарейка?',brief:'Как восстановить источник по двум измерениям.',caption:'Сценарий объяснения',tags:['Физика','Постоянный ток','Эксперимент']}
];
function qoDesign05TeachingMaterial(key) {
 const spec=Q5_LESSONS.find(row=>row.key===key);if(!spec)throw Error('Неизвестный материал.');
 const d=materialNew(spec.type);Object.assign(d,{title:spec.title,subject:key==='roots'?'Математика':'Физика',topic:spec.domain,grade:spec.grade,tags:[...spec.tags]});
 const t=(source,kind='text')=>({...materialText(),kind,source});
 const eq=source=>t('$$\n'+source+'\n$$');
 const g=(model,caption)=>({id:materialId(),kind:'graph',width:64,align:'center',model:qwValidateGraph({...qwGraphDefault(),...model}),caption});
 const fig=(objects,caption)=>({id:materialId(),kind:'diagram',width:55,align:'center',model:qwValidateDiagram(objects),caption});
 const b=(title,items,time)=>({...materialBlock(),title,items,...(time?{time}:{})});
 const teal={stroke:'#146a61',width:3},clay={stroke:'#a85230',width:2.5};
 if(key==='motion'){
  d.blocks=[
   b('Когда скорость меняет знак',[
    t('Видеокамера смотрит вдоль прямого рельса. В момент включения тележка едет в положительном направлении со скоростью 3 м/с. В течение следующих пяти секунд проекция её ускорения постоянна: −1 м/с². Через три секунды скорость проходит через ноль.'),
    g({xmin:0,xmax:5,ymin:-3,ymax:4,xlabel:'t, с',ylabel:'vₓ, м/с',coordinateMode:'custom',points:[{x:0,y:3,label:''},{x:3,y:0,label:''},{x:5,y:-2,label:''}],lineStyle:teal},'01. Знак скорости меняется при t = 3 с. Прямая продолжается ниже оси времени.'),
    t('Если тележка повернула, может ли её перемещение оказаться меньше пути?','quote')]),
   b('Две площади: со знаком и без',[
    t('До остановки тележка проезжает 4,5 м вперёд: это площадь треугольника с основанием 3 с и высотой 3 м/с. После остановки она проходит 2 м назад. На графике этот треугольник лежит под осью.'),
    eq('\\Delta x=4{,}5-2=2{,}5\\ \\text{м}'),
    eq('s=4{,}5+2=6{,}5\\ \\text{м}'),
    t('Проекция перемещения учитывает направление, путь складывает длины. Направление движения и направление ускорения здесь совпадают только после поворота.')]),
   b('Проверь модель',[
    t('Изменим начало отсчёта: пусть x₀ = 10 м. Повернётся ли тележка позже? Изменится ли путь?'),
    eq('x(t)=10+3t-\\frac{t^2}{2}'),
    t('Координата точки разворота на рельсе равна 14,5 м, конечная координата 12,5 м. Смена начала отсчёта не меняет ни момент поворота, ни путь. График vₓ(t) показывает движение по прямой, а не форму рельса.')])];
 }else if(key==='roots'){
  d.blocks=[
   b('Две фигуры вместо перебора',[
    t('Сколько решений у уравнения (x − 1)² − 1 = a? Левую часть можно нарисовать один раз. Правая часть задаёт горизонтальную прямую: при изменении a она поднимается или опускается, а форма параболы не меняется.'),
    g({xmin:-2,xmax:4,ymin:-2,ymax:5,coordinateMode:'math',xlabel:'x',ylabel:'y',curveFamily:'quadratic',curve:{a:1,b:-2,c:0},curveStyle:teal,points:[],elements:[{kind:'line',x:-2,y:3,x2:4,y2:3,label:'',style:clay},{kind:'point',x:-1,y:3,label:'A'},{kind:'point',x:3,y:3,label:'B'}]},'01. При a = 3 прямая пересекает параболу в точках A(−1; 3) и B(3; 3).'),
    t('Корень уравнения здесь не точка пересечения, а её абсцисса.','quote')]),
   b('Граница между тремя случаями',[
    eq('(x-1)^2=a+1'),
    t('Квадрат действительного числа неотрицателен. Если a < −1, решений нет. Если a = −1, остаётся единственный корень x = 1: это касание в вершине. Если a > −1, горизонталь пересекает обе ветви.'),
    eq('x_{1,2}=1\\pm\\sqrt{a+1}'),
    t('Говоря «два корня», уточняем: речь о двух различных действительных значениях.')]),
   b('Обратная задача',[
    t('Подбери параметр так, чтобы расстояние между корнями на числовой прямой равнялось шести.'),
    eq('|x_2-x_1|=2\\sqrt{a+1}=6'),
    t('Получаем a = 8. Корни −2 и 4 симметричны относительно x = 1; расстояние между ними действительно равно 6.')])];
 }else{
  const ln=(kind,x,y,x2,y2,label='')=>({kind,x,y,x2,y2,label});
  d.blocks=[
   b('Напряжение изменилось. Почему?',[
    t('Без нагрузки точный вольтметр показывает почти 4,5 В. После подключения резистора показание становится меньше. Куда делась разность? В нашей модели реальный источник состоит из идеальной ЭДС и последовательного внутреннего сопротивления.'),
    fig([ln('cell',110,72,194,128),ln('line',194,100,235,100),ln('resistor',235,72,325,128,'r'),ln('line',325,100,380,100),ln('line',380,100,380,220),ln('line',302,220,380,220),ln('resistor',175,192,302,248,'R'),ln('line',110,220,175,220),ln('line',110,100,110,220)],'01. Эквивалентная схема: источник ЭДС, внутреннее сопротивление r и внешняя нагрузка R.'),
    t('В кадре оставьте сначала источник и внешнюю нагрузку. Затем укажите на r: это элемент модели, а не обязательно отдельная деталь.','note')],'00:00–00:18'),
   b('Измеряем наклон',[
    t('В первом опыте I = 0,4 А и U = 3,9 В; во втором I = 0,8 А и U = 3,3 В. Температуру и степень заряда считаем неизменными. На горизонтальной оси откладываем ток, на вертикальной напряжение на клеммах.'),
    g({xmin:0,xmax:1,ymin:0,ymax:5,step:0.5,xlabel:'I, А',ylabel:'U, В',points:[{x:0.4,y:3.9,label:'A'},{x:0.8,y:3.3,label:'B'}],connected:false,elements:[{kind:'line',x:0,y:4.5,x2:1,y2:3,label:'',style:teal}]},'02. A и B получены измерением. Пересечение продолженной прямой с осью U даёт ЭДС модели.'),
    eq('U=ℰ-Ir'),
    t('Падение напряжения на 0,6 В при увеличении тока на 0,4 А даёт r = 1,5 Ом. Затем ЭДС = 3,9 В + 0,4 А · 1,5 Ом = 4,5 В.')],'00:18–00:50'),
   b('Предсказание для третьего резистора',[
    t('Подключим нагрузку 7,5 Ом. Сначала найдём ток во всей цепи, затем напряжение на внешнем резисторе.'),
    eq('I=\\frac{ℰ}{R+r}=0{,}50\\ \\text{А}'),
    eq('U=IR=3{,}75\\ \\text{В}'),
    t('Проверка: на внутреннем сопротивлении падает 0,75 В; вместе с 3,75 В на нагрузке это 4,5 В. При нагреве или разряде параметры источника могут измениться. Не проверяйте модель коротким замыканием.')],'00:50–01:10')];
 }
 return materialValidate(d);
}
/* Thumbnail size is editorial, but geometry, axis labels, marked points and circuit
 * components must come from the same editable teaching material as the document. */
const qoLessonMiniatures=new Map();
function qoStudioLessonProof(key){
 if(qoLessonMiniatures.has(key))return qoLessonMiniatures.get(key);
 const d=qoDesign05TeachingMaterial(key),item=d.blocks.flatMap(b=>b.items).find(i=>i.kind==='graph'||i.kind==='diagram');
 let svg;
 if(item.kind==='diagram'){
  const t=document.createElement('template');t.innerHTML=materialScienceSVG(item);const native=t.content.firstElementChild;
  const xs=item.model.flatMap(o=>[o.x,o.x2]),ys=item.model.flatMap(o=>[o.y,o.y2]),x=Math.min(...xs),y=Math.min(...ys);
  // Print geometry and labels are untouched; trim the blank page around this figure.
  native.setAttribute('viewBox',[x-20,y-29,Math.max(...xs)-x+40,Math.max(...ys)-y+54].join(' '));
  native.removeAttribute('style');native.setAttribute('class','sd01-mini-circuit');native.setAttribute('width','116');native.setAttribute('height','80');
  svg=native.outerHTML;
 }else{
  const g=item.model,X=x=>12+(x-g.xmin)*92/(g.xmax-g.xmin),Y=y=>67-(y-g.ymin)*54/(g.ymax-g.ymin);
  const n=v=>Number(v.toFixed(3)),pt=(x,y)=>n(X(x))+' '+n(Y(y));
  const line=(x,y,u,v,cls)=>'<path class="'+cls+'" d="M'+pt(x,y)+'L'+pt(u,v)+'"/>';
  let ink='';
  for(let i=0;i<=4;i++)ink+=line(g.xmin+(g.xmax-g.xmin)*i/4,g.ymin,g.xmin+(g.xmax-g.xmin)*i/4,g.ymax,'qo-sample-grid');
  for(let i=0;i<=3;i++)ink+=line(g.xmin,g.ymin+(g.ymax-g.ymin)*i/3,g.xmax,g.ymin+(g.ymax-g.ymin)*i/3,'qo-sample-grid');
  ink+=line(g.xmin,0,g.xmax,0,'qo-sample-axis')+line(0,g.ymin,0,g.ymax,'qo-sample-axis');
  if(g.curveFamily==='quadratic'){
   const {a,b,c}=g.curve,evalY=x=>a*x*x+b*x+c,lo=g.xmin,hi=g.xmax,mid=(lo+hi)/2;
   ink+='<svg x="12" y="13" width="92" height="54" viewBox="12 13 92 54"><path class="qo-sample-curve" d="M'+pt(lo,evalY(lo))+' Q'+pt(mid,2*evalY(mid)-(evalY(lo)+evalY(hi))/2)+' '+pt(hi,evalY(hi))+'"/></svg>';
  }else if(g.connected&&g.points.length)ink+='<path class="qo-sample-curve" d="M'+g.points.map(p=>pt(p.x,p.y)).join(' L')+'"/>';
  for(const el of g.elements||[])if(el.kind==='line')ink+=line(el.x,el.y,el.x2,el.y2,'qo-sample-level');
  const points=g.elements?.filter(e=>e.kind==='point')||[];
  if(!points.length)points.push(...g.points.filter(p=>p.y===0));
  for(const p of points)ink+='<circle class="qo-sample-point" cx="'+n(X(p.x))+'" cy="'+n(Y(p.y))+'" r="2.3"/>';
  svg=ink+'<text x="104" y="'+n(Y(0)-4)+'">'+esc(g.xlabel.split(',')[0])+'</text><text x="'+n(X(0)+3)+'" y="12">'+esc(g.ylabel.split(',')[0])+'</text>';
 }
 qoLessonMiniatures.set(key,svg);return svg;
}
const QO_DOCUMENT_PROOFS={
 new:'<path class="qo-sample-axis" d="M17 11h81v57H17zM17 25h81M17 39h81M17 53h81M43 11v57m26-57v57"/><path class="qo-sample-curve" d="M17 11h26v14H17z"/>',
 schedule:'<path class="qo-sample-axis" d="M16 16h84v50H16zM16 29h84m-63 0v37m21-37v37m21-37v37"/><path class="qo-sample-curve" d="M29 11v10m57-10v10M21 36h11m12 13h8m10-11h13m9 17h11"/>',
 journal:'<path class="qo-sample-axis" d="M14 13h88v54H14zM14 25h88M35 25v42M14 39h88M14 53h88"/><path class="qo-sample-curve" d="M19 31h9m11 1h28m-47 15h7m12 0h41m-60 14h7m12 0h24"/>',
 budget:'<path class="qo-sample-axis" d="M13 18v48h92M21 24h24m-24 8h17"/><path class="qo-sample-area" d="M49 65V47h10v18zm19 0V33h10v32zm19 0V17h10v48z"/><path class="qo-sample-curve" d="M48 65V47h11v18m9 0V33h10v32m9 0V17h10v48"/>',
 'writer-blank':'<path class="qo-sample-axis" d="M35 7h38l10 10v56H35zM73 7v11h10"/><path class="qo-sample-curve" d="M44 24v10"/>',
 'writer-lesson':'<path class="qo-sample-axis" d="M32 6h51v67H32zM39 32h36m-36 6h31m-31 16h37m-37 6h24"/><path class="qo-sample-curve" d="M39 17h28m-28 9h20m-20 21h19"/>',
 'writer-letter':'<path class="qo-sample-axis" d="M31 7h54v67H31zM39 37h38m-38 6h34m-34 6h37m-37 7h21"/><path class="qo-sample-curve" d="M61 17h16m-11 5h11m-38 8h13m11 33 4-4 3 2 6-4"/>',
 'slides-blank':'<path class="qo-sample-axis" d="M14 15h89v50H14z"/><path class="qo-sample-curve" d="M23 24v10"/>',
 'slides-lesson':'<path class="qo-sample-axis" d="M11 13h86v48H11zm7 53h85V21M18 34h25m-25 7h19"/><path class="qo-sample-curve" d="M18 24h43m-7 27 9-13 9 7 11-16"/>',
 'slides-report':'<path class="qo-sample-axis" d="M12 14h89v51H12zM24 47h38m-38 6h28"/><path class="qo-sample-curve" d="M23 24v16m6-11h47m-47 7h34"/>'
};
function qoTemplateSample({subject,title,brief,proof,action,accessibleName,onCreate}){
 const button=document.createElement('button');button.type='button';button.className='qo-template-sample';button.dataset.qoCommand='launch';button.setAttribute('aria-label',accessibleName);
 const art=document.createElement('span');art.className='qo-sample-art';art.setAttribute('aria-hidden','true');art.innerHTML='<svg viewBox="0 0 116 80" fill="none" focusable="false">'+proof+'</svg>';
 const copy=document.createElement('span');copy.className='qo-sample-copy';const add=(cls,tag,text)=>{const e=document.createElement(tag);e.className='qo-sample-'+cls;e.textContent=text;copy.append(e);};
 add('subject','small',subject);add('title','strong',title);add('brief','span',brief);add('launch','span',action);button.append(art,copy);button.onclick=onCreate;return button;
}
function qoDesign05TeachingShelf(root) {
 if(root.querySelector('[data-q5-lessons]'))return;
 const host=root.querySelector('.ms-directory-main');if(!host)return;
 const shelf=document.createElement('details');shelf.dataset.q5Lessons='';shelf.className='ms-teaching-examples qo-sample-shelf';shelf.open=!materialSession.rows.length;
 const summary=document.createElement('summary');summary.innerHTML='<strong>Учебные шаблоны</strong><span>3 образца</span>';shelf.append(summary);
 const hint=document.createElement('p');hint.textContent='Выбор создаст отдельный материал. Каждый образец можно использовать снова.';shelf.append(hint);
 const choices=document.createElement('div');choices.className='ms-teaching-choices qo-sample-grid-list';
 for(const row of Q5_LESSONS){
  const button=qoTemplateSample({subject:(row.key==='roots'?'Математика':'Физика')+' · '+row.grade+' кл.',title:row.title,brief:row.brief,proof:qoStudioLessonProof(row.key),action:'Создать по шаблону',accessibleName:'Создать материал из образца: '+row.title,onCreate:()=>{if(materialSession.busy||!root.isConnected)return;const doc=qoDesign05TeachingMaterial(row.key);void materialAction(async()=>{await materialAdd(doc);materialSession.screen='editor';},()=>materialControl('title')?.focus());}});
  button.dataset.q5Lesson=row.key;choices.append(button);
 }
 shelf.append(choices);host.querySelector('header').after(shelf);
}
/* Existing controls and event targets stay in place, including the native popovers,
 * selection bookmarks and keyboard editing. Only the typesetting groups fold. */
let q5TypesettingOpen=false;
function qoDesign05TeachingDesk(root){
 if(!['precision','editorial','professional'].includes(document.documentElement.dataset.qoArtDirection))return;
 const toolbar=root.querySelector('.ms-editor>.ms-tools');if(!toolbar||toolbar.querySelector('.q5-typeset'))return;
 const groups=Array.from(toolbar.children);if(groups.length!==7)return;
 groups.slice(1,5).forEach((group,i)=>{group.classList.add('q5-type-group');group.id='q5-type-group-'+i;});
 const b=document.createElement('button');b.type='button';b.className='q5-typeset';
 b.innerHTML='<span aria-hidden="true">Aa</span> Набор и абзац';b.setAttribute('aria-controls',groups.slice(1,5).map(e=>e.id).join(' '));
 b.onmousedown=e=>e.preventDefault();
 const draw=()=>{toolbar.classList.toggle('q5-type-folded',!q5TypesettingOpen);b.setAttribute('aria-expanded',String(q5TypesettingOpen));};
 b.onclick=()=>{q5TypesettingOpen=!q5TypesettingOpen;draw();};groups[0].after(b);draw();
}
