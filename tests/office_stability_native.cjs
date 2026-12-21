const assert=require('node:assert/strict');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Hosted only');
 const phase=process.argv[2],{browser,page:p}=await require('./task1664_cdp.cjs').connectNative('office-'+phase);
 try{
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
  await p.evaluate(()=>route('photo'));
  if(phase==='create'){
   await p.evaluate(()=>{qoPhotoAdd('text',{text:'Ядро'});qoPhotoAdd('ellipse')});
   await p.keyboard.press('Control+z');assert.equal(await p.evaluate(()=>qoPhotoStrokes.length),1);
   await p.keyboard.press('Control+y');
   await p.waitForTimeout(3000);
  }
  assert.deepEqual(await p.evaluate(()=>qoPhotoStrokes.map(o=>o.tool)),['text','ellipse']);
  console.log('PASS WebView2',phase);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
