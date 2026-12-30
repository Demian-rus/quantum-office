import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('QD02 common chrome uses named settings, an index at desktop width, and readable shared dimensions',()=>{
 const raw=read('src/main.js'),css=read('src/styles/components.css'),tokens=read('src/styles/foundation.css');
 assert.ok(raw.includes('aria-label="${label}" aria-pressed="${qoAccent===id}"'));
 assert.match(css,/\.qo-accent-choices button::after\s*\{[^}]*content:attr\(aria-label\)/);
 assert.match(css,/\.qo-theme-choices\s*\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
 assert.ok(raw.includes('class="qo-smart-help-body"'));
 assert.match(css,/@media screen and \(min-width:820px\)[\s\S]*?\.qo-help-backdrop \.qo-smart-help-body\s*\{[^}]*grid-template-columns/);
 for(const [key,val] of Object.entries({'workbench-nav':'clamp(13rem,18vw,17rem)','workbench-inspector':'clamp(15rem,21vw,19rem)','measure-reading':'72ch','type-editor':'14px','type-meta':'12px','type-title':'20px'}))assert.ok(tokens.includes('--qo-'+key+': '+val+';'),key);
});
test('QD02 loading does not add inline content width; ARIA-disabled has no active primary hover',()=>{
 const c=read('src/styles/controls.css');assert.match(c,/\.qo-control\[aria-busy=true\]::after\s*\{[^}]*position:absolute/);
 assert.match(c,/@media\(prefers-reduced-motion:reduce\)[^\n]*animation:none/);
 assert.match(c,/:hover:not\(:disabled\):not\(\[aria-disabled=true\]\)/);
});
test('QD02 offline studies switch three layouts and read edited material across modes without persistence',()=>{
 const html=read('docs/design02/ART_DIRECTION.html');assert.doesNotMatch(html,/<(?:script|link)[^>]+(?:src|href)\s*=|localStorage|fetch\(/i);
 class E{
  constructor(){this.children=[];this.dataset={};this.attributes={};this.textContent='';this.value='';this.hidden=false}
  setAttribute(k,v){this.attributes[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}querySelectorAll(){return this.children}
 }
 const els=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new E()]));
 for(const [id,key] of [['directions','view'],['stages','stage']])for(const m of html.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))){const b=new E();b.dataset[key]=m[1];els[id].append(b)}
 runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document:{getElementById:id=>els[id],createElement:()=>new E()}});
 assert.equal(els.questions.children.length,3);els.questions.children[1].onclick();assert.equal(els.title.textContent,'Скорость');
 els.prompt.oninput({target:{value:'Изменённый вопрос'}});els.points.oninput({target:{valueAsNumber:8}});
 els.directions.children[1].onclick();assert.ok(els.a.hidden);assert.equal(els.b.hidden,false);assert.equal(els.proofs.children[1].children[1].children[1].textContent,'Изменённый вопрос');assert.equal(els.proofs.children[1].children[0].textContent,'Вес: 8 б.');
 els.directions.children[2].onclick();assert.equal(els.stageList.children[1].textContent,'Скорость · 8 б.');els.next.onclick();assert.equal(els.stageList.children[1].textContent,'Изменённый вопрос');els.next.onclick();assert.equal(els.stageTitle.textContent,'Подготовить разбор');
 els.directions.children[0].onclick();els.questions.children[0].onclick();els.questions.children[1].onclick();assert.equal(els.prompt.value,'Изменённый вопрос');assert.equal(els.points.value,8);
});
