/* DI02 is a real Office demo, not a guided mock-up.
 * Reuse the checked synthetic seed but isolate this stage from ALL previous profiles.
 * Routes live only on Home; no introductory modal or separate guide. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2);
if(args.length!==5)throw Error('Usage: normal.html backup.json gallery-manifest.json output.html pair.qmaterial');
const output=resolve(args[3]),seed=join(dirname(output),'di02-seed-intermediate.html');
execFileSync(process.execPath,[fileURLToPath(new URL('./build-design-integration01-demo.mjs',import.meta.url)),...args.slice(0,3),seed,args[4]],{stdio:'inherit'});
let html=await fs.readFile(seed,'utf8');
function swap(before,after){if(!html.includes(before))throw Error('Missing DI02 demo contract: '+before.slice(0,120));html=html.replace(before,after);}
html=html.replaceAll('qo-design-integration01-demo-v1','qo-design-integration02-demo-v1').replaceAll('design-integration01-demo-seeded','design-integration02-demo-seeded').replaceAll('design-integration01-start-seen','design-integration02-start-seen').replaceAll('DESIGN INTEGRATION 01 · РАБОЧАЯ СРЕДА','DI02 · ДЕМОНСТРАЦИЯ').replaceAll('DESIGN INTEGRATION 01</title>','DESIGN INTEGRATION 02</title>');
swap("host.append(label,msg,tryBtn,button,gal);document.body.append(host);",`
 host.style.cssText='position:fixed;right:18px;bottom:18px;z-index:6000;max-width:min(360px,calc(100vw - 36px));padding:8px 10px;border:1px solid var(--qo-border-strong);background:var(--qo-surface);color:var(--qo-text);border-radius:6px;font:var(--qo-type-body)/1.35 var(--qo-font-ui)';
 const routeBox=el('details');routeBox.id='qo-di02-shortcuts';const routeSummary=el('summary','Демонстрационные маршруты');routeSummary.style.cursor='pointer';routeBox.append(routeSummary);
 const routeSelect=el('select');routeSelect.id='qo-di02-route';routeSelect.setAttribute('aria-label','Рабочее пространство для проверки');routeSelect.style.cssText='display:block;width:100%;margin:8px 0';
 const routeEntries=[['stereo','Куб · свойства выбранного объекта'],['ink','Рукописное решение'],['library','Научный атлас'],['physics','Физический опыт'],['arrangement','Две иллюстрации в банке'],['studio','Studio · материал'],['studio-catalog','Studio · каталог'],['list','Банк заданий'],['sheet','Таблицы'],['writer','Тексты'],['slides','Презентации'],['photo','Фото'],['work','Конструктор'],['diagnostics','Диагностики'],['illustrations','Банк иллюстраций']];
 for(const [key,name] of routeEntries){const opt=el('option',name);opt.value=key;routeSelect.append(opt);}
 const quick=el('button','Открыть','demo-primary');quick.id='qo-di02-open';quick.type='button';quick.onclick=()=>{const key=routeSelect.value;routeBox.open=false;void di02Open(key).catch(e=>status(e.message,true));};
 const hide=el('button','Скрыть','demo-secondary');hide.type='button';hide.id='qo-di02-hide';hide.onclick=()=>{host.dataset.dismissed='true';host.hidden=true;host.style.display='none';};
 const row=el('div');row.style.cssText='display:flex;gap:8px;align-items:center';row.append(quick,hide);routeBox.append(routeSelect,row);host.append(routeBox);document.body.append(host);`);
swap("let raf=0;const visibility=()=>{host.hidden=page!=='home';host.style.display=host.hidden?'none':'grid';};",`
 async function di02SelectCube(){
  const d=await awaitUI(()=>document.querySelector('dialog.qw-visual-diagram[open]'));
  const list=await awaitUI(()=>d.querySelector('.qw-objects-section'));
  const wasOpen=list.open;list.open=true;
  const cube=await awaitUI(()=>list.querySelector('[data-object-select="0"]'));
  if(!/Куб/i.test(cube.textContent))throw Error('В задаче 37 не найден куб');
  cube.click();
  const field=await awaitUI(()=>d.querySelector('#qw-object-label'));
  if(!wasOpen)list.open=false;
  d.querySelector('#qw-visual-properties')?.scrollTo(0,0);
  return field;
 }
 async function di02Open(key){
  if(['sheet','writer','slides','photo','work','diagnostics','illustrations'].includes(key)){route(key);return;}
  const item=items.find(x=>x.scenario===(key==='ink'?'library':key));
  await open(item?.id||key,key);
  if(key==='stereo')await di02SelectCube();
 }
 let raf=0;const visibility=()=>{host.hidden=page!=='home'||host.dataset.dismissed==='true';host.style.display=host.hidden?'none':'block';};`);
swap("if(page==='home'&&!localStorage.getItem('design-integration02-start-seen')){localStorage.setItem('design-integration02-start-seen','1');tryDialog.showModal();}document.documentElement.dataset.qoDemoReady='true';if(page==='bank')await qwBank();",`
 if(page==='bank')await qwBank();
 if(page==='home'&&!localStorage.getItem('design-integration02-start-seen')){
   await di02Open('stereo');localStorage.setItem('design-integration02-start-seen','1');
 }
 document.documentElement.dataset.qoDemoReady='true';`);
const directory=resolve(fileURLToPath(new URL('../content/author-kit/examples/',import.meta.url)));
const fixtureNames={sheet:['group.qbook','file-picker'],writer:['period.qdoc','qo-writer-file'],slides:['period.qslides','qo-slide-import-picker'],work:['practice.qwork','qw-file'],diagnostics:['pendulum.qdiag','qo-diag-file']};
const di02Fixtures={};
for(const [key,[name,input]] of Object.entries(fixtureNames)){di02Fixtures[key]={name,input,mime:'application/json',bytes:(await fs.readFile(join(directory,name))).toString('base64')};}
const pair=JSON.parse(await fs.readFile(resolve(args[4]),'utf8'));
di02Fixtures.photo={name:'diffraction-demo.png',input:'qo-photo-file',mime:'image/png',bytes:pair.blocks[0].items.find(o=>o.kind==='image').data.split(',')[1]};
swap('async function di02Open(key){','const di02Fixtures='+JSON.stringify(di02Fixtures)+';\nasync function di02Open(key){');
swap("if(['sheet','writer','slides','photo','work','diagnostics','illustrations'].includes(key)){route(key);return;}",`
   if(key==='illustrations'){
     if(!localStorage.getItem('di02-illustration-seeded')){
       await qoIllustrationCaptureDocuments([qoIllustrationDocument('graph',qwGraphDefault(),{title:'Скорость тележки',topic:'Кинематика',tags:['DEMO']})]);
       localStorage.setItem('di02-illustration-seeded','1');
     }
     route(key);return;
   }
   if(di02Fixtures[key]){
     route(key);
     if(!localStorage.getItem('di02-fixture-'+key)){
       const f=di02Fixtures[key],input=await awaitUI(()=>document.getElementById(f.input));
       const bytes=Uint8Array.from(atob(f.bytes),x=>x.charCodeAt(0)),dt=new DataTransfer();
       dt.items.add(new File([bytes],f.name,{type:f.mime}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
       localStorage.setItem('di02-fixture-'+key,'1');
     }return;
   }`);

await fs.writeFile(output,html,'utf8');
console.log('DI02 demo',Buffer.byteLength(html),'bytes; isolated, cube route first');
