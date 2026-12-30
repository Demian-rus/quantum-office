// QDOC stores the source and presentation settings. Rebuild all math markup on import.
function qoWriterFormula(source,size=100,mode='inline'){
 const format=qwEquationFormat(Number(size),mode,3);
 qwCheckEquation(source);qwMath(source);
 const node=document.createElement('span');
 node.dataset.qoEquation=source;node.dataset.size=format.size;node.dataset.mode=format.mode;
 node.contentEditable='false';node.tabIndex=0;
 node.setAttribute('role','button');node.setAttribute('aria-label','Изменить формулу '+source);
 node.innerHTML=qwRichMath(source,false,true,format);
 return node;
}
function qoWriterSetRange(range){
 const editor=document.getElementById('qo-writer-page');
 editor.focus({preventScroll:true});
 const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
 qoWriterRememberSelection();qoWriterParagraphSync();
}
function qoWriterCaret(node,after=false){
 const r=document.createRange();
 if(after)r.setStartAfter(node);else r.setStart(node,0);
 r.collapse(true);qoWriterSetRange(r);
}
function qoWriterEditFormula(node){
 qoWriterFocusSelection();qoWriterRememberSelection();
 const bookmark=qoWriterSelectionRange?.cloneRange();
 const restore=()=>{if(bookmark?.startContainer.isConnected)qoWriterSetRange(bookmark);};
 const format=qwEquationFormat(node?.dataset.size||100,node?.dataset.mode||'inline');
 qwStudyFonts();
 const dialog=qwEquationEditor(node?.dataset.qoEquation||'',(value,color,layout)=>{
  const next=qoWriterFormula(value,layout.size,layout.mode);
  if(node)node.replaceWith(next);
  else if(bookmark){bookmark.deleteContents();bookmark.insertNode(next);}
  else document.getElementById('qo-writer-page').append(next);
  qoWriterCaret(next,true);qoPersistWriter();
 },false,restore,value=>{qwCheckEquation(value);qwMath(value);},null,format);
 dialog.setAttribute("aria-label","Редактор формулы");
}
// Chromium may wrap lists and the first paragraph after a list in a P.
// Lift these children before a block insertion so reparsing QDOC stays stable.
function qoWriterLiftBlocks(editor){
 for(const p of editor.querySelectorAll('p,h1,h2,h3')){
  if(!p.querySelector(':scope > ul,:scope > ol,:scope > p,:scope > table'))continue;
  const group=document.createDocumentFragment();let part=null,first=true;
  for(const child of [...p.childNodes]){
   if(child.matches?.('ul,ol,p,table')){group.append(child);part=null;continue;}
   if(!part){part=p.cloneNode(false);if(!first)part.removeAttribute('id');first=false;group.append(part);}
   part.append(child);
  }
  p.replaceWith(group);
 }
}
function qoWriterInsertTable(rows){
 qoWriterFocusSelection();
 const editor=document.getElementById('qo-writer-page'),sel=getSelection();
 const range=sel.rangeCount&&editor.contains(sel.getRangeAt(0).commonAncestorContainer)?sel.getRangeAt(0).cloneRange():document.createRange();
 if(!editor.contains(range.startContainer)){range.selectNodeContents(editor);range.collapse(false);}
 range.deleteContents();
 const table=document.createElement('table');table.innerHTML='<tbody>'+rows+'</tbody>';
 const para=document.createElement('p');para.append(document.createElement('br'));
 let block=range.startContainer;
 while(block!==editor&&block.parentNode!==editor)block=block.parentNode;
 if(block===editor)range.insertNode(table);
 else if(block.nodeName==='TABLE'||block.contentEditable==='false')block.after(table);
 else{
  const tail=document.createRange();tail.setStart(range.startContainer,range.startOffset);tail.setEndAfter(block);
  const rest=tail.extractContents();
  block.after(table);
  const meaningful=n=>n.textContent.length||n.querySelector?.('img,table,[data-qo-equation],[data-qo-break]');
  if(meaningful(rest))table.after(rest);
  const placeholder=block.querySelector?.(':scope > p:last-child');
  if(placeholder&&!meaningful(placeholder))placeholder.remove();
  if(!meaningful(block))block.remove();
  else if(block.matches?.('ol,ul')){const last=block.lastElementChild;if(last&&!meaningful(last))last.remove();}
 }
 if(!table.nextElementSibling?.matches('p')||table.nextSibling!==table.nextElementSibling)table.after(para);
 qoWriterLiftBlocks(editor);
 qoWriterCaret(table.rows[0].cells[0]);qoPersistWriter();
}
function qoWriterHandleKey(e){
 if(e.isComposing||e.defaultPrevented)return;
 const formula=e.target.closest?.('[data-qo-equation]');
 if(formula&&['Enter',' '].includes(e.key)){e.preventDefault();qoWriterEditFormula(formula);return;}
 const sel=getSelection();
 if(!sel.rangeCount||!e.target.contains(sel.anchorNode)||e.altKey||e.ctrlKey||e.metaKey)return;
 const node=sel.anchorNode.nodeType===1?sel.anchorNode:sel.anchorNode.parentElement;
 const cell=node.closest('td,th');
 if(e.key==='Tab'&&cell){
  const table=cell.closest('table'),cells=[...table.rows].flatMap(row=>[...row.cells]);
  const next=cells[cells.indexOf(cell)+(e.shiftKey?-1:1)];
  if(!next&&e.shiftKey)return;
  e.preventDefault();
  if(next)qoWriterCaret(next);
  else{
   if(!table.nextElementSibling?.matches('p')){table.insertAdjacentHTML('afterend','<p><br></p>');qoPersistWriter();}
   qoWriterCaret(table.nextElementSibling);
  }
  return;
 }
 if(e.key!=='Enter'||e.shiftKey)return;
 const heading=node.closest('h1,h2,h3');
 if(!heading||!heading.contains(sel.focusNode))return;
 e.preventDefault();
 const r=sel.getRangeAt(0);r.deleteContents();r.setEnd(heading,heading.childNodes.length);
 const p=document.createElement('p');p.append(r.extractContents());
 if(!heading.textContent&&!heading.querySelector('img,[data-qo-equation]')){
  if(p.textContent||p.querySelector('img,[data-qo-equation]')){
   heading.replaceChildren(...p.childNodes);p.innerHTML='<br>';heading.before(p);qoWriterCaret(heading);
  }else{p.innerHTML='<br>';heading.replaceWith(p);qoWriterCaret(p);}
  qoPersistWriter();return;
 }
 if(!p.textContent&&!p.querySelector('img,[data-qo-equation]'))p.innerHTML='<br>';
 heading.after(p);qoWriterCaret(p);qoPersistWriter();
}
function qoWriterSyncCommands(){
 const select=document.getElementById('qo-writer-block');
 const block=qoWriterParagraphTargets()[0];
 if(select&&document.activeElement!==select)select.value=block?.matches('h1,h2,h3')?block.localName:'p';
 // Reflect the selected text's actual formatting, not the last button clicked.
 const paper=document.getElementById('qo-writer-page'),sel=window.getSelection();
 if(!paper||!sel?.rangeCount||!paper.contains(sel.anchorNode)||!paper.contains(sel.focusNode))return;
 for(const button of document.querySelectorAll('.qo-office-toolbar [data-action="writer-cmd"][data-command]:not([data-command="removeFormat"])')){
  const cmd=button.dataset.command;
  const mixed=document.queryCommandIndeterm?.(cmd)===true;
  button.setAttribute('aria-pressed',mixed?'mixed':String(document.queryCommandState(cmd)));
 }
}
function qoPhotoStep(redo,deferRefresh=false){
 if(qoPhotoDrag||qoPhotoActiveStroke||qoCropSession)return;
 const from=redo?qoPhotoRedo:qoPhotoHistory,to=redo?qoPhotoHistory:qoPhotoRedo;
 const state=from.at(-1);if(!state)return;
 const current=qoPhotoState(state);
 // Undo/redo in the same project page should not close the active inspector.
 // Imported/duplicated pages can reuse object IDs: never carry selection across their identities.
 const samePage=state.version===2&&current.version===2&&state.id===current.id&&state.activePageId===current.activePageId;
 const selection=samePage?[...qoPhotoSelectedIds].filter(id=>id!==qoPhotoSelectedId).concat(qoPhotoSelectedId?[qoPhotoSelectedId]:[]):[];
 qoPhotoApplyState(state);from.pop();to.push(current);
 if(selection.length)qoPhotoSetSelection(selection);
 if(!deferRefresh)qoPhotoRefresh();
}
// Keep live inputs and the pointer target mounted while change fires on blur.
function qoPhotoSyncFields(){
 const panel=document.querySelector('.qs-inspector');
 if(!panel)return;
 const template=document.createElement('template');template.innerHTML=qoPhotoInspectorHTML();
 for(const input of panel.querySelectorAll('[id^="qs-object-"],[data-qs-text]')){
  const other=template.content.querySelector(input.id?'#'+input.id:'[data-qs-text="'+input.dataset.qsText+'"]');
  if(!other)continue;
  if(input.type==='checkbox')input.checked=other.checked;
  else if(input.value!==other.value)input.value=other.value;
  if(input.type==='range'&&input.previousSibling?.nodeType===3)input.previousSibling.data=other.previousSibling.data;
 }
 const palette=panel.querySelector('.qs-color-palette'),fresh=template.content.querySelector('.qs-color-palette');
 if(palette&&fresh)palette.replaceWith(fresh);
 const sidebar=document.querySelector('.qs-sidebar');
 if(sidebar&&qoPhotoSidebar==='layers')sidebar.outerHTML=qoPhotoSidebarHTML();
 qoPhotoRender();qoPhotoPersist();
 if(typeof ps02SyncHistoryView==='function')ps02SyncHistoryView();
 if(typeof ps03SyncContext==='function')ps03SyncContext();
 for(const [name,stack] of [['undo',qoPhotoHistory],['redo',qoPhotoRedo]]){
  const button=document.querySelector('[data-action="photo-'+name+'"]');if(button)button.disabled=!stack.length;
 }
}
let qoOfficeSaving=false;
async function qoOfficeSave(asNew=false){
 if(qoOfficeSaving)return;
 qoOfficeSaving=true;
 try{
 if(page==='photo'){
   const field=document.activeElement;
   if(field?.matches('.qs-inspector input,.qs-inspector textarea,.qs-inline-text'))field.blur();
   return await qoPhotoExportProject(asNew);
 }
  return await qoWriterExport('qdoc',asNew);
 }finally{qoOfficeSaving=false;}
}
