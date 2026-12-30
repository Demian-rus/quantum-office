// Regress the actual current library rename, including a narrow screen, cancellation, and reload.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const width of [1440,390]){
  const context=await browser.newContext({offline:true,viewport:{width,height:900}}),p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.dc-editors [data-action="example"]').click();
  const before=await p.evaluate(()=>({id:book().id,name:book().name,sheets:structuredClone(book().sheets)}));
  await p.locator('.global-bar [data-target="home"]').first().click();
  const row=p.locator('.d06-doc-row[data-d06-kind="sheet"]');
  await row.waitFor();assert.equal(await row.count(),1);
  const open=async()=>{await row.locator('.d06-doc-actions > summary').click();await row.locator('[data-action="rename-book"]').click();const field=row.locator('.file-card-rename input');await field.waitFor();assert.equal(await field.inputValue(),before.name);return field;};
  let input=await open();const boxes=await row.evaluate(e=>{let r=e.getBoundingClientRect();return [...e.querySelectorAll('.file-card-rename input,.file-card-rename button')].map(b=>{let x=b.getBoundingClientRect();return x.left>=r.left-1&&x.right<=r.right+1&&x.width>0})});assert.ok(boxes.length===3&&boxes.every(Boolean),'rename controls fit library row');
  await input.fill('Temporary canceled name');await input.press('Escape');assert.equal(await row.locator('.file-card-rename').count(),0);assert.equal(await row.locator('.d06-doc-title').textContent(),before.name);
  input=await open();await input.fill('Verified rename '+width);await input.press('Enter');assert.equal(await row.locator('.d06-doc-title').textContent(),'Verified rename '+width);
  await p.reload();await row.waitFor();assert.equal(await row.locator('.d06-doc-title').textContent(),'Verified rename '+width);
  await row.locator('[data-action="open"]').click();const after=await p.evaluate(()=>({id:book().id,name:book().name,sheets:structuredClone(book().sheets)}));assert.equal(after.id,before.id);assert.equal(after.name,'Verified rename '+width);assert.deepEqual(after.sheets,before.sheets);assert.deepEqual(errors,[]);
  await context.close();
 }
 console.log('PASS library rename actual 1440/390, controls, Escape, save, reload, identity and sheet contents');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
