
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const artifact=path.resolve(process.argv[2]),dir=path.resolve(process.argv[3]);
fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0,'Choose empty evidence directory');
const out={sha256:crypto.createHash('sha256').update(fs.readFileSync(artifact)).digest('hex'),checks:[],errors:[],network:[],dialogs:[],screenshots:[]};
let c,p;
(async()=>{try{
 c=await chromium.launchPersistentContext(path.join(dir,'profile'),{headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',viewport:{width:1366,height:768},acceptDownloads:true,offline:true,serviceWorkers:'block',locale:'ru-RU'});
 p=c.pages()[0];p.setDefaultTimeout(10000);p.on('pageerror',e=>out.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.network.push(r.url())});p.on('dialog',d=>{out.dialogs.push({type:d.type(),text:d.message()});void d.accept()});
 await p.goto(pathToFileURL(artifact).href);
 await p.waitForFunction(()=>document.documentElement.dataset.qoDemoReady==='true');
 await p.evaluate(()=>{globalThis.localStorage.setItem('quantum-office.wf01-sentinel','do not touch');globalThis.sessionStorage.setItem('wf01-session-sentinel','do not touch')});
 const shot=async n=>{await p.screenshot({path:path.join(dir,n+'.png'),animations:'disabled'});out.screenshots.push(n+'.png')};
 const home=async()=>{await p.locator('[data-action=route][data-target=home]:visible').first().click();await p.locator('#wf01-demo-panel').waitFor()};
 const run=key=>p.locator('[data-wf01-route="'+key+'"]').click();
 for(const [w,h] of [[1024,768],[1366,768],[1440,900],[2047,746]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(100);assert.equal(await p.locator('#wf01-demo-panel button[data-wf01-route]').count(),7);await shot('home-'+w);}
 assert.equal(await p.locator('#wf01-demo-panel').getAttribute('open'),null);await p.locator('#wf01-demo-panel summary').click();assert.notEqual(await p.locator('#wf01-demo-panel').getAttribute('open'),null);out.checks.push('Compact demo panel toggles');await shot('home-expanded');
 await p.setViewportSize({width:1366,height:768});
 await run('sheets');await p.waitForFunction(()=>page==='sheet'&&book()?.name==='WF01 · Точность измерений');await shot('01-sheets');out.checks.push('Actual QBOOK import');
 await home();await run('work');await p.waitForFunction(()=>page==='work'&&qwDoc?.title==='Движение и силы');await shot('02-work');out.checks.push('Actual QWORK import');
 await home();await run('ink');await p.waitForFunction(()=>page==='studio'&&materialSession.doc?.type==='handwriting'&&materialSession.screen==='editor');await p.waitForFunction(()=>document.querySelector('.ms-ink-frame')?.studioInk?.release);await shot('03-handwriting');out.checks.push('Actual QMATERIAL editor');
 await home();await run('illustrations');await p.waitForFunction(()=>page==='illustrations');await shot('04-illustrations');out.checks.push('Actual illustration library');
 await home();await run('diag');await p.waitForFunction(()=>qoWriter.diagnostic?.title==='Период маятника');await shot('05-diagnostic');out.checks.push('Actual QDIAG import');
 await home();await run('photo');await p.waitForFunction(()=>page==='photo');await shot('06-photo');out.checks.push('Actual Photo');
 await home();const downloaded=p.waitForEvent('download');await p.locator('.wf01-demo-download').click();const dl=await downloaded;await dl.saveAs(path.join(dir,'export-example.qbackup'));assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'export-example.qbackup'),'utf8')).format,'quantum-office-backup-v3');out.checks.push('Actual synthetic archive download');
 await run('backup');await p.locator('[data-office-editors]').waitFor();await shot('07-restore');out.checks.push('Actual QBACKUP review, no replacement');
 const keys=await p.evaluate(async()=>({local:Object.keys(globalThis.localStorage),session:Object.keys(globalThis.sessionStorage),dbs:(await globalThis.indexedDB.databases()).map(x=>x.name),localSentinel:globalThis.localStorage.getItem('quantum-office.wf01-sentinel'),sessionSentinel:globalThis.sessionStorage.getItem('wf01-session-sentinel')}));
 out.storage=keys;assert.equal(keys.localSentinel,'do not touch');assert.equal(keys.sessionSentinel,'do not touch');assert.ok(keys.local.every(x=>x.startsWith('qo-wf01-demo-v1:')||x==='quantum-office.wf01-sentinel'));assert.ok(keys.session.every(x=>x.startsWith('qo-wf01-demo-v1:')||x==='wf01-session-sentinel'));assert.ok(keys.dbs.length&&keys.dbs.every(x=>x.startsWith('qo-wf01-demo-v1:')));out.checks.push('Independent storage namespace');
 assert.deepEqual(out.errors,[]);assert.deepEqual(out.network,[]);out.pass=true;
}catch(e){out.failed=String(e.stack);process.exitCode=1;}finally{if(c)await c.close();fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(out,null,2));console.log(JSON.stringify({pass:!!out.pass,checks:out.checks,failed:out.failed,errors:out.errors,network:out.network}));}})();
