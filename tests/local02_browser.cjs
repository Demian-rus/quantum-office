// Usage: node tests/local02_browser.cjs <directory produced by scripts/content01-export.cjs>
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const source = path.resolve(process.argv[2] || 'evidence/exam-01/content', 'physics-ege-2019-variant-1');
const output = path.resolve('evidence/local-02');
const app = pathToFileURL(path.resolve('Quantum-Office.html')).href;

async function ready(page, selector) {
  await page.waitForFunction(selector => {
    const f = document.querySelector(selector);
    return f?.dataset.ready && f.dataset.ready === f.contentDocument?.documentElement?.dataset.qwRender &&
      !f.contentWindow.__qwPrintError && f.contentDocument.body.dataset.qwLayoutReady === 'true';
  }, selector);
}

async function run() {
  await fs.mkdir(output, {recursive:true});
  const work = JSON.parse(await fs.readFile(source+'.qwork', 'utf8'));
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({offline:true, colorScheme:'light', viewport:{width:1920,height:1080}});
    const page = await context.newPage();
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    await page.goto(app);
    const loc = s => page.locator(s);
    const shot = name => page.screenshot({path:path.join(output,name+'.png')});
    const action = name => loc('[data-qw-action="'+name+'"]');
    const routeTo = name => page.evaluate(name => route(name), name);
    const task = () => page.evaluate(() => structuredClone(qwCurrent()));
    const primary = loc('[data-qw-field=position]');
    const inspector = loc('#qw-task-editor [data-style-field=position]');
    const single = '[data-bank-publish-frame]';
    const full = '#qw-print-preview-frame';
    const openFile = async data => {
      await loc('#qw-file').setInputFiles({name:'example.qwork', mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
      await page.waitForFunction(title => qwDoc.title===title && document.querySelector('#qw-shell-title')?.textContent===title, data.title);
    };
    await routeTo('bank');
    for (const [file,n] of [[source+'.qwbank',32],[path.resolve('content/authoring-examples.qwbank'),5]]) {
      await loc('#qw-bank-import-file').setInputFiles(file);
      await page.waitForFunction(n => document.querySelector('#qw-bank-save-status')?.textContent.includes('Сохранено: '+n), n);
    }
    await routeTo('work');
    await action('new').click();
    assert.equal(await loc('#qw-shell-title').textContent(),'Новая работа');
    await openFile(work);
    await shot('opened-work');
    const original = await task();
    const fullPreview = async () => {
      await loc('[data-action=work-preview]').click();
      await ready(page,full);
      assert.equal(await page.frameLocator(full).locator('.qw-print-title').textContent(),'Вариант 1');
    };
    await fullPreview();
    assert.equal(await loc('#qw-shell-title').textContent(),work.title);
    const print = await context.newPage();
    await print.setContent(await page.evaluate(() => qwPrintDocumentHTML(qwDoc,false,{format:'booklet'})));
    await print.evaluate(() => window.qwPrintReady);
    assert.equal(await print.evaluate(() => window.__qwPrintError),undefined);
    await print.pdf({path:path.join(output,'student-portrait.pdf'),preferCSSPageSize:true,printBackground:true});
    await print.close();
    await loc('#qw-dialog [data-qw-close]').click();
    await action('settings').click();
    const renamed='Физика · проверка LOCAL-02';
    await loc('[data-meta=title]').fill(renamed);
    await action('meta-apply').click();
    assert.equal(await loc('#qw-shell-title').textContent(),renamed);
    await routeTo('bank');
    await routeTo('work');
    assert.equal(await loc('#qw-shell-title').textContent(),renamed);
    await fullPreview();
    await loc('#qw-dialog [data-qw-close]').click();
    assert.equal(await loc('#qw-shell-title').textContent(),renamed);

    assert.equal(await primary.inputValue(),'below'); // historical conflicting fields
    await loc('.qw-work-publishing summary').click();
    await loc('#qw-task-editor [data-bank-publish-toggle]').click();
    await ready(page,single);
    const placements={};
    for (const [mode,control] of [['left',primary],['right',inspector],['below',primary],['auto',inspector]]) {
      await control.selectOption(mode);
      await page.waitForFunction(mode => qwCurrent().position===mode && qwCurrent().publishing.figure.position===mode,mode);
      await ready(page,single);
      const actual=await page.frameLocator(single).locator('.qw-print-page figure').first().evaluate(f => {
        const r=f.getBoundingClientRect(), body=f.closest('.qw-task-flow').getBoundingClientRect();
        return {mode:f.dataset.printPosition, center:(r.left+r.width/2-body.left)/body.width};
      });
      assert.equal(actual.mode,mode==='auto'?'right':mode);
      if(mode==='left')assert.ok(actual.center<.4);
      if(mode==='right')assert.ok(actual.center>.6);
      placements[mode]=actual;
      assert.equal(await primary.inputValue(),mode);
      assert.equal(await inspector.inputValue(),mode);
      const changed=await task();
      assert.deepEqual(changed,{...original,position:mode,publishing:{...original.publishing,figure:{...original.publishing.figure,position:mode}}});
      if(mode==='right')await shot('figure-right');
    }
    await primary.selectOption('left');
    await ready(page,single);
    const save=page.waitForEvent('download');
    await loc('[data-action=work-save]').click();
    const filename=path.join(output,'placement.qwork');
    await (await save).saveAs(filename);
    await loc('[data-action=work-new]').click();
    const saved=JSON.parse(await fs.readFile(filename,'utf8'));
    await openFile(saved);
    assert.equal(await primary.inputValue(),'left');
    assert.deepEqual((await task()).graph,original.graph);
    await page.setViewportSize({width:820,height:900});
    await page.waitForFunction(()=>{
      const figure=document.querySelector('[data-bank-live-figure]').getBoundingClientRect();
      const condition=document.querySelector('[data-bank-live=prompt]').getBoundingClientRect();
      return figure.top>=condition.bottom && document.querySelector('[data-placement-note]').textContent.includes('Под условием');
    });
    assert.equal((await task()).position,'left');
    await page.setViewportSize({width:1920,height:1080});
    const bad=structuredClone(saved);bad.tasks[0].publishing.figure.position='outside';
    await loc('#qw-file').setInputFiles({name:'invalid.qwork',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
    await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('Не удалось открыть QWORK'));
    assert.equal((await task()).publishing.figure.position,'left');

    // A table occupies the whole line. Keep the author's explicit right placement.
    const fallback=structuredClone(saved);fallback.title='Проверка ширины';
    const graph=fallback.tasks[0];graph.prompt+='\n\n| t | v |\n| --- | --- |\n| 0 | 2 |';
    graph.position=graph.publishing.figure.position='right';
    await openFile(fallback);
    await loc('#qw-task-editor [data-bank-publish-toggle]').click();
    await ready(page,single);
    assert.equal(await page.frameLocator(single).locator('.qw-print-page figure').first().getAttribute('data-print-position'),'below');
    assert.match(await loc('[data-placement-note]').innerText(),/Справа.*Под условием/);
    assert.equal((await task()).position,'right');

    const legacy=structuredClone(saved);legacy.title='Старый формат размещения';
    delete legacy.tasks[0].publishing;
    await loc('#qw-task-editor [data-bank-publish-toggle]').click();
    await openFile(legacy);
    await loc('.qw-work-publishing summary').click();
    assert.equal(await inspector.inputValue(),'left');
    await inspector.selectOption('right');
    const unstyled=await task();
    assert.equal(unstyled.position,'right');
    assert.equal(unstyled.publishing,undefined);
    assert.equal(unstyled.figureWidth,legacy.tasks[0].figureWidth);

    await page.setViewportSize({width:1600,height:900});
    await routeTo('bank');
    async function viewRecord(id,number) {
      await loc('#qw-bank-search').fill(String(number).padStart(5,'0'));
      await loc('[data-bank-view="'+id+'"]').click();
      await loc('[data-bank-edit="'+id+'"]').waitFor();
    }
    const last=work.tasks.at(-1);
    await viewRecord(last.source.id,last.source.number);
    await loc('[data-bank-edit="'+last.source.id+'"]').click();
    await loc('[data-bank-tab=comment]').click();
    const year=loc('[data-exam-year-input]');
    for(const value of [2018,2019,2020,2021,2022,2023,2024,2025,2026,2027]){
      await year.fill(String(value));await loc('[data-exam-year-add]').click();
    }
    const fields=await loc('.qw-bank-edit-categories').evaluate(e => {
      const box=s=>e.querySelector(s).getBoundingClientRect();
      const keys=['part','exam','grade','difficulty'];
      return {heights:keys.map(k=>box('[data-bank-edit-field="'+k+'"]').height),
        overlap:box('.qw-exam-years-editor').bottom>box('[data-bank-edit-field=part]').top,
        width:box('[data-bank-edit-field=topic]').width,paired:box('[data-bank-edit-field=part]').width};
    });
    assert.equal(new Set(fields.heights).size,1);
    assert.ok(fields.heights[0]>=28 && fields.heights[0]<=34 && !fields.overlap && fields.width>fields.paired*1.8);
    await loc('[data-bank-edit-field=topic]').fill('Электромагнитные колебания и волны');
    await loc('[data-bank-edit-field=subtopic]').fill('Энергия и средняя мощность светового импульса');
    assert.equal(await loc('[data-bank-edit-field=subtopic]').getAttribute('title'),await loc('[data-bank-edit-field=subtopic]').inputValue());
    await loc('[data-bank-edit-field=subtopic]').press('Home');
    await loc('.qw-bank-edit-side').evaluate(panel=>panel.scrollTop=panel.scrollHeight);
    await shot('metadata');
    await action('bank-edit-back').click();

    const id='qo-authoring-example-forces';
    const before=await page.evaluate(id=>qwBankRepository.getTask(id),id);
    await viewRecord(id,before.bankNumber);
    await shot('forces');
    const vectors=before.task.diagram.filter(v=>v.kind==='forceVector');
    assert.deepEqual(vectors.map(v=>Math.sign(v.x2-v.x)),[1,-1]);
    assert.equal((vectors[0].x2-vectors[0].x)/(vectors[1].x-vectors[1].x2),2.5);
    assert.equal(before.task.answer,'3');
    await loc('[data-bank-edit="'+id+'"]').click();
    await loc('[data-bank-publish-toggle]').click();await ready(page,single);
    await loc('#qw-dialog [data-style-field=position]').selectOption('left');
    await ready(page,single);
    await action('bank-edit-save').click();
    await loc('#qw-bank-count').waitFor();
    const pack=await page.evaluate(()=>qwBankRepository.exportBank());
    const other=await browser.newPage({offline:true});await other.goto(app);
    const restored=await other.evaluate(async({pack,id})=>{
      const repo=await qwBankOpen();
      await repo.importBank(pack);
      const bad={...pack,version:2,schema:1,count:pack.items.length,checksum:'broken'};
      let rejected=false;
      try{await repo.importBank(bad);}catch(e){rejected=e.code==='BAD_CHECKSUM';}
      return {rejected,task:(await repo.getTask(id)).task};
    },{pack,id});
    assert.equal(restored.rejected,true);
    assert.deepEqual(restored.task,{...before.task,position:'left',publishing:{...before.task.publishing,figure:{...before.task.publishing.figure,position:'left'}}});
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(output,'checks.json'),JSON.stringify({placements,metadata:fields,errors},null,2));
    console.log('PASS LOCAL-02 title, placement, fallback, geometry, editable forces, exchange and corrupt files');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
