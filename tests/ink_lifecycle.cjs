const assert=require('node:assert/strict');

module.exports=async function lifecycle(page){
  const result=await page.evaluate(async()=>{
    const store=InkLabStore,contract=InkContract,dbs=[];
    async function fresh(){const db=await store.open('-'+crypto.randomUUID());dbs.push(db);return db;}
    const reject=async fn=>{try{await fn();}catch{return true;}throw Error('Ожидался отказ');};
    const check=(test,msg)=>{if(!test)throw Error(msg);};
    async function legacy(db,op){const tx=db.transaction('tasks','readwrite');op(tx.objectStore('tasks'));await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=fail;});}
    async function save(db,row,revision,source,ink,layout){
      const record=await contract.attachment(store.identity(row.bank,row.task),revision,source,layout,ink);
      await store.save(db,record,row.task.revision);return record;
    }
    try{
      const a=await fresh(),b=await fresh(),original=await store.open();dbs.push(original);
      const fixture=structuredClone((await store.read(original,'energy')).task);
      delete fixture.generation;await store.seed(a,[fixture]);await store.seed(b,[fixture]);
      let first=await store.read(a,'energy'),other=await store.read(b,'energy');
      check(first.bank!==other.bank && first.task.generation!==other.task.generation,'Банки и поколения совпали');
      const source=contract.condition(first.task.task),proof=await InkPublisher.prepared(source);
      const ink={version:2,pages:[{id:'p',grid:false,strokes:[
        {id:'p1',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:4,points:[[3,5],[5,7]]},
        {id:'v',tool:'shape',shape:'doubleArrow',color:'#ff0000',widthMm:.6,fill:null,points:[[20,80],[80,40]]}
      ]}]};
      const one=await save(a,first,1,source,ink,proof.layout);
      await reject(()=>store.save(b,one,1));await reject(()=>store.copy(first,b));
      first=await store.read(a,'energy');
      const clean=await store.copy(first,a,'task-only'),clone=await store.copy(first,a,'with-ink'),imported=await store.copy(first,b,'with-ink');
      check(!(await store.read(a,clean.id)).ink,'У копии неожиданно есть решение');
      for(const [db,row] of [[a,clone],[b,imported]]){
        const copy=await store.read(db,row.id);
        check(copy.ink.copiedFrom===one.sha256&&copy.ink.generation!==one.generation&&copy.task.id!==first.task.id&&
          JSON.stringify(copy.ink.ink)===JSON.stringify(ink)&&copy.ink.sourceHash===await contract.digest(contract.condition(copy.task.task)),'Неверная копия');
      }
      check(!(await store.read(b,'energy')).ink,'Коллизия перезаписала задание');
      const ordinary=structuredClone(first.task);ordinary.task.comment='Изменён текст';ordinary.revision++;
      await legacy(a,t=>t.put(ordinary));
      let edited=await store.read(a,'energy');
      check(edited.ink.sha256===one.sha256&&edited.ink.sourceHash===await contract.digest(contract.condition(edited.task.task)),'Текстовое решение повлияло на штрихи');
      const changed=structuredClone(ordinary);changed.task.prompt+=' Изменение';changed.revision++;
      await legacy(a,t=>t.put(changed));edited=await store.read(a,'energy');
      check(edited.ink.sha256===one.sha256&&edited.ink.sourceHash!==await contract.digest(contract.condition(edited.task.task)),'Пропущено изменение условия');
      await reject(()=>store.copy(edited,b,'with-ink'));
      const updated=await contract.attachment(store.identity(edited.bank,edited.task),2,source,proof.layout,ink);
      // Fail after IDB has already accepted the new payload, before moving its head.
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args){
        if(this.name==='registry')throw new DOMException('synthetic quota','QuotaExceededError');
        return put.apply(this,args);
      };
      try{await reject(()=>store.save(a,updated,changed.revision));}finally{IDBObjectStore.prototype.put=put;}
      check((await store.read(a,'energy')).ink.sha256===one.sha256&&!(await store.snapshot(a)).history.some(h=>h.record.sha256===updated.sha256),'Частично сохранённая версия');
      const writes=await Promise.allSettled([store.save(a,updated,changed.revision),store.save(a,updated,changed.revision)]);
      check(writes.filter(r=>r.status==='fulfilled').length===1,'Не сработал CAS');
      await store.retire(a,changed);
      const deletedBackup=await InkTransfer.create(a,'QBACKUP');
      // Old client recreates even the exact ID, creation time, number and condition.
      const stranger={...changed};delete stranger.generation;await legacy(a,t=>t.add(stranger));
      const unknown=await store.read(a,'energy');
      check(unknown.unbound&&!unknown.ink,'Чужое поколение получило решение');
      await reject(()=>store.recover(a,first.task.generation));
      await store.bind(a,unknown.task);const independent=await store.read(a,'energy');
      check(!independent.ink&&independent.task.generation!==first.task.generation,'Подмена поколения');
      // A legacy backup/replace removes the current attachment token entirely.
      await legacy(a,t=>t.delete('energy'));await store.recover(a,first.task.generation);
      check((await store.read(a,'energy')).ink.sha256===updated.sha256,'Не восстановлена рукопись');
      for(const kind of ['QWBANK','QBACKUP']){
        const archive=kind==='QBACKUP'?deletedBackup:await InkTransfer.create(a,kind),target=await fresh();
        const broken=structuredClone(archive);broken.history=broken.history.filter(h=>h.record.sha256!==one.sha256);
        const {sha256,...body}=broken;broken.sha256=await contract.digest(body);
        await reject(()=>InkTransfer.restore(target,broken));check(!(await store.snapshot(target)).tasks.length,'Частичное восстановление');
        await InkTransfer.restore(target,archive);
        if(kind==='QBACKUP')await store.recover(target,first.task.generation);
        const restored=await store.read(target,'energy'),snapshot=await store.snapshot(target);
        check(restored.bank===first.bank&&restored.ink.sha256===updated.sha256&&snapshot.history.some(h=>h.record.sha256===one.sha256),'Потеря истории/корзины');
        await reject(()=>InkTransfer.restore(target,archive));
      }
      // Exercise an actual historical lab DB that received only revision 3 from
      // a v1 portable package. Reuse its real legacy key paths and exact bytes.
      const legacyRecord=await contract.attachment({bankId:'synthetic-physics',taskId:fixture.id,born:fixture.born},3,source,proof.layout,ink);
      const suffix='-'+crypto.randomUUID(),req=indexedDB.open('quantum-ink-contract-lab-v1'+suffix,1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('tasks',{keyPath:'id'}).add(fixture);
        req.result.createObjectStore('heads').add(3,['synthetic-physics',fixture.id,fixture.born]);
        req.result.createObjectStore('versions',{keyPath:['bankId','taskId','born','revision']}).add(legacyRecord);
      };
      const previous=await store.request(req);previous.close();const upgraded=await store.open(suffix);dbs.push(upgraded);
      const pending=await store.read(upgraded,fixture.id);check(pending.unbound&&!pending.ink,'Автопривязка старой рукописи');
      const quarantined=await InkTransfer.create(upgraded,'QWBANK');
      check(!quarantined.attachments.length&&quarantined.history[0].record.sha256===legacyRecord.sha256,'Пропал архив до подтверждения');
      await store.bind(upgraded,pending.task,pending.candidates[0].generation);
      check((await store.read(upgraded,fixture.id)).ink.sha256===legacyRecord.sha256,'Не сохранена старая версия');
      await reject(()=>store.request(indexedDB.open('quantum-ink-contract-lab-v1'+suffix,1)));
      const modern=await InkTransfer.create(upgraded,'QWBANK');
      const legacyFile=await contract.pack('synthetic-physics','QWBANK',modern.legacy,[legacyRecord]),legacyDest=await fresh();
      await InkTransfer.restore(legacyDest,legacyFile);
      check((await store.read(legacyDest,fixture.id)).ink.sha256===legacyRecord.sha256,'Архив INK-01.C не восстановлен');
      return true;
    }finally{dbs.forEach(db=>db.close());}
  });
  assert.equal(result,true);
};
