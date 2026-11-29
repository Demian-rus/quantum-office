// Import shipped author references in the final standalone HTML using a fresh profile.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function main(){
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('dialog',d=>d.accept());
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
    const example=name=>path.resolve('content/author-kit/examples',name);
    const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
    const input=async(id,file,ready,arg)=>{
      await page.locator('#'+id).setInputFiles(file);
      await page.waitForFunction(ready,arg);
      console.log('PASS',path.basename(file));
    };
    const routeTo=key=>page.evaluate(k=>route(k),key);
    await routeTo('bank');
    for(const [name,n] of [['pilot-olympiad-001',12],['authoring-examples',17]]){
      const file=path.resolve('content/author-kit',name+'.qwbank');
      await input('qw-bank-import-file',file,n=>document.querySelector('#qw-bank-count')?.textContent.startsWith('Найдено: '+n+' /'),n);
      const result=await page.evaluate(pack=>qwBankRepository.importBank(pack),read(file));
      assert.equal(result.skipped,read(file).items.length);
      assert.equal(result.imported,0);
    }
    await routeTo('work');
    for(const file of ['evidence/editor-02-1/exam.qwork',example('practice.qwork')]){
      const work=read(file);
      await input('qw-file',file,id=>qwDoc.id===id,work.id);
      assert.deepEqual(await page.evaluate(()=>qwDoc.tasks.map(t=>t.prompt)),work.tasks.map(t=>t.prompt));
    }
    await routeTo('studio');
    for(const name of ['mini','lecture','script','publication']){
      const file='evidence/studio-01/'+name+'.qmaterial', doc=read(file);
      await input('material-file',file,id=>materialSession.doc?.id===id&&!materialSession.busy,doc.id);
      assert.deepEqual(await page.evaluate(()=>structuredClone(materialSession.doc)),doc);
    }
    await routeTo('diagnostics');
    await input('qo-diag-file',example('pendulum.qdiag'),()=>qoWriter.diagnostic?.title==='Период маятника');
    await input('qd-library-file',example('pendulum.qtpl'),()=>qdLibraryRead().length===1);
    await input('qd-bank-file',example('pendulum.qbank'),()=>qdBankRead().length===2);
    await input('qo-diag-file',example('pendulum.qdiagx'),()=>!!qoWriter.diagnostic.sections[0].questions[0].promptMedia);
    await input('qd-library-file',example('pendulum.qtplx'),()=>qdLibraryRead().length===2);
    await input('qd-bank-file',example('pendulum.qbankx'),()=>qdBankRead().length===3);
    assert.ok(await page.evaluate(async()=>{
      const qs=[qoWriter.diagnostic.sections[0].questions[0],qdLibraryRead().flatMap(t=>t.sections[0].questions).find(q=>q.promptMedia),qdBankRead().map(e=>e.question).find(q=>q.promptMedia)];
      for(const q of qs){
        const asset=await qdMediaGet(q.promptMedia.id);
        if(!asset||asset.blob.type!=='image/png'||(await createImageBitmap(asset.blob)).width!==240)return false;
      }
      return true;
    }));
    await routeTo('writer');
    await input('qo-writer-file',example('period.qdoc'),()=>qoWriter.name==='Измеряем период'&&qoWriter.html.includes('1,42'));
    await routeTo('slides');
    await input('qo-slide-import-picker',example('period.qslides'),()=>qoSlides.name==='Период колебаний'&&qoSlide().items.length===1);
    await routeTo('photo');
    await input('qo-photo-file',example('pendulum.qstudio'),()=>qoPhotoStrokes.some(i=>i.id==='mass'));
    await routeTo('home');
    await input('file-picker',example('group.qbook'),()=>workspace.books.some(b=>b.name==='Учебная группа'&&b.id!=='demo-group'));
    const teacher=fs.readFileSync(example('group.qteacher'),'utf8');
    assert.ok(await page.evaluate(text=>qoHubRestoreProject(text),teacher));
    console.log('PASS group.qteacher');
    await input('file-picker',example('group.qbackup'),()=>workspace.books.length===1&&workspace.books[0].id==='demo-group');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
