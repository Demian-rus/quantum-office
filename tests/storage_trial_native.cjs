/* Actual standalone trial WebView2, synthetic fixture, no owner data. */
const assert=require('node:assert/strict');
const {connectNative}=require('./task1664_cdp.cjs');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Hosted CI only');
 const {browser,page}=await connectNative(process.argv.includes('--reopen')?'storage-trial-reopen':'storage-trial');
 try{
  await page.waitForFunction(()=>typeof qwBankRepository!=='undefined'&&qoNativeDesktop);
  const reopened=process.argv.includes('--reopen');
  const result=await page.evaluate(async reopened=>{
   const invoke=(command,args={})=>globalThis.__TAURI__.core.invoke(command,args);
   const r=qwBankRepository;await r.open();
   if(!r.archiveEnabled||!r.compactRecovery||!r.binaryInk)throw Error('Trial v4/archive/binary gate absent');
   const bank=async(operation,payload={})=>invoke('bank_command',{operation,payload,requestId:crypto.randomUUID()});
   const reject=async fn=>fn().then(()=>false,()=>true);
   if(!await reject(()=>bank('migrate_v4')))throw Error('Renderer migration allowed');
   if(!await reject(()=>bank('zip_verify',{name:'outside.qbank.zip'})))throw Error('Raw archive name accepted');
   if(!await reject(()=>bank('zip_verify',{archiveSelection:'forged'})))throw Error('Forged archive capability accepted');
   if(!await reject(()=>invoke('bank_archive_pick',{purpose:'read',testName:'../outside.qbank.zip'})))throw Error('Path traversal accepted');
   const material=()=>invoke('material_command',{operation:'list',payload:{}});
   const prefs=()=>invoke('draft_load');
   if(reopened){
    if(!(await r.getTask('trial-first'))||!(await material()).some(x=>x.id==='trial-material')||localStorage.getItem('trial-profile-sentinel')!=='persisted')throw Error('Trial persistent storage missing');
    if(!(await prefs())['quantum-office-theme-v1'])throw Error('Trial native settings missing');
    return {reopened:true,count:(await r.getStatistics()).count};
   }
   if((await r.getStatistics()).count!==0||(await material()).length!==0||localStorage.getItem('trial-profile-sentinel')!==null)throw Error('Trial did not begin empty');
   const task=qwTask('short');task.prompt='Synthetic isolated trial task';await r.createTask({id:'trial-first',subject:'physics',task});
   const doc={format:'quantum-office-material',version:1,id:'trial-material',title:'Synthetic trial material',type:'text',blocks:[],tags:[],createdAt:'2026-12-15',updatedAt:'2026-12-15'};
   await invoke('material_command',{operation:'restore',payload:{documents:[doc]}});
   const key='quantum-office-theme-v1',before=(await prefs())[key];
   await invoke('draft_write',{changes:[{key,revision:before?.revision||0,value:'light'}]});
   localStorage.setItem('trial-profile-sentinel','persisted');
   const pick=purpose=>invoke('bank_archive_pick',{purpose,testName:'trial.qbank.zip'});
   const exported=await r.exportZip64(await pick('write'));
   const file=await pick('read'),checked=await r.verifyZip64(file);
   if(!exported.semanticVerified||!checked.semanticVerified||checked.manifest.tasks!==1)throw Error('Trial archive verification');
   const second=qwTask('short');second.prompt='Synthetic second trial task';await r.createTask({id:'trial-second',subject:'physics',task:second});
   // The previous inspection is intentionally stale. Inspect again before restore.
   const inspection=await r.verifyZip64(file),restored=await r.restoreZip64(file,inspection);
   await r.releaseZip64(file);
   if(!restored.verified||await r.getTask('trial-second')||!(await r.getTask('trial-first'))||!(await r.listProtectiveSnapshots()).length)throw Error('Trial restore/protection');
   return {reopened:false,archiveBytes:exported.bytes,protected:true,count:(await r.getStatistics()).count};
  },reopened);
  assert.equal(result.count,1);console.log('PASS real Storage Trial WebView2',JSON.stringify(result));
  // Graceful application exit; leave profile for next process.
  await page.evaluate(()=>globalThis.__TAURI__.core.invoke('draft_close')).catch(()=>{});
 }finally{await browser.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
