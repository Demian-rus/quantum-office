/* Actual WebView2 bank workspace. Only deterministic CI picker input is substituted;
 * the Tauri command, path capability, ZIP IO, app validators and UI are real. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||!process.env.QO_NATIVE_PID)throw Error('Disposable native CI only');
 const {browser,page:p}=await require('./task1664_cdp.cjs').connectNative('storage-scale01b-native-zip-ui');
 p.setDefaultTimeout(180000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.waitForFunction(()=>typeof qwBankRepository!=='undefined'&&qoNativeDesktop);
  const initial=await p.evaluate(async()=>{
   await qwBankRepository.open();if(!qwBankRepository.compactRecovery)throw Error('Expected gated v4');
   const r=qwBankRepository;globalThis.__nativePickerName='ui-native.qbank.zip';globalThis.__nativeProgress=[];
   await globalThis.__TAURI__.event.listen('qo-archive-progress',e=>__nativeProgress.push(e.payload.stage));
   r.pickZip64=purpose=>qoNativeInvoke('bank_archive_pick',{purpose,testName:__nativePickerName});
   const reject=async fn=>fn().then(()=>false,()=>true);
   if(!await reject(()=>qoNativeInvoke('bank_archive_pick',{purpose:'write',testName:'../escape.qbank.zip'})))throw Error('path escape accepted');
   if(!await reject(()=>qoNativeInvoke('bank_command',{operation:'zip_export',payload:{archiveSelection:'forged'},requestId:crypto.randomUUID()})))throw Error('forged capability accepted');
   // Actual renderer adapter, not only raw Rust restore. Distinct prompts avoid deduplication masking import.
   const importedVersions=[];
   for(const version of [1,2,4]){
    const id='native-legacy-qwbank-'+version,task=qwTask('short');task.prompt='Synthetic native QWBANK version '+version;
    const item=qwBankNormalize({id,subject:'physics',task});const items=[item];
    const file={format:'quantum-work-bank',version,items,...(version===1?{}:{schema:1,count:1,checksum:bankHash(JSON.stringify(items))})};
    const imported=await r.importBank(file),loaded=await r.getTask(id);
    if(imported.imported!==1||!loaded||bankStableJSON(loaded.task)!==bankStableJSON(item.task))throw Error('native legacy QWBANK import '+version);
    const repeated=await r.importBank(file);if(repeated.imported!==0||repeated.skipped!==1)throw Error('native legacy QWBANK repeat '+version);
    importedVersions.push(version);
   }
   globalThis.__nativeLegacyImports=importedVersions;
   const t=qwTask('short');t.prompt='Synthetic native archive UI';
   await r.createTask({id:'native-zip-ui',subject:'physics',task:t});return (await r.getStatistics()).count;
  });
  await p.locator('.global-bar [data-target=bank]').click();
  const menu=p.locator('.qw-bank-operations').filter({hasText:'Файлы и данные'});
  const action=async name=>{const copies=p.locator('.qw-bank-copies-dialog');if(!await copies.evaluate(e=>e.open)){if(!await menu.evaluate(e=>e.open))await menu.locator('summary').first().click();await p.locator('[data-qw-action="bank-copies"]').click();}if(name==='bank-zip-verify'&&!await copies.locator('.qw-copies-extra').evaluate(e=>e.open))await copies.locator('.qw-copies-extra summary').click();await copies.locator('[data-qw-action="'+name+'"]').click();};
  await action('bank-zip-backup');await p.locator('[data-copies-status]').getByText('Копия сохранена.',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>qwBankRepository.pickZip64('write').then(()=>false,()=>true)),true,'existing chosen destination protected');
  const draft=await p.evaluate(async()=>{
   const r=qwBankRepository,existing=await r.readInk('memory-second');if(!existing.ink)throw Error('native real witness fixture missing');
   const t=qwTask('short');t.prompt='Synthetic native protected draft';const row=await r.createTask({id:'native-ui-live',subject:'physics',task:t}),session=await r.readInk(row.id);
   const record=await InkContract.attachment({bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation},1,InkContract.condition(session.task.task),existing.ink.layout,{version:3,pages:[{id:existing.ink.ink.pages[0].id,grid:true,strokes:[]}]});
   const token=await r.writeInkRecovery(row.id,{version:1,candidate:row,baseRevision:row.revision,baseHash:await bankRecoveryBase(row),baseBank:session.bank,updatedAt:new Date().toISOString(),inkDraft:{record,resources:[],previousHash:null}},null);
   return {id:row.id,token,hash:record.sha256};
  });
  await action('bank-zip-verify');await p.locator('[data-copies-status]').getByText('Копия проверена. Банк не изменён.',{exact:true}).waitFor();
  assert.equal((await p.evaluate(()=>qwBankRepository.getStatistics())).count,initial+1);
  assert.match(await p.locator('#qw-bank-zip-warning').innerText(),/Черновики, которых нет в архиве/);
  await action('bank-zip-restore');await p.locator('#qw-bank-zip-confirm').waitFor();
  assert.equal(await p.locator('#qw-bank-zip-confirm').isEnabled(),false);await p.locator('#qw-bank-zip-accept').check();await p.locator('#qw-bank-zip-confirm').click();
  await p.locator('[data-copies-status]').getByText('Банк восстановлен.',{exact:true}).waitFor();
  assert.equal((await p.evaluate(()=>qwBankRepository.getStatistics())).count,initial);
  await action('bank-zip-protections');await p.getByRole('button',{name:/Извлечь черновик: Synthetic native protected draft/}).waitFor();
  const recovered=await p.evaluate(async draft=>{
   const r=qwBankRepository,all=await r.listProtectiveSnapshots(),snapshot=all.find(s=>s.drafts.some(d=>d.id===draft.id&&d.token===draft.token));
   if(!snapshot)throw Error('protected snapshot not found');
   const d=await r.readProtectiveDraft(snapshot.name,draft.id);return {token:d.token,hash:d.inkDraft.record.sha256,tasks:snapshot.tasks,progress:__nativeProgress};
  },draft);
  assert.equal(recovered.token,draft.token);assert.equal(recovered.hash,draft.hash);assert.equal(recovered.tasks,initial+1);
  assert.ok(recovered.progress.includes('export-meta')&&recovered.progress.includes('verify-models')&&recovered.progress.includes('restore-commit'),'real native progress events');
  const legacyImports=await p.evaluate(()=>__nativeLegacyImports);assert.deepEqual(legacyImports,[1,2,4]);
  console.log('PASS native WebView2 QWBANK v1/v2/v4 import and repeat',JSON.stringify(legacyImports));
  assert.deepEqual(errors,[]);
  await fs.mkdir('evidence/storage-scale01b',{recursive:true});await fs.writeFile('evidence/storage-scale01b/native-zip-ui.json',JSON.stringify({initial,recovered,legacyImports,picker:'guarded deterministic native capability selection; OS dialog manual test pending'},null,2));
  console.log('PASS real WebView2 ZIP UI, selected path capability, verification, restore, protected draft and progress',JSON.stringify({initial,progress:[...new Set(recovered.progress)]}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
