// Catalog membership is independent of document content and its autosave revision.
const materialEmptyDirectory=()=>({folders:[],links:[]});
function materialCheckDirectory(dir,ids){
 const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
 if(!dir||!Array.isArray(dir.folders)||!Array.isArray(dir.links))throw Error('Повреждена структура каталога');
 const parents=new Map(),members=new Set();
 for(const f of dir.folders){
  if(!f||!valid(f.id)||parents.has(f.id)||typeof f.name!=='string'||!f.name.trim()||f.name.length>120)throw Error('Некорректная папка');
  parents.set(f.id,f.parent);
 }
 const done=new Set();
 for(const f of dir.folders){
  let id=f.id;const path=new Set();
  while(id!==null&&!done.has(id)){
   if(!parents.has(id)||path.has(id))throw Error('Недопустимая вложенность папок');
   path.add(id);id=parents.get(id);
  }
  for(const node of path)done.add(node);
 }
 for(const l of dir.links){
  if(!l||!valid(l.id)||members.has(l.id)||(ids&&!ids.has(l.id))||(l.folder!==null&&!parents.has(l.folder))||typeof l.favorite!=='boolean'||(l.opened!==undefined&&!Number.isFinite(Date.parse(l.opened))))throw Error('Некорректное расположение материала');
  members.add(l.id);
 }
 return dir;
}
function materialDirectoryLink(dir,id){
 let link=dir.links.find(l=>l.id===id);
 if(!link){link={id,folder:null,favorite:false};dir.links.push(link);}
 return link;
}
function materialDirectoryChange(edit){
 const previous=materialSession.directory;
 const data=structuredClone(previous.data);edit(data);materialCheckDirectory(data);
 return {revision:previous.revision,data};
}
async function materialSaveDirectory(edit){
 const change=materialDirectoryChange(edit);
 try{await materialStore('organize',{change});}
 finally{materialSession.directory=await materialStore('directory');}
}
function materialFolderPath(dir,id){
 const parts=[];
 while(id){const f=dir.folders.find(f=>f.id===id);if(!f)break;parts.unshift(f.name);id=f.parent;}
 return parts.join(' / ');
}
function materialMoveDialog(kind,id){
 const s=materialSession,dir=s.directory.data;
 const descendants=new Set([id]);
 if(kind==='folder'){
  for(const f of dir.folders){
   let parent=f.parent;while(parent){if(parent===id){descendants.add(f.id);break;}parent=dir.folders.find(x=>x.id===parent)?.parent;}
  }
 }
 const d=qwDialog('Переместить','<label>Папка назначения<select><option value="">Верхний уровень</option>'+
 dir.folders.filter(f=>kind!=='folder'||!descendants.has(f.id)).map(f=>'<option value="'+esc(f.id)+'">'+esc(materialFolderPath(dir,f.id))+'</option>').join('')+'</select></label>','<button type="button" data-qo-command="command" data-ms-move-cancel>Отмена</button><button type="button" data-qo-command="primary" data-ms-move>Переместить</button>');
 d.classList.add('ms-directory-dialog');d.querySelector('[data-ms-move-cancel]').onclick=()=>d.close();
 const select=d.querySelector('select');
 select.value=(kind==='folder'?dir.folders.find(f=>f.id===id)?.parent:dir.links.find(l=>l.id===id)?.folder)||'';
 d.querySelector('[data-ms-move]').onclick=()=>{d.close();materialMoveTo(kind,id,select.value||null);};
}
function materialMoveTo(kind,id,parent){
 void materialAction(()=>materialSaveDirectory(dir=>{
  if(kind==='folder')dir.folders.find(f=>f.id===id).parent=parent;
  else materialDirectoryLink(dir,id).folder=parent;
 }));
}
function materialFolderCommand(op,id){
 const s=materialSession,folder=s.directory.data.folders.find(f=>f.id===id);
 if(op==='move'){materialMoveDialog('folder',id);return;}
 let name;
 if(op==='new'||op==='rename'){
  name=prompt(op==='new'?'Название новой папки':'Новое название папки',op==='rename'?folder.name:'')?.trim();
  if(!name)return;
 }
 if(op==='delete'&&!confirm('Удалить папку «'+folder.name+'»? Её содержимое перейдёт на уровень выше.'))return;
 void materialAction(async()=>{
  await materialSaveDirectory(dir=>{
   if(op==='new')dir.folders.push({id:materialId(),name,parent:id});
   if(op==='rename')dir.folders.find(f=>f.id===id).name=name;
   if(op==='delete'){
    for(const f of dir.folders)if(f.parent===id)f.parent=folder.parent;
    for(const l of dir.links)if(l.folder===id)l.folder=folder.parent;
    dir.folders=dir.folders.filter(f=>f.id!==id);
   }
  });
  if(op==='new')s.folded.delete(id);
  if(op==='delete'&&s.folder===id){s.folder=folder.parent;s.collection=s.folder?'folder':'root';}
 });
}
function materialDirectoryNav(){
 const s=materialSession,dir=s.directory.data,nav=materialControl('folders');
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b;};
 const pick=(group,id=null)=>{s.collection=group;s.folder=id;s.catalogTop=0;materialCatalogScreen(materialRoot());materialControl('list').scrollTop=0;};
 const target=(node,id)=>{
  node.ondragover=e=>{
   if(!e.dataTransfer.types.includes('application/x-qo-material'))return;
   e.preventDefault();e.dataTransfer.dropEffect='move';node.classList.add('ms-drop-target');
  };
  node.ondragleave=e=>{if(!node.contains(e.relatedTarget))node.classList.remove('ms-drop-target');};
  node.ondrop=e=>{e.preventDefault();node.classList.remove('ms-drop-target');const doc=e.dataTransfer.getData('application/x-qo-material');
   if(s.rows.some(r=>r.id===doc))materialMoveTo('document',doc,id);
  };
 };
 nav.closest('.ms-directory-layout').ondragend=()=>nav.querySelectorAll('.ms-drop-target').forEach(n=>n.classList.remove('ms-drop-target'));
 nav.replaceChildren();
 for(const [key,label] of [['all','Все материалы'],['favorites','Избранное'],['recent','Недавние'],['root','Верхний уровень']]){
  const b=button(label,()=>pick(key));b.insertAdjacentHTML('afterbegin',qoWorkIcon(({all:'layers',favorites:'star',recent:'clock',root:'folder'})[key]));b.setAttribute('aria-current',String(s.collection===key));if(key==='root')target(b,null);nav.append(b);
 }
 const head=document.createElement('div');head.className='ms-folder-head';const add=button('',()=>materialFolderCommand('new',null));add.innerHTML=qoWorkIcon('plus');add.title='Создать папку';add.setAttribute('aria-label',add.title);head.append('Папки',add);nav.append(head);
 const byParent=new Map();for(const f of dir.folders){if(!byParent.has(f.parent))byParent.set(f.parent,[]);byParent.get(f.parent).push(f);}
 function branch(parent,depth){
  for(const f of byParent.get(parent)||[]){
   const row=document.createElement('div');row.className='ms-folder';row.style.paddingInlineStart=Math.min(depth,6)*16+'px';target(row,f.id);
   row.dataset.current=String(s.folder===f.id);
   if(byParent.has(f.id)){
    const toggle=button('',()=>{if(s.folded.has(f.id))s.folded.delete(f.id);else s.folded.add(f.id);materialDirectoryNav();});
    toggle.innerHTML=qoWorkIcon('chevron-right');toggle.className='ms-folder-toggle';toggle.setAttribute('aria-label','Вложенные папки '+f.name);toggle.setAttribute('aria-expanded',String(!s.folded.has(f.id)));row.append(toggle);
   }
   const name=button(f.name,()=>pick('folder',f.id));name.className='ms-folder-name';name.insertAdjacentHTML('afterbegin',qoWorkIcon('folder'));name.title=materialFolderPath(dir,f.id);name.setAttribute('aria-current',String(s.folder===f.id));row.append(name);
   const menu=document.createElement('details');menu.className='ms-catalog-menu ms-folder-menu';
   const trigger=document.createElement('summary');trigger.innerHTML=qoWorkIcon('ellipsis',17);trigger.title='Команды папки '+f.name;trigger.setAttribute('aria-label',trigger.title);trigger.dataset.qoCommand='tool';
   const actions=document.createElement('div');
   for(const [op,title] of [['new','Создать подпапку'],['rename','Переименовать'],['move','Переместить'],['delete','Удалить папку']]){
    actions.append(button(title,()=>{materialCloseMenu();materialFolderCommand(op,f.id);}));
   }
   menu.append(trigger,actions);row.append(menu);nav.append(row);
   row.oncontextmenu=e=>{e.preventDefault();if(!menu.open)trigger.click();actions.firstElementChild.focus();};
   if(!s.folded.has(f.id))branch(f.id,depth+1);
  }
 }
 branch(null,0);
}

function materialBindFolderWidth(root){
 const s=materialSession,layout=root.querySelector('.ms-directory-layout'),bar=layout.querySelector('.ms-folder-divider');
 const apply=value=>{
  s.folderWidth=Math.max(180,Math.min(520,Math.round(value)));
  layout.style.setProperty('--ms-folder-width',s.folderWidth+'px');bar.setAttribute('aria-valuenow',String(s.folderWidth));
 };
 apply(s.folderWidth);
 bar.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  e.preventDefault();bar.focus({preventScroll:true});bar.setPointerCapture(e.pointerId);
  bar.onpointermove=event=>apply(event.clientX-layout.getBoundingClientRect().left);
  bar.onlostpointercapture=()=>{bar.onpointermove=null;materialSaveView();};
 };
 bar.onkeydown=e=>{
  const widths={Home:180,End:520,ArrowLeft:s.folderWidth-16,ArrowRight:s.folderWidth+16};
  if(Object.hasOwn(widths,e.key)){e.preventDefault();apply(widths[e.key]);materialSaveView();}
 };
}
