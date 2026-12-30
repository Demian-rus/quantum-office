import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorkbook,newSheet,currentSheet,setCell,setHyperlink,cellHyperlink,fillTypedSelection,fillTypedAreas,createSmartTable} from '../src/core/workbook.js';
import {addDataRule} from '../src/core/validation.js';
import {encodeBook,decodeBook} from '../src/core/store.js';
const modes={rectangle:(b,s,value)=>fillTypedSelection(s,'A1','B1',value,'A1',b),disjoint:(b,s,value)=>fillTypedAreas(s,[{from:'A1',to:'A1'},{from:'C1',to:'C1'}],value,'A1',b)};
for(const [mode,fill] of Object.entries(modes)){
 test('QO-006 '+mode+': changing/clearing linked labels drops only their links and remains portable',()=>{
  const b=newWorkbook(),s=currentSheet(b);setHyperlink(s,'A1','https://example.org/old','Лекция');setHyperlink(s,'D1','https://example.org/keep','Не выбрана');
  fill(b,s,'Другой материал');let back=currentSheet(decodeBook(encodeBook(b)));assert.equal(back.cells.A1.value,'Другой материал');assert.equal(cellHyperlink(back,'A1'),null);assert.equal(cellHyperlink(back,'D1'),'https://example.org/keep');
  setHyperlink(s,'A1','https://example.org/new','Изменённый адрес');fill(b,s,'');back=currentSheet(decodeBook(encodeBook(b)));assert.equal(back.cells.A1,undefined);assert.equal(back.hyperlinks.A1,undefined);assert.equal(back.hyperlinks.D1,'https://example.org/keep');
 });
 test('QO-006 '+mode+': failed validation cannot commit staged cell or link changes',()=>{
  const b=newWorkbook(),s=currentSheet(b);setHyperlink(s,'A1','https://example.org/keep','Исходный');const target=mode==='rectangle'?'B1':'C1';addDataRule(s,target,target,'list','yes;okay');const before=encodeBook(b);assert.throws(()=>fill(b,s,'no'),/Недопустимое/);assert.equal(encodeBook(b),before);
 });
}
test('QO-006 batch input commits smart-table extension including auto-filter and propagated formula',()=>{
 for(const disjoint of [false,true]){const b=newWorkbook(),s=currentSheet(b);for(const [a,v] of [['A1','Число'],['B1','Итог'],['A2','3'],['B2','=A2*2']])setCell(s,a,v);createSmartTable(s,'A1','B2');if(disjoint)fillTypedAreas(s,[{from:'A3',to:'A3'},{from:'D3',to:'D3'}],'6','A3',b);else fillTypedSelection(s,'A3','B3','6','A3',b);
  const r=currentSheet(decodeBook(encodeBook(b)));assert.equal(r.smartTable.to,'B3');assert.equal(r.autoFilter.to,'B3');assert.equal(r.cells.A3.value,'6');if(disjoint)assert.equal(r.cells.B3.value,'=A3*2');
 }
});
test('QO-006 workbook-wide budget across sheets rejects batch without changing any cell or link',()=>{
 const b=newWorkbook(),s=currentSheet(b),other=newSheet('Другой');b.sheets.push(other);for(let n=1;n<=49999;n++)other.cells['A'+n]={value:'x',style:{}};setHyperlink(s,'A1','https://example.org/keep','Исходный');const before=encodeBook(b);assert.throws(()=>fillTypedSelection(s,'A1','B1','заполнить','A1',b),/лимит/i);assert.equal(encodeBook(b),before);
});
