const MATERIAL_ARCHIVE_LIMIT=128*1024*1024;
const MATERIAL_ARCHIVE_COUNT=2000;
function materialArchiveSize(docs){
 if(!Array.isArray(docs)||docs.length>MATERIAL_ARCHIVE_COUNT)throw Error('В архиве допускается до 2000 материалов');
 const ids=new Set();let bytes=0;
 for(const doc of docs){
  materialValidate(doc);if(ids.has(doc.id))throw Error('Повторный ID материала в архиве');ids.add(doc.id);
  bytes+=new TextEncoder().encode(JSON.stringify(doc)).length;
  if(bytes>MATERIAL_ARCHIVE_LIMIT)throw Error('Архив Studio превышает 128 МиБ');
 }
}
async function materialMakeArchive(){
 const documents=await materialStore('snapshot');materialArchiveSize(documents);
 for(const doc of documents)await materialCheckImages(doc);
 const body={format:'quantum-office-material-catalog',version:1,createdAt:new Date().toISOString(),documents};
 const manifest=await qoOfficeDigest(body),raw=JSON.stringify({...body,manifest});
 if(new Blob([raw]).size>MATERIAL_ARCHIVE_LIMIT)throw Error('Архив Studio превышает 128 МиБ');
 return raw;
}
async function materialReadArchive(file){
 if(file.size>MATERIAL_ARCHIVE_LIMIT)throw Error('Архив Studio превышает 128 МиБ');
 const {manifest,...body}=JSON.parse(await file.text());
 if(body.format!=='quantum-office-material-catalog'||body.version!==1||!Number.isFinite(Date.parse(body.createdAt))||!Array.isArray(body.documents)||!manifest)throw Error('Неверный формат архива Studio');
 const digest=await qoOfficeDigest(body);
 if(manifest.bytes!==digest.bytes||manifest.sha256!==digest.sha256)throw Error('Контрольная сумма архива Studio не совпала');
 materialArchiveSize(body.documents);
 for(const doc of body.documents)await materialCheckImages(doc);
 return body.documents;
}
// One snapshot or one insert-only restore transaction across both IndexedDB stores.
function materialArchiveIDB(db,op,documents){
 return new Promise((resolve,reject)=>{
  const restore=op==='restore',tx=db.transaction(['documents','catalog'],restore?'readwrite':'readonly');
  const docs=tx.objectStore('documents'),catalog=tx.objectStore('catalog');
  const result=restore?{added:0,same:0,conflicts:[]}:[];let problem,bytes=0;
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(problem||tx.error||Error('Архивная операция прервана'));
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
    const doc=cursor.value.doc;bytes+=new TextEncoder().encode(JSON.stringify(doc)).length;
    if(result.length>=MATERIAL_ARCHIVE_COUNT||bytes>MATERIAL_ARCHIVE_LIMIT){problem=Error('Каталог превышает предел архива Studio');tx.abort();return;}
    result.push(doc);cursor.continue();
   };
  }
 });
}
function materialArchiveControls(){
 return '<details class="ms-archive"><summary>Архив Studio</summary><div>'+
 materialButton('backup','Скачать весь каталог')+materialButton('restore','Восстановить из архива')+'</div></details><input hidden type="file" data-ms="archive-file" accept=".qmcatalog">';
}
function materialArchiveBind(){
 materialControl('backup').onclick=()=>materialAction(async()=>{
  materialCloseMenu();await download('Quantum-Studio.qmcatalog',await materialMakeArchive(),'application/json');
 },null,false);
 const input=materialControl('archive-file');materialControl('restore').onclick=()=>{materialCloseMenu();input.click();};
 input.onchange=()=>{
  const f=input.files[0];input.value='';if(!f)return;
  void materialAction(async()=>{
   const documents=await materialReadArchive(f);
   if(!confirm('Восстановить материалы ('+documents.length+')? Существующие документы с тем же ID будут сохранены.'))return;
   const result=await materialStore('restore',{documents});
   materialSession.rows=(await materialStore('list')).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
   if(!materialSession.doc&&materialSession.rows.length)await materialOpen(materialSession.rows[0].id);
   const report='Добавлено: '+result.added+'. Уже совпадают: '+result.same+'. Конфликты ID: '+result.conflicts.length+'.';
   alert(report+(result.conflicts.length?' Сохранены местные версии. Первые совпадения: '+result.conflicts.slice(0,5).join(', '):''));
  });
 };
}
