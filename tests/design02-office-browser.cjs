/* QD02 targeted browser acceptance. Requires installed Playwright browser; no existing profile or user documents. */
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium,firefox,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const engine=({chromium,firefox,webkit})[process.env.QD_BROWSER||'chromium'];
 assert.ok(engine,'QD_BROWSER = chromium | firefox | webkit');
 const html=path.resolve(process.env.QD_HTML||path.join(__dirname,'../dist/index.html'));await fs.access(html);
 const out=process.env.QD_SHOTS; if(out)await fs.mkdir(out,{recursive:true});
 const browser=await engine.launch({headless:true,...(process.env.QD_EXECUTABLE?{executablePath:process.env.QD_EXECUTABLE}:{})});
 try{
  const c=await browser.newContext({viewport:{width:1280,height:720},acceptDownloads:true});
  // Reject external requests; the offline artifact must not need a remote resource.
  await c.route(/^https?:/,r=>r.abort());
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const shot=async n=>{if(out)await p.screenshot({path:path.join(out,'A5-'+n+'.png')})};
  const go=async k=>{await p.locator('.global-bar .modules [data-target="'+k+'"]').click()};
  await p.goto(pathToFileURL(html).href);await go('writer');
  await p.locator('#qo-writer-page').fill('Изолированный текст A5');const focus=p.locator('[data-action="writer-focus-toggle"]');
  await focus.click();assert.equal(await focus.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#qx-writer-tools').isVisible(),false);await shot('writer-focus');
  await focus.click();await p.locator('[data-action="writer-map-toggle"]').click();assert.ok(await p.locator('#qo-writer-navigation').isVisible());
  await p.locator('[data-qwn-close]').click();assert.equal(await p.locator('#qo-writer-page').innerText(),'Изолированный текст A5');
  await go('sheet');const formula=p.locator('#formula-input');await formula.fill('3');await formula.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='grid-scroll');
  await formula.fill('88');await formula.press('Escape');assert.equal(await formula.inputValue(),'3');assert.equal(await p.locator('#grid-scroll').evaluate(e=>e===document.activeElement),true);await shot('sheets-formula');
  await go('home');assert.ok(await p.locator('.qx-resume-book').isVisible());await p.locator('.qx-resume-book').click();assert.equal(await formula.inputValue(),'3');
  await go('slides');const add=p.locator('.qo-slide-rail-heading [data-action="slides-add"]');await add.click();await add.click();
  const thumb=p.locator('.qo-slide-thumb').nth(1);await thumb.click();const start=p.locator('#qx-present-current'),draft=await p.evaluate(()=>localStorage.getItem('quantum-office-slides-v1'));
  await start.click();await p.locator('#qo-slides-overlay:modal').waitFor();await p.keyboard.press('ArrowRight');assert.equal(await p.locator('#qo-slides-overlay output').innerText(),'3 / 3');await shot('slide-show');
  await p.keyboard.press('Escape');assert.equal(await p.locator('#qo-slides-overlay').isVisible(),false);assert.equal(await start.evaluate(e=>document.activeElement===e),true);
  assert.equal(await thumb.getAttribute('aria-current'),'true');assert.equal(await p.evaluate(()=>localStorage.getItem('quantum-office-slides-v1')),draft);await shot('slide-editor');assert.deepEqual(errors,[]);

  await go('home');const chooser=p.waitForEvent('filechooser');await p.locator('[data-action="launcher-photo-layer"]').click();
  const tiny=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=32;const ctx=c.getContext('2d');ctx.fillStyle='#206644';ctx.fillRect(0,0,64,32);return c.toDataURL('image/png').split(',')[1]});
  await (await chooser).setFiles({name:'A5.png',mimeType:'image/png',buffer:Buffer.from(tiny,'base64')});const inspector=p.locator('.qs-photo-properties');await inspector.waitFor();
  const compare=inspector.locator('[data-action="photo-compare"]');await compare.focus();await compare.press('Space');assert.equal(await compare.getAttribute('aria-pressed'),'true');assert.ok(await compare.evaluate(e=>document.activeElement===e));await compare.press('Space');
  const get=async a=>{const wait=p.waitForEvent('download');await inspector.locator('[data-action="'+a+'"]').click();const d=await wait;return {name:d.suggestedFilename(),bytes:await fs.readFile(await d.path())}};
  const project=await get('photo-export-project'),png=await get('photo-export');assert.match(project.name,/\.qstudio$/i);assert.match(png.name,/\.png$/i);assert.equal(JSON.parse(project.bytes).strokes.filter(x=>x.tool==='image').length,1);assert.equal(png.bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');await shot('photo-result');assert.deepEqual(errors,[]);
  await c.close();console.log('PASS isolated Writer, Sheets, home, Slides and Photo browser flows.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
