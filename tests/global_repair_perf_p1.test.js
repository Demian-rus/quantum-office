import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const root=new URL('../',import.meta.url),file=p=>fs.readFileSync(new URL(p,root),'utf8');
test('QO-021 mixed IDs keep first valid ID and all links; work is linear in headings',()=>{
 const ctx=vm.createContext({document:{addEventListener(){}}});vm.runInContext(file('src/core/writer-toc.js'),ctx);
 let reads=0;const items=Array.from({length:200},(_,i)=>{let id=i<100?'':'qo-toc-h-'+(i-99);return {get id(){reads++;return id},set id(v){id=v}}});ctx.qoWriterTocAssignIds(items);
 assert.ok(reads<=items.length*4,'measured '+reads+' heading-ID reads');assert.equal(items[0].id,'qo-toc-h-101');assert.equal(items[100].id,'qo-toc-h-1');
 const other=['','qo-toc-h-1','qo-toc-h-1','','qo-toc-h-4'].map(id=>({id}));ctx.qoWriterTocAssignIds(other);assert.deepEqual(other.map(h=>h.id),['qo-toc-h-2','qo-toc-h-1','qo-toc-h-3','qo-toc-h-5','qo-toc-h-4']);
});
test('QO-022 unchanged canonical blocks are not sanitized on every input; immediate writes retain final mutation and order',()=>{
 const source=file('src/main.js'),ctx=vm.createContext({document:{getElementById(id){return id==='qo-writer-page'?ed:null}},qoWriter:{name:'Doc'},qoWriterTocRefresh(){},qoWriterKey:'writer',qoWriterSavedLocal:true,localStorage:{setItem(k,v){saved=JSON.parse(v);}},updateSaveIndicator(){},status(){},qoSafeRich(s){parsed+=s.length;return s.replace(/title="x"/g,'title="safe"')}});
 // Absence of the optimization still exercises the historical whole-editor save path.
 const begin=source.indexOf('// QO-022'),start=begin===-1?source.indexOf('function qoPersistWriter(){'):begin;
 vm.runInContext(source.slice(start,source.indexOf('// TASK092:',start)),ctx);
 const el=(raw,tagName='P',complex=false)=>({tagName,nodeType:1,outerHTML:raw,querySelector:()=>complex?{}:null});
 const ed={childNodes:[el('<p title="x">'+ 'a'.repeat(10000)+'</p>'),el('<p>b</p>')],get innerHTML(){return this.childNodes.map(n=>n.outerHTML).join('')}};
 let saved,parsed=0;ctx.qoPersistWriter();const first=parsed;assert.ok(first>10000);ed.childNodes[1].outerHTML='<p>last key</p>';parsed=0;ctx.qoPersistWriter();assert.ok(parsed<200,'reparsed '+parsed+' bytes');assert.ok(saved.html.includes('last key'));assert.match(saved.html,/title="safe"/);
 ed.childNodes.reverse();ctx.qoPersistWriter();assert.ok(saved.html.startsWith('<p>last key'));ed.childNodes[0]=el('<table><tr><td>unsafe scope</td></tr></table>','TABLE');parsed=0;ctx.qoPersistWriter();assert.equal(parsed,ed.innerHTML.length);assert.equal(saved.html,ed.innerHTML.replace(/title="x"/g,'title="safe"'));
 ed.childNodes=[el('<p>replaced</p>')];ctx.qoPersistWriter();assert.equal(saved.html,'<p>replaced</p>');
});
