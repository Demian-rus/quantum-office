// The photo editor already owns .qstudio. Authoring materials have their own
// versioned envelope, database and independently revisioned document records.
const MATERIAL_TYPES = {lecture:'Лекция',mini:'Мини-лекция',script:'Видеосценарий',post:'Публикация',handwriting:'Рукописный материал'};
const MATERIAL_LIMIT = 64*1024*1024;
const materialId = () => crypto.randomUUID();
const materialText = () => ({id:materialId(),kind:'text',source:''});
const materialBlock = () => ({id:materialId(),title:'',items:[materialText()]});
function materialNew(type,orientation='portrait') {
 const block=materialBlock();
 if(type==='handwriting')block.items=[materialInkItem(orientation)];
 return {format:'quantum-office-material',version:1,id:materialId(),type,title:MATERIAL_TYPES[type],
  tags:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),blocks:[block]};
}
function materialValidate(doc) {
 const invalid = message => {throw Error('Материал не открыт. '+message);};
 if(!doc || doc.format!=='quantum-office-material' || doc.version!==1)invalid('Неизвестный формат или версия.');
 if((!Object.hasOwn(MATERIAL_TYPES,doc.type)&&doc.type!=='illustration') || typeof doc.title!=='string' || !doc.title.trim() || doc.title.length>240)invalid('Проверьте тип и название.');
 if(!Array.isArray(doc.tags)||doc.tags.length>32||doc.tags.some(t=>typeof t!=='string'||t.length>64))invalid('Некорректные теги.');
 if(typeof doc.updatedAt!=='string'||!Number.isFinite(Date.parse(doc.updatedAt)))invalid('Некорректная дата.');
 if(doc.createdAt!==undefined&&(typeof doc.createdAt!=='string'||!Number.isFinite(Date.parse(doc.createdAt))))invalid('Некорректная дата создания.');
 for(const [key,max] of [['subject',120],['grade',40],['topic',240]])if(doc[key]!==undefined&&(typeof doc[key]!=='string'||doc[key].length>max))invalid('Некорректные свойства материала.');
 const ids=new Set();
 function identify(obj) {
  if(!obj || typeof obj.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(obj.id)||ids.has(obj.id))invalid('Отсутствующий или повторный ID.');
  ids.add(obj.id);
 }
 identify(doc);
 if(!Array.isArray(doc.blocks)||!doc.blocks.length)invalid('Отсутствуют разделы.');
 for(const block of doc.blocks) {
  identify(block);
  if((block.time!==undefined&&(typeof block.time!=='string'||block.time.length>40))||(block.collapsed!==undefined&&typeof block.collapsed!=='boolean'))invalid('Повреждены параметры раздела.');
  if(typeof block.title!=='string'||block.title.length>240||!Array.isArray(block.items)||!block.items.length)invalid('Повреждён раздел.');
  const layoutGroups=new Map();
  for(const [itemIndex,item] of block.items.entries()) {
   identify(item);
   if(doc.type==='handwriting'){
    if(doc.blocks.length!==1||block.items.length!==1||item.kind!=='ink'||item.layoutGroup!==undefined)invalid('Неверная структура рукописи.');
    materialInkValidate(item);
    continue;
   }
   if(item.layoutGroup!==undefined){
    const group=item.layoutGroup;
    if(!group||typeof group!=='object'||Array.isArray(group)||Object.keys(group).length!==2||typeof group.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(group.id)||!['row','carousel'].includes(group.mode)||!['image','graph','diagram'].includes(item.kind))invalid('Повреждена группа иллюстраций.');
    let record=layoutGroups.get(group.id);
    if(!record){record={mode:group.mode,count:0,end:itemIndex-1};layoutGroups.set(group.id,record);}
    if(record.mode!==group.mode)invalid('Повреждены параметры группы иллюстраций.');
    if(record.end!==itemIndex-1)invalid('Группа иллюстраций должна идти подряд.');
    record.count++;record.end=itemIndex;
   }
   if(item.kind==='graph'||item.kind==='diagram'){
    if(item.width!==undefined&&(!Number.isFinite(item.width)||item.width<10||item.width>100))invalid('Повреждена ширина рисунка.');
    if(item.align!==undefined&&!['left','right','center'].includes(item.align))invalid('Повреждено выравнивание рисунка.');
    if(item.caption!==undefined&&(typeof item.caption!=='string'||item.caption.length>500))invalid('Повреждена подпись рисунка.');
    if(item.kind==='graph')qwValidateGraph(item.model);else qwValidateDiagram(item.model);
   }else if(item.kind==='image'){
    materialRasterParts(item.data);if(item.illustration!==undefined)illustrationValidate(item.illustration);
    if(!Number.isFinite(item.width)||item.width<10||item.width>100||!['left','center','right'].includes(item.align)||typeof item.caption!=='string'||item.caption.length>500)invalid('Повреждены параметры изображения.');
   }else{
    if(!['text','note','quote'].includes(item.kind)||typeof item.source!=='string')invalid('Неизвестный объект.');
    if(item.style)qwTextStyle(item.style);
   }
  }
  for(const group of layoutGroups.values())if(group.count<2||group.mode==='row'&&group.count>4)invalid('Проверьте количество объектов в группе иллюстраций.');
 }
 if(doc.type==='illustration')qoIllustrationValidate(doc);
 if(new TextEncoder().encode(JSON.stringify(doc)).length>MATERIAL_LIMIT)invalid('Размер больше 64 МБ.');
 return doc;
}
function materialCopyItem(item){
 const copy=structuredClone(item);copy.id=materialId();
 for(const layer of copy.illustration?.layers||[])layer.id=materialId();
 return copy;
}
function materialCopy(original) {
 const copy=structuredClone(materialValidate(original));
 copy.id=materialId();copy.createdAt=new Date().toISOString();
 for(const block of copy.blocks){block.id=materialId();block.items=block.items.map(materialCopyItem);}
 return copy;
}
function materialMeta(doc) {
 const {id,type,title,tags,updatedAt,createdAt}=doc;
 return {id,type,title,tags,updatedAt,...(type==='handwriting'?{topic:doc.topic||''}:{}),...(createdAt?{createdAt}:{}),...(type==='illustration'?{topic:doc.topic,kind:doc.blocks[0].items[0].kind,library:structuredClone(doc.library)}:{})};
}
function materialInScope(doc,scope){return scope==='all'||(scope==='illustrations'?doc.type==='illustration':doc.type!=='illustration');}

let materialConnection;
function materialIDB() {
 if(!materialConnection)materialConnection=new Promise((resolve,reject)=>{
  const request=indexedDB.open('quantum-office-materials',2);
  request.onupgradeneeded=e=>{
   request.result.createObjectStore('organization');
   if(e.oldVersion>=1)return;
   request.result.createObjectStore('documents');
   request.result.createObjectStore('catalog');
  };
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();materialConnection=null;};resolve(db);};
  request.onerror=()=>reject(request.error);
 }).catch(e=>{materialConnection=null;throw e;});
 return materialConnection;
}
async function materialStore(op,p={}) {
 if(op==='list'||op==='snapshot'){
  const scope=p.scope??'studio';if(!['studio','illustrations','all'].includes(scope))throw Error('Неизвестная область каталога');p={...p,scope};
 }
 if(op==='put') {materialValidate(p.doc);if(p.doc.type==='handwriting')await materialCheckImages(p.doc);p={...p,meta:materialMeta(p.doc)};}
 if(p.change)materialCheckDirectory(p.change.data);
 if(op==='restore'){
  materialArchiveSize(p.documents);
  for(const doc of p.documents)if(doc.type==='handwriting')await materialCheckImages(doc);
 }
 if(qoNativeDesktop)return globalThis.__TAURI__.core.invoke('material_command',{operation:op,payload:p});
 const db=await materialIDB();
 if(op==='snapshot'||op==='restore'||op==='directory'||op==='organize')return materialArchiveIDB(db,op,p);
 const write=op==='put'||op==='delete';
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(p.change?['documents','catalog','organization']:['documents','catalog'],write?'readwrite':'readonly');
  const docs=tx.objectStore('documents'),catalog=tx.objectStore('catalog');
  let result=null,problem;
  if(p.change)materialOrganizationIDB(tx,p.change,e=>{problem=e;tx.abort();});
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(problem||tx.error||Error('Транзакция Studio прервана'));
  const req=op==='list'?catalog.getAll():docs.get(p.id);
  req.onsuccess=()=>{
   if(!write){result=op==='list'?(req.result||[]).filter(row=>materialInScope(row,p.scope)):req.result??null;return;}
   if((req.result?.revision??0)!==p.revision){problem=Error('Материал изменён в другом окне');tx.abort();return;}
   result=p.revision+1;
   if(op==='put'){docs.put({doc:p.doc,revision:result},p.id);catalog.put(p.meta,p.id);}
   else {docs.delete(p.id);catalog.delete(p.id);}
  };
 });
}
