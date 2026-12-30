// Bound to the existing Office Photo editor, not a second canvas application.
// Legacy v1 documents keep their original draft and file path until promoted.
let psSessionDoc=null,psApplyingPage=false,psOpenEpoch=0,psRevision=0,psStatusMessage='',psQueue=Promise.resolve(),psPendingWrites=new Map(),psStorageInstance=null,psPendingDraftCount=0;
const psLegacyPageKey='page-1';
function psDiskStore(){return psStorageInstance||(psStorageInstance=new PsDraftStore({name:'qo-photo-PS01-'+(typeof QO_PS_DEMO!=='undefined'&&QO_PS_DEMO?'demo':'office')}));}
function psLivePage(){
 const existing=psSessionDoc?.pages.find(p=>p.id===psSessionDoc.activePageId);
 return {...existing,version:1,id:existing?.id||psLegacyPageKey,name:existing?.name||'Страница 1',width:qoPhotoCanvasW,height:qoPhotoCanvasH,bg:qoPhotoBG,backgroundOpacity:qoPhotoBackgroundOpacity,transparent:!!qoPhotoTransparent,strokes:qoPhotoStrokes,adjust:qoPhotoAdjust,imageSrc:qoPhotoImageSrc};
}
function psCurrentPage(){return psCopy(psLivePage());}
function psLiveDocumentView(){const current=psLivePage();return psSessionDoc?{...psSessionDoc,name:qoPhotoFile,activePageId:current.id,pages:psSessionDoc.pages.map(p=>p.id===current.id?current:p)}:{version:2,id:'doc-legacy',name:qoPhotoFile||'Без названия',activePageId:current.id,pages:[current]};}
function psCurrentProject(){return psCopy(psLiveDocumentView());}
function psProjectPages(){return psCurrentProject().pages;}
function psProjectActiveId(){return psSessionDoc?.activePageId||psLegacyPageKey;}
function psPromote(doc){if(doc.id==='doc-legacy')doc.id=psModelId('doc');return doc;}
function psApplySession(doc){
 const next=Object.hasOwn(doc,'resources')?psUnpackProject(doc):psValidateLive(doc),copy=psCopy(next);
 const p=copy.pages.find(q=>q.id===copy.activePageId);
 psApplyingPage=true;try{qoPhotoApplyState({...p,version:1,name:copy.name});psSessionDoc=copy;}finally{psApplyingPage=false;}
 ++psOpenEpoch;
}
function psSetProject(doc,{record=true}={}){
 const next=psPromote(psCopy(doc));psValidateLive(next);
 if(record)qoPhotoSnapshot();
 psApplySession(next);qoPhotoTool='select';qoPhotoRefresh();return true;
}
function psChangePages(mutator){const next=psCurrentProject(),version=psOpenEpoch;const answer=mutator(next);if(answer&&typeof answer.then==='function')throw Error('Асинхронное изменение страницы недопустимо');if(psOpenEpoch!==version)throw Error('Проект уже изменился');if(answer===false)return false;return psSetProject(next);}
function psSelectPage(id){if(id===psProjectActiveId())return false;const next=psCurrentProject();if(!next.pages.some(p=>p.id===id))return false;wfPhotoRemember();next.activePageId=id;psApplySession(next);wfApplyPhotoView(wfPhotoRecall(next));qoPhotoTool='select';render();wfPhotoRemember();return true;}
function psSwitchPage(id){return psSelectPage(id);}
function psSetPageExtras(patch){return psChangePages(d=>{const p=d.pages.find(q=>q.id===d.activePageId);Object.assign(p,psCopy(patch));});}
function psOpenPage(page,{mode='new-project',name,extraPages=[]}={}){
 const draft=psCreateDocument(page,name||page.name||'Без названия'),p=draft.pages[0];
 p.name=String(page.pageName||page.name||'Страница 1').trim().slice(0,120)||'Страница 1';
 const extras=extraPages.map((q,i)=>{const copy=psCreateDocument(q,q.name||'Страница').pages[0];copy.name=String(q.name||('Страница '+(i+2))).slice(0,120);return copy;});draft.pages.push(...extras);
 if(mode==='new-project'){const ok=psSetProject(draft,{record:false});if(ok){qoPhotoHistory=[];qoPhotoRedo=[];if(typeof ps02ResetDock==='function')ps02ResetDock();}return ok;}
 if(mode!=='new-page'&&mode!=='replace')throw Error('Неизвестный способ открытия страницы');
 return psChangePages(d=>{const i=d.pages.findIndex(q=>q.id===d.activePageId);if(mode==='new-page')d.pages.splice(i+1,0,p,...extras);else d.pages.splice(i,1,p,...extras);d.activePageId=p.id;});
}
function psPageCommand(cmd,name){
 return psChangePages(d=>{const i=d.pages.findIndex(p=>p.id===d.activePageId),old=d.pages[i];
  if(cmd==='up'||cmd==='down'){const n=i+(cmd==='up'?-1:1);if(n<0||n>=d.pages.length)return false;[d.pages[i],d.pages[n]]=[d.pages[n],d.pages[i]];return;}
  if(cmd==='delete'){if(d.pages.length===1)return false;d.pages.splice(i,1);d.activePageId=d.pages[Math.min(i,d.pages.length-1)].id;return;}
  if(cmd==='rename'){if(!String(name||'').trim())return false;old.name=String(name).trim().slice(0,120);return;}
  if(cmd==='add'||cmd==='duplicate'){const p=cmd==='duplicate'?psCopy(old):{version:1,width:old.width,height:old.height,bg:'#ffffff',transparent:false,imageSrc:'',strokes:[],dpi:old.dpi||96,unit:old.unit||'px',...(old.exportWidth?{exportWidth:old.exportWidth,exportHeight:old.exportHeight}:{}),...(old.physicalWidthMM?{physicalWidthMM:old.physicalWidthMM,physicalHeightMM:old.physicalHeightMM}:{})};
   p.id=psModelId('page');p.name=String(name||(cmd==='duplicate'?old.name+' · копия':'Страница '+(d.pages.length+1))).slice(0,120);
   d.pages.splice(i+1,0,p);d.activePageId=p.id;return;}
  return false;
 });
}
// Portable legacy files remain untouched; only the in-memory working copy is promoted.
// Do not reset a selected layer, tool, active gesture or legacy undo chain.
function psPromoteLegacyDraft(legacy){const next=psCreateDocument(legacy,legacy.name);psSessionDoc=next;return psEnqueueDraft();}
function psDraftStatusText(){return psStatusMessage||(qoPhotoDraftSaved?'Черновик в браузере':'Черновик не записан');}
function psShowDraftState(message,ok){psStatusMessage=message;qoPhotoDraftSaved=ok;for(const e of document.querySelectorAll('.qs-saved-indicator,[data-ps-draft-status]')){e.textContent=message;e.title='Черновик хранится на этом устройстве. Для отдельного файла используйте «Сохранить QSTUDIO».';}updateSaveIndicator();}
function psEnqueueDraft(){
 const doc=psSnapshotDocument(psLiveDocumentView(),null),revision=++psRevision;++psOpenEpoch;
 psPendingWrites.set(doc.id,revision);psShowDraftState('Сохраняется черновик…',false);
 ++psPendingDraftCount;psQueue=psQueue.catch(()=>{}).then(async()=>{
  if(psPendingWrites.get(doc.id)!==revision)return;
  try{
   const text=psEncodeProject(doc);await psDiskStore().save(doc,text);
   if(revision!==psRevision||psSessionDoc?.id!==doc.id)return;
   // Small pointer is written after durable store transaction; preserve previous
   // pointer or v1 bytes on failure. Recent projects still lists committed drafts.
   try{localStorage.setItem(qoPhotoStorageKey,JSON.stringify({version:2,psDraftPointer:doc.id}));psShowDraftState('Черновик на устройстве',true);}
   catch{psShowDraftState('Черновик в «Недавних» · сохраните QSTUDIO',true);}
  }catch(error){if(revision===psRevision&&psSessionDoc?.id===doc.id)psShowDraftState('Черновик не записан · сохраните QSTUDIO',false);}
 }).finally(()=>{psPendingDraftCount--;if(psPendingWrites.get(doc.id)===revision)psPendingWrites.delete(doc.id);});
 return psQueue;
}
async function psRecentProjects(){await psQueue;return psDiskStore().list();}
async function psCheckDocumentFonts(doc){return typeof psTypeLoadFor==='function'?await psTypeLoadFor(doc.pages.flatMap(p=>p.strokes)):[];}
function psNotifyMissingFonts(names){if(names?.length)status('Недоступны шрифты: '+names.join(', ')+'. На экране используется Segoe UI. Подключите исходные файлы или выберите замену.',true);}
async function psOpenRecent(id){
 const generation=++psOpenEpoch,text=await psDiskStore().read(id);if(!text)throw Error('Этот черновик не найден');
 const doc=psUnpackProject(JSON.parse(text));await psVerifyPixels(doc);const missing=await psCheckDocumentFonts(doc);if(generation!==psOpenEpoch)throw Error('Проект изменился во время открытия черновика');
 if(missing?.length&&typeof psTypeConfirmMissing==='function'){const proceed=await psTypeConfirmMissing(missing);if(!proceed)return false;if(generation!==psOpenEpoch)throw Error('Проект изменился во время выбора замены шрифта');}
 if(typeof qoPsEnterEditor==='function')qoPsEnterEditor();qoPhotoHistory=[];qoPhotoRedo=[];const v=wfPhotoRecall(doc);if(v)doc.activePageId=v.page;psApplySession(doc);wfApplyPhotoView(v);qoPhotoTool='select';render();try{localStorage.setItem(qoPhotoStorageKey,JSON.stringify({version:2,psDraftPointer:doc.id}));psShowDraftState('Черновик на устройстве',true);}catch{psShowDraftState('Черновик в «Недавних» · сохраните QSTUDIO',true);}psNotifyMissingFonts(missing);return true;
}
async function psRestoreDraftPointer(pointer){
 const generation=psOpenEpoch;try{const text=await psDiskStore().read(pointer);if(!text)throw Error('Черновик не найден');const doc=psUnpackProject(JSON.parse(text));
 await psVerifyPixels(doc);const missing=await psCheckDocumentFonts(doc);if(generation!==psOpenEpoch||psSessionDoc)return;
 const v=wfPhotoRecall(doc);if(v)doc.activePageId=v.page;psApplySession(doc);wfApplyPhotoView(v);psShowDraftState('Черновик на устройстве',true);if(page==='photo')render();psNotifyMissingFonts(missing);
 }catch{if(generation===psOpenEpoch){psShowDraftState('Не удалось открыть черновик · выберите QSTUDIO',false);}}
}

async function psRestoreOfficeEditors(snapshot){
 if(snapshot?.studio?.version!==2)return qoRestoreOfficeBackup(snapshot);
 // Stage into a new private ID before publishing even a single Office editor.
 // The existing restore transaction then writes only a small browser pointer.
 const doc=psForkDocument(psUnpackProject(snapshot.studio));await psVerifyPixels(doc);
 const payload=psEncodeProject(doc),db=psDiskStore();
 await db.save(doc,payload,Date.now(),true);
 try{await qoRestoreOfficeBackup({...snapshot,studio:psPackProject(doc),psStudioPointer:doc.id});}
 catch(e){if(!e.qoRestoreUncertain)await db.discardStaged(doc.id).catch(()=>{});throw e;}
 // Even if recent metadata fails, the verified, staged document is already
 // addressable by the committed pointer. Never roll back the other editors.
 await db.save(doc,payload).catch(()=>{});
}

