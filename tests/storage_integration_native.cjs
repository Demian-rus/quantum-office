const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{seed,snapshot}=require('./storage_integration_fixture.cjs');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Disposable hosted runner only');
 const phase=process.argv[2],{browser,page:p}=await require('./task1664_cdp.cjs').connectNative('production-migration-'+phase),out='evidence/storage-integration';await fs.mkdir(out,{recursive:true});
 try{
  await p.waitForFunction(()=>typeof qwBankRepository!=='undefined'&&qoNativeDesktop);
  if(phase==='seed'){const before=await seed(p);await fs.writeFile(out+'/native-before.json',JSON.stringify(before,null,2));console.log('PASS actual previous 0.4.16 writer, history/resources/draft');return;}
  const before=JSON.parse(await fs.readFile(out+'/native-before.json','utf8'));
  if(phase==='old-after'){const refused=await p.evaluate(async()=>{try{const r=qwBankRepository;await r.open();const t=qwTask('short');t.prompt='Forbidden obsolete writer';await r.createTask({id:'obsolete-write',subject:'physics',task:t});return false;}catch(e){return true;}});assert.equal(refused,true,'old binary must not write v4');console.log('PASS actual obsolete executable refused to write migrated database');return;}
  const actual=await snapshot(p);
  assert.deepEqual(actual,before);
  assert.deepEqual(await p.evaluate(async()=>{const r=qwBankRepository;await r.open();return [r.compactRecovery,r.binaryInk,r.archiveEnabled,r.indexedInkCatalogue];}),[true,true,true,true]);
  if(phase==='migrate'){
   const result=await p.evaluate(async()=>{const r=qwBankRepository;const choose=purpose=>qoNativeInvoke('bank_archive_pick',{purpose,testName:'production-migration.qbank.zip'});const archive=await r.exportZip64(await choose('write'));const read=await choose('read'),inspection=await r.verifyZip64(read);await r.releaseZip64(read);return {exported:archive.semanticVerified,verified:inspection.semanticVerified,history:inspection.history,drafts:inspection.drafts};});
   assert.ok(result.exported&&result.verified&&result.history===2&&result.drafts===1);await fs.writeFile(out+'/native-archive.json',JSON.stringify(result,null,2));
  }
  console.log('PASS production native '+phase+' exact old data, history, draft, binary transport and catalogue');
 }finally{await browser.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
