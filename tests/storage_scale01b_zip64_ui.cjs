/* Existing bank UI, separately built trial HTML. All data synthetic. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),os=require('node:os'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office-Archive-Trial.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch(),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'qo-zip-ui-'));
 try{
  const c=await browser.newContext({acceptDownloads:true,viewport:{width:1450,height:1000}}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  // The actual browser download path (the OS file picker is separate).
  await p.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await p.goto('http://127.0.0.1:'+server.address().port);
  assert.equal(await p.evaluate(()=>qwBankRepository.experimentalCompactRecovery&&qwBankRepository.dbName==='qo-scale-compact-archive-trial-v6'),true);
  const add=async id=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Synthetic UI '+id;await qwBankRepository.createTask({id,subject:'physics',task:t});};
  await p.evaluate(add,'archived');await p.locator('.global-bar [data-target=bank]').click();
  const menu=p.locator('.qw-bank-operations').filter({hasText:'Файлы и данные'});
  const action=async name=>{const copies=p.locator('.qw-bank-copies-dialog');if(!await copies.evaluate(e=>e.open)){if(!await menu.evaluate(e=>e.open))await menu.locator('summary').first().click();await p.locator('[data-qw-action="bank-copies"]').click();}if(['bank-zip-verify','bank-zip-temporary'].includes(name)&&!await copies.locator('.qw-copies-extra').evaluate(e=>e.open))await copies.locator('.qw-copies-extra summary').click();await copies.locator('[data-qw-action="'+name+'"]').click();};
  const download=p.waitForEvent('download');await action('bank-zip-backup');const saved=await download;const file=path.join(tmp,'archive.qbank.zip');await saved.saveAs(file);assert.ok((await fs.stat(file)).size>1000);
  await p.evaluate(add,'live-only');await action('bank-zip-verify');await p.locator('#qw-bank-zip-file').setInputFiles(file);
  await p.locator('[data-copies-status]').filter({hasText:'Копия проверена. Банк не изменён.'}).waitFor();assert.equal(await p.locator('#qw-bank-zip-confirm').isVisible(),false);assert.equal((await p.evaluate(()=>qwBankRepository.getStatistics())).count,2);
  await action('bank-zip-restore');await p.locator('#qw-bank-zip-file').setInputFiles(file);
  await p.locator('#qw-bank-zip-confirm').waitFor();assert.equal(await p.locator('#qw-bank-zip-confirm').isEnabled(),false);
  await p.locator('#qw-bank-zip-accept').check();await p.locator('#qw-bank-zip-confirm').click();
  await p.locator('[data-copies-status]').filter({hasText:'Банк восстановлен.'}).waitFor();
  assert.equal((await p.evaluate(()=>qwBankRepository.getStatistics())).count,1);
  await action('bank-zip-protections');await p.getByRole('button',{name:'Восстановить эту копию'}).waitFor();
  await p.getByRole('button',{name:'Восстановить эту копию'}).click();await p.locator('#qw-bank-zip-confirm').waitFor();await p.locator('#qw-bank-zip-accept').check();await p.locator('#qw-bank-zip-confirm').click();
  await p.locator('[data-copies-status]').filter({hasText:'Банк восстановлен.'}).waitFor();assert.equal((await p.evaluate(()=>qwBankRepository.getStatistics())).count,2);
  await action('bank-zip-temporary');await p.getByRole('button',{name:'Удалить временный файл'}).first().waitFor();
  const before=await p.evaluate(()=>qwBankRepository.listArchiveTemporaryFiles());assert.ok(before.some(f=>f.state==='download-pending'&&f.bytes>0));
  const pending=before.find(f=>f.state==='download-pending');assert.equal(await p.evaluate(name=>qwBankRepository.removeArchiveTemporaryFile(name).then(()=>false,()=>true),pending.name),true,'no unconfirmed deletion');
  p.once('dialog',dialog=>dialog.dismiss());await p.getByRole('button',{name:'Удалить временный файл'}).first().click();assert.equal((await p.evaluate(()=>qwBankRepository.listArchiveTemporaryFiles())).length,before.length);
  p.once('dialog',dialog=>dialog.accept());await p.getByRole('button',{name:'Удалить временный файл'}).first().click();
  await p.locator('[data-copies-status]').filter({hasText:'Временный файл удалён по подтверждению.'}).waitFor();assert.equal((await p.evaluate(()=>qwBankRepository.listArchiveTemporaryFiles())).length,before.length-1);
  await p.reload();assert.equal(await p.evaluate(async()=>{await qwBankRepository.open();return (await qwBankRepository.getStatistics()).count;}),2);
  assert.deepEqual(errors,[]);console.log('PASS existing bank UI ZIP64 download, verify, restore, protective restore, reopen');
 }finally{await browser.close();server.close();await fs.rm(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
