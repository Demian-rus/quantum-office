const materialReader={index:0,zoom:125,notes:false,images:true};
function materialBlockOperation(block,key){
 const s=materialSession,blocks=s.doc.blocks.slice(),index=blocks.indexOf(block),origin=document.activeElement;
 let target=block;
 switch(key){
  case 'above':case 'add':target=materialBlock();blocks.splice(index+(key==='add'?1:0),0,target);break;
  case 'duplicate':target=structuredClone(block);target.id=materialId();target.title=(block.title||'Раздел').slice(0,225)+' — копия';
   target.items=target.items.map(materialCopyItem);blocks.splice(index+1,0,target);break;
  case 'up':case 'down':if(index+(key==='up'?-1:1)<0||index+(key==='up'?-1:1)>=blocks.length)return;blocks.splice(index,1);blocks.splice(index+(key==='up'?-1:1),0,block);break;
  case 'delete':if(!confirm('Удалить раздел со всем содержимым?'))return;
   blocks.splice(index,1);if(!blocks.length)blocks.push(materialBlock());target=blocks[Math.min(index,blocks.length-1)];break;
  case 'collapse':target=blocks[index]={...block,collapsed:!block.collapsed};break;
 }
 try{materialValidate({...s.doc,blocks});}catch(error){status(error.message,true);return;}
 s.doc.blocks=blocks;
 if(key==='add'||key==='above'||!materialObjectLocation(s.active)){s.active=target.items[0].id;s.bookmark=null;}materialChanged();materialDraw();
 const section=materialRoot()?.querySelector('[data-section="'+target.id+'"]');
 if(key==='collapse'&&origin?.matches('[data-block=collapse]'))section?.querySelector('[data-block=collapse]')?.focus({preventScroll:true});
 if(key==='add'||key==='above'){const field=section?.querySelector('[data-block=title]');field?.focus({preventScroll:true});field?.scrollIntoView({block:'nearest'});}
}
function materialSectionHeader(section,doc,block,index){
 section.dataset.section=block.id;
 const head=document.createElement('header');head.className='ms-section-head';section.append(head);
 const script=doc.type==='script';
 if(!script&&doc.blocks.length===1&&!block.title&&!block.collapsed)return;
 head.innerHTML='<button type="button" data-block="collapse" aria-expanded="'+(!block.collapsed)+'" aria-label="'+(block.collapsed?'Раскрыть раздел':'Свернуть раздел')+'" title="'+(block.collapsed?'Раскрыть раздел':'Свернуть раздел')+'">'+qoWorkIcon(block.collapsed?'chevron-right':'chevron-down',16)+'</button>'+
 '<div data-block="title" contenteditable="plaintext-only" role="textbox" aria-label="Заголовок раздела"></div>'+
 '<details><summary><span>Раздел</span>'+qoWorkIcon('chevron-down',14)+'</summary><div>'+[['above','Вставить раздел выше'],['add','Вставить раздел ниже'],['up','Переместить выше'],['down','Переместить ниже'],['duplicate','Создать копию'],['delete','Удалить']].map(([k,l])=>'<button data-block="'+k+'">'+l+'</button>').join('')+'</div></details>';
 const title=head.querySelector('[data-block=title]');title.textContent=block.title;
 title.onbeforeinput=e=>{if(['insertLineBreak','insertParagraph'].includes(e.inputType))e.preventDefault();};
 title.oninput=()=>{block.title=title.innerText.replace(/[\r\n]+/g,' ').slice(0,240);
  if(title.textContent!==block.title)title.textContent=block.title;materialChanged();materialOutline();};
 const before=head.querySelector('[data-block=up]'),after=head.querySelector('[data-block=down]');
 before.disabled=index===0;after.disabled=index===doc.blocks.length-1;
 head.onclick=e=>{const k=e.target.closest('button[data-block]')?.dataset.block;if(k)materialBlockOperation(block,k);};
 if(script&&!block.collapsed){
  const timing=document.createElement('label');timing.className='ms-timing';
  timing.innerHTML='Таймкод <input aria-label="Интервал блока" maxlength="40" placeholder="00:00–00:30">';
  const input=timing.querySelector('input');input.value=block.time||'';
  input.oninput=()=>{block.time=input.value;materialChanged();materialOutline();};
  head.insertBefore(timing,head.querySelector('details'));
 }
}
function materialMarkSection(id){
 const outline=materialControl('outline');if(!outline||!id)return;
 const previous=outline.querySelector('[aria-current="location"]');
 if(previous?.dataset.outlineId===id)return;
 previous?.removeAttribute('aria-current');outline.querySelector('[data-outline-id="'+id+'"]')?.setAttribute('aria-current','location');
}
function materialScrollSection(){
 const sc=materialRoot()?.querySelector('.ms-scroll');if(!sc)return;
 const box=sc.getBoundingClientRect(),target=sc.sd01OutlineTarget;
 // A final section can be visible without reaching the top. Preserve the explicit destination until a fresh navigation gesture.
 if(target&&sc.contains(target)){const r=target.getBoundingClientRect();if(r.bottom>box.top&&r.top<box.bottom){materialMarkSection(target.dataset.section);return;}}
 sc.sd01OutlineTarget=null;
 const top=box.top+18;
 const sections=[...sc.querySelectorAll('article > [data-section]')];
 const focused=document.activeElement?.closest('[data-ms-text],[data-block=title],.ms-timing input');
 if(focused&&sc.contains(focused)){
  const r=focused.getBoundingClientRect(),box=sc.getBoundingClientRect();
  const selecting=focused.matches('[data-ms-text]')&&qwLiveRange(focused)?.collapsed===false;
  if(selecting||(r.top>=box.top&&r.top<box.bottom)){materialMarkSection(focused.closest('[data-section]').dataset.section);return;}
 }
 const section=sections.find(n=>n.getBoundingClientRect().bottom>top)||sections.at(-1);
 if(section)materialMarkSection(section.dataset.section);
}

const materialFigureBrowser={doc:'',open:false,query:'',limit:40};
function materialFigureList(doc,query=''){
 const terms=query.toLocaleLowerCase('ru').replaceAll('ё','е').trim().split(/\s+/).filter(Boolean),out=[];
 for(const [bi,b] of doc.blocks.entries())for(const item of b.items){
  if(!['graph','diagram','image'].includes(item.kind))continue;
  const type=item.kind==='graph'?'График':item.kind==='image'?'Изображение':item.drawing==='geometry'?'Чертёж':'Схема';
  const label=item.caption||type,section=b.title||'Раздел '+(bi+1);
  const hay=(type+' '+label+' '+section).toLocaleLowerCase('ru').replaceAll('ё','е');if(terms.every(s=>hay.includes(s)))out.push({id:item.id,sid:b.id,label,type,section,collapsed:!!b.collapsed});
 }
 return out;
}
function materialLocateFigure(row){
 const root=materialRoot();if(!root)return;
 const sid=CSS.escape(row.sid),id=CSS.escape(row.id),section=root.querySelector('[data-section="'+sid+'"]');
 const fig=section?.querySelector('[data-ms-object="'+id+'"] figure');
 if(row.collapsed){const open=section?.querySelector('[data-block=collapse]');open?.focus();open?.scrollIntoView({block:'center'});status('Рисунок в свёрнутом разделе. Раскройте раздел, чтобы выбрать его.');return;}
 if(!fig){status('Рисунок больше не отображается в разделе.');return;}
 const wrap=fig.closest('[data-ms-object]');if(wrap?.hidden)wrap.closest('.ms-illustration-group')?.qoRevealMember?.(row.id);
 if(wrap?.hidden){status('Откройте рисунок в карусели раздела.');return;}
 fig.click();fig.focus({preventScroll:true});fig.scrollIntoView({block:'center'});
}
function materialFigureNavigator(host,doc){
 const state=materialFigureBrowser;if(state.doc!==doc.id){state.doc=doc.id;state.open=false;state.query='';state.limit=40;}
 const box=document.createElement('details');box.className='ms-figure-index';box.open=state.open;
 const head=document.createElement('summary');head.textContent='Рисунки материала';box.append(head);host.append(box);
 function build(){if(!box.open||box.querySelector('input'))return;
  const field=document.createElement('input');field.type='search';field.placeholder='Подпись, вид или раздел';field.setAttribute('aria-label','Поиск рисунка в материале');field.maxLength=120;field.value=state.query;
  const list=document.createElement('div');list.className='ms-figure-results';const count=document.createElement('output');count.setAttribute('aria-live','polite');
  const more=document.createElement('button');more.type='button';more.textContent='Показать ещё';box.append(field,count,list,more);
  function paint(){const all=materialFigureList(doc,state.query);count.textContent=all.length?'Найдено: '+all.length:'Рисунков не найдено';list.replaceChildren();for(const row of all.slice(0,state.limit)){const b=document.createElement('button');b.type='button';b.dataset.msFindFigure=row.id;const t=document.createElement('strong'),meta=document.createElement('small');t.textContent=row.label;meta.textContent=row.section+' · '+row.type+(row.collapsed?' · свёрнут':'');b.append(t,meta);b.onclick=()=>materialLocateFigure(row);list.append(b);}more.hidden=all.length<=state.limit;}
  field.oninput=()=>{state.query=field.value;state.limit=40;paint();};more.onclick=()=>{const old=state.limit;state.limit+=40;paint();list.children[old]?.focus();};paint();
 }
 box.ontoggle=()=>{if(!box.isConnected)return;state.open=box.open;build();};build();
}

function materialOutline(){
 const doc=materialSession.doc,host=materialControl('outline');if(!host||!doc)return;
 host.replaceChildren();

 const title=document.createElement('h2');title.textContent='Содержание';host.append(title);
 for(const [index,block] of doc.blocks.entries()){
  if(doc.type!=='script'&&doc.blocks.length===1&&!block.title)break;
  const row=document.createElement('div');row.className='ms-outline-row';host.append(row);
  const b=document.createElement('button');b.type='button';b.dataset.outlineId=block.id;b.textContent=(block.time?block.time+' · ':'')+(block.title||'Раздел '+(index+1));b.title=b.textContent;row.append(b);
  const more=document.createElement('details');more.className='ms-outline-menu';
  more.innerHTML='<summary title="Действия с разделом" aria-label="Действия с разделом">'+qoWorkIcon('ellipsis',16)+'</summary><div></div>';row.append(more);
  for(const [k,label] of [['rename','Переименовать'],['up','Выше'],['down','Ниже'],['duplicate','Создать копию'],['delete','Удалить']]){
   const cmd=document.createElement('button');cmd.type='button';cmd.dataset.outlineAction=k;cmd.textContent=label;
   cmd.disabled=k==='up'&&index===0||k==='down'&&index===doc.blocks.length-1;more.lastElementChild.append(cmd);
   cmd.onclick=()=>{
    materialCloseMenu();
    if(k==='rename'){const title=prompt('Название раздела',block.title);if(title===null||!title.trim()||title.length>240)return;
     block.title=title.trim();materialChanged();materialDraw();return;}
    materialBlockOperation(block,k);
   };
  }
  b.onclick=()=>{materialSession.active=block.items[0].id;materialSession.bookmark=null;
   if(block.collapsed)materialBlockOperation(block,'collapse');
   materialMarkSection(block.id);
   const section=materialRoot()?.querySelector('[data-section="'+block.id+'"]'),sc=section?.closest('.ms-scroll');
   if(sc){sc.sd01OutlineTarget=section;section.scrollIntoView({block:'start'});}
  };
 }
 materialFigureNavigator(host,doc);materialScrollSection();
 const add=document.createElement('button');add.dataset.outlineAdd='';add.textContent='+ Добавить раздел';add.onclick=()=>{const id=host.querySelector('[aria-current=location]')?.dataset.outlineId;materialBlockOperation(doc.blocks.find(b=>b.id===id)||doc.blocks.at(-1),'add');};host.append(add);
}
function materialStaticItem(item,images=true,notes=false){
 if(item.kind==='note'&&!notes)return '';
 const widthStyle=(width)=>'width:'+width+'%;'+(item.layoutGroup?.mode==='row'?'flex:'+materialLayoutWeight(item)+' 1 0;':'');
 if(['graph','diagram'].includes(item.kind)){const width=materialFigureWidth(item);return images?'<figure class="ms-scientific" data-align="'+(item.align||'center')+'"'+(Number.isFinite(width)?' style="'+widthStyle(width)+'"':'')+'>'+materialScienceSVG(item)+(item.caption?'<figcaption>'+esc(item.caption)+'</figcaption>':'')+'</figure>':'';}
 if(item.kind==='image')return images?'<figure data-align="'+item.align+'" style="'+widthStyle(materialFigureWidth(item))+'"><img alt="'+esc(item.caption)+'" src="'+item.data+'"><figcaption>'+esc(item.caption)+'</figcaption></figure>':'';
 const html=qwRichMarkdownHTML(item.source,null,0,true);
 const tag=item.kind==='quote'?'blockquote':item.kind==='note'?'aside':'div';
 return sd02MaterialStaticDecoration('<'+tag+' class="ms-static-text"'+(item.style?' style="'+qwTextStyleCSS(item.style,true)+'"':'')+'>'+html+'</'+tag+'>',item);
}
function materialStaticItems(items,images=true,notes=false){
 let html='';
 for(let index=0;index<items.length;){
  const item=items[index];
  if(item.layoutGroup){
   let end=index;while(end+1<items.length&&items[end+1].layoutGroup?.id===item.layoutGroup.id)end++;
   const members=items.slice(index,end+1);
   if(images&&item.layoutGroup.mode==='row')html+='<div class="ms-static-illustration-row" style="--ms-group-count:'+members.length+'">'+members.map(member=>materialStaticItem(member,images,notes)).join('')+'</div>';
   else html+=members.map(member=>materialStaticItem(member,images,notes)).join('');
   index=end+1;continue;
  }
  html+=materialStaticItem(item,images,notes);index++;
 }
 return html;
}
function materialRead(){
 const doc=materialSession.doc,root=materialRoot(),r=materialReader;
 if(!doc||!root)return;
 const prior=root.querySelector('.ms-reading-scroll'),focusKey=prior&&document.activeElement?.dataset.ms;
 const activeBlock=prior?.dataset.blockId,top=prior?.scrollTop||0;
 r.index=Math.max(0,Math.min(r.index,doc.blocks.length-1));
 materialCloseMenu();root.className='material-studio ms-reading';
 const block=doc.blocks[r.index],chapter=block.title||'Раздел '+(r.index+1);
 const articleTitle=block.title||doc.title;
 const bookLine=doc.title&&doc.title.trim()!==articleTitle.trim()?'<small>'+esc(doc.title)+'</small>':'';
 root.innerHTML='<div class="ms-bar sd-reader-controls">'+materialButton('back',qoWorkIcon('arrow-left',16)+'<span>К редактору</span>')+
 '<div class="sd-reader-chapters" role="group" aria-label="Разделы">'+materialButton('previous',qoWorkIcon('chevron-left',16),'title="Предыдущий раздел" aria-label="Предыдущий раздел"')+
 '<select data-ms="chapter" aria-label="Раздел для чтения">'+doc.blocks.map((b,i)=>'<option value="'+i+'">'+esc(b.title||'Раздел '+(i+1))+'</option>').join('')+'</select>'+
 materialButton('next',qoWorkIcon('chevron-right',16),'title="Следующий раздел" aria-label="Следующий раздел"')+'</div>'+
 '<div class="sd-reader-options" role="group" aria-label="Параметры чтения"><label class="sd-reader-zoom">Масштаб <select data-ms="zoom">'+[100,125,150,175,200].map(v=>'<option value="'+v+'">'+v+'%</option>').join('')+'</select></label>'+
 '<label class="qo-choice"><input data-ms="notes" type="checkbox"><span>Заметки</span></label><label class="qo-choice"><input data-ms="pictures" type="checkbox"><span>Иллюстрации</span></label></div>'+
 (document.fullscreenEnabled?materialButton('full',document.fullscreenElement?'Выйти из полного экрана':'Полный экран'):'')+'</div><div class="ms-reading-scroll"><article class="ms-reading-page">'+bookLine+'<h1>'+esc(articleTitle)+'</h1>'+
 (block.time?'<p class="sd-reading-time"><span>Таймкод</span>'+esc(block.time)+'</p>':'')+materialStaticItems(block.items,r.images,r.notes)+'</article></div>';
 const control=materialControl,scroll=root.querySelector('.ms-reading-scroll');
 root.querySelector('article').style.zoom=r.zoom/100;scroll.dataset.blockId=block.id;
 control('chapter').value=String(r.index);control('chapter').title=chapter;control('zoom').value=String(r.zoom);
 control('notes').checked=r.notes;control('pictures').checked=r.images;
 control('back').onclick=async()=>{if(document.fullscreenElement===root)await document.exitFullscreen();materialDraw();control('read')?.focus({preventScroll:true});};
 control('chapter').onchange=e=>{r.index=Number(e.target.value);materialRead();};
 control('zoom').onchange=e=>{r.zoom=Number(e.target.value);materialSaveView();materialRead();};
 control('notes').onchange=e=>{r.notes=e.target.checked;materialRead();};
 control('pictures').onchange=e=>{r.images=e.target.checked;materialRead();};
 control('previous').disabled=r.index===0;control('next').disabled=r.index===doc.blocks.length-1;
 control('previous').onclick=()=>{r.index--;materialRead();};control('next').onclick=()=>{r.index++;materialRead();};
 if(control('full'))control('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();materialRead();}catch(e){status(e.message,true);}};
 if(activeBlock===block.id)scroll.scrollTop=top;
 const target=focusKey&&control(focusKey);(target&&!target.disabled?target:control(prior?'chapter':'back')).focus({preventScroll:true});
}
