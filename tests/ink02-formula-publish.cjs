/* Actual Writer formula PNG and printed document, plus Bank Ink exported sheet.
 * User data never accessed. Browser profiles and author documents are synthetic. */
const A=require('node:assert/strict'),fs=require('node:fs/promises'),P=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const {seedBank,openBank,id,setScroll}=require('./ink01-fixture.cjs');
const [file,out]=process.argv.slice(2);
(async()=>{await fs.mkdir(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),browser:b.version(),errors:[],files:{}};
 function png(bytes){A.equal(bytes.subarray(1,4).toString(),'PNG');return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];}
 async function fresh(){const c=await b.newContext({offline:true,viewport:{width:1540,height:940},acceptDownloads:true});await c.addInitScript(()=>{window.print=()=>{window.__ink02PrintCalled=true;};});const p=await c.newPage();p.on('pageerror',e=>r.errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);await p.goto(pathToFileURL(P.resolve(file)).href);return {p,c};}
 async function latex(p,src){const eq=p.locator('.qw-equation-editor[open]');await eq.waitFor();await eq.locator('summary').click();await eq.locator('textarea').fill(src);await eq.locator('summary').click();A.equal(await eq.locator('textarea').inputValue(),src);A.equal(await eq.locator('[data-eq-preview] [data-eq-edit-space], [data-eq-preview] .qw-eq-hole').count(),0);A.equal(await eq.locator('[data-eq-apply]').isEnabled(),true);return eq;}
 async function download(p,click,name){const d=p.waitForEvent('download',{timeout:35000});await click();await(await d).saveAs(P.join(out,name));const bytes=await fs.readFile(P.join(out,name));r.files[name]={size:bytes.length,sha:createHash('sha256').update(bytes).digest('hex')};if(name.endsWith('.png'))r.files[name].dimensions=png(bytes);return bytes;}
 try{
  const {p,c}=await fresh();await p.evaluate(()=>route('writer'));const page=p.locator('#qo-writer-page'),form=p.locator('[data-action="writer-formula"]').first();await page.fill('Индексы и степени');await page.press('End');
  if(!await form.isVisible())await p.locator('[data-tab="insert"]:visible').first().click();
  const sources=['x_i','a_{n+1}','x_i^2','v_{0x}^2','(a+b)_k^{n+1}','\\sqrt{\\frac{x_i^2}{a_{n+1}}}'];
  for(const [i,s] of sources.entries()){
   await page.press('Control+End');await page.press('Enter');await form.click();const eq=await latex(p,s);
   if(i===5)await download(p,()=>eq.locator('[data-eq-png]').click(),'writer-formula.png');
   await eq.locator('[data-eq-apply]').click();await eq.waitFor({state:'detached'});
  }
  A.deepEqual(await page.locator('[data-qo-equation]').evaluateAll(ns=>ns.map(n=>n.dataset.qoEquation)),sources);
  A.equal(await page.locator('.qw-eq-hole,[data-eq-edit-space],.qw-eq-node,.qw-eq-slot').count(),0);
  await p.screenshot({path:P.join(out,'writer-six.png')});
  await p.evaluate(()=>qoWriterPrint());await p.waitForFunction(()=>window.__ink02PrintCalled===true);
  const bytes=await p.pdf({path:P.join(out,'writer-six.pdf'),preferCSSPageSize:true,printBackground:true});
  r.files['writer-six.pdf']={size:bytes.length,sha:createHash('sha256').update(bytes).digest('hex')};A.equal(bytes.subarray(0,4).toString(),'%PDF');
  await c.close();
  const bank=await fresh(),q=bank.p;await seedBank(q);await q.reload();const {ink,sheet}=await openBank(q);await setScroll(sheet,540);const direct=ink.locator('#ink-equation');
  if(await direct.isVisible())await direct.click();else {await ink.locator('[data-ink01-insert]').first().click();await ink.locator('[data-ink01-category="formula"]').click();await ink.locator('[data-ink01-entry="formula:equation"]').click();}
  const editor=await latex(q,sources[5]);await editor.locator('input[aria-label="Цвет формулы"]').fill('#285f41');await editor.locator('[data-eq-apply]').click();await sheet.locator('[data-ink-equation]').first().waitFor();
  A.equal(await sheet.locator('.qw-eq-hole,[data-eq-edit-space],.qw-eq-node,.qw-eq-slot').count(),0);
  const L=s=>ink.locator(s);for(const format of ['png','pdf']){
   await L('#ink-science-export').click();await L('#ise-format').selectOption(format);await L('#ise-range').selectOption('current');await L('#ise-layer').selectOption('full');await L('#ise-grid').setChecked(true);await L('#ise-page').selectOption('0');
   await L('#ise-save:not([disabled])').waitFor({timeout:30000});const bytes=await download(q,()=>L('#ise-save').click(),'bank-formula.'+format);
   if(format==='png')A.deepEqual(png(bytes),[2480,3508]);else A.equal(bytes.subarray(0,4).toString(),'%PDF');
   if(await L('#ise-dialog').isVisible())await L('#ise-close,[data-ise-close]:visible').first().click();
  }
  await q.locator('[data-qw-action="bank-edit-save"]:visible').last().click();await q.waitForFunction(async id=>JSON.stringify(await qwBankRepository.readInk(id)).includes('285f41'),id);
  await q.reload();const {sheet:restored}=await openBank(q);await restored.locator('[data-ink-equation]').first().waitFor();A.equal(await restored.locator('[data-eq-edit-space],.qw-eq-hole').count(),0);
  await bank.c.close();A.deepEqual(r.errors,[]);r.pass=true;
 }catch(e){r.error=e.stack;throw e;}finally{await fs.writeFile(P.join(out,'result.json'),JSON.stringify(r,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
