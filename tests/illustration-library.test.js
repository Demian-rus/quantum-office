import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {qwTask,qwValidateGraph,qwValidateDiagram} from '../src/core/work-model.js';
import {bankStableJSON} from '../src/core/bank-backup.js';
const context=vm.createContext({qwValidateGraph,qwValidateDiagram,bankStableJSON,TextEncoder,structuredClone,
 sha256:{hex:s=>createHash('sha256').update(s).digest('hex')}});
for(const path of ['material-store.js','illustration-library.js'])vm.runInContext(fs.readFileSync(new URL('../src/core/'+path,import.meta.url),'utf8'),context,{filename:path});
const api=vm.runInContext('({qoIllustrationDocument,qoIllustrationFromTask,qoIllustrationHash,qoIllustrationKnown,qoIllustrationBackupPart,materialValidate,materialMeta,materialInScope})',context);
const plain=x=>JSON.parse(JSON.stringify(x));
test('standalone illustration retains complete validated model and deterministic identity',()=>{
 const graph=qwTask('graph').graph;graph.points=[{x:0,y:0},{x:4,y:6}];
 const first=api.qoIllustrationDocument('graph',graph,{title:'Скорость',topic:'Механика',tags:['Движение','Движение']});
 const second=api.qoIllustrationDocument('graph',graph,{title:'Другое название'});
 assert.equal(first.id,second.id);assert.equal(first.library.modelHash,first.library.originHash);
 assert.deepEqual(plain(first.blocks[0].items[0].model),qwValidateGraph(graph));
 graph.points[1].y=9;
 assert.equal(first.blocks[0].items[0].model.points[1].y,6);
 assert.deepEqual(plain(first.tags),['Движение']);
 const changed=api.qoIllustrationDocument('graph',graph);
 assert.notEqual(changed.id,first.id);
 assert.equal(api.materialValidate(first),first);
});
test('primary and supplementary historical illustrations deduplicate by scientific model',()=>{
 const task=qwTask('graph');task.graph.points=[{x:0,y:1},{x:4,y:5}];
 task.illustrations=[{kind:'graph',model:task.graph,caption:'Другой заголовок'},{kind:'diagram',model:[{kind:'line',x:10,y:20,x2:100,y2:20,label:''}],caption:'Схема'}];
 const docs=api.qoIllustrationFromTask({task,bankNumber:7,topic:'Механика',tags:['сила']});
 assert.equal(docs.length,3);assert.equal(docs[0].id,docs[1].id);assert.notEqual(docs[0].id,docs[2].id);
 assert.equal(docs[0].library.sourceNumber,7);
 const meta=api.materialMeta(docs[2]);assert.equal(meta.kind,'diagram');assert.equal(meta.topic,'Механика');
 assert.ok(api.materialInScope(meta,'illustrations'));assert.ok(!api.materialInScope(meta,'studio'));
});
test('corrupt models and identity mismatches reject; edited/tombstoned origins stay reserved',()=>{
 const doc=api.qoIllustrationDocument('graph',qwTask('graph').graph);
 const corrupt=structuredClone(doc);corrupt.blocks[0].items[0].model.xlabel='Подмена';
 assert.throws(()=>api.materialValidate(corrupt),/контрольной сумме/);
 const wrong=structuredClone(doc);wrong.id='another';assert.throws(()=>api.materialValidate(wrong),/Повреждена запись/);
 const edited=structuredClone(doc);edited.blocks[0].items[0].model.xlabel='Другая ось';
 edited.library.modelHash=api.qoIllustrationHash('graph',edited.blocks[0].items[0].model);edited.library.deleted=true;
 api.materialValidate(edited);
 const known=api.qoIllustrationKnown([api.materialMeta(edited)]);
 assert.ok(known.has(doc.library.originHash));assert.ok(known.has(edited.library.modelHash));
});

test('partial backups cover every stable ID, including deleted entries, beyond whole archive limit',()=>{
 const rows=Array.from({length:2001},(_,i)=>({id:'il-'+String(i).padStart(6,'0'),library:{deleted:i%3===0}})).reverse();
 const parts=Array.from({length:21},(_,i)=>api.qoIllustrationBackupPart(rows,i+1));
 assert.equal(parts[0].length,100);assert.equal(parts[20].length,1);assert.equal(new Set(parts.flat().map(x=>x.id)).size,2001);assert.equal(parts.flat().filter(x=>x.library.deleted).length,667);assert.throws(()=>api.qoIllustrationBackupPart(rows,22),/номер части/);
});
