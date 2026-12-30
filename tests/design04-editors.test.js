import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const range=(a,b)=>{const i=code.indexOf(a),j=code.indexOf(b,i);assert.ok(i>=0&&j>i,a);return code.slice(i,j);};
const htmlEsc=s=>String(s).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
function api(extra={}){const c=vm.createContext({esc:htmlEsc,qoWorkIcon:n=>'<svg data-key="'+n+'"></svg>',...extra});vm.runInContext(range('const qx4Volatile=','const qoWorkspaceTab='),c);return c;}
function host(children=[]){return {children,get firstElementChild(){return this.children[0]||null;},appendChild(n){n.parent.children.splice(n.parent.children.indexOf(n),1);this.children.push(n);n.parent=this;}};}
test('Writer pane physically relocates original page/paragraph controls and returns them; repeated show is idempotent',()=>{
 const ribbon=host(),side=host(),by={};
 for(const [id,value] of [['qo-writer-paper','A5'],['qo-writer-margin',25],['qo-writer-para-left',3]]){let n={id,value,parent:ribbon};ribbon.children.push(n);by[id]=n;}
 const panel={hidden:true,contains:()=>false},stub={hidden:true},button={setAttribute(k,v){this[k]=v;}};
 const ids={'qx4-page-inspector':panel,'qx4-layout-side':side,'qx4-layout-ribbon':ribbon,'qx4-layout-stub':stub};
 const g=api({document:{getElementById:id=>ids[id],querySelectorAll:()=>[button]}});
 g.qx4DockWriter(true);g.qx4DockWriter(true);assert.deepEqual(side.children,Object.values(by));assert.equal(ribbon.children.length,0);assert.equal(stub.hidden,false);assert.equal(button['aria-expanded'],'true');
 side.children[0].value='Letter';g.qx4DockWriter(false);assert.equal(side.children.length,0);assert.deepEqual(ribbon.children,Object.values(by));assert.equal(ribbon.children[0].value,'Letter');assert.equal(panel.hidden,true);
});
test('route-aware panel preferences update independently and reject unknown/cross-editor actions; UI never consults a document serializer',()=>{
 const writes=[],preferences=new Map(),apiLayout={get:(r,k,f)=>preferences.get(r+'/'+k)??f,set:(r,k,v)=>{writes.push([r,k,v]);preferences.set(r+'/'+k,v);}};
 const g=api({page:'sheet',qoLayoutPrefs:apiLayout,document:{getElementById:()=>null}}),button={getAttribute:()=> 'true'};
 assert.equal(g.qx4OfficeAction('qx4-writer-properties',button),false);assert.equal(g.qx4OfficeAction('toString',button),false);assert.deepEqual(writes,[]);
 assert.equal(g.qx4OfficeAction('qx4-sheet-ribbon',button),true);assert.deepEqual(writes,[['sheet','ribbonOpen',false]]);assert.equal(g.qx4Pref('sheet','ribbonOpen',true),false);assert.equal(g.qx4Pref('slides','leftOpen',true),true);
 preferences.clear();assert.equal(g.qx4Pref('sheet','ribbonOpen',true),true);
});
test('actual per-editor fast commands are disjoint from accessible ribbon tabs and route to the original action dispatcher',()=>{
 const g=api();assert.equal(g.qx4Shortcut('slides','writer-export-qdoc'),null);assert.equal(g.qx4Shortcut('writer','writer-new'),null);assert.equal(g.qx4Shortcut('__proto__','anything'),null);for(const [kind,actions] of Object.entries({writer:['writer-nav-find','writer-print','writer-export-qdoc'],slides:['slides-export-png','slides-export'],sheet:['find-open','charts-open','print-open','qx4-sheet-ribbon']})){
  const tabs='<nav role="tablist"><button role="tab">Файл</button></nav>',html=g.qx4Bar(kind,tabs);
  assert.ok(html.indexOf('</nav>')<html.indexOf('role="group"'));for(const a of actions){const isView=a.startsWith('qx4-');assert.match(html,new RegExp((isView?'data-action':'data-qx4-command')+'="'+a+'"'));if(!isView){assert.ok(!html.includes('data-action="'+a+'"'));assert.equal(g.qx4Shortcut(kind,a),a);}assert.ok(code.includes(a));}
 }
});
test('working Slides rail and Sheets ribbon collapse without rerendering/replacing their stage or worksheet',()=>{
 const c={},btn={focus(){c.focused=true;},setAttribute(k,v){this[k]=v;}},layout={dataset:{}},rail={hidden:false,closest:()=>layout,contains:()=>true},rib={dataset:{},querySelector:()=>btn},panel={closest:()=>rib,contains:()=>false};
 const g=api({document:{getElementById:k=>({'qx4-filmstrip':rail,'qx4-filmstrip-toggle':btn,'qo-sheet-tabpanel':panel})[k]}});
 g.qx4SlideRail(false);assert.ok(rail.hidden&&c.focused);assert.equal(layout.dataset.qx4Film,'closed');g.qx4SlideRail(true);assert.equal(rail.hidden,false);
 g.qx4SheetRibbon(false);assert.equal(panel.hidden,true);assert.equal(rib.dataset.qx4Ribbon,'closed');g.qx4SheetRibbon(true);assert.equal(panel.hidden,false);assert.equal(btn['aria-expanded'],'true');
});
test('writer dock serializes each original control once and only once in both positions',()=>{
 const g=api(),bits='<select id="qo-writer-paper"></select><input id="qo-writer-para-after">';
 for(const open of [false,true]){const r=g.qx4DockMarkup('ribbon',open,bits),s=g.qx4DockMarkup('side',open,bits);assert.equal((r+s).split(bits).length,2);assert.equal(s.includes(bits),open);}
});
