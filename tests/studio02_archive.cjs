const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
async function main(){
 const browser=await chromium.launch(),out=path.resolve(process.env.QO_STUDIO02_OUT||'evidence/studio-02/run');
 fs.mkdirSync(out,{recursive:true});
 try{
  async function studio(){
   const page=await browser.newPage({offline:true});page.setDefaultTimeout(7000);page.on('dialog',d=>d.accept());
   await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await page.locator('.global-bar [data-target=studio]').click();
   await page.locator('[data-ms=new]').waitFor();return page;
  }
  const p=await studio();
  const demo=name=>fs.existsSync(path.join(out,name))?path.join(out,name):path.join('evidence/studio-02',name);
  const docs=[demo('publication.qmaterial'),demo('lecture.qmaterial'),'evidence/studio-01/script.qmaterial','evidence/studio-01/mini.qmaterial'].map(name=>JSON.parse(fs.readFileSync(name)));
  async function open(page,d){
   await page.locator('#material-file').setInputFiles({name:'demo.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
   await page.waitForFunction(id=>!materialSession.busy&&materialSession.doc?.id===id,d.id);
  }
  for(const doc of docs)await open(p,doc);
  const menu=p.locator('.ms-archive summary');await menu.click();const wait=p.waitForEvent('download');
  await p.locator('[data-ms=backup]').click();const dl=await wait;const file=path.join(out,'catalog.qmcatalog');await dl.saveAs(file);
  const pack=JSON.parse(fs.readFileSync(file));assert.equal(pack.documents.length,4);
  const q=await studio();async function restore(page,file){
   const report=page.waitForEvent('dialog',{predicate:d=>d.type()==='alert'});
   await page.locator('[data-ms=archive-file]').setInputFiles(file);return (await report).message();
  }
  assert.match(await restore(q,file),/Добавлено: 4/);
  const snapshot=page=>page.evaluate(()=>materialStore('snapshot'));
  assert.deepEqual(await snapshot(q),pack.documents);
  assert.match(await restore(q,file),/Уже совпадают: 4/);
  const t=await studio(),local={...docs[0],title:'Существующая авторская версия'};await open(t,local);
  const result=await restore(t,file);assert.match(result,/Добавлено: 3/);assert.match(result,/Конфликты ID: 1/);
  const stored=await snapshot(t);assert.deepEqual(stored.find(d=>d.id===local.id),local);
  const broken=structuredClone(pack);broken.documents[0].title='Испорченное содержимое';
  await t.locator('[data-ms=archive-file]').setInputFiles({name:'bad.qmcatalog',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(broken))});
  await t.waitForFunction(()=>materialSession.error.includes('Контрольная сумма'));
  assert.deepEqual(await snapshot(t),stored);
  console.log('PASS catalog file download, four complete documents, empty and populated IndexedDB, repeats, conflicts and corruption');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
