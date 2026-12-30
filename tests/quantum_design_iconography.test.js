import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sandbox=vm.createContext({});
const bundle=read('src/core/workspace-icons.js');
const {std,vendor,sheets,labels,work,header}=vm.runInContext(bundle+';({std:QO_WORKSPACE_ICONS,vendor:QO_LUCIDE,sheets:icons,labels:QO_ICON_LABELS,work:qoWorkIcon,header:qoHeaderIcon})',sandbox);
test('all Office, Lucide, and Sheets keys are catalogued in Russian and contain local SVG primitives only',()=>{
 const keys=new Set([...Object.keys(std),...Object.keys(vendor),...Object.keys(sheets)]),doc=read('docs/design/ICON_CATALOG.md');
 assert.deepEqual(Object.keys(labels).sort(),[...keys].sort());
 for(const key of keys){
  assert.match(labels[key],/[А-Яа-яЁё]/);assert.ok(doc.includes('| '+key+' |'));
  for(const body of [std[key],vendor[key],sheets[key]].filter(Boolean)){
   assert.match(body,/<(?:path|circle|rect|line|polyline|ellipse|polygon)\b/);
   assert.doesNotMatch(body,/<(?:script|use|image|foreignObject|style)\b|(?:href|on\w+)\s*=|url\s*\(/i);
  }
 }
});
test('glyphs keep scaling and naming separate: valid 16/20/24, hidden from AT, no injected or prototype keys',()=>{
 for(const size of [16,20,24]){const svg=work('zoom-in',size);assert.ok(svg.includes('data-qo-icon-size="'+size+'"'));assert.match(svg,/aria-hidden="true"/);assert.match(svg,/focusable="false"/);assert.match(svg,/viewBox="0 0 24 24"/);assert.match(svg,/currentColor/);}
 for(const key of ['constructor','__proto__','bad" onload="bad','toString']){const svg=work(key);assert.match(svg,/data-qo-icon="missing-icon"/);assert.doesNotMatch(svg,/onload|native code/);}
 assert.doesNotMatch(work('undo',778),/data-qo-icon-size/);
 for(const key of ['sheet','writer','photo','studio','slides','bank','diagnostics','illustrations','work','open','save','backup','sun','moon'])assert.doesNotMatch(header(key),/missing-icon|undefined/);
});
test('meaning differs for close/delete, zoom/add, sheet navigation, notes and settings; helper calls resolve',()=>{
 for(const [a,b] of [['settings','sun'],['zoom-in','plus'],['x','trash'],['symbol-palette','formula-editor'],['dimension-arrow','move'],['annotation-number','numbered'],['pixelate','table']])assert.notEqual(std[a],std[b]);
 for(const key of ['list','refresh-cw'])assert.ok(std[key]);
 const m=read('src/main.js');for(const spec of [[/qoWorkButton\('[^']+','[^']+','([^']+)'/g],[/qoPhoto(?:Button|SideButton)\('[^']+','([^']+)'/g],[/qoPhotoElement\('[^']+','[^']+','([^']+)'/g]])for(const x of m.matchAll(spec[0]))assert.ok(std[x[1]]||vendor[x[1]],x[1]);
});
test('literal scientific symbols remain text; icon-only slide and main-sheet commands keep actions and contextual names',()=>{
 assert.ok(read('src/core/writer-symbols.js').includes("'∫'"));assert.ok(read('src/core/work-equation.js').includes('STIX')||read('src/core/work-equation.js').includes('qwEquationCatalogue'));
 const m=read('src/main.js');for(const [action,key] of [['slides-prev','arrow-left'],['slides-next','arrow-right'],['sheet-add','plus'],['sheet-delete','trash'],['chart-open','settings'],['filter-close','x']]){
  const re=new RegExp('<button[^<>]*data-action="'+action+'"[^<>]*>[^<>]*qoWorkIcon\\(\\x27'+key+'\\x27,16\\)[^<>]*</button>');const b=m.match(re)?.[0];assert.ok(b,action);assert.ok(b.includes('aria-label="')&&b.includes('title="'),action);
 }
});
