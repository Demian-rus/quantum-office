// Owned by the application window. Never retain editor frames, object URLs or
// executable markup. Only the opaque token goes to the system clipboard.
const qwInkClipboard={value:null,clone:value=>structuredClone(value),portable:inkPortableEntries};
/* One public projection for student preview and PDF. Never expose answer/solution fields. */
function qwInkStudentWork(work){
 return {...work,tasks:work.tasks.map(task=>({...task,...InkContract.condition(task),answer:'',comment:'',criteria:'',illustrations:(task.illustrations||[]).filter(a=>['prompt','matching'].includes(a.part))}))};
}
/* Full-page editor opened above the bank or the publication preview. */
async function qwOpenInk({id,work,mount=null,onSaved=null,onClose=null,publicationModes=null,draftSession=null,requestSave=null,onDirtyChanged=null,publicationPreview=false,printGrid=false,onPublicationReady=null,onPublicationError=null,onPublicationPrepared=null,preparation=null}){
 if(globalThis.QuantumOfficeInkHost)throw Error('Другой редактор решения уже открыт');
 const dialog=document.createElement(mount?'div':'dialog'),frame=document.createElement('iframe');
 dialog.className=mount?'qw-ink-embedded':'qw-ink-dialog';frame.title=work?'Публикация PDF':'Решение задания';
 dialog.style.cssText=mount?'width:100%;height:100%;min-height:0;display:block':'padding:0;border:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0';
 frame.style.cssText='border:0;width:100%;height:100%;display:block';frame.allowFullscreen=true;
 // Negotiate binary capability before opening an editor. Publication keeps
 // the old self-contained representation until the archive/publisher path
 // has its own verified resource lifetime contract.
 if(!work)await qwBankRepository.open();
 const binaryEditor=!work&&qwBankRepository.binaryInk&&qwBankRepository.compactRecovery;
 const store={
  read:(_,key)=>draftSession?draftSession():qwBankRepository.readInk(key,{binaryResources:binaryEditor}),
  identity:(bank,t)=>({bankId:bank,taskId:t.id,born:t.born,generation:t.generation}),
  save:async(_,record,revision,previousHash,resources)=>{const next=await qwBankRepository.saveInk(record,revision,previousHash,resources);onSaved?.(next);return next;}
 };
 const localController=work&&!preparation?new AbortController():null;
 if(localController)preparation={signal:localController.signal};
 const check=()=>preparation?.signal?.throwIfAborted();
 const rows=[],stale=[],warnings=[];check();
 if(work&&(!publicationModes||publicationModes.includes('teacher'))){
  await qwBankRepository.open();
  for(const [index,q] of work.tasks.entries()){
   check();preparation?.report?.('Чтение решений',index,work.tasks.length);if(index%8===0)await new Promise(r=>setTimeout(r,0));check();
   const ref=q.source;
   if(ref?.kind==='bank'&&ref.createdAt){
    const row=await store.read(null,ref.id);check();
    if(row.task.born!==ref.createdAt||row.task.number!==ref.number)throw Error('Изменилась принадлежность задания № '+(index+1));
    const current=row.task.task,copy={...q,id:current.id};
    if(row.ink&&(row.ink.sourceHash!==await InkContract.digest(InkContract.condition(current))||row.ink.sourceHash!==await InkContract.digest(InkContract.condition(copy)))){
     stale.push(index+1);row.ink=null;row.resources=[];
    }
    row.task.task=copy;rows.push(row);
   }else rows.push({task:{task:q,number:index+1},ink:null});
  }
  check();preparation?.report?.('Чтение решений',work.tasks.length,work.tasks.length);
  const missing=rows.flatMap((r,i)=>r.ink?.ink.pages.some(p=>p.strokes.length)||stale.includes(i+1)?[]:[i+1]);
  warnings.push(...[missing.length?'Отсутствуют рукописные решения для заданий '+missing.join(', ')+'.':'',stale.length?'Требуют сверки решения заданий '+stale.join(', ')+'. Устаревшие рукописи исключены.':''].filter(Boolean));
  if(warnings.length&&!publicationPreview&&!confirm(warnings.join('\n')+' Продолжить без этих решений? Отмена — вернуться к редактированию.'))return;
 }
 check();if(mount&&!mount.isConnected)return;
 // A preview request may have been cancelled while awaiting the bank.
 if(globalThis.QuantumOfficeInkHost)throw Error('Другой редактор решения уже открыт');
 const host={clipboard:qwInkClipboard,id,work,rows,store,embedded:!!mount,draftMode:!!draftSession,requestSave,onDirtyChanged,publicationModes,publicationPreview,printGrid,warnings,onPublicationReady,onPublicationError,onPublicationPrepared,preparation,images:{equation:qwInkEquation,stageRaster:blob=>inkStageRasterResource(blob,{binary:!!binaryEditor}),stageVector:inkStageVector,renderVector:inkRenderVector,figures:inkConditionFigures},theme:document.documentElement.dataset.qoTheme||'',
  currentTheme:()=>document.documentElement.dataset.qoTheme||'',appearance:()=>globalThis.qoAppearanceTokens?.()||{},
  science:(type,prior,accept)=>qwBankInkScience(type,prior,dialog,accept),sciencePreview:ink02AtlasPreview,
  office:{saveInkExport:(name,blob)=>qoNativeDesktop?qoNativeSave(name,blob):download(name,blob,blob.type,{quietSuccess:true}),pdf:()=>PDFLib,zip:()=>JSZip,qwPrintDocumentHTML,qwPrintStyles,qwLongTextStyles,qwProject,qwTask,qwPrintPreparedFrame,qwInkStudentWork},close:()=>mount?dispose():dialog.close()};
 dialog.oncancel=e=>{if(host.busy?.()||host.dirty?.()&&!confirm('Закрыть без сохранения рукописи?'))e.preventDefault();};
 let disposed=false;function dispose(){if(disposed)return;disposed=true;localController?.abort();host.release?.();window.removeEventListener('qo-appearance-change',appearance);detached.disconnect();dialog.remove();if(globalThis.QuantumOfficeInkHost===host)delete globalThis.QuantumOfficeInkHost;onClose?.();}
 dialog.onclose=dispose;
 globalThis.QuantumOfficeInkHost=host;
 // Same-mode custom accent changes do not change the theme attribute.
 const appearance=e=>{host.updateTheme?.(e.detail?.mode||host.currentTheme());host.updateAppearance?.(e.detail?.tokens||host.appearance());};
 window.addEventListener('qo-appearance-change',appearance);
 const detached=new MutationObserver(()=>{if(!dialog.isConnected)dispose();});
 dialog.append(frame);if(mount){mount.append(dialog);detached.observe(document.getElementById('app'),{childList:true,subtree:true});}else{document.body.append(dialog);dialog.showModal();}
 if(qoNativeDesktop)frame.src='./ink.html';else frame.srcdoc=QO_INK_EDITOR_HTML;
 return host;
}
