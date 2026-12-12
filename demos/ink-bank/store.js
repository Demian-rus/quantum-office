/* Isolated lab DB. A legacy task edit cannot update or delete a sidecar revision. */
const InkLabStore = (() => {
  const name='quantum-ink-contract-lab-v1',bankId='synthetic-physics';
  const request = req => new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);});
  async function open(suffix='') {
    if(!/^[a-z0-9-]{0,80}$/.test(suffix))throw Error('Недопустимый ID стенда');
    const req=indexedDB.open(name+suffix,1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('tasks',{keyPath:'id'});
      req.result.createObjectStore('heads');
      req.result.createObjectStore('versions',{keyPath:['bankId','taskId','born','revision']});
    };
    return request(req);
  }
  const done=tx=>new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=()=>fail(tx.error||Error('Транзакция отменена'));});
  async function seed(db,rows) {
    const tx=db.transaction('tasks','readwrite'),end=done(tx),tasks=tx.objectStore('tasks');
    for(const row of rows) if(!await request(tasks.get(row.id)))tasks.add(row);
    await end;
  }
  async function read(db,id) {
    const tx=db.transaction(['tasks','heads','versions']);
    const task=await request(tx.objectStore('tasks').get(id));
    if(!task)throw Error('Задание отсутствует');
    const key=[bankId,id,task.born],rev=await request(tx.objectStore('heads').get(key));
    const ink=rev?await request(tx.objectStore('versions').get([...key,rev])):null;
    if(ink)await InkContract.verify(ink);
    return {task,ink};
  }
  async function save(db,record,expectedTaskRevision) {
    await InkContract.verify(record);
    const tx=db.transaction(['tasks','heads','versions'],'readwrite'),end=done(tx);
    const key=[record.bankId,record.taskId,record.born];
    const [task,rev]=await Promise.all([request(tx.objectStore('tasks').get(record.taskId)),request(tx.objectStore('heads').get(key))]);
    if(record.bankId!==bankId||task?.born!==record.born||task.revision!==expectedTaskRevision||(rev||0)+1!==record.revision) {
      tx.abort();await end.catch(()=>{});throw Error('Конфликт ревизий. Откройте актуальную версию задания.');
    }
    tx.objectStore('versions').add(record);
    tx.objectStore('heads').put(record.revision,key);
    await end;
  }
  async function snapshot(db) {
    const tx=db.transaction(['tasks','heads','versions']);
    const tasks=await request(tx.objectStore('tasks').getAll());
    const records=await Promise.all(tasks.map(async task=>{
      const key=[bankId,task.id,task.born],rev=await request(tx.objectStore('heads').get(key));
      return rev?request(tx.objectStore('versions').get([...key,rev])):null;
    }));
    return {tasks,attachments:records.filter(Boolean)};
  }
  async function restoreEmpty(db,tasks,attachments) {
    for(const a of attachments)await InkContract.verify(a);
    const tx=db.transaction(['tasks','heads','versions'],'readwrite'),end=done(tx);
    try{
      for(const name of tx.objectStoreNames)if(await request(tx.objectStore(name).count()))throw Error('Для переноса нужен пустой стенд');
      for(const task of tasks)await request(tx.objectStore('tasks').add(task));
      for(const a of attachments){
        if(!tasks.some(t=>a.bankId===bankId&&t.id===a.taskId&&t.born===a.born))throw Error('Неверная связь вложения');
        await request(tx.objectStore('versions').add(a));
        await request(tx.objectStore('heads').add(a.revision,[bankId,a.taskId,a.born]));
      }
    }catch(error){try{tx.abort();}catch{}await end.catch(()=>{});throw error;}
    await end;
  }
  return {open,seed,read,save,snapshot,restoreEmpty,bankId,request};
})();
