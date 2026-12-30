/* Synthetic, independent reference sheets and isolation/race fault injection; not a native or physical print test. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const [file,dir]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0);
(async()=>{const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),checks:[],frames:[]};
try{const c=await b.newContext({offline:true,colorScheme:'light',viewport:{width:1366,height:768}}),p=await c.newPage();p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);await p.goto(pathToFileURL(file).href);await p.waitForFunction(()=>document.documentElement.dataset.qoWf011DemoReady==='true');
 const demo=k=>p.locator('[data-wf011-seed="'+k+'"]');const home=async()=>{if(!await p.locator('#wf01-demo-panel').isVisible()){await p.locator('[data-action=route][data-target=home]:visible').first().click();}if(await p.locator('#wf01-demo-panel').getAttribute('open')===null)await p.locator('#wf01-demo-panel>summary').click();};
 const open=async cmd=>{await home();if(cmd==='init')await p.locator('[data-wf01-route=illustrations]').click();else{if(!await demo(cmd).isVisible())await p.getByText('Управление примерами',{exact:true}).click();await demo(cmd).click();}await p.locator('[data-il-ready=true]').waitFor();};
 // Simulate an interrupted write after the second native material is staged. All records,
 // catalog rows, and initialization marker must roll back, not just the failing record.
 const fault=await p.evaluate(async()=>{
  const put=IDBObjectStore.prototype.put;let n=0;
  IDBObjectStore.prototype.put=function(...args){const result=put.apply(this,args);if(this.name==='documents'&&++n===2)this.add(args[0],args[1]);return result;};
  let rejected=false;try{await wf011CatalogState();}catch{rejected=true;}finally{IDBObjectStore.prototype.put=put;}
  const rows=await qoIllustrationList(),db=await materialIDB(),marker=await new Promise(ok=>{const q=db.transaction('organization').objectStore('organization').get('wf011:examples:ownership:1');q.onsuccess=()=>ok(q.result||null);});
  return {rejected,rows:rows.length,marker};
 });assert.deepEqual(fault,{rejected:true,rows:0,marker:null});r.checks.push({fault});
 await open('empty');assert.equal(await p.locator('.qo-il-card').count(),0);await p.screenshot({path:path.join(dir,'empty-demo.png')});await open('init');assert.equal(await p.locator('.qo-il-card').count(),0);await open('restore');assert.equal(await p.locator('.qo-il-card').count(),6);
 const proof=await p.evaluate(async()=>{const rows=await qoIllustrationList();return Promise.all(rows.map(async m=>{const {doc}=await materialStore('get',{id:m.id});const task=qwTask('short');task.prompt=doc.title+'. '+doc.topic+'.';task.illustrations=qoIllustrationCopies([doc]);const project=qwProject();project.tasks=[task];project.layout='worksheet';project.title=doc.title;return{id:doc.id,title:doc.title,html:qwPrintDocumentHTML(project,false,{answers:false,criteria:false,comments:false})};}));});
 const page=await c.newPage();await page.setViewportSize({width:900,height:1140});for(const [i,d] of proof.entries()){
  const card=p.locator('[data-il-id="'+d.id+'"]');await card.scrollIntoViewIfNeeded();await card.locator('[data-il-preview-state=ready]').waitFor();await card.screenshot({path:path.join(dir,'card-'+(i+1)+'.png')});
  await page.setContent(d.html);await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(dir,'a4-'+(i+1)+'.png')});await page.pdf({path:path.join(dir,'a4-'+(i+1)+'.pdf'),format:'A4',printBackground:true});
  r.frames.push({n:i+1,title:d.title,id:d.id});
 }
 await c.close();
 const collision=await b.newContext({offline:true}),t=await collision.newPage();await t.goto(pathToFileURL(file).href);await t.waitForFunction(()=>document.documentElement.dataset.qoWf011DemoReady==='true');const witness=await t.evaluate(async()=>{
  const existing=wf011Examples()[0];existing.title='Свой график с такой же моделью';await materialStore('put',{id:existing.id,revision:0,doc:existing});
  const old=await materialStore('get',{id:existing.id});for(const mode of ['init','empty','restore'])await wf011CatalogState(mode);
  const now=await materialStore('get',{id:existing.id}),db=await materialIDB(),owned=await new Promise(ok=>{const q=db.transaction('organization').objectStore('organization').get('wf011:examples:ownership:1');q.onsuccess=()=>ok(q.result.owned);});
  return {unchanged:JSON.stringify(old)===JSON.stringify(now),count:owned.length,claimed:owned.includes(existing.id)};
 });assert.deepEqual(witness,{unchanged:true,count:5,claimed:false});r.checks.push({witness});await collision.close();
}catch(e){r.failure=String(e.stack);process.exitCode=1;}finally{await b.close();fs.writeFileSync(path.join(dir,'inspection.json'),JSON.stringify(r,null,2));console.log(JSON.stringify({checks:r.checks,frames:r.frames.length,failure:r.failure}));}})();
