/* Exercise the shipped Office entry via visible commands, using only new synthetic data. */
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.QD_EXECUTABLE?{executablePath:process.env.QD_EXECUTABLE}:{})});
  try{for(const viewport of [{width:1366,height:768},{width:960,height:720}]){
    const c=await browser.newContext({viewport,acceptDownloads:true});await c.route(/^https?:/,r=>r.abort());
    const p=await c.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
    const addr=p.locator('#name-box'),f=p.locator('#formula-input'),lens=p.locator('.qo-formula-links'),summary=lens.locator('summary');
    const go=async to=>{await addr.fill(to);await addr.press('Enter');assert.equal(await addr.inputValue(),to);};
    const set=async(to,x)=>{await go(to);await f.fill(x);await f.press('Enter');};
    await p.goto(pathToFileURL(path.resolve(process.env.QD_HTML||path.join(__dirname,'../dist/index.html'))).href);
    assert.equal(await p.locator('html').getAttribute('data-qo-art-direction'),null);
    await p.locator('.global-bar [data-target="sheet"][data-action]:visible').first().click();
    await set('A4','20');await set('B4','3');const formula='=A4+$B$4+A4';await set('D4',formula);await go('D4');
    await lens.waitFor({state:'visible'});await summary.focus();await summary.press('Enter');await lens.locator('.qo-links-panel').waitFor();
    assert.deepEqual(await lens.locator('[data-sheet-reference]').allTextContents(),['A4','B4']);
    assert(await lens.locator('strong').evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'panel is above the grid');
    const sref=lens.locator('[data-sheet-reference="A4"]');await sref.focus();await sref.press('Delete');assert.equal(await f.inputValue(),formula,'grid Delete must not run while using the panel');
    await sref.press('Enter');assert.equal(await addr.inputValue(),'A4');assert.equal(await f.inputValue(),'20');
    if(!await lens.evaluate(d=>d.open))await summary.click();await lens.locator('.qo-links-back').click();assert.equal(await addr.inputValue(),'D4');assert.equal(await f.inputValue(),formula);
    if(!await lens.evaluate(d=>d.open))await summary.click();await summary.press('Escape');assert.equal(await lens.evaluate(d=>d.open),false);
    await f.fill('=B4+99');await lens.waitFor({state:'hidden'});await f.press('Escape');await lens.waitFor({state:'visible'});assert.equal(await f.inputValue(),formula);
    await set('C4','=SUM(A4:B4)');await go('C4');await lens.waitFor({state:'hidden'});await go('D4');await lens.waitFor({state:'visible'});
    if(process.env.QD_SHOTS){await fs.mkdir(process.env.QD_SHOTS,{recursive:true});await summary.click();await p.screenshot({path:path.join(process.env.QD_SHOTS,'stable-sheet-links-'+viewport.width+'.png')});}
    await p.locator('.global-bar [data-target="writer"][data-action]:visible').first().click();assert.equal(await p.locator('.qo-formula-links').count(),0);
    assert.deepEqual(errors,[]);await c.close();console.log('PASS stable sheet references '+viewport.width+'×'+viewport.height+'; offline keyboard, returns, focus, values, print-independent UI.');
  }} finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});