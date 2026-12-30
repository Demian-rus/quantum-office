/* Chromium layout/keyboard verification, independent of application data. Device-scale plus CSS viewport emulates desktop zoom geometry, not physical Windows DPI. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const root=path.join(__dirname,'..'),url=pathToFileURL(path.resolve(process.env.QO_DESIGN_HTML||path.join(root,'dist/index.html'))).href;
 const output=process.env.QO_DESIGN_EVIDENCE; if(output)fs.mkdirSync(output,{recursive:true});
 const issues=[],records=[],browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
 try{
 for(const [w,h] of [[1280,720],[1366,768],[1920,1080],[2560,1440],[3840,2160]])for(const scale of [1,1.25,1.5,2])for(const theme of ['light','dark']){
  const name=[w,h,scale,theme].join('-'),context=await browser.newContext({viewport:{width:Math.floor(w/scale),height:Math.floor(h/scale)},deviceScaleFactor:scale,colorScheme:theme,acceptDownloads:false}),p=await context.newPage();
  try{
   p.on('pageerror',err=>issues.push(name+': '+err.message));await p.goto(url);await p.locator('header.qo-unified-shell').waitFor();
   const nav=p.locator('.qo-unified-shell .modules'),current=nav.locator('[aria-current=page]');
   const tab=p.locator('.qo-theme-toggle');await tab.click();await p.locator('[data-appearance-theme="'+theme+'"]').click();await p.locator('.qo-appearance-menu').waitFor({state:'detached'});
   await nav.locator('[data-target=home]').focus();await p.keyboard.press('End');assert.equal(await p.evaluate(()=>document.activeElement.dataset.target),'studio');await p.keyboard.press('Home');assert.equal(await p.evaluate(()=>document.activeElement.dataset.target),'home');
   await p.locator('.qo-skip-workspace').focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'MAIN');
   await tab.focus();await p.keyboard.press('Enter');await p.keyboard.press('Escape');assert.equal(await tab.evaluate(e=>document.activeElement===e),true);
   for(const module of ['home','diagnostics','work','bank']){
    await nav.locator('[data-target="'+module+'"]').focus();await p.keyboard.press('Enter');await p.waitForFunction(m=>document.querySelector('.modules [aria-current=page]')?.dataset.target===m,module);
    const layout=await p.evaluate(()=>{const header=document.querySelector('.qo-unified-shell'),m=document.querySelector('#app > main'),buttons=[...header.querySelectorAll('.global-right button')];return {bodyWidth:document.documentElement.scrollWidth,viewport:innerWidth,headerHeight:header.getBoundingClientRect().height,mainPresent:!!m,errors:buttons.filter(b=>{const r=b.getBoundingClientRect();return r.width<1||r.right>innerWidth+1||r.left< -1}).map(b=>b.dataset.action)};});
    records.push({name,module,...layout});assert.equal(layout.mainPresent,true);assert.ok(layout.bodyWidth<=layout.viewport+1,'unintended page overflow: '+module);assert.deepEqual(layout.errors,[]);
    if(output&&process.env.QO_DESIGN_SHOTS==='1')await p.screenshot({path:path.join(output,name+'-'+module+'.png')});
   }
  }catch(e){issues.push(name+': '+e.message);}finally{await context.close();}
 }
 }finally{await browser.close();}
 if(output)fs.writeFileSync(path.join(output,'shell-matrix.json'),JSON.stringify({records,issues},null,2));assert.deepEqual(issues,[]);assert.equal(records.length,160);console.log('PASS 40 viewport/scale/theme combinations × 4 shell routes; Chromium keyboard + overflow.');
})().catch(err=>{console.error(err);process.exitCode=1;});
