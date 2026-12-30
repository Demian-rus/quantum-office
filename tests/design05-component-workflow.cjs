const qaField=require('./di05-appearance-field.cjs');
/* Component interaction witnesses on the actual app, disposable Windows Chromium.
 * node tests/design05-component-workflow.cjs HTML OUT LABEL [expected-direction]
 * Optional URL query supplied as fifth argument for packaged lab variants.
 */
const {chromium} = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [file,out,label,variant,query=''] = process.argv.slice(2);
if (!file || !out || !/^[a-z0-9-]+$/i.test(label||'')) throw Error('Expected file, evidence directory, label');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{})}),rows=[];
 try{
  for(const [width,height] of [[1366,768],[2047,746],[820,740],[390,750]]){
   const ctx=await browser.newContext({viewport:{width,height},colorScheme:'light',acceptDownloads:false});
   try{
    const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
    const u=pathToFileURL(path.resolve(file));if(query)u.search=query;
    await page.goto(u.href);await page.locator('.qo-unified-shell').waitFor();
    if(variant){assert.equal(await page.locator('html').getAttribute('data-qo-art-direction'),variant);}
    const shot=async n=>page.screenshot({path:path.join(out,label+'-'+width+'-'+n+'.png')});
    const layout=page.locator('.qo-unified-shell [data-action=layout-settings]');
    await page.locator('.modules [data-target="writer"]').click();await page.locator('#qo-writer-page').waitFor();
    await page.locator('#qo-writer-page').fill('Работа силы упругости. Медленное сжатие пружины.');
    await layout.click();
    const nav=page.locator('[data-layout-nav]'), navMark=()=>nav.evaluate(el=>getComputedStyle(el.parentElement,'::before').backgroundImage);
    await nav.selectOption('horizontal');const hMark=await navMark();await nav.selectOption('vertical');const vMark=await navMark();
    if(variant){if(width>=861)assert.notEqual(hMark,vMark,'desktop preview tracks route preference');else assert.equal(hMark,vMark,'narrow preview must show actual top rail');}
    const slider=page.locator('[data-layout-width=leftWidth]');
    await slider.focus();await slider.press('Home');await slider.press('ArrowRight');
    const output=await slider.evaluate(e=>e.nextElementSibling.textContent);
    assert.match(output,/161/);
    const dialogBox=await page.locator('#qo-layout-settings').boundingBox();
    assert(dialogBox.width<=width&&dialogBox.height<=height);
    if(width===1366)await shot('layout-measured');
    await page.locator('#qo-layout-settings footer [data-layout-close]').click();
    await page.reload();await page.locator('.modules [data-target="writer"]').click();
    assert.match(await page.locator('#qo-writer-page').innerText(),/пружины/);
    await layout.click();assert.equal(await nav.inputValue(),'vertical');assert.equal(await slider.inputValue(),'161');
    await page.keyboard.press('Escape');
    await page.locator('.qo-theme-toggle').click();
    const appearance=page.locator('.qa-settings');
    await (await qaField(page.locator('#qa-choice'))).selectOption('mineral');
    const data=await appearance.evaluate(x=>({
      viewport:innerWidth, scroll:x.scrollWidth-x.clientWidth,
      innerScroll:x.querySelector('.qa-layout').scrollWidth-x.querySelector('.qa-layout').clientWidth,
      footerVisible:x.querySelector('footer').getBoundingClientRect().bottom<=x.getBoundingClientRect().bottom+1,
      specimen:x.querySelector('.q5-preview-page')?.innerText || '',
      colors:getComputedStyle(x).backgroundColor
    }));
    assert(data.footerVisible,'recovery footer clipped');assert(data.scroll<=1,'dialog overflows horizontally');assert(data.innerScroll<=2,'settings overflow horizontally: '+data.innerScroll);
    if(variant){assert.match(data.specimen,/Маятник/);}
    if(width===1366||width===390||width===2047)await shot('appearance-mineral');
    await (await qaField(page.locator('#qa-role'))).selectOption('accent');await (await qaField(page.locator('#qa-color'))).fill('#974712');
    await (await qaField(page.locator('#qa-name'))).fill('Медь');await page.locator('[data-qa=new]').click();
    await (await qaField(page.locator('#qa-scale'))).selectOption('115');await (await qaField(page.locator('#qa-density'))).selectOption('comfortable');await page.keyboard.press('Escape');
    await page.reload();await page.locator('.qo-theme-toggle').click();assert.equal(await page.locator('#qa-scale').inputValue(),'115');
    assert.equal(await page.locator('#qa-choice').inputValue(),'p1');assert.equal((await page.locator('#qa-color').inputValue()).startsWith('#'),true);
    await (await qaField(page.locator('#qa-choice'))).selectOption('dark');
    if(width===1366)await shot('appearance-dark');
    await page.keyboard.press('Escape');await page.locator('.modules [data-target="sheet"]').click();await page.locator('#grid-scroll').waitFor();
    await page.locator('button[data-action="help-open"]').click();await page.locator('.qo-central-help').waitFor();
    assert.equal(await page.locator('.qo-smart-help-body>h3').count(),5);
    if(width===1366)await shot('reference-sheet');
    await page.locator('.qo-central-help [data-action=help-close]').click();
    assert.deepEqual(errors,[]);
    rows.push({width,height,variant:variant||'D04',actualNavMarkChanged:hMark!==vMark,sliderAfterKeyboard:output,...data,pageErrors:errors});
   }finally{await ctx.close();}
  }
  fs.writeFileSync(path.join(out,label+'-results.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});