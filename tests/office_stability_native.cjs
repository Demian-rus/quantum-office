const assert=require('node:assert/strict');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Hosted only');
 const phase=process.argv[2],{browser,page:p}=await require('./task1664_cdp.cjs').connectNative('office-'+phase);
 try{
  const fs=require('node:fs/promises'),path=require('node:path');
  async function save(name,keys){
   await p.evaluate(()=>document.querySelector('#toast').textContent='');
   await p.keyboard.press(keys);
   await require('node:util').promisify(require('node:child_process').execFile)('powershell.exe',['-NoProfile','-File','scripts/office-save-dialog.ps1',name],{timeout:40000});
   await p.waitForFunction(message=>document.querySelector('#toast').textContent===message,name==='cancel'?'Сохранение отменено':'Файл сохранён');
   if(name==='cancel'){console.log('PASS cancellation',keys);return}
   const dest=path.join(process.env.RUNNER_TEMP,name);
   try{
    const data=await fs.readFile(dest,'utf8');
    console.log('Read',name,data.length);
    return JSON.parse(data);
   }catch(error){
    for(const dir of [process.env.RUNNER_TEMP,...['Documents','Desktop','Downloads'].map(folder=>path.join(process.env.USERPROFILE,folder))]){
     const files=await fs.readdir(dir).catch(()=>[]);
     console.log('Test exports',path.basename(dir),files.filter(f=>/sample[12]|qdoc|qstudio/i.test(f)));
    }
    throw error;
   }
  }
  await p.waitForFunction(()=>typeof qoWriterFormula==='function'&&qoNativeDesktop);
  await p.evaluate(()=>route('writer'));
  const ed=p.locator('#qo-writer-page');
  if(phase==='create'){
   await ed.click();await p.keyboard.press('Control+a');await p.keyboard.insertText('Квант');
   await p.locator('#qo-writer-block').selectOption('h1');await p.keyboard.press('Enter');await p.keyboard.insertText('Тело');
   await p.evaluate(()=>{qoWriterCaret(document.querySelector('#qo-writer-page p'));qoWriterEditFormula()});
   await p.locator('.qw-equation-editor summary').click();await p.locator('.qw-equation-editor textarea').fill('x^2');
   await p.locator('[data-eq-apply]').click();
  }
  assert.equal(await ed.locator('h1').innerText(),'Квант');
  assert.equal(await ed.locator('p math').count(),1);
  if(phase==='create'){
   const doc=await save('sample1.qdoc','Control+s');
   assert.match(doc.html,/data-qo-equation="x\^2"/);
   await save('cancel','Control+s');
   assert.equal((await save('sample2.qdoc','Control+Shift+s')).html,doc.html);
  }
  await p.evaluate(()=>route('photo'));
  if(phase==='create'){
   await p.evaluate(()=>{qoPhotoAdd('text',{text:'Ядро'});qoPhotoAdd('ellipse')});
   await p.keyboard.press('Control+z');assert.equal(await p.evaluate(()=>qoPhotoStrokes.length),1);
   await p.keyboard.press('Control+y');
   const project=await save('sample1.qstudio','Control+s');
   assert.equal(project.strokes.length,2);
   await save('cancel','Control+Shift+s');
   assert.deepEqual(await save('sample2.qstudio','Control+Shift+s'),project);
   await p.waitForTimeout(1500);
  }
  assert.deepEqual(await p.evaluate(()=>qoPhotoStrokes.map(o=>o.tool)),['text','ellipse']);
  console.log('PASS WebView2',phase);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
