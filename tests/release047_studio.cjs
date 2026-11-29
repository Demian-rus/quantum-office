// The same two stages run in an offline disposable browser or an installed Windows WebView.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {connectNative} = require('./task1664_cdp.cjs');

async function check(page, stage, snapshot, native) {
  page.setDefaultTimeout(10000);
  page.on('dialog', dialog => dialog.accept());
  assert.equal(await page.evaluate(() => QO_RELEASE_VERSION), '0.4.7');
  const about = page.waitForEvent('dialog');
  await page.locator('#qo-about-version').click();
  assert.match((await about).message(), /Quantum Office 0\.4\.7/);
  await page.locator('.global-bar [data-target=studio]').click();
  await page.locator('[data-ms=new]').waitFor();
  if (stage === 'create') {
    await page.locator('[data-ms=new]').click();
    await page.locator('[data-ms=new-title]').fill('Опыт с маятником');
    await page.locator('[data-ms=new-title]').press('Enter');
    const content = page.locator('[data-ms-text]').first();
    await content.fill('За десять колебаний прошло 14,2 с.');
    const bytes = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      canvas.getContext('2d').fillRect(4,4,8,8);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.locator('[data-ms=images]').setInputFiles({
      name:'dot.png', mimeType:'image/png', buffer:Buffer.from(bytes,'base64')
    });
    await page.waitForFunction(() => materialSession.doc.blocks.some(b => b.items.some(i => i.kind==='image')));
    await page.evaluate(() => materialFlush());
    const saved = await page.evaluate(() => structuredClone(materialSession.doc));
    assert.ok(saved.blocks.some(b=>b.items.some(i=>i.source==='За десять колебаний прошло 14,2 с.')));
    fs.writeFileSync(snapshot, JSON.stringify(saved));
  } else {
    const saved = JSON.parse(fs.readFileSync(snapshot,'utf8'));
    await page.locator('[data-material-id="'+saved.id+'"]').click();
    await page.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,saved.id);
    assert.deepEqual(await page.evaluate(()=>structuredClone(materialSession.doc)), saved);
    await page.waitForFunction(()=>[...document.querySelectorAll('.ms-image-object img')].some(i=>i.complete&&i.naturalWidth===16));
    await page.locator('.global-bar [data-target=bank]').click();
    await page.locator('#qw-bank-count').waitFor();
    if (native) assert.match(await page.evaluate(()=>qwBankRepository.constructor.name), /SQLite/i);
    await page.locator('.global-bar [data-target=work]').click();
    const workFile=path.resolve('evidence/editor-02-1/exam.qwork');
    const expected=JSON.parse(fs.readFileSync(workFile,'utf8'));
    await page.locator('#qw-file').setInputFiles(workFile);
    await page.waitForFunction(id=>qwDoc.id===id,expected.id);
    assert.deepEqual(await page.evaluate(()=>qwDoc.tasks.map(q=>q.prompt)),expected.tasks.map(q=>q.prompt));
  }
  console.log('PASS', native?'WebView2':'Chromium', stage);
}
async function main() {
  if(process.argv[2]) {
    const stage=process.argv[2];
    assert.ok(['create','restart'].includes(stage));
    const {browser,page}=await connectNative('047-'+stage);
    try {await check(page,stage,path.join(process.env.RUNNER_TEMP,'qo047-material.json'),true);}
    finally {await browser.close();}
    return;
  }
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release047-studio-'));
  try {
    for(const stage of ['create','restart']){
      const ctx=await chromium.launchPersistentContext(path.join(dir,'profile'),{offline:true});
      try{
        const page=ctx.pages()[0];
        await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
        await check(page,stage,path.join(dir,'material.json'),false);
      }finally{await ctx.close();}
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
