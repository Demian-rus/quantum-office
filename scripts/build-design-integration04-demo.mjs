/* DI04 route menu: preserves normal Creative and isolated synthetic documents.
   A short hint belongs to the existing menu, never to a second modal. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2);
if(args.length!==5)throw Error('Usage: normal.html backup.json gallery-manifest.json output.html pair.qmaterial');
const output=resolve(args[3]),seed=join(dirname(output),'di04-seed-intermediate.html');
execFileSync(process.execPath,[fileURLToPath(new URL('./build-design-integration03-demo.mjs',import.meta.url)),...args.slice(0,3),seed,args[4]],{stdio:'inherit'});
let html=await fs.readFile(seed,'utf8');
function swap(before,after){if(!html.includes(before))throw Error('Missing DI04 demo contract: '+before.slice(0,120));html=html.replace(before,after);}
html=html.replaceAll('qo-design-integration03-demo-v1','qo-design-integration04-demo-v1').replaceAll('design-integration03-demo-seeded','design-integration04-demo-seeded').replaceAll('design-integration03-start-seen','design-integration04-start-seen').replaceAll('DI03 · ДЕМОНСТРАЦИЯ','DI04 · ДЕМОНСТРАЦИЯ').replaceAll('DESIGN INTEGRATION 03</title>','DESIGN INTEGRATION 04</title>').replaceAll('qo-di03-','qo-di04-').replaceAll('di03-filled-library','di04-filled-library').replaceAll('di03-illustration-seeded','di04-illustration-seeded').replaceAll('di03-fixture-','di04-fixture-');
swap("const routeSummary=el('summary','Демонстрационные маршруты')","const routeSummary=el('summary','Проверить оформление')");
swap("['illustrations','Банк иллюстраций']];","['illustrations','Банк иллюстраций'],['theme','Оформление · смена темы']];");
swap("for(const [key,name] of routeEntries){const opt=el('option',name);opt.value=key;routeSelect.append(opt);}",`
 const guideText={work:'Переключи «По ширине» и «Целая страница», затем измени ширину окна.',arrangement:'Открой размещение; проверь масштаб, подпись, номер и фокус.',ink:'Проверь «Клетка» и выбранный цвет пера, затем смени тему.',physics:'Проверь сетку, привязку, параметры и управление опытом.',writer:'Сравни верхний и нижний индексы и команды ленты.',sheet:'Сравни ленту, поля формул и выбранные состояния.',studio:'Проверь меню группы: расположение, перемещение и закрытие.',theme:'Выбери другую тему и масштаб Office; проверь читаемость.',stereo:'Выдели куб: поле и ƒx не должны соприкасаться.',library:'Вставь модель в решение, не теряя исходный лист.',list:'Проверь фильтры, выделение и массовые действия.',slides:'Выдели объект и проверь контекстную ленту.',photo:'Проверь кадрирование и возврат к холсту.',diagnostics:'Сравни редактор и режим ученика.',illustrations:'Проверь запись, поиск и повторное открытие.', 'studio-catalog':'Открой материал из настоящего каталога.'};
 const hint=el('p',null);hint.id='qo-di04-hint';hint.style.cssText='font-size:var(--qo-type-label);line-height:1.35;color:var(--qo-muted);margin:4px 0 8px;overflow-wrap:anywhere';
 routeSelect.setAttribute('aria-describedby',hint.id);
 for(const [key,name] of routeEntries){const opt=el('option',name);opt.value=key;routeSelect.append(opt);}
 routeSelect.value='work';
 const showHint=()=>{hint.textContent=guideText[routeSelect.value]||'';};routeSelect.addEventListener('change',showHint);showHint();
 `);
swap("routeBox.append(fill,routeSelect,row);","routeBox.append(fill,routeSelect,hint,row);");
swap("async function di02Open(key){","async function di02Open(key){if(key==='theme'){route('home');const trigger=await awaitUI(()=>document.querySelector('.qo-theme-toggle'));trigger.click();return;}");
await fs.writeFile(output,html,'utf8');
console.log('DI04 demo',Buffer.byteLength(html),'bytes; isolated, Creative Home first');
