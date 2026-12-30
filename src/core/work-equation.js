// Templates feed the existing parser. Squares are transient edit stops only.
function qwEquationCatalogue(){
 const fn=(name,power=false)=>[name+(power?'²':''),name+(power?' в степени':' с аргументом'),
  '\\'+name+(power?'^{□}':'')+'\\left(□\\right)'];
 const units=(symbols)=>symbols.map(([label,unit])=>[label,label,'\\mathrm{'+unit+'}']);
 const chars=list=>list.split(' ').map(ch=>[ch,ch,ch]);
 return {
  'Алгебра':[
   ['logₐ x','Логарифм по основанию','\\log_{□}\\left(□\\right)'],fn('lg'),fn('ln'),
   ['Cₙᵏ','Число сочетаний','C_{□}^{□}'],['Aₙᵏ','Число размещений','A_{□}^{□}'],['Pₙ','Перестановки','P_{□}'],
   ['(ⁿₖ)','Биномиальный коэффициент','\\binom{□}{□}'],['[⋮','Совокупность','\\begin{aligned}□\\\\□\\end{aligned}'],
   ...['(;)','[;]','(;]','[;)'].map(v=>[v,'Интервал '+v,'\\left'+v[0]+'□;□\\right'+v[2]]),
   ...chars('ℕ ℤ ℚ ℝ ℂ ∈ ∉ ⊂ ∩ ∪ ∅ ∞ ⇒ ⇔')],
  'Тригонометрия':[...['sin','cos','tg','ctg','arcsin','arccos','arctg','arcctg'].map(v=>fn(v)),
   ...['sin','cos','tg','ctg'].map(v=>fn(v,true)),['°','Градусная мера','□°'],...chars('π α β γ φ')],
  'Геометрия':[['∠','Угол','∠□'],['△','Треугольник','△□'],['∥','Параллельность','∥'],['⊥','Перпендикулярность','⊥'],
   ['∼','Подобие','∼'],['≅','Равенство фигур','≅'],['AB̅','Отрезок','\\overline{□}'],['AB→','Направленный отрезок','\\overrightarrow{□}'],...chars('° ≡ π')],
  'Анализ':[['f′','Первая производная','{□}′'],['f″','Вторая производная','{□}″'],['dy/dx','Производная по переменной','\\frac{d□}{d□}'],
   ['lim','Предел функции','\\lim_{□→□}□'],['Σ','Сумма с пределами','\\sum_{□=□}^{□}□'],
   ['∫','Неопределённый интеграл','\\int □\\mathrm{d}□'],['∫ₐᵇ','Определённый интеграл','\\int_{□}^{□}□\\mathrm{d}□'],...chars('∞ ∂ ∇ →')],
  'Физика':[['vₓ','Проекция','{□}_{x}'],['v₀','Начальное значение','{□}_{0}'],['vₖ','Конечное значение','{□}_{\\mathrm{к}}'],
   ['Δ','Приращение','Δ□'],['a⃗ · b⃗','Скалярное произведение','\\vec{□}·\\vec{□}'],['a⃗ × b⃗','Векторное произведение','\\vec{□}×\\vec{□}'],
   ['× 10ⁿ','Научная запись','□×{10}^{□}'],['v⃗₀','Вектор с индексом','\\vec{□}_{□}'],...chars('≈ ∝ ± ∓ ω λ ρ μ ε η ν Φ Ω')],
  'Единицы':units([['м/с','м/с'],['м/с²','м/с^{2}'],['кг/м³','кг/м^{3}'],['Н/м','Н/м'],['Дж/(кг·°C)','Дж/(кг·°C)'],['Дж/кг','Дж/кг'],['Н·м','Н·м'],['Вт','Вт'],['Па','Па'],['Ом','Ом'],
   ['m/s','m/s'],['m/s²','m/s^{2}'],['kg/m³','kg/m^{3}'],['N/m','N/m'],['J/(kg·°C)','J/(kg·°C)'],['J/kg','J/kg'],['N·m','N·m'],['W','W'],['Pa','Pa'],['Ω','Ω']]),
  'Греческие':chars('α β γ δ ε ϵ ζ η θ ϑ ι κ ϰ λ μ ν ξ ο π ϖ ρ ϱ σ ς τ υ φ ϕ χ ψ ω Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω')
 };
}

// A slot carries its own mathematical axis. Child ascent and descent may be
// unequal (nested fractions, a high exponent, a vector accent or a radical).
function qwBalanceEquation(build){
 const axis=new WeakMap();
 function layout(row){
  const children=[...row.children];
  for(const el of children){
   if(el.tagName==='INPUT'){axis.set(el,el.offsetHeight/2);continue;}
   for(const part of el.children)layout(part);
   const base=el.firstElementChild,k=el.dataset.node;
   const pivot=['frac','binom'].includes(k)?base.offsetTop+base.offsetHeight:
    ['cases','aligned'].includes(k)?el.offsetHeight/2:
    ['sum','integral','limit'].includes(k)?(base.offsetTop+(el.children[1]?.offsetHeight||0))/2:
    base.offsetTop+axis.get(base);
   axis.set(el,pivot);
  }
  const top=Math.max(...children.map(el=>axis.get(el)));
  for(const el of children)el.style.marginTop=(top-axis.get(el))+'px';
  axis.set(row,top+parseFloat(getComputedStyle(row).paddingTop));
 }
 if(!build.hidden)layout(build.firstElementChild);
}
/* Visual slots serialize to the same notation as the document and its MathML preview. */
// Every slot already has a text input on either side of each structure.
// DOM order includes those parent positions as well as all nested fields.
function qwEquationBoundary(lengths,index,offset,step){
 if(offset!==(step<0?0:lengths[index]))return null;
 const next=index+step;
 return next<0||next>=lengths.length?null:{index:next,offset:step<0?lengths[next]:0};
}
function qwEquationVertical(kind,index,count,step){
 const order=['cases','aligned'].includes(kind)?Array.from({length:count},(_,i)=>i):({
  frac:[0,1],binom:[0,1],sub:[0,1],sup:[1,0],subsup:[2,0,1],root:[1,0],sum:[1,0],integral:[1,0]
 })[kind];
 return order?.[order.indexOf(index)+step]??-1;
}
const QW_EQ_SIZES=[75,100,110,125,150,175,200];
function qwNextEquationSize(size,dir){
 return (dir>0?QW_EQ_SIZES.find(n=>n>size):QW_EQ_SIZES.findLast(n=>n<size))??Math.max(50,Math.min(400,size+dir*25));
}
function qwEquationSettings(d,current,refresh){
 const key='qo.formula.percent.v1';
 let preferred=125;
 try{const saved=Number(localStorage.getItem(key));if(saved>=50&&saved<=400&&Number.isInteger(saved))preferred=saved}catch{}
 const initial={size:current.size||preferred,mode:current.mode};
 const bar=document.createElement('div');bar.className='qw-eq-layout';
 bar.innerHTML='<div class="eq-options"><button type="button" data-position="inline">В строке</button><button type="button" data-position="block">Отдельно</button></div>'+
  '<div class="eq-options" data-eq-align>'+['left','center','right'].map((side,i)=>{
   const x=[1,4,7][i],title=['По левому краю','По центру','По правому краю'][i];
   return '<button type="button" data-eq-side="'+side+'" title="'+title+'" aria-label="'+title+'"><svg width="18" height="16" viewBox="0 0 18 16" stroke="currentColor" stroke-width="1.6"><path d="M1 2H17M'+x+' 6h10M1 10H17M'+x+' 14h10"/></svg></button>';
  }).join('')+'</div>'+
  '<label>Размер в документе <span class="eq-number"><button type="button" data-step="-1" title="Уменьшить формулу" aria-label="Уменьшить формулу">'+qoWorkIcon('zoom-out',16)+'</button>'+
  '<input type="number" min="50" max="400" step="1" aria-label="Размер формулы в процентах" data-eq-size> %'+
  '<select data-eq-preset aria-label="Готовые размеры"><option value="">Свой размер</option>'+QW_EQ_SIZES.map(n=>'<option value="'+n+'">'+n+' %</option>').join('')+'</select>'+
  '<button type="button" data-step="1" title="Увеличить формулу" aria-label="Увеличить формулу">'+qoWorkIcon('zoom-in',16)+'</button></span></label>'+
  '<label class="qo-choice" title="Запомнить размер для новых формул после применения"><input type="checkbox" data-eq-default><span>Для новых</span></label>'+
  '<button type="button" data-eq-png title="Скачать формулу на прозрачном фоне">PNG ↓</button>';
 d.querySelector('.qw-eq-panes').before(bar);
 const field=bar.querySelector('[data-eq-size]'),preset=bar.querySelector('select'),save=bar.querySelector('[data-eq-default]');
 let mode=initial.mode,side=mode==='inline'?'center':mode;
 field.value=initial.size;
 function update(){
  bar.querySelector('[data-eq-align]').hidden=mode==='inline';
  for(const el of bar.querySelectorAll('[data-position]'))el.ariaPressed=String((el.dataset.position==='inline')===(mode==='inline'));
  for(const el of bar.querySelectorAll('[data-eq-side]'))el.ariaPressed=String(el.dataset.eqSide===side);
  preset.value=QW_EQ_SIZES.includes(+field.value)?field.value:'';
  d.style.setProperty('--eq-result',Math.max(.5,Math.min(4,Number(field.value)/100)));
 }
 update();
 field.oninput=()=>{update();refresh()};
 preset.onchange=()=>{if(!preset.value){field.focus();field.select();return}field.value=preset.value;field.oninput()};
 bar.onclick=e=>{
  const button=e.target.closest('button');
  if(!button||button.hasAttribute('data-eq-png'))return;
  if(button.dataset.position)mode=button.dataset.position==='block'?side:'inline';
  if(button.dataset.eqSide)mode=side=button.dataset.eqSide;
  if(button.dataset.step)field.value=qwNextEquationSize(Number(field.value),+button.dataset.step);
  update();refresh();
 };
 return {
  value:()=>qwEquationFormat(field.value,mode),
  changed:()=>mode!==initial.mode||+field.value!==initial.size||save.checked,
  commit:()=>{if(save.checked)localStorage.setItem(key,field.value)}
 };
}
async function qwEquationPNG(source,size){
 const {markup,box}=qwEquationVector({version:3,source,color:'#162840'});
 const url=URL.createObjectURL(new Blob([markup],{type:'image/svg+xml'}));
 try{
  const image=new Image();image.src=url;await image.decode();
  const canvas=document.createElement('canvas'),k=size/100*4;
  if(Math.max(box[2],box[3])*k>16384||box[2]*box[3]*k*k>32000000)throw Error('Слишком большая формула для PNG');
  canvas.width=Math.ceil(box[2]*k);canvas.height=Math.ceil(box[3]*k);
  canvas.getContext('2d').drawImage(image,0,0,box[2]*k,box[3]*k);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  if(!blob)throw Error('Не удалось создать PNG');
  await download('Формула.png',blob,'image/png');
 }finally{URL.revokeObjectURL(url)}
}
// Search by exact symbol, Russian description, category, or supported source command.
function qwEquationPaletteMatches(library,query){
 const words=String(query||'').trim().toLocaleLowerCase('ru').split(/\s+/).map(w=>w.replace(/^\\(?=[a-z])/i,'')).filter(Boolean);
 if(!words.length)return [];
 return [...library].filter(([key,item])=>{const hay=[key,...item].join(' ').toLocaleLowerCase('ru');return words.every(w=>hay.includes(w));}).map(([key])=>key);
}
// MathML annotations in the unfinished preview only. The real parser and
// published formula are untouched; mspace creates genuine layout space.
function qwSpaceEquationPreview(preview){
 const ns='http://www.w3.org/1998/Math/MathML';
 const hole=node=>node?.matches('.qw-eq-hole')||!!node?.querySelector('.qw-eq-hole');
 for(const scripts of preview.querySelectorAll('msub,msup,msubsup')){
  const parts=[...scripts.children];if(parts.length<2||!parts.some(hole))continue;
  const base=parts[0],wrap=preview.ownerDocument.createElementNS(ns,'mrow'),pad=preview.ownerDocument.createElementNS(ns,'mspace');
  pad.setAttribute('width','6px');pad.setAttribute('aria-hidden','true');pad.dataset.eqEditSpace='';
  base.replaceWith(wrap);wrap.append(base,pad);
 }
}
function qwEquationEditor(initial,onApply,display=false,onCancel=()=>{},validate=()=>{},inkColor=null,format=null){
 const structures={
  aligned:['Совокупность','[⋮','Первая строка','Вторая строка'],bar:['Отрезок','AB̅','Над чертой'],binom:['Биномиальный коэффициент','(ⁿₖ)','Верхнее число','Нижнее число'],
  frac:['Дробь','½','Числитель','Знаменатель'],sqrt:['Квадратный корень','√','Подкоренное выражение'],root:['Корень степени n','ⁿ√','Подкоренное выражение','Степень корня'],
  sub:['Нижний индекс','xᵢ','Основание','Индекс'],sup:['Степень','x²','Основание','Показатель'],subsup:['Индекс и степень','xᵢ²','Основание','Индекс','Показатель'],
  vec:['Вектор','→','Под стрелкой'],fence:['Скобки','(□)','В скобках'],abs:['Модуль','|□|','Под модулем'],
  cases:['Система','{⋮','Первая строка','Вторая строка'],sum:['Сумма','∑','Нижний предел','Верхний предел'],integral:['Интеграл','∫','Нижний предел','Верхний предел'],limit:['Предел','lim','Переход'],
  upright:['Прямое начертание','м/с','Единица или функция'],group:['Группа','□','Выражение']
 };
 const icons={
  frac:'M8 2h8v7H8zM3 12h18M8 15h8v7H8z',
  sub:'M2 5h11v11H2zM16 15h6v6h-6z',
  sup:'M2 8h11v11H2zM16 2h6v6h-6z',
  subsup:'M2 6.5h11v11H2zM16 1h6v6h-6zM16 17h6v6h-6z',
  sqrt:'M2 13l3-2 4 9L13 4h9M14 10h7v8h-7z',
  root:'M2 14l3-2 4 9L13 4h9M14 10h7v8h-7zM2 3h5v5H2z',
  vec:'M3 6h18l-4-4m4 4-4 4M7 12h10v9H7z',
  cases:'M9 2Q5 2 5 6v3q0 3-3 3 3 0 3 3v3q0 4 4 4M12 3h9v7h-9zM12 14h9v7h-9z'
 };
 const icon=k=>'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>';
 const hints=['Меньше или равно','Больше или равно','Не равно','Приблизительно равно','Плюс-минус','Умножение точкой','Умножение крестом','Стрелка вправо','Пи','Ро','Дельта','Бесконечность'];
 const button=(key,title,label)=>'<button type="button" data-eq-tool="'+key+'" title="'+title+'" aria-label="'+title+'">'+label+'</button>';
 const tools=Object.entries(structures).filter(([k])=>!['group','bar','aligned','binom'].includes(k)).map(([k,[t,l]])=>button(k,t,icons[k]?icon(k):l)).join('');
 const symbols=['· × ÷ ± = ≠ ≈ ≤ ≥ ∝ → ← ↔ ∞ ° ∂ ∇','α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω','Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω','sin cos tg ctg arcsin arccos arctg arcctg tan cot ln lg log min max exp'];
 const choices=symbols.map((group,i)=>'<select data-eq-symbol aria-label="'+['Операторы','Строчные греческие','Прописные греческие','Функции'][i]+'"><option value="">'+['Операторы','α β γ','Α Β Γ','Функции'][i]+'</option>'+group.split(' ').map(v=>'<option>'+v+'</option>').join('')+'</select>').join('');
 const catalogue=qwEquationCatalogue(),groups=['Основные',...Object.keys(catalogue),'Недавние','Избранное'];
 const palette='<section class="qx-math-library" aria-label="Инструменты вставки"><h3>Инструменты вставки</h3><div class="eq-library-search"><label>Палитра <input type="search" maxlength="80" data-eq-search placeholder="Символ, шаблон или команда" aria-label="Поиск в палитре формул"></label><small data-eq-count role="status"></small></div><nav class="eq-groups" aria-label="Категории формул">'+groups.map((v,i)=>'<button type="button" data-eq-group="'+i+'" aria-pressed="'+(i===0)+'">'+v+'</button>').join('')+'</nav>';
 qwStudyFonts();
 const d=qwDialog('Редактор формулы',palette+'<div class="eq-kit"><h4>Конструкции</h4><div class="qw-eq-tools" role="group" aria-label="Математические конструкции">'+tools+'</div><h4>Операции и знаки</h4><div class="qw-eq-tools" role="group" aria-label="Операторы и символы">'+['≤','≥','≠','≈','±','·','×','→','π','ρ','Δ','∞'].map((v,i)=>button(v,hints[i],v)).join('')+'</div><div class="eq-quick-lists"><h4>Полные списки символов</h4>'+choices+'</div></div><div class="qw-eq-tools eq-shelf" hidden></div></section><section class="qx-math-work" aria-label="Рабочее выражение"><div class="eq-controls"><button type="button" data-eq-star aria-pressed="false" title="Включите, затем выберите команду">В избранное</button><span data-eq-tip>Tab — следующее поле · Alt + щелчок — выделить</span><label>Масштаб редактора <select data-eq-zoom><option>75%</option><option selected>100%</option><option>125%</option><option>150%</option><option>200%</option></select></label></div><div class="qw-eq-panes"><section><strong>Выражение</strong><div data-eq-build></div></section><section><strong>Предпросмотр</strong><div data-eq-preview></div></section></div><div class="qw-eq-status"><div data-eq-rows hidden><button data-eq-more>Добавить строку системы</button> <button data-eq-less>Убрать последнюю строку</button></div><p data-eq-error role="status"></p></div><details data-eq-code><summary>Исходный код LaTeX</summary><textarea maxlength="600" aria-label="Исходный код формулы"></textarea></details></section>','<button data-eq-undo title="Отменить действие" aria-label="Отменить действие">'+qoWorkIcon('undo',16)+'</button><button data-eq-redo title="Повторить действие" aria-label="Повторить действие">'+qoWorkIcon('redo',16)+'</button><button data-eq-cancel>Отмена</button><button class="qw-primary" data-eq-apply>Применить</button>',false,null,'qw-formula-dialog');
 d.classList.add('qw-equation-editor');
 // The category strip scrolls independently on narrow logical viewports.
 // Its explicit arrows take permanent reserved slots so enabling an arrow
 // on scroll does not move the search or any work panel.
 const nav=d.querySelector('.eq-groups'),navShell=document.createElement('div');
 navShell.className='eq-nav-shell';nav.before(navShell);navShell.append(nav);
 const moveNav=(direction,label)=>{const b=document.createElement('button');b.type='button';b.className='eq-nav-scroll';b.textContent=direction<0?'‹':'›';b.title=label;b.setAttribute('aria-label',label);
  b.onclick=()=>nav.scrollBy({left:direction*Math.max(60,nav.clientWidth*.68),behavior:'auto'});return b;};
 const prevNav=moveNav(-1,'Прокрутить категории влево'),nextNav=moveNav(1,'Прокрутить категории вправо');
 nav.before(prevNav);nav.after(nextNav);
 const navState=()=>{prevNav.disabled=nav.scrollLeft<=1;nextNav.disabled=nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-1;};
 const navObserver=new ResizeObserver(navState);navObserver.observe(nav);nav.addEventListener('scroll',navState,{passive:true});
 nav.addEventListener('focusin',e=>{const b=e.target.closest('button');if(!b)return;const a=nav.getBoundingClientRect(),r=b.getBoundingClientRect();
  if(r.left<a.left)nav.scrollLeft+=r.left-a.left;else if(r.right>a.right)nav.scrollLeft+=r.right-a.right;
 });
 d.addEventListener('close',()=>navObserver.disconnect(),{once:true});navState();
 for(const menu of d.querySelectorAll('[data-eq-symbol]'))menu.title=menu.getAttribute('aria-label');
 const toolbar=d.querySelector('.eq-controls');toolbar.querySelector('[data-eq-tip]').title='Tab — следующее поле · Shift+Tab — предыдущее · Alt + щелчок — выделить';

 const find=s=>d.querySelector(s),build=find('[data-eq-build]'),preview=find('[data-eq-preview]'),error=find('[data-eq-error]'),code=find('textarea'),details=find('details'),apply=find('[data-eq-apply]');
 const layout=format?qwEquationSettings(d,format,refresh):null;
 const search=find('[data-eq-search]'),count=find('[data-eq-count]'),shelf=find('.eq-shelf'),star=find('[data-eq-star]'),zoom=find('[data-eq-zoom]');
 const storeKey='qo.formula.palette.v1',prefs={recent:[],stars:[]};
 try{const saved=JSON.parse(localStorage.getItem(storeKey));for(const key in prefs)if(Array.isArray(saved?.[key]))prefs[key]=saved[key].filter(k=>typeof k==='string').slice(0,40)}catch{}
 const library=new Map();
 for(const el of d.querySelectorAll('[data-eq-tool]')){
  const key=el.dataset.eqTool;library.set(key,[structures[key]?.[1]||el.textContent||el.title,el.title]);
 }
 for(const [group,items] of Object.entries(catalogue))for(const item of items)library.set(group+'|'+item[0],item);
 for(const option of d.querySelectorAll('[data-eq-symbol] option'))if(option.value&&!library.has(option.value))library.set(option.value,[option.value,option.textContent]);
 let group=0;
 function showGroup(index){
  group=index;
  const q=search.value.trim();d.querySelectorAll('[data-eq-group]').forEach((el,i)=>el.setAttribute('aria-pressed',String(!q&&i===index)));
  find('.eq-kit').hidden=!!q||!!group;shelf.hidden=!q&&!group;count.textContent='';
  if(shelf.hidden)return;
  const name=groups[group];shelf.dataset.eqDense=String(!q&&name==='Греческие');const items=q?qwEquationPaletteMatches(library,q):(catalogue[name]?.map(([k])=>name+'|'+k)||(name==='Недавние'?prefs.recent:prefs.stars));
  if(!q&&group===1)items.unshift('sub','sup','subsup');
  if(q)count.textContent=items.length>40?'Первые 40 из '+items.length:'Найдено: '+items.length;
  shelf.scrollTop=0;shelf.replaceChildren();
  for(const key of (q?items.slice(0,40):items)){
   const item=library.get(key);if(!item)continue;
   const el=document.createElement('button');el.type='button';el.dataset.eqItem=key;el.title=item[1];el.setAttribute('aria-label',item[1]);if(icons[key])el.innerHTML=icon(key);else el.textContent=item[0];
   el.classList.toggle('is-favorite',prefs.stars.includes(key));el.disabled=raw;shelf.append(el);
  }
  if(!shelf.childElementCount){const note=document.createElement('p');note.className='eq-library-empty';note.textContent=q?'Совпадений нет. Попробуйте другое название или символ.':name==='Недавние'?'Здесь появятся последние команды':'Включите «В избранное» и выберите команду в любом разделе';shelf.append(note);}
 }
 function use(key){
  if(raw)return;
  if(star.ariaPressed==='true'){
   prefs.stars=prefs.stars.includes(key)?prefs.stars.filter(k=>k!==key):[key,...prefs.stars].slice(0,40);
   star.ariaPressed='false';star.textContent='В избранное';showGroup(group);
   for(const el of d.querySelectorAll('[data-eq-tool]'))el.classList.toggle('is-favorite',prefs.stars.includes(el.dataset.eqTool));
  }else{
   const template=library.get(key)?.[2];
   if(template){try{splice(template,true)}catch(ex){error.textContent=ex.message;return}}
   else insert(key,Object.hasOwn(structures,key)?null:key);
   prefs.recent=[key,...prefs.recent.filter(k=>k!==key)].slice(0,20);
   if(groups[group]==='Недавние')showGroup(group);
  }
  try{localStorage.setItem(storeKey,JSON.stringify(prefs))}catch{}
 }
 for(const el of d.querySelectorAll('[data-eq-tool]'))el.classList.toggle('is-favorite',prefs.stars.includes(el.dataset.eqTool));
 for(const el of d.querySelectorAll('[data-eq-group]'))el.onclick=()=>{search.value='';showGroup(+el.dataset.eqGroup);};
 search.oninput=()=>showGroup(group);
 star.onclick=()=>{star.ariaPressed=String(star.ariaPressed!=='true');star.textContent=star.ariaPressed==='true'?'Выберите команду':'В избранное'};
 zoom.onchange=()=>{d.style.setProperty('--eq-zoom',parseInt(zoom.value)/100);qwBalanceEquation(build);last?.scrollIntoView({block:'nearest',inline:'nearest'})};
 let colorField;
 if(inkColor){
  const label=document.createElement('label');label.innerHTML='Цвет <input type="color" aria-label="Цвет формулы">';
  find('.eq-controls').insertBefore(label,zoom.parentElement);colorField=label.querySelector('input');colorField.value=inkColor;
  colorField.oninput=()=>{dirty=true;refresh()};
 }
 let whole=false,selectField=null,verbatim=initial;
 let last,selected,raw=false,applied=false,dirty=false,undo=[],redo=[];
 const input=(value='',name='Выражение')=>{const el=document.createElement('input');el.value=value;el.setAttribute('aria-label',name);el.autocomplete='off';el.spellcheck=false;el.maxLength=600;size(el);return el};
 function size(el){
  el.dataset.empty=String(!el.value);
  el.dataset.roman=String(!/[a-zA-Zα-ωΑ-Ω]/.test(el.value));
  el.style.width=CSS.supports('field-sizing','content')?'auto':Math.max(.8,Array.from(el.value).length*.68+.25)+'em';
 }
 function slot(label,node){
  const el=document.createElement('span');el.className='qw-eq-slot';el.dataset.name=label;
  el.append(input('',label));
  const parts=node?.t==='row'?node.list:node?[node]:[];
  for(const n of parts){
   if(n.t==='text'){const field=el.lastElementChild;field.value+=n.v;size(field);}
   else el.append(structure(n),input('',label));
  }
  return el;
 }
 function structure(n){
  if(n.t==='subsup'&&['∑','∫'].includes(n.a?.v))n={t:n.a.v==='∑'?'sum':'integral',a:n.b,b:n.c};
  if(n.t==='sub'&&n.a?.t==='upright'&&n.a.a?.v==='lim')n={t:'limit',a:n.b};
  const k=n.t==='fence'&&n.left==='|'?'abs':n.t==='row'?'group':n.t;
  const el=document.createElement('span');el.className='qw-eq-node';el.dataset.node=k;el.title=structures[k][0];el.tabIndex=-1;el.title+=' · Alt + щелчок выделяет структуру';
  if(n.left)el.dataset.left=n.left;if(n.right)el.dataset.right=n.right;
  const fields=['cases','aligned'].includes(k)?n.rows||[null,null]:k==='group'?[n]:[n.a,n.b,n.c].slice(0,structures[k].length-2);
  fields.forEach((v,i)=>el.append(slot(structures[k][i+2]||'Строка '+(i+1),v)));
  return el;
 }
 function source(el,strict){
  if(el.tagName==='INPUT')return el.value;
  const k=el.dataset.node,children=[...el.children].map(c=>source(c,strict));
  if(!k){const s=children.join('');if(strict&&!s.trim()){el.classList.add('eq-missing');throw Error('Заполните поле «'+el.dataset.name+'»');}return !s.trim()&&strict===null?'□':s;}
  const [a,b,c]=children,g=v=>'{'+v+'}';
  switch(k){
   case 'bar':return '\\overline'+g(a);
   case 'binom':return '\\binom'+g(a)+g(b);
   case 'aligned':return '\\begin{aligned}'+children.join('\\\\')+'\\end{aligned}';
   case 'frac':return '\\frac'+g(a)+g(b);
   case 'sqrt':return '\\sqrt'+g(a);
   case 'root':return '\\sqrt['+b+']'+g(a);
   case 'vec':case 'upright':return (k==='vec'?'\\vec':'\\mathrm')+g(a);
   case 'sup':return g(a)+'^'+g(b);
   case 'sub':return g(a)+'_'+g(b);
   case 'subsup':return g(a)+'_'+g(b)+'^'+g(c);
   case 'cases':return '\\begin{cases}'+children.join('\\\\')+'\\end{cases}';
   case 'sum':case 'integral':return (k==='sum'?'∑':'∫')+'_'+g(a)+'^'+g(b);
   case 'limit':return '\\lim_'+g(a);
   case 'abs':return '\\left|'+a+'\\right|';
   case 'fence':return '\\left'+(el.dataset.left||'(')+a+'\\right'+(el.dataset.right||')');
   case 'group':return g(a);
  }
 }
 function restoreVisual(value){
  const tree=value.trim()?qwEquationFences(qwMath(value)):null;
  if(tree&&[...value.replaceAll('\\\\','').matchAll(/\\([A-Za-z]+|.|$)/g)].some(m=>!QW_MATH_COMMANDS.has(m[1])))throw Error('Неизвестная команда');
  build.replaceChildren(slot('Выражение',tree));last=build.querySelector('input');selectNode(null);raw=false;
 }
 function refresh(){
  build.querySelectorAll('.eq-missing').forEach(el=>el.classList.remove('eq-missing'));
  const root=build.firstChild;
  const draft=raw?code.value:(verbatim??source(root,false));
  let sample=draft,rendered;
  try{
   if(!raw)source(root,true);
   layout?.value();
   qwCheckEquation(draft);
   rendered=validate(dirty?draft:initial,colorField?.value);
   error.textContent=raw?'После ввода сверните исходный код для возврата к полям':'';apply.disabled=false;
  }catch(e){
   error.textContent=e.message;apply.disabled=true;
   sample=raw?draft.replace(/\{\s*\}/g,'{□}').replace(/([_^])$/,'$1{□}'):source(root,null);
  }
  try{
   if(!sample.trim())sample='□';
   if(colorField&&rendered?.markup){
    preview.innerHTML=rendered.markup;
    const svg=preview.firstElementChild;
    svg.style.width=(rendered.box[2]/32)+'em';svg.style.height=(rendered.box[3]/32)+'em';
   }else{qwMath(sample);preview.innerHTML=qwRichMath(sample,true,true,null,3);qwSpaceEquationPreview(preview);}
  }catch{preview.textContent=sample||'□'}
  if(colorField){preview.style.background='#fff';preview.style.color=colorField.value;preview.style.setProperty('--qw-math-ink',colorField.value)}
  if(layout)find('[data-eq-png]').disabled=apply.disabled;
  qwBalanceEquation(build);
  if(!raw)code.value=draft;
  const system=last?.closest('[data-node=cases],[data-node=aligned]');
  find('[data-eq-rows]').hidden=raw||!system;
  if(system){
   find('[data-eq-more]').disabled=system.children.length>=8;
   find('[data-eq-less]').disabled=system.children.length<=2;
  }
  for(const control of d.querySelectorAll('.qw-eq-tools button,.qw-eq-tools select,.eq-quick-lists select'))control.disabled=raw;
  find('[data-eq-undo]').disabled=!undo.length;find('[data-eq-redo]').disabled=!redo.length;
 }
 function selectNode(n){whole=false;build.classList.remove('eq-all');selected?.classList.remove('qw-eq-selected');selected=n;if(n){n.classList.add('qw-eq-selected');n.focus();}}
 function snapshot(){
  const clone=build.cloneNode(true),fields=build.querySelectorAll('input');
  clone.querySelectorAll('.qw-eq-selected').forEach(n=>n.classList.remove('qw-eq-selected'));
  clone.querySelectorAll('input').forEach((el,i)=>el.setAttribute('value',fields[i].value));
  return {html:clone.innerHTML,verbatim,raw,value:code.value,dirty,index:[...build.querySelectorAll('input')].indexOf(last),pos:last?.selectionStart||0,end:last?.selectionEnd||0,codePos:code.selectionStart,codeEnd:code.selectionEnd};
 }
 function remember(){undo.push(snapshot());if(undo.length>80)undo.shift();redo=[];dirty=true;verbatim=null;}
 function step(from,to){
  if(!from.length)return;to.push(snapshot());const state=from.pop();build.innerHTML=state.html;raw=state.raw;verbatim=state.verbatim;code.value=state.value;dirty=state.dirty;build.hidden=raw;selectNode(null);
  last=build.querySelectorAll('input')[state.index]||build.querySelector('input');
  if(raw){details.open=true;code.focus();code.setSelectionRange(state.codePos,state.codeEnd);}else{last.focus();last.setSelectionRange(state.pos,state.end);}
  refresh();
 }
 function insert(k,symbol){
  if(raw)return;
  if(whole){
   if(symbol){splice(/^[a-z]+$/.test(symbol)?'\\mathrm{'+symbol+'}':symbol);return}
   const node=structure({t:k});node.firstElementChild.firstChild.value='□';splice(source(node,null),true);return;
  }
  const field=selected?selected.previousElementSibling:last;
  if(!field)return;
  const picked=selected,to=picked?field.value.length:field.selectionEnd;
  let from=picked?to:field.selectionStart;
  if(!picked&&from===to&&['sup','sub','subsup'].includes(k)){
   const base=field.value.slice(0,to).match(/(?:\d+(?:[.,]\d+)?|[A-Za-zα-ωΑ-ΩА-Яа-я])$/u);
   if(base)from-=base[0].length;
  }
  const fragment=slot('Выражение'),text=field.value.slice(from,to);
  remember();
  if(picked){
   const right=picked.nextElementSibling;
   field.value+=right.value;right.remove();selectNode(null);
   if(symbol)picked.remove();else fragment.append(picked,input());
  }
  else fragment.firstChild.value=text==='□'?'':text;
  if(symbol&&!/^[a-z]+$/.test(symbol)){
   field.setRangeText(symbol,from,to,'end');size(field);field.focus();
  }else{
   const node=structure({t:symbol?'upright':k});const after=input(field.value.slice(to),field.parentElement.dataset.name);field.value=field.value.slice(0,from);size(field);
   field.after(node,after);
   const content=node.children[0];
   for(const child of fragment.children)if(child.tagName==='INPUT')child.setAttribute('aria-label',content.dataset.name);
   content.replaceChildren(...fragment.childNodes);
   if(symbol)content.firstChild.value=symbol;
   for(const e of node.querySelectorAll('input'))size(e);
   const focus=symbol?after:text||picked?(node.children[1]?.querySelector('input')||after):content.querySelector('input');
   focus.focus();
  }
  refresh();
 }
 function removeNode(n){
  remember();const left=n.previousElementSibling,right=n.nextElementSibling,pos=left.value.length;
  left.value+=right.value;size(left);right.remove();n.remove();selectNode(null);left.focus();left.setSelectionRange(pos,pos);refresh();
 }
 function load(value){
  try{restoreVisual(value);verbatim=value;build.hidden=false;}
  catch(e){raw=true;build.hidden=true;details.open=true;code.value=value;}
  refresh();
 }
 code.value=initial;load(initial);
 build.addEventListener('focusin',e=>{if(e.target.tagName==='INPUT'){selectNode(null);last=e.target;refresh();}});
 function caret(field,offset){
  field.focus();field.setSelectionRange(offset,offset);
  field.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 build.onclick=e=>{
  selectField=null;
  const node=e.target.closest('[data-node]');
  if(node&&e.altKey){selectNode(node);return;}
  if(e.target.tagName==='INPUT')return;
  // Clicking the margin or the gap beside a structure reaches the parent row.
  const row=e.target.closest('.qw-eq-slot')||build.firstElementChild;
  const fields=[...row.children].filter(n=>n.tagName==='INPUT');
  const distance=n=>{const b=n.getBoundingClientRect();return Math.max(0,b.left-e.clientX,e.clientX-b.right);};
  const field=fields.sort((a,b)=>distance(a)-distance(b))[0];
  if(field)caret(field,e.clientX<field.getBoundingClientRect().left+field.offsetWidth/2?0:field.value.length);
 };
 find('[data-eq-more]').onclick=()=>{
  const system=last.closest('[data-node=cases],[data-node=aligned]');remember();
  const row=slot('Строка '+(system.children.length+1));system.append(row);row.firstChild.focus();refresh();
 };
 find('[data-eq-less]').onclick=()=>{
  const system=last.closest('[data-node=cases],[data-node=aligned]');remember();
  system.lastElementChild.remove();system.lastElementChild.querySelector('input').focus();refresh();
 };
 build.onbeforeinput=()=>remember();
 build.oninput=e=>{size(e.target);refresh();};
 for(const bar of d.querySelectorAll('.qw-eq-tools')){
  bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault();};
  bar.onclick=e=>{
   const tool=e.target.closest('[data-eq-tool]')?.dataset.eqTool;
   const key=tool||e.target.closest('[data-eq-item]')?.dataset.eqItem;if(key)use(key);
  };
 }
 for(const s of d.querySelectorAll('[data-eq-symbol]'))s.onchange=()=>{if(s.value)use(s.value);s.selectedIndex=0;};
 code.onbeforeinput=remember;code.oninput=()=>{raw=true;build.hidden=true;refresh();};
 details.ontoggle=()=>{if(!details.open&&raw)load(code.value);};
 function cancel(){d.close();}
 if(layout)find('[data-eq-png]').onclick=async()=>{
  try{await qwEquationPNG(code.value,layout.value().size)}catch(e){error.textContent=e.message}
 };
 d.qwDirty=()=>layout?.changed()||dirty&&(code.value!==initial||colorField&&colorField.value!==inkColor);
 function leave(){if(!d.qwDirty()||confirm('Отменить несохранённые изменения формулы?'))cancel();}
 find('[data-qw-close]').onclick=leave;
 d.addEventListener('cancel',e=>{e.preventDefault();leave();});
 find('[data-eq-cancel]').onclick=cancel;
 d.addEventListener('close',()=>{if(!applied)onCancel();},{once:true});
 find('[data-eq-undo]').onclick=()=>step(undo,redo);find('[data-eq-redo]').onclick=()=>step(redo,undo);
 apply.onclick=()=>{if(apply.disabled)return;const value=dirty?code.value:initial;try{layout?.commit()}catch{error.textContent='Не удалось сохранить настройку. Снимите отметку «Для новых».';return}
  applied=true;d.close();onApply(value,colorField?.value,layout?.value());};
 d.addEventListener('keydown',e=>{
  e.stopPropagation();const ctrl=e.ctrlKey||e.metaKey,key=e.key.toLowerCase(),f=e.target;
  if(f===search){if(key==='escape'&&search.value){e.preventDefault();search.value='';showGroup(group);return;}if(key!=='escape'&&!(ctrl&&e.code==='KeyS'))return;}
  if(ctrl&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();if(e.code==='KeyY'||e.shiftKey)step(redo,undo);else step(undo,redo);return;}
  if(ctrl&&e.code==='KeyS'){e.preventDefault();apply.click();return;}
  if(key==='escape'){
   e.preventDefault();
   if(details.open){details.open=false;return;}
   if(selected||whole){selectNode(null);last?.focus();return;}
   leave();return;
  }
  if(e.code!=='KeyA'&&!ctrl)selectField=null;
  if(!raw&&build.contains(f)&&ctrl&&e.code==='KeyA'){
   if(!selected&&!whole&&f.tagName==='INPUT'&&f.value&&selectField!==f){selectField=f;return;}
   e.preventDefault();selectNode(null);whole=true;build.classList.add('eq-all');build.tabIndex=-1;build.focus();return;
  }
  if((whole||selected)&&!ctrl&&!e.altKey&&e.key.length===1){e.preventDefault();try{splice(e.key)}catch(ex){error.textContent=ex.message}return;}
  if(whole&&['delete','backspace'].includes(key)){e.preventDefault();splice('');return;}
  if((whole||selected)&&['arrowleft','arrowright'].includes(key)){
   e.preventDefault();const right=key==='arrowright',all=whole;
   const el=whole?(right?build.firstChild.lastChild:build.firstChild.firstChild):(right?selected.nextElementSibling:selected.previousElementSibling);
   selectNode(null);caret(el,right===all?el.value.length:0);return;
  }
  if(selected&&['delete','backspace'].includes(key)){e.preventDefault();removeNode(selected);return;}
  if(!build.contains(f)||f.tagName!=='INPUT')return;
  if(ctrl&&['Slash','KeyR','ArrowUp','ArrowDown'].includes(e.code)){
   e.preventDefault();use(({Slash:'frac',KeyR:'sqrt',ArrowUp:'sup',ArrowDown:'sub'})[e.code]);return;
  }
  if(ctrl&&e.code==='Enter'){e.preventDefault();apply.click();return;}
  if(e.altKey&&e.code==='ArrowUp'&&f.closest('[data-node]')){e.preventDefault();selectNode(f.closest('[data-node]'));return;}

  const fields=[...build.querySelectorAll('input')],i=fields.indexOf(f);
  const left=f.selectionStart===0,right=f.selectionEnd===f.value.length,collapsed=f.selectionStart===f.selectionEnd;
  if(collapsed&&((left&&key==='backspace'&&f.previousElementSibling)||(right&&key==='delete'&&f.nextElementSibling))){e.preventDefault();selectNode(key==='delete'?f.nextElementSibling:f.previousElementSibling);return;}
  if(key==='tab'){
   const holes=fields.flatMap(field=>[...field.value.matchAll(/□/g)].map(m=>[field,m.index]));
   const hole=(e.shiftKey?holes.reverse():holes).find(([el,n])=>e.shiftKey?fields.indexOf(el)<i||el===f&&n<f.selectionStart:fields.indexOf(el)>i||el===f&&n>=f.selectionEnd);
   if(hole){e.preventDefault();hole[0].focus();hole[0].setSelectionRange(hole[1],hole[1]+1);return;}
   const next=fields[i+(e.shiftKey?-1:1)];
   if(next){e.preventDefault();next.focus();next.select();}
   return;
  }
  if(e.shiftKey||ctrl||e.altKey||e.isComposing)return;
  if(collapsed&&(key==='arrowleft'||key==='arrowright')){
   const next=qwEquationBoundary(fields.map(n=>n.value.length),i,f.selectionStart,key==='arrowleft'?-1:1);
   if(next){e.preventDefault();caret(fields[next.index],next.offset);}
  }else if(key==='arrowup'||key==='arrowdown'){
   const step=key==='arrowup'?-1:1;
   for(let slot=f.parentElement;slot?.parentElement?.dataset.node;slot=slot.parentElement.parentElement){
    const node=slot.parentElement,slots=[...node.children];
    const target=slots[qwEquationVertical(node.dataset.node,slots.indexOf(slot),slots.length,step)];
    if(!target)continue;
    const rect=f.getBoundingClientRect(),x=rect.left+rect.width*f.selectionStart/Math.max(1,f.value.length);
    const distance=n=>{const r=n.getBoundingClientRect();return Math.max(0,r.left-x,x-r.right);};
    const next=[...target.querySelectorAll('input')].sort((a,b)=>distance(a)-distance(b))[0];
    e.preventDefault();caret(next,Math.min(f.selectionStart,next.value.length));return;
   }
  }
 });
 function clipboard(event,cut){
  if(!whole&&!selected)return;
  event.preventDefault();event.stopPropagation();
  event.clipboardData.setData('text/plain',source(whole?build.firstChild:selected,false));
  if(cut)whole?splice(''):removeNode(selected);
 }
 build.oncopy=e=>clipboard(e,false);build.oncut=e=>clipboard(e,true);
 function splice(value,template=false){
  if(raw||!last)return;
  let field=selected?selected.previousElementSibling:last;
  if(!build.contains(field))field=build.querySelector('input');
  const begin=selected?field.value.length:field.selectionStart,end=selected?begin:field.selectionEnd;
  const picked=whole?source(build.firstChild,false):selected?source(selected,false):field.value.slice(begin,end);
  if(template&&picked&&picked!=='□')value=value.replace('□',()=>picked);
  const tree=!value?null:!template&&value.length>1?qwCheckEquation(value):qwEquationFences(qwMath(value));
  const fragment=slot(field.parentElement.dataset.name,tree);
  const inputs=[...fragment.querySelectorAll('input')];
  remember();
  if(whole){
   build.replaceChildren(fragment);selectNode(null);
   field=inputs.at(-1);caret(field,field.value.length);
  }else{
   const next=selected?.nextElementSibling,tail=next?next.value:field.value.slice(end);
   if(selected){selected.remove();next.remove();selectNode(null);}
   const head=field.value.slice(0,begin);
   inputs[0].value=head+inputs[0].value;
   const stop=inputs.at(-1),pos=stop.value.length;
   stop.value+=tail;
   field.replaceWith(...fragment.childNodes);caret(stop,pos);
  }
  inputs.forEach(size);
  const empty=inputs.find(el=>el.value.includes('□'));
  if(empty){const offset=empty.value.indexOf('□');empty.focus();empty.setSelectionRange(offset,offset+1)}
  refresh();
 }
 build.onpaste=e=>{
  let value=e.clipboardData.getData('text/plain').trim();
  if(!value||!last)return;
  e.preventDefault();e.stopPropagation();
  const wrapped=value.match(/^(?:\\\(([\s\S]+)\\\)|\$\$([\s\S]+)\$\$|\$([^$]+)\$|\\\[([\s\S]+)\\\])$/);
  if(wrapped)value=wrapped.slice(1).find(Boolean);
  try{splice(value)}catch(ex){error.textContent=ex.message}
 };
 if(raw)code.focus();else{last.focus();last.setSelectionRange(last.value.length,last.value.length);}
 return d;
}

// The parent owns the one modal and returns an immutable Ink vector entry.
function qwInkEquation(prior){
 return new Promise((resolve,reject)=>{
  const versionFor=(source,color)=>prior&&source===prior.source&&color===prior.color?prior.version:3;
  qwEquationEditor(prior?.source||'',(source,color)=>{
   const unchanged=!!prior&&source===prior.source&&color===prior.color;
   inkStageVector('equation',unchanged?prior:{version:3,source,color},unchanged).then(resolve,reject);
  },true,()=>resolve(null),(source,color)=>qwEquationVector({version:versionFor(source,color),source,color}),prior?.color||'#17395d');
 });
}

export {qwEquationPaletteMatches,qwEquationCatalogue,qwEquationBoundary,qwEquationVertical};
