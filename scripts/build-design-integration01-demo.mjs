/* Design Integration 01: reuse the checked UI01 offline seed and isolate the new demonstration. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2);
if(args.length!==5) throw Error('Usage: normal.html backup.json gallery-manifest.json output.html pair.qmaterial');
const output=resolve(args[3]);
const intermediate=join(dirname(output),'di01-seed-intermediate.html');
execFileSync(process.execPath,[fileURLToPath(new URL('./build-global-ui01-demo.mjs',import.meta.url)),...args.slice(0,3),intermediate,args[4]],{stdio:'inherit'});
let html=await fs.readFile(intermediate,'utf8');
function swap(before,after){if(!html.includes(before))throw Error('Missing demo contract: '+before.slice(0,100));html=html.replace(before,after);}
html=html.replaceAll('qo-global-ui01-demo-v1','qo-design-integration01-demo-v1').replaceAll('global-ui01-demo-seeded','design-integration01-demo-seeded').replaceAll('global-ui01-start-seen','design-integration01-start-seen').replaceAll('SCIENTIFIC GLOBAL UI QUALITY 01 · VISUAL QUALITY','DESIGN INTEGRATION 01 · РАБОЧАЯ СРЕДА').replaceAll('SCIENTIFIC GLOBAL UI QUALITY 01 — VISUAL QUALITY','DESIGN INTEGRATION 01');
swap('VISUAL QUALITY / ЛИЧНАЯ ПРИЁМКА','DESIGN INTEGRATION / ЛИЧНАЯ ПРИЁМКА');
 swap('Шесть коротких путей к исправленным интерфейсам. Сравни размер, выравнивание и отсутствие наложений.','Восемь прямых маршрутов по рабочим пространствам. Оцени порядок команд, логику групп, композицию и долю рабочего полотна.');
swap("if(scenario==='list'){route('bank');return;}","if(scenario==='list'){route('bank');return;}\n  if(scenario==='studio-catalog'){route('studio');await awaitUI(()=>materialSession.ready&&!materialSession.busy&&materialRoot());await materialAction(async()=>{const found=await materialStore('get',{id:QO_UI_PAIR.id});if(found)await materialOpen(QO_UI_PAIR.id);else await materialAdd(await materialCheckImages(materialValidate(structuredClone(QO_UI_PAIR))),true);materialSession.rows=await materialStore('list');materialSession.directory=await materialStore('directory');materialSession.screen='catalog';});await awaitUI(()=>document.querySelector('[data-material-id]'));return;}");
swap("if(scenario==='library'){const atlas=", "if(scenario==='ink')return;\n  if(scenario==='library'){const atlas=");
swap("  ['library','01','Научный атлас прямо в решении'", "  ['ink','00','Рукописное решение','Перо, выделение и построения; посмотри, как организован лист и его свойства.','Частые инструменты сразу доступны; лист главный.'],\n  ['library','01','Научный атлас прямо в решении'");
swap("  ['list','06','Списки и панели банка'", "  ['studio-catalog','05A','Рабочий каталог Studio','Найди демонстрационную работу и открой её; оцени отделение библиотеки от редактора.','Реестр и действия не конкурируют с содержимым.'],\n  ['list','06','Списки и панели банка'");
swap("items.find(x=>x.scenario===key)||(['studio','list'].includes(key)","items.find(x=>x.scenario===(key==='ink'?'library':key))||(['studio','studio-catalog','list'].includes(key)");
swap("Чекбокс плоского сечения","Пространственная геометрия");
swap("Ряд и карусель в Studio","Рабочий редактор Studio");
swap("Профессиональная панель опыта","Физическая лаборатория");
swap("Списки и панели банка","Банк заданий · рабочий реестр");
swap("document.head.append(styles);","styles.textContent+='#qo-demo-try{width:min(1180px,96vw);padding:20px;border-radius:8px}#qo-demo-try .demo-try-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}#qo-demo-try .demo-try-card{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:eyebrow;min-height:0;border:0;border-top:1px solid var(--qo-border);border-radius:0;padding:10px 0;gap:4px 12px;align-content:start}#qo-demo-try .demo-try-card small,#qo-demo-try .demo-try-card strong,#qo-demo-try .demo-try-card p{grid-column:1}#qo-demo-try .demo-try-card strong{font-size:15px}#qo-demo-try p{font-size:12px}#qo-demo-try .demo-expected{grid-column:1/-1;padding:2px 6px;font-size:11px;background:transparent;border-left:1px solid var(--qo-border)}#qo-demo-try .demo-try-card button{grid-column:2;grid-row:1/4;align-self:center;margin:0;padding:6px 10px;min-height:30px;font-weight:600;background:var(--qo-surface);color:var(--qo-accent);border:1px solid var(--qo-accent-border);white-space:nowrap}#qo-demo-try .demo-try-card button:hover{background:var(--qo-accent-soft)}@media(max-width:850px){#qo-demo-try .demo-try-grid{grid-template-columns:minmax(0,1fr)}}'; document.head.append(styles);");
await fs.writeFile(output,html,'utf8');
console.log('Design integration demo',Buffer.byteLength(html), 'bytes');
