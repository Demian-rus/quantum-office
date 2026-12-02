// Synthetic data only. This test runs against the installed WebView2 on a disposable Windows runner.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {connectNative}=require('./task1664_cdp.cjs');
async function run(){
 const stage=process.argv[2];assert.ok(['old','new','restart'].includes(stage));
 const {browser,page:p}=await connectNative('048-'+stage),out=path.resolve('evidence/release048-ci'),snap=path.join(process.env.RUNNER_TEMP,'qo048-snapshot');
 const globalTab=name=>p.locator('.global-bar [data-target="'+name+'"]'),ms=k=>p.locator('[data-ms="'+k+'"]');
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 try{
  p.setDefaultTimeout(15000);p.on('dialog',d=>d.accept());
  // The native page marker exists before the async SQLite draft bootstrap loads app.js.
  await p.locator('#qo-about-version').waitFor({timeout:45000});
  assert.equal(await p.evaluate(()=>QO_RELEASE_VERSION),stage==='old'?'0.4.7':'0.4.8');
  await globalTab('bank').click();await p.locator('#qw-bank-count').waitFor();
  assert.equal(await p.evaluate(()=>qwBankRepository.constructor.name),'SQLiteBankRepository');
  const snapshot=()=>p.evaluate(async()=>{
   await qoDraftStorage.flush();const bank=await qwBankRepository._captureBackupSnapshot();
   const catalogue=await materialStore('list');
   const studio=await Promise.all(catalogue.map(row=>materialStore('get',{id:row.id})));
   return {bank,studio,drafts:await __TAURI__.core.invoke('draft_load')};
  });
  const doc=JSON.parse(fs.readFileSync('evidence/studio-01/lecture.qmaterial','utf8'));doc.type='script';doc.title='Контрольный видеосценарий';
  if(stage==='old'){
   const data='data:image/png;base64,'+fs.readFileSync('evidence/studio-02/pendulum-annotated.png').toString('base64');
   doc.blocks[0].items.push({id:'upgrade-picture',kind:'image',data,width:60,align:'center',caption:'Демонстрационная иллюстрация'});
   const seed=JSON.parse(fs.readFileSync('content/author-kit/math-01-spring.qwbank','utf8'));seed.items[0].task.choices=['kA²/2','2π√(k/m)','2π√(m/k)','mA²/2'];
   await p.locator('#qw-bank-import-file').setInputFiles({name:'demo.qwbank',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(seed))});
   await p.locator('[data-bank-view="'+seed.items[0].id+'"]').waitFor();await globalTab('studio').click();
   await p.locator('#material-file').setInputFiles({name:'demo.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
   await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,doc.id);
   await p.evaluate(async()=>{qoDraftStorage.setItem('quantum-office-theme-v1','light');await qoDraftStorage.flush();});
   fs.writeFileSync(snap,JSON.stringify(await snapshot()));return;
  }
  const expected=JSON.parse(fs.readFileSync(snap)),actual=await snapshot();
  assert.deepEqual(actual.bank,expected.bank);assert.deepEqual(actual.studio,expected.studio);
  for(const [k,v] of Object.entries(expected.drafts))assert.deepEqual(actual.drafts[k]?.value,v.value,k);
  if(stage==='restart')return;
  const id=expected.bank.records[0].id;
  await p.locator('[data-bank-view="'+id+'"]').click();assert.equal(await p.locator('#qw-bank-preview .qw-choice-list mfrac').count(),4);
  await shot('installed-bank');await p.locator('[data-bank-edit="'+id+'"]').click();
  const field=p.locator('[data-bank-live=prompt]');await field.click();await p.keyboard.press('Control+End');await p.keyboard.insertText(' Контрольная правка.');
  await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('[data-bank-select="'+id+'"]').check();
  await p.locator('[data-qw-action=bank-assemble]').click();await p.waitForFunction(()=>qwDoc.tasks.length===1&&!!document.querySelector('#qw-print-preview-frame')?.dataset.ready);
  assert.match(await p.evaluate(()=>qwDoc.tasks[0].prompt),/Контрольная правка/);
  const bytes=await p.evaluate(async()=>Array.from(await qwPDFBytes(qwDoc,false,{})));
  assert.equal(Buffer.from(bytes).subarray(0,4).toString(),'%PDF');fs.writeFileSync(path.join(out,'installed.pdf'),Buffer.from(bytes));
  await p.locator('#qw-dialog [data-qw-close]').click();await globalTab('studio').click();await p.locator('[data-material-id="'+doc.id+'"]').click();await ms('body').waitFor();
  const text=p.locator('[data-ms-text]').last();await text.scrollIntoViewIfNeeded();await text.focus();await p.keyboard.press('End');
  const y=await p.locator('.ms-scroll').evaluate(n=>n.scrollTop);
  await p.keyboard.insertText('Дубль. ');await p.evaluate(()=>materialFlush());assert.ok((await text.innerText()).includes('Дубль.'));assert.ok(Math.abs((await p.locator('.ms-scroll').evaluate(n=>n.scrollTop))-y)<4);
  const image=p.locator('.ms-image-object figure').first();await image.click({position:{x:35,y:35}});const width=p.locator('[data-img=width]');await width.fill('38');await width.press('Tab');
  await ms('object-properties').locator('[data-img=edit]').click();await p.locator('[data-ie=apply]').click();await p.waitForFunction(()=>!materialSession.busy&&!materialSession.dirty);
  assert.ok(await p.locator('.ms-scientific svg').count());assert.equal(await p.evaluate(()=>materialSession.doc.blocks.flatMap(b=>b.items).find(i=>i.id==='upgrade-picture').width),38);await shot('installed-studio');
  fs.writeFileSync(snap,JSON.stringify(await snapshot()));
 }catch(e){console.error('Stage',stage,'dialog:',await p.locator('dialog[open] h2').allTextContents(),'UI:',(await p.locator('body').innerText()).slice(0,1200));throw e;}
 finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
