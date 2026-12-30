/* Real standalone entry, disposable Playwright context, no fixtures from the owner.
   node scripts/design04-shell-smoke.cjs [Quantum-Office.html] [evidence-dir]
   PLAYWRIGHT_MODULE_PATH and QO_CHROMIUM_PATH are optional local overrides. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const file=path.resolve(process.argv[2]||'Quantum-Office.html'),out=path.resolve(process.argv[3]||'artifacts/design04-shell');
(async()=>{fs.mkdirSync(out,{recursive:true});let browser;const rows=[];
 try{
  browser=await chromium.launch({headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{})});
  for(const [width,height] of [[2047,746],[1920,1080],[1366,768]]){
   const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:false});
   try{
    const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
    const home=p.locator('.qo-unified-shell [data-target="home"].module'),layout=p.locator('.qo-unified-shell [data-action="layout-settings"]');
    await p.goto(pathToFileURL(file).href);await p.locator('.qo-home-desk-grid').waitFor();
    await p.screenshot({path:path.join(out,'home-'+width+'x'+height+'.png')});
    await p.locator('.office-launcher [data-action="example"]').first().click();await p.locator('#grid-scroll').waitFor();await home.click();
    const search=p.locator('.qo-home-filter');await search.fill('### не существует');assert.equal(await p.locator('.qo-home-library .file-card:visible').count(),0);await p.locator('[data-qo-filter-empty]').waitFor();await search.fill('');assert.ok(await p.locator('.qo-home-library .file-card:visible').count());
    // Cancellation must not create another workbook or change the current document.
    const bookCount=await p.locator('.qo-home-library .file-card').count();
    const picked=p.waitForEvent('filechooser');await p.locator('button[data-hub-action="project-import"]').click();const chooser=await picked;await chooser.setFiles([]);assert.equal(await p.locator('.qo-home-library .file-card').count(),bookCount);
    await layout.click();await p.locator('[data-layout-nav]').selectOption('vertical');await p.keyboard.press('Escape');
    assert.equal(await layout.evaluate(b=>b===document.activeElement),true);
    const modules=p.locator('.qo-unified-shell .modules');assert.equal(await modules.evaluate(x=>getComputedStyle(x).flexDirection),'column');
    await p.locator('.modules [data-target="writer"]').click();await p.locator('#qo-writer-page').waitFor();await p.locator('#qo-writer-page').fill('Изолированная проверка рабочего пространства.');
    await layout.click();const slider=p.locator('[data-layout-width="leftWidth"]');await slider.focus();await slider.press('Home');await slider.press('ArrowRight');await p.locator('#qo-layout-settings footer button').click();
    assert.equal(await p.locator('#app').evaluate(x=>x.style.getPropertyValue('--qo-layout-left')),'161px');
    await p.screenshot({path:path.join(out,'vertical-writer-'+width+'x'+height+'.png')});
    await home.click();assert.equal(await p.locator('#app').evaluate(x=>x.style.getPropertyValue('--qo-layout-left')),'');
    await p.reload();assert.equal(await modules.evaluate(x=>getComputedStyle(x).flexDirection),'column');
    await p.locator('.modules [data-target="writer"]').click();assert.equal(await p.locator('#app').evaluate(x=>x.style.getPropertyValue('--qo-layout-left')),'161px');assert.match(await p.locator('#qo-writer-page').innerText(),/Изолированная/);
    await layout.click();await p.locator('[data-layout-reset]').click();await p.locator('[data-layout-nav]').selectOption('horizontal');await p.keyboard.press('Escape');
    assert.equal(await p.locator('#app').evaluate(x=>x.style.getPropertyValue('--qo-layout-left')),'');assert.equal(await modules.evaluate(x=>getComputedStyle(x).flexDirection),'row');assert.deepEqual(errors,[]);
    rows.push({width,height,passed:true});
   }finally{await ctx.close();}
  }
 }finally{if(browser)await browser.close();fs.writeFileSync(path.join(out,'shell-result.json'),JSON.stringify({input:file,rows},null,2));}
 console.log(JSON.stringify(rows));
})().catch(err=>{console.error(err);process.exitCode=1;});
