/* Compose and validate both components before importing into an empty lab. */
const InkTransfer=(()=>{
  const office=()=>document.getElementById('office').contentWindow;
  async function create(db,kind) {
    const snap=await InkLabStore.snapshot(db),{tasks,attachments}=snap,w=office();
    const records=tasks.map(row=>({id:row.id,bankNumber:row.number,revision:row.revision,createdAt:row.born,updatedAt:row.born,task:row.task}));
    let legacy;
    if(kind==='QWORK'){
      legacy=w.qwValidate({...w.qwProject(),tasks:tasks.map(t=>({...t.task,source:{kind:'bank',id:t.id,number:t.number,createdAt:t.born}}))});
    }else{
      const sequence=[...tasks,...snap.registry].reduce((max,r)=>Math.max(max,r.number||0),0);
      const meta={sequence,legacyMigration:{state:'none'},legacyBackup:null};
      legacy=await w.createBankBackupV3({records,meta});
      if(kind==='QBACKUP')legacy=JSON.parse(await w.encodeOfficeBackupWithBank(w.newWorkspace(),{name:'Текст',html:''},
        {name:'Презентация',active:0,slides:[{items:[]}]},w.qoPhotoState(),legacy));
    }
    const roster=tasks.map(row=>({id:row.id,born:row.born,generation:row.generation||null}));
    const live=new Set(roster.map(r=>r.generation));
    const heads=new Map(snap.registry.filter(l=>live.has(l.generation)).map(l=>[l.generation,l.revision]));
    const registry=kind==='QWORK'?snap.registry.filter(l=>live.has(l.generation)).map(l=>({...l,baseRevision:l.revision||1})):snap.registry;
    const history=kind==='QWORK'?[]:snap.history.filter(h=>heads.get(h.generation)!==h.record.revision);
    const body={kind:'quantum-ink-transfer',version:2,format:kind,bankId:snap.bank,legacy,attachments,roster,registry,history};
    const packed={...body,sha256:await InkContract.digest(body)};
    await inspect(packed);return packed;
  }
  async function rowsFrom(kind,legacy){
    const w=office();
    if(kind==='QWORK')return w.qwValidate(legacy).tasks.map(task=>({id:task.source.id,born:task.source.createdAt,number:task.source.number,revision:1,task}));
    const archive=kind==='QBACKUP'?(await w.decodeOfficeBackupWithBank(JSON.stringify(legacy))).bank:legacy;
    const {archive:bank}=await w.verifyBankBackupV3(archive);
    return bank.records.map(r=>({id:r.id,born:r.createdAt,number:r.bankNumber,revision:r.revision,task:r.task}));
  }
  async function inspect(packed){
    const {sha256,...body}=packed;
    if(body.kind!=='quantum-ink-transfer'||![1,2].includes(body.version)||!['QWORK','QWBANK','QBACKUP'].includes(body.format)||
      typeof body.bankId!=='string'||!body.bankId||!Array.isArray(body.attachments)||await InkContract.digest(body)!==sha256)throw Error('Повреждён пакет переноса');
    const tasks=await rowsFrom(body.format,body.legacy);
    const byId=new Map(tasks.map(t=>[t.id,t]));
    if(byId.size!==tasks.length)throw Error('Повтор ID задания');
    let {roster,registry,history}=body;
    if(body.version===1){
      // A verified, explicitly restored v1 package is a single snapshot. Assign
      // independent generations in its empty destination; keep record bytes intact.
      roster=tasks.map(t=>({id:t.id,born:t.born,generation:crypto.randomUUID()}));
      registry=roster.map(r=>{
        const revision=body.attachments.find(a=>a.taskId===r.id&&a.born===r.born)?.revision||0;
        return {...r,revision,baseRevision:revision||1};
      });
      history=[];
    }
    const fail=()=>{throw Error('Несогласованный реестр рукописей');};
    if(!Array.isArray(registry)||!Array.isArray(history)||!Array.isArray(roster)||tasks.length!==roster.length)fail();
    const links=new Map(registry.map(l=>[l.generation,l])),rowIds=new Set(),live=new Map();
    if(links.size!==registry.length)fail();
    for(const l of registry){
      if(typeof l.generation!=='string'||!l.generation||typeof l.id!=='string'||!l.id||!l.born||
        !Number.isSafeInteger(l.revision)||l.revision<0||(l.baseRevision!==undefined&&(!Number.isSafeInteger(l.baseRevision)||l.baseRevision<1||l.baseRevision>Math.max(1,l.revision))))fail();
      if(l.deleted&&(l.deleted.id!==l.id||l.deleted.generation!==l.generation||l.deleted.born!==l.born))fail();
    }
    for(const r of roster){
      const t=byId.get(r.id), l=links.get(r.generation);
      if(!t||r.born!==t.born||rowIds.has(r.id))fail();rowIds.add(r.id);
      if(r.generation){
        if(!l||l.id!==r.id||l.born!==r.born||l.deleted||live.has(r.generation))fail();
        t.generation=r.generation;live.set(r.generation,l);
      }
    }
    history=[...history];
    const current=new Set();
    for(const a of body.attachments){
      const g=byId.get(a.taskId)?.generation,l=live.get(g);
      if(!l||l.revision!==a.revision||current.has(g))fail();
      current.add(g);history.push({generation:g,record:a});
    }
    for(const l of live.values())if(l.revision&&!current.has(l.generation))fail();
    const seen=new Map();
    for(const {generation,record} of history){
      const l=links.get(generation),revs=seen.get(generation)||new Set();
      if(!l||record.taskId!==l.id||record.bankId!==body.bankId||record.born!==l.born||
        (record.generation && record.generation!==generation)||record.revision>(l.revision)||record.revision<(l.baseRevision||1)||revs.has(record.revision))fail();
      await InkContract.verify(record);revs.add(record.revision);seen.set(generation,revs);
    }
    for(const l of registry)if((seen.get(l.generation)?.size||0)!==Math.max(0,l.revision-(l.baseRevision||1)+1))fail();
    return {bank:body.bankId,tasks,registry,history};
  }
  async function restore(db,packed){
    await InkLabStore.restoreEmpty(db,await inspect(packed));
  }
  return {create,restore};
})();
