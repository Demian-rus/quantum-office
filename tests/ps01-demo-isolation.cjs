/* Real file:// DEMO isolation, all three routes in the actual ordinary code. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const [normal,demo,out]=process.argv.slice(2);if(!normal||!demo||!out)throw Error('Usage: normal.html demo.html evidence-dir');fs.mkdirSync(out,{recursive:true});
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
(async()=>{const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
 const c=await browser.newContext({offline:true,viewport:{width:1366,height:768}}),p=await c.newPage(),errors=[],network=[],checks=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
 const go=async file=>{await p.goto(pathToFileURL(file).href);await p.waitForFunction(()=>!!document.querySelector('.global-bar'));};
 await go(normal);A.ok(await p.locator('.global-bar [data-target=home]').count()>=1);await p.evaluate(()=>localStorage.setItem('ps01-synthetic-witness','ordinary'));
 await go(demo);await p.waitForFunction(()=>document.documentElement.dataset.qoDemoReady==='true');A.equal(await p.locator('.ps-home').count(),1);const original=await p.evaluate(()=>{globalThis.localStorage.setItem('ps01-synthetic-witness','ordinary');localStorage.setItem('ps01-synthetic-witness','demo');return [globalThis.localStorage.getItem('ps01-synthetic-witness'),localStorage.getItem('ps01-synthetic-witness')]});A.deepEqual(original,['ordinary','demo']);
 const count=await p.locator('[data-ps-template]').count();A.equal(count,24);await p.screenshot({path:path.join(out,'demo-gallery.png')});
 for(const act of ['shoot','cover','lesson']){if(!(await p.locator('.ps-home').isVisible()))await p.locator('[data-ps-act=gallery]').click();await p.locator('[data-ps-act='+act+']').click();const modal=p.locator('dialog.ps-dialog[open]');if(await modal.count())await modal.getByRole('button',{name:'Добавить страницу'}).click();await p.locator('#qo-photo-canvas').waitFor({state:'visible'});const model=await p.evaluate(()=>({name:qoPhotoFile,objects:qoPhotoStrokes.length,width:qoPhotoCanvasW,height:qoPhotoCanvasH}));A.ok(model.objects>0);await p.screenshot({path:path.join(out,'demo-'+act+'.png')});checks.push({act,...model});}
 await p.locator('.global-bar [data-target=home]:visible').first().click();A.ok(await p.locator('.dc-editors').isVisible());
 A.equal(await p.evaluate(()=>globalThis.localStorage.getItem('ps01-synthetic-witness')),'ordinary');
 await go(normal);A.equal(await p.evaluate(()=>localStorage.getItem('ps01-synthetic-witness')),'ordinary');
 A.deepEqual(errors,[]);A.deepEqual(network,[]);fs.writeFileSync(path.join(out,'demo-isolation.json'),JSON.stringify({normal:hash(normal),demo:hash(demo),count,checks,errors,network},null,2));console.log('DEMO isolation and 3 real routes PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
