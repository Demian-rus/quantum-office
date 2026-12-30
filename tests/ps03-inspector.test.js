/* These contracts are independent of visual approval; the matching ordinary-browser gate measures actual text. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),src=read('src/core/ps03-inspector.js');
const ctx=vm.createContext({esc:v=>String(v).replaceAll('<','&lt;').replaceAll('"','&quot;'),qoWorkIcon:n=>'<svg data-test-icon="'+n+'"></svg>',psCmd:(a)=>'<button data-ps-act="'+a+'"></button>'});
vm.runInContext(src,ctx);
test('Photo commands do not acquire a ribbon-square class, including genuine text commands and equation editor',()=>{
 for(const a of ['edit','catalog','composition','equation-edit','import','fav']){
  const b=ctx.ps03TextCommand(a,'x','Редактировать длинную русскую надпись');
  assert.match(b,/ps03-command/);assert.doesNotMatch(b,/class="[^"]*\bqs-btn\b/);
  assert.match(b,/>Редактировать длинную русскую надпись<\/span>/);
 }
 const css=read('src/styles/office-ribbon.css');assert.doesNotMatch(css,/\.qs-studio\s+\.qs-btn/);
 assert.doesNotMatch(css,/\.qs-btn\s*>\s*span\s*\{\s*display:\s*none/);
 assert.match(css,/\.qo-work-ribbon\s+\.qs-btn\s+\.qs-command-label/);
});
test('Font selectors expose their current family and discoverable accessible names in both contexts',()=>{
 for(const where of ['inspector','context']){
  const s=ctx.ps03FontCommand({font:'Журнал',locked:true},where);
  assert.match(s,/aria-haspopup="dialog"/);assert.match(s,/aria-label="Шрифт: Журнал/);assert.match(s,/disabled/);assert.ok(s.includes('data-ps03-font-trigger="'+where+'"'));
 }
});
test('Context-specific controls and native checkboxes preserve distinct behavior',()=>{
 const text={tool:'text',size:50,font:'Prata',bold:true},photo={tool:'image'},shape={tool:'line',psShape:true};
 assert.equal(ctx.ps03ContextControls(text,[text,text]),'');
 assert.match(ctx.ps03ContextControls(text,[text]),/data-ps03-ctx="spacing"/);
 const empty={tool:"text",font:"Prata",size:12};for(const key of ["bold","italic","underline"]){const html=ctx.ps03ContextControls(empty,[empty]);const btn=html.split("<button").find(s=>s.includes("data-ps03-ctx="+JSON.stringify(key)));assert.ok(btn&&btn.includes("aria-pressed="+JSON.stringify("false")),"initially absent model flag is an accessible inactive toggle");}
 assert.match(ctx.ps03ContextControls(photo,[photo]),/data-ps03-ctx="mask"/);
 assert.match(ctx.ps03ContextControls(shape,[shape]),/data-ps03-ctx="geometry"/);
 for(const [key,flag] of [['bold',true],['italic',false],['underline',false],['wrap',false]]){
  const html=ctx.ps03TextToggle(text,key,'Метка');assert.ok(html.includes('type="checkbox"'));assert.equal(html.includes('checked'),flag);
  assert.match(html,/^<label.*<span>Метка<\/span><\/label>$/);
 }
});