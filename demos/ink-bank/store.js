/* Synthetic bank only. Registry, rows and immutable versions share one transaction. */
const InkLabStore=(()=>{
  const name='quantum-ink-contract-lab-v1',stores=['tasks','meta','registry','history'];
  const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  async function transaction(db,mode,fn){
    const tx=db.transaction(stores,mode);
    const end=new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=()=>fail(tx.error||Error('Транзакция отменена'));});
    end.catch(()=>{});
    const tables=Object.fromEntries(stores.map(k=>[k,tx.objectStore(k)]));
    try{const value=await fn(tables);await end;return value;}
    catch(error){try{tx.abort();}catch{}await end.catch(()=>{});throw error;}
  }
  const link=row=>({id:row.id,born:row.born,number:row.number,generation:row.generation,revision:0});
  const identity=(bank,row)=>({bankId:bank,taskId:row.id,born:row.born,generation:row.generation});
  async function open(suffix=''){
    if(!/^[a-z0-9-]{0,80}$/.test(suffix))throw Error('Недопустимый ID стенда');
    const req=indexedDB.open(name+suffix,2);
    req.onupgradeneeded=event=>{
      const db=req.result,tx=req.transaction;
      const meta=db.createObjectStore('meta'),registry=db.createObjectStore('registry',{keyPath:'generation'}),history=db.createObjectStore('history');
      if(!event.oldVersion){db.createObjectStore('tasks',{keyPath:'id'});meta.add(crypto.randomUUID(),'bank');return;}
      // Preserve the v1 bytes. Its (id, creation time) has no incarnation proof.
      meta.add('synthetic-physics','bank');
      const generations=new Map(),lookup=(id,born)=>{
        const key=JSON.stringify([id,born]);
        if(!generations.has(key))generations.set(key,crypto.randomUUID());
        return generations.get(key);
      };
      const ledgers=[],firstRevision=new Map();let scans=0;
      function scanned(){
        if(++scans!==2)return;
        for(const l of ledgers)registry.add({...l,baseRevision:firstRevision.get(l.generation)||1});
      }
      const heads=tx.objectStore('heads').openCursor();
      heads.onsuccess=()=>{const c=heads.result;if(!c){scanned();return;}
        const [,id,born]=c.key,generation=lookup(id,born);
        ledgers.push({id,born,generation,revision:c.value,legacy:true});c.continue();};
      const versions=tx.objectStore('versions').openCursor();
      versions.onsuccess=()=>{const c=versions.result;if(!c){scanned();return;}
        const a=c.value,g=lookup(a.taskId,a.born);
        firstRevision.set(g,Math.min(firstRevision.get(g)??a.revision,a.revision));
        history.add(a,[g,a.revision]);c.continue();};
    };
    const db=await request(req);db.onversionchange=()=>db.close();return db;
  }
  async function seed(db,rows){
    await transaction(db,'readwrite',async t=>{
      const existing=await request(t.registry.getAll());
      for(const row of rows){
        if(await request(t.tasks.get(row.id))||existing.some(l=>l.id===row.id))continue;
        const fresh={...row,generation:crypto.randomUUID()};await request(t.tasks.add(fresh));await request(t.registry.add(link(fresh)));
      }
    });
  }
  function matches(l,row){return l && !l.deleted && l.id===row.id && l.born===row.born && l.generation===row.generation;}
  async function read(db,id){
    const value=await transaction(db,'readonly',async t=>{
      const task=await request(t.tasks.get(id));if(!task)throw Error('Задание отсутствует');
      const bank=await request(t.meta.get('bank'));
      const l=task.generation&&await request(t.registry.get(task.generation));
      if(!matches(l,task)){
        const candidates=(await request(t.registry.getAll())).filter(r=>r.id===id);
        for(const candidate of candidates){
          if(!candidate.revision)continue;
          const a=await request(t.history.get([candidate.generation,candidate.revision]));
          if(!a)throw Error('Прежняя редакция отсутствует в архиве');
          candidate.prompt=a.source.prompt;
        }
        return {task,bank,ink:null,unbound:true,candidates};
      }
      const ink=l.revision?await request(t.history.get([l.generation,l.revision])):null;
      if(l.revision && (!ink||ink.bankId!==bank||ink.taskId!==id||ink.born!==task.born||
        (ink.generation&&ink.generation!==l.generation)||ink.revision!==l.revision))throw Error('Нарушена связь с актуальной редакцией Ink');
      return {task,bank,ink};
    });
    if(value.ink)await InkContract.verify(value.ink);
    return value;
  }
  // An operator may start an independent solution or explicitly attest an old binding.
  async function bind(db,expected,chosen=null){
    return transaction(db,'readwrite',async t=>{
      const row=await request(t.tasks.get(expected.id));
      if(!row||row.revision!==expected.revision||row.born!==expected.born||row.generation!==expected.generation)
        throw Error('Конфликт привязки');
      if(row.generation&&matches(await request(t.registry.get(row.generation)),row))throw Error('Задание уже связано');
      const old=chosen&&await request(t.registry.get(chosen));
      if(chosen&&(!old||old.id!==row.id||old.born!==row.born||old.deleted))throw Error('Другое поколение задания');
      row.generation=chosen||crypto.randomUUID();
      if(!chosen)await request(t.registry.add(link(row)));
      await request(t.tasks.put(row));
    });
  }
  async function save(db,record,expectedRevision){
    await InkContract.verify(record);
    return transaction(db,'readwrite',async t=>{
      const row=await request(t.tasks.get(record.taskId)),bank=await request(t.meta.get('bank'));
      const l=record.generation&&await request(t.registry.get(record.generation));
      if(!row||!matches(l,row)||bank!==record.bankId||row.born!==record.born||expectedRevision!==row.revision||record.revision!==l.revision+1)
        throw Error('Конфликт ревизий. Откройте актуальную версию задания.');
      await request(t.history.add(record,[l.generation,record.revision]));
      await request(t.registry.put({...l,revision:record.revision}));
    });
  }
  async function retire(db,expected){
    return transaction(db,'readwrite',async t=>{
      const row=await request(t.tasks.get(expected.id)),l=await request(t.registry.get(expected.generation));
      if(!row||!matches(l,row)||row.revision!==expected.revision)throw Error('Конфликт удаления');
      await request(t.registry.put({...l,deleted:row}));await request(t.tasks.delete(row.id));
    });
  }
  async function recover(db,generation){
    return transaction(db,'readwrite',async t=>{
      const l=await request(t.registry.get(generation));
      if(!l?.deleted || await request(t.tasks.get(l.id)))throw Error('Для восстановления нужен свободный ID');
      if((await request(t.tasks.getAll())).some(row=>row.number===l.deleted.number))throw Error('Номер восстановленного задания занят');
      const row=l.deleted;delete l.deleted;await request(t.tasks.add(row));await request(t.registry.put(l));
    });
  }
  async function copy(source,db,choice){
    if(!['task-only','with-ink'].includes(choice))throw Error('Укажите, нужно ли копировать решение');
    if(choice==='with-ink'&&(!source.ink||source.unbound))throw Error('Нет подтверждённой рукописи');
    const row=structuredClone(source.task);row.id=crypto.randomUUID();row.task.id=row.id;
    row.generation=crypto.randomUUID();row.revision=1;row.born=new Date().toISOString();
    const bank=await transaction(db,'readonly',t=>request(t.meta.get('bank')));
    let record=null;
    if(choice==='with-ink'){
      const a=await InkContract.verify(source.ink);
      if(a.bankId!==source.bank||a.taskId!==source.task.id||a.born!==source.task.born||
        (a.generation && a.generation!==source.task.generation)||a.sourceHash!==await InkContract.digest(InkContract.condition(source.task.task)))
        throw Error('Требуется сверка исходного условия и рукописи');
      record=await InkContract.attachment({...identity(bank,row),copiedFrom:a.sha256},1,InkContract.condition(row.task),a.layout,a.ink);
    }
    await transaction(db,'readwrite',async t=>{
      if(bank!==await request(t.meta.get('bank')))throw Error('Изменилась принадлежность банка');
      const rows=await request(t.tasks.getAll()),links=await request(t.registry.getAll());
      row.number=1+[...rows,...links].reduce((max,r)=>Math.max(max,r.number||0),0);
      if(row.number>99999)throw Error('Исчерпаны номера заданий');
      await request(t.tasks.add(row));await request(t.registry.add({...link(row),revision:record?1:0}));
      if(record)await request(t.history.add(record,[row.generation,1]));
    });
    return row;
  }
  async function snapshot(db){
    return transaction(db,'readonly',async t=>{
      const [bank,tasks,registry,keys,records]=await Promise.all([request(t.meta.get('bank')),request(t.tasks.getAll()),request(t.registry.getAll()),request(t.history.getAllKeys()),request(t.history.getAll())]);
      const history=records.map((record,i)=>({generation:keys[i][0],record}));
      const heads=new Map(registry.map(l=>[l.generation,l]));
      for(const row of tasks)if(!matches(heads.get(row.generation),row))delete row.generation;
      const active=new Set(tasks.map(row=>row.generation));
      const attachments=history.filter(h=>active.has(h.generation)&&heads.get(h.generation)?.revision===h.record.revision).map(h=>h.record);
      return {bank,tasks,registry,history,attachments};
    });
  }
  async function restoreEmpty(db,snap){
    return transaction(db,'readwrite',async t=>{
      for(const k of ['tasks','registry','history'])if(await request(t[k].count()))throw Error('Для восстановления нужен пустой стенд');
      await request(t.meta.put(snap.bank,'bank'));
      for(const row of snap.tasks)await request(t.tasks.add(row));
      for(const l of snap.registry)await request(t.registry.add(l));
      for(const h of snap.history)await request(t.history.add(h.record,[h.generation,h.record.revision]));
    });
  }
  return {open,seed,read,save,identity,bind,retire,recover,copy,snapshot,restoreEmpty,request};
})();
