/* DI05 live routes; use DI04's verified isolated synthetic bank. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2);
if(args.length!==5)throw Error('Usage: normal.html backup.json gallery-manifest.json output.html pair.qmaterial');
const output=resolve(args[3]),seed=join(dirname(output),'di05-seed-intermediate.html');
execFileSync(process.execPath,[fileURLToPath(new URL('./build-design-integration04-demo.mjs',import.meta.url)),...args.slice(0,3),seed,args[4]],{stdio:'inherit'});
let html=await fs.readFile(seed,'utf8');
function swap(before,after){if(!html.includes(before))throw Error('Missing DI05 demo contract: '+before.slice(0,120));html=html.replace(before,after);}
html=html.replaceAll('qo-design-integration04-demo-v1','qo-design-integration05-demo-v1').replaceAll('design-integration04-demo-seeded','design-integration05-demo-seeded').replaceAll('design-integration04-start-seen','design-integration05-start-seen').replaceAll('DI04 · ДЕМОНСТРАЦИЯ','DI05 · ДЕМОНСТРАЦИЯ').replaceAll('DESIGN INTEGRATION 04</title>','DESIGN INTEGRATION 05</title>').replaceAll('qo-di04-','qo-di05-').replaceAll('di04-filled-library','di05-filled-library').replaceAll('di04-illustration-seeded','di05-illustration-seeded').replaceAll('di04-fixture-','di05-fixture-');
swap("const routeEntries=[", "const routeEntries=[['ink12','№12 · Рукописное решение'],['templates','Studio · Учебные шаблоны'],['bank12','Банк · Карточка №12'],['writer-layout','Тексты · Подписи параметров'],['sheet-help','Таблицы · Справка'],['sheet-border','Таблицы · Меню границ'],['photo-drawing','Фото · Рисование'],");
swap("const guideText={","const guideText={ink12:'Наклонная плоскость: лист, панели, масштаб и научный атлас.',templates:'Полка до создания урока: три независимых учебных шаблона.',bank12:'Реестр и карточка задания №12; решение открывается отдельной командой.', 'writer-layout':'Видимые подписи отступов и колонтитулов.', 'sheet-help':'Tab остаётся в справке, а Escape возвращает фокус.', 'sheet-border':'Клавиши стрелок и Escape работают в меню границ.', 'photo-drawing':'Подписи инструментов и размер кисти читаются целиком.',");
swap("routeSelect.value='work';","routeSelect.value='ink12';");
swap("async function di02Open(key){","async function di02Open(key){if(key==='writer-layout'){await di02Open('writer');(await awaitUI(()=>document.querySelector('#qo-writer-tab-layout'))).click();return;}if(key==='sheet-help'||key==='sheet-border'){await di02Open('sheet');(await awaitUI(()=>document.querySelector(key==='sheet-help'?'[data-action=help-open]':'[data-action=border-menu]'))).click();return;}if(key==='photo-drawing'){await di02Open('photo');(await awaitUI(()=>document.querySelector('.qs-rail-btn[data-panel=drawing]'))).click();return;}if(key==='ink12'){await open('sci04-demo-12','ink');return;}if(key==='bank12'){route('bank');const row=await awaitUI(()=>document.querySelector('[data-bank-view=\"sci04-demo-12\"]'));row.click();row.scrollIntoView({block:'nearest'});return;}if(key==='templates'){route('studio');const shelf=await awaitUI(()=>document.querySelector('.ms-teaching-examples'));shelf.open=true;return;}");
swap("localStorage.setItem('design-integration05-start-seen','1');","await di02Open('theme');localStorage.setItem('design-integration05-start-seen','1');");
await fs.writeFile(output,html,'utf8');
console.log('DI05 DEMO',Buffer.byteLength(html),'bytes; isolated, Appearance over Creative');
