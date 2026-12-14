/* Actual IDB repositories, OPFS staging and ZIP64 reader. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();
 try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
  const result=await page.evaluate(async()=>{
   const make=()=>new BankRepository({dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   const source=make(),target=make();await source.open();await target.open();
   const add=async(repo,id)=>{const task=qwTask('short');task.prompt='Synthetic ZIP '+id;return repo.createTask({id,subject:'physics',task});};
   await add(source,'archive');await add(target,'live');const archive=await source.exportZip64();
   try{
    const inspection=await target.verifyZip64(archive.file);
    if(inspection.manifest.tasks!==1)throw Error('wrong manifest');
    await add(target,'conflict');
    if(await target.restoreZip64(archive.file,inspection).then(()=>true,()=>false))throw Error('stale restore accepted');
    if((await target.getStatistics()).count!==2)throw Error('lost live tasks');
    const fresh=await target.verifyZip64(archive.file),r=await target.restoreZip64(archive.file,fresh);
    if(!r.verified||!(await target.getTask('archive'))||await target.getTask('live'))throw Error('restore mismatch');
    await target.close();await target.open();if(!(await target.getTask('archive')))throw Error('reopen mismatch');
    const damaged=archive.file.slice(0,archive.file.size-1);
    if(await target.verifyZip64(damaged).then(()=>true,()=>false))throw Error('truncated archive accepted');
    return {bytes:archive.bytes,profile:archive.manifest.schema,restored:true,status:r.status};
   }finally{await archive.dispose();await source.close();await target.close();}
  });
  assert.equal(result.restored,true);console.log('PASS browser ZIP64 OPFS roundtrip',JSON.stringify(result));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
