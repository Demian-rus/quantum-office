function qwMatchLetter(i){
 const letters='АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ';
 return (i>=letters.length?letters[0]:'')+letters[i%letters.length];
}
function qwMatchHTML(task){
 const m=task.matching;if(task.type!=='matching'||!m)return '';
 const side=(key)=>'<div class="qw-match-side">'+(m[key+'Title']?'<strong>'+qwEsc(m[key+'Title'])+'</strong>':'')+m[key].map((r,i)=>{
  const fig=task.illustrations?.find(a=>a.id===r.figure);
  return '<div class="qw-match-item"><b>'+(key==='left'?qwMatchLetter(i):i+1)+')</b><div>'+qwPrintFieldHTML(r.text)+(fig?qwGalleryItem(fig,i):'')+'</div></div>';
 }).join('')+'</div>';
 return '<div class="qw-match-lists" data-order="'+m.layout+'">'+side('left')+side('right')+'</div>';
}
function qwMatchTable(task){
 if(task.type!=='matching'||task.matching?.response!=='table'||!task.answerVisible)return '';
 return '<div class="qw-match-answer" aria-label="Таблица ответа">'+task.matching.left.map((_,i)=>'<span><b>'+qwMatchLetter(i)+'</b><i></i></span>').join('')+'</div>';
}
function qwBindMatching(host,task,changed,onError,isVisible){
 const option=qwOptions;let last='';
 function render(){
  host.hidden=task.type!=='matching'||!isVisible();if(host.hidden){last='';return;}
  const m=task.matching,figs=(task.illustrations||[]).filter(a=>a.part==='matching');
  const stamp=JSON.stringify([m,figs.map(f=>[f.id,f.caption])]);if(last===stamp)return;last=stamp;
  const btn=(k,label)=>'<button type="button" data-match-action="'+k+'">'+label+'</button>';
  const list=k=>'<section data-side="'+k+'"><label>Заголовок '+(k==='left'?'утверждений':'вариантов')+'<input maxlength="120" data-match-setting="'+k+'Title" value="'+qwEsc(m[k+'Title'])+'"></label>'+
   m[k].map((r,i)=>'<div class="qw-match-edit-row" data-match-id="'+qwEsc(r.id)+'"><b>'+(k==='left'?qwMatchLetter(i):i+1)+')</b><textarea maxlength="4000" rows="2" data-match-text aria-label="Текст элемента">'+qwEsc(r.text)+'</textarea>'+
    (qwHasRichSyntax(r.text)||r.text.includes('\\(')?'<div class="qw-rich qw-match-example">'+qwPrintFieldHTML(r.text)+'</div>':'')+
    (k==='left'?'<label>Верный вариант<select data-match-target>'+option(m.right.map((v,j)=>[v.id,String(j+1)]),r.target)+'</select></label>':'')+
    (figs.length?'<label>Рисунок<select data-match-figure>'+option([['','Без рисунка'],...figs.map((f,j)=>[f.id,f.caption||'Рисунок '+(j+1)])],r.figure)+'</select></label>':'')+
    '<div>'+btn('up','↑')+btn('down','↓')+btn('remove','Удалить')+'</div></div>').join('')+btn('add',k==='left'?'+ Утверждение':'+ Вариант')+'</section>';
  host.innerHTML='<h3>Соответствия</h3><div class="qw-ill-settings"><label>Списки<select data-match-setting="layout">'+option([['parallel','Рядом'],['stacked','Последовательно']],m.layout)+'</select></label><label>Поле ответа<select data-match-setting="response">'+option([['table','Таблица'],['line','Строка']],m.response)+'</select></label><label><input type="checkbox" data-match-setting="repeat" '+(m.repeat?'checked':'')+'> Повтор вариантов</label></div><div class="qw-match-editor-lists">'+list('left')+list('right')+'</div><p>Ключ: <b data-match-key>'+qwEsc(qwMatchingKey(m))+'</b></p>';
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
  commit(m);
 };
 host.onclick=e=>{
  const btn=e.target.closest('[data-match-action]');if(!btn)return;const op=btn.dataset.matchAction,m=structuredClone(task.matching);
  const side=btn.closest('[data-side]').dataset.side,rows=m[side],index=rows.findIndex(o=>o.id===btn.closest('[data-match-id]')?.dataset.matchId);
  if(op==='add'){const item={id:qwId(),text:(side==='left'?'Утверждение ':'Вариант ')+(rows.length+1),figure:''};
   if(side==='left'){let r=m.right.find(o=>m.repeat||!m.left.some(l=>l.target===o.id));if(!r){r={id:qwId(),text:'Вариант '+(m.right.length+1),figure:''};m.right.push(r);}item.target=r.id;}rows.push(item);
  }else if(op==='remove'){if(side==='right'&&m.left.some(l=>l.target===rows[index].id)){onError('Этот вариант входит в ключ. Сначала измените соответствие.');return;}rows.splice(index,1);}
  else{const to=index+(op==='up'?-1:1);if(to<0||to>=rows.length)return;rows.splice(to,0,rows.splice(index,1)[0]);}
  commit(m);
 };render();return render;
}
