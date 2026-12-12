/* Full-page editor opened above the bank or the publication preview. */
async function qwOpenInk({id,work}){
 if(globalThis.QuantumOfficeInkHost)return;
 const dialog=document.createElement('dialog'),frame=document.createElement('iframe');
 dialog.className='qw-ink-dialog';frame.title=work?'PDF с ответами и решениями':'Рукописное решение';
 dialog.style.cssText='padding:0;border:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0';
 frame.style.cssText='border:0;width:100%;height:100%;display:block';frame.allowFullscreen=true;
 const store={
  read:(_,key)=>qwBankRepository.readInk(key),
  identity:(bank,t)=>({bankId:bank,taskId:t.id,born:t.born,generation:t.generation}),
  save:(_,record,revision,previousHash,resources)=>qwBankRepository.saveInk(record,revision,previousHash,resources)
 };
 const rows=[];
 if(work){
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
  if(missing.length&&!confirm('Отсутствуют рукописные решения для заданий '+missing.join(', ')+'. Продолжить с имеющимися ответами?'))return;
 }
 const host={id,work,rows,store,images:qoNativeDesktop?null:{stageRaster:inkStageRasterResource,stageVector:inkStageVector,renderVector:inkRenderVector,figures:inkConditionFigures},theme:document.documentElement.dataset.qoTheme||'',
  office:{qwPrintDocumentHTML,qwPrintStyles,qwProject,qwPrintPreparedFrame},close:()=>dialog.close()};
 dialog.oncancel=e=>{if(host.busy?.()||host.dirty?.()&&!confirm('Закрыть без сохранения рукописи?'))e.preventDefault();};
 dialog.onclose=()=>{dialog.remove();if(globalThis.QuantumOfficeInkHost===host)delete globalThis.QuantumOfficeInkHost;};
 globalThis.QuantumOfficeInkHost=host;
 const theme=new MutationObserver(()=>{
  const workspace=frame.contentDocument?.getElementById('workspace');
  if(workspace)workspace.dataset.theme=document.documentElement.dataset.qoTheme;
 });
 theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-qo-theme']});
 dialog.addEventListener('close',()=>theme.disconnect(),{once:true});
 dialog.append(frame);document.body.append(dialog);dialog.showModal();
 if(qoNativeDesktop)frame.src='./ink.html';else frame.srcdoc=QO_INK_EDITOR_HTML;
}
