// A transaction's completion, not the success of its individual put(), is the
// application commit boundary. This is a local draft, never a saved disk file.
export class PsDraftStore {
 constructor({factory=globalThis.indexedDB,name='quantum-photo-studio-v2',limit=64*1024*1024}={}){this.factory=factory;this.name=name;this.limit=limit;this.dbPromise=null;}
 async open(){
  if(!this.factory)throw Error('IndexedDB недоступна');
  if(this.dbPromise)return this.dbPromise;
  this.dbPromise=new Promise((resolve,reject)=>{
   let req;try{req=this.factory.open(this.name,1);}catch(e){reject(e);return;}
   let settled=false;
   req.onupgradeneeded=()=>{const db=req.result;db.createObjectStore('documents',{keyPath:'id'});db.createObjectStore('recent',{keyPath:'id'});db.createObjectStore('meta');};
   req.onerror=()=>{settled=true;reject(req.error||Error('Не удалось открыть хранилище'));};
   req.onblocked=()=>{settled=true;reject(Error('Закройте другую вкладку с предыдущей версией хранилища'));};
   req.onsuccess=()=>{const db=req.result;if(settled){db.close();return;}settled=true;db.onversionchange=()=>{db.close();this.dbPromise=null;};resolve(db);};
  }).catch(e=>{this.dbPromise=null;throw e;});
  return this.dbPromise;
 }
 async save(doc,text,now=Date.now(),stageOnly=false){
  const bytes=new Blob([text]).size;if(bytes>this.limit)throw Error('Черновик превышает предел 64 МиБ');
  const db=await this.open();const page=doc.pages.find(p=>p.id===doc.activePageId);
  const info={id:doc.id,name:doc.name,updatedAt:now,pageName:page.name||null,width:page.width,height:page.height,pageCount:doc.pages.length};
  await new Promise((resolve,reject)=>{let tx;
   try{try{tx=db.transaction(['documents','recent','meta'],'readwrite',{durability:'strict'});}catch{tx=db.transaction(['documents','recent','meta'],'readwrite');}
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('Ошибка записи IndexedDB'));tx.onabort=()=>reject(tx.error||Error('Запись черновика прервана'));
    if(stageOnly){tx.objectStore('documents').add({id:doc.id,text});}else{tx.objectStore('documents').put({id:doc.id,text});tx.objectStore('recent').put(info);tx.objectStore('meta').put({id:doc.id,updatedAt:now},'active');}
   }catch(e){try{tx?.abort();}catch{}reject(e);}
  });
  return info;
 }
 async discardStaged(id){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction(['documents','recent'],'readwrite');const req=tx.objectStore('recent').get(id);req.onsuccess=()=>{if(!req.result)tx.objectStore('documents').delete(id);};tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);});}
 async get(store,key,all=false){const db=await this.open();return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,'readonly');let val;
  const req=all?tx.objectStore(store).getAll():tx.objectStore(store).get(key);
  req.onsuccess=()=>{val=req.result;};tx.oncomplete=()=>resolve(val);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Не удалось прочитать черновик'));
 });}
 async list(){return (await this.get('recent',null,true)).sort((a,b)=>b.updatedAt-a.updatedAt);}
 async active(){return this.get('meta','active');}
 async read(id){const x=await this.get('documents',id);return x?.text??null;}
}

