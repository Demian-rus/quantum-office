/* SD02 demo seed + isolation, real browser through Studio entry point. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const [demo,ordinary,dir]=process.argv.slice(2).map(p=>path.resolve(p));
fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0,'Choose empty evidence directory');
const out={hashes:Object.fromEntries([demo,ordinary].map(p=>[path.basename(p),createHash('sha256').update(fs.readFileSync(p)).digest('hex')])),checks:[],errors:[],external:[]};
let c,p;
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',id='sd02-material-lecture';
const proof=(name,detail={})=>out.checks.push({name,detail});
const shot=name=>p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
const url=f=>pathToFileURL(f).href;
const records=()=>p.evaluate(async()=>{const list=await materialStore('list');return (await Promise.all(list.map(r=>materialStore('get',{id:r.id})))).sort((a,b)=>a.doc.id.localeCompare(b.doc.id));});
async function start(){c=await chromium.launchPersistentContext(path.join(dir,'synthetic-profile'),{headless:true,offline:true,serviceWorkers:'block',executablePath:edge,locale:'ru-RU',viewport:{width:1366,height:768}});p=c.pages()[0];p.setDefaultTimeout(20000);p.on('pageerror',e=>out.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});}
const row=id=>p.locator('[data-material-id="'+id+'"]');
const ms=k=>p.locator('#material-studio [data-ms="'+k+'"]');
const ready=()=>p.waitForFunction(()=>document.documentElement.dataset.qoSd02DemoReady==='true'&&materialSession.ready);
const opened=()=>p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy&&materialSession.screen==='editor',id);
(async()=>{try{
 await start();await p.goto(url(demo));await ready();await opened();
 const initial=await records();assert.deepEqual(initial.map(v=>v.doc.type).sort(),['handwriting','lecture','mini','post','script']);
 const lecture=initial.find(v=>v.doc.id===id).doc;assert.equal(lecture.blocks.length,30);
 const items=lecture.blocks.flatMap(b=>b.items);
 for(const term of ['сила трения','нормальная реакция','ускорение'])assert.ok(items.filter(i=>i.source?.includes(term)).length>=2,term);
 for(const kind of ['diagram','graph','note','quote'])assert.ok(items.some(i=>i.kind===kind),kind);
 assert.ok(items.some(i=>i.source?.startsWith('$$')));proof('First load automatically opens real lecture, duplicates, equation, diagram, graph, quote, private note');await shot('01-lecture-first');
 const hint=p.locator('#sd02-demo-help'),dialog=p.locator('#sd02-demo-guide');
 const dims=()=>p.locator('.ms-scroll').boundingBox();
 const before=await dims();await hint.click();await dialog.waitFor();assert.equal(await dialog.locator('li').count(),3);assert.deepEqual(await dims(),before);await shot('02-guide');await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.deepEqual(await dims(),before);proof('Guide opens/closes without geometry change');
 const title=ms('title');await title.fill('SD02 · Сохранённая правка');await title.press('Tab');
 await p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&materialSession.ackSeq===materialSession.editSeq);
 const edited=await p.evaluate(id=>materialStore('get',{id}),id);assert.equal(edited.doc.title,'SD02 · Сохранённая правка');
 await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);
 for(const {doc} of initial.filter(x=>x.doc.id!==id)){
  await row(doc.id).click();await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,doc.id);
  assert.equal(await p.evaluate(()=>materialSession.screen),'editor');await shot('03-'+doc.type);
  if(doc.type==='handwriting')await p.frameLocator('.ms-ink-frame').locator('#back').click();else await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);
 }
 proof('All five real types and open-return routes');
 await c.close();c=null;await start();await p.goto(url(demo));await ready();
 const cold=await records();assert.equal(cold.length,5);assert.deepEqual(cold.find(v=>v.doc.id===id),edited);proof('Cold process keeps edit; no duplicate or overwrite',{revision:edited.revision});
 await p.goto(url(ordinary));await p.locator('.global-bar [data-target=studio]:visible').click();await p.waitForFunction(()=>materialSession.ready);assert.equal((await records()).length,0);assert.equal(await p.locator('#sd02-demo-help').count(),0);proof('Ordinary same browser profile has empty Studio, no demo entry');
 await p.goto(url(demo));await ready();assert.deepEqual(await records(),cold);
 const dbs=await p.evaluate(async()=> (await qoDemoRawIDB.databases()).map(x=>x.name).sort());
 assert.ok(dbs.includes('qo-sd02-demo-v1:quantum-office-materials'));assert.ok(dbs.includes('quantum-office-materials'));proof('Distinct actual IDB namespaces',dbs);
 if(await p.evaluate(()=>materialSession.screen!=='catalog')){if(await p.evaluate(()=>materialSession.doc?.type==='handwriting'))await p.frameLocator('.ms-ink-frame').locator('#back').click();else await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);}
 const mini=row('sd02-material-mini');await mini.locator('..').locator('.ms-catalog-menu summary').click();p.once('dialog',d=>d.accept());await mini.locator('..').locator('[data-row-action=delete]').click();await p.waitForFunction(()=>!materialSession.busy&&materialSession.rows.length===4);
 const afterDelete=await records();assert.equal(afterDelete.length,4);await c.close();c=null;await start();await p.goto(url(demo));await ready();assert.deepEqual(await records(),afterDelete);proof('Explicit deletion survives restart; original seed not recreated');assert.deepEqual(out.errors,[]);assert.deepEqual(out.external,[]);console.log('SD02 DEMO PASS',out.checks.length);
 }catch(e){out.failure=e.stack;console.error(e);process.exitCode=1;try{await shot('FAIL')}catch{}}
 finally{if(c)await c.close();fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(out,null,2));}})();