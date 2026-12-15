const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{seed,snapshot}=require('./storage_integration_fixture.cjs');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Disposable hosted runner only');
 const phase=process.argv[2],{browser,page:p}=await require('./task1664_cdp.cjs').connectNative('production-migration-'+phase),out='evidence/storage-integration';await fs.mkdir(out,{recursive:true});
 try{
  await p.waitForFunction(()=>typeof qwBankRepository!=='undefined'&&qoNativeDesktop);
  if(phase==='seed'){const before=await seed(p);await fs.writeFile(out+'/native-before.json',JSON.stringify(before,null,2));console.log('PASS actual previous 0.4.16 writer, history/resources/draft');return;}
  const before=JSON.parse(await fs.readFile(out+'/native-before.json','utf8'));
  if(phase==='old-after'){const refused=await p.evaluate(async()=>{const r=qwBankRepository;await r.open();const t=qwTask('short');t.prompt='Forbidden obsolete writer';try{await r.createTask({id:'obsolete-write',subject:'physics',task:t});return {error:null};}catch(e){return {error:String(e.message||e),absent:!(await r.getTask('obsolete-write'))};}});assert.match(refused.error||'',/qo_storage_v4_writer/);assert.equal(refused.absent,true);console.log('PASS actual obsolete executable refused by persistent writer fence',JSON.stringify(refused));return;}
  const actual=await snapshot(p);
  const expected=phase==='final-reopen'?JSON.parse(await fs.readFile(out+'/native-edited.json','utf8')):before;
  assert.deepEqual(actual,expected);
  assert.deepEqual(await p.evaluate(async()=>{const r=qwBankRepository;await r.open();return [r.compactRecovery,r.binaryInk,r.archiveEnabled,r.indexedInkCatalogue];}),[true,true,true,true]);
  if(phase==='migrate'){
   const result=await p.evaluate(async()=>{
    const r=qwBankRepository,choose=(purpose,name)=>qoNativeInvoke('bank_archive_pick',{purpose,testName:name}),name='production-migration.qbank.zip';
    const progress=[];const unlisten=await __TAURI__.event.listen('qo-archive-progress',e=>progress.push(e.payload.stage));
    try{
     const archive=await r.exportZip64(await choose('write',name));
     if(!archive.verified||!archive.semanticVerified)throw Error('Export not verified');
     const b=await r.getTask('migration-b');await r.updateTask(b.id,{...b,task:{...b.task,prompt:'Изменение после копии: второй вариант'}},b.revision);
     const x=await r.readInk('migration-a'),model=structuredClone(x.ink.ink);
     model.pages[0].strokes.push({id:'after-backup-stroke',tool:'pen',profile:'adaptive-pen-v1',color:'#17395c',widthMm:.34,captureScale:1,points:[[20,220],[28,224],[36,220]]});
     const identity={bankId:x.bank,taskId:x.task.id,born:x.task.born,generation:x.task.generation};
     const changed=await InkContract.attachment(identity,3,x.ink.source,x.ink.layout,model);
     await r.saveInk(changed,x.task.revision,x.ink.sha256,x.resources);
     const current=await r.getTask('migration-a'),prior=await r.readInkRecovery(current.id),draft=await InkContract.attachment(identity,4,changed.source,changed.layout,changed.ink);
     const token=await r.writeInkRecovery(current.id,{version:1,candidate:current,baseRevision:current.revision,baseHash:await bankRecoveryBase(current),baseBank:x.bank,updatedAt:new Date().toISOString(),inkDraft:{record:draft,resources:x.resources,previousHash:changed.sha256}},prior.token);
     const live=await r.readInk(current.id);if(live.ink.sha256!==changed.sha256||token===prior.token)throw Error('Post-backup modification missing');
     const read=await choose('read',name);
     try{
      const inspection=await r.verifyZip64(read);
      if(!inspection.semanticVerified||inspection.history!==2||inspection.drafts!==1)throw Error('Archive inspection mismatch');
      const restored=await r.restoreZip64(read,inspection);
      if(restored.status!=='committed-verified'||!restored.verified)throw Error('Restore not verified: '+JSON.stringify(restored));
      const snaps=await r.listProtectiveSnapshots(),snap=snaps.find(s=>s.available&&s.drafts.some(d=>d.id===current.id&&d.token===token));
      if(!snap)throw Error('Pre-restore protective snapshot missing');
      const recovered=await r.readProtectiveDraft(snap.name,current.id);
      if(recovered.token!==token||recovered.inkDraft.record.sha256!==draft.sha256)throw Error('Protected compact draft changed');
      const exported=await r.exportProtectiveSnapshot(snap.name,await choose('write','production-protective.qbank.zip'));
      if(!exported.semanticVerified)throw Error('Protective export failed');
      const protectedRead=await choose('read','production-protective.qbank.zip');
      try{
       const inspected=await r.verifyZip64(protectedRead);
       if(!inspected.semanticVerified||inspected.history!==3||inspected.drafts!==1)throw Error('Protected inspection mismatch');
       const switched=await r.restoreZip64(protectedRead,inspected);
       if(!switched.verified||(await r.readInk(current.id)).ink.sha256!==changed.sha256||(await r.readInkRecovery(current.id)).token!==token||(await r.getTask(b.id)).task.prompt!=='Изменение после копии: второй вариант')throw Error('Protective restoration mismatch');
      }finally{await r.releaseZip64(protectedRead);}
      const original=await r.restoreZip64(read,await r.verifyZip64(read));
      if(!original.verified)throw Error('Return to original archive failed');
      const protectedAgain=await r.readProtectiveDraft(snap.name,current.id);
      if(protectedAgain.token!==token)throw Error('Protective snapshot lost after later restores');
      return {exported:true,verified:true,history:inspection.history,drafts:inspection.drafts,restored:true,protectedSnapshot:snap.name,protectedDraftToken:token,protectedRestored:true,progress:[...new Set(progress)]};
     }finally{await r.releaseZip64(read);}
    }finally{unlisten();}
   });
   assert.deepEqual(await snapshot(p),before);assert.ok(result.progress.includes('restore-commit'));await fs.writeFile(out+'/native-archive.json',JSON.stringify(result,null,2));
   console.log('PASS production ZIP64 full cycle including protective export, verify, restore and draft extraction');
  }
  if(phase==='reopen'){
   // Ordinary accepted editor after a real process restart.
   await p.evaluate(()=>qwBankEdit('migration-b'));
   await p.locator('[data-bank-source]').click();
   const input=p.locator('[data-bank-task-field=prompt]');await input.fill('Сохранено после восстановления: новый вариант');
   await p.locator('[data-qw-action=bank-edit-save]').click();
   await p.locator('#qw-bank-list [data-bank-entry="migration-b"]').waitFor();
   const edited=await snapshot(p);assert.equal(edited.other.task.prompt,'Сохранено после восстановления: новый вариант');assert.equal(edited.other.bankNumber,before.other.bankNumber);assert.deepEqual(edited.ink,before.ink);assert.deepEqual(edited.draft,before.draft);
   await fs.writeFile(out+'/native-edited.json',JSON.stringify(edited,null,2));
   console.log('PASS normal editing and save after recovery');
  }
  console.log('PASS production native '+phase+' exact old data, history, draft, binary transport and catalogue');
 }finally{await browser.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
