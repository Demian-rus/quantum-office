const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({offline:true, viewport:{width:1500,height:930}});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
    await page.evaluate(() => route('bank'));
    assert.match(await page.title(), /0\.4\.6/);
    const count = n => page.waitForFunction(n => document.querySelector('#qw-bank-count')?.textContent.startsWith('Найдено: '+n+' /'), n);
    for(const [name,n] of [['pilot-olympiad-001',12],['authoring-examples',17]]) {
      const file = path.resolve('content/author-kit', name+'.qwbank');
      await page.locator('#qw-bank-import-file').setInputFiles(file);
      await count(n);
      const pack = require('node:fs').readFileSync(file,'utf8');
      const repeat = await page.evaluate(raw => qwBankRepository.importBank(JSON.parse(raw)),pack);
      assert.equal(repeat.imported,0);
      assert.equal(repeat.skipped,JSON.parse(pack).items.length);
    }
    await page.locator('#qw-bank-olympiad').selectOption('yes');
    await count(8);
    await page.locator('#qw-bank-grade').selectOption('8');
    const tags = page.locator('#qw-bank-filters [data-tag-entry]');
    for (const tag of ['Система отсчёта','Симметрия времени']) {
      await tags.fill(tag);
      await tags.press('Enter');
    }
    await count(1);
    await page.locator('#qw-bank-preview .qw-catalogue-number').filter({hasText:'№ 00002.'}).waitFor();
    console.log('PASS 0.4.6, author kits 12 + 5, repeated imports, olympiad + grade + two tags');
    await page.evaluate(() => route('work'));
    for (const kind of ['diagram','graph']) {
      await page.locator('[data-qw-action="quick-add"][data-type="'+kind+'"]').click();
      await page.locator('[data-bank-source]').click();
      await page.locator('#qw-prompt').fill(kind==='diagram'?'Опишите движение груза.':'Укажите диапазон оси абсцисс.');
      await page.locator('[data-bank-visual="'+kind+'"]').click();
      if(kind==='diagram') {
        await page.locator('#qw-diagram-preset').selectOption('movable');
        assert.equal(await page.locator('#qw-visual-stage [data-qw-object]').count(),6);
      } else {
        const max=page.locator('[data-graph-field="xmax"]');
        await max.fill('24');
        await max.dispatchEvent('change');
      }
      await page.locator('[data-qw-action="visual-apply"]').click();
    }
    const work=await page.evaluate(()=>JSON.parse(JSON.stringify(qwDoc)));
    assert.equal(work.tasks.at(-1).graph.xmax,24);
    assert.equal(work.tasks.at(-2).diagram.length,6);
    await page.locator('[data-action="work-new"]').click();
    await page.locator('#qw-file').setInputFiles({name:'smoke.qwork',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(work))});
    await page.waitForFunction(n=>qwDoc.tasks.length===n,work.tasks.length);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(qwDoc))),work);
    await page.locator('[data-action="work-preview"]').click();
    await page.frameLocator('#qw-print-preview-frame').locator('.qw-paper-task').first().waitFor();
    const frame = await (await page.locator('#qw-print-preview-frame').elementHandle()).contentFrame();
    const printPage = await browser.newPage();
    await printPage.setContent(await frame.content());
    await printPage.evaluate(()=>document.fonts.ready);
    assert.equal(await printPage.locator('figure svg').count(),2);
    const pdf = await printPage.pdf({preferCSSPageSize:true,printBackground:true});
    assert.equal(Buffer.from(pdf).subarray(0,5).toString(),'%PDF-');
    assert.deepEqual(errors,[]);
    console.log('PASS edit diagram and graph, QWORK reopen, A4 preview and PDF bytes ('+pdf.length+'), no browser errors');
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
