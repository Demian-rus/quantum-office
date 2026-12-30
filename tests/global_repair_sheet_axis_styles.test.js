import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorkbook,currentSheet,setCell,getEffectiveStyle,LIMITS} from '../src/core/workbook.js';
import {changeSheetStructure} from '../src/core/structure.js';
import {encodeBook,decodeBook} from '../src/core/store.js';
for(const [axis,key,origin,moved,limit] of [['row','rowStyles','A2','A4',LIMITS.rows],['col','columnStyles','B1','D1',LIMITS.columns]]){
 test('QO-012 '+axis+' formatting follows its data on bulk insert and delete, including QBOOK roundtrip',()=>{
  const b=newWorkbook(),s=currentSheet(b);setCell(s,origin,'0.25');const style={format:'percent',bold:true,borders:{bottom:true},borderEdges:{bottom:{line:'double',color:'#123456'}}};s[key][1]=style;s[key][3]={format:'date'};const untouched=axis==='row'?'columnStyles':'rowStyles';s[untouched][5]={format:'currency'};
  changeSheetStructure(s,axis,'insert',0,2);let r=currentSheet(decodeBook(encodeBook(b)));assert.equal(r.cells[moved].value,'0.25');assert.deepEqual(r[key],{3:style,5:{format:'date'}});assert.deepEqual(r[untouched],{5:{format:'currency'}});assert.equal(getEffectiveStyle(r,moved).format,'percent');
  changeSheetStructure(s,axis,'delete',0,2);r=currentSheet(decodeBook(encodeBook(b)));assert.deepEqual(r[key],{1:style,3:{format:'date'}});assert.equal(r.cells[origin].value,'0.25');
  changeSheetStructure(s,axis,'delete',1);r=currentSheet(decodeBook(encodeBook(b)));assert.deepEqual(r[key],{2:{format:'date'}});assert.equal(r.cells[origin],undefined);
 });
 test('QO-012 '+axis+' refusing to truncate a terminal axis style leaves all data and metadata unchanged',()=>{
  const b=newWorkbook(),s=currentSheet(b);s[key][limit-1]={format:'currency'};setCell(s,'C3','original');const before=encodeBook(b);assert.throws(()=>changeSheetStructure(s,axis,'insert',0),/оформлен|стил/i);assert.equal(encodeBook(b),before);
 });
}
