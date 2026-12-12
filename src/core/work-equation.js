/* Visual slots serialize to the same notation as the document and its MathML preview. */
// Every slot already has a text input on either side of each structure.
// DOM order includes those parent positions as well as all nested fields.
function qwEquationBoundary(lengths,index,offset,step){
 if(offset!==(step<0?0:lengths[index]))return null;
 const next=index+step;
 return next<0||next>=lengths.length?null:{index:next,offset:step<0?lengths[next]:0};
}
function qwEquationVertical(kind,index,count,step){
 const order=kind==='cases'?Array.from({length:count},(_,i)=>i):({
  frac:[0,1],sub:[0,1],sup:[1,0],subsup:[2,0,1],root:[1,0],sum:[1,0],integral:[1,0]
 })[kind];
 return order?.[order.indexOf(index)+step]??-1;
}
function qwEquationEditor(initial,onApply,display=false,onCancel=()=>{},validate=()=>{}){
 const structures={
  frac:['Дробь','½','Числитель','Знаменатель'],sqrt:['Квадратный корень','√','Подкоренное выражение'],root:['Корень степени n','ⁿ√','Подкоренное выражение','Степень корня'],
  sup:['Степень','x²','Основание','Показатель'],sub:['Индекс','xᵢ','Основание','Индекс'],subsup:['Два индекса','xᵢ²','Основание','Индекс','Показатель'],
  vec:['Вектор','→','Под стрелкой'],fence:['Скобки','(□)','В скобках'],abs:['Модуль','|□|','Под модулем'],
  cases:['Система','{⋮','Первая строка','Вторая строка'],sum:['Сумма','∑','Нижний предел','Верхний предел'],integral:['Интеграл','∫','Нижний предел','Верхний предел'],limit:['Предел','lim','Переход'],
  upright:['Прямое начертание','м/с','Единица или функция'],group:['Группа','□','Выражение']
 };
 const icons={
  frac:'M8 2h8v7H8zM3 12h18M8 15h8v7H8z',
  sqrt:'M2 13l3-2 4 9L13 4h9M14 10h7v8h-7z',
  root:'M2 14l3-2 4 9L13 4h9M14 10h7v8h-7zM2 3h5v5H2z',
  vec:'M3 6h18l-4-4m4 4-4 4M7 12h10v9H7z',
  cases:'M9 2Q5 2 5 6v3q0 3-3 3 3 0 3 3v3q0 4 4 4M12 3h9v7h-9zM12 14h9v7h-9z'
 };
 const icon=k=>'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>';
 const hints=['Меньше или равно','Больше или равно','Не равно','Приблизительно равно','Плюс-минус','Умножение точкой','Умножение крестом','Стрелка вправо','Пи','Ро','Дельта','Бесконечность'];
 const button=(key,title,label)=>'<button type="button" data-eq-tool="'+key+'" title="'+title+'" aria-label="'+title+'">'+label+'</button>';
 const tools=Object.entries(structures).filter(([k])=>k!=='group').map(([k,[t,l]])=>button(k,t,icons[k]?icon(k)+(k==='vec'?'Вектор':''):l)).join('');
 const symbols=['· × ÷ ± = ≠ ≈ ≤ ≥ ∝ → ← ↔ ∞ ° ∂ ∇','α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω','Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω','sin cos tan cot ln log min max exp'];
 const choices=symbols.map((group,i)=>'<select data-eq-symbol aria-label="'+['Операторы','Строчные греческие','Прописные греческие','Функции'][i]+'"><option value="">'+['Операторы','α β γ','Α Β Γ','Функции'][i]+'</option>'+group.split(' ').map(v=>'<option>'+v+'</option>').join('')+'</select>').join('');
 const d=qwDialog('Редактор формулы','<div class="qw-eq-tools">'+tools+'</div><div class="qw-eq-tools">'+['≤','≥','≠','≈','±','·','×','→','π','ρ','Δ','∞'].map((v,i)=>button(v,hints[i],v)).join('')+choices+'</div><div class="qw-eq-panes"><section><strong>Выражение</strong><div data-eq-build></div></section><section><strong>Предпросмотр</strong><div data-eq-preview></div></section></div><div class="qw-eq-status"><div data-eq-rows hidden><button data-eq-more>Добавить строку системы</button> <button data-eq-less>Убрать последнюю строку</button></div><p data-eq-error role="status"></p></div><details data-eq-code><summary>Исходный код</summary><textarea maxlength="600" aria-label="Исходный код формулы"></textarea></details>','<button data-eq-undo title="Отменить действие">↶</button><button data-eq-redo title="Повторить действие">↷</button><button data-eq-cancel>Отмена</button><button class="qw-primary" data-eq-apply>Применить</button>',false,null,'qw-formula-dialog');
 d.classList.add('qw-equation-editor');
 for(const menu of d.querySelectorAll('[data-eq-symbol]'))menu.title=menu.getAttribute('aria-label');
 const find=s=>d.querySelector(s),build=find('[data-eq-build]'),preview=find('[data-eq-preview]'),error=find('[data-eq-error]'),code=find('textarea'),details=find('details'),apply=find('[data-eq-apply]');
 let last,selected,raw=false,applied=false,dirty=false,undo=[],redo=[];
 const input=(value='',name='Выражение')=>{const el=document.createElement('input');el.value=value;el.setAttribute('aria-label',name);el.autocomplete='off';el.spellcheck=false;el.maxLength=600;size(el);return el};
 function size(el){
  el.dataset.empty=String(!el.value);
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
  if(n.left)el.dataset.left=n.left;
  const fields=k==='cases'?n.rows||[null,null]:k==='group'?[n]:[n.a,n.b,n.c].slice(0,structures[k].length-2);
  fields.forEach((v,i)=>el.append(slot(structures[k][i+2]||'Строка '+(i+1),v)));
  return el;
 }
 function source(el,strict){
  if(el.tagName==='INPUT')return el.value;
  const k=el.dataset.node,children=[...el.children].map(c=>source(c,strict));
  if(!k){const s=children.join('');if(strict&&!s.trim())throw Error('Заполните поле «'+el.dataset.name+'»');return s;}
  const [a,b,c]=children,g=v=>'{'+v+'}';
  switch(k){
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
   case 'fence':return el.dataset.left==='['?'\\left['+a+'\\right]':'\\left('+a+'\\right)';
   case 'group':return g(a);
  }
 }
 function checkCommands(value){
  // Let the author keep unsupported commands exactly as supplied in source mode.
  const allowed=new Set([...Object.keys(QW_GREEK),'varphi','frac','sqrt','vec','mathrm','text','left','right','begin','end','circ','varepsilon','approx','propto','to','rightarrow','leftarrow','leftrightarrow','div','leq','geq','ne','sum','int','lim','ln','log','sin','cos','tan','cot','min','max','exp']);
  if([...value.replaceAll('\\\\','').matchAll(/\\([A-Za-z]+|.)/g)].some(m=>!allowed.has(m[1])))throw Error('Неизвестная команда. Сохранена исходная запись. Для применения используйте поддерживаемые обозначения.');
 }
 function restoreVisual(value){
  checkCommands(value);
  const tree=value.trim()?qwMath(value):null;build.replaceChildren(slot('Выражение',tree));last=build.querySelector('input');selected=null;raw=false;
 }
 function refresh(){
  try{
   const value=raw?code.value:source(build.firstChild,true);
   if(value.includes('\\)')||value.includes('\\(')||value.includes('$$'))throw Error('Введите только содержимое формулы без внешних разделителей');
   checkCommands(value);
   validate(dirty?value:initial);
   const tree=qwMath(value);
   const empty=n=>n.t==='row'&&!n.list.length||[...(n.list||[]),...(n.rows||[]),n.a,n.b,n.c].filter(Boolean).some(empty);
   if(empty(tree))throw Error('Заполните пустое поле формулы');
   preview.innerHTML=qwRichMath(value,display);error.textContent=raw?'Редактирование исходной записи':'';apply.disabled=false;
  }catch(e){preview.replaceChildren();error.textContent=e.message;apply.disabled=true;}
  if(!raw)code.value=dirty?source(build.firstChild,false):initial;
  const system=last?.closest('[data-node=cases]');
  find('[data-eq-rows]').hidden=raw||!system;
  if(system){
   find('[data-eq-more]').disabled=system.children.length>=8;
   find('[data-eq-less]').disabled=system.children.length<=2;
  }
  for(const control of d.querySelectorAll('.qw-eq-tools button,.qw-eq-tools select'))control.disabled=raw;
  find('[data-eq-undo]').disabled=!undo.length;find('[data-eq-redo]').disabled=!redo.length;
 }
 function selectNode(n){selected?.classList.remove('qw-eq-selected');selected=n;if(n){n.classList.add('qw-eq-selected');n.focus();}}
 function snapshot(){
  const clone=build.cloneNode(true),fields=build.querySelectorAll('input');
  clone.querySelectorAll('.qw-eq-selected').forEach(n=>n.classList.remove('qw-eq-selected'));
  clone.querySelectorAll('input').forEach((el,i)=>el.setAttribute('value',fields[i].value));
  return {html:clone.innerHTML,raw,value:code.value,dirty,index:[...build.querySelectorAll('input')].indexOf(last),pos:last?.selectionStart||0};
 }
 function remember(){undo.push(snapshot());if(undo.length>80)undo.shift();redo=[];dirty=true;}
 function step(from,to){
  if(!from.length)return;to.push(snapshot());const state=from.pop();build.innerHTML=state.html;raw=state.raw;code.value=state.value;dirty=state.dirty;build.hidden=raw;selected=null;
  last=build.querySelectorAll('input')[state.index]||build.querySelector('input');
  if(raw){details.open=true;code.focus();}else{last.focus();last.setSelectionRange(state.pos,state.pos);}
  refresh();
 }
 function insert(k,symbol){
  if(raw)return;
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
  if(picked){fragment.append(picked,input());selectNode(null);}
  else fragment.firstChild.value=text;
  if(symbol&&!/^[a-z]+$/.test(symbol)){
   if(picked){const right=field.nextElementSibling;field.value+=right.value;right.remove();}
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
  try{restoreVisual(value);build.hidden=false;}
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
  const system=last.closest('[data-node=cases]');remember();
  const row=slot('Строка '+(system.children.length+1));system.append(row);row.firstChild.focus();refresh();
 };
 find('[data-eq-less]').onclick=()=>{
  const system=last.closest('[data-node=cases]');remember();
  system.lastElementChild.remove();system.lastElementChild.querySelector('input').focus();refresh();
 };
 build.onbeforeinput=()=>remember();
 build.oninput=e=>{size(e.target);refresh();};
 for(const bar of d.querySelectorAll('.qw-eq-tools')){
  bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault();};
  bar.onclick=e=>{
   const tool=e.target.closest('[data-eq-tool]')?.dataset.eqTool;
   if(tool)insert(tool,Object.hasOwn(structures,tool)?null:tool);
  };
 }
 for(const s of d.querySelectorAll('[data-eq-symbol]'))s.onchange=()=>{if(s.value)insert(null,s.value);s.selectedIndex=0;};
 code.onbeforeinput=remember;code.oninput=()=>{raw=true;build.hidden=true;refresh();};
 details.ontoggle=()=>{if(!details.open&&raw)load(code.value);};
 function cancel(){d.close();}
 d.qwDirty=()=>dirty&&code.value!==initial;
 function leave(){if(!d.qwDirty()||confirm('Отменить несохранённые изменения формулы?'))cancel();}
 find('[data-qw-close]').onclick=leave;
 d.addEventListener('cancel',e=>{e.preventDefault();leave();});
 find('[data-eq-cancel]').onclick=cancel;
 d.addEventListener('close',()=>{if(!applied)onCancel();},{once:true});
 find('[data-eq-undo]').onclick=()=>step(undo,redo);find('[data-eq-redo]').onclick=()=>step(redo,undo);
 apply.onclick=()=>{if(apply.disabled)return;const value=dirty?code.value:initial;applied=true;d.close();onApply(value);};
 d.addEventListener('keydown',e=>{
  e.stopPropagation();const ctrl=e.ctrlKey||e.metaKey,key=e.key.toLowerCase(),f=e.target;
  if(ctrl&&['z','y'].includes(key)){e.preventDefault();if(key==='y'||e.shiftKey)step(redo,undo);else step(undo,redo);return;}
  if(ctrl&&e.code==='KeyS'){e.preventDefault();apply.click();return;}
  if(key==='escape'){
   e.preventDefault();
   if(details.open){details.open=false;return;}
   if(selected){selectNode(null);last?.focus();return;}
   leave();return;
  }
  if(selected&&['delete','backspace'].includes(key)){e.preventDefault();removeNode(selected);return;}
  if(!build.contains(f)||f.tagName!=='INPUT')return;
  const fields=[...build.querySelectorAll('input')],i=fields.indexOf(f);
  const left=f.selectionStart===0,right=f.selectionEnd===f.value.length,collapsed=f.selectionStart===f.selectionEnd;
  if(collapsed&&((left&&key==='backspace'&&f.previousElementSibling)||(right&&key==='delete'&&f.nextElementSibling))){e.preventDefault();selectNode(key==='delete'?f.nextElementSibling:f.previousElementSibling);return;}
  if(key==='tab'){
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
 build.oncopy=e=>{if(selected){e.preventDefault();e.clipboardData.setData('text/plain',source(selected,false));}};
 build.onpaste=e=>{
  const value=e.clipboardData.getData('text/plain');
  if(!last||!/[\\^_]/.test(value))return;
  try{checkCommands(value);const tree=qwMath(value);if(!tree)return;
   const parsed=slot('Выражение',tree);
   e.preventDefault();remember();const f=last,end=f.selectionEnd,r=input(f.value.slice(end),f.parentElement.dataset.name);f.value=f.value.slice(0,f.selectionStart)+parsed.firstChild.value;parsed.firstChild.remove();
   if(parsed.childNodes.length){f.after(...parsed.childNodes,r);r.focus();}else{const pos=f.value.length;f.value+=r.value;f.setSelectionRange(pos,pos);}size(f);refresh();
  }catch{}
 };
 if(raw)code.focus();else{last.focus();last.setSelectionRange(last.value.length,last.value.length);}
 return d;
}

export {qwEquationBoundary,qwEquationVertical};
