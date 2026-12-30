function qwMatchLetter(i){
 const letters='АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ';
 return (i>=letters.length?letters[0]:'')+letters[i%letters.length];
}
function qwMatchHTML(task){
 const m=task.matching;if(task.type!=='matching'||!m)return '';
 const side=(key)=>'<div class="qw-match-side">'+(m[key+'Title']?'<strong>'+qwEsc(m[key+'Title'])+'</strong>':'')+m[key].map((r,i)=>{
  const fig=task.illustrations?.find(a=>a.id===r.figure);
  const style=fig?' class="qw-match-item qw-match-picture" style="--match-width:'+fig.width+'%"':' class="qw-match-item"';
  return '<div'+style+'><b>'+(key==='left'?qwMatchLetter(i):i+1)+')</b><div>'+qwPrintFieldHTML(r.text)+(fig?qwGalleryItem(fig,i):'')+'</div></div>';
 }).join('')+'</div>';
 return '<div class="qw-match-lists" data-order="'+m.layout+'">'+side('left')+side('right')+'</div>';
}
function qwMatchTable(task){
 if(task.type!=='matching'||task.matching?.response!=='table'||!task.answerVisible)return '';
 return '<div class="qw-match-answer" aria-label="Таблица ответа">'+task.matching.left.map((_,i)=>'<span><b>'+qwMatchLetter(i)+'</b><i></i></span>').join('')+'</div>';
}
function qwBindMatching(host,task,changed,onError,isVisible,insertFormula){
 const option=qwOptions;let last='',preview=false;
 const stampFor=(m,figs)=>JSON.stringify([m,figs.map(f=>[f.id,f.caption]),preview]);
 const example=text=>qwPrintFieldHTML(text);
 function sourceMode(row,show){
  const field=row.querySelector('[data-match-text]'),button=row.querySelector('[data-match-action=source]');
  field.hidden=!show;row.querySelector('.qw-match-example').hidden=show;
  button.setAttribute('aria-pressed',String(show));button.textContent=show?'✓':'✎';
  button.title=show?'Показать оформленный текст':'Редактировать текст и исходный код';
  (show?field:button).focus();
 }
 // Locate the clicked occurrence, including repeated identical formulas in mixed text.
 function editMath(row,math){
  const field=row.querySelector('[data-match-text]'),text=field.value;
  let cursor=0;
  for(const item of row.querySelectorAll('.qw-match-example math')){
   const label=item.getAttribute('aria-label'),value=item.dataset.qwMathSource||label;
   const forms=item.dataset.qwMathSource?[label]:['\\('+label+'\\)','$'+label+'$','$$\n'+label+'\n$$'];
   const hit=forms.map(s=>({s,i:text.indexOf(s,cursor)})).filter(h=>h.i>=0).sort((a,b)=>a.i-b.i)[0];
   if(!hit){sourceMode(row,true);onError('Выделите выражение в исходном тексте и нажмите ƒx.');return;}
   cursor=hit.i+hit.s.length;
   if(item===math){field.setSelectionRange(hit.i,cursor);insertFormula(field,value);return;}
  }
 }
 function render(){
  host.hidden=task.type!=='matching'||!isVisible();if(host.hidden){last='';return;}
  const m=task.matching,figs=(task.illustrations||[]).filter(a=>a.part==='matching');
  const stamp=stampFor(m,figs);if(last===stamp)return;last=stamp;
  if(preview){host.innerHTML='<button type="button" data-match-action="preview">К редактированию</button><div class="qw-rich">'+qwMatchHTML(task)+qwMatchTable(task)+'</div>';return;}
  const btn=(k,label)=>'<button type="button" data-match-action="'+k+'">'+label+'</button>';
  const list=k=>'<section data-side="'+k+'"><label>Заголовок '+(k==='left'?'утверждений':'вариантов')+'<input maxlength="120" data-match-setting="'+k+'Title" value="'+qwEsc(m[k+'Title'])+'"></label>'+
   m[k].map((r,i)=>'<div class="qw-match-edit-row" data-match-id="'+qwEsc(r.id)+'"><b>'+(k==='left'?qwMatchLetter(i):i+1)+')</b><textarea hidden maxlength="4000" rows="1" data-match-text aria-label="Текст элемента">'+qwEsc(r.text)+'</textarea>'+
    '<div class="qw-rich qw-match-example" title="Щелчок — изменить текст. Двойной щелчок по формуле — изменить формулу">'+example(r.text)+'</div>'+
    (k==='left'?'<label>Верный вариант<select data-match-target>'+option(m.right.map((v,j)=>[v.id,String(j+1)]),r.target)+'</select></label>':'')+
    (figs.length?'<label>Рисунок<select data-match-figure>'+option([['','Без рисунка'],...figs.map((f,j)=>[f.id,f.caption||'Рисунок '+(j+1)])],r.figure)+'</select></label>':'')+
    '<div class="qw-match-ops"><button type="button" data-match-action="source" aria-pressed="false" title="Редактировать текст и исходный код" aria-label="Редактировать текст и исходный код">'+qoWorkIcon('pencil',16)+'</button><button type="button" data-match-action="formula" title="Изменить формулу или вставить новую">ƒx</button><button type="button" data-match-action="up" title="Выше" aria-label="Выше">'+qoWorkIcon('arrow-up',16)+'</button><button type="button" data-match-action="down" title="Ниже" aria-label="Ниже">'+qoWorkIcon('arrow-down',16)+'</button><button type="button" data-match-action="remove" title="Удалить элемент" aria-label="Удалить элемент">'+qoWorkIcon('trash',16)+'</button></div></div>').join('')+btn('add',k==='left'?'+ Утверждение':'+ Вариант')+'</section>';
  host.innerHTML='<header><strong>Соответствия</strong>'+btn('preview','Как увидит ученик')+'</header><div class="qw-ill-settings"><label>Списки<select data-match-setting="layout">'+option([['parallel','Рядом'],['stacked','Последовательно']],m.layout)+'</select></label><label>Поле ответа<select data-match-setting="response">'+option([['table','Таблица'],['line','Строка']],m.response)+'</select></label><label class="qo-choice"><input type="checkbox" data-match-setting="repeat" '+(m.repeat?'checked':'')+'><span>Повтор вариантов</span></label></div><div class="qw-match-editor-lists">'+list('left')+list('right')+'</div><p>Ключ: <b data-match-key>'+qwEsc(qwMatchingKey(m))+'</b></p>';
 }
 function commit(next){
  try{task.matching=qwValidateMatching(next,task.illustrations);task.answer=qwMatchingKey(task.matching);changed();onError('');}
  catch(err){onError(err.message);}
  last='';render();
 }
 host.onchange=e=>{
  const el=e.target,m=structuredClone(task.matching),key=el.dataset.matchSetting;
  if(key)m[key]=el.type==='checkbox'?el.checked:el.value;
  else{const node=el.closest('[data-match-id]');if(!node)return;const side=node.closest('[data-side]').dataset.side;
   const r=m[side].find(o=>o.id===node.dataset.matchId);
   if(el.hasAttribute('data-match-text'))r.text=el.value;
   else if(el.hasAttribute('data-match-target')){
    const prior=r.target,other=m.left.find(o=>o!==r&&o.target===el.value);if(other&&!m.repeat)other.target=prior;r.target=el.value;
   }else if(el.hasAttribute('data-match-figure'))r.figure=el.value;
  }
  if(el.matches('[data-match-text],input[type=text],input[data-match-setting]:not([type=checkbox])')){
   try{
    task.matching=qwValidateMatching(m,task.illustrations);
    last=stampFor(task.matching,(task.illustrations||[]).filter(a=>a.part==='matching'));
    const row=el.closest('[data-match-id]');if(row)row.querySelector('.qw-match-example').innerHTML=example(el.value);
    changed();onError('');
   }catch(err){onError(err.message);last='';render();}
   return;
  }
  commit(m);
 };
 host.ondblclick=e=>{
  const row=e.target.closest('[data-match-id]');if(!row)return;
  const math=e.target.closest('math');if(math)editMath(row,math);
 };
 host.onclick=e=>{
  const example=e.target.closest('.qw-match-example');
  if(example&&!e.target.closest('math')){sourceMode(example.closest('[data-match-id]'),true);return;}
  const btn=e.target.closest('[data-match-action]');if(!btn)return;const op=btn.dataset.matchAction,m=structuredClone(task.matching);
  if(op==='preview'){preview=!preview;render();return;}
  if(op==='source'||op==='formula'){
   const row=btn.closest('[data-match-id]'),field=row.querySelector('[data-match-text]');
   if(op==='source'){sourceMode(row,field.hidden);return;}
   const maths=row.querySelectorAll('.qw-match-example math');
   if(field.hidden&&maths.length===1)editMath(row,maths[0]);
   else if(field.hidden&&maths.length>1){sourceMode(row,true);onError('Выделите нужную формулу и нажмите ƒx или дважды щёлкните её в оформленном тексте.');}
   else insertFormula(field);
   return;
  }
  const side=btn.closest('[data-side]').dataset.side,rows=m[side],index=rows.findIndex(o=>o.id===btn.closest('[data-match-id]')?.dataset.matchId);
  if(op==='add'){const item={id:qwId(),text:(side==='left'?'Утверждение ':'Вариант ')+(rows.length+1),figure:''};
   if(side==='left'){let r=m.right.find(o=>m.repeat||!m.left.some(l=>l.target===o.id));if(!r){r={id:qwId(),text:'Вариант '+(m.right.length+1),figure:''};m.right.push(r);}item.target=r.id;}rows.push(item);
  }else if(op==='remove'){if(side==='right'&&m.left.some(l=>l.target===rows[index].id)){onError('Этот вариант входит в ключ. Сначала измените соответствие.');return;}rows.splice(index,1);}
  else{const to=index+(op==='up'?-1:1);if(to<0||to>=rows.length)return;rows.splice(to,0,rows.splice(index,1)[0]);}
  commit(m);
 };render();return render;
}
