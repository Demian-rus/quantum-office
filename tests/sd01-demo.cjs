/* SD01 exact demo bootstrap, namespace, editable samples, and cold reload. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const [demo,ordinary,dir]=process.argv.slice(2).map(p=>path.resolve(p));
fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0,'Choose empty evidence directory');
const out={hashes:Object.fromEntries([demo,ordinary].map(p=>[path.basename(p),createHash('sha256').update(fs.readFileSync(p)).digest('hex')])),checks:[],errors:[],external:[]};
let c,p;
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const proof=(name,detail={})=>out.checks.push({name,detail});
const shot=(name)=>p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
const url=f=>pathToFileURL(f).href;
const records=()=>p.evaluate(async()=>{const list=await materialStore('list');return (await Promise.all(list.map(r=>materialStore('get',{id:r.id})))).sort((a,b)=>a.doc.id.localeCompare(b.doc.id));});
async function start(){c=await chromium.launchPersistentContext(path.join(dir,'synthetic-profile'),{headless:true,offline:true,serviceWorkers:'block',executablePath:edge,locale:'ru-RU',viewport:{width:1440,height:900}});p=c.pages()[0];p.setDefaultTimeout(20000);p.on('pageerror',e=>out.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});}
const row=id=>p.locator('[data-material-id="'+id+'"]');
const ms=k=>p.locator('#material-studio [data-ms="'+k+'"]');
const ready=()=>p.waitForFunction(()=>document.documentElement.dataset.qoSd01DemoReady==='true'&&materialSession.ready);
(async()=>{try{
 await start();await p.goto(url(demo));await ready();
 assert.equal(await p.evaluate(()=>page),'studio');assert.equal(await p.evaluate(()=>materialSession.screen),'catalog');
 const initial=await records();assert.deepEqual(initial.map(v=>v.doc.type).sort(),['handwriting','lecture','mini','post','script']);
 assert.equal(initial.find(v=>v.doc.type==='lecture').doc.blocks.length,30);
 assert.equal(initial.find(v=>v.doc.type==='handwriting').doc.blocks[0].items[0].model.pages.length,2);
 proof('Five editable materials, 30 sections and two sheets',initial.map(v=>({id:v.doc.id,type:v.doc.type,revision:v.revision,blocks:v.doc.blocks.length})));
 await shot('01-catalog');
 const hint=p.locator('#sd01-demo-help'),dialog=p.locator('#sd01-demo-guide');
 const dims=()=>p.locator('.ms-directory-main').boundingBox();
 const before=await dims();await hint.click();await dialog.waitFor();assert.equal(await dialog.locator('li').count(),3);assert.deepEqual(await dims(),before);await shot('02-guide');await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.deepEqual(await dims(),before);proof('Three guide routes, no geometry change');
 for(const {doc} of initial){
  await row(doc.id).click();await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,doc.id);
  assert.equal(await p.evaluate(()=>materialSession.screen),'editor');assert.equal(await hint.isVisible(),false);await shot('03-'+doc.type);
  if(doc.type==='handwriting')await p.frameLocator('.ms-ink-frame').locator('#back').click();else await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);
 }
 proof('Five actual visible open-return routes');
 const target=initial.find(v=>v.doc.type==='lecture');
 await row(target.doc.id).click();await p.waitForFunction(()=>materialSession.screen==='editor'&&!materialSession.busy);
 const title=ms('title');await title.fill('SD01 · Сохранённая правка');await title.press('Tab');
 await p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&materialSession.ackSeq===materialSession.editSeq);
 const edited=await p.evaluate(id=>materialStore('get',{id}),target.doc.id);assert.equal(edited.doc.title,'SD01 · Сохранённая правка');
 await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);
 await c.close();c=null;await start();await p.goto(url(demo));await ready();
 const cold=await records();assert.equal(cold.length,5);assert.deepEqual(cold.find(v=>v.doc.id===target.doc.id),edited);proof('Cold process keeps edit; no duplicate or overwrite',{revision:edited.revision});
 // Open ordinary and confirm separate database, then reopen demo to validate unchanged.
 await p.goto(url(ordinary));await p.locator('.global-bar [data-target=studio]:visible').click();await p.waitForFunction(()=>materialSession.ready);assert.equal((await records()).length,0);assert.equal(await p.locator('#sd01-demo-help').count(),0);
 proof('Ordinary same browser profile has empty Studio, no demo entry');
 await p.goto(url(demo));await ready();assert.deepEqual(await records(),cold);
 const dbs=await p.evaluate(async()=> (await qoDemoRawIDB.databases()).map(x=>x.name).sort());
 assert.ok(dbs.includes('qo-sd01-demo-v1:quantum-office-materials'));assert.ok(dbs.includes('quantum-office-materials'));
 proof('Distinct actual IDB namespaces',dbs);
 if(await p.evaluate(()=>materialSession.screen!=='catalog')){await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);}
 const mini=row('sd01-material-mini');
 await mini.locator('..').locator('.ms-catalog-menu summary').click();
 p.once('dialog',d=>d.accept());await mini.locator('..').locator('[data-row-action=delete]').click();
 await p.waitForFunction(()=>!materialSession.busy&&materialSession.rows.length===4);
 const afterDelete=await records();assert.equal(afterDelete.length,4);
 await c.close();c=null;await start();await p.goto(url(demo));await ready();
 assert.deepEqual(await records(),afterDelete);proof('Explicit deletion survives restart; original seed not recreated');
 assert.deepEqual(out.errors,[]);assert.deepEqual(out.external,[]);
 console.log('SD01 DEMO PASS',out.checks.length);
 }catch(e){out.failure=e.stack;console.error(e);process.exitCode=1;try{await shot('FAIL')}catch{}}
 finally{if(c)await c.close();fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(out,null,2));}})();

