/* Open the shipped offline entry and use only visible Office commands in a new browser profile.
 * QD_HTML / QD_EXECUTABLE / QD_SHOTS / PLAYWRIGHT_MODULE_PATH are optional. No real documents. */
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.QD_EXECUTABLE?{executablePath:process.env.QD_EXECUTABLE}:{})}),out=process.env.QD_SHOTS;
 try{if(out)await fs.mkdir(out,{recursive:true});for(const [width,height] of [[2047,746],[1920,1080],[1366,768]]){
  const c=await browser.newContext({viewport:{width,height},acceptDownloads:true});await c.route(/^https?:/,r=>r.abort());
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const snap=async n=>{if(out)await p.screenshot({path:path.join(out,'Editors-'+width+'x'+height+'-'+n+'.png')});};
  const go=async k=>await p.locator('.global-bar [data-action][data-target="'+k+'"]').filter({visible:true}).first().click();
  await p.goto(pathToFileURL(path.resolve(process.env.QD_HTML||path.join(__dirname,'../dist/index.html'))).href);
  await go('writer');await p.locator('#qo-writer-page').fill('Лабораторный практикум. Измеряем период маятника.');
  const toggle=p.locator('#qx4-reader-page');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const paper=p.locator('#qx4-page-inspector #qo-writer-paper');await paper.selectOption('A5');
  // A ribbon layout has fixed-height stacks. Once docked, each label must start below the previous control.
  const layoutGaps=await p.locator('#qx4-layout-side').evaluate(side=>{
   const fields=[...side.querySelectorAll('.qo-writer-page-settings .qo-work-field')],rect=el=>el.getBoundingClientRect();
   const gaps=fields.slice(1).map((field,i)=>rect(field.querySelector('span')).top-rect(fields[i].querySelector('select')).bottom);
   return [...gaps,rect(side.querySelector('.qo-writer-para-group .qo-work-group-caption')).top-rect(fields.at(-1).querySelector('select')).bottom];
  });
  assert.equal(layoutGaps.length,3); assert.ok(layoutGaps.every(g=>g>=3),width+'px Writer pane overlaps: '+layoutGaps);
  assert.equal(await p.locator('#qo-writer-paper').count(),1);await snap('Writer');await toggle.click();await p.locator('#qo-writer-tab-layout').click();assert.equal(await p.locator('#qx4-layout-ribbon #qo-writer-paper').inputValue(),'A5');
  assert.match(await p.locator('#qo-writer-page').innerText(),/практикум/);
  await go('sheet');await p.locator('#formula-input').fill('=SUM(10,20)');await p.locator('#formula-input').press('Enter');
  const sr=p.locator('[data-action="qx4-sheet-ribbon"]');await sr.click();assert.equal(await p.locator('#qo-sheet-tabpanel').isVisible(),false);await p.locator('#qo-sheet-tab-insert').click();assert.ok(await p.locator('#qo-sheet-tabpanel').isVisible());
  await p.locator('.qx4-fastbar [data-qx4-command="charts-open"]').click();await p.locator('#chart-panel').waitFor();
  const chartGaps=await p.locator('.qx4-chart-empty').evaluate(el=>{
   const rect=s=>el.querySelector(s).getBoundingClientRect();
   return [rect('p').top-rect('strong').bottom,rect('div').top-rect('p').bottom];
  });
  assert.ok(chartGaps.every(g=>g>=4),width+'px chart instructions collide with title or controls: '+chartGaps);
  await snap('Sheets');await p.locator('#chart-panel [data-action="chart-close"]').click();
  await go('slides');const rail=p.locator('#qx4-filmstrip-toggle');await rail.click();assert.equal(await p.locator('#qx4-filmstrip').isVisible(),false);await rail.click();await p.locator('#qo-slides-panel-home [data-qx4-command="slides-add-text"]').click();await p.locator('#qo-slide-text').fill('Период маятника');await snap('Slides');
  const present=p.locator('#qx-present-current');await present.click();await p.locator('#qo-slides-overlay:modal').waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#qo-slides-overlay').isVisible(),false);
  assert.deepEqual(errors,[]);await c.close();
 }}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
