/* Validate the delivered DEMO via its actual visible toggle. Both isolated
 * namespaces survive changes, deletion and process restart. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const [demo,ordinary,dir]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0);
const out={hashes:Object.fromEntries([demo,ordinary].map(p=>[path.basename(p),createHash('sha256').update(fs.readFileSync(p)).digest('hex')])),checks:[],errors:[],external:[]};
let c,p;
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',url=f=>pathToFileURL(f).href;
const records=()=>p.evaluate(async()=>{const list=await materialStore('list');return (await Promise.all(list.map(r=>materialStore('get',{id:r.id})))).sort((a,b)=>a.doc.id.localeCompare(b.doc.id));});
const proof=(name,detail={})=>out.checks.push({name,detail});
const shot=name=>p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
const row=id=>p.locator('[data-material-id="'+id+'"]'),ms=k=>p.locator('#material-studio [data-ms="'+k+'"]');
const ready=(stress)=>p.waitForFunction(stress=>document.documentElement.dataset.qoSd01DemoReady==='true'&&materialSession.ready&&qoSd011Stress===stress,stress);
async function start(){c=await chromium.launchPersistentContext(path.join(dir,'synthetic-profile'),{headless:true,offline:true,serviceWorkers:'block',executablePath:edge,locale:'ru-RU',viewport:{width:1366,height:768}});p=c.pages()[0];p.setDefaultTimeout(20000);p.on('pageerror',e=>out.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});}
async function toggle(stress){await p.locator('#sd011-demo-toggle').click();await ready(stress);await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);assert.equal(await p.locator('#sd011-demo-toggle').isVisible(),true)}
const rename=async(id,title)=>{const r=row(id).locator('..');await r.locator('summary').click();p.once('dialog',d=>d.accept(title));await r.locator('[data-row-action=rename]').click();await p.waitForFunction(()=>materialSession.ready&&!materialSession.busy);assert.ok((await row(id).innerText()).includes(title))};
(async()=>{try{
 await start();await p.goto(url(demo));await ready(false);assert.equal((await records()).length,5);assert.equal(await row('sd01-material-lecture').count(),1);await shot('01-five');
 assert.deepEqual((await records()).map(v=>v.doc.type).sort(),['handwriting','lecture','mini','post','script']);proof('Five real editable native types');
 const hint=p.locator('#sd01-demo-help');await hint.click();assert.equal(await p.locator('#sd01-demo-guide li').count(),3);await p.keyboard.press('Escape');
 for(const {doc} of await records()){
  await row(doc.id).click();await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,doc.id);assert.equal(await p.locator('#sd011-demo-toggle').isVisible(),false);
  if(doc.type==='handwriting')await p.frameLocator('.ms-ink-frame').locator('#back').click();else await ms('to-catalog').click();
  await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);
 }
 proof('Five visible open-return routes; DEMO controls absent in editor');
 await rename('sd01-material-lecture','SD01.1: пять — сохранено');const five=await records();proof('Five namespace edited');
 await toggle(true);const stress=await records();assert.equal(stress.length,105);assert.ok(!stress.find(v=>v.doc.id==='sd01-material-lecture').doc.title.includes('пять — сохранено'));await shot('02-105');proof('Switch creates independent 105 genuine records, no previous edit copied');
 const last=row('sd011-extra-099');await last.scrollIntoViewIfNeeded();await last.click();await p.waitForFunction(()=>materialSession.doc?.id==='sd011-extra-099'&&!materialSession.busy);assert.equal(await p.locator('#sd011-demo-toggle').isVisible(),false);if(await p.locator('.ms-ink-frame').count())await p.frameLocator('.ms-ink-frame').locator('#back').click();else await ms('to-catalog').click();await p.waitForFunction(()=>materialSession.screen==='catalog'&&!materialSession.busy);proof('Stress extra record editable through actual route');
 await rename('sd011-extra-000','SD01.1: много — сохранено');
 const del=row('sd011-extra-001').locator('..');await del.locator('summary').click();p.once('dialog',d=>d.accept());await del.locator('[data-row-action=delete]').click();await p.waitForFunction(()=>materialSession.ready&&!materialSession.busy&&materialSession.rows.length===104);
 const stressEdited=await records();assert.equal(stressEdited.length,104);proof('Stress edit and explicit deletion recorded');
 await toggle(false);assert.deepEqual(await records(),five);await shot('03-five-return');proof('Five returns exactly unchanged');
 await toggle(true);assert.deepEqual(await records(),stressEdited);proof('Stress returns exactly; no deleted record resurrected');
 await c.close();c=null;await start();await p.goto(url(demo)+'#sd011-105');await ready(true);assert.deepEqual(await records(),stressEdited);await toggle(false);assert.deepEqual(await records(),five);proof('Both independent modes persist through actual cold Edge restart');
 const dbs=await p.evaluate(async()=> (await qoDemoRawIDB.databases()).map(x=>x.name).sort());assert.ok(dbs.includes('qo-sd011-demo-v1:quantum-office-materials'));assert.ok(dbs.includes('qo-sd011-demo-stress-v1:quantum-office-materials'));proof('Two separate actual database names',dbs);
 await p.goto(url(ordinary));await p.locator('.global-bar [data-target="studio"]').click();await p.waitForFunction(()=>materialSession.ready);assert.equal((await records()).length,0);assert.equal(await p.locator('#sd011-demo-toggle,#sd01-demo-help').count(),0);proof('Ordinary same profile empty and free of DEMO controls');
 assert.deepEqual(out.errors,[]);assert.deepEqual(out.external,[]);proof('No runtime JS errors or external requests');console.log('SD01.1 DEMO PASS',out.checks.length);
 }catch(e){out.failure=e.stack;console.error(e);process.exitCode=1;try{await shot('FAIL')}catch{}}
 finally{if(c)await c.close();fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(out,null,2));}})();
