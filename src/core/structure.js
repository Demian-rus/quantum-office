import {LIMITS,cellName,parseCell,invalidateGridGeometry} from './workbook.js';
import {mapSheetFormulaRefs} from './formulas.js';
import {shiftCharts} from './charts.js';
import {shiftConditionalRules} from './conditional.js';
import {shiftDataRules} from './validation.js';
import {shiftPrintArea} from './printing.js';
/** Bounded, atomic sheet structure operations. No silent clipping of populated cells. */





const MAX_BATCH=100;

/** Structural edits move even $-anchored references (unlike fill/copy). */
export function rewriteStructureFormula(formula,axis,mode,index,count=1,editedSheet=null){
 if(typeof formula!=='string'||!formula.startsWith('='))return formula;
 const key=editedSheet?.toLocaleUpperCase('ru-RU');
 const result=mapSheetFormulaRefs(formula,(full,qualified,[,lockCol,letters,lockRow,digits])=>{
  if(qualified!==null&&qualified.toLocaleUpperCase('ru-RU')!==key)return full;
  const source=parseCell(letters+digits);
  if(!source||source.row>=LIMITS.rows||source.col>=LIMITS.columns)return full;
  const old=axis==='row'?source.row:source.col;
  if(mode==='delete'&&old>=index&&old<index+count)return '#REF!';
  const shifted=mode==='insert'?(old>=index?old+count:old):(old>=index+count?old-count:old);
  if(shifted<0||shifted>=(axis==='row'?LIMITS.rows:LIMITS.columns))throw Error('Формула выходит за пределы листа');
  return axis==='row'?`${lockCol}${letters.toUpperCase()}${lockRow}${shifted+1}`:`${lockCol}${cellName(0,shifted).replace(/\d+$/,'')}${lockRow}${digits}`;
 },key);
 if(result.length>50000)throw Error('После перемещения формула превышает лимит');
 return result;
}

/**
 * Edit exactly one row/column. Build new cells and dimensions before touching sheet.
 * A filter is rejected until moving its range and selection rules can be proven safe.
 */
export function changeSheetStructure(sheet,axis,mode,index,count=1){
 if(!['row','col'].includes(axis)||!['insert','delete'].includes(mode))throw Error('Неизвестная структурная операция');
 const limit=axis==='row'?LIMITS.rows:LIMITS.columns;
 if(!Number.isInteger(index)||!Number.isInteger(count)||count<1||count>MAX_BATCH||index<0||index+count>limit)throw Error('Диапазон вне таблицы или больше 100');
 if(sheet.smartTable)throw Error('Для вставки/удаления строк сначала преобразуйте умную таблицу в обычный диапазон');
 if(sheet.autoFilter)throw Error('Сначала отключите автофильтр, затем изменяйте структуру');
 if((sheet.rectangleStyles||[]).length)throw Error('Сначала сбросьте крупные области оформления: перенос границ при вставке и удалении пока не поддерживается');
 // Validate the projected geometry before mutating any cell. Insertions may
 // shift or expand a merge; non-anchor deletions may shrink it.
 const newMerges=[];const last=index+count-1;
 for(const merge of sheet.merges||[]){
  const a=parseCell(merge.from),b=parseCell(merge.to);
  if(!a||!b)throw Error('Повреждённое объединение');
  const start=axis==='row'?a.row:a.col,end=axis==='row'?b.row:b.col;
  let nextStart=start,nextEnd=end;
  if(mode==='insert'){
   if(index<=start){nextStart+=count;nextEnd+=count;}
   else if(index<=end){nextEnd+=count;}
  }else if(last<start){nextStart-=count;nextEnd-=count;}
  else if(index<=end&&last>=start){
   if(index<=start)throw Error('Удаление диапазона с началом объединения запрещено: сначала разъедините ячейки');
   nextEnd-=Math.min(last,end)-index+1;
  }
  if(nextEnd>=limit)throw Error('Объединение выйдет за пределы листа');
  const r1=axis==='row'?nextStart:a.row,c1=axis==='col'?nextStart:a.col;
  const r2=axis==='row'?nextEnd:b.row,c2=axis==='col'?nextEnd:b.col;
  if((r2-r1+1)*(c2-c1+1)>2000)throw Error('Объединение превысит лимит 2000 ячеек');
  if(r1!==r2||c1!==c2)newMerges.push({from:cellName(r1,c1),to:cellName(r2,c2)});
 }
 const cells={};
 for(const [ref,cell] of Object.entries(sheet.cells)){
  const pos=parseCell(ref);if(!pos||pos.row>=LIMITS.rows||pos.col>=LIMITS.columns)throw Error('Недопустимый адрес ячейки');
  const previous=axis==='row'?pos.row:pos.col;
  if(mode==='delete'&&previous>=index&&previous<=last)continue;
  const destination=mode==='insert'?(previous>=index?previous+count:previous):(previous>last?previous-count:previous);
  if(destination>=limit)throw Error('Последняя строка или столбец содержит данные; вставка запрещена');
  const r=axis==='row'?destination:pos.row,c=axis==='col'?destination:pos.col;
  const value=rewriteStructureFormula(cell.value,axis,mode,index,count,sheet.name);
  cells[cellName(r,c)]={value,style:structuredClone(cell.style||{})};
 }
 const shiftedHyperlinks={};for(const [ref,url] of Object.entries(sheet.hyperlinks||{})){
  const p=parseCell(ref),old=axis==='row'?p.row:p.col;
  if(mode==='delete'&&old>=index&&old<=last)continue;
  const destination=mode==='insert'?(old>=index?old+count:old):(old>last?old-count:old);
  if(destination>=limit)throw Error('Нельзя перенести гиперссылку за пределы листа');
  shiftedHyperlinks[cellName(axis==='row'?destination:p.row,axis==='col'?destination:p.col)]=url;
 }
 // Axis metadata uses zero-based physical row/column coordinates. Shift all
 // sparse maps with the same projection, validating overflow before any write.
 const shiftAxisMap=(map,overflow)=>{
  const result={};for(const [key,value] of Object.entries(map||{})){
   const old=Number(key);if(mode==='delete'&&old>=index&&old<=last)continue;
   const next=mode==='insert'?(old>=index?old+count:old):(old>last?old-count:old);
   if(next>=limit)throw Error(overflow);
   result[next]=value;
  }
  return result;
 };
 const key=axis==='row'?'rowHeights':'columnWidths',hiddenKey=axis==='row'?'hiddenRows':'hiddenColumns';
 const stylesKey=axis==='row'?'rowStyles':'columnStyles';
 const shiftedDimensions=shiftAxisMap(sheet[key],'Последняя строка или столбец имеет пользовательский размер');
 const hidden=shiftAxisMap(sheet[hiddenKey],'Последняя строка или столбец скрыта: сначала отобразите её');
 const styles=shiftAxisMap(sheet[stylesKey],'Оформление строки или столбца выйдет за пределы листа');
 const freeze={...(sheet.freeze||{rows:0,cols:0})};
 const frozenKey=axis==='row'?'rows':'cols';
 if(mode==='insert'&&index<freeze[frozenKey])freeze[frozenKey]+=count;
 if(mode==='delete'&&index<freeze[frozenKey])freeze[frozenKey]-=Math.min(count,freeze[frozenKey]-index);
 if(freeze[frozenKey]>10)throw Error('Нельзя увеличить закреплённую область более 10 строк или столбцов');
 const nextCharts=shiftCharts(sheet,axis,mode,index,count);
 const nextConditions=shiftConditionalRules(sheet,axis,mode,index,count);
 const nextValidationRules=shiftDataRules(sheet,axis,mode,index,count);
 const nextPrintSettings=shiftPrintArea(sheet,axis,mode,index,count);
 // Existing data and schema remain unchanged if even one step above failed.
 if(sheet[stylesKey]!==undefined)sheet[stylesKey]=styles;
 sheet.printSettings=nextPrintSettings;sheet.validations=nextValidationRules;sheet.conditionalRules=nextConditions;sheet.charts=nextCharts;sheet.cells=cells;sheet.hyperlinks=shiftedHyperlinks;sheet[key]=shiftedDimensions;sheet[hiddenKey]=hidden;sheet.freeze=freeze;sheet.merges=newMerges;
 invalidateGridGeometry(sheet);
 return {axis,mode,index,count,changed:Object.keys(cells).length};
}
