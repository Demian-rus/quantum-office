/* DI03: reuse the checked synthetic offline seed but own a separate namespace.
 * No introductory modal. Home is the initial state, library initially empty. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2);
if(args.length!==5)throw Error('Usage: normal.html backup.json gallery-manifest.json output.html pair.qmaterial');
const output=resolve(args[3]),seed=join(dirname(output),'di03-seed-intermediate.html');
execFileSync(process.execPath,[fileURLToPath(new URL('./build-design-integration02-demo.mjs',import.meta.url)),...args.slice(0,3),seed,args[4]],{stdio:'inherit'});
let html=await fs.readFile(seed,'utf8');
function swap(before,after){if(!html.includes(before))throw Error('Missing DI03 demo contract: '+before.slice(0,140));html=html.replace(before,after);}
html=html.replaceAll('qo-design-integration02-demo-v1','qo-design-integration03-demo-v1').replaceAll('design-integration02-demo-seeded','design-integration03-demo-seeded').replaceAll('design-integration02-start-seen','design-integration03-start-seen').replaceAll('DI02 · ДЕМОНСТРАЦИЯ','DI03 · ДЕМОНСТРАЦИЯ').replaceAll('DESIGN INTEGRATION 02</title>','DESIGN INTEGRATION 03</title>').replaceAll('qo-di02-','qo-di03-').replaceAll('di02-illustration-seeded','di03-illustration-seeded').replaceAll('di02-fixture-','di03-fixture-');
swap("const row=el('div');row.style.cssText='display:flex;gap:8px;align-items:center';row.append(quick,hide);routeBox.append(routeSelect,row);host.append(routeBox);document.body.append(host);",`
 const fill=el('button','Заполнить библиотеку примерами','demo-secondary');fill.id='qo-di03-populate';fill.type='button';fill.style.cssText='display:block;width:100%;margin:7px 0';fill.onclick=()=>void di03Populate(fill).catch(e=>{fill.disabled=false;status(e.message,true);});
 const row=el('div');row.style.cssText='display:flex;gap:8px;align-items:center';row.append(quick,hide);routeBox.append(fill,routeSelect,row);host.append(routeBox);document.body.append(host);`);
swap("await di02Open('stereo');localStorage.setItem('design-integration03-start-seen','1');",`
   /* Creative is the normal Home, not replaced by a demo screen. */
   /* A fresh isolated profile already uses the normal light QX palette. */
   localStorage.setItem('design-integration03-start-seen','1');
 `);
swap("let raf=0;const visibility=()=>{host.hidden=page!=='home'||host.dataset.dismissed==='true';host.style.display=host.hidden?'none':'block';};",`
 async function di03Populate(button){
   if(localStorage.getItem('di03-filled-library'))return;
   if(d06Index.base.length&&!confirm('Добавить демонстрационные документы? Текущие черновики в изолированном DEMO могут быть заменены примерами.'))return;
   button.disabled=true;
   const samples=[['sheet',()=>workspace.books.some(x=>x.name==='Учебная группа')],['writer',()=>qoWriter.name==='Измеряем период'],['slides',()=>qoSlides.name==='Период колебаний'],['work',()=>qwDoc.title==='Движение и силы'],['diagnostics',()=>qoWriter.diagnostic?.title==='Период маятника']];
   for(const [key,ready] of samples){await di02Open(key);await awaitUI(ready);}
   // Real Studio and illustration store, not mock catalogue rows.
   await di02Open('studio-catalog');await di02Open('illustrations');
   localStorage.setItem('di03-filled-library','1');route('home');button.textContent='Примеры уже добавлены';routeBox.open=false;status('Изолированная библиотека заполнена учебными примерами.');
 }
 let raf=0;const visibility=()=>{host.hidden=page!=='home'||host.dataset.dismissed==='true';host.style.display=host.hidden?'none':'block';if(localStorage.getItem('di03-filled-library')){fill.disabled=true;fill.textContent='Примеры уже добавлены';}};`);
await fs.writeFile(output,html,'utf8');
console.log('DI03 demo',Buffer.byteLength(html),'bytes; isolated, Creative Home first');
