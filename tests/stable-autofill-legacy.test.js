import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorkbook,currentSheet,getCell,setCell,setStyle,getEffectiveStyle,extendFillHandle,validateWorkbook} from '../src/core/workbook.js';
import {dateSerial} from '../src/core/dates.js';
import {decodeBook,encodeBook} from '../src/core/store.js';
for(const mode of ['auto','copy','formats','values'])test('Fill '+mode+': inherited date/color and destination value/style obey their mode',()=>{
 const b=newWorkbook(),s=currentSheet(b);s.columnStyles={2:{format:'date',color:'#336699'}};
 setCell(s,'C8',String(dateSerial(2026,10,30)));setCell(s,'A8','prior');setStyle(s,'A8',{italic:true});
 extendFillHandle(s,'C8','C8','left',0,mode);validateWorkbook(b);
 const x=getCell(currentSheet(decodeBook(encodeBook(b))),'A8');
 assert.equal(x.value,mode==='formats'?'prior':String(dateSerial(2026,10,mode==='copy'?30:28)));
 if(mode==='values'){assert.equal(x.style.italic,true);assert.equal(x.style.format,undefined);assert.equal(x.style.color,undefined);}
 else {assert.equal(x.style.format,'date');assert.equal(x.style.color,'#336699');assert.equal(x.style.italic,undefined);}
});
test('Fill precedence uses rectangle + own cell over row + column without changing originals',()=>{
 const b=newWorkbook(),s=currentSheet(b);s.columnStyles={2:{color:'#336699',format:'date'}};s.rowStyles={7:{color:'#558800'}};
 s.rectangleStyles=[{from:'C8',to:'C8',style:{color:'#990044'}}];setCell(s,'C8','20');setStyle(s,'C8',{bold:true});
 const source=structuredClone(s.cells.C8);extendFillHandle(s,'C8','C8','up',6,'copy');assert.deepEqual(getEffectiveStyle(s,'C7'),getEffectiveStyle(s,'C8'));
 assert.deepEqual(s.cells.C8,source);assert.equal(s.columnStyles[2].color,'#336699');validateWorkbook(b);
});