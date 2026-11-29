// Font discovery stays local. Test against several metric baselines because a
// system font may alias the default face on one platform.
const qwFontPresence=new Map();
function qwHasSystemFont(name){
 if(!qwFontPresence.has(name)){
  const ctx=document.createElement('canvas').getContext('2d'),sample='Ширина Wmi019 Жф';
  const width=family=>{ctx.font='32px '+family;return ctx.measureText(sample).width;};
  qwFontPresence.set(name,['monospace','sans-serif','serif'].some(base=>width('"'+name+'",'+base)!==width(base)));
 }
 return qwFontPresence.get(name);
}
function qwFontChoice([id,[name,,base]]){
 return [id,base&&!qwHasSystemFont(name)?name+' (замена: '+QW_TEXT_FONTS[base][0]+')':name];
}
function qwPointValue(value){
 const raw=String(value).trim().replace(',','.');
 if(!/^\d+(?:\.\d+)?$/.test(raw))throw Error('Введите кегль от 6 до 48 пт, например 10,5');
 const size=Number(raw);qwTextStyle({version:1,size});return size;
}
function qwReadAppearance(element,surface){
 const css=getComputedStyle(element),block=element.closest('p,h3,h4,h5,h6,li,blockquote,.qw-format-block');
 const par=getComputedStyle(block&&surface.contains(block)?block:surface);
 const pts=n=>Math.round(parseFloat(n)*75)/100;
 const first=css.fontFamily.split(',')[0].replace(/["']/g,'').trim();
 const font=Object.entries(QW_TEXT_FONTS).find(([,v])=>v[0]===first||v[1].split(',')[0].replace(/["']/g,'').trim()===first)?.[0]||'serif';
 const hex=color=>{const parts=color.match(/[\d.]+/g);return parts?.length>=3?'#'+parts.slice(0,3).map(n=>Math.round(Number(n)).toString(16).padStart(2,'0')).join(''):'#000000';};
 let underline=false,strike=false,highlight;
 for(let n=element;n&&surface.contains(n);n=n.parentElement){
  const look=getComputedStyle(n);underline||=look.textDecorationLine.includes('underline');strike||=look.textDecorationLine.includes('line-through');
  if(!highlight&&look.backgroundColor!=='rgba(0, 0, 0, 0)'&&look.backgroundColor!=='transparent')highlight=hex(look.backgroundColor);
 }
 return {font,size:pts(css.fontSize),color:hex(css.color),weight:Number(css.fontWeight)>=600?'bold':'normal',slant:css.fontStyle==='italic'?'italic':'normal',
  underline,strike,decoration:underline&&strike?'underline-line-through':underline?'underline':strike?'line-through':'none',highlight,
  line:Math.round((parseFloat(par.lineHeight)/parseFloat(par.fontSize)||1.2)*100)/100,before:pts(par.marginBlockStart)||0,after:pts(par.marginBlockEnd)||0,
  indent:pts(par.textIndent)||0,align:({start:'left',end:'right','-webkit-auto':'left'})[par.textAlign]||par.textAlign};
}
function qwSelectionAppearance(surface,range){
 const first=range?.startContainer;
 let elements=[];
 if(range&&!range.collapsed){
  const walker=document.createTreeWalker(range.commonAncestorContainer,NodeFilter.SHOW_TEXT);
  const add=node=>{if(node?.nodeType===3&&range.intersectsNode(node)&&!(node===first&&range.startOffset===node.length)&&!(node===range.endContainer&&range.endOffset===0)&&!node.parentElement.closest('[contenteditable=false]'))elements.push(node.parentElement);};
  add(walker.currentNode);while(walker.nextNode())add(walker.currentNode);
 }
 if(!elements.length){const anchor=first?.nodeType===1?first.childNodes[range.startOffset]||first.lastChild||first:first;elements=[anchor?.nodeType===1?anchor:anchor?.parentElement||surface];}
 const all=[...new Set(elements)].map(el=>qwReadAppearance(el,surface)),style={...all[0]},mixed=new Set();
 for(const key of Object.keys(style))if(all.some(s=>s[key]!==style[key])){delete style[key];mixed.add(key);}
 return {style,mixed};
}
function qwLibraryMarkup(work){
 const buttons=[['apply','Применить'],['reset','Стандартное оформление'],['create','Создать'],['update','Обновить'],['rename','Переименовать'],['copy','Копировать'],['delete','Удалить']];
 return '<details class="qw-editor-popover qw-author-library"><summary title="Сохранённые стили оформления">Стили</summary><div><strong>Авторские стили</strong><label>Библиотека<select data-author-list></select></label><label>Применить к<select data-author-target><option value="task">Текущему заданию</option>'+(work?'<option value="document">Всему документу</option>':'')+'</select></label><div class="qw-author-actions">'+buttons.slice(0,2).map(button).join('')+'</div><label>Название<input data-author-name maxlength="80" placeholder="Название стиля"></label><div class="qw-author-actions">'+buttons.slice(2).map(button).join('')+'</div><small data-author-status role="status"></small></div></details>';
 function button([key,label]){return '<button type="button" data-author-operation="'+key+'" title="'+label+'">'+label+'</button>';}
}
function qwBindLibrary(root,read,write,capture,apply){
 const list=root.querySelector('[data-author-list]'),name=root.querySelector('[data-author-name]'),status=root.querySelector('[data-author-status]');
 function refresh(id=list.value){
  const rows=read();list.replaceChildren(...rows.map(row=>new Option(row.name,row.id)));
  if(rows.some(r=>r.id===id))list.value=id;
  if(!rows.length)list.add(new Option('Пока нет стилей',''));
  const row=rows.find(r=>r.id===list.value);name.value=row?.name||'';list.title=name.value;
  for(const b of root.querySelectorAll('[data-author-operation]'))b.disabled=!row&&!['reset','create'].includes(b.dataset.authorOperation);
 }
 root.querySelector('summary').addEventListener('click',()=>{if(!root.open)try{refresh();status.textContent='';}catch(e){status.textContent=e.message;}});
 list.onchange=()=>refresh();
 root.addEventListener('click',e=>{
  const op=e.target.closest('[data-author-operation]')?.dataset.authorOperation;if(!op)return;
  try{
   const rows=read(),row=rows.find(r=>r.id===list.value),target=root.querySelector('[data-author-target]').value;
   if(op==='apply'||op==='reset'){apply(op==='apply'?row.text:null,target);status.textContent=op==='apply'?'Применён стиль «'+row.name+'»':'Восстановлено стандартное оформление';return;}
   let title=name.value.trim(),id=row?.id;
   if(op==='copy'&&title===row.name)title=title.slice(0,69)+' — копия';
   if(['create','rename','copy'].includes(op)){
    if(!title||title.length>80)throw Error('Введите название длиной до 80 символов');
    if(rows.some(r=>r.name.toLowerCase()===title.toLowerCase()&&(op!=='rename'||r.id!==id)))throw Error('Это название уже используется');
   }
   if(op==='create'||op==='copy'){id=qwId();rows.push({id,name:title,text:op==='copy'?row.text:capture()});}
   if(op==='rename')row.name=title;
   if(op==='update')row.text=capture();
   if(op==='delete'){if(!confirm('Удалить стиль «'+row.name+'» из библиотеки?'))return;rows.splice(rows.indexOf(row),1);}
   write(rows);refresh(id);status.textContent='Библиотека сохранена';
  }catch(error){status.textContent=error.message;}
 });
}
