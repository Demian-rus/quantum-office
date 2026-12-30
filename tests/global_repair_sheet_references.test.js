import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorkbook,newSheet,currentSheet,setCell,rawMap,formulaContext,resultOf,translateFormula,referencedFromOtherSheet} from '../src/core/workbook.js';
import {copyCells,pasteCells} from '../src/core/clipboard.js';
import {changeSheetStructure} from '../src/core/structure.js';
import {encodeBook,decodeBook} from '../src/core/store.js';
const read=(book,sheet,ref)=>resultOf(sheet,ref,rawMap(sheet),formulaContext(book,sheet));
const reopen=book=>decodeBook(encodeBook(book));

test('QO-005 structural edits keep the identity of foreign cells and both endpoints of foreign ranges',()=>{
 const book=newWorkbook(),s=currentSheet(book);s.name='Итоги';const remote=newSheet("A1 O'Brien");book.sheets.push(remote);
 for(const [a,v] of [['A1','30'],['A2','90'],['A3','999']])setCell(remote,a,v);
 setCell(s,'D1','2');const src="=SUM('A1 O''Brien'! $A$1 : A2)+итоги!$D$1";setCell(s,'B1',src);
 assert.equal(read(book,s,'B1'),122);assert.equal(referencedFromOtherSheet(book,s),false);
 changeSheetStructure(s,'row','insert',0);let r=reopen(book),rs=currentSheet(r);
 assert.equal(rs.cells.B2.value,"=SUM('A1 O''Brien'! $A$1 : A2)+итоги!$D$2");assert.equal(read(r,rs,'B2'),122);
 changeSheetStructure(s,'row','delete',0);r=reopen(book);rs=currentSheet(r);assert.equal(rs.cells.B1.value,src);assert.equal(read(r,rs,'B1'),122);
});
test('QO-005 copy rebases mixed locks and external-sheet relative cells, not literal addresses or the sheet name',()=>{
 const book=newWorkbook(),s=currentSheet(book);const remote=newSheet('A1');book.sheets.push(remote);
 setCell(s,'A1','10');setCell(s,'A2','20');setCell(remote,'A1','3');setCell(remote,'B2','4');
 const formula='=A1!A1&" says ""A1"" "&$A1';setCell(s,'D3',formula);
 const clip=copyCells(s,'D3','D3',book);pasteCells(s,'E4',clip);
 const r=reopen(book),rs=currentSheet(r);assert.equal(rs.cells.E4.value,'=A1!B2&" says ""A1"" "&$A2');assert.equal(read(r,rs,'E4'),'4 says "A1" 20');
 assert.equal(translateFormula('=1E+3+LOG10(A1)&"B2"',1,1),'=1E+3+LOG10(B2)&"B2"');
});
test('QO-005 formula text mentioning a sheet neither changes nor blocks edits; real dependencies still guard them',()=>{
 const book=newWorkbook(),s=currentSheet(book);s.name='Данные';const other=newSheet('Далее');book.sheets.push(other);
 setCell(other,'B1','="Данные!A1"');assert.equal(referencedFromOtherSheet(book,s),false);
 setCell(s,'C1','="a1"&"A2"');changeSheetStructure(s,'col','insert',0);assert.equal(reopen(book).sheets[0].cells.D1.value,'="a1"&"A2"');
 setCell(other,'B1',"='ДАННЫЕ'!A1");assert.equal(referencedFromOtherSheet(book,s),true);
});
test('QO-005 deleting a local source keeps foreign cells and quoted content even if the same address is deleted locally',()=>{
 const b=newWorkbook(),s=currentSheet(b);s.name='A';const r=newSheet('B');b.sheets.push(r);setCell(r,'A1','42');setCell(s,'C2','=B!A1&"A1"');changeSheetStructure(s,'row','delete',0);const back=reopen(b);assert.equal(back.sheets[0].cells.C1.value,'=B!A1&"A1"');assert.equal(read(back,back.sheets[0],'C1'),'42A1');
});
test('QO-005: actual bracketed QBOOK sheet names protect dependencies and rebase their own qualified ranges',()=>{
 const b=newWorkbook(),s=b.sheets[0],t=newSheet('Итоги');s.name='План [черновик]';b.sheets.push(t);
 setCell(s,'A1','30');setCell(s,'A2','12');setCell(t,'A1',"='План [черновик]'!A1");
 const rt=reopen(b);assert.equal(String(read(rt,rt.sheets[1],'A1')),'30');assert.equal(referencedFromOtherSheet(rt,rt.sheets[0]),true);
 assert.equal(translateFormula("='План [черновик]'!A1",1,0),"='План [черновик]'!A2");
 const ext="='[Other.xlsx]План [черновик]'!A1";setCell(t,'A1',ext);setCell(t,'B1',`="'План [черновик]'!A1"`);assert.equal(referencedFromOtherSheet(b,s),false);assert.equal(translateFormula(ext,1,0),ext);
 const pathExternal=String.raw`='C:\Folder\[Book.xlsx]Sheet'!A1`;assert.equal(translateFormula(pathExternal,1,0),pathExternal);
 setCell(s,'B2',"=SUM('ПЛАН [ЧЕРНОВИК]'!$A$1 : A2)");setCell(s,'C2',ext);assert.equal(read(b,s,'B2'),42);
 changeSheetStructure(s,'row','insert',0);const back=reopen(b),bs=back.sheets[0];assert.equal(read(back,bs,'B3'),42);assert.equal(bs.cells.B3.value,"=SUM('ПЛАН [ЧЕРНОВИК]'!$A$2 : A3)");assert.equal(bs.cells.C3.value,ext);
});
