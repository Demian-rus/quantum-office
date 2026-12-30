import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('layer names identify ambiguous stacked items even when ellipsized and remain HTML escaped',()=>{
 const s=read('src/main.js'),i=s.indexOf('function qoPhotoLayerRowsHTML('),end=s.indexOf('function qoPhotoSidebarHTML(',i),o={id:'a',tool:'line',name:'Наконечник <A> "левая сторона"'};
 const c={esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),qoPhotoStrokes:[o],qoPhotoLayerFilter:'',qoPhotoSelection:()=>[o],qoPhotoVisibleLayers:()=>[{o,number:8}],qoPhotoLayerLabel:v=>v.name,qoWorkIcon:()=>''};
 vm.runInNewContext(s.slice(i,end),c);const html=c.qoPhotoLayerRowsHTML();
 assert.match(html,/title="Наконечник &lt;A&gt; &quot;левая сторона&quot; · Shift/);
 assert.match(html,/aria-pressed="true"/);assert.match(html,/class="qs-layer-title">Наконечник &lt;A&gt;/);
 assert.doesNotMatch(html,/<A>/);
});
test('module colors mark tools, not rendered art, and default pen colors never change with Ink module tone',()=>{
 const js=read('src/core/ink/creative.js'),a=js.indexOf('function inkApplyCreativeChrome('),b=js.indexOf('// Studio supplies',a);const c={CSS:{supports:()=>true}};
 vm.runInNewContext(js.slice(a,b),c);const elem=()=>{const v={};return {v,style:{setProperty:(k,t)=>v[k]=t,removeProperty:k=>delete v[k]}}};const body=elem(),space=elem();
 c.inkApplyCreativeChrome({'--qo-module-ink':'#6452ac','--qo-module-photo':'#c76180','--paper':'#000'},body,space);assert.deepEqual(body.v,{'--ink-module':'#6452ac'});assert.deepEqual(space.v,body.v);
 assert.match(read('src/styles/ink-creative.css'),/#ink-title\{box-shadow:inset 3px 0 var\(--ink-module/);
 const css=read('src/styles/studio.css');assert.match(css,/\.qs-context-object\{border-inline-start:3px solid var\(--qo-module-studio/);assert.match(css,/\.qs-context-object\{border-inline-start-color:var\(--qo-module-photo/);
});
