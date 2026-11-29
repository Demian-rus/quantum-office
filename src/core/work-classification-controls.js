function qwTagControl(label){
 return '<div class="qw-tag-control" data-tag-control><label>'+qwEsc(label)+'<input data-tag-entry role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="'+qwEsc(label)+'" autocomplete="off" placeholder="Добавить тег"></label><div class="qw-tag-list" aria-label="Выбранные теги"></div><div class="qw-tag-options" role="listbox" aria-label="Подсказки" hidden></div><small class="qw-error" role="alert"></small></div>';
}
function qwBindTags(root,initial,vocabulary,changed){
 const input=root.querySelector('input'),list=root.querySelector('.qw-tag-list'),options=root.querySelector('.qw-tag-options'),error=root.querySelector('small');
 options.id='qw-tags-'+qwId();input.setAttribute('aria-controls',options.id);
 function expanded(show){options.hidden=!show;input.setAttribute('aria-expanded',String(show));if(!show)input.removeAttribute('aria-activedescendant');}
 let values=qwTags(initial),available=[],active=-1,matches=[],request=0;
 // Match chip heights to the longest wrapped label, including after panel resizing.
 const tagSize=new ResizeObserver(()=>{
  const height=Math.max(24,...[...list.querySelectorAll('.qw-tag-name')].map(el=>Math.ceil(el.getBoundingClientRect().height)+4));
  list.style.setProperty('--qw-tag-height',height+'px');
 });
 function render(){
  tagSize.disconnect();
  list.replaceChildren(...values.map(tag=>{
   const button=document.createElement('button');button.type='button';const name=document.createElement('span');name.className='qw-tag-name';name.textContent=tag;
   const remove=document.createElement('span');remove.textContent='×';remove.setAttribute('aria-hidden','true');button.append(name,remove);button.title='Удалить тег «'+tag+'»';button.setAttribute('aria-label',button.title);
   button.onclick=()=>{values=values.filter(t=>t!==tag);render();changed();input.focus();};return button;
  }));
  for(const name of list.querySelectorAll('.qw-tag-name'))tagSize.observe(name);
 }
 function suggest(){
  active=-1;const selected=new Set(values.map(qwTagKey)),prefix=qwTagKey(input.value);
  matches=available.filter(tag=>!selected.has(qwTagKey(tag))&&qwTagKey(tag).includes(prefix)).slice(0,8);
  input.removeAttribute('aria-activedescendant');
  options.replaceChildren(...matches.map((tag,i)=>{
   const b=document.createElement('button');b.type='button';b.tabIndex=-1;b.textContent=tag;b.id=options.id+'-'+i;b.setAttribute('role','option');
   b.onmousedown=e=>e.preventDefault();b.onclick=()=>commit([tag]);return b;
  }));expanded(!!matches.length&&document.activeElement===input);
 }
 function commit(raw=input.value){
  try{
   const names=(Array.isArray(raw)?raw:raw.split(',')).map(t=>available.find(a=>qwTagKey(a)===qwTagKey(t))||t);
   const next=qwTags([...values,...names]),different=next.length!==values.length;
   values=next;input.value='';error.textContent='';render();suggest();expanded(false);if(different)changed();return true;
  }catch(e){error.textContent=e.message;return false;}
 }
 input.onfocus=async()=>{const ticket=++request;try{const names=await vocabulary();if(ticket===request){available=names;suggest();}}catch{available=[];suggest();}};
 input.oninput=()=>{error.textContent='';suggest();};
 input.onblur=()=>{expanded(false);if(input.value.trim())commit();};
 input.onpaste=e=>{const raw=e.clipboardData.getData('text');if(raw.includes(',')){e.preventDefault();input.setRangeText(raw,input.selectionStart,input.selectionEnd,'end');commit();}};
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(['ArrowDown','ArrowUp'].includes(e.key)&&matches.length){
   e.preventDefault();active=active<0?(e.key==='ArrowDown'?0:matches.length-1):(active+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;expanded(true);
   input.setAttribute('aria-activedescendant',options.children[active].id);
   [...options.children].forEach((b,i)=>b.classList.toggle('is-active',i===active));
   options.children[active].scrollIntoView({block:'nearest'});
  }else if(e.key==='Enter'||e.key===','){e.preventDefault();e.stopPropagation();commit(active>=0&&!options.hidden?[matches[active]]:input.value);}
  else if(e.key==='Escape'&&!options.hidden){e.preventDefault();e.stopPropagation();expanded(false);active=-1;}
 };
 render();
 return {get values(){return [...values];},get pending(){return !!input.value.trim();},commit,reset(){values=[];input.value='';error.textContent='';render();suggest();}};
}
function qwGradeControl(grade,attribute=''){
 const current=qwGradeList(grade),choices=[...new Set([...Array.from({length:11},(_,i)=>String(i+1)),...current])];
 return '<fieldset class="qw-grade-picker"><legend>Классы</legend><input type="hidden" '+attribute+' value="'+qwEsc(grade||'')+'">'+choices.map(n=>'<label><input type="checkbox" value="'+qwEsc(n)+'" '+(current.includes(n)?'checked':'')+'><span>'+qwEsc(n)+'</span></label>').join('')+'</fieldset>';
}
function qwBindGrades(root){
 const field=root.querySelector('input[type=hidden]');
 root.addEventListener('change',e=>{
  if(e.target.type!=='checkbox')return;
  if(e.target.checked){
   const legacy=box=>!/^(?:[1-9]|10|11)$/.test(box.value);
   for(const box of root.querySelectorAll(':checked'))if(legacy(box)!==legacy(e.target))box.checked=false;
  }
  field.value=[...root.querySelectorAll(':checked')].map(box=>box.value).join(',');
  field.dispatchEvent(new Event('input',{bubbles:true}));
 });
 return field;
}
