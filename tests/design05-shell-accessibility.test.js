import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),css=readFileSync(new URL('../src/styles/design-accessibility.css',import.meta.url),'utf8');
const icons=readFileSync(new URL('../src/core/workspace-icons.js',import.meta.url),'utf8');
assert.ok(!src.includes('function qoHeaderIcon('),'centralized icon resolver must not be shadowed');
const start=src.indexOf('function qoShellCurrent('),end=src.indexOf('function launcherIcon(',start);
assert.ok(start>=0&&end>start,'production shell helpers + topbar');
function harness(values={}){const g=vm.createContext({book:()=>null,page:'home',qoWriter:{name:'W'},qoSlides:{name:'P'},qoPhotoFile:'I',qwDoc:{title:'T'},QO_RELEASE_VERSION:'0.4.17',officeBackupScope:'Архив',esc:x=>x,qoGlobalTheme:'light',...values});vm.runInContext(icons,g);vm.runInContext(src.slice(src.indexOf('function wfSaveName('),src.indexOf('function updateSaveIndicator()')),g);vm.runInContext(src.slice(start,end),g);return g;}
test('each of the ten actual rendered module buttons remains a named native route; exactly one aria-current follows the workspace',()=>{
 const ids=['home','sheet','writer','slides','photo','diagnostics','work','bank','illustrations','studio'],g=harness();
 for(const id of ids){g.page=id;const html=g.topbar(),nav=html.match(/<nav class="modules"[^>]*>([\s\S]*?)<\/nav>/)[1],buttons=[...nav.matchAll(/<button\b([^>]*)>/g)].map(x=>x[1]);
  assert.equal(buttons.length,ids.length);assert.equal(buttons.filter(x=>x.includes('aria-current="page"')).length,1);
  for(const [i,b] of buttons.entries()){assert.ok(b.includes('data-action="route"'));assert.ok(b.includes('data-target="'+ids[i]+'"'));assert.match(b,/aria-label="[^"]+"/);assert.match(b,/title="[^"]+"/);assert.equal(b.includes('aria-current="page"'),ids[i]===id);}
  assert.match(nav,/data-target="studio"[^>]*><svg[^>]*data-qo-icon="studio"/);assert.match(html,/data-action="release-about"><svg[^>]*data-qo-icon="info"/);assert.match(html,/data-action="focus-workspace"/);assert.match(html,/data-action="import"[^>]+aria-label="Открыть файл"/);const fmt={sheet:'QBOOK',writer:'QDOC',slides:'QSLIDES',photo:'QSTUDIO',diagnostics:'QDIAG',work:'QWORK'}[id],saveLabel=fmt?'Сохранить '+fmt:id==='studio'?'В библиотеку':'Сохранить';assert.ok(html.match(/<button[^>]+data-action="save"[^>]*>/)?.[0].includes('aria-label="'+saveLabel+'"'),id+': '+saveLabel);
 }
});
test('module navigation moves focus, never activates a command or steals editor keys',()=>{
 const seen=[],buttons=Array.from({length:3},(_,i)=>({focus:()=>seen.push(i),closest:()=>rail,hasAttribute:k=>k==='data-wf-overflow'&&buttons[i].overflow})),rail={querySelectorAll:()=>buttons},g=harness();
 const press=(i,key,more={})=>{let prevented=0,stopped=0;g.qoShellNavKey({key,target:{closest:()=>i==null?null:buttons[i]},preventDefault(){prevented++},stopPropagation(){stopped++},...more});return [prevented,stopped];};
 for(const [i,k,at] of [[0,'End',2],[2,'Home',0],[2,'ArrowRight',2],[1,'ArrowLeft',0]]){assert.deepEqual(press(i,k),[1,1]);assert.equal(seen.at(-1),at);}
 buttons[1].overflow=true;assert.deepEqual(press(0,'ArrowRight'),[1,1]);assert.equal(seen.at(-1),2);assert.deepEqual(press(1,'ArrowLeft'),[0,0]);buttons[1].overflow=false;
 for(const k of ['Tab','Enter','Escape'])assert.deepEqual(press(0,k),[0,0]);
 assert.deepEqual(press(0,'ArrowRight',{ctrlKey:true}),[0,0]);assert.deepEqual(press(0,'ArrowLeft',{isComposing:true}),[0,0]);assert.deepEqual(press(null,'Home'),[0,0]);
});
test('appearance popup leaves the last or first control and Escape restores its invoker, without a keyboard trap',()=>{
 const called=[],buttons=[{},{}],menu={contains:e=>buttons.includes(e),querySelectorAll:()=>buttons},open={focus:()=>called.push('open')},trigger={focus:()=>called.push('trigger'),parentElement:{querySelector:()=>open}},g=harness({document:{getElementById:()=>menu,querySelector:()=>trigger},qoCloseTheme:()=>called.push('close')});
 function press(i,key,shiftKey=false){called.length=0;g.qoAppearanceKey({target:buttons[i],key,shiftKey,preventDefault:()=>called.push('prevent'),stopPropagation:()=>called.push('stop')});return called.slice();}
 assert.deepEqual(press(0,'Tab'),[]);assert.deepEqual(press(1,'Tab'),['prevent','stop','close','open']);assert.deepEqual(press(0,'Tab',true),['prevent','stop','close','trigger']);assert.deepEqual(press(1,'Escape'),['prevent','stop','close','trigger']);
});
test('skip control focuses main without positive tab order; document-independent stylesheet includes constrained and forced-color rules',()=>{
 let focused=false;const main={hasAttribute:()=>false,focus:()=>focused=true};harness({app:{querySelector:()=>main}}).qoFocusWorkspace();assert.equal(main.tabIndex,-1);assert.equal(focused,true);
 assert.match(css,/@media screen/);assert.match(css,/forced-colors:active/);assert.match(css,/minmax\(0,1fr\)/);assert.equal(css.includes('!important'),false);
});
