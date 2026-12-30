/* TASK162: launcher alignment, inset navigation, bank entry and responsiveness. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=path.join(root,'evidence/task162-launcher');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [1600,900,390]){
   const p=await browser.newPage({viewport:{width,height:900}});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(path.join(root,'Quantum-Office.html')).href);
   const editors=p.locator('.launcher-editor');
   assert.equal(await editors.count(),4,'four main editor stacks');
   for(let i=0;i<4;i++){
    const group=editors.nth(i),main=group.locator('.launcher-tile'),quick=group.locator('.dc-actions .dc-editor-row:not([data-action="templates"])'),templates=group.locator('.dc-actions [data-action="templates"]');
    assert.equal(await main.count(),1);
    assert.equal(await quick.count(),2,'two direct actions per editor');
    const mr=await main.boundingBox(),qr=await quick.first().boundingBox(),qr2=await quick.last().boundingBox();
    assert.ok(mr&&qr&&qr2&&qr.y>=mr.y+mr.height-1,'actions are below editor entry');
    assert.ok(qr2.y>=qr.y+qr.height-1,'actions must not overlap');
    assert.equal(await templates.count(),i<3?1:0);
    if(i<3){const tr=await templates.boundingBox();assert.ok(tr&&tr.y>=qr2.y+qr2.height-1,'templates below direct actions');assert.ok(tr.x>=mr.x-1&&tr.x+tr.width<=mr.x+mr.width+1,'template within own editor column');}
   }
   assert.equal(await p.locator('.dc-education [data-action="launcher-work"]').count(),1);
   assert.equal(await p.locator('.dc-education [data-action="launcher-bank"]').count(),1);
   await p.screenshot({path:path.join(out,'launcher-'+width+'.png'),fullPage:true});
   if(width===1600){
    const boxes=await editors.locator('.launcher-tile').all();
    const widths=await Promise.all(boxes.map(async el=>(await el.boundingBox()).width));
    assert.ok(Math.max(...widths)-Math.min(...widths)<1,'proportional equal editor cards');
    await p.locator('[data-action="launcher-work"]').click();
    assert.equal(await p.locator('#qo-work-workspace').isVisible(),true,'constructor workspace opens');
    await p.locator('[data-action="route"][data-target="home"]').first().click();
    await p.locator('.dc-education [data-action="launcher-bank"]').click();
    await p.locator('#qw-dialog .qw-bank-navigation').waitFor({state:'visible'});
    assert.equal(await p.locator('#qw-dialog .qw-bank-navigation').count(),1,'bank opens from launcher');
    assert.equal(await p.locator('#qw-bank-search').count(),1);
    await p.screenshot({path:path.join(out,'bank-entry.png'),fullPage:true});
   }
   assert.deepEqual(errors,[],'no browser errors at '+width);
   await p.close();
  }
  console.log('PASS TASK162 launcher: four proportional stacks; direct actions; aligned templates; responsive 1600/900/390; direct bank entry');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
