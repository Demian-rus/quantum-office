/* Run against one or more genuine standalone home builds. Use a disposable HTTP or local file origin
 * and temporary Chromium profiles only. Never read or modify an installed Office DB. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const repo=path.resolve(__dirname,'..'),example=n=>JSON.parse(fs.readFileSync(path.join(repo,'content/author-kit/examples',n),'utf8'));
const base=Date.parse('2026-03-04T10:15:00Z');
const book=example('group.qbook').book;book.id='d06-qa-book';book.name='Реестр <b>тест</b>';book.updated=base-60_000;
const wr=example('period.qdoc');wr.name='Черновик текста';wr.updated=base+20_000;wr.diagnostic={...example('pendulum.qdiag'),title:'Текущая диагностика'};
const slides=example('period.qslides').presentation;slides.name='Слайды текущие';slides.updated=base-45_000;
const photo=example('pendulum.qstudio');photo.name='Опыт: фото';
const work=example('practice.qwork');work.title='Работа: маятник';
const diag={...example('pendulum.qdiag'),title:'Авторский шаблон',id:'d06-diag-template'};
const kv={'quantum-office.workspace.v3':{version:3,books:[book],active:book.id},'quantum-office.student-hub.source.v1':{bookId:book.id,sheetId:book.activeSheetId},'quantum-office-writer-v1':wr,'quantum-office-slides-v1':slides,'quantum-studio-task093':photo,'quantum-office.work-builder.v1':work,'quantum-office.diagnostic-templates.v1':[diag]};
const mat=JSON.parse(fs.readFileSync(path.join(repo,'demos/design05/01-motion.qmaterial'),'utf8'));mat.title='Оптика: практикум';mat.updatedAt=new Date(base-10_000).toISOString();
async function test(browser,file){
 const html=fs.readFileSync(file),server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html;charset=UTF-8'});res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=process.env.QO_HOME_TEST_FILE==='1'?require('node:url').pathToFileURL(file).href:'http://127.0.0.1:'+server.address().port,ctx=await browser.newContext({viewport:{width:1366,height:768},acceptDownloads:true});const p=await ctx.newPage();p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const ready=()=>p.waitForSelector('.d06-documents[data-d06-ready]',{state:'attached'}),goHome=async()=>{await p.evaluate(()=>route('home'));await ready();};
 const search=p.locator('.d06-search input'),hit=async(q)=>{await search.fill(q);return p.locator('.d06-doc-row .d06-doc-open').first();};
 const txt=async(s)=>p.locator(s).innerText();
 try{
  await p.goto(url);await ready();assert.equal(await p.locator('.d06-doc-row').count(),0,'empty catalog');assert.equal(await p.locator('.d06-resume button').count(),0,'no fictional resume');
  await p.evaluate(async({dict,material})=>{for(const [k,v] of Object.entries(dict))localStorage.setItem(k,JSON.stringify(v));await materialStore('put',{id:material.id,doc:material,revision:0});
    const ill=qoIllustrationDocument('graph',qwGraphDefault(),{title:'Парабола на сетке'});await materialStore('put',{id:ill.id,doc:ill,revision:0});
  },{dict:kv,material:mat});await p.reload();await ready();
  const snapshots=()=>p.evaluate(async()=>({locals:Object.fromEntries(Object.keys(localStorage).filter(k=>['quantum-office.workspace.v3','quantum-office-writer-v1','quantum-office-slides-v1','quantum-studio-task093','quantum-office.work-builder.v1'].includes(k)).map(k=>[k,localStorage.getItem(k)])),catalog:await materialStore('list',{scope:'all'})}));
  const snap=await snapshots();const titles=[book.name,wr.name,wr.diagnostic.title,slides.name,photo.name,work.title,diag.title,mat.title,'Парабола на сетке'];
  for(const name of titles){await search.fill(name);assert.equal(await p.locator('.d06-doc-row').count(),1,name);assert.equal(await txt('.d06-doc-title'),name);}
  await search.fill('qmaterial');assert.equal(await txt('.d06-doc-title'),mat.title);
  await search.fill('NONEXISTENT');assert.match(await txt('.d06-doc-empty'),/не найдено/i);await search.fill('');assert.equal(await p.locator('.d06-doc-row').count(),await p.evaluate(()=>Number(document.querySelector('.d06-documents').closest('[data-d06-initial-limit]')?.dataset.d06InitialLimit)||6));
  await p.locator('[data-d06-more]').evaluate(e=>e.click());assert.equal(await p.locator('.d06-doc-row').count(),titles.length);
  assert.equal(await p.locator('.d06-doc-title b').count(),0,'escaped record name');assert.deepEqual(await snapshots(),snap,'home/filter/paging did not modify any document');
  assert.match(await p.locator('.d06-backup-scope').textContent(),/QMCATALOG/);assert.match(await p.locator('[data-d06-project-current]').textContent(),/Реестр/);
  const routeNow=()=>p.evaluate(()=>page);const action=async(q)=>{const b=await hit(q);await b.evaluate(el=>el.click());};
  await action(wr.name);assert.equal(await routeNow(),'writer');await goHome();assert.match(await p.locator('.d06-resume').textContent(),/Черновик текста/);
  await action(slides.name);assert.equal(await routeNow(),'slides');await goHome();assert.match(await p.locator('.d06-resume').textContent(),/Слайды текущие/);
  await action(photo.name);assert.equal(await routeNow(),'photo');await goHome();assert.match(await p.locator('.d06-resume').textContent(),/Опыт: фото/);
  await action(work.title);assert.equal(await routeNow(),'work');await goHome();
  await action(diag.title);await p.waitForFunction(()=>page==='diagnostics'&&qdLibraryPreviewData?.id==='d06-diag-template');assert.equal(await p.evaluate(()=>qdWorkingDoc().title),wr.diagnostic.title);await goHome();
  await action(mat.title);await p.waitForFunction(id=>page==='studio'&&materialSession.doc?.id===id&&materialSession.screen==='editor',mat.id);await goHome();assert.match(await p.locator('.d06-resume').textContent(),/Оптика: практикум/);
  await action('Парабола на сетке');await p.waitForFunction(()=>page==='illustrations'&&!!document.querySelector('[data-qw-action="visual-cancel"]'));await p.locator('[data-qw-action="visual-cancel"]').click();await goHome();
  await p.locator('[data-d06-teaching]').evaluate(el=>el.click());await p.waitForFunction(()=>page==='studio'&&document.querySelector('details[data-q5-lessons]')?.open);
  assert.equal(await p.locator('[data-q5-lesson]').count(),3);await goHome();assert.equal((await snapshots()).catalog.filter(r=>r.type!=='illustration').length,snap.catalog.filter(r=>r.type!=='illustration').length,'viewing teaching shelf did not seed materials');
  assert.deepEqual(errors,[],'no browser exceptions');console.log(path.basename(path.dirname(file))+': PASS empty + nine real types; search/expand, no injected HTML, original docs unchanged by home, linked project, scope, six resume/editor routes, diagnostic preview, actual Studio template shelf.');
 }finally{await ctx.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}
(async()=>{if(!process.argv[2])throw Error('Usage: node tests/design06-home-functional.cjs path/to/Quantum-Office.html [...]');const browser=await chromium.launch({headless:true,...(process.env.QO_CHROME_BIN?{executablePath:process.env.QO_CHROME_BIN}:{})});try{for(const file of process.argv.slice(2))await test(browser,path.resolve(file));}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});