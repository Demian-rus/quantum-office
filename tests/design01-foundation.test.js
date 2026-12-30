import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const foundation=read('src/styles/foundation.css');
const declarations=selector=>{
 const start=foundation.indexOf(selector+' {');assert.notEqual(start,-1,selector);
 return Object.fromEntries([...foundation.slice(start,foundation.indexOf('}',start)).matchAll(/--qo-([\w-]+):\s*([^;]+);/g)].map(m=>[m[1],m[2].trim()]));
};
function luminance(hex){
 assert.match(hex,/^#[0-9a-f]{6}$/i);
 return hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test('QD01: theme roles, including primary interaction and shell focus, have usable contrast in eight palettes',()=>{
 const base=declarations(':root');
 for(const theme of ['light','dark'])for(const accent of ['green','blue','violet','amber']){
  const a='[data-qo-accent="'+accent+'"]',d='[data-qo-theme="dark"]';
  const p={...base,...(accent==='green'?{}:declarations('html'+a)),...(theme==='dark'?declarations('html'+d):{}),...(theme==='dark'&&accent!=='green'?declarations('html'+d+a):{})};
  const pairs=[...['surface','surface-alt','surface-raised','bg'].flatMap(bg=>[['text',bg,4.5],['muted',bg,4.5]]),...['accent-fill','accent-fill-hover','accent-fill-pressed'].map(bg=>['on-accent',bg,4.5]),...['accent-soft','selected-hover'].map(bg=>['accent',bg,4.5]),...['success','warning','danger'].map(fg=>[fg,fg+'-soft',4.5]),['shell-text','shell',4.5],['shell-muted','shell',4.5],['shell-accent','shell-hover',3],['focus','surface',3],['border-strong','surface',3],['accent-border','accent-soft',3]];
  for(const [fg,bg,min] of pairs){const value=contrast(p[fg],p[bg]);assert.ok(value>=min,`${theme}/${accent}: ${fg} on ${bg} = ${value.toFixed(2)}, expected ${min}`);}
 }
});
test('QD01: typography, icon and density tokens remain theme-independent and offline',()=>{
 const box=declarations(':root');
 for(const [name,value] of Object.entries({'type-caption':11,'type-label':12,'type-body':13,'type-heading':16,'icon-sm':16,'icon-md':20,'icon-lg':24,'target-min':24,'control-compact':26,'control':32,'focus-width':2,'radius-sm':4}))assert.equal(box[name],value+'px',name);
 assert.match(box['font-ui'],/system-ui/);assert.doesNotMatch(foundation,/url\s*\(/i);
});
test('QD01: primary hover keeps an accessible foreground; notices and popovers remain bounded',()=>{
 const components=read('src/styles/components.css'),controls=read('src/styles/controls.css');
 const rule=(css,selector)=>{const a=css.indexOf(selector+' {');assert.notEqual(a,-1,selector);return css.slice(a,css.indexOf('}',a));};
 const hover=rule(components,'.primary-btn:hover:not(:disabled)');assert.match(hover,/--qo-accent-fill-hover/);assert.match(hover,/--qo-on-accent/);
 const menu=rule(components,'.qo-appearance-menu');assert.match(menu,/max-height:[^;]+100vh/);assert.match(menu,/overflow:\s*auto/);
 const notice=rule(components,'.toast');assert.match(notice,/overflow-wrap:\s*anywhere/);assert.doesNotMatch(notice,/translate/);
 assert.match(controls,/@media\s*\(forced-colors:\s*active\)/);assert.match(controls,/\[aria-invalid=true\]:focus-visible/);
});
