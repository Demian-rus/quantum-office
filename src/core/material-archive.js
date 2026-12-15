const MATERIAL_ARCHIVE_LIMIT=128*1024*1024;
const MATERIAL_ARCHIVE_COUNT=2000;
const MATERIAL_ARCHIVE_WARNING=112*1024*1024;
const MATERIAL_ARCHIVE_TOO_LARGE='QMCATALOG превышает 128 МиБ. Сохраните материалы по отдельности через экспорт QMATERIAL.';
function materialCheckArchiveBytes(bytes){
 if(bytes>MATERIAL_ARCHIVE_LIMIT)throw Error(MATERIAL_ARCHIVE_TOO_LARGE);
}
// JSON key ordering in the digest changes neither UTF-8 length nor escaping.
function materialArchiveFileBytes(body,documentBytes){
 const envelope={...body,documents:[]};
 const members=documentBytes+Math.max(0,body.documents.length-1);
 const bytes=new Blob([JSON.stringify(envelope)]).size+members;
 const manifest={bytes,sha256:'0'.repeat(64)};
 return new Blob([JSON.stringify({...envelope,manifest})]).size+members;
}
function materialArchiveSize(docs){
 if(!Array.isArray(docs)||docs.length>MATERIAL_ARCHIVE_COUNT)throw Error('В архиве допускается до 2000 материалов');
 const ids=new Set();let bytes=0;
 for(const doc of docs){
  materialValidate(doc);if(ids.has(doc.id))throw Error('Повторный ID материала в архиве');ids.add(doc.id);
  bytes+=new TextEncoder().encode(JSON.stringify(doc)).length;
  materialCheckArchiveBytes(bytes);
 }
 return bytes;
}
async function materialMakeArchive(confirmLarge,scope='studio'){
 const {documents,directory}=await materialStore('snapshot',{withDirectory:true,scope});
 return materialEncodeArchive(documents,directory.data,confirmLarge);
}
async function materialEncodeArchive(documents,directory,confirmLarge){
 const documentBytes=materialArchiveSize(documents);materialCheckDirectory(directory,new Set(documents.map(d=>d.id)));
 const body={format:'quantum-office-material-catalog',version:2,createdAt:new Date().toISOString(),documents,directory};
 const fileBytes=materialArchiveFileBytes(body,documentBytes);
 materialCheckArchiveBytes(fileBytes);
 if(fileBytes>=MATERIAL_ARCHIVE_WARNING&&confirmLarge&&!confirmLarge(fileBytes))return null;
 for(const doc of documents)await materialCheckImages(doc);
 const manifest=await qoOfficeDigest(body),raw=JSON.stringify({...body,manifest});
 materialCheckArchiveBytes(new Blob([raw]).size);
 return raw;
}
async function materialReadArchive(file){
 materialCheckArchiveBytes(file.size);
 const {manifest,...body}=JSON.parse(await file.text());
 if(body.format!=='quantum-office-material-catalog'||![1,2].includes(body.version)||!Number.isFinite(Date.parse(body.createdAt))||!Array.isArray(body.documents)||!manifest)throw Error('Неверный формат архива Studio');
 const digest=await qoOfficeDigest(body);
 if(manifest.bytes!==digest.bytes||manifest.sha256!==digest.sha256)throw Error('Контрольная сумма архива Studio не совпала');
 materialArchiveSize(body.documents);
 for(const doc of body.documents)await materialCheckImages(doc);
 const directory=body.version===2?materialCheckDirectory(body.directory,new Set(body.documents.map(d=>d.id))):materialEmptyDirectory();
 return {documents:body.documents,directory};
}
// One snapshot or one insert-only restore transaction across both IndexedDB stores.
function materialOrganizationIDB(tx,change,fail,read){
 const store=tx.objectStore('organization'),req=store.get('directory');
 req.onsuccess=()=>{
  const current=req.result||{revision:0,data:materialEmptyDirectory()};
  if(change){
   if(change.revision!==current.revision){fail(Error('Каталог изменён в другом окне. Повторите операцию.'));return;}
   store.put({revision:current.revision+1,data:change.data},'directory');
  }
  read?.(current);
 };
}
function materialArchiveIDB(db,op,p){
 const {documents,change}=p;
 return new Promise((resolve,reject)=>{
  const restore=op==='restore',tx=db.transaction(['documents','catalog','organization'],(restore||op==='organize')?'readwrite':'readonly');
  const docs=tx.objectStore('documents'),catalog=tx.objectStore('catalog');
  let directory;const result=restore?{added:0,same:0,conflicts:[]}:[];let problem,bytes=0;
  tx.oncomplete=()=>{
   if(op==='snapshot'&&p.withDirectory){
    if(p.scope==='illustrations')directory={revision:0,data:materialEmptyDirectory()};
    else if(p.scope==='studio'){const ids=new Set(result.map(doc=>doc.id));directory={...directory,data:{...directory.data,links:directory.data.links.filter(l=>ids.has(l.id))}};}
    resolve({documents:result,directory});
   }else resolve(op==='directory'?directory:result);
  };tx.onabort=()=>reject(problem||tx.error||Error('Архивная операция прервана'));
  materialOrganizationIDB(tx,change,e=>{problem=e;tx.abort();},v=>{directory=v;});
  if(op==='directory'||op==='organize')return;
  if(restore){
   for(const doc of documents){
    const req=docs.get(doc.id);req.onsuccess=()=>{
     if(req.result){
      if(bankStableJSON(doc)===bankStableJSON(req.result.doc))result.same++;
      else result.conflicts.push(doc.title);
     }else{docs.add({doc,revision:1},doc.id);catalog.add(materialMeta(doc),doc.id);result.added++;}
    };
   }
  }else{
   const req=docs.openCursor();req.onsuccess=()=>{
    const cursor=req.result;if(!cursor)return;
    const doc=cursor.value.doc;if(!materialInScope(doc,p.scope??'all')){cursor.continue();return;}bytes+=new TextEncoder().encode(JSON.stringify(doc)).length;
    if(result.length>=MATERIAL_ARCHIVE_COUNT||bytes>MATERIAL_ARCHIVE_LIMIT){problem=Error(result.length>=MATERIAL_ARCHIVE_COUNT?'В архиве допускается до 2000 материалов':MATERIAL_ARCHIVE_TOO_LARGE);tx.abort();return;}
    result.push(doc);cursor.continue();
   };
  }
 });
}
function materialArchiveControls(){
 return '<div class="ms-archive">'+materialButton('archive','Архив Studio ▾','aria-expanded="false" aria-controls="ms-archive-actions"')+'<div id="ms-archive-actions" popover="manual">'+
 '<small>QMCATALOG сохраняет материалы Studio с оригиналами изображений, папками и избранным. Банк и другие редакторы сохраняются отдельно. Предел — 128 МиБ и 2000 материалов.</small>'+
 materialButton('backup','Скачать весь каталог')+materialButton('restore','Восстановить из архива')+'</div></div><input hidden type="file" data-ms="archive-file" accept=".qmcatalog">';
}
function materialArchiveBind(){
 materialControl('backup').onclick=()=>materialAction(async()=>{
  materialCloseMenu();
  const raw=await materialMakeArchive(bytes=>confirm('Размер QMCATALOG '+(bytes/1024/1024).toFixed(1)+' МиБ из 128 МиБ. При дальнейшем росте каталога сохраните отдельные QMATERIAL. Скачать архив сейчас?'));
  if(raw!==null)await download('Quantum-Studio.qmcatalog',raw,'application/json');
 },null,false);
 const input=materialControl('archive-file');materialControl('restore').onclick=()=>{materialCloseMenu();input.click();};
 input.onchange=()=>{
  const f=input.files[0];input.value='';if(!f)return;
  void materialAction(async()=>{
   const {documents,directory}=await materialReadArchive(f);
   if(documents.some(d=>d.type==='illustration'))throw Error('Откройте архив в банке иллюстраций.');
   if(!confirm('Восстановить материалы ('+documents.length+')? Существующие документы с тем же ID будут сохранены.'))return;
   const snapshot=await materialStore('snapshot',{withDirectory:true});
   const existing=new Set(snapshot.documents.map(d=>d.id)),data=structuredClone(snapshot.directory.data);
   for(const folder of directory.folders){
    const same=data.folders.find(f=>f.id===folder.id);
    if(same&&(same.name!==folder.name||same.parent!==folder.parent))throw Error('Конфликт папок. Существующий каталог сохранён.');
    if(!same)data.folders.push(folder);
   }
   for(const link of directory.links)if(!existing.has(link.id))data.links.push(link);
   materialCheckDirectory(data);
   const result=await materialStore('restore',{documents,change:{revision:snapshot.directory.revision,data}});
   materialSession.directory=await materialStore('directory');
   materialSession.rows=(await materialStore('list')).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
   if(!materialSession.doc&&materialSession.rows.length)await materialOpen(materialSession.rows[0].id);
   const report='Добавлено: '+result.added+'. Уже совпадают: '+result.same+'. Конфликты ID: '+result.conflicts.length+'.';
   alert(report+(result.conflicts.length?' Сохранены местные версии. Первые совпадения: '+result.conflicts.slice(0,5).join(', '):''));
  });
 };
}
