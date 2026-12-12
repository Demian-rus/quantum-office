import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const source=readFileSync(new URL('../src/core/material-store.js',import.meta.url),'utf8')+
 '\nglobalThis.__materialLayoutTest={materialNew,materialValidate};';
const context=vm.createContext({
 TextEncoder,structuredClone,crypto:webcrypto,
 qwValidateGraph:model=>model,qwValidateDiagram:model=>model,
 illustrationValidate:()=>true,
 materialRasterParts:value=>{
  if(typeof value!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,.+$/.test(value))throw Error('invalid image');
  return {mime:'image/png',offset:value.indexOf(',')+1};
 }
});
vm.runInContext(source,context);
const {materialNew,materialValidate}=context.__materialLayoutTest;
const image=()=>({id:webcrypto.randomUUID(),kind:'image',data:'data:image/png;base64,AA==',caption:'',width:60,align:'center'});
function grouped(mode,count){
 const doc=materialNew('lecture');
 doc.blocks[0].items=Array.from({length:count},image);
 for(const item of doc.blocks[0].items)item.layoutGroup={id:'illustration-set',mode};
 return doc;
}

test('QMATERIAL without illustration layout keeps the legacy vertical default',()=>{
 const legacy=materialNew('lecture'),saved=JSON.parse(JSON.stringify(materialValidate(legacy)));
 assert.equal(saved.blocks[0].items[0].layoutGroup,undefined);
 assert.equal(JSON.stringify(saved),JSON.stringify(legacy));
});

test('illustration rows of two, three and four objects round-trip independently',()=>{
 for(const count of [2,3,4]){
  const doc=grouped('row',count),saved=JSON.parse(JSON.stringify(materialValidate(doc)));
  assert.equal(saved.blocks[0].items.length,count);
  assert.ok(saved.blocks[0].items.every(item=>item.layoutGroup.id==='illustration-set'&&item.layoutGroup.mode==='row'));
 }
});

test('carousel groups round-trip with every source illustration retained',()=>{
 const doc=grouped('carousel',5),saved=JSON.parse(JSON.stringify(materialValidate(doc)));
 assert.equal(saved.blocks[0].items.length,5);
 assert.equal(saved.blocks[0].items.map(item=>item.caption).join('|'),'||||');
 assert.ok(saved.blocks[0].items.every(item=>item.layoutGroup.mode==='carousel'));
});

test('a group may follow an ungrouped object and repeated group IDs are block-local',()=>{
 const doc=grouped('row',2);doc.blocks[0].items.unshift(image());
 const other=grouped('row',2).blocks[0];other.id='other-section';
 doc.blocks.push(other);
 const saved=JSON.parse(JSON.stringify(materialValidate(doc)));
 assert.equal(saved.blocks[0].items[1].layoutGroup.mode,'row');
 assert.equal(saved.blocks[1].items[0].layoutGroup.id,saved.blocks[0].items[1].layoutGroup.id);
});

test('corrupt illustration groups are rejected before material save or import',()=>{
 const singleton=grouped('row',2);delete singleton.blocks[0].items[1].layoutGroup;
 assert.throws(()=>materialValidate(singleton),/количество объектов/);
 const oversized=grouped('row',5);assert.throws(()=>materialValidate(oversized),/количество объектов/);
 const split=grouped('row',3);delete split.blocks[0].items[1].layoutGroup;
 assert.throws(()=>materialValidate(split),/должна идти подряд/);
 const mixed=grouped('row',2);mixed.blocks[0].items[1].layoutGroup.mode='carousel';
 assert.throws(()=>materialValidate(mixed),/параметры группы/);
 const text=grouped('row',2);text.blocks[0].items[1]={...text.blocks[0].items[1],kind:'text',source:''};
 assert.throws(()=>materialValidate(text),/группа иллюстраций/);
 const unknown=grouped('row',2);unknown.blocks[0].items[0].layoutGroup.extra=true;
 assert.throws(()=>materialValidate(unknown),/группа иллюстраций/);
});
