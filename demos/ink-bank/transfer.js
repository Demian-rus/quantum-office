/* Compose and validate both components before importing into an empty lab. */
const InkTransfer=(()=>{
  const office=()=>document.getElementById('office').contentWindow;
  async function create(db,kind) {
    const {tasks,attachments}=await InkLabStore.snapshot(db),w=office();
    const records=tasks.map(row=>({id:row.id,bankNumber:row.number,revision:row.revision,createdAt:row.born,updatedAt:row.born,task:row.task}));
    let legacy;
    if(kind==='QWORK'){
      legacy=w.qwValidate({...w.qwProject(),tasks:tasks.map(t=>({...t.task,source:{kind:'bank',id:t.id,number:t.number,createdAt:t.born}}))});
    }else{
      const meta={sequence:Math.max(0,...records.map(r=>r.bankNumber)),legacyMigration:{state:'none'},legacyBackup:null};
      legacy=await w.createBankBackupV3({records,meta});
      if(kind==='QBACKUP')legacy=JSON.parse(await w.encodeOfficeBackupWithBank(w.newWorkspace(),{name:'Текст',html:''},
        {name:'Презентация',active:0,slides:[{items:[]}]},w.qoPhotoState(),legacy));
    }
    return InkContract.pack(InkLabStore.bankId,kind,legacy,attachments);
  }
  async function restore(db,packed){
    const w=office();let rows;
    const verified=await InkContract.unpack(packed,InkLabStore.bankId,async(kind,legacy)=>{
      if(kind==='QWORK'){
        rows=w.qwValidate(legacy).tasks.map(task=>({id:task.source.id,born:task.source.createdAt,number:task.source.number,revision:1,task}));
      }else{
        const archive=kind==='QBACKUP'?(await w.decodeOfficeBackupWithBank(JSON.stringify(legacy))).bank:legacy;
        const {archive:bank}=await w.verifyBankBackupV3(archive);
        rows=bank.records.map(r=>({id:r.id,born:r.createdAt,number:r.bankNumber,revision:r.revision,task:r.task}));
      }
      return rows.map(t=>({taskId:t.id,bankId:InkLabStore.bankId,born:t.born}));
    });
    await InkLabStore.restoreEmpty(db,rows,verified.attachments);
  }
  return {create,restore};
})();
