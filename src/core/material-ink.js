// A standalone Studio document owns the complete resource closure of its Ink model.
// There is no task identity, bank attachment, condition or print-layout witness.
function materialInkPaper(orientation){
 if(orientation==='portrait')return {studio:true,width:210,height:297};
 if(orientation==='landscape')return {studio:true,width:297,height:210};
 throw Error('Неизвестная ориентация листа Ink');
}
function materialInkItem(orientation){
 const book=new QuantumInk.Notebook(materialInkPaper(orientation));
 book.model.pages[0].grid=false;
 return {id:materialId(),kind:'ink',orientation,model:{...book.model,version:3},resources:[]};
}
function materialInkValidate(item){
 const paper=materialInkPaper(item.orientation);
 if(item.model?.version!==3||!Array.isArray(item.resources))throw Error('Повреждён документ Ink');
 QuantumInk.validateModel(item.model,paper);
 for(const p of item.model.pages){
  if(p.ruled!==undefined&&(typeof p.ruled!=='boolean'||p.ruled&&p.grid))throw Error('Неверная разметка листа');
 }
 const refs=QuantumInkImages.refs([item.model],paper);
 for(const entry of item.resources){
  const key=entry?.ref?.key;
  if(!refs.has(key)||!inkResourceEqual(entry.ref,refs.get(key))||typeof entry.data!=='string')throw Error('Повреждена ссылка на ресурс Ink');
  refs.delete(key);
 }
 if(refs.size)throw Error('Не все ресурсы Ink доступны');
}
// Only immutable payloads verified against the complete reference are reused on
// consecutive autosaves. Changed bytes or references trigger validation.
const materialInkVerified=new Map();
async function materialInkVerify(item){
 const verified=new Map();
 for(const entry of item.resources){
  const key=inkResourceCanonical(entry.ref);
  if(Object.keys(entry).length!==2||!materialInkVerified.has(key)||materialInkVerified.get(key)!==entry.data)await inkVerifyResource(entry);
  verified.set(key,entry.data);
 }
 materialInkVerified.clear();
 for(const [key,data] of verified)materialInkVerified.set(key,data);
}
function materialInkBusy(){
 return !!materialRoot()?.querySelector('.ms-ink-frame')?.studioInk.busy?.();
}
function materialInkInfo(doc){
 const d=qwDialog('Свойства рукописного материала','<form class="ms-new-form"><label>Название<input name="title" required maxlength="240"></label><label>Тема<input name="topic" maxlength="240"></label><label>Теги через запятую<input name="tags"></label><button class="qw-primary">Применить</button></form>');
 d.classList.add('ms-create-dialog');
 const f=d.querySelector('form'),fields=f.elements;
 fields.title.value=doc.title;fields.topic.value=doc.topic||'';fields.tags.value=doc.tags.join(', ');
 f.oninput=e=>e.target.setCustomValidity('');
 f.onsubmit=e=>{
  e.preventDefault();
  const title=fields.title.value.trim(),tags=[...new Set(fields.tags.value.split(',').map(t=>t.trim()).filter(Boolean))];
  if(!title)fields.title.setCustomValidity('Введите название');
  if(tags.length>32||tags.some(t=>t.length>64))fields.tags.setCustomValidity('До 32 тегов по 64 символа');
  if(!f.reportValidity())return;
  Object.assign(doc,{title,topic:fields.topic.value.trim(),tags});materialChanged(null,true);d.close();
 };
 return new Promise(resolve=>d.addEventListener('close',()=>resolve(doc.title),{once:true}));
}
async function materialInkScience(type,prior){
 if(type==='library'){
  const docs=await qoIllustrationPick(32);
  return Promise.all((docs||[]).map(doc=>{
   const {kind,model}=doc.blocks[0].items[0];return inkStageVector(kind,structuredClone(model));
  }));
 }
 const kind=type==='geometry'?'diagram':type;
 const model=prior??materialScienceDefault(type);
 const applied=await new Promise(resolve=>{
  qwVisualEditor(kind,{[kind]:structuredClone(model)},(_,value)=>resolve(value),()=>resolve(null),null,materialRoot());
 });
 return applied?[await inkStageVector(kind,applied)]:[];
}
const materialInkViews=new WeakMap();
function materialInkMount(root,doc){
 if(root.querySelector('.ms-ink-frame')?.studioInk?.owner===doc)return;
 materialCloseMenu();root.onfocusin=root.onkeydown=null;
 root.className='material-studio ms-handwriting';
 root.innerHTML='<div data-ms="status" role="alert"></div><input hidden type="file" id="material-file" accept=".qmaterial">';
 materialBindFile(root);
 const item=doc.blocks[0].items[0],frame=document.createElement('iframe');
 frame.className='ms-ink-frame';frame.title='Quantum Ink · Рукописный материал';frame.allowFullscreen=true;
 const host=frame.studioInk={
  owner:doc,clipboard:qwInkClipboard,creative:true,item,view:materialInkViews.get(doc),paper:materialInkPaper(item.orientation),
  theme:document.documentElement.dataset.qoTheme||'',title:doc.title,
  images:{equation:qwInkEquation,stageRaster:blob=>inkStageRasterResource(blob),stageVector:inkStageVector,renderVector:inkRenderVector},
  science:materialInkScience,info:()=>materialInkInfo(doc),save:materialFlush,
  exportFile:()=>materialExport(doc),png:(blob,n)=>download(safeFile(doc.title)+'-'+n+'.png',blob,'image/png'),
  printFrame:frame=>qwPrintPreparedFrame(frame,true),
  fullscreen:()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen(),
  close:()=>materialAction(async()=>{
   if(document.fullscreenElement===root)await document.exitFullscreen();
   materialSession.screen='catalog';
  }),
  change(model,resources){
   if(!frame.isConnected||doc!==materialSession.doc)return;
   item.model=model;item.resources=resources;materialChanged(null,true);
  }
 };
 const observer=new MutationObserver(()=>{
  if(!frame.isConnected){
   observer.disconnect();host.detach();
   const view=host.release?.();
   if(view){
    // Detach the iframe realm while keeping shared immutable history nodes.
    const copy=structuredClone({view,model:item.model,resources:item.resources});
    item.model=copy.model;item.resources=copy.resources;
    materialInkViews.set(doc,copy.view);
   }
  }else host.updateTheme?.(document.documentElement.dataset.qoTheme||'');
 });
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-qo-theme']});
 observer.observe(document.getElementById('app'),{childList:true,subtree:true});
 const full=()=>host.updateFull?.(document.fullscreenElement===root);
 document.addEventListener('fullscreenchange',full);
 host.detach=()=>document.removeEventListener('fullscreenchange',full);
 if(qoNativeDesktop)frame.src='./ink.html';else frame.srcdoc=QO_INK_EDITOR_HTML;
 root.append(frame);materialNotify();
}
