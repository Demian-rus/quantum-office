/* Supplemental real UI and file round-trip. All data is generated in disposable Edge contexts.
 * Usage: node tests/sd01-catalog-files.cjs ordinary.html NEW_EVIDENCE_DIRECTORY. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const [file,output]=process.argv.slice(2,4).map(x=>path.resolve(x)),hash=x=>createHash('sha256').update(x).digest('hex');
fs.mkdirSync(output,{recursive:true});assert.equal(fs.readdirSync(output).length,0,'Choose empty evidence directory');
const out={hash:hash(fs.readFileSync(file)),checks:[],details:{},errors:[],external:[]};
function check(name,value){out.checks.push({name,pass:!!value});assert.ok(value,name)}
const shot=(p,n)=>p.screenshot({path:path.join(output,n+'.png'),animations:'disabled'}),MS=(p,k)=>p.locator('[data-ms="'+k+'"]');
const idle=p=>p.waitForFunction(()=>materialSession.ready&&!materialSession.busy&&!materialSession.pending);
const count=p=>p.evaluate(async()=>(await materialStore('list')).length);
function scrub(x){return JSON.parse(JSON.stringify(x,(k,v)=>['id','updatedAt','createdAt','lastEditedAt'].includes(k)?undefined:v))}
(async()=>{let b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
out.browser=b.version();
try{let confirm=true,log=[];const fresh=async()=>{const c=await b.newContext({viewport:{width:1366,height:768},offline:true,serviceWorkers:'block',acceptDownloads:true});const p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>out.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});
p.on('dialog',async d=>{log.push({type:d.type(),text:d.message()});if(d.type()==='confirm'&&!confirm)await d.dismiss();else await d.accept(d.type()==='prompt'?'Испытательная папка':undefined)});
await p.goto(pathToFileURL(file).href);await p.locator('.global-bar [data-target="studio"]').click();await MS(p,'list').waitFor();await idle(p);return p};
let p=await fresh(),newBtn=MS(p,'new'),dlg=p.getByRole('dialog',{name:'Новый материал',exact:true});const catalog=async p=>{await MS(p,'to-catalog').click();await MS(p,'list').waitFor();await idle(p)};
const download=async(p,button,dest)=>{const wait=p.waitForEvent('download');await button.click();const dl=await wait;await dl.saveAs(dest);assert.ok(fs.statSync(dest).size>0);await idle(p);return JSON.parse(fs.readFileSync(dest,'utf8'))};
for(const route of ['Escape','X','Отмена']){await newBtn.click();await dlg.waitFor();check('Named native dialog, '+route,await dlg.evaluate(e=>e.matches('dialog:modal')));
const nr=await dlg.getByLabel('Тип материала').evaluate(e=>e.options.length);check('Five visible material choices, '+route,nr===5);
await dlg.getByLabel('Название',{exact:true}).fill('Не сохранять');await dlg.getByLabel('Тип материала').selectOption('post');check('Custom title not overwritten by type change, '+route,await MS(p,'new-title').inputValue()==='Не сохранять');
for(const key of ['Tab','Shift+Tab']){await p.keyboard.press(key);check(key+' routes within form '+route,await dlg.evaluate(d=>d.contains(document.activeElement)))}
if(route==='Escape')await p.keyboard.press('Escape');else await dlg.getByRole('button',{name:route==='X'?'Закрыть':route,exact:true}).click();
await dlg.waitFor({state:'detached'});check('Close restores opener and writes nothing, '+route,await newBtn.evaluate(e=>e===document.activeElement)&&(await count(p))===0)}
await newBtn.click();await MS(p,'newtype').selectOption('mini');await MS(p,'new-title').fill('   ');await MS(p,'create').click();await MS(p,'to-catalog').waitFor();await idle(p);check('Empty name gives nonempty default; one durable record',await p.evaluate(()=>materialSession.doc.title===MATERIAL_TYPES.mini)&&(await count(p))===1);await catalog(p);
const keys=['motion','roots','battery'],grades=['9–10','9–10','10–11'];let docs=[];
for(let i=0;i<keys.length;i++){const key=keys[i],shelf=p.locator('[data-q5-lessons]');if(!await shelf.evaluate(e=>e.open))await shelf.locator('summary').click();const btn=p.locator('[data-q5-lesson="'+key+'"]');
const exemplar=await p.evaluate(k=>qoDesign05TeachingMaterial(k),key);
check(key+' subject and grade visible', (await btn.innerText()).includes(grades[i]));
check(key+' thumb contains native science shapes', await btn.locator('.qo-sample-art svg :is(path,line,polyline,rect)').count()>0);
const before=await count(p);await btn.click();await MS(p,'to-catalog').waitFor();await idle(p);const saved=await p.evaluate(()=>materialSession.doc);
check(key+' exact template content cloned into separate document',JSON.stringify(scrub(saved))===JSON.stringify(scrub(exemplar))&&saved.id!==exemplar.id&&(await count(p))===before+1);
const title=MS(p,'title');await title.fill('Испытательная копия «'+saved.title+'»');await title.press('Tab');await catalog(p);check(key+' editing copy leaves exemplar unchanged',JSON.stringify(scrub(await p.evaluate(k=>qoDesign05TeachingMaterial(k),key)))===JSON.stringify(scrub(exemplar)));
const resume=MS(p,'resume-material');check(key+' continuation named after valid record',await resume.isVisible()&&(await resume.getAttribute('title')).includes(saved.title));await resume.click();await idle(p);check(key+' continuation opens exact ID',await p.evaluate(id=>materialSession.doc.id===id,saved.id));
const f=path.join(output,'sample-'+key+'.qmaterial');const d=await download(p,MS(p,'export'),f);check(key+' QMATERIAL export is the durable edited document',d.id===saved.id&&d.title==='Испытательная копия «'+saved.title+'»');docs.push(d);
await catalog(p)}
await p.getByRole('button',{name:'Создать папку',exact:true}).click();await idle(p);const first=p.locator('[data-material-id="'+docs[0].id+'"]').locator('..');
await first.locator('[data-row-action=favorite]').click();await idle(p);await first.locator('summary').click();await first.locator('[data-row-action=move]').click();
const move=p.getByRole('dialog');await move.getByRole('button',{name:'Отмена',exact:true}).click();await move.waitFor({state:'detached'});check('Move cancel preserves location',await p.evaluate(id=>!materialSession.directory.data.links.find(l=>l.id===id)?.folder,docs[0].id));
const deep=path.join(output,'вложенный тестовый путь с пробелами','оригинальные материалы','каталог с длинным именем','контрольный файл — физика и математика');
fs.mkdirSync(deep,{recursive:true});const qm=path.join(deep,'Длинный путь № 1.qmaterial');fs.copyFileSync(path.join(output,'sample-motion.qmaterial'),qm);
await MS(p,'archive').click();const af=path.join(output,'synthetic.qmcatalog'),arc=await download(p,MS(p,'backup'),af);
check('Archive retains four documents, independent folder and favorite',arc.documents.length===4&&arc.directory.folders.length===1&&arc.directory.links.some(l=>l.id===docs[0].id&&l.favorite));
p=await fresh();confirm=false;const openInput=async(p,k,fspec)=>{const w=p.waitForEvent('filechooser');await MS(p,k).click();await(await w).setFiles(fspec);await idle(p)};
await openInput(p,'open',qm);await MS(p,'to-catalog').waitFor();check('QMATERIAL chosen through Open, long path, cold session: exact data',JSON.stringify(await p.evaluate(()=>materialSession.doc))===JSON.stringify(docs[0]));await catalog(p);
const restore=async()=>{await MS(p,'archive').click();await openInput(p,'restore',af)};
await restore();check('Cancel restore leaves cold catalog intact',(await count(p))===1);confirm=true;await restore();check('Confirmed archive restore yields four matched records',(await count(p))===4);
const got=await p.evaluate(()=>materialStore('snapshot',{withDirectory:true,scope:'studio'}));check('Full restored document set equals archive',arc.documents.every(d=>JSON.stringify(got.documents.find(x=>x.id===d.id))===JSON.stringify(d)));
check('Folder restored',got.directory.data.folders.some(f=>f.id===arc.directory.folders[0].id));out.details.verifiedArchiveSha=hash(fs.readFileSync(af));
if(!await MS(p,'list').isVisible())await catalog(p);
await openInput(p,'open',{name:'синтаксическая ошибка.qmaterial',mimeType:'application/json',buffer:Buffer.from('{"')});
check('Invalid JSON: Russian error, no data change',await p.evaluate(()=>materialSession.error.includes('корректный JSON'))&&(await count(p))===4);await shot(p,'06-error-with-intact-records');
out.details.browserDialogs=log;check('No application errors or network attempts',!out.errors.length&&!out.external.length);
}finally{await b.close();fs.writeFileSync(path.join(output,'file-checks.json'),JSON.stringify(out,null,2));console.log(JSON.stringify(out.checks));}})().catch(e=>{console.error(e);process.exitCode=1});
