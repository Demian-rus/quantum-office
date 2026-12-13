/* Full-page editor opened above the bank or the publication preview. */
async function qwOpenInk({id,work,mount=null,onSaved=null,onClose=null,publicationModes=null,draftSession=null,requestSave=null}){
 if(globalThis.QuantumOfficeInkHost)throw Error('Другой редактор решения уже открыт');
 const dialog=document.createElement(mount?'div':'dialog'),frame=document.createElement('iframe');
 dialog.className=mount?'qw-ink-embedded':'qw-ink-dialog';frame.title=work?'Публикация PDF':'Решение задания';
 dialog.style.cssText=mount?'width:100%;height:100%;min-height:0;display:block':'padding:0;border:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0';
 frame.style.cssText='border:0;width:100%;height:100%;display:block';frame.allowFullscreen=true;
 const store={
  read:(_,key)=>draftSession?draftSession():qwBankRepository.readInk(key),
  identity:(bank,t)=>({bankId:bank,taskId:t.id,born:t.born,generation:t.generation}),
  save:async(_,record,revision,previousHash,resources)=>{const next=await qwBankRepository.saveInk(record,revision,previousHash,resources);onSaved?.(next);return next;}
 };
 const rows=[];
 if(work&&(!publicationModes||publicationModes.includes('teacher'))){
  await qwBankRepository.open();
  for(const [index,q] of work.tasks.entries()){
   const ref=q.source;
   if(ref?.kind==='bank'&&ref.createdAt){
    const row=await store.read(null,ref.id);
    if(row.task.born!==ref.createdAt||row.task.number!==ref.number)throw Error('Изменилась принадлежность задания № '+(index+1));
    row.task.task={...q,id:row.task.task.id};rows.push(row);
   }else rows.push({task:{task:q,number:index+1},ink:null});
  }
  const missing=rows.flatMap((r,i)=>r.ink?.ink.pages.some(p=>p.strokes.length)?[]:[i+1]);
  if(missing.length&&!confirm('Отсутствуют рукописные решения для заданий '+missing.join(', ')+'. Продолжить без этих решений? Отмена — вернуться к редактированию.'))return;
 }
 const host={id,work,rows,store,embedded:!!mount,draftMode:!!draftSession,requestSave,publicationModes,images:{stageRaster:inkStageRasterResource,stageVector:inkStageVector,renderVector:inkRenderVector,figures:inkConditionFigures},theme:document.documentElement.dataset.qoTheme||'',
  office:{qwPrintDocumentHTML,qwPrintStyles,qwProject,qwPrintPreparedFrame},close:()=>mount?dispose():dialog.close()};
 dialog.oncancel=e=>{if(host.busy?.()||host.dirty?.()&&!confirm('Закрыть без сохранения рукописи?'))e.preventDefault();};
 let disposed=false;function dispose(){if(disposed)return;disposed=true;host.release?.();theme.disconnect();detached.disconnect();dialog.remove();if(globalThis.QuantumOfficeInkHost===host)delete globalThis.QuantumOfficeInkHost;onClose?.();}
 dialog.onclose=dispose;
 globalThis.QuantumOfficeInkHost=host;
 const theme=new MutationObserver(()=>{
  const workspace=frame.contentDocument?.getElementById('workspace');
  if(workspace)workspace.dataset.theme=document.documentElement.dataset.qoTheme;
 });
 theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-qo-theme']});
 dialog.addEventListener('close',()=>theme.disconnect(),{once:true});
 const detached=new MutationObserver(()=>{if(!dialog.isConnected)dispose();});
 dialog.append(frame);if(mount){mount.append(dialog);detached.observe(document.getElementById('app'),{childList:true,subtree:true});}else{document.body.append(dialog);dialog.showModal();}
 if(qoNativeDesktop)frame.src='./ink.html';else frame.srcdoc=QO_INK_EDITOR_HTML;
 return host;
}
