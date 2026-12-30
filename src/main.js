import {ps02Top,ps02Inspector,ps02Context,ps02WireLayout,ps02LayerRows} from './core/ps02-layout.js';
import {ps02Anchor,ps02PlaceAnchor,ps02BindViewport,ps02Shortcut,ps04FitArea,ps04QueueFit} from './core/ps02-viewport.js';
import {psRenderPage,qoPsExportDialog} from './core/ps-export.js';
import {psTemplateCatalog,psTemplatePage,psStudioImage,PS_BACKGROUNDS,psBackdrop,psPaintBackdrop,PS_ELEMENTS,psMakeElement,PS_PALETTES,psApplyPalette} from './core/ps-catalog.js';
import {psCoverCrop,psDecodePhoto} from './core/studio-photo.js';
import {psUiCommand,psStudioGallery,psTemplateLibrary,psFilterTemplateGrid,psPageStrip,psNewPageDimensions,psAdaptPage,psUserDesigns} from './core/photo-studio-workspace.js';
import {installSheetFormulaLinks} from './core/sheet-formula-links.js';
import {studioGroupInspectorMarkup} from './core/studio-inspector.js';
import {wfViewGet,wfViewPut,qoCreateLayoutPrefs,qoApplyShellLayout,qoShowLayoutSettings,qoFilterHomeBooks} from './core/workspace-layout.js';
import {qaController,qaSettings,qaWebPrefs,qaReleaseAbout} from './core/appearance-settings.js';
import {QO_SLIDES_LIMITS,qoCheckSlidesGrowth,qoEncodeSlides,qoDecodeSlides,qoSlidesDraftWithinBudget,qoSlidesApplyView} from './core/office-slides.js';
import {STUDIO_FONTS,studioTextFont,layoutStudioText,rgbaStudioColor,psTypeKnownFonts,psTypeLoadFor,psTypePaint,psTypeRebaseRuns} from './core/studio-text.js';
import {psPhotoMoreInspector,psPhotoNumeric,psDrawPhotoLayer,psInstallPhotoEditing} from './core/ps-photo-editor.js';
import {PHOTO_ADVANCED,PHOTO_LIMITS,fitPhotoCrop,movePhotoCrop,zoomPhotoCrop,framePhotoCrop,resizePhotoCrop,adjustPhotoPixels,adjustPhotoPixelsAsync} from './core/studio-photo.js';
import {PHOTO_DEFAULTS,photoFilter,photoCrop,rotatePoint,validateStudioProject,studioConstruction,studioLineReadout,qoPhotoHistoryStrokes,qoPhotoPruneImages} from './core/studio-model.js';
import {addChart,chartData,chartSVG,changeChart,removeChart,suggestChartRange,chartLayout,CHART_MIN_WIDTH,CHART_MIN_HEIGHT,chartOptions,CHART_COLORS,linearRegression,regressionLabel,quadraticRegression,quadraticLabel} from './core/charts.js';
import {addConditionalRule,removeConditionalRule,prepareConditionalScales,conditionalFill} from './core/conditional.js';
import {addDataRule,deleteDataRule,validationAt} from './core/validation.js';
import {printSettings,changePrintSettings,selectedPrintArea,planPrint,printHTML} from './core/printing.js';
import {smartTableRange,createSmartTable,appendSmartTableRow,extendSmartTableAfterEntry,removeSmartTable,cellHyperlink,setHyperlink,removeHyperlink,filterConditionMatches,validFilterRule,newWorkbook,newSheet,currentSheet,duplicateWorksheet,moveWorksheet,reorderWorksheet,getCell,setCell,setTypedCell,setStyle,refsBetween,rectangle,referencedFromOtherSheet,displayedValue,valuesTSV,pasteTSV,importCSV,exportCSV,validateWorkbook,createExample,createScheduleTemplate,createJournalTemplate,createBudgetTemplate,cellName,parseCell,LIMITS,fillSelection,fillTypedSelection,fillTypedAreas,fillAreasDirection,extendFillHandle,resultOf,sortSelectedRows,findCells,findWorkbookCells,planWorkbookReplacement,applyWorkbookReplacement,replaceAllText,clearFormatting,clearCellValues,planAutoSum,filterRange,filterRowVisible,setFreeze,setAutoFilter,setFilterValue,gridGeometry,firstVisibleIndex,columnWidth,rowHeight,setColumnWidth,setRowHeight,DIMENSIONS,rowVisible,columnVisible,setHidden,showAllHidden,mergeAt,mergeCells,unmergeCells,applyBorderPreset,setWholeSheetAlignment,setBulkColumnStyle,setRectangleStyle,getEffectiveStyle,resolveBorderSide,invalidateGridGeometry,FONT_FAMILIES } from './core/workbook.js';
import {validateWorkspace,awaitWorkspaceRestoreAccess,beginWorkspaceWriter,assertWorkspaceWritable,restoreStorageSnapshot,loadWorkspace,saveWorkspace,newWorkspace,encodeBook,decodeBook,encodeWorkspace,decodeWorkspace,STORE_KEY,PREVIOUS_KEY} from './core/store.js';
import {encodeOfficeBackup,decodeOfficeBackup,encodeOfficeBackupWithBank,decodeOfficeBackupWithBank,OFFICE_BACKUP_V3} from './core/office-backup.js';
import {importXLSX,exportXLSX} from './core/xlsx.js';
import {copyCells,pasteCells,pasteValuesCells,moveCells} from './core/clipboard.js';
import {changeSheetStructure} from './core/structure.js';
import {planTextToColumns,applyTextToColumns,planRemoveDuplicates,applyRemoveDuplicates} from './core/data-transform.js';
import {createWorkbookRecalculator,sheetAggregateLabel} from './core/recalculation.js';
import {assertQBookByteSize,openDirectQBook,readDirectFileText,writeVerifiedQBook} from './core/direct-file.js';












const app=document.getElementById('app');
if(!document.documentElement.dataset.qoArtDirection)installSheetFormulaLinks(app);
const qoShellPrefs=qoCreateLayoutPrefs({defaultNavigation:['precision','professional'].includes(document.documentElement.dataset.qoArtDirection)?'vertical':'horizontal',onChange(detail){
 qoApplyShellLayout(app,qoShellPrefs,page);
 globalThis.dispatchEvent(new CustomEvent('qo-layout-changed',{detail}));
}});
globalThis.qoLayoutPrefs=qoShellPrefs;
globalThis.qoOpenLayoutSettings=()=>qoShowLayoutSettings(document,qoShellPrefs,page);
let qoLayoutHeaderSizer=null;
function qoMeasureShellHeader(){
 qoLayoutHeaderSizer?.disconnect();
 if(typeof ResizeObserver!=='function')return;
 const bar=app.querySelector('.qo-unified-shell');if(!bar)return;
 const nav=bar.querySelector('.modules'),strip=nav?.parentElement,trigger=strip?.querySelector('.qo-section-trigger');
 const fit=()=>{
  const h=bar.getBoundingClientRect().height;if(h>0)app.style.setProperty('--qo-layout-top',h+'px');if(!strip||!trigger)return;
  const tabs=[...nav.querySelectorAll('.module')];for(const tab of tabs)tab.removeAttribute('data-wf-overflow');
  bar.removeAttribute('data-wf-all-named');
  if(getComputedStyle(strip).display!=='flex'||!trigger.offsetWidth)return;
  const style=getComputedStyle(nav),gap=parseFloat(style.columnGap)||0,pad=(parseFloat(style.paddingInlineStart)||0)+(parseFloat(style.paddingInlineEnd)||0);
  const widths=tabs.map(b=>{const cs=getComputedStyle(b);return b.getBoundingClientRect().width+(parseFloat(cs.marginInlineStart)||0)+(parseFloat(cs.marginInlineEnd)||0);});
  const required=widths.reduce((a,x)=>a+x,0)+gap*(tabs.length-1)+pad;
  if(tabs.every(b=>!b.querySelector('span')||b.querySelector('span').offsetWidth>0)&&required<=strip.clientWidth+.5){bar.setAttribute('data-wf-all-named','');return;}
  const space=nav.clientWidth-pad+.5,active=tabs.findIndex(b=>b.hasAttribute('aria-current'));let used=active<0?0:widths[active],count=active<0?0:1;
  // The QX mark already opens Home. Preserve the active destination and all
  // one-click editors that fit; move whole buttons only, never clip a hit area.
  const order=tabs.map((_,i)=>i).filter(i=>i!==active);if(order[0]===0)order.push(order.shift());
  for(const i of order){const cost=widths[i]+(count?gap:0);if(used+cost<=space){used+=cost;count++;}else tabs[i].setAttribute('data-wf-overflow','');}
 };
 qoLayoutHeaderSizer=new ResizeObserver(fit);
 qoLayoutHeaderSizer.observe(bar);if(strip)qoLayoutHeaderSizer.observe(strip);
}
/** Only validated, fixed border enums become CSS. */
function borderCSS(side,edge){
 if(!edge)return '';
 const line=edge.line;
 const width=['medium','mediumDashed','mediumDashDot','mediumDashDotDot'].includes(line)?2:
  line==='thick'?3:line==='double'?3:1;
 const type=line==='double'?'double':line==='dotted'?'dotted':
  ['dashed','mediumDashed','dashDot','dashDotDot','mediumDashDot','mediumDashDotDot','slantDashDot'].includes(line)?'dashed':'solid';
 return `border-${side}:${width}px ${type} ${edge.color};`;
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const niceDate=s=>{try{return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(s));}catch{return '—'}};
const dateNow=()=>new Date().toISOString();
const cellH=29,cellW=116,rowW=54,headerH=31;
let workspace;try{if(!qoNativeDesktop)beginWorkspaceWriter(globalThis.localStorage,globalThis.navigator?.locks,window);workspace=loadWorkspace();}catch{workspace=newWorkspace();}
// Session-local only: never stored in user books, autosave, or Undo snapshots.
const recalculator=createWorkbookRecalculator();
let templateKind='sheet';
let qoRouteRevision=0,qoLastRenderedPage='',qoBankReturnPage='home';
let page='home', activeRibbon='home', activeCell='A1', rangeEnd='A1', editing=null,mouseSelecting=false;
let pendingColorSelection=null, activePalette=null, borderMenuOpen=false;
const FONT_TOP=['Arial','Calibri','Segoe UI','Times New Roman','Verdana'];
const FONT_OTHERS=FONT_FAMILIES.filter(name=>!FONT_TOP.includes(name)).sort((a,b)=>a.localeCompare(b,'ru',{sensitivity:'base'}));
const qoReadSetting=(key,fallback)=>{try{const value=localStorage.getItem(key);return value===null?fallback:JSON.parse(value);}catch{return fallback;}};
const qoWriteSetting=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
let fontDropdownOpen=false;
let lastFontSelected=qoReadSetting('quantum-office-last-font-v2',null);
let recentColors=qoReadSetting('quantum-office-recent-colors-v2',[]);
if(!Array.isArray(recentColors))recentColors=[];
recentColors=recentColors.filter(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)).slice(0,10);
const rememberColor=color=>{const c=String(color||'').toUpperCase();if(!/^#[0-9A-F]{6}$/.test(c))return;
 recentColors=[c,...recentColors.filter(x=>x.toUpperCase()!==c)].slice(0,10);
 qoWriteSetting('quantum-office-recent-colors-v2',recentColors);
};
function qoFontMenu(){if(!fontDropdownOpen||activeRibbon!=='home')return '';
 const chosen=getEffectiveStyle(sheet(),activeCell).fontFamily||'Aptos';
 const fontRow=name=>'<button type="button" role="option" tabindex="-1" class="font-item'+(name===chosen?' selected':'')+'" aria-selected="'+(name===chosen)+'" data-action="font-pick" data-value="'+esc(name)+'" title="'+esc(name)+'"><span class="font-sample" style="font-family:\''+esc(name)+'\',sans-serif">'+esc(name)+'</span>'+(chosen===name?'<span class="font-check">✓</span>':'')+'</button>';
 const last=FONT_FAMILIES.includes(lastFontSelected)?lastFontSelected:null;
 const remainder=FONT_OTHERS.filter(name=>name!==last);
 return '<div class="font-menu"><div class="font-menu-title">Шрифт <button data-action="font-menu-close" aria-label="Закрыть список шрифтов" title="Закрыть список шрифтов">'+qoWorkIcon('x',16)+'</button></div>'+
 '<div class="font-menu-scroll" id="qo-sheet-font-options" role="listbox" aria-label="Шрифт ячейки"><div class="font-section-title">Популярные</div>'+FONT_TOP.filter(name=>name!==last).map(fontRow).join('')+
 '<div class="font-menu-divider"></div><div class="font-section-title">Последний выбранный</div>'+(last?fontRow(last):'<div class="font-menu-hint">Шрифт ещё не выбран</div>')+
 '<div class="font-menu-divider"></div><div class="font-section-title">Все шрифты · по алфавиту</div>'+remainder.map(fontRow).join('')+'</div>'+
 '<div class="font-menu-foot">Вид шрифта зависит от наличия гарнитуры в системе</div></div>';
}
function qoFocusSheetFont(){document.getElementById('font-picker-trigger')?.focus({preventScroll:true});}
function qoCloseSheetFonts(restore=false){
 fontDropdownOpen=false;document.querySelector('.sheet-page .font-menu')?.remove();
 const b=document.getElementById('font-picker-trigger');b?.setAttribute('aria-expanded','false');b?.removeAttribute('aria-controls');if(restore)qoFocusSheetFont();
}
function qoFocusFontOption(){const list=document.querySelector('.sheet-page .font-menu [role=listbox]');(list?.querySelector('[aria-selected=true]')||list?.querySelector('[role=option]'))?.focus();}
function qoPickFont(name){if(!FONT_FAMILIES.includes(name))return;
 lastFontSelected=name;qoWriteSetting('quantum-office-last-font-v2',name);
 fontDropdownOpen=false;applyStyle({fontFamily:name});render();
}

let scrollLeft=0,scrollTop=0,undoStacks=new Map(),redoStacks=new Map(),statusMessage='',storeWarning=false;
const directFiles=new Map(),dirtyFiles=new Set(),savingBooks=new Set();
let searchTerm='',replaceTerm='',findIndex=-1,showFind=false,searchScope='sheet';
let resizeDrag=null, filterColumn=null;
let internalClipboard=null;
let chartDrawerOpen=false,selectedChartId=null,chartDrag=null;
let smartTableHelpOpen=false,smartTableHelpTrigger="help-open"; function closeSmartTableHelp(){smartTableHelpOpen=false;render();(document.querySelector("[data-action="+smartTableHelpTrigger+"]")||document.querySelector("[data-action=help-open]"))?.focus({preventScroll:true});}
let linkEditorRef=null;
let conditionalPanelOpen=false;
let validationPanelOpen=false;
let printOpen=false;
let dataTool=null;
let wfSheetOpened=false,extraRanges=[],extraRangeSheetId=null,sizeContext=null,fillDrag=null;
function book(){return workspace.books.find(b=>b.id===workspace.active)||null;}
function sheet(){return book()?currentSheet(book()):null;}
// Keep the legacy boolean error argument; new callers can choose a semantic tone.
function status(message,tone=false){
 const severity=tone===true?'error':['error','warning','success'].includes(tone)?tone:'info';
 statusMessage=message;const node=document.getElementById('toast');if(!node)return;delete node.dataset.wfFile;const inkBank=document.querySelector('.qw-bank-edit-dialog[data-ink02-compact] [data-bank-ink-mount] iframe'),inkStudio=document.querySelector('.ms-handwriting .ms-ink-frame');const desk=inkBank||inkStudio,inkHost=desk?.studioInk||(inkBank?globalThis.QuantumOfficeInkHost:null);if(desk?.getClientRects().length&&inkHost?.notice&&['info','success'].includes(severity)){inkHost.notice(message,severity);node.classList.remove('active');return;}
 node.textContent=message;node.className='toast'+(severity==='error'?' bad':severity==='info'?'':' '+severity)+' active';
 node.dataset.tone=severity;node.setAttribute('role',severity==='error'?'alert':'status');
 node.setAttribute('aria-live',severity==='error'?'assertive':'polite');node.setAttribute('aria-atomic','true');
 clearTimeout(status.timer);status.timer=setTimeout(()=>node.classList.remove('active'),3100);
}
let qoWriterSavedLocal=true,qoSlidesSavedLocal=true;
function qxLocalIndicator(node,ok,copied,failed,tip){
 // No per-keystroke announcement and no optimistic "file saved" for a cache write.
 const text=ok?copied:failed,state=ok?'draft':'error';
 if(node.textContent!==text)node.textContent=text;
 if(node.dataset.qxWrite!==state)node.dataset.qxWrite=state;
 if(node.title!==tip)node.title=tip;
}
function wfSaveName(area){
 const formats={sheet:'QBOOK',writer:'QDOC',slides:'QSLIDES',photo:'QSTUDIO',diagnostics:'QDIAG',work:'QWORK'};
 return formats[area]?'Сохранить '+formats[area]:area==='studio'?'В библиотеку':area==='bank'?'Сохранить':'Сохранить';
}
function updateSaveIndicator(){
 const n=document.querySelector('#storage-indicator');if(!n)return;
 if(page==='studio'){n.textContent=materialSaveLabel();const save=document.querySelector('.global-bar [data-action="save"]');if(save){save.disabled=!materialSession.doc||materialSession.screen!=='editor';save.title=save.disabled?'Сначала откройте материал':'Сохранить материал в библиотеке Studio';}return;}
 if(page==='illustrations'){n.textContent='Банк иллюстраций';return;}
 if(page==='home'||page==='templates'){n.textContent='Рабочее место';return;}
 if(page==='sheet'&&savingBooks.has(book()?.id)){n.textContent='Запись QBOOK…';return;}
 if(page==='bank'){n.textContent='Локальный банк заданий';return;}
 if(page==='photo'&&typeof psSessionDoc!=='undefined'&&psSessionDoc){let label=psDraftStatusText();if(qoNativeDesktop&&qoPhotoDraftSaved&&globalThis.qoDraftStatusSummary)label=globalThis.qoDraftStatusSummary();qxLocalIndicator(n,qoPhotoDraftSaved,label,label,'Черновик проекта на устройстве. Для редактируемого файла используйте QSTUDIO, для изображения — Экспорт.');if(!qoPhotoDraftSaved&&psPendingDraftCount)n.dataset.qxWrite='pending';return;}
 if(typeof qoNativeDesktop!=='undefined'&&qoNativeDesktop&&globalThis.qoDraftStatus){n.textContent=(globalThis.qoDraftStatusSummary?.()||globalThis.qoDraftStatus());n.title='Нативная запись подтверждается после транзакции SQLite';return;}
 if(page==='diagnostics'){n.textContent=qoWriterSavedLocal?'Черновик диагностики':'Диагностика не записана';return;}
 if(page==='work'){n.textContent=qwStorageError?'Работа не записана':'Черновик работы';return;}
 if(page==='writer'){
  qxLocalIndicator(n,qoWriterSavedLocal,'● Черновик текста в браузере','⚠ Текст не записан в браузер','Локальная копия не заменяет файл QDOC или общую резервную копию');
  return;
 }
 if(page==='slides'){
  qxLocalIndicator(n,qoSlidesSavedLocal,'● Черновик презентации в браузере','⚠ Презентация не записана в браузер','Для надёжного хранения сохраните QSLIDES или резервную копию');
  return;
 }
 if(page==='photo'){
  qxLocalIndicator(n,qoPhotoDraftSaved,'● Черновик Фото в браузере','⚠ Черновик Фото не записан','Для надёжного хранения сохраните QSTUDIO или резервную копию');
  return;
 }
 const b=book(),linked=b&&directFiles.has(b.id);
 n.textContent=linked?
  (dirtyFiles.has(b.id)?'● Изменено · не сохранено на диск':'✓ Файл проверен на диске')+
   (storeWarning?' · нет автосохранения браузера':''):
  storeWarning?'⚠ Черновик не записан':'● Черновик в браузере';
 n.title=storeWarning?
  String(storeWarning):
  'Черновики браузера не заменяют отдельные резервные копии.';
}
function persist(){try{saveWorkspace(workspace);storeWarning=false;}catch(e){storeWarning=(e?.message||'Память браузера недоступна')+' Сохраните отдельный файл или архив.';status(storeWarning,true);}updateSaveIndicator();}
function changed(){if(book()){book().updated=dateNow();dirtyFiles.add(book().id);}syncHistoryButtons();persist();if(page==='sheet'){if(chartDrawerOpen)refreshChartPreview();refreshSheetCharts();}}
/** Failed operations must not leave partially written cells, a bogus Undo step
 * or a cleared Redo stack. A single snapshot serves both undo and rollback. */
function transact(callback){
 const active=book();if(!active)return;
 const id=active.id,index=workspace.books.findIndex(b=>b.id===id);
 const original=structuredClone(active);
 const oldUndo=undoStacks.get(id),oldRedo=redoStacks.get(id);
 const next=[...(oldUndo||[]),original];if(next.length>50)next.shift();
 undoStacks.set(id,next);redoStacks.set(id,[]);
 try{
  callback();
  for(const part of active.sheets)invalidateGridGeometry(part);
  recalculator.reconcile(active,original);
 }catch(error){
  workspace.books[index]=original;
  if(oldUndo)undoStacks.set(id,oldUndo);else undoStacks.delete(id);
  if(oldRedo)redoStacks.set(id,oldRedo);else redoStacks.delete(id);
  for(const part of original.sheets)invalidateGridGeometry(part);
  recalculator.reset();
  throw error;
 }
 changed();
}
function replaceBook(fromHistory,toHistory,verb){
 const b=book();if(!b)return false;
 const stack=fromHistory.get(b.id)||[];
 if(!stack.length){status(verb==='undo'?'Нечего отменять':'Нечего повторять');return false;}
 const replacement=stack.pop();fromHistory.set(b.id,stack);
 const other=toHistory.get(b.id)||[];other.push(structuredClone(b));toHistory.set(b.id,other);
 workspace.books[workspace.books.findIndex(x=>x.id===b.id)]=replacement;
 recalculator.reset();dirtyFiles.add(b.id);persist();render();
 document.getElementById('grid-scroll')?.focus({preventScroll:true});
 status(verb==='undo'?'Действие отменено':'Действие повторено');
 return true;
}
function syncHistoryButtons(){const id=book()?.id;for(const [action,stack] of [['undo',undoStacks],['redo',redoStacks]]){for(const el of document.querySelectorAll('.ribbon [data-action="'+action+'"]')){const available=!!id&&(stack.get(id)?.length||0)>0;el.disabled=!available;el.setAttribute('aria-disabled',String(!available));}}}
function undo(){return replaceBook(undoStacks,redoStacks,'undo');}
function redo(){return replaceBook(redoStacks,undoStacks,'redo');}
let qoRouteRequest=0;
function route(target){
 if(target!==page&&!commitEditor())return;
 const request=++qoRouteRequest;
 if(target===page&&qoEducationAreas.includes(page))return;
 if(target!==page){
  if(document.querySelector('.qw-equation-editor:modal,.ms-illustration:modal')){
   status('Примените изменения или закройте вложенный редактор.');return;
  }
  if(page==='studio'&&(materialSession.busy||materialInkBusy())){status('Дождитесь завершения операции Studio');return;}
  if(page==='work'&&qwStorageError&&!qwCorrupt&&!qwPersist()){status(qwStorageError,true);return;}
  const nativeDraft=page==='work'&&qoNativeDesktop&&globalThis.qoDraftStorage;
  const save=page==='studio'&&(materialSession.pending||materialSession.dirty)?materialFlush():
   nativeDraft&&(nativeDraft.pending||nativeDraft.error)?nativeDraft.flush():null;
  if(save){
   const from=page;
   void save.then(()=>{
    if(nativeDraft?.error)throw Error(nativeDraft.error);
    if(request===qoRouteRequest&&page===from)route(target);
   }).catch(error=>{if(request===qoRouteRequest)status('Переход остановлен. Не удалось сохранить изменения: '+(error.message||error),true);});
   return;
  }
  if(!qwCanNavigate())return;
  if(page==='diagnostics'&&typeof qdLeaveAudienceView==='function')qdLeaveAudienceView();
  qoRememberEducationView();
  if(page==='studio')materialRememberPosition();
  qwReleaseMode(document.getElementById('qw-dialog'));
  if(target==='bank')qoBankReturnPage=page==='work'?'work':'home';
  qoRouteRevision++;document.getElementById('qw-dialog')?.remove();
 }
 if(page==='sheet')wfRememberSheet();if(page==='photo')wfPhotoRemember();
 qoPhotoStopPicker(false);if(page==='photo')qoPhotoCancelCrop(false);if(page==='writer'){const ed=document.getElementById('qo-writer-page'),title=document.getElementById('qo-writer-title');if(ed&&(qoWriterDraftHTML(ed)!==qoWriter.html||title&&title.value.trim()!==qoWriter.name))qoPersistWriter();}if(target==='home'){page='home';render();return;}if(target==='sheet'){page='sheet';if(!wfSheetOpened){const last=wfViewGet('active','sheet');if(last&&workspace.books.some(b=>b.id===last.id))workspace.active=last.id;}if(!book()){if(!workspace.books.length){createBook();return;}workspace.active=workspace.books[0].id;}if(!wfSheetOpened)wfRecallSheet(book());render();return;}page=target;render();}
function createBook(example=false){if(!commitEditor())return;const b=example==='schedule'?createScheduleTemplate():example==='journal'?createJournalTemplate():example==='budget'?createBudgetTemplate():example?createExample():newWorkbook();workspace.books.unshift(b);workspace.active=b.id;page='sheet';activeCell=rangeEnd='A1';scrollLeft=scrollTop=0;persist();render();}
function openBook(id){const b=workspace.books.find(x=>x.id===id);if(!b||!commitEditor())return;wfRememberSheet();workspace.active=id;page='sheet';activeCell=rangeEnd='A1';scrollLeft=scrollTop=0;extraRanges=[];extraRangeSheetId=null;wfRecallSheet(b);render();}
function removeBook(id){const b=workspace.books.find(x=>x.id===id);if(!b||!confirm(`Удалить «${b.name}» из рабочего пространства? Скачанные файлы не будут удалены.`))return;directFiles.delete(id);dirtyFiles.delete(id);workspace.books=workspace.books.filter(x=>x.id!==id);workspace.active=workspace.books[0]?.id||null;if(!workspace.books.length)page='home';persist();render();}
function cloneBook(id){const orig=workspace.books.find(x=>x.id===id);if(!orig)return;const copy=structuredClone(orig), fresh=newWorkbook();copy.id=fresh.id;copy.name=`${copy.name} — копия`;copy.created=copy.updated=dateNow();workspace.books.unshift(copy);workspace.active=copy.id;activeCell=rangeEnd='A1';extraRanges=[];extraRangeSheetId=null;scrollTop=scrollLeft=0;persist();page='sheet';render();}
/** Rename a library card without opening its workbook or changing cell data. */
function renameBookInline(id,button){
 const item=workspace.books.find(b=>b.id===id),card=button.closest('.file-card,.d06-doc-row');
 if(!item||!card||card.querySelector('.file-card-rename'))return;
 const form=document.createElement('form');form.className='file-card-rename';
 const input=document.createElement('input');input.type='text';input.maxLength=200;
 input.setAttribute('aria-label','Новое название книги');input.value=item.name;
 const ok=document.createElement('button');ok.type='submit';ok.textContent='Сохранить';
 const cancel=document.createElement('button');cancel.type='button';cancel.className='cancel-rename';cancel.textContent='Отмена';
 cancel.addEventListener('click',()=>form.remove());
 input.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();form.remove();}});
 form.addEventListener('submit',e=>{
  e.preventDefault();const title=input.value.trim();
  if(!title){status('Название книги не может быть пустым',true);input.focus();return;}
  if(title!==item.name){item.name=title;item.updated=dateNow();dirtyFiles.add(item.id);persist();}
  render();
 });
 form.append(input,ok,cancel);
 const menu=card.querySelector('.d06-doc-actions');
 if(menu){menu.open=false;card.append(form);}else card.querySelector('.file-card-actions').before(form);
 input.focus();input.select();
}
function safeFile(s){return String(s).replace(/[\\/:*?"<>|]/g,'_').slice(0,90)||'quantum-office';}
// A file acknowledgement belongs to the exported snapshot, never to the next edit.
let wfFileInteraction=0;
function wfDismissFileNotice(){++wfFileInteraction;const n=document.querySelector('#toast[data-wf-file]');if(n){delete n.dataset.wfFile;n.classList.remove('active');}}
for(const type of ['pointerdown','keydown','input'])document.addEventListener(type,wfDismissFileNotice,true);
function wfFileNotice(message){status(message);const n=document.getElementById('toast');if(n)n.dataset.wfFile='true';}
function download(name,text,mime,{quietSuccess=false}={}){const blob=new Blob([text],{type:mime}),epoch=wfFileInteraction,routeId=qoRouteRevision;if(qoNativeDesktop)return qoNativeSave(name,blob).then(saved=>{if(!saved)status('Сохранение отменено');else if(!quietSuccess&&routeId===qoRouteRevision)wfFileNotice(epoch===wfFileInteraction?'Файл сохранён':'Сохранена экспортированная копия «'+name+'».');return saved;}).catch(e=>{status('Файл не сохранён: '+e.message,true);return false;});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);if(!quietSuccess)wfFileNotice('Скачивание запрошено. Проверьте файл на диске.');}
async function saveBook(asNew=false){
 if(!commitEditor())return;const b=book();if(!b)return;
 let serialized;try{serialized=encodeBook(b);assertQBookByteSize(serialized);}catch(error){status(error.message||'Книга не сохранена',true);return;}
 const id=b.id,filename=`${safeFile(b.name)}.qbook`;
 if(savingBooks.has(id)){status('Сохранение этой книги уже выполняется',true);return;}
 if(qoNativeDesktop||typeof window.showSaveFilePicker!=='function'){
  if(directFiles.has(id)){status('Прямое сохранение недоступно; связанный файл не изменён',true);return;}
  savingBooks.add(id);updateSaveIndicator();try{await download(filename,serialized,'application/json');
   if(!qoNativeDesktop)wfFileNotice('Скачивание .qbook запрошено — проверьте загрузки. Запись не подтверждена.');
  }finally{savingBooks.delete(id);updateSaveIndicator();}return;
 }
 savingBooks.add(id);updateSaveIndicator();
 try{
  let link=asNew?null:directFiles.get(id);
  if(!link){
   const handle=await window.showSaveFilePicker({suggestedName:filename,types:[{description:'Quantum Office book',accept:{'application/json':['.qbook']}}]});
   const previous=await readDirectFileText(handle);
   if(previous!==''&&previous!==serialized)throw Error('Выбранный файл уже содержит другие данные. Перезапись запрещена — выберите другое имя.');
   link={handle,text:previous};
  }
  await writeVerifiedQBook(link.handle,link.text,serialized);
  const current=workspace.books.find(x=>x.id===id);
  if(current){
   directFiles.set(id,{handle:link.handle,text:serialized});
   const upToDate=encodeBook(current)===serialized;
   if(upToDate)dirtyFiles.delete(id);else dirtyFiles.add(id);
   updateSaveIndicator();
   if(page==='sheet'&&book()?.id===id){if(upToDate)wfFileNotice('Файл сохранён и проверен на диске');else status('Предыдущая версия сохранена. Есть новые несохранённые изменения.','warning');}
  }
 }catch(error){if(error.name!=='AbortError')status(error.message||'Запись не удалась. Проверьте файл на диске.',true);else if(page==='sheet'&&book()?.id===id)status('Сохранение отменено. Файл не изменён.');}
 finally{savingBooks.delete(id);updateSaveIndicator();}
}
async function openBookFromDisk(){
 if(!commitEditor())return;
 if(typeof window.showOpenFilePicker!=='function'){status('Прямое открытие недоступно. Используйте обычный импорт .qbook без привязки к файлу.',true);return;}
 try{
  const [handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'Quantum Office book',accept:{'application/json':['.qbook']}}]});
  if(!handle)return;
  const {book:loaded,text}=await openDirectQBook(handle);
  const imported=structuredClone(loaded);imported.id=newWorkbook().id;
  workspace.books.unshift(imported);workspace.active=imported.id;
  directFiles.set(imported.id,{handle,text});dirtyFiles.delete(imported.id);
  page='sheet';activeCell=rangeEnd='A1';scrollLeft=scrollTop=0;
  recalculator.reset();persist();render();
  status('Файл с диска открыт. Изменения записываются только по команде «Сохранить».');
 }catch(error){if(error.name!=='AbortError')status(error.message||'Ошибка открытия',true);}
}
const officeBackupScope='QBACKUP: все книги таблиц, текущие текст (включая его диагностику), презентация и проект «Фото». Банк заданий вложен как отдельная копия QWBANK. Редакторы и вложенный Банк восстанавливаются двумя отдельными действиями. Материалы Studio и Банк иллюстраций требуют двух отдельных QMCATALOG. Работы, личные вопросы, журнал преподавателя, непринятые рукописи, внешние файлы и настройки не входят.';
let qoOfficeBankHandoff=null;
const qoOfficeArchiveFormat=format=>['quantum-office-backup-v1','quantum-office-backup-v2','quantum-office-backup-v3'].includes(format);
async function backup(){
 if(!commitEditor())return;
 if(page==='writer')qoPersistWriter();
 if(page==='slides')qoPersistSlides();
 if(page==='photo')qoPhotoPersist();
 try{
  status('Снимок банка заданий и расчёт SHA-256…');
  await qwBankOpen();
  const bank=await qwBankRepository.createVerifiedBackup();
  status('Проверка архива четырёх редакторов и банка…');
  const content=await encodeOfficeBackupWithBank(workspace,qoWriter,qoSlides,qoPhotoState(),bank);
  const saved=await download('Quantum-Office-редакторы-и-банк-'+new Date().toISOString().slice(0,10)+'.qbackup',
   content,'application/json;charset=utf-8');
  if(qoNativeDesktop&&!saved)return;
  if(!qoNativeDesktop)status('Архив с банком SHA-256 подготовлен. Скачивание запрошено; проверьте файл на диске. Восстановление разделяется по хранилищам.','success');
 }catch(error){status('Не удалось создать QBACKUP. '+(error.message||'Ошибка сохранения'),true);}
}
/* A failed import must never leave half-restored documents or overwritten local drafts. */
function qoRestoreOfficeBackup(snapshot){
 assertWorkspaceWritable(workspace);
 const originalStudio=qoPhotoState();
 const keys=[STORE_KEY,PREVIOUS_KEY,qoWriterKey,qoSlidesKey,qoPhotoStorageKey];
 const previous=new Map(keys.map(key=>[key,localStorage.getItem(key)]));
 const writer=structuredClone(snapshot.writer);
 writer.html=qoSafeRich(writer.html);
 // A portable archive is a replacement even if all its document bytes match.
 delete writer._wfWriterLocal;
 const restoredWriterRecord=globalThis.crypto?.randomUUID?wfWriterEnvelope(writer):writer;
 const slides=structuredClone(snapshot.slides);
 const studio=structuredClone(snapshot.studio);
 const next=snapshot.workspace;next.active=next.books[0]?.id??null;
 const photoRaw=JSON.stringify(snapshot.psStudioPointer?{version:2,psDraftPointer:snapshot.psStudioPointer}:studio);
 if(qoNativeDesktop){
  const entries=[[STORE_KEY,JSON.stringify(next)],[qoWriterKey,JSON.stringify(restoredWriterRecord)],[qoSlidesKey,JSON.stringify(slides)],[qoPhotoStorageKey,photoRaw]];
  const old=previous.get(STORE_KEY);if(old&&old!==entries[0][1])try{validateWorkspace(JSON.parse(old));entries.push([PREVIOUS_KEY,old]);}catch{}
  return globalThis.qoDraftStorage.replaceDrafts(entries).then(()=>{qoPhotoApplyState(studio);publish();});
 }
 try{
  localStorage.setItem(qoWriterKey,JSON.stringify(restoredWriterRecord));
  localStorage.setItem(qoSlidesKey,JSON.stringify(slides));
  localStorage.setItem(qoPhotoStorageKey,photoRaw);
  qoPhotoApplyState(studio);
  // Commit Sheets last. No stale full-workspace write is needed for rollback.
  saveWorkspace(next);
 }catch(error){
  const exact=restoreStorageSnapshot(globalThis.localStorage,previous);
  try{qoPhotoApplyState(originalStudio);}catch{}
  throw Error((exact?'Восстановление отменено; прежние черновики проверены. ':'Не все прежние черновики удалось вернуть. Не закрывайте окно; сохраните открытые документы отдельными файлами. ')+(error.message||error));
 }
 publish();
 function publish(){workspace=next;qoWriter=writer;qoSlides=slides;qdForgetAuthorPosition();
 qoPhotoHistory=[];qoPhotoRedo=[];qoWriterSelectionRange=null;
 directFiles.clear();dirtyFiles.clear();undoStacks.clear();redoStacks.clear();
 page='home';storeWarning=false;qoPhotoDraftSaved=true;qoWriterSavedLocal=true;qoSlidesSavedLocal=true;
 render();
 status('Все четыре раздела восстановлены из резервного архива.','success');
 }
}
async function importFile(file){if(!file||!commitEditor())return;const maxSize=file.name.toLowerCase().endsWith('.qbackup')?325_000_000:15_000_000;if(file.size>maxSize){status('Файл слишком большой для этого формата',true);return;}try{
 const name=file.name.toLowerCase(),text=name.endsWith('.xlsx')?'':await file.text();
 if(name.endsWith('.qbackup')){
  let header;try{header=JSON.parse(text);}catch{throw Error('Повреждённый JSON архива Office');}
  if(header?.format===OFFICE_BACKUP_V3){await qoOpenOfficeArchive(text,header);return;}
  const restored=decodeOfficeBackup(text);
  const detail=restored.legacy?
   'Этот архив старого формата содержит только книги таблиц.':
   'Архив содержит таблицы ('+restored.workspace.books.length+'), документ «Тексты», презентацию и проект «Фото».';
  if(!confirm(detail+'\n\nВосстановление заменит текущие черновики в указанных разделах. Сохраните их отдельную копию перед продолжением. Восстановить?'))return;
  if(restored.legacy){
   if(typeof awaitWorkspaceRestoreAccess==='function')await awaitWorkspaceRestoreAccess(workspace);assertWorkspaceWritable(workspace);const next=restored.workspace;next.active=next.books[0]?.id??null;
   if(typeof qoNativeDesktop!=='undefined'&&qoNativeDesktop){const entries=[[STORE_KEY,JSON.stringify(next)]],old=globalThis.qoDraftStorage.getItem(STORE_KEY);if(old)try{validateWorkspace(JSON.parse(old));entries.push([PREVIOUS_KEY,old]);}catch{}await globalThis.qoDraftStorage.replaceDrafts(entries);}else saveWorkspace(next);workspace=next;directFiles.clear();dirtyFiles.clear();undoStacks.clear();redoStacks.clear();
   page='home';storeWarning=false;render();status('Книги восстановлены из старого архива. Остальные редакторы не изменены.');
  }else {await awaitWorkspaceRestoreAccess(workspace);await psRestoreOfficeEditors(restored);}
  return;
 }
 let imported,importSummary=null;
 if(name.endsWith('.qbook')){imported=structuredClone(decodeBook(text));imported.id=newWorkbook().id;}
 else if(name.endsWith('.csv'))imported=importCSV(text,file.name.replace(/\.csv$/i,''));
 else if(name.endsWith('.xlsx')){importSummary={};imported=await importXLSX(await file.arrayBuffer(),file.name,importSummary);}
 else throw Error('Поддерживаются .qbook, .qbackup, .csv и .xlsx.');
 workspace.books.unshift(imported);workspace.active=imported.id;page='sheet';persist();render();
 if(name.endsWith('.xlsx')){const warnings=importSummary||{},missed=(warnings.skippedDataValidations||0)+(warnings.skippedConditionalFormatting||0)+(warnings.skippedCharts||0)+(warnings.skippedPrintSettings||0);status(`XLSX открыт: проверка данных — ${warnings.importedDataValidations||0}, условное форматирование — ${warnings.importedConditionalFormatting||0}, диаграммы — ${warnings.importedCharts||0}, параметры печати — ${warnings.importedPrintSettings||0}; пропущено неподдерживаемых объектов: ${missed}. Другие сложные возможности могут не переноситься.`,missed?'warning':'success');}else status('Импорт завершён. Для записи на диск используйте «Сохранить».','success');
 }catch(e){status(e.message||'Не удалось открыть файл',true);}
}
// Review only; opening an archive never writes documents or imports bank rows.
async function qoOpenOfficeArchive(raw,header){
 if(!qoOfficeArchiveFormat(header?.format))throw Error('Это не резервная копия Office. Выберите QBACKUP.');
 if(header.format!==OFFICE_BACKUP_V3){await importFile(new File([raw],'Архив.qbackup',{type:'application/json'}));return;}
 const checked=await decodeOfficeBackupWithBank(raw);
 document.getElementById('qo-office-recovery')?.close();
 const dlg=document.createElement('dialog'),owner=document.activeElement,office=checked.office;
 dlg.id='qo-office-recovery';dlg.className='qo-layout-settings';dlg.setAttribute('aria-labelledby','qo-office-restore-heading');
 dlg.innerHTML='<header><div><small>Проверенная копия QBACKUP · SHA-256</small><h2 id="qo-office-restore-heading">Восстановление Office</h2></div></header>'+
 '<div class="qo-layout-form"><fieldset><legend>Черновики редакторов</legend><p data-office-scope></p><button type="button" data-qo-command="primary" data-office-editors>Восстановить редакторы</button></fieldset>'+
 '<fieldset><legend>Банк заданий · QWBANK v3</legend><p data-office-bank-info></p><button type="button" data-qo-command="command" data-office-bank>Перейти к восстановлению банка</button> <button type="button" data-qo-command="command" data-office-download>Скачать вложенную копию</button></fieldset>'+
 '<p>Каталог Studio и банк иллюстраций не входят. Для них откройте отдельный QMCATALOG. Работы, настройки и личная коллекция диагностических вопросов не заменяются.</p><div data-office-result class="qo-layout-feedback" role="status" aria-live="polite"></div></div>'+
 '<footer><button type="button" data-qo-command="command" data-office-close>Закрыть</button></footer>';
 const el=s=>dlg.querySelector(s),result=el('[data-office-result]'),edit=el('[data-office-editors]'),bank=el('[data-office-bank]'),save=el('[data-office-download]'),close=el('[data-office-close]');
 el('[data-office-scope]').textContent='Будут заменены все текущие книги (сейчас '+workspace.books.length+', в копии '+office.workspace.books.length+'), текст «'+office.writer.name+'», презентация «'+office.slides.name+'» и проект «Фото»: «'+office.studio.name+'».';
 el('[data-office-bank-info]').textContent='В копии заданий: '+checked.bankSummary.count+'. Банк не меняется вместе с редакторами. Перед записью откроется отдельная проверка; заполненный банк защищён от случайной замены.';
 result.textContent='Архив проверен. Данные не изменены.';
 let busy=false,applied=false,downloaded=false,uncertain=false;
 const lock=v=>{busy=v;edit.disabled=v||applied||uncertain;bank.disabled=v||uncertain;save.disabled=close.disabled=v;};
 const note=(s,bad=false)=>{result.setAttribute('role',bad?'alert':'status');result.textContent=s;};
 edit.onclick=async()=>{
  if(busy||applied)return;
  if(!confirm('Заменить черновики четырёх редакторов данными из этой копии? Текущие книги, текст, презентация и проект «Фото» будут заменены. Банк, каталог Studio и банк иллюстраций не изменятся. Чтобы сначала сохранить текущие редакторы, нажмите «Отмена».')){note('Замена редакторов отменена. Данные не изменены.');return;}
  lock(true);try{
   await awaitWorkspaceRestoreAccess(workspace);if(qoNativeDesktop)await globalThis.qoDraftStorage.flush();
   if(typeof psQueue!=='undefined')await psQueue;
   await psRestoreOfficeEditors(office);applied=true;
   note('Восстановлено: книги таблиц — '+office.workspace.books.length+'; текст — 1; презентация — 1; проект «Фото» — 1. Банк заданий пока не изменён.');
  }catch(e){uncertain=!!e.qoRestoreUncertain;note('Редакторы: восстановление не подтверждено. Банк заданий не изменён. '+(e.message||e),true);}
  finally{lock(false);}
 };
 const file=()=>new File([JSON.stringify(checked.bank)],'QuantumOffice_банк_из_архива_Office.qwbank',{type:'application/json'});
 save.onclick=async()=>{if(busy)return;lock(true);try{const f=file(),ok=await download(f.name,f,f.type,{quietSuccess:true});downloaded=!qoNativeDesktop||ok===true;note((applied?'Редакторы восстановлены. ':'Редакторы не изменены. ')+(downloaded?(qoNativeDesktop?'Файл банка сохранён.':'Скачивание файла банка запрошено; проверьте загрузки.'):'Сохранение файла банка отменено или не удалось.')+' Данные банка не изменены.');}catch(e){note('Вложенный файл не сохранён. '+(e.message||e),true);}finally{lock(false);}};
 bank.onclick=()=>{if(busy)return;qoOfficeBankHandoff=file();dlg.close();route('bank');if(page!=='bank'){qoOfficeBankHandoff=null;status('Переход не выполнен. Завершите редактирование и снова откройте архив.',true);}};
 close.onclick=()=>{if(!busy)dlg.close();};dlg.oncancel=e=>{if(busy)e.preventDefault();};
 dlg.onclose=()=>{dlg.remove();if(owner?.isConnected)owner.focus();};document.body.append(dlg);dlg.showModal();close.focus();
}
async function qoChooseOfficeRestore(file){
 if(!file||!commitEditor())return;
 try{if(file.size>325_000_000)throw Error('Архив Office превышает 325 МБ');const raw=await file.text();let header;try{header=JSON.parse(raw);}catch{throw Error('Повреждённый JSON: выберите файл QBACKUP');}
  if(header?.format===QO_HUB_PACKAGE_FORMAT){if(confirm('Это проект преподавателя QTEACHER, а не резервная копия Office. Открыть его как отдельную книгу?'))qoHubRestoreProject(raw);return;}
  await qoOpenOfficeArchive(raw,header);
 }catch(e){status('Восстановление не начато. '+(e.message||e),true);}
}
function selectedRects(){
 const active=rectangle(activeCell,rangeEnd);
 if(!active)return [];
 return [...(extraRangeSheetId===sheet()?.id?extraRanges:[]).map(r=>rectangle(r.from,r.to)).filter(Boolean),active];
}
function inAnySelection(row,col){return selectedRects().some(r=>row>=r.r1&&row<=r.r2&&col>=r.c1&&col<=r.c2);}
function requireSingleRange(message='Для этой операции выделите один непрерывный диапазон'){
 if(selectedRects().length<=1)return true;
 status(message,true);return false;
}
function addSelection(a,b=a){
 if(!sheet())return;
 const current={from:activeCell,to:rangeEnd};
 if(extraRangeSheetId!==sheet().id)extraRanges=[];
 if(extraRanges.length>=24){status('Можно выделить до 25 отдельных диапазонов',true);return;}
 extraRangeSheetId=sheet().id;
 extraRanges.push(current);
 setSelection(a,b,true);
}
function toggleCellSelection(ref){
 if(!sheet())return;
 const p=parseCell(ref);if(!p)return;
 const areas=selectedRects(),contained=areas.some(a=>p.row>=a.r1&&p.row<=a.r2&&p.col>=a.c1&&p.col<=a.c2);
 if(!contained){addSelection(ref);return;}
 const fragments=[];
 const push=(r1,c1,r2,c2)=>{
  if(r1<=r2&&c1<=c2)fragments.push({from:cellName(r1,c1),to:cellName(r2,c2)});
 };
 for(const a of areas){
  if(p.row<a.r1||p.row>a.r2||p.col<a.c1||p.col>a.c2){push(a.r1,a.c1,a.r2,a.c2);continue;}
  push(a.r1,a.c1,p.row-1,a.c2);
  push(p.row+1,a.c1,a.r2,a.c2);
  push(p.row,a.c1,p.row,p.col-1);
  push(p.row,p.col+1,p.row,a.c2);
 }
 // An active cell remains required when the last selected region is cleared.
 if(!fragments.length){setSelection(ref);return;}
 if(fragments.length>25){status('Можно выделить до 25 отдельных диапазонов',true);return;}
 const active=fragments.pop();extraRanges=fragments;
 extraRangeSheetId=sheet().id;
 setSelection(active.from,active.to,true);
}
function paintSelection(){
 document.querySelectorAll('.grid-cell').forEach(el=>{
  const p=parseCell(el.dataset.ref),chosen=inAnySelection(p.row,p.col);
  el.classList.toggle('is-selected',chosen);
  el.classList.toggle('is-active',el.dataset.ref===activeCell);
  el.setAttribute('aria-selected',String(chosen));
 });
}
function setSelection(a,b=a,keepExtra=false){if(!keepExtra){extraRanges=[];extraRangeSheetId=null;}if(a===b&&sheet()){const merged=mergeAt(sheet(),a);if(merged)a=merged.from,b=merged.from;}activeCell=a;rangeEnd=b;const box=document.querySelector('#name-box');if(box)box.value=a===b?a:`${a}:${b}`;const input=document.querySelector('#formula-input');if(input)input.value=getCell(sheet(),a).value;const slot=document.querySelector('#validation-choice-slot');if(slot)slot.innerHTML=validationDropdown();document.querySelector('#selection-info')?.replaceChildren(document.createTextNode(selectedRects().length>1?`${a} · ${selectedRects().length} области`:a===b?a:`${a}:${b}`));drawGrid();updateSelectionStats();}
function moveSelection(dr,dc,extend=false){const p=parseCell(extend?rangeEnd:activeCell);if(!p)return;let r=Math.min(Math.max(p.row+dr,0),LIMITS.rows-1),c=Math.min(Math.max(p.col+dc,0),LIMITS.columns-1);
 if(dr){while(r>=0&&r<LIMITS.rows&&!rowVisible(sheet(),r))r+=Math.sign(dr);r=Math.min(Math.max(r,0),LIMITS.rows-1);}
 if(dc){while(c>=0&&c<LIMITS.columns&&!columnVisible(sheet(),c))c+=Math.sign(dc);c=Math.min(Math.max(c,0),LIMITS.columns-1);}
 if(!rowVisible(sheet(),r)||!columnVisible(sheet(),c))return;
 // Arrow navigation skips covered cells of the merge currently selected.
 const sourceMerge=mergeAt(sheet(),activeCell);
 if(!extend&&sourceMerge){const bounds=rectangle(sourceMerge.from,sourceMerge.to);const next=cellName(r,c);
  if(mergeAt(sheet(),next)===sourceMerge){
   if(dr>0)r=Math.min(LIMITS.rows-1,bounds.r2+1);
   else if(dr<0)r=Math.max(0,bounds.r1-1);
   else if(dc>0)c=Math.min(LIMITS.columns-1,bounds.c2+1);
   else if(dc<0)c=Math.max(0,bounds.c1-1);
  }
 }
 const target=cellName(r,c);setSelection(extend?activeCell:target,target);ensureVisible(r,c);}
function qoFrozenHeight(s=sheet()){
 if(!s)return 0;
 const {y}=gridGeometry(s);
 return Math.max(0,y[s.freeze?.rows||0]-headerH);
}
function ensureVisible(r,c){const view=document.querySelector('#grid-scroll');if(!view||!sheet())return;const {x,y}=gridGeometry(sheet()),left=x[c],top=y[r]-headerH,width=x[c+1]-left,height=y[r+1]-y[r];
 if(c>=(sheet().freeze?.cols||0)&&left<view.scrollLeft+x[sheet().freeze?.cols||0])view.scrollLeft=Math.max(0,left-x[sheet().freeze?.cols||0]);
 else if(left+width>view.scrollLeft+view.clientWidth)view.scrollLeft=left+width-view.clientWidth;
 if(r>=(sheet().freeze?.rows||0)&&top<view.scrollTop)view.scrollTop=Math.max(qoFrozenHeight(),top);
 else if(top+height>view.scrollTop+view.clientHeight)view.scrollTop=Math.max(qoFrozenHeight(),top+height-view.clientHeight);}
function commitSelectedEntry(){
 if(!editing||!sheet())return;
 const {node}=editing,value=node.value;
 if(selectedRects().length===1&&activeCell===rangeEnd){commitEditor();return;}
 if(refuseHiddenSelection())return;
 try{
  const from=activeCell,to=rangeEnd,areas=selectedRects();
  let count=0;
  transact(()=>{count=areas.length>1?
    fillTypedAreas(sheet(),areas.map(a=>({from:cellName(a.r1,a.c1),to:cellName(a.r2,a.c2)})),value,from,book()):
    fillTypedSelection(sheet(),from,to,value,from,book());});
  editing=null;node.remove();drawGrid();updateSelectionStats();
  const formula=document.getElementById('formula-input');if(formula)formula.value=getCell(sheet(),activeCell).value;
  document.getElementById('grid-scroll')?.focus({preventScroll:true});
  status(`Заполнено Ctrl+Enter: ${count} ячеек`);
 }catch(error){status(error.message||'Массовый ввод не выполнен',true);}
}
function commitEditor(cancel=false){if(!editing)return true;const {node,ref,initial}=editing;const value=cancel?initial:node.value;try{if(!cancel&&value!==initial)transact(()=>setTypedCell(sheet(),ref,value));}catch(err){status(err.message||'Недопустимое значение',true);node.focus();return false;}editing=null;node.remove();drawGrid();const formula=document.getElementById('formula-input');if(formula)formula.value=getCell(sheet(),ref).value;const slot=document.querySelector('#validation-choice-slot');if(slot)slot.innerHTML=validationDropdown();return true;}
function editCell(seed=null){if(!sheet())return;if(!rowVisible(sheet(),parseCell(activeCell)?.row)||!columnVisible(sheet(),parseCell(activeCell)?.col)){status('Ячейка скрыта: сначала отобразите строку или столбец',true);return;}commitEditor();const ref=activeCell,p=parseCell(ref),canvas=document.getElementById('grid-canvas');if(!canvas||!p)return;ensureVisible(p.row,p.col);
 const node=document.createElement('input');node.className='cell-editor';const {x,y}=gridGeometry(sheet());node.style.left=`${x[p.col]+1}px`;node.style.top=`${y[p.row]-headerH+1}px`;const merged=mergeAt(sheet(),ref),bounds=merged?rectangle(merged.from,merged.to):null;node.style.width=`${Math.max((bounds?x[bounds.c2+1]:x[p.col+1])-x[p.col]-2,160)}px`;node.style.height=`${(bounds?y[bounds.r2+1]:y[p.row+1])-y[p.row]-2}px`;const rawInput=getCell(sheet(),ref).value,fmt=getCell(sheet(),ref).style?.format;
 const {raw:editRaw,ctx:editCtx}=recalculator.view(book(),sheet());
 const initialInput=['date','time','datetime','duration'].includes(fmt)&&rawInput&&!rawInput.startsWith('=')?displayedValue(sheet(),ref,editRaw,editCtx):rawInput;
 node.value=seed===null?initialInput:seed;canvas.append(node);
 editing={node,ref,initial:initialInput};node.focus();if(seed===null)node.select();
 node.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();event.stopPropagation();commitSelectedEntry();}else if(event.key==='Enter'){event.preventDefault();if(commitEditor())moveSelection(event.shiftKey?-1:1,0);}else if(event.key==='Tab'){event.preventDefault();if(commitEditor())moveSelection(0,event.shiftKey?-1:1);}else if(event.key==='Escape'){event.preventDefault();commitEditor(true);}});
 node.addEventListener('blur',()=>{if(editing?.node===node)commitEditor();});}
function selectionContainsHiddenRows(){
 const rects=selectedRects(),s=sheet();if(!rects.length||!s)return false;
 for(const rect of rects){
 // A range spanning 100k rows is not intrinsically expensive: first inspect
 // explicit sparse hide maps. Only an active filter needs individual row checks.
 if(Object.keys(s.hiddenRows||{}).some(i=>+i>=rect.r1&&+i<=rect.r2))return true;
 if(Object.keys(s.hiddenColumns||{}).some(i=>+i>=rect.c1&&+i<=rect.c2))return true;
 const filter=filterRange(s);
 if(filter&&Object.keys(s.autoFilter?.rules||{}).length){
  for(let r=Math.max(rect.r1,filter.r1+1);r<=Math.min(rect.r2,filter.r2);r++)
   if(!rowVisible(s,r))return true;
 }
 }
 return false;
}
function refuseHiddenSelection(){if(!selectionContainsHiddenRows())return false;status('Выделение содержит скрытые строки или столбцы. Отобразите их перед массовым изменением.',true);return true;}
function clearSelected(){
 commitEditor();if(refuseHiddenSelection())return;
 if(selectedRects().length>1){
  try{
   const draft=structuredClone(sheet());let count=0;
   for(const a of selectedRects())count+=clearCellValues(draft,cellName(a.r1,a.c1),cellName(a.r2,a.c2));
   if(!count){status('В выделении нет содержимого для очистки');return;}
   transact(()=>{sheet().cells=draft.cells;sheet().hyperlinks=draft.hyperlinks||{};});drawGrid();updateSelectionStats();status('Очищено: '+count+' ячеек');return;
  }catch(err){status(err.message,true);return;}
 }
 try{
  const count=clearCellValues(sheet(),activeCell,rangeEnd,true);
  if(!count){status('В выделении нет содержимого для очистки');return;}
  transact(()=>clearCellValues(sheet(),activeCell,rangeEnd));
  drawGrid();updateSelectionStats();status(`Очищено содержимое: ${count} ячеек`);
 }catch(err){status(err.message,true);}
}
function clearSelectedFormat(){
 commitEditor();if(refuseHiddenSelection())return;
 if(selectedRects().length>1){
  try{
   const draft=structuredClone(sheet());let count=0;
   for(const a of selectedRects())count+=clearFormatting(draft,cellName(a.r1,a.c1),cellName(a.r2,a.c2));
   if(!count){status('Оформление уже сброшено');return;}
   transact(()=>{sheet().cells=draft.cells;});drawGrid();status('Оформление сброшено: '+count);return;
  }catch(err){status(err.message,true);return;}
 }
 try{
  const count=clearFormatting(sheet(),activeCell,rangeEnd,true);
  if(!count){status('Оформление уже сброшено');return;}
  transact(()=>clearFormatting(sheet(),activeCell,rangeEnd));
  drawGrid();status(`Сброшено оформление: ${count} элементов`);
 }catch(err){status(err.message,true);}
}
function autoSum(){if(!requireSingleRange())return;commitEditor();if(refuseHiddenSelection())return;try{const changes=planAutoSum(sheet(),activeCell,rangeEnd);transact(()=>{for(const x of changes)setCell(sheet(),x.ref,x.value);});setSelection(changes[0].ref,changes.at(-1).ref);status(`Автосумма: ${changes.length} формул`);}catch(err){status(err.message,true);}}
function fillSelected(direction){
 if(!sheet())return;commitEditor();if(refuseHiddenSelection())return;
 const areas=selectedRects(),ranges=areas.map(a=>({from:cellName(a.r1,a.c1),to:cellName(a.r2,a.c2)}));
 const draft=structuredClone(sheet());
 try{
  const count=areas.length>1?fillAreasDirection(draft,ranges,direction):
   fillSelection(draft,activeCell,rangeEnd,direction);
  if(!count){status('Нет ячеек для заполнения');return;}
  transact(()=>{sheet().cells=draft.cells;});
  drawGrid();updateSelectionStats();status('Заполнено '+count+' ячеек'+(areas.length>1?' в '+areas.length+' областях':''));
 }catch(e){status(e.message,true);}
}
function updateSelectionStats(){
 const node=document.querySelector('#selection-stats');if(!node||!sheet())return;
 const rects=selectedRects();if(!rects.length)return;
 const total=rects.reduce((n,r)=>n+(r.r2-r.r1+1)*(r.c2-r.c1+1),0),
  prefix=rects.length>1?'Областей: '+rects.length+' · ':'';
 if(total>10000){node.textContent=prefix+'Выделено: до '+total+' ячеек';return;}
 const visited=new Set(),{raw,ctx}=recalculator.view(book(),sheet());
 let count=0,sum=0,literal=false;
 for(const area of rects)for(let r=area.r1;r<=area.r2;r++)for(let c=area.c1;c<=area.c2;c++){
  const ref=cellName(r,c);if(visited.has(ref))continue;visited.add(ref);
  const value=resultOf(sheet(),ref,raw,ctx),number=Number(value);
  if(value!==''&&Number.isFinite(number)){count++;sum+=number;literal=typeof value==='string';}
 }
 if(!count){node.textContent=prefix+'Выделено: '+visited.size;return;}
 const computed=count!==1||!literal,totalLabel=sheetAggregateLabel(sum,computed),
  meanLabel=count===1?totalLabel:sheetAggregateLabel(sum/count,computed),
  line=prefix+'Чисел: '+count+' · Сумма: '+totalLabel.short+' · Среднее: '+meanLabel.short;
 if(totalLabel.full===totalLabel.short&&meanLabel.full===meanLabel.short){node.textContent=line;return;}
 node.innerHTML='<details class="sheet-aggregate-details"><summary title="Показать значения без сокращения">'+esc(line)+'</summary>'+
  '<div class="sheet-aggregate-values"><strong>Значения без сокращения</strong><dl><dt>Сумма</dt><dd>'+esc(totalLabel.full)+
  '</dd><dt>Среднее</dt><dd>'+esc(meanLabel.full)+'</dd></dl></div></details>';
 const disclosure=node.firstElementChild;
 disclosure.onkeydown=e=>{if(e.key==='Escape'&&disclosure.open){e.preventDefault();e.stopPropagation();disclosure.open=false;disclosure.firstElementChild.focus();}};
}
function structuralAction(axis,mode){
 if(!requireSingleRange())return;
 commitEditor();if(!sheet())return;
 const pos=parseCell(activeCell);if(!pos)return;
 const rect=rectangle(activeCell,rangeEnd);
 const index=axis==='row'?rect.r1:rect.c1;
 const count=axis==='row'?rect.r2-rect.r1+1:rect.c2-rect.c1+1;
 if(referencedFromOtherSheet(book(),sheet())){status('Изменение структуры листа со ссылками из других листов пока запрещено',true);return;}
 try{
  const draft=structuredClone(sheet());
  changeSheetStructure(draft,axis,mode,index,count); // Validate before adding undo history.
  transact(()=>changeSheetStructure(sheet(),axis,mode,index,count));
  const next=mode==='delete'?Math.min(index,axis==='row'?LIMITS.rows-1:LIMITS.columns-1):index;
  const dest=axis==='row'?cellName(next,pos.col):cellName(pos.row,next);
  filterColumn=null;internalClipboard=null;setSelection(dest);render();status(`${mode==='insert'?'Вставлено':'Удалено'} ${count} ${axis==='row'?'строк':'столбцов'}`);
 }catch(err){status(err.message||'Операция отклонена',true);}
}
function visibilityAction(axis,show){
 commitEditor();const s=sheet();if(!s)return;
 const p=parseCell(activeCell);if(!p)return;
 try{
  const index=axis==='row'?p.row:p.col;
  if(show){const key=axis==='row'?'hiddenRows':'hiddenColumns';const count=Object.keys(s[key]||{}).length;
   if(!count){status('Скрытых строк или столбцов нет');return;}
   transact(()=>showAllHidden(s,axis));render();status(`Отображено: ${count}`);return;
  }
  if(axis==='row'&&!rowVisible(s,index)||axis==='col'&&!columnVisible(s,index))throw Error('Уже скрыто');
  const trial=structuredClone(s);setHidden(trial,axis,index,true);
  transact(()=>setHidden(s,axis,index,true));
  // Switch to a visible cell without modifying the hidden contents.
  const next=(n,limit,visible)=>{for(let i=n+1;i<limit;i++)if(visible(i))return i;for(let i=n-1;i>=0;i--)if(visible(i))return i;return -1;};
  const rr=axis==='row'?next(index,LIMITS.rows,r=>rowVisible(s,r)):p.row;
  const cc=axis==='col'?next(index,LIMITS.columns,c=>columnVisible(s,c)):p.col;
  if(rr>=0&&cc>=0){activeCell=cellName(rr,cc);rangeEnd=activeCell;}
  render();status(`Скрыт ${axis==='row'?'ряд':'столбец'} ${index+1}`);
 }catch(err){status(err.message||'Не удалось скрыть',true);}
}
function applyStyle(patch,selection=null){
 const all=selection?.ranges||selectedRects();
 if(all.length>1){
  if(selection&&(selection.bookId!==book()?.id||selection.sheetId!==sheet()?.id)){status('Исходный лист изменился',true);return;}
  try{
   if(refuseHiddenSelection())return;
   let total=0;for(const r of all)total+=(r.r2-r.r1+1)*(r.c2-r.c1+1);
   if(total>10000)throw Error('Множественное оформление ограничено 10 000 ячейками');
   const refs=new Set();
   for(const r of all)for(let row=r.r1;row<=r.r2;row++)for(let col=r.c1;col<=r.c2;col++)refs.add(cellName(row,col));
   transact(()=>{for(const ref of refs)setStyle(sheet(),ref,patch);});drawGrid();status('Оформлено областей: '+all.length);
  }catch(err){status(err.message,true);}
  return;
 }
 const a=selection?.start||activeCell,b=selection?.end||rangeEnd;
 // A color picker may dispatch change only after focus moved to another cell.
 // Do not ever apply a stale snapshot to a different document or worksheet.
 if(selection&&(selection.bookId!==book()?.id||selection.sheetId!==sheet()?.id)){status('Исходный лист изменился — выберите цвет заново',true);return;}
 const rect=rectangle(a,b);if(!rect||!sheet())return;
 if(Object.keys(patch).length===1&&rect.r1===0&&rect.r2===LIMITS.rows-1){
  if(refuseHiddenSelection())return;
  try{
   transact(()=>setBulkColumnStyle(sheet(),a,b,patch));drawGrid();
   status(rect.c1===0&&rect.c2===LIMITS.columns-1?'Оформление применено ко всему листу':'Оформление применено ко всем строкам выбранных столбцов');
  }catch(err){status(err.message,true);}
  return;
 }
 if((rect.r2-rect.r1+1)*(rect.c2-rect.c1+1)>10000){
  if(refuseHiddenSelection())return;
  try{
   transact(()=>setRectangleStyle(sheet(),a,b,patch));drawGrid();
   status('Оформление сохранено компактно. Экспорт XLSX доступен в пределах 200 000 позиций.');
  }catch(err){status(err.message,true);}
  return;
 }
 for(let r=rect.r1;r<=rect.r2;r++)if(!rowVisible(sheet(),r)){status('Выделение содержит скрытые строки',true);return;}
 const refs=refsBetween(a,b);
 transact(()=>{for(const ref of refs)setStyle(sheet(),ref,patch);});drawGrid();
}
function recordColorSelection(){if(!book()||!sheet())return;pendingColorSelection={bookId:book().id,sheetId:sheet().id,start:activeCell,end:rangeEnd,ranges:selectedRects()};}
function applySelectedColor(kind,value){const captured=pendingColorSelection;pendingColorSelection=null;applyStyle({[kind]:value},captured);}
function qoApplyPaletteKeepOpen(kind,value){
 const el=document.querySelector('#grid-frame > .palette-popover .palette-body');
 const priorScroll=el?.scrollTop||0;
 if(value!==undefined)rememberColor(value);
 applySelectedColor(kind,value);
 // Keep a fresh selection snapshot after the write, but never let a stale one leak to another book.
 recordColorSelection();
 render();
 const next=document.querySelector('#grid-frame > .palette-popover .palette-body');
 if(next)next.scrollTop=priorScroll;
}

function setCellBorders(mode){
 commitEditor();if(refuseHiddenSelection())return;
 if(selectedRects().length>1){
  const draft=structuredClone(sheet());
  try{
   for(const r of selectedRects())applyBorderPreset(draft,cellName(r.r1,r.c1),cellName(r.r2,r.c2),mode);
   transact(()=>{sheet().cells=draft.cells;});borderMenuOpen=false;render();status('Границы применены ко всем областям');
  }catch(err){status(err.message,true);}return;
 }
 const draft=structuredClone(sheet());try{applyBorderPreset(draft,activeCell,rangeEnd,mode);
  transact(()=>applyBorderPreset(sheet(),activeCell,rangeEnd,mode));borderMenuOpen=false;render();status('Границы обновлены');
 }catch(err){status(err.message,true);}
}
function insertCheckboxes(){
 if(!sheet()||!book())return;
 commitEditor();if(refuseHiddenSelection())return;
 const rects=selectedRects();
 const refs=[];
 for(const a of rects)for(let r=a.r1;r<=a.r2;r++)for(let c=a.c1;c<=a.c2;c++){
  refs.push(cellName(r,c));
  if(refs.length>10000){status('Можно вставить не более 10 000 отметок за раз',true);return;}
 }
 try{
  for(const ref of refs){
   const value=getCell(sheet(),ref).value;
   if(value&&value!=='☐'&&value!=='☑')throw Error('Выделение содержит данные: вставка чекбоксов не заменяет текст');
   if(mergeAt(sheet(),ref))throw Error('Нельзя вставить отметку в объединённую ячейку');
  }
  transact(()=>{for(const ref of refs){setCell(sheet(),ref,'☐');setStyle(sheet(),ref,{align:'center'});}});
  drawGrid();status('Добавлено отметок: '+refs.length);
 }catch(err){status(err.message,true);}
}
function toggleCellCheckbox(ref){
 if(!sheet())return;
 const current=getCell(sheet(),ref).value;
 if(current!=='☐'&&current!=='☑')return;
 try{
  transact(()=>setCell(sheet(),ref,current==='☐'?'☑':'☐'));
  drawGrid();
 }catch(err){status(err.message,true);}
}
function updateMerge(mode){if(!requireSingleRange())return;
 commitEditor();if(!sheet())return;
 try{const draft=structuredClone(sheet());if(mode==='merge')mergeCells(draft,activeCell,rangeEnd);else if(!unmergeCells(draft,activeCell)){status('Выбранная ячейка не объединена');return;}
  transact(()=>{if(mode==='merge')mergeCells(sheet(),activeCell,rangeEnd);else unmergeCells(sheet(),activeCell);});
  if(mode==='merge'){const r=rectangle(activeCell,rangeEnd);activeCell=cellName(r.r1,r.c1);rangeEnd=activeCell;}
  render();status(mode==='merge'?'Ячейки объединены':'Объединение снято');
 }catch(err){status(err.message,true);}
}
const QO_THEME_BASE=['#27313A','#111827','#4B505A','#183D56','#2B5589','#8A3034','#47702F','#633E80','#21677F','#A24C26'];
const QO_STANDARD=['#FFFFFF','#000000','#C00000','#FF0000','#FFC000','#FFFF00','#92D050','#00B050','#00B0F0','#0070C0','#002060','#7030A0'];
function qoMixColor(a,b,t){const x=a.slice(1),y=b.slice(1);const v=i=>Math.round(parseInt(x.slice(i,i+2),16)*(1-t)+parseInt(y.slice(i,i+2),16)*t);
 return '#'+[0,2,4].map(i=>v(i).toString(16).padStart(2,'0')).join('').toUpperCase();}
const QO_THEME=[QO_THEME_BASE,...[.2,.37,.54,.70,.83].map(t=>QO_THEME_BASE.map(c=>qoMixColor(c,'#FFFFFF',t)))];
let paletteExpanded=false;
let paletteHue=165,paletteSat=70,paletteVal=80;
function qoColorHex(){return qoHSVtoHex(paletteHue,paletteSat,paletteVal);}
function qoHSVtoHex(h,s,v){const hh=((h%360)+360)%360,ss=Math.max(0,Math.min(100,s))/100,vv=Math.max(0,Math.min(100,v))/100;
 const c=vv*ss,x=c*(1-Math.abs(hh/60%2-1)),m=vv-c;let z;
 if(hh<60)z=[c,x,0];else if(hh<120)z=[x,c,0];else if(hh<180)z=[0,c,x];else if(hh<240)z=[0,x,c];else if(hh<300)z=[x,0,c];else z=[c,0,x];
 return '#'+z.map(q=>Math.round((q+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase();}
function qoHexHSV(hex){const c=hex.replace('#','');if(!/^[a-f\d]{6}$/i.test(c))return null;
 const [r,g,b]=[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
 let h=0;if(d){if(max===r)h=60*((g-b)/d%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}return [((h%360)+360)%360,max===0?0:d/max*100,max*100];}
function qoSetCustomColor(hex){const value=String(hex||'').trim(),valid=/^#[0-9a-fA-F]{6}$/.test(value);
 if(!valid)return false;
 const hsv=qoHexHSV(value);[paletteHue,paletteSat,paletteVal]=hsv;return true;}
function qoColorPickerPreview(){const color=qoColorHex();const zone=document.getElementById('palette-sv');if(zone){zone.style.backgroundColor='hsl('+paletteHue+',100%,50%)';}
 const dot=document.getElementById('palette-sv-dot');if(dot){dot.style.left=paletteSat+'%';dot.style.top=(100-paletteVal)+'%';}
 const input=document.getElementById('palette-hex');if(input)input.value=color;
 const sw=document.getElementById('palette-selected-preview');if(sw)sw.style.backgroundColor=color;
 const label=document.getElementById('palette-result');if(label)label.textContent=color;
 const hue=document.getElementById('palette-hue');if(hue)hue.value=String(paletteHue);
}
function qoPaletteSVAt(x,y){const el=document.getElementById('palette-sv');if(!el)return;
 const r=el.getBoundingClientRect();paletteSat=Math.round(100*Math.max(0,Math.min(1,(x-r.left)/r.width)));
 paletteVal=Math.round(100*(1-Math.max(0,Math.min(1,(y-r.top)/r.height))));qoColorPickerPreview();}
let qoPalettePointer=null;
function qoPaletteSwatch(color,label=''){const normalized=color.toUpperCase(),style=getEffectiveStyle(sheet(),activeCell),selected=(style?.[activePalette]||'').toUpperCase()===normalized;
 return '<button type="button" class="palette-swatch'+(selected?' selected':'')+'" data-action="palette-pick" data-value="'+normalized+'" aria-label="'+(label||normalized)+'" title="'+(label||normalized)+'" style="background-color:'+normalized+'">'+(selected?'<span aria-hidden="true" class="palette-swatch-mark">✓</span>':'')+'</button>';}
function palettePopup(){if(!activePalette)return '';
 const kind=activePalette==='bg'?'Цвет заливки':'Цвет текста';
 const theme=QO_THEME.map(row=>'<div class="palette-theme-row">'+row.map(c=>qoPaletteSwatch(c)).join('')+'</div>').join('');
 return '<div class="format-popover palette-popover'+(chartDrawerOpen?' palette-avoid-chart':'')+'" role="dialog" aria-label="'+kind+'" data-popup="palette">'+
 '<div class="popup-header"><strong>'+kind+'</strong><button data-action="popup-close" aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></div>'+
 '<div class="palette-body"><button type="button" class="palette-auto" data-action="palette-clear"><span class="palette-auto-symbol">'+(activePalette==='color'?'А':'◻')+'</span>Автоматически / без заливки</button>'+
 '<div class="palette-section-title">Цвета темы</div><div class="palette-theme-grid">'+theme+'</div>'+
 '<div class="palette-section-title">Стандартные цвета</div><div class="palette-standard">'+QO_STANDARD.map(c=>qoPaletteSwatch(c)).join('')+'</div>'+
 '<div class="palette-section-title">Последние цвета</div><div class="palette-recent">'+(recentColors.length?recentColors.map(c=>qoPaletteSwatch(c)).join(''):'<span class="palette-no-recent">Выбранные цвета появятся здесь</span>')+'</div>'+
 '<button class="palette-more" data-action="palette-more" aria-expanded="'+paletteExpanded+'"><span>Другие цвета…</span><span class="palette-more-icon">'+(paletteExpanded?'−':'+')+'</span></button>'+
 (paletteExpanded?'<div class="palette-custom-panel"><div class="palette-sv" id="palette-sv" style="background-color:hsl('+paletteHue+',100%,50%)" role="slider" tabindex="0" aria-label="Яркость и насыщенность"><div id="palette-sv-dot" class="palette-sv-dot" style="left:'+paletteSat+'%;top:'+(100-paletteVal)+'%"></div></div>'+
 '<label class="palette-hue-label">Оттенок <input id="palette-hue" type="range" min="0" max="359" step="1" value="'+paletteHue+'" aria-label="Оттенок"></label>'+
 '<div class="palette-custom-bottom"><div id="palette-selected-preview" class="palette-selected-preview" style="background-color:'+qoColorHex()+'"></div><label>HEX <input id="palette-hex" type="text" maxlength="7" value="'+qoColorHex()+'" spellcheck="false" aria-label="HEX-код цвета"></label><span id="palette-result">'+qoColorHex()+'</span></div>'+
 '<button class="palette-custom-apply" data-action="palette-custom-apply">Применить цвет</button></div>':'')+'</div></div>';
}
function bordersPopup(){if(!borderMenuOpen)return '';
 const items=[['outline','Внешние границы','borderOutline'],['all','Все границы','borderAll'],['bottom','Нижняя граница','borderBottom'],['top','Верхняя граница','borderTop'],['left','Левая граница','borderLeft'],['right','Правая граница','borderRight'],['none','Без границ','borderNone']];
 return `<div class="format-popover border-popover" role="menu" aria-label="Варианты границ"><div class="popup-header"><strong>Границы выделения</strong><button data-action="popup-close" aria-label="Закрыть" title="Закрыть">${qoWorkIcon('x',16)}</button></div><div class="border-hint">Рамка вокруг диапазона не объединяет ячейки</div>${items.map(([id,label,icon])=>`<button class="border-choice" role="menuitem" data-action="border-mode" data-value="${id}"><span class="border-glyph">${toolIcon(id==='none'?'border-none':id==='all'?'border-all':'border-'+id,'')}</span>${label}</button>`).join('')}</div>`;
}
function toggleWrap(){if(!requireSingleRange())return;const next=!getEffectiveStyle(sheet(),activeCell).wrap;const rect=rectangle(activeCell,rangeEnd);if(!rect||refuseHiddenSelection())return;
 if(rect.r1===0&&rect.r2===LIMITS.rows-1){
  try{
   transact(()=>setBulkColumnStyle(sheet(),activeCell,rangeEnd,{wrap:next}));drawGrid();
   status('Перенос текста применён ко всем строкам выбранных столбцов. Высоту при необходимости настройте отдельно.');
  }catch(err){status(err.message,true);}
  return;
 }
 const size=(rect.r2-rect.r1+1)*(rect.c2-rect.c1+1);
 if(size>10000){
  try{
   transact(()=>setRectangleStyle(sheet(),activeCell,rangeEnd,{wrap:next}));drawGrid();
   status('Перенос текста сохранён компактно. Для этого диапазона используйте .qbook.');
  }catch(err){status(err.message,true);}
  return;
 }
 const refs=refsBetween(activeCell,rangeEnd);
 const {raw,ctx}=recalculator.view(book(),sheet());
 transact(()=>{for(const ref of refs)setStyle(sheet(),ref,{wrap:next});
  // Expand rows only when needed; never shrink a user-defined custom height.
  if(next){for(let r=rect.r1;r<=rect.r2;r++){let need=rowHeight(sheet(),r);for(let c=rect.c1;c<=rect.c2;c++){
    const content=displayedValue(sheet(),cellName(r,c),raw,ctx),charsPerLine=Math.max(5,Math.floor((columnWidth(sheet(),c)-16)/7));
    const count=String(content).split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/charsPerLine)),0);
    need=Math.max(need,Math.min(DIMENSIONS.maxRow,Math.max(DIMENSIONS.minRow,count*17+8)));
   } if(need>rowHeight(sheet(),r))setRowHeight(sheet(),r,need);}}
 });drawGrid();}

function sortRange(direction,options={}){
 if(!requireSingleRange()||!sheet())return;
 commitEditor();if(refuseHiddenSelection())return;
 try{
  let count=0;
  transact(()=>{count=sortSelectedRows(sheet(),activeCell,rangeEnd,direction,options);});
  drawGrid();updateSelectionStats();
  const key=colLabel(options.keyColumn??rectangle(activeCell,rangeEnd).c1);
  status(`Отсортировано ${count} строк по столбцу ${key} (${direction==='asc'?'по возрастанию':'по убыванию'})`);
 }catch(error){status(error.message,true);}
}
function sortFromContext(direction){
 const column=Number(document.getElementById('context-sort-column')?.value);
 const header=!!document.getElementById('context-sort-header')?.checked;
 sizeContext=null;document.getElementById('size-context-menu')?.remove();
 sortRange(direction,{keyColumn:column,header});
}

/** TASK128: search the current worksheet or every worksheet in the active book. */
function closeWorkbookSearchResults(){document.getElementById('qo-workbook-search-results')?.remove();}
function searchHits(){
 if(!book()||!searchTerm.trim())return {matches:[],truncated:false};
 return findWorkbookCells(book(),searchTerm,{sheetId:searchScope==='sheet'?sheet()?.id:null,limit:500});
}
function jumpToSearchHit(hit){
 const b=book();if(!b||!b.sheets.some(s=>s.id===hit.sheetId))return false;
 closeWorkbookSearchResults();
 if(b.activeSheetId!==hit.sheetId)selectWorksheetById(hit.sheetId);
 const position=parseCell(hit.ref);if(!position)return false;
 setSelection(hit.ref);ensureVisible(position.row,position.col);
 document.getElementById('grid-scroll')?.focus({preventScroll:true});
 return true;
}
function showSearch(){showFind=true;render();document.getElementById('find-term')?.focus();}
function nextMatch(){
 if(!sheet()||!searchTerm.trim()){status('Введите текст для поиска',true);return;}
 try{
  const result=searchHits(),matches=result.matches;
  if(!matches.length){status('Совпадений нет',true);return;}
  const current=matches.findIndex(x=>x.sheetId===sheet().id&&x.ref===activeCell);
  findIndex=(current+1)%matches.length;
  const hit=matches[findIndex];
  jumpToSearchHit(hit);
  status('Найдено: '+(result.truncated?'не менее ':'')+matches.length+
   ' · '+(findIndex+1)+' из '+matches.length+' · '+hit.sheetName+'!'+hit.ref);
 }catch(error){status(error.message,true);}
}
function showWorkbookSearchResults(){
 if(!searchTerm.trim()){status('Введите текст для поиска',true);return;}
 let result;
 try{result=searchHits();}catch(error){status(error.message,true);return;}
 closeWorkbookSearchResults();
 const overlay=document.createElement('div');
 overlay.id='qo-workbook-search-results';
 overlay.className='qo-workbook-search-backdrop';
 overlay.innerHTML='<section class="qo-workbook-search-panel" role="dialog" aria-modal="true" aria-label="Результаты поиска">'+
  '<header><strong>Результаты поиска</strong><button type="button" data-qws-close aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></header>'+
  '<div class="qo-workbook-search-summary"></div><div class="qo-workbook-search-list"></div>'+
  '<footer>Нажмите на результат, чтобы открыть нужную ячейку.</footer></section>';
 const summary=overlay.querySelector('.qo-workbook-search-summary');
 summary.textContent=result.matches.length+
  (result.truncated?' первых совпадений (показано не более 500)':' совпадений')+
  ' · '+(searchScope==='book'?'вся книга':'текущий лист');
 const list=overlay.querySelector('.qo-workbook-search-list');
 for(const hit of result.matches){
  const button=document.createElement('button');button.type='button';
  button.className='qo-workbook-search-hit';
  const where=document.createElement('strong');where.textContent=hit.sheetName+' · '+hit.ref;
  const value=document.createElement('span');value.textContent=hit.value.length>160?hit.value.slice(0,157)+'…':hit.value;
  value.title=hit.value.length>160?hit.value.slice(0,1000):hit.value;
  button.append(where,value);
  button.addEventListener('click',()=>{jumpToSearchHit(hit);status('Переход: '+hit.sheetName+'!'+hit.ref);});
  list.append(button);
 }
 if(!result.matches.length){
  const p=document.createElement('p');p.className='qo-workbook-search-empty';p.textContent='Совпадений нет';list.append(p);
 }
 document.body.append(overlay);
 overlay.querySelector('[data-qws-close]').addEventListener('click',closeWorkbookSearchResults);
 overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)closeWorkbookSearchResults();});
 overlay.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeWorkbookSearchResults();}
  else if(e.key==='Tab'){
   const items=[overlay.querySelector('[data-qws-close]'),...list.querySelectorAll('button')];
   const i=items.indexOf(document.activeElement);
   if(items.length){e.preventDefault();e.stopPropagation();items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();}
  }
 });
 overlay.querySelector('[data-qws-close]').focus();
}
/** TASK129: preview selected replacements before any mutation, including across sheets. */
function closeBulkReplacePreview(){document.getElementById('qo-bulk-replace')?.remove();}
function showBulkReplacePreview(){
 if(!book()||!searchTerm){status('Введите текст для поиска',true);return;}
 commitEditor();
 let plan;
 try{plan=planWorkbookReplacement(book(),searchTerm,replaceTerm,{
  sheetId:searchScope==='sheet'?sheet()?.id:null,limit:500
 });}
 catch(error){status(error.message,true);return;}
 closeBulkReplacePreview();
 const overlay=document.createElement('div');
 overlay.id='qo-bulk-replace';overlay.className='qo-bulk-replace-backdrop';
 overlay.innerHTML='<section class="qo-bulk-replace-panel" role="dialog" aria-modal="true" aria-label="Предпросмотр замены">'+
  '<header><strong>Предпросмотр замены</strong><button type="button" data-qbr-close aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></header>'+
  '<div class="qo-bulk-replace-summary"></div>'+
  '<div class="qo-bulk-replace-toolbar"><label class="qo-choice"><input type="checkbox" data-qbr-all checked><span>Выделить все</span></label><span class="qo-bulk-replace-selected"></span></div>'+
  '<div class="qo-bulk-replace-list"></div>'+
  '<footer><span>Формулы не изменяются · Ctrl+Z отменит всю операцию</span>'+
  '<div class="qo-bulk-replace-actions"><button type="button" data-qbr-cancel>Отмена</button>'+
  '<button type="button" data-qbr-apply>Заменить выбранные</button></div></footer></section>';
 const summary=overlay.querySelector('.qo-bulk-replace-summary');
 summary.textContent=plan.items.length+(plan.truncated?' первых совпадений (более 500)':' ячеек для замены')+
  ' · '+(searchScope==='book'?'вся книга':'текущий лист');
 if(plan.truncated){
  const warning=document.createElement('p');warning.className='qo-bulk-replace-warning';
  warning.textContent='Слишком много совпадений. Уточните поиск: частичная замена запрещена.';
  summary.append(warning);
 }
 const list=overlay.querySelector('.qo-bulk-replace-list');
 const all=overlay.querySelector('[data-qbr-all]');
 const selected=overlay.querySelector('.qo-bulk-replace-selected');
 const apply=overlay.querySelector('[data-qbr-apply]');
 for(const item of plan.items){
  const label=document.createElement('label');label.className='qo-bulk-replace-row';
  const checkbox=document.createElement('input');checkbox.type='checkbox';
  checkbox.className='qo-bulk-replace-check';checkbox.checked=!plan.truncated;
  checkbox.value=item.key;
  const location=document.createElement('strong');location.textContent=item.sheetName+' · '+item.ref;
  const preview=document.createElement('span');preview.className='qo-bulk-replace-values';
  const before=document.createElement('span');before.textContent=item.before;
  const arrow=document.createElement('span');arrow.textContent='→';arrow.className='qo-bulk-replace-arrow';
  const after=document.createElement('span');after.textContent=item.after;
  preview.append(before,arrow,after);label.append(checkbox,location,preview);list.append(label);
 }
 const checkboxes=[...list.querySelectorAll('.qo-bulk-replace-check')];
 function sync(){
  const count=checkboxes.filter(input=>input.checked).length;
  selected.textContent='Выбрано '+count+' из '+checkboxes.length;
  all.checked=count===checkboxes.length&&checkboxes.length>0;
  all.indeterminate=count>0&&count<checkboxes.length;
  apply.disabled=count===0||plan.truncated;
 }
 list.addEventListener('change',sync);
 all.addEventListener('change',()=>{for(const input of checkboxes)input.checked=all.checked;sync();});
 apply.addEventListener('click',()=>{
  const keys=checkboxes.filter(x=>x.checked).map(x=>x.value);
  if(!keys.length)return;
  try{
   let result;
   transact(()=>{result=applyWorkbookReplacement(book(),plan,keys);});
   closeBulkReplacePreview();render();
   status('Заменено '+result.count+' ячеек на '+result.sheets+' листах','success');
  }catch(error){status(error.message,true);}
 });
 overlay.querySelector('[data-qbr-close]').addEventListener('click',closeBulkReplacePreview);
 overlay.querySelector('[data-qbr-cancel]').addEventListener('click',closeBulkReplacePreview);
 overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)closeBulkReplacePreview();});
 overlay.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeBulkReplacePreview();}
  else if(e.key==='Tab'){
   const items=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
   const current=items.indexOf(document.activeElement);
   if(items.length){e.preventDefault();e.stopPropagation();
    items[(current+(e.shiftKey?-1:1)+items.length)%items.length].focus();}
  }
 });
 document.body.append(overlay);
 if(plan.truncated){for(const item of checkboxes)item.disabled=true;all.disabled=true;}
 sync();overlay.querySelector('[data-qbr-close]').focus();
}
function replaceAll(){if(!sheet()||!searchTerm){status('Введите текст для поиска',true);return;}
 commitEditor();const clone=structuredClone(sheet());try{const count=replaceAllText(clone,searchTerm,replaceTerm);
 if(count){transact(()=>{sheet().cells=clone.cells;});drawGrid();updateSelectionStats();}
 status(count?`Заменено в ${count} ячейках (формулы не изменены)`:'Совпадений для замены нет');
 }catch(error){status(error.message,true);}}

/** TASK126: duplicate and rearrange tabs without recreating their contents. */
function duplicateSheet(id=sheet()?.id){
 commitEditor();
 try{
  let name='';
  transact(()=>{const copy=duplicateWorksheet(book(),id);validateWorkbook(book());name=copy.name;});
  setSelection('A1');render();status('Создан лист «'+name+'»');
 }catch(error){status(error.message,true);}
}
function shiftSheet(id=sheet()?.id,step){
 const b=book(),position=b?.sheets.findIndex(x=>x.id===id);
 if(!b||position<0||position+step<0||position+step>=b.sheets.length)return;
 commitEditor();
 try{
  transact(()=>{moveWorksheet(book(),id,step);validateWorkbook(book());});
  render();status('Порядок листов изменён');
 }catch(error){status(error.message,true);}
}
let qoSheetContextOpener=null;function closeSheetContextMenu(restore=false){const node=document.getElementById('qo-sheet-context');if(!node)return;node.remove();if(restore===true)qoSheetContextOpener?.focus({preventScroll:true});qoSheetContextOpener=null;}
function openSheetContextMenu(id,x,y,opener=null){
 closeSheetContextMenu();
 if(page!=='sheet')return;
 const b=book(),index=b?.sheets.findIndex(item=>item.id===id);
 if(!b||index<0)return;
 const item=b.sheets[index];qoSheetContextOpener=opener||document.querySelector('[data-action="sheet-more"]');
 const options=[
  ['duplicate','Дублировать лист',b.sheets.length>=LIMITS.sheets],
  ['rename','Переименовать',false],
  ['left','Переместить влево',index===0],
  ['right','Переместить вправо',index===b.sheets.length-1],
  ['delete','Удалить лист',b.sheets.length===1]
 ];
 const menu=document.createElement('div');
 menu.id='qo-sheet-context';menu.className='qo-sheet-context';
 menu.setAttribute('role','menu');menu.setAttribute('aria-label','Действия с листом');
 menu.innerHTML='<div class="qo-sheet-context-title">'+esc(item.name)+'</div>'+
  options.map(([op,label,disabled])=>'<button type="button" role="menuitem" data-sheet-op="'+op+'"'+
   (disabled?' disabled':'')+'>'+label+'</button>').join('');
 document.body.append(menu);
 const bounds=menu.getBoundingClientRect();
 menu.style.left=Math.max(6,Math.min(x,innerWidth-bounds.width-6))+'px';
 menu.style.top=Math.max(6,Math.min(y,innerHeight-bounds.height-6))+'px';
 menu.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>{
  const op=btn.dataset.sheetOp;closeSheetContextMenu();
  if(op==='duplicate')duplicateSheet(id);
  if(op==='rename')renameSheet(id);
  if(op==='left')shiftSheet(id,-1);
  if(op==='right')shiftSheet(id,1);
  if(op==='delete')deleteSheet(id);
 }));
 menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
app.addEventListener('contextmenu',e=>{
 const tab=e.target.closest('.sheet-tab');
 if(page!=='sheet'||!tab)return;
 e.preventDefault();e.stopImmediatePropagation();
 openSheetContextMenu(tab.dataset.id,e.clientX,e.clientY,tab);
},true);
app.addEventListener('click',e=>{
 const target=e.target.closest('[data-action="sheet-more"]');
 if(page!=='sheet'||!target)return;
 e.preventDefault();e.stopImmediatePropagation();
 const rect=target.getBoundingClientRect();
 openSheetContextMenu(book()?.activeSheetId,rect.left,rect.top-210,target);
},true);
window.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#qo-sheet-context')&&!e.target.closest('[data-action="sheet-more"]'))closeSheetContextMenu();
},true);
window.addEventListener('keydown',e=>{
 const menu=document.getElementById('qo-sheet-context');
 if(!menu)return;
 if(e.key==='Escape'){closeSheetContextMenu(true);e.preventDefault();e.stopImmediatePropagation();return;}
 if(['ArrowDown','ArrowUp'].includes(e.key)){
  const items=[...menu.querySelectorAll('button:not(:disabled)')],i=items.indexOf(document.activeElement);
  if(items.length)items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  e.preventDefault();e.stopImmediatePropagation();
 }
},true);

/** TASK127: search and switch among worksheets without widening the ribbon. */
function closeSheetNavigator(restore=false){
 const node=document.getElementById('qo-sheet-navigator');if(!node)return;node.remove();if(restore===true)document.querySelector('[data-action="sheet-navigator"]')?.focus({preventScroll:true});
}
function selectWorksheetById(id){
 const b=book();if(page!=='sheet'||!b||!b.sheets.some(s=>s.id===id))return false;
 if(!commitEditor())return false;
 if(b.activeSheetId!==id){
  b.activeSheetId=id;setSelection('A1');scrollTop=scrollLeft=0;render();wfRememberSheet();
 }
 return true;
}
function openSheetNavigator(){
 if(page!=='sheet'||!book())return;
 closeSheetContextMenu();closeSheetNavigator();
 const b=book(),modal=document.createElement('div');
 modal.id='qo-sheet-navigator';modal.className='qo-sheet-navigator-overlay';
 modal.innerHTML='<section class="qo-sheet-navigator-panel" role="dialog" aria-modal="true" aria-label="Навигатор листов">'+
  '<header><strong>Перейти к листу</strong><button type="button" data-nav-close aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></header>'+
  '<div class="qo-sheet-navigator-search"><input type="search" aria-label="Поиск листов" placeholder="Название листа..." autocomplete="off"></div>'+
  '<div class="qo-sheet-navigator-results" role="listbox" aria-label="Список листов"></div>'+
  '<footer><span class="qo-sheet-navigator-count"></span><span>Ctrl + PageUp / PageDown — переключить лист</span></footer>'+
  '</section>';
 document.body.append(modal);
 const input=modal.querySelector('input'),results=modal.querySelector('.qo-sheet-navigator-results'),
  count=modal.querySelector('.qo-sheet-navigator-count');
 function updateResults(){
  const value=input.value.trim().toLocaleLowerCase('ru-RU');
  const matches=b.sheets.map((item,i)=>({item,i})).filter(({item})=>item.name.toLocaleLowerCase('ru-RU').includes(value));
  results.replaceChildren();
  for(const {item,i} of matches){
   const btn=document.createElement('button');
   btn.type='button';btn.className='qo-sheet-navigator-result';
   btn.setAttribute('role','option');
   btn.setAttribute('aria-selected',String(item.id===b.activeSheetId));
   btn.dataset.sheetId=item.id;
   const number=document.createElement('span');number.className='qo-nav-index';number.textContent=String(i+1);
   const name=document.createElement('span');name.className='qo-nav-name';name.textContent=item.name;
   if(item.id===b.activeSheetId)btn.classList.add('is-current');
   btn.append(number,name);
   btn.addEventListener('click',()=>{closeSheetNavigator();selectWorksheetById(item.id);});
   results.append(btn);
  }
  if(!matches.length){
   const empty=document.createElement('p');empty.className='qo-nav-empty';empty.textContent='Ничего не найдено';results.append(empty);
  }
  count.textContent='Найдено '+matches.length+' из '+b.sheets.length;
 }
 input.addEventListener('input',updateResults);
 modal.querySelector('[data-nav-close]').addEventListener('click',()=>closeSheetNavigator(true));
 modal.addEventListener('pointerdown',e=>{if(e.target===modal)closeSheetNavigator(true);});
 modal.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSheetNavigator(true);}
  else if(e.key==='Enter'){
   const first=results.querySelector('.qo-sheet-navigator-result');
   if(first){e.preventDefault();e.stopPropagation();first.click();}
  }else if(e.key==='Tab'){
   const focusables=[input,...results.querySelectorAll('button'),modal.querySelector('[data-nav-close]')];
   const current=focusables.indexOf(document.activeElement);
   const next=(current+(e.shiftKey?-1:1)+focusables.length)%focusables.length;
   focusables[next].focus();e.preventDefault();e.stopPropagation();
  }
 });
 updateResults();input.focus();
}
/** TASK127: spreadsheet-like keyboard tab switching, disabled during text editing. */
window.addEventListener('keydown',e=>{
 if(page!=='sheet'||!book()||document.getElementById('qo-sheet-navigator'))return;
 if(!e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!['PageUp','PageDown'].includes(e.key))return;
 if(editing||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||
    e.target?.isContentEditable)return;
 const b=book(),index=b.sheets.findIndex(item=>item.id===b.activeSheetId);
 if(index<0)return;
 e.preventDefault();e.stopImmediatePropagation();
 const next=Math.max(0,Math.min(b.sheets.length-1,index+(e.key==='PageDown'?1:-1)));
 if(next!==index)selectWorksheetById(b.sheets[next].id);
},true);
app.addEventListener('click',e=>{
 if(page!=='sheet'||!e.target.closest('[data-action="sheet-navigator"]'))return;
 e.preventDefault();e.stopImmediatePropagation();openSheetNavigator();
},true);

/** TASK127: reorder tab on deliberate mouse drag; keep touch scrolling native. */
let sheetTabDrag=null,suppressSheetTabClick=false;
function clearSheetTabDrag(){
 document.querySelectorAll('.sheet-tab.is-reorder-target,.sheet-tab.is-reorder-source').forEach(node=>{
  node.classList.remove('is-reorder-target','is-reorder-source');
 });
 document.body.classList.remove('qo-sheet-tab-reordering');
 sheetTabDrag=null;
}
function tabAtPointer(x,y){
 const hit=document.elementFromPoint(x,y)?.closest('.sheet-tab');
 return hit?.dataset.id&&book()?.sheets.some(s=>s.id===hit.dataset.id)?hit:null;
}
app.addEventListener('pointerdown',e=>{
 if(page!=='sheet'||e.button!==0||e.pointerType!=='mouse'||editing||
    e.target.closest('.sheet-tab-editor')||document.getElementById('qo-sheet-navigator'))return;
 const tab=e.target.closest('.sheet-tab');
 if(!tab)return;
 sheetTabDrag={id:tab.dataset.id,x:e.clientX,y:e.clientY,active:false,destination:null};
},true);
window.addEventListener('pointermove',e=>{
 const d=sheetTabDrag;if(!d||page!=='sheet')return;
 if(!d.active){
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return;
  d.active=true;document.body.classList.add('qo-sheet-tab-reordering');
  [...document.querySelectorAll('.sheet-tab')].find(tab=>tab.dataset.id===d.id)?.classList.add('is-reorder-source');
 }
 const target=tabAtPointer(e.clientX,e.clientY);
 document.querySelectorAll('.sheet-tab.is-reorder-target').forEach(tab=>tab.classList.remove('is-reorder-target'));
 d.destination=target&&target.dataset.id!==d.id?target.dataset.id:null;
 if(d.destination)target.classList.add('is-reorder-target');
},true);
window.addEventListener('pointerup',e=>{
 const d=sheetTabDrag;if(!d)return;
 const target=d.active?tabAtPointer(e.clientX,e.clientY):null,
  dest=target?.dataset.id!==d.id?target?.dataset.id:null;
 clearSheetTabDrag();
 if(!d.active)return;
 suppressSheetTabClick=true;
 if(!dest)return;
 try{
  commitEditor();
  transact(()=>{reorderWorksheet(book(),d.id,dest);validateWorkbook(book());});
  render();status('Лист перемещён');
 }catch(error){status(error.message||'Не удалось переместить лист',true);}
},true);
window.addEventListener('pointercancel',clearSheetTabDrag,true);
app.addEventListener('click',e=>{
 if(!suppressSheetTabClick)return;
 suppressSheetTabClick=false;
 if(e.target.closest('.sheet-tab')){e.preventDefault();e.stopImmediatePropagation();}
},true);
function addSheet(){const b=book();if(!b)return;if(b.sheets.length>=LIMITS.sheets){status('Лимит: 25 листов');return;}
 let n=1;const names=new Set(b.sheets.map(s=>s.name.toLocaleLowerCase('ru-RU')));while(names.has(`лист ${n}`))n++;
 const name=`Лист ${n}`;transact(()=>{const s=newSheet(name);b.sheets.push(s);b.activeSheetId=s.id;});setSelection('A1');render();status(`Создан новый лист «${name}»`);}

function renameSheet(id=sheet()?.id){const b=book(),s=b?.sheets.find(x=>x.id===id);if(!s)return;
 const tab=[...document.querySelectorAll('.sheet-tab')].find(x=>x.dataset.id===id);if(!tab)return;
 const input=document.createElement('input');input.className='sheet-tab-editor';input.setAttribute('aria-label','Новое имя листа');input.maxLength=31;input.value=s.name;input.style.width=Math.max(66,Math.ceil(tab.getBoundingClientRect().width))+'px';let settled=false;
 const finish=cancel=>{if(settled)return;settled=true;const next=input.value.trim();
  if(!cancel&&next&&next!==s.name){if(/[\\/*?:\[\]]/.test(next)||b.sheets.some(x=>x.id!==id&&x.name.toLowerCase()===next.toLowerCase()))status('Название листа недопустимо или уже существует',true);
   else if(referencedFromOtherSheet(b,s))status('Переименование листа со ссылками из других листов пока запрещено',true);
   else transact(()=>{s.name=next});}
  render();};
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish(false);}if(e.key==='Escape'){e.preventDefault();finish(true);}e.stopPropagation();});
 input.addEventListener('blur',()=>finish(false));tab.replaceWith(input);input.focus();input.select();}

function deleteSheet(id=sheet()?.id){const b=book(),target=b?.sheets.find(s=>s.id===id);if(!target)return;
 if(b.sheets.length<=1){status('Нельзя удалить единственный лист');return;}
 if(referencedFromOtherSheet(b,target)){status('Этот лист используется в формулах других листов — удаление запрещено',true);return;}
 if(!confirm('Удалить лист «'+target.name+'»?'))return;
 try{
  transact(()=>{const at=b.sheets.findIndex(s=>s.id===id);b.sheets.splice(at,1);
   if(b.activeSheetId===id)b.activeSheetId=b.sheets[Math.min(at,b.sheets.length-1)].id;
   validateWorkbook(b);
  });setSelection('A1');render();status('Лист удалён');
 }catch(error){status(error.message,true);}
}
/* Shell controls navigate by native Tab/Enter; arrows only move within the module rail. */
function qoShellCurrent(id){return page===id?' aria-current="page"':'';}
function qoShellNavKey(e){
 if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const from=e.target.closest?.('button.module[data-action="route"]'),nav=from?.closest('.qo-unified-shell .modules');
 const vertical=globalThis.document?.getElementById?.('app')?.dataset?.qoNavigation==='vertical'&&globalThis.matchMedia?.('(min-width:861px)')?.matches;
 if(!nav||(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)&&!(vertical&&['ArrowUp','ArrowDown'].includes(e.key))))return;
 const buttons=Array.from(nav.querySelectorAll('button.module[data-action="route"]:not(:disabled)')).filter(b=>!b.hasAttribute('data-wf-overflow')),i=buttons.indexOf(from);
 if(i<0)return;
 const j=e.key==='Home'?0:e.key==='End'?buttons.length-1:(e.key==='ArrowLeft'||e.key==='ArrowUp')?Math.max(0,i-1):Math.min(buttons.length-1,i+1);
 e.preventDefault();e.stopPropagation();buttons[j].focus();
}
function qoFocusWorkspace(){
 const main=app.querySelector(':scope > main');if(!main)return;
 if(!main.hasAttribute('tabindex'))main.tabIndex=-1;
 main.focus({preventScroll:true});
}
function qoAppearanceKey(e){
 const menu=document.getElementById('qo-appearance-menu');if(!menu||!menu.contains(e.target))return;
 const trigger=document.querySelector('.qo-theme-toggle');
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();qoCloseTheme();trigger?.focus();return;}
 if(e.key!=='Tab')return;
 const buttons=menu.querySelectorAll('button:not(:disabled)');
 if((e.shiftKey&&e.target===buttons[0])||(!e.shiftKey&&e.target===buttons[buttons.length-1])){
  const destination=e.shiftKey?trigger:trigger?.parentElement?.querySelector('[data-action="import"]:not(:disabled)')||trigger;
  e.preventDefault();e.stopPropagation();qoCloseTheme();destination?.focus();
 }
}
// The menu uses the real tab commands. It has no document state or second router.
function qoOpenSectionMenu(trigger){
 const nav=trigger?.previousElementSibling;
 if(!nav||document.getElementById('qo-section-menu'))return;
 const routes=[...nav.querySelectorAll('button.module[data-target]')];
 const dialog=document.createElement('dialog');dialog.id='qo-section-menu';dialog.className='qo-section-menu';
 dialog.setAttribute('aria-labelledby','qo-section-menu-title');
 dialog.innerHTML='<header><strong id="qo-section-menu-title">Разделы Office</strong><button type="button" class="qo-control" data-qo-command="tool" data-close-menu aria-label="Закрыть список разделов">×</button></header><nav aria-label="Все разделы"></nav>';
 const list=dialog.querySelector('nav');
 for(const tab of routes){
  const btn=document.createElement('button');btn.type='button';btn.className='qo-section-option';btn.dataset.qoCommand='mode';
  const icon=tab.querySelector('svg')?.cloneNode(true);if(icon)btn.append(icon);
  const name=document.createElement('span');name.textContent=tab.querySelector('span')?.textContent||tab.textContent;btn.append(name);
  if(tab.hasAttribute('aria-current'))btn.setAttribute('aria-current','page');
  btn.addEventListener('click',()=>{dialog.close();const live=[...app.querySelectorAll('.qo-unified-shell .modules .module')].find(x=>x.dataset.target===tab.dataset.target);live?.click();});list.append(btn);
 }
 const anchor=trigger.getBoundingClientRect();
 dialog.style.setProperty('--wf-menu-x',Math.round(anchor.left)+'px');dialog.style.setProperty('--wf-menu-y',Math.ceil(anchor.bottom+3)+'px');
 trigger.setAttribute('aria-expanded','true');document.body.append(dialog);
 dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected){trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});}
  else if(document.activeElement===document.body)app.querySelector('.modules .module[aria-current]')?.focus({preventScroll:true});},{once:true});
 dialog.querySelector('[data-close-menu]').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.close();return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  const items=[...list.children],i=items.indexOf(document.activeElement);
  e.preventDefault();e.stopPropagation();items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
 });dialog.showModal();(list.querySelector('[aria-current]')||list.firstElementChild)?.focus();
}
function topbar(){
 const tabs=`<div class="wf-route-strip"><nav class="modules" data-qo-command-group="modes" aria-label="Разделы приложения"><button data-qo-command="mode" class="module ${page==='home'?'active':''}" data-action="route" data-target="home"${qoShellCurrent('home')} aria-label="Обзор" title="Обзор">Обзор</button><button data-qo-command="mode" class="module ${page==='sheet'?'active':''}" data-action="route" data-target="sheet"${qoShellCurrent('sheet')} aria-label="Таблицы" title="Таблицы">${qoHeaderIcon('sheet')}<span>Таблицы</span></button><button data-qo-command="mode" class="module ${page==='writer'?'active':''}" data-action="route" data-target="writer"${qoShellCurrent('writer')} aria-label="Тексты" title="Тексты">${qoHeaderIcon('writer')}<span>Тексты</span></button><button data-qo-command="mode" class="module ${page==='slides'?'active':''}" data-action="route" data-target="slides"${qoShellCurrent('slides')} aria-label="Презентации" title="Презентации">${qoHeaderIcon('slides')}<span>Презентации</span></button><button data-qo-command="mode" class="module ${page==='photo'?'active':''}" data-action="route" data-target="photo"${qoShellCurrent('photo')} aria-label="Фото — Quantum Studio" title="Фото — Quantum Studio">${qoHeaderIcon('photo')}<span>Фото</span></button>${[['diagnostics','Диагностики','diagnostics'],['work','Конструктор заданий','work'],['bank','Банк заданий','bank'],['illustrations','Банк иллюстраций','illustrations'],['studio','Студия','studio']].map(([id,name,ico])=>`<button data-qo-command="mode" class="module qo-education-module ${page===id?'active':''}" data-action="route" data-target="${id}"${qoShellCurrent(id)} aria-label="${name}" title="${name}">${qoHeaderIcon(ico)}<span>${name}</span></button>`).join('')}</nav><button type="button" class="qo-section-trigger" data-qo-command="command" data-action="section-menu" aria-haspopup="dialog" aria-expanded="false" aria-label="Разделы Office">Разделы <span aria-hidden="true">⌄</span></button></div>`;
 const current=book();
 const brand=`<button class="logo" data-action="route" data-target="home" title="На главную" aria-label="Quantum Office: на главную"><span class="logo-mark" aria-hidden="true">${qoQxBrandMark()}</span><span class="logo-wordmark">QUANTUM <b>OFFICE</b></span></button>`;
 const title=page==='illustrations'?'<span class="qo-shell-placeholder">Банк иллюстраций</span>':page==='studio'?'<span class="qo-shell-placeholder">Студия</span>':page==='writer'?`<input id="qo-writer-title" class="qo-shell-title-input" aria-label="Название текстового документа" maxlength="120" value="${esc(qoWriter.name)}" title="Переименовать документ">`:page==='slides'?`<input id="qo-slides-title" class="qo-shell-title-input" aria-label="Название презентации" maxlength="120" value="${esc(qoSlides.name)}" title="Переименовать презентацию">`:page==='photo'?`<input id="qs-project-title" class="qo-shell-title-input" aria-label="Название проекта" maxlength="120" value="${esc(qoPhotoFile)}">`:['diagnostics','work','bank'].includes(page)?`<span class="qo-shell-placeholder"${page==='work'?' id="qw-shell-title"':''}>${esc(page==='diagnostics'?'Диагностики':page==='work'?qwDoc.title:'Банк заданий')}</span>`:current?`<input id="book-name" aria-label="Название книги" value="${esc(current.name)}" maxlength="200" title="Изменить название книги">`:
  '<span class="qo-shell-placeholder">Quantum Office '+esc(QO_RELEASE_VERSION)+'</span>';
 const actions=`<div class="global-right" data-qo-command-group="toolbar"><button data-qo-command="tool" type="button" class="icon-button qo-layout-toggle" data-action="layout-settings" title="Компоновка рабочего пространства" aria-label="Компоновка рабочего пространства" aria-haspopup="dialog">${qoHeaderIcon('layout-template')}</button><button data-qo-command="tool" class="icon-button" id="qo-about-version" title="О программе" aria-label="О программе: Quantum Office ${esc(QO_RELEASE_VERSION)}" data-action="release-about">${qoWorkIcon('info',16)}</button><button data-qo-command="tool" class="qo-theme-toggle" data-action="theme-toggle" title="Оформление" aria-label="Выбрать тему оформления" aria-haspopup="dialog" aria-expanded="false">${qoHeaderIcon(qoGlobalTheme==='dark'?'sun':'moon')}</button><button data-qo-command="command" class="shell-action" data-action="import" title="Открыть файл" aria-label="Открыть файл"><span class="shell-btn-icon" aria-hidden="true">${qoHeaderIcon('open')}</span><span>Открыть</span></button><button data-qo-command="primary" class="shell-action primary" data-action="save" title="${esc(wfSaveName(page))}" aria-label="${esc(wfSaveName(page))}" ${(page==='sheet'&&current||['writer','slides','photo','diagnostics','work','bank','studio'].includes(page))?'':'disabled'}><span class="shell-btn-icon" aria-hidden="true">${qoHeaderIcon('save')}</span><span>${esc(wfSaveName(page))}</span></button><button data-qo-command="tool" class="icon-button" data-action="backup" title="${officeBackupScope}" aria-label="Резервная копия Office и банка">${qoHeaderIcon('backup')}</button></div>`;
 return `<header class="global-bar compact-shell qo-unified-shell"><button class="qo-skip-workspace" type="button" data-action="focus-workspace">К рабочей области</button>${brand}${tabs}<div class="shell-document"><div class="shell-doc-wrap">${title}<span class="shell-save" id="storage-indicator">● Черновик в браузере</span></div></div>${actions}</header>`;
}
function launcherIcon(kind){
 const common='viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"';
 if(kind==='sheet')return `<svg ${common}><rect x="11" y="10" width="58" height="60" rx="9" fill="#E6F5EC" stroke="#2C9765" stroke-width="2.2"/><path d="M11 27H69M11 42H69M11 56H69M30 27V70M49 27V70" stroke="#69B58D" stroke-width="1.7"/><rect x="31" y="43" width="17" height="12" rx="2" fill="#269465"/><path d="M34 49H45" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`;
 if(kind==='writer')return `<svg ${common}><path d="M20 9H51L64 22V69A4 4 0 0160 73H20A4 4 0 0116 69V13A4 4 0 0120 9Z" fill="#EFEAFC" stroke="#7764BD" stroke-width="2.2"/><path d="M50 9V23H64" stroke="#7764BD" stroke-width="2.2"/><path d="M25 34H53M25 43H54M25 52H50M25 61H44" stroke="#9886CF" stroke-width="3.4" stroke-linecap="round"/><path d="M25 26H39" stroke="#6551AC" stroke-width="3.4" stroke-linecap="round"/></svg>`;
 return `<svg ${common}><rect x="9" y="12" width="62" height="46" rx="7" fill="#FFF0E4" stroke="#DC8B48" stroke-width="2.2"/><rect x="17" y="20" width="46" height="30" rx="3" fill="#E6A56B"/><path d="M23 44L33 33L42 39L52 27L60 41" stroke="white" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 58V70M27 70H53" stroke="#DC8B48" stroke-width="3" stroke-linecap="round"/></svg>`;
}
function templatesPage(){
 const mode=templateKind;
 const data={
  sheet:{name:'Шаблоны таблиц',description:'Выберите основу для новой книги. Исходные шаблоны не изменяются.',items:[
   ['new','Пустая книга','Свободная таблица с несколькими листами по необходимости','grid'],
   ['schedule','Недельное расписание занятий','Дни недели, ученики, предметы, время, план и оплата','calendar'],
   ['journal','Журнал учеников','Учёт учащихся, контактов и занятий','users'],
   ['budget','Учёт доходов и расходов','Финансовая таблица с итогами','budget']]},
  writer:{name:'Шаблоны текстов',description:'Выберите шаблон или начните с пустой страницы в Quantum Writer.',items:[
   ['writer-blank','Пустой документ','Чистая страница для текста, таблиц и иллюстраций','file'],
   ['writer-lesson','Конспект занятия','Структура урока, цели и материалы','file'],
   ['writer-letter','Письмо','Деловые и личные письма','file']]},
  slides:{name:'Шаблоны презентаций',description:'Выбери отправную точку для новой презентации. Шаблон останется без изменений.',items:[
   ['slides-blank','Пустая презентация','Чистый слайд для собственной композиции','slides'],
   ['slides-lesson','Учебный материал','Слайды для объяснения темы','slides'],
   ['slides-report','Доклад','Титульный слайд, разделы и выводы','slides']]}}[mode];
 const subject={sheet:'Таблицы',writer:'Тексты',slides:'Презентации'}[mode];
 const cards=data.items.map(([key,title,brief])=>{
  const button=qoTemplateSample({subject,title,brief,proof:QO_DOCUMENT_PROOFS[key],action:'Создать по шаблону',accessibleName:'Создать по шаблону: '+title});
  button.classList.add('template-card');button.dataset.action='template-create';button.dataset.template=key;return button.outerHTML;
 }).join('');
 return `<main class="templates-page qo-document-samples"><div class="templates-heading"><button data-qo-command="command" data-action="route" data-target="home" class="templates-back">← На главную</button><h1>${data.name}</h1><p>${data.description}</p></div><div class="templates-grid">${cards}</div></main>`;

}
function qxPhotoLauncherInput(asLayer){
 route('photo');if(page!=='photo')return;
 // A cancelled chooser performs no mutation. The original, validated import handlers own all file changes.
 document.getElementById(asLayer?'qs-image-file':'qo-photo-file')?.click();
}
function homepage(){
 const current=book();
 const updatedKey=b=>{const n=typeof b.updated==='number'?b.updated:Date.parse(b.updated);return Number.isFinite(n)?n:0;};
 const cards=[...workspace.books].sort((a,b)=>updatedKey(b)-updatedKey(a)).map(b=>`<article class="file-card"><button class="file-open" data-action="open" data-id="${esc(b.id)}"><span class="file-emoji" aria-hidden="true">▦</span><span class="file-card-name">${esc(b.name)}</span><small>${b.sheets.length} ${b.sheets.length===1?'лист':'листов'} · ${niceDate(b.updated)}</small></button><div class="file-card-actions"><button data-action="rename-book" data-id="${esc(b.id)}" aria-label="Переименовать книгу ${esc(b.name)}">Переименовать</button><button data-action="clone" data-id="${esc(b.id)}">Дублировать</button><button data-action="delete" data-id="${esc(b.id)}">Удалить</button></div></article>`).join('');
 return `<main class="home-main office-launcher"><header class="qx-office-desk"><div><p>Quantum Office</p><h1>Рабочее место</h1></div>${current?`<button type="button" class="qx-resume-book" data-action="open" data-id="${esc(current.id)}" title="Открыть текущую книгу: ${esc(current.name)}">${qoHeaderIcon('sheet')}<span><small>Продолжить таблицу</small><strong>${esc(current.name)}</strong></span></button>`:''}</header><div class="qo-home-desk-grid"><div class="qo-home-editors"><h2 class="qo-launcher-heading">Офисные редакторы</h2>${qoEducationView.version?'<button type="button" data-action="reset-education-view">Сбросить рабочее место</button>':' '}<div class="launcher-tools" aria-label="Офисные редакторы">
 <section class="launcher-editor" aria-label="Таблицы">
  <button class="launcher-tile sheets" data-action="new"><span class="launcher-art">${launcherIcon('sheet')}</span><span class="launcher-name">Таблицы</span><span class="launcher-description">Данные, расчёты и расписания</span><span class="launcher-state available">Новая таблица</span></button>
  <div class="launcher-insets">
   <button class="launcher-inset" data-action="template-create" data-template="schedule"><span class="launcher-inset-art">${qoHeaderIcon('sheet')}</span><span>Расписание</span></button>
   <button class="launcher-inset" data-action="example"><span class="launcher-inset-art">${qoHeaderIcon('sheet')}</span><span>Пример</span></button>
  </div>
  <div class="launcher-template-actions"><button data-action="templates" data-kind="sheet">Шаблоны таблиц <span>→</span></button></div>
 </section>
 <section class="launcher-editor" aria-label="Тексты">
  <button class="launcher-tile writer" data-action="route" data-target="writer" aria-label="Тексты"><span class="launcher-art">${launcherIcon('writer')}</span><span class="launcher-name">Тексты</span><span class="launcher-description">Документы и оформление</span><span class="launcher-state available" title="${esc(qoWriter.name)}">${esc(qoWriter.name||'Открыть редактор')}</span></button>
  <div class="launcher-insets">
   <button class="launcher-inset" data-action="template-create" data-template="writer-blank"><span class="launcher-inset-art">${qoHeaderIcon('writer')}</span><span>Новый</span></button>
   <button class="launcher-inset" data-action="launcher-writer-open"><span class="launcher-inset-art">${qoHeaderIcon('open')}</span><span>Открыть</span></button>
  </div>
  <div class="launcher-template-actions"><button data-action="templates" data-kind="writer">Шаблоны текстов <span>→</span></button></div>
 </section>
 <section class="launcher-editor" aria-label="Презентации">
  <button class="launcher-tile slides" data-action="route" data-target="slides" aria-label="Презентации"><span class="launcher-art">${launcherIcon('slides')}</span><span class="launcher-name">Презентации</span><span class="launcher-description">Слайды и выступления</span><span class="launcher-state available" title="${esc(qoSlides.name)}">${esc(qoSlides.name||'Открыть редактор')}</span></button>
  <div class="launcher-insets">
   <button class="launcher-inset" data-action="template-create" data-template="slides-blank"><span class="launcher-inset-art">${qoHeaderIcon('slides')}</span><span>Новая</span></button>
   <button class="launcher-inset" data-action="template-create" data-template="slides-lesson"><span class="launcher-inset-art">${qoHeaderIcon('slides')}</span><span>Учебная</span></button>
  </div>
  <div class="launcher-template-actions"><button data-action="templates" data-kind="slides">Шаблоны презентаций <span>→</span></button></div>
 </section>
 <section class="launcher-editor" aria-label="Фото">
  <button class="launcher-tile photo" data-action="route" data-target="photo" aria-label="Фото — Quantum Studio"><span class="launcher-art">${qoHeaderIcon('photo')}</span><span class="launcher-name">Quantum Studio</span><span class="launcher-description">Изображения, рисование и коррекция</span><span class="launcher-state available" title="${esc(qoPhotoFile)}">${esc(qoPhotoFile||'Открыть холст')}</span></button>
  <div class="launcher-insets">
   <button class="launcher-inset" data-action="launcher-photo-layer" title="Добавить изображение как отдельный редактируемый слой"><span class="launcher-inset-art">${qoHeaderIcon('photo')}</span><span>Добавить фото слоем</span></button>
   <button class="launcher-inset" data-action="launcher-photo-open" title="Открыть изображение как фон или проект QSTUDIO"><span class="launcher-inset-art">${qoHeaderIcon('open')}</span><span>Открыть фон / проект</span></button>
  </div>
  <div class="launcher-template-actions launcher-template-empty" aria-hidden="true"></div>
 </section></div>
 <h2 class="qo-launcher-heading">Образовательные инструменты</h2><div class="launcher-tools qo-education-launcher" aria-label="Образовательные инструменты">
 ${[['diagnostics','Диагностики','Диагностика знаний и занятия','writer','route'],['work','Конструктор заданий','Работы, варианты и PDF','slides','launcher-work'],['bank','Банк заданий','Каталог и подбор заданий','sheet','launcher-bank'],['illustrations','Банк иллюстраций','Графики, схемы и чертежи','sheet','route'],['studio','Студия','Лекции, сценарии и публикации','writer','route']].map(([id,name,description,ico,action])=>`<button class="launcher-tile ${ico==='sheet'?'sheets':ico}" data-action="${action}" data-target="${id}"><span class="launcher-art">${qoHeaderIcon(id)}</span><span class="launcher-name">${name}</span><span class="launcher-description">${description}</span></button>`).join('')}</div>
 <div class="launcher-secondary"><button data-action="example">Открыть пример таблицы</button><button data-action="import">Открыть файл XLSX / QBOOK / CSV</button><button data-action="open-disk">Открыть QBOOK с диска</button></div>
 </div><aside class="qo-home-library" aria-label="Книги и проекты"><div class="launcher-files"><div class="launcher-files-top"><h2 class="qo-launcher-heading">Книги в этом рабочем месте</h2><button data-action="backup" type="button" data-qo-command="command" title="${officeBackupScope}">Создать резервную копию</button><button type="button" data-qo-command="command" data-action="restore-backup">Восстановить из QBACKUP</button></div>${cards?'<label class="qo-home-filter-label">Найти книгу<input class="qo-home-filter" type="search" placeholder="По названию" aria-controls="qo-home-books"></label><span data-qo-filter-count role="status"></span>':''}<div class="files-grid" id="qo-home-books">${cards||'<div class="empty-files"><span>◇</span><strong>Пока нет табличных книг</strong><p>Создайте таблицу или начните с шаблона расписания.</p></div>'}</div><p data-qo-filter-empty hidden>Нет книг с таким названием. Измените запрос.</p></div><section class="qo-home-project"><h3>Проект преподавателя</h3><p>Открывает книгу учеников и журнал из файла QTEACHER как отдельную книгу.</p><button type="button" data-hub-action="project-import">Открыть проект QTEACHER</button><input id="qo-hub-project-file" type="file" accept=".qteacher,application/json" hidden></section></aside></div><div class="launcher-note">${officeBackupScope}</div></main>`;
}
// TASK089: First usable offline Writer and Slides workspaces, independently saved.
const qoDeskRead=(key,otherwise)=>{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):otherwise;}catch{return otherwise;}};
const qoWriterKey='quantum-office-writer-v1',qoSlidesKey='quantum-office-slides-v1';
const qoNewWriter=()=>({name:'Новый документ',html:'<p><br></p>',updated:Date.now()});
let qoWriter=qoDeskRead(qoWriterKey,qoNewWriter());
if(!qoWriter||typeof qoWriter.name!=='string'||typeof qoWriter.html!=='string')qoWriter=qoNewWriter();
const qoWriterDefaults=()=>({margin:20,font:'Georgia',size:16,line:1.55,paper:'A4',orientation:'portrait',header:'',footer:'',pageNumber:true});
function qoWriterLayout(){
 const x=qoWriter.layout&&typeof qoWriter.layout==='object'?qoWriter.layout:{};
 return {paper:['A4','A5','Letter'].includes(x.paper)?x.paper:'A4',
  orientation:['portrait','landscape'].includes(x.orientation)?x.orientation:'portrait',
  header:typeof x.header==='string'?x.header.slice(0,120).replace(/[\u0000-\u001f]/g,' '):'',
  footer:typeof x.footer==='string'?x.footer.slice(0,120).replace(/[\u0000-\u001f]/g,' '):'',
  margin:[12,15,20,25,30].includes(+x.margin)?+x.margin:20,
  font:['Georgia','Arial','Times New Roman','Segoe UI','Verdana','Calibri','Cambria','Tahoma','Trebuchet MS','Courier New','Comic Sans MS'].includes(x.font)?x.font:'Georgia',
  size:Number.isInteger(+x.size)&&+x.size>=8&&+x.size<=96?+x.size:16,
  line:[1.2,1.4,1.55,1.8,2].includes(+x.line)?+x.line:1.55,
  pageNumber:x.pageNumber!==false};
}
qoWriter.layout=qoWriterLayout();
wfWriterAdoptLocal(qoWriter);
let qoWriterSelectionRange=null,qoWriterSelectedImage=null;
function qoWriterCSS(){const f=qoWriterLayout(),[width,height]=qoWriterPaperSize(f);return `--qo-writer-margin:${f.margin}mm;--qo-writer-font:'${f.font}';--qo-writer-size:${f.size}px;--qo-writer-line:${f.line};--qo-writer-paper-width:${width}mm;--qo-writer-paper-height:${height}mm`;}

const qoNewSlide=(i=1)=>({id:'slide-'+Date.now()+'-'+Math.random().toString(16).slice(2,8),bg:'#ffffff',items:[
 {id:'title',kind:'text',text:i===1?'Заголовок презентации':'Новый слайд',x:8,y:15,w:84,h:21,size:36,bold:true,color:'#193b32',align:'center'},
 {id:'body',kind:'text',text:i===1?'Подзаголовок или тема урока':'Добавьте содержание слайда',x:12,y:49,w:76,h:19,size:21,bold:false,color:'#55746a',align:'center'}
]});
const qoNewSlides=()=>({name:'Новая презентация',slides:[qoNewSlide()],active:0,selected:'title',updated:Date.now()});
let qoSlides=qoDeskRead(qoSlidesKey,qoNewSlides());
if(!qoSlides||!Array.isArray(qoSlides.slides)||!qoSlides.slides.length)qoSlides=qoNewSlides();
const qoSafeURL=s=>{try{const url=new URL(s);return ['https:','http:','mailto:'].includes(url.protocol)?url.href:null;}catch{return null;}};
function qoSafeRich(html,rejectOversizeImage=false){
 const template=document.createElement('template');template.innerHTML=String(html||'');
 const allow=new Set(['DIV','P','BR','H1','H2','H3','UL','OL','LI','B','STRONG','I','EM','U','S','SUP','SUB','SPAN','FONT','BLOCKQUOTE','A','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','IMG']);
 const out=document.createElement('div');
 function copyChildren(parent,dest){
  for(const node of parent.childNodes){
   if(node.nodeType===3){dest.append(document.createTextNode(node.textContent));continue;}
   if(node.nodeType!==1)continue;
   if(['STYLE','SCRIPT','HEAD','META','LINK','TITLE','NOSCRIPT','IFRAME','OBJECT','EMBED','SVG','MATH'].includes(node.tagName))continue;
   if(!allow.has(node.tagName)){copyChildren(node,dest);continue;}
   if(['STYLE','SCRIPT','HEAD','META','LINK','TITLE','NOSCRIPT','IFRAME','OBJECT','EMBED'].includes(node.tagName))continue;
   const next=document.createElement(node.tagName==='FONT'?'span':node.tagName.toLowerCase());
   if(node.tagName==='SPAN'&&node.hasAttribute('data-qo-equation')){
    const source=node.dataset.qoEquation;
    try{dest.append(qoWriterFormula(source,node.dataset.size,node.dataset.mode));}
    catch{dest.append(document.createTextNode(source));}
    continue;
   }
   if(node.tagName==='IMG'){
    const src=node.getAttribute('src')||'';
    if(!/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(src))continue;
    if(src.length>2_700_000){if(rejectOversizeImage)throw Error('Встроенное изображение слишком велико. Документ не открыт, прежний черновик не изменён. Уменьшите изображение в копии файла.');continue;}
    next.setAttribute('src',src);next.setAttribute('alt',(node.getAttribute('alt')||'Изображение').slice(0,120));
    const width=node.style.width;if(/^\d{1,3}%$/.test(width)&&parseInt(width)>=10&&parseInt(width)<=100)next.style.width=width;
    dest.append(next);continue;
   }
   if(node.tagName==='DIV'&&node.getAttribute('data-qo-break')==='true'){
    next.setAttribute('data-qo-break','true');next.setAttribute('contenteditable','false');dest.append(next);continue;
   }
   if(node.tagName==='DIV'&&node.getAttribute('data-qo-toc')==='true'){
    next.setAttribute('data-qo-toc','true');next.setAttribute('contenteditable','false');
   }
   if(['H1','H2','H3'].includes(node.tagName)&&QO_WRITER_TOC_ID.test(node.id))next.id=node.id;
   if(node.tagName==='TH'||node.tagName==='TD'){
    const colspan=Math.min(12,Math.max(1,+node.getAttribute('colspan')||1));
    if(colspan>1)next.setAttribute('colspan',String(colspan));
   }

   if(node.tagName==='A'){
    const raw=node.getAttribute('href')||'';
    if(/^#qo-toc-h-\d{1,6}$/.test(raw))next.setAttribute('href',raw);
    else {const href=qoSafeURL(raw);if(href){next.setAttribute('href',href);next.setAttribute('target','_blank');next.setAttribute('rel','noopener noreferrer');}}
   }
   const alignment=node.style?.textAlign;
   if(['left','center','right','justify'].includes(alignment))next.style.textAlign=alignment;
   if(['P','DIV','H1','H2','H3','LI','BLOCKQUOTE'].includes(node.tagName)){
    const rules=[['marginLeft','mm',0,50],['textIndent','mm',-20,30],['marginTop','pt',0,48],['marginBottom','pt',0,48]];
    for(const [property,unit,min,max] of rules){
     const raw=node.style?.[property]||'',m=/^(-?\d+(?:\.\d{1,2})?)(mm|pt)$/.exec(raw);
     if(m&&m[2]===unit&&Number(m[1])>=min&&Number(m[1])<=max)next.style[property]=m[1]+unit;
    }
   }
   if(node.tagName==='SPAN'||node.tagName==='FONT'){
    const color=(node.tagName==='FONT'?node.getAttribute('color'):node.style.color),fontSize=node.style.fontSize,bg=node.style.backgroundColor;
    if(bg&&CSS.supports('color',bg))next.style.backgroundColor=bg;
    if(color&&CSS.supports('color',color))next.style.color=color;
    if(fontSize&&/^\d{1,2}px$/.test(fontSize))next.style.fontSize=fontSize;
    const weight=node.style.fontWeight,italic=node.style.fontStyle,decoration=node.style.textDecorationLine;
    if(['bold','normal','700','400'].includes(weight))next.style.fontWeight=weight;
    if(['italic','normal'].includes(italic))next.style.fontStyle=italic;
    if(['underline','line-through','underline line-through','none'].includes(decoration))next.style.textDecorationLine=decoration;
   }
   copyChildren(node,next);dest.append(next);
  }
 }
 copyChildren(template.content,out);qoWriterLiftBlocks(out);return out.innerHTML;
}
// QO-022: keep immediate draft writes and the existing sanitizer. Cache only
// independent, well-formed top-level paragraphs/headings and explicit breaks.
// Compare live serialized input even for nodes modified by plugins/undo/IME.
// Text nodes, lists, tables, unusual nesting and large input take the old path.
const qoWriterCleanBlocks=new WeakMap();
const qoWriterBlockTags='span,b,strong,i,em,u,s,sup,sub,br,font,a,img,math,semantics,mrow,mi,mn,mo,mtext,mfrac,msqrt,mroot,msub,msup,msubsup,munder,mover,munderover,mtable,mtr,mtd,mstyle,mpadded,mspace';
function qoWriterDraftHTML(editor){
 const blocks=editor.childNodes;
 if(!blocks?.length)return qoSafeRich(editor.innerHTML);
 const clean=[];let total=0;
 for(const node of blocks){
  const para=/^(P|H[1-3])$/.test(node.tagName);
  const pageBreak=node.tagName==='DIV'&&node.getAttribute('data-qo-break')==='true'&&!node.childNodes.length;
  if(!para&&!pageBreak)return qoSafeRich(editor.innerHTML);
  const raw=node.outerHTML;if(typeof raw!=='string')return qoSafeRich(editor.innerHTML);
  total+=raw.length;
  // Do not bypass the complete-document contract by processing oversize chunks separately.
  if(total>2400000)return qoSafeRich(editor.innerHTML);
  let entry=qoWriterCleanBlocks.get(node);
  if(!entry||entry.raw!==raw){
   if(para&&node.querySelector(':not('+qoWriterBlockTags+')'))return qoSafeRich(editor.innerHTML);
   entry={raw,clean:qoSafeRich(raw)};qoWriterCleanBlocks.set(node,entry);
  }
  clean.push(entry.clean);
 }
 return clean.join('');
}
function qoPersistWriter(){
 const editor=document.getElementById('qo-writer-page');if(editor){qoWriterTocRefresh();qoWriter.html=qoWriterDraftHTML(editor);}
 const title=document.getElementById('qo-writer-title');if(title)qoWriter.name=title.value.trim().slice(0,120)||'Новый документ';
 qoWriter.updated=Date.now();try{localStorage.setItem(qoWriterKey,JSON.stringify(globalThis.crypto?.randomUUID?wfWriterEnvelope(qoWriter):qoWriter));qoWriterSavedLocal=true;}catch{qoWriterSavedLocal=false;status('Документ не записан в браузере. Сохраните QDOC или HTML.',true);}updateSaveIndicator();
}
// Local profile identity is part of the one atomic draft record, not the
// portable Writer model. Failed/pending writes cannot make another instance
// eligible: a cold reader must obtain the exact id AND revision from storage.
function wfWriterState(doc){return doc[Symbol.for('QuantumOffice.localWriterReceipt')];}
function wfSetWriterState(doc,id,rev){const value={id,rev,html:doc.html,name:doc.name,layout:JSON.stringify(doc.layout)};
 Object.defineProperty(doc,Symbol.for('QuantumOffice.localWriterReceipt'),{value,configurable:true});return value;}
function wfWriterAdoptLocal(doc){const tag=doc._wfWriterLocal;delete doc._wfWriterLocal;
 const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
 if(uuid(tag?.id)&&uuid(tag?.rev))wfSetWriterState(doc,tag.id,tag.rev);}
function wfWriterEnvelope(doc){const old=wfWriterState(doc);
 const state=old&&old.html===doc.html&&old.name===doc.name&&old.layout===JSON.stringify(doc.layout)?old:
  wfSetWriterState(doc,old?.id||crypto.randomUUID(),crypto.randomUUID());
 return {...doc,_wfWriterLocal:{id:state.id,rev:state.rev}};}
// TASK092: editor-specific contextual ribbon and native-looking compact icon controls.
/* DESIGN04: workspace configuration, never part of a document or its export. */
const qx4Volatile=Object.create(null);
function qx4Pref(route,key,fallback){
 const saved=globalThis.qoLayoutPrefs?.get(route,key,fallback);
 return typeof saved==='boolean'?saved:qx4Volatile[route+':'+key]??fallback;
}
function qx4PrefSet(route,key,value){
 if(globalThis.qoLayoutPrefs){globalThis.qoLayoutPrefs.set(route,key,!!value);return;}
 qx4Volatile[route+':'+key]=!!value;
}
const QX4_SHORTCUTS=Object.freeze({
 writer:['writer-nav-find','writer-print','writer-export-qdoc'],
 slides:['slides-export-png','slides-export','slides-add-text','slides-add-image','slides-add-shape'],
 sheet:['find-open','charts-open','print-open','chart-line','chart-scatter']
});
function qx4Shortcut(route,key){return Object.hasOwn(QX4_SHORTCUTS,route)&&QX4_SHORTCUTS[route].includes(key)?key:null;}
function qx4Tool(action,label,icon,extra=''){
 const binding=action.startsWith('qx4-')?'data-action="'+action+'"':'data-action="qx4-shortcut" data-qx4-command="'+action+'"';
 return '<button type="button" class="qx4-fast" data-qo-command="tool" '+binding+' title="'+esc(label)+'" aria-label="'+esc(label)+'" '+extra+'>'+qoWorkIcon(icon,16)+'<span>'+esc(label)+'</span></button>';
}
function qx4Bar(kind,tabs){
 const groups={writer:[['writer-nav-find','Найти','search'],['writer-print','Печать','printer'],['writer-export-qdoc','Сохранить QDOC','save']],slides:[['slides-export-png','Слайд в PNG','image'],['slides-export','Сохранить QSLIDES','save']],sheet:[['find-open','Найти','search'],['charts-open','Диаграммы','chart-no-axes-combined'],['print-open','Печать','printer']]};
 const quick=groups[kind].map(([a,l,i])=>qx4Tool(a,l,i)).join('');
 return '<div class="qx4-commandline">'+tabs+'<div class="qx4-fastbar" data-qo-command-group="toolbar" role="group" aria-label="Быстрые команды">'+quick+(kind==='sheet'?qx4Tool('qx4-sheet-ribbon','Лента','panel-top','aria-controls="qo-sheet-tabpanel" aria-expanded="'+qx4Pref('sheet','ribbonOpen',true)+'"'):'')+'</div></div>';
}
function qx4WriterDefault(){return !!globalThis.matchMedia?.('(min-width: 1540px)').matches;}
function qx4DockMarkup(where,open,content){
 // Authoritative controls exist once: same IDs, listeners and form values in either host.
 const side=where==='side';return '<div id="qx4-layout-'+where+'" class="qx4-page-tools">'+(side===open?content:'')+'</div>';
}
function qx4MoveDock(from,to){
 if(!from||!to||from===to)return;
 while(from.firstElementChild)to.appendChild(from.firstElementChild);
}
function qx4DockWriter(open){
 const panel=document.getElementById('qx4-page-inspector'),side=document.getElementById('qx4-layout-side'),ribbon=document.getElementById('qx4-layout-ribbon'),stub=document.getElementById('qx4-layout-stub');
 if(!panel||!ribbon||!side||!stub)return;
 const active=document.activeElement,restoreFocus=!open&&(panel.contains(active)||stub.contains?.(active));
 qx4MoveDock(open?ribbon:side,open?side:ribbon);panel.hidden=!open;stub.hidden=!open;
 for(const b of document.querySelectorAll('[data-action="qx4-writer-properties"]'))b.setAttribute('aria-expanded',String(open));
 if(restoreFocus)document.getElementById('qx4-reader-page')?.focus({preventScroll:true});
}
function qx4SlideRail(open){
 const rail=document.getElementById('qx4-filmstrip'),layout=rail?.closest('.qo-slides-layout'),btn=document.getElementById('qx4-filmstrip-toggle');if(!rail||!layout||!btn)return;
 if(!open&&rail.contains(document.activeElement))btn.focus({preventScroll:true});
 rail.hidden=!open;layout.dataset.qx4Film=open?'open':'closed';btn.setAttribute('aria-expanded',String(open));
}
function qx4SheetRibbon(open){
 const panel=document.getElementById('qo-sheet-tabpanel'),ribbon=panel?.closest('.ribbon'),btn=ribbon?.querySelector('[data-action="qx4-sheet-ribbon"]');if(!ribbon||!btn)return;
 if(!open&&panel.contains(document.activeElement))btn.focus({preventScroll:true});
 panel.hidden=!open;ribbon.dataset.qx4Ribbon=open?'open':'closed';btn.setAttribute('aria-expanded',String(open));
}
function qx4OfficeAction(action,b){
 const map={'qx4-writer-properties':['writer','rightOpen',qx4DockWriter],'qx4-filmstrip':['slides','leftOpen',qx4SlideRail],'qx4-sheet-ribbon':['sheet','ribbonOpen',qx4SheetRibbon]};
 if(!Object.hasOwn(map,action)||page!==map[action][0])return false;
 const [route,key,apply]=map[action],open=b.getAttribute('aria-expanded')!=='true';
 if(route==='writer')qoWriterRememberSelection();
 qx4PrefSet(route,key,open);apply(open);return true;
}
function qx4ApplyLayoutEvent(event){
 const {route,key}=event.detail||{};
 if(route!==page)return;
 const changed=k=>!key||key===k;
 if(route==='writer'){
  if(changed('rightOpen'))qx4DockWriter(qx4Pref(route,'rightOpen',qx4WriterDefault()));
  if(changed('leftOpen')){const v=qx4Pref(route,'leftOpen',false);if(v!==qoWriterNavVisible){const held=document.activeElement;qoWriterNavToggle(v,qoWriterNavMode,false);if(held?.isConnected&&!held.closest('[hidden]'))held.focus({preventScroll:true});}}
 }else if(route==='slides'){
  if(changed('leftOpen'))qx4SlideRail(qx4Pref(route,'leftOpen',true));
  if(changed('rightOpen')){if(!key)qoSlideInspectorOpen=null;qoSlideInspectorApply(qoSlideInspectorVisible());}
 }else if(route==='sheet'&&changed('ribbonOpen'))qx4SheetRibbon(qx4Pref(route,'ribbonOpen',true));
}
globalThis.addEventListener?.('qo-layout-changed',qx4ApplyLayoutEvent);

const qoWorkspaceTab={writer:'home',slides:'home',photo:'home'};
// A file command speaks its format: DOCX, HTML and TXT are not three indistinguishable file icons.
function qoWorkButton(action,label,icon,extra='',variant=''){
 // Named actions keep their icon and visible format/operation together; the same renderer handles compact tools.
 if(/^named-(command|primary|danger)$/.test(variant))return '<button type="button" class="qo-office-named-command" data-qo-command="'+variant.slice(6)+'" data-action="'+action+'">'+qoWorkIcon(icon,16)+'<span>'+esc(label)+'</span></button>';
 return `<button type="button" class="qo-work-btn ${variant}" data-qo-command="${variant.includes('qo-accent-tool')?'primary':['slides-remove','writer-delete-table','writer-remove-image','writer-delete-row','writer-toc-remove'].includes(action)?'danger':/^(writer-(export|import|new|print)|slides-(import|export)|save-as)/.test(action)?'command':'tool'}" data-action="${action}" ${extra} title="${esc(label)}" aria-label="${esc(label)}">${qoWorkIcon(icon)}<span>${esc(label)}</span></button>`;}
function qoWorkTabBar(kind,tabs){
 const office=['writer','slides','photo'].includes(kind);
 return `<nav class="qo-work-tabs" data-qo-command-group="modes" role="tablist" aria-label="Разделы инструментов">${tabs.map(([id,name])=>{
  const selected=qoWorkspaceTab[kind]===id;
  return `<button type="button" data-qo-command="mode" data-action="workspace-tab" data-editor="${kind}" data-tab="${id}" class="qo-work-tab ${selected?'active':''}" aria-selected="${selected}" role="tab" ${office?`id="qo-${kind}-tab-${id}" aria-controls="qo-${kind}-panel-${id}" tabindex="${selected?0:-1}"`:''}>${name}</button>`;
 }).join('')}</nav>`;
}
function qoWorkGroup(title,children,extra='',writerContext=''){return `<div class="qo-work-group ${extra}" ${writerContext?`data-writer-context="${writerContext}" hidden`:''} role="group" aria-label="${esc(title)}"><div class="qo-work-group-body" data-qo-command-group="toolbar">${children}</div><div class="qo-work-group-caption">${title}</div></div>`;}
function qoWorkPanel(kind,id,html){return `<div class="qo-work-panel ${qoWorkspaceTab[kind]===id?'active':''}" data-editor-panel="${kind}" data-panel-tab="${id}" ${['writer','slides','photo'].includes(kind)?`role="tabpanel" id="qo-${kind}-panel-${id}" aria-labelledby="qo-${kind}-tab-${id}"`:''} ${qoWorkspaceTab[kind]===id?'':'hidden'}>${html}</div>`;}
function qoWorkSwitchTab(kind,tab){
 if(!['writer','slides','photo'].includes(kind))return;
 if(!document.querySelector(`[data-editor-panel="${kind}"][data-panel-tab="${tab}"]`))return;
 if(kind==='writer')qoWriterRememberSelection();
 qoWorkspaceTab[kind]=tab;
 document.querySelectorAll(`[data-editor-panel="${kind}"]`).forEach(el=>{const on=el.dataset.panelTab===tab;el.hidden=!on;el.classList.toggle('active',on);});
 document.querySelectorAll(`.qo-work-tabs [data-editor="${kind}"]`).forEach(el=>{const on=el.dataset.tab===tab;el.classList.toggle('active',on);el.setAttribute('aria-selected',String(on));el.tabIndex=on?0:-1;});
}
// Move between office ribbon tabs without intercepting document or IME input.
function qoOfficeRibbonKey(e){
 if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const key=e.key;if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
 const tab=e.target.closest?.('[role="tab"]');
 if(!tab||!(tab.dataset.action==='ribbon'||(tab.dataset.action==='workspace-tab'&&['writer','slides','photo'].includes(tab.dataset.editor))))return;
 const list=tab.closest('[role="tablist"]');if(!list)return;
 const tabs=[...list.querySelectorAll('[role="tab"]:not(:disabled)')],i=tabs.indexOf(tab);if(i<0)return;
 const index=key==='Home'?0:key==='End'?tabs.length-1:(i+(key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
 e.preventDefault();e.stopPropagation();if(tabs[index]===tab)return;
 tabs[index].focus();tabs[index].click();
}
app.addEventListener('keydown',qoOfficeRibbonKey,true);
qoPsInstallWorkspaceViews();
function qoWriterStats(){const doc=document.getElementById('qo-writer-page'),out=document.getElementById('qo-writer-stats');if(!doc||!out)return;const value=doc.innerText.trim(),words=(value.match(/\S+/g)||[]).length,paragraphs=value.split(/\n+/).filter(Boolean).length;out.textContent=`Слов: ${words} · Знаков: ${value.length} · Абзацев: ${paragraphs} · Чтение: ~${Math.max(1,Math.ceil(words/180))} мин`;}
// View state only: neither the document nor its undo history is rebuilt to enter Focus.
let qxWriterFocus=false;
function qxWriterViewCommand(action,button){
 if(action==='writer-map-toggle'){
  const open=!(qoWriterNavVisible&&qoWriterNavMode==='outline');
  qoWriterNavToggle(open,'outline');
  if(open)document.querySelector('#qo-writer-navigation [data-qwn-mode="outline"]')?.focus();
  return;
 }
 if(action!=='writer-focus-toggle')return;
 const main=button.closest('[data-qo-office="writer"]'),tools=document.getElementById('qx-writer-tools');
 if(!main||!tools)return;
 qxWriterFocus=!qxWriterFocus;tools.hidden=qxWriterFocus;main.dataset.writingFocus=String(qxWriterFocus);
 button.setAttribute('aria-pressed',String(qxWriterFocus));
 if(qxWriterFocus)document.getElementById('qo-writer-page')?.focus({preventScroll:true});
}
function qoWriterPage(){
 const f=qoWriterLayout(),side=qx4Pref('writer','rightOpen',qx4WriterDefault());
 qoWriterNavVisible=qx4Pref('writer','leftOpen',qoWriterNavVisible);
 const sel=(options,v)=>options.map(([val,label])=>`<option value="${esc(String(val))}" ${String(val)===String(v)?'selected':''}>${esc(label)}</option>`).join('');
 const main=qoWorkGroup('Шрифт',`<div class="qo-writer-font-layout">
  <div class="qo-writer-font-top">
   <label class="qo-work-field qo-writer-font-family"><span>Шрифт</span><select id="qo-writer-font" class="qo-writer-font" title="Выбрать шрифт" aria-label="Семейство шрифта">${sel(['Georgia','Arial','Times New Roman','Segoe UI','Verdana','Calibri','Cambria','Tahoma','Trebuchet MS','Courier New','Comic Sans MS'].map(x=>[x,x]),f.font)}</select></label>
   <label class="qo-work-field qo-writer-font-size"><span>Размер</span><input id="qo-writer-size" class="qo-writer-mini" type="number" min="8" max="96" step="1" value="${f.size}" title="Размер шрифта, пиксели" aria-label="Размер шрифта в пикселях"></label>
  </div>
  <div class="qo-writer-font-actions qo-style-line" role="group" aria-label="Начертание и цвет текста">
   <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="bold" title="Жирный (Ctrl+B)" aria-label="Жирный"><b>Ж</b></button>
   <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="italic" title="Курсив (Ctrl+I)" aria-label="Курсив"><i>К</i></button>
   <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="underline" title="Подчёркивание" aria-label="Подчёркивание"><u>Ч</u></button>
   <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="strikeThrough" title="Зачёркивание" aria-label="Зачёркивание"><s>З</s></button>
   <label class="qo-writer-font-color qo-writer-text-color" title="Цвет текста" aria-label="Цвет текста"><span class="qo-writer-color-symbol">A</span><input id="qo-writer-text-color" type="color" value="#263b31" aria-label="Цвет текста"></label>
   <label class="qo-writer-font-color qo-writer-marker-color" title="Цвет выделения" aria-label="Цвет выделения"><span class="qo-writer-marker-symbol">${qoWorkIcon('highlighter')}</span><input id="qo-writer-highlight" type="color" value="#fff49b" aria-label="Выделение маркером"></label>
  </div>
 </div>`);
 const extra=qoWorkGroup('Дополнительно',`<div class="qo-writer-icon-grid" role="group" aria-label="Индексы и очистка оформления">
  <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="superscript" aria-pressed="false" title="Надстрочный знак (степень)" aria-label="Надстрочный текст">${qoWorkIcon('superscript',20)}</button>
  <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="subscript" aria-pressed="false" title="Подстрочный знак (индекс)" aria-label="Подстрочный текст">${qoWorkIcon('subscript',20)}</button>
  <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="removeFormat" title="Очистить форматирование выделенного текста" aria-label="Очистить форматирование">${qoWorkIcon('eraser')}</button>
 </div>`);
 const paragraphs=qoWorkGroup('Абзац',`<div class="qo-writer-main-tiles qo-writer-paragraph-tiles"><div class="qo-writer-choice-stack">
 <label class="qo-work-field"><span>Стиль</span><select id="qo-writer-block" title="Стиль абзаца" aria-label="Стиль абзаца">${sel([['p','Обычный текст'],['h1','Заголовок 1'],['h2','Заголовок 2'],['h3','Заголовок 3']],'p')}</select></label>
 <label class="qo-work-field"><span>Интервал</span><select id="qo-writer-line" class="qo-writer-small" title="Межстрочный интервал" aria-label="Межстрочный интервал">${sel([[1.2,'1,2'],[1.4,'1,4'],[1.55,'1,55'],[1.8,'1,8'],[2,'2,0']],f.line)}</select></label></div>
 <div class="qo-writer-icon-grid" role="group" aria-label="Списки и выравнивание">
 <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="insertUnorderedList" title="Маркированный список">${qoWorkIcon('bullet')}</button>
 <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="insertOrderedList" title="Нумерованный список">${qoWorkIcon('numbered')}</button>
 <span class="qo-mini-divider"></span>
 <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="justifyLeft" title="По левому краю">${qoWorkIcon('align-left')}</button>
 <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="justifyCenter" title="По центру">${qoWorkIcon('align-center')}</button>
 <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="justifyRight" title="По правому краю">${qoWorkIcon('align-right')}</button>
 <button class="qo-icon-tile" data-qo-command="tool" data-action="writer-cmd" data-command="justifyFull" title="По ширине">${qoWorkIcon('align-full')}</button>
 <span class="qo-mini-divider"></span><button class="qo-icon-tile" data-qo-command="tool" data-action="writer-indent-less" title="Уменьшить отступ слева на 5 мм" aria-label="Уменьшить отступ">${qoWorkIcon('indent-less',16)}</button><button class="qo-icon-tile" data-qo-command="tool" data-action="writer-indent-more" title="Увеличить отступ слева на 5 мм" aria-label="Увеличить отступ">${qoWorkIcon('indent-more',16)}</button></div></div>`);
 const insert=qoWorkGroup('Объекты',qoWorkButton('writer-table','Таблица','table')+qoWorkButton('writer-image','Рисунок','image')+qoWorkButton('writer-atlas','Научный атлас','image')+qoWorkButton('writer-link','Ссылка','link')+qoWorkButton('writer-formula','Формула','formula-editor','id="qo-writer-formula" aria-haspopup="dialog"')+qoWorkButton('writer-symbols','Символы','symbol-palette')+qoWorkButton('writer-break','Разрыв','break'));
 const tocTools=qoWorkGroup('Оглавление',qoWorkButton('writer-toc-insert','Создать оглавление','list')+qoWorkButton('writer-toc-update','Обновить оглавление','refresh-cw')+qoWorkButton('writer-toc-remove','Убрать оглавление','trash'));
 const tabtools=qoWorkGroup('Работа с таблицей',qoWorkButton('writer-add-row','Добавить строку','plus','','named-command')+qoWorkButton('writer-add-col','Добавить столбец','plus','','named-command')+qoWorkButton('writer-delete-row','Убрать строку','minus','','named-command')+qoWorkButton('writer-delete-table','Удалить таблицу','trash','','named-danger'),'','table');
 const imagetools=qoWorkGroup('Выбранное изображение',`<label class="qo-work-field"><span>Ширина изображения</span><select id="qo-writer-img-width" class="qo-writer-small" disabled title="Нажмите на изображение в документе">${sel([[25,'25%'],[50,'50%'],[75,'75%'],[100,'100%']],100)}</select></label>`+qoWorkButton('writer-remove-image','Удалить фото','trash','id="qo-writer-remove-image" disabled'),'','image');
 const layout=qoWorkGroup('Параметры страницы',`<div class="qo-work-stack qo-writer-page-settings"><div class="qo-work-inline"><label class="qo-work-field"><span>Формат</span><select id="qo-writer-paper" aria-label="Формат бумаги">${sel([['A4','A4'],['A5','A5'],['Letter','Letter']],f.paper)}</select></label><label class="qo-work-field"><span>Ориентация</span><select id="qo-writer-orientation" aria-label="Ориентация страницы">${sel([['portrait','Книжная'],['landscape','Альбомная']],f.orientation)}</select></label></div><label class="qo-work-field"><span>Поля со всех сторон</span><select id="qo-writer-margin" class="qo-writer-small" title="Поля в миллиметрах">${sel([[12,'12 мм'],[15,'15 мм'],[20,'20 мм'],[25,'25 мм'],[30,'30 мм']],f.margin)}</select></label></div>`,'qo-writer-page-settings');
 const paragraphMetrics=qoWorkGroup('Отступы абзаца',`<div class="qo-writer-paragraph-metrics">
 <label class="qo-work-field"><span>Слева (мм)</span><input id="qo-writer-para-left" type="number" min="0" max="50" step="0.5" value="0" aria-label="Отступ абзаца слева, мм"></label>
 <label class="qo-work-field"><span>1-я строка, мм</span><input id="qo-writer-para-first" type="number" min="-20" max="30" step="0.5" value="0" aria-label="Отступ первой строки, мм"></label>
 <label class="qo-work-field"><span>Перед (пт)</span><input id="qo-writer-para-before" type="number" min="0" max="48" step="0.5" value="0" aria-label="Интервал перед абзацем, пт"></label>
 <label class="qo-work-field"><span>После (пт)</span><input id="qo-writer-para-after" type="number" min="0" max="48" step="0.5" value="0" aria-label="Интервал после абзаца, пт"></label>
 <button type="button" data-qo-command="command" data-action="writer-para-reset" title="Сбросить отступы и интервалы выбранных абзацев" aria-label="Сбросить настройки абзаца">${qoWorkIcon('undo')}</button>
 </div>`,'qo-writer-para-group');
 const runningHeads=qoWorkGroup('Колонтитулы',`<div class="qo-work-stack qo-writer-running-head"><div class="qo-work-inline"><label class="qo-work-field"><span>Верхний</span><input id="qo-writer-header" type="text" maxlength="120" aria-label="Текст верхнего колонтитула" placeholder="Текст сверху" value="${esc(f.header)}"></label><label class="qo-work-field"><span>Нижний</span><input id="qo-writer-footer" type="text" maxlength="120" aria-label="Текст нижнего колонтитула" placeholder="Текст снизу" value="${esc(f.footer)}"></label></div><label class="qo-choice qo-writer-page-numbers"><input id="qo-writer-page-number" type="checkbox" ${f.pageNumber?'checked':''}><span>Номера страниц при печати</span></label></div>`,'qo-writer-running-head');
 const files=qoWorkGroup('Документ',qoWorkButton('writer-new','Создать','new','','named-command')+qoWorkButton('writer-import','Открыть','folder','','named-command')+qoWorkButton('writer-export-qdoc','Сохранить QDOC','save','','named-primary')+qoWorkButton('save-as','Сохранить как','save','','named-command'));
 const navigator=qoWriterNavigationTools();
 const exporttools=qoWorkGroup('Экспорт и печать',qoWorkButton('writer-export-docx','Word DOCX','file-text','','named-command')+qoWorkButton('writer-export-html','HTML','file-text','','named-command')+qoWorkButton('writer-export-txt','TXT','file-text','','named-command')+qoWorkButton('writer-print','Печать / PDF','printer','','named-command'));
 return `<main class="qo-document-workspace" aria-label="Текстовый редактор" data-qo-office="writer" data-writing-focus="${qxWriterFocus}">
 <div class="qo-office-toolbar" id="qx-writer-tools" ${qxWriterFocus?'hidden':''}>
 ${qx4Bar('writer',qoWorkTabBar('writer',[['home','Главная'],['insert','Вставка'],['layout','Макет'],['view','Вид'],['file','Файл']]))}
 <div class="qo-work-ribbon" role="toolbar" aria-label="Инструменты текстового редактора">
 ${qoWorkPanel('writer','home',main+extra+paragraphs)}
 ${qoWorkPanel('writer','insert',insert+tocTools+tabtools+imagetools)}
 ${qoWorkPanel('writer','layout',qx4DockMarkup('ribbon',side,layout+paragraphMetrics)+'<div class="qx4-dock-stub" id="qx4-layout-stub" '+(side?'':'hidden')+'><span>Поля и отступы в правой панели</span>'+qx4Tool('qx4-writer-properties','Вернуть на ленту','panel-top','aria-controls="qx4-page-inspector" aria-expanded="true"')+'</div>'+runningHeads+qoWorkGroup('Структура документа',qoWorkButton('writer-break','Разрыв страницы','break')))}
 ${qoWorkPanel('writer','view',navigator)}
 ${qoWorkPanel('writer','file',files+exporttools)}
 </div></div>
 <div class="qo-writer-body">${qoWriterNavigationHTML()}
 <section id="qo-writer-edit-scroll" class="qo-editor-scroll"><div class="qo-writer-pagewrap">${qoWriterPagePreviewHTML(f)}<article id="qo-writer-page" class="qo-paper" style="${qoWriterCSS()}" contenteditable="true" role="textbox" aria-label="Текст документа" aria-multiline="true" spellcheck="true">${qoSafeRich(qoWriter.html)}</article></div></section>
 <aside id="qx4-page-inspector" class="qx4-inspector" aria-label="Параметры страницы и абзаца" ${side?'':'hidden'}><header><div><small>МАКЕТ ДОКУМЕНТА</small><h2>Параметры</h2></div>${qx4Tool('qx4-writer-properties','Закрыть панель','x','aria-expanded="true" aria-controls="qx4-page-inspector"')}</header>${qx4DockMarkup('side',side,layout+paragraphMetrics)}</aside></div>
 <input type="file" id="qo-writer-file" accept=".qdoc,.docx,.txt,.html,text/plain,text/html,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden><input type="file" id="qo-writer-image-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
 <footer class="qo-editor-foot qo-office-footer"><span id="qo-writer-layout-info">${f.paper} · ${f.orientation==='landscape'?'альбомная':'книжная'} · поля ${f.margin} мм</span><span id="qo-writer-stats">Слов: — · Знаков: —</span><div class="qx-writer-reading" role="group" aria-label="Работа с текстом"><button type="button" data-action="writer-map-toggle" aria-controls="qo-writer-navigation" aria-expanded="${qoWriterNavVisible&&qoWriterNavMode==='outline'}" title="Открыть или закрыть заголовки документа">${qoWorkIcon('pages',16)}Структура</button><button type="button" id="qx4-reader-page" data-action="qx4-writer-properties" aria-controls="qx4-page-inspector" aria-expanded="${side}" title="Поля страницы и интервалы абзаца">${qoWorkIcon('sliders-horizontal',16)}Параметры</button><button type="button" data-action="writer-focus-toggle" aria-controls="qx-writer-tools" aria-pressed="${qxWriterFocus}" title="Письмо без ленты инструментов">${qoWorkIcon('type',16)}Фокус</button></div></footer></main>`;
}
function qoEducationPage(kind){
 const diagTile=(action,label,icon)=>qoWorkButton(action,label,icon,'','qo-diag-tile');
 const diagnosticFiles=qoWorkGroup('Диагностика',
   diagTile('writer-diag-new','Новая','new')+
   diagTile('writer-diag-import','Открыть QDIAG','folder')+
   diagTile('writer-diag-export','Сохранить QDIAG','save')+
   diagTile('writer-diag-csv','Журнал CSV','file-text'),'qo-diag-tile-group');
 const diagnosticTemplates=qoWorkGroup('Коллекция',
   diagTile('writer-diag-templates-import','Загрузить QTPL','folder')+
   diagTile('writer-diag-templates-export','Скачать QTPL','copy'),'qo-diag-tile-group');

 const toolbar=kind==='diagnostics'?diagnosticFiles+diagnosticTemplates:kind==='work'?qwToolbar():'';
 const content=kind==='diagnostics'?'<section id="qo-diag-workspace" class="qo-editor-scroll qo-diag-scroll"><div id="qo-diag-root"></div></section>':kind==='work'?'<section id="qo-work-workspace" class="qo-editor-scroll"><div id="qo-work-root"></div></section>':'<section id="qo-bank-root" class="qo-editor-scroll" aria-label="Каталог задач"></section>';
 const label={diagnostics:'Диагностики',work:'Конструктор заданий',bank:'Банк заданий'}[kind];
 return '<main class="qo-document-workspace qo-education-workspace" data-workspace="'+kind+'" aria-label="'+label+'">'+
 (toolbar?'<div class="qo-office-toolbar"><div class="qo-work-ribbon" role="toolbar" aria-label="'+label+'"><div class="qo-work-panel active" data-education-ribbon="'+kind+'">'+toolbar+'</div></div></div>':'')+
 '<div class="qo-education-body">'+content+'</div>'+
 (kind==='work'?'<footer class="qo-editor-foot qo-office-footer"><span>A4 · PDF</span><span></span><span>QWORK / PDF</span></footer>':'')+'</main>';
}
// Keep the diagnostic payload in the backwards-compatible draft envelope.
function qoReplaceWriter(next){
 const diagnostic=qdWorkingDoc(),mode=qoWriter.diagnosticMode;
 next.diagnostic=diagnostic;next.diagnosticMode=mode;
 qoWriter=next;qdVerified.add(qoWriter);
}
function qoWriterCreateFromTemplate(t){
 const blank=qoNewWriter(),layout=qoWriterLayout(),defaults=qoWriterDefaults();
 const changed=qoWriter.name!==blank.name||qoWriter.html!==blank.html||Object.keys(defaults).some(k=>layout[k]!==defaults[k]);
 if((page==='writer'||changed)&&!confirm('Заменить текущий черновик текста новым документом? Чтобы сначала сохранить QDOC, нажмите «Отмена» и откройте текущий текст.'))return false;
 if(t==='writer-lesson')blank.html='<h1>Конспект занятия</h1><h2>Цель занятия</h2><p>Описание цели.</p><h2>Материалы</h2><ul><li>Материал 1</li></ul><h2>Ход занятия</h2><p>План работы.</p>';
 if(t==='writer-letter')blank.html='<p>Дата</p><h2>Тема письма</h2><p>Уважаемые коллеги!</p><p>Текст письма.</p><p>С уважением,</p>';
 qoReplaceWriter(blank);qoWriterSelectionRange=null;qoWriterSelectedImage=null;page='writer';render();qoPersistWriter();return true;
}
// View state is kept OUTSIDE editable models, undo and save queues. Keys are local IDs, never titles.
const wfWriterPlaces=new WeakMap();
// Witnesses detect a changed local fragment. They never establish document identity,
 // and store no text (including short titles, names or one-character paragraphs).
function wfPointWitness(node,offset){const span=node.data.slice(0,32)+node.data.slice(Math.max(0,offset-20),offset+20)+node.data.slice(-32);let hash=2166136261;
 for(let i=0;i<span.length;i++)hash=Math.imul(hash^span.charCodeAt(i),16777619);return hash>>>0;}
function wfPairPoint(root,node,offset){if(!node||!root.contains(node))return null;const p=[],counts=[];let n=node;
 while(n!==root){const parent=n.parentNode;if(!parent||p.length>=32)return null;p.unshift(Array.prototype.indexOf.call(parent.childNodes,n));counts.unshift(parent.childNodes.length);n=parent;}
 return {p,counts,offset,type:node.nodeType,w:node.nodeType===3?wfPointWitness(node,offset):null,length:node.length};}
function wfPointNode(root,point){if(!point||!Array.isArray(point.p)||point.p.length>32||!Number.isSafeInteger(point.offset)||point.offset<0)return null;
 if(!Array.isArray(point.counts)||point.counts.length!==point.p.length)return null;
 let n=root;for(let depth=0;depth<point.p.length;depth++){const i=point.p[depth];if(!Number.isSafeInteger(i)||i<0||n.childNodes.length!==point.counts[depth])return null;n=n.childNodes[i];if(!n)return null;}
 return n.nodeType===point.type&&(n.nodeType!==3||n.length===point.length&&wfPointWitness(n,point.offset)===point.w)&&point.offset<=(n.nodeType===3?n.length:n.childNodes.length)?n:null;}
function wfWriterReceipt(){return qoWriterSavedLocal?wfWriterState(qoWriter):null;}
function wfCaptureWriter(){const ed=document.getElementById('qo-writer-page'),sc=document.getElementById('qo-writer-edit-scroll');
 if(!ed||!sc||ed.wfOwner!==qoWriter)return;const sel=getSelection(),live=sel?.rangeCount&&ed.contains(sel.anchorNode)&&ed.contains(sel.focusNode)?sel.getRangeAt(0):qoWriterSelectionRange;
 const start=live&&wfPairPoint(ed,live.startContainer,live.startOffset),end=live&&wfPairPoint(ed,live.endContainer,live.endOffset);
 if(!start||!end)return;
 const rect=live.getBoundingClientRect(),box=sc.getBoundingClientRect();
 const v={start,end,top:sc.scrollTop,left:sc.scrollLeft,width:sc.clientWidth,height:sc.clientHeight,dy:rect.top-box.top};
 wfWriterPlaces.set(qoWriter,v);const receipt=wfWriterReceipt();
 // Replace one slot per local document; ordinary typing must not evict other editors’ bookmarks.
 if(receipt&&start.type===3&&end.type===3)wfViewPut('writer',receipt.id,{rev:receipt.rev,position:v});}
let wfWriterCaptureFrame=0;
function wfQueueWriterCapture(){if(!wfWriterCaptureFrame)wfWriterCaptureFrame=requestAnimationFrame(()=>{wfWriterCaptureFrame=0;wfCaptureWriter();});}
function wfRestoreWriter(ed,activate){ed.wfOwner=qoWriter;const receipt=wfWriterReceipt(),session=wfWriterPlaces.get(qoWriter);
 const stored=receipt&&wfViewGet('writer',receipt.id);const v=session||(stored&&receipt.rev===stored.rev?stored.position:null);if(!v)return;const sc=document.getElementById('qo-writer-edit-scroll'),a=wfPointNode(ed,v.start),b=wfPointNode(ed,v.end);
 if(!a||!b)return;
 const range=document.createRange();range.setStart(a,v.start.offset);range.setEnd(b,v.end.offset);qoWriterSelectionRange=range;
 const canActivate=activate&&(document.activeElement===document.body||document.activeElement===ed||!document.activeElement);
 if(canActivate){ed.focus({preventScroll:true});const sel=getSelection();sel.removeAllRanges();sel.addRange(range);}
 // Layout is forced after insertion; no deferred callback can ever steal focus.
 sc.scrollLeft=Number.isFinite(v.left)?v.left:0;sc.scrollTop=Number.isFinite(v.top)?v.top:0;
 if(sc.clientWidth!==v.width||sc.clientHeight!==v.height){const focus=range.cloneRange();focus.collapse(false);const box=sc.getBoundingClientRect(),rect=focus.getBoundingClientRect();
  if(rect.height&&rect.left<box.left+6)sc.scrollLeft-=box.left+6-rect.left;else if(rect.height&&rect.right>box.right-6)sc.scrollLeft+=rect.right-box.right+6;
  if(rect.height)sc.scrollTop+=rect.top-box.top-Math.max(8,Math.min(Number.isFinite(v.dy)?v.dy:sc.clientHeight/2,sc.clientHeight-Math.min(rect.height,sc.clientHeight/2)-8));}
}
function wfPhotoRemember(){const stage=document.getElementById('qs-stage'),doc=psSessionDoc;if(!stage||!doc||stage.wfDoc!==doc.id||stage.wfPage!==doc.activePageId)return;
 wfViewPut('photo',doc.id,{page:doc.activePageId,selected:qoPhotoSelection().map(o=>o.id).slice(-100),dock:ps02Dock,sections:Array.from(stage.closest('.qs-editor-layout')?.querySelectorAll('details[data-photo-section][open]')||[],e=>e.dataset.photoSection).slice(0,20),zoom:qoPhotoZoom,fit:!!qoPhotoFit.active,anchor:ps02Anchor(stage)});}
function wfPhotoRecall(doc){const v=wfViewGet('photo',doc?.id);if(!v||!doc?.pages.some(p=>p.id===v.page))return null;return v;}
function wfApplyPhotoView(v){if(!v||v.page!==psSessionDoc?.activePageId)return;qoPhotoSetSelection(Array.isArray(v.selected)?v.selected:[]);if(['properties','layers','history'].includes(v.dock))ps02Dock=v.dock;
 if(Array.isArray(v.sections)){qoPhotoOpenSections.clear();for(const id of v.sections)if(typeof id==='string'&&id.length<50)qoPhotoOpenSections.add(id);}
 if(Number.isFinite(v.zoom)){qoPhotoZoom=Math.min(2,Math.max(.1,v.zoom));qoPhotoFit.active=!!v.fit;}}
function wfPhotoStage(stage){if(!stage||!psSessionDoc)return;stage.wfDoc=psSessionDoc.id;stage.wfPage=psSessionDoc.activePageId;}
function wfPhotoAnchor(){const v=wfPhotoRecall(psSessionDoc);return v&&v.page===psSessionDoc?.activePageId&&Number.isFinite(v.anchor?.u)&&Number.isFinite(v.anchor?.v)?v.anchor:null;}
function wfRememberSheet(){const view=document.getElementById('grid-scroll'),s=sheet(),b=book();if(!view||!s||!b||view.dataset.sheetId!==s.id||view.dataset.bookId!==b.id)return;wfViewPut('active','sheet',{id:b.id});wfViewPut('sheet',b.id,{sheet:s.id,cell:activeCell,end:rangeEnd,left:view.scrollLeft,top:view.scrollTop});}
function wfRecallSheet(b){const v=wfViewGet('sheet',b?.id),s=b?.sheets?.find(s=>s.id===v?.sheet);if(!s||![v.cell,v.end].every(x=>typeof x==='string'&&/^[A-Z]{1,3}[1-9][0-9]{0,5}$/.test(x)))return false;
 const box=rectangle(v.cell,v.end);if(!box||box.r2>LIMITS.rows||box.c2>LIMITS.columns)return false;
 b.activeSheetId=s.id;activeCell=v.cell;rangeEnd=v.end;scrollTop=Number.isFinite(v.top)?Math.max(0,v.top):0;scrollLeft=Number.isFinite(v.left)?Math.max(0,v.left):0;return true;}
function wfSlideView(active,selected){qoSlidesApplyView(qoSlides,{active,selected},true);return true;}
function wfSlideLabel(slide){const n=qoSlides.active+1,item=slide.items.find(i=>i.id===qoSlides.selected);return 'Слайд '+n+(item?' · '+({text:'текст',shape:'фигура',image:'изображение'}[item.kind]||'объект'):' · страница');}
window.addEventListener('pagehide',()=>{if(page==='writer')wfCaptureWriter();if(page==='photo')wfPhotoRemember();if(page==='sheet')wfRememberSheet();});

function qoWriterRememberSelection(){
 const sel=window.getSelection(),node=sel?.anchorNode,editor=document.getElementById('qo-writer-page');
 if(editor&&node&&editor.contains(node)&&sel.rangeCount&&editor.contains(sel.focusNode))qoWriterSelectionRange=sel.getRangeAt(0).cloneRange();
 qoWriterSyncObjectTools(editor);
}
// Resolve modelled content, not toolbar focus. Never move the caret merely to inspect its context.
function qoWriterSyncObjectTools(editor){
 if(!editor)return;
 const node=qoWriterSelectionRange?.commonAncestorContainer;
 const element=node?.nodeType===1?node:node?.parentElement;
 const context=editor.contains(qoWriterSelectedImage)?'image':element&&editor.contains(element)&&element.closest('td,th')?'table':'';
 document.querySelectorAll('[data-writer-context]').forEach(group=>group.hidden=group.dataset.writerContext!==context);
}
function qoWriterFocusSelection(){
 const editor=document.getElementById('qo-writer-page');if(!editor)return;
 const current=getSelection();
 if(document.activeElement===editor&&current.rangeCount&&editor.contains(current.getRangeAt(0).commonAncestorContainer))return;
 editor.focus();
 if(qoWriterSelectionRange&&editor.contains(qoWriterSelectionRange.commonAncestorContainer)){
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(qoWriterSelectionRange);
 }
}
function qoWriterCommand(command){
 qoWriterFocusSelection();document.execCommand(command,false,null);qoWriterRememberSelection();qoWriterSyncCommands();qoPersistWriter();
}
function qoWriterInsert(html){
 qoWriterFocusSelection();document.execCommand('insertHTML',false,qoSafeRich(html));
 qoWriterRememberSelection();qoPersistWriter();
}
function qoWriterInsertBreak(){
 const cell=qoWriterCell();
 if(cell){
  const table=cell.closest('table');
  const divider=document.createElement('div');divider.setAttribute('data-qo-break','true');divider.setAttribute('contenteditable','false');
  const para=document.createElement('p');para.append(document.createElement('br'));table.after(divider,para);
  const range=document.createRange();range.setStart(para,0);range.collapse(true);
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
  qoWriterRememberSelection();qoPersistWriter();return;
 }
 qoWriterInsert('<div data-qo-break="true" contenteditable="false"></div><p><br></p>');
}
function qoWriterCell(){
 qoWriterFocusSelection();const sel=window.getSelection(),node=sel?.anchorNode;
 return (node?.nodeType===1?node:node?.parentElement)?.closest?.('td,th')||null;
}
function qoWriterTableAction(action){
 const cell=qoWriterCell(),table=cell?.closest('table');
 if(!cell||!table){status('Сначала установите курсор внутрь ячейки таблицы',true);return;}
 const row=cell.closest('tr'),rows=[...table.rows],index=[...row.cells].indexOf(cell);
 if(action==='writer-add-row'){
  const newRow=row.cloneNode(false);for(const c of row.cells){const next=document.createElement(c.tagName.toLowerCase());next.append(document.createElement('br'));newRow.append(next);}row.after(newRow);
 }else if(action==='writer-add-col'){
  if(rows.some(r=>r.cells.length>=12)){status('Максимум 12 столбцов',true);return;}
  for(const r of rows){const el=document.createElement(r.closest('thead')?'th':'td');el.append(document.createElement('br'));const anchor=r.cells[Math.min(index,r.cells.length-1)];if(anchor)anchor.after(el);else r.append(el);}
 }else if(action==='writer-delete-row'){
  if(rows.length<=1){table.remove();}else row.remove();
 }else if(action==='writer-delete-table'){table.remove();}
 qoWriterRememberSelection();qoPersistWriter();
}
function qoWriterImageSelect(img){
 document.querySelectorAll('#qo-writer-page img').forEach(el=>el.classList.remove('qo-writer-img-active'));
 qoWriterSelectedImage=img;
 const select=document.getElementById('qo-writer-img-width'),button=document.getElementById('qo-writer-remove-image');
 if(select){select.disabled=!img;select.value=img?.style.width?.replace('%','')||'100';}
 if(button)button.disabled=!img;
 if(img)img.classList.add('qo-writer-img-active');
 qoWriterSyncObjectTools(document.getElementById('qo-writer-page'));
}
function qoWriterHTMLDocument(){
 const f=qoWriterLayout(),safe=qoSafeRich(qoWriter.html),[width,height]=qoWriterPaperSize(f);
 const style=`${safe.includes('data-qo-equation')?QW_MATH_FONT_CSS:''}${qoWriterPageRules(f)}body{margin:0;font:${f.size}px/${f.line} '${f.font}',serif;color:#142a1d}main{max-width:${width}mm;margin:0 auto}h1,h2,h3{font-family:Arial,sans-serif;break-after:avoid}table{width:100%;table-layout:fixed;border-collapse:collapse;margin:14px 0}td,th{padding:7px;border:1px solid #9caea1}th{background:#edf5ef}img{display:block;max-width:100%;height:auto;margin:12px auto}div[data-qo-break="true"]{break-after:page;page-break-after:always;height:0}a{color:#176f58}div[data-qo-toc="true"]{border-left:3px solid #3c9876;padding:12px 16px;margin:15px 0 19px;background:#f6faf7}div[data-qo-toc="true"] p{margin:5px 0}div[data-qo-toc="true"] p:first-child{font-size:17px;margin-bottom:10px}@media screen{body{background:#edf2ee;padding:28px}main{min-height:${height}mm;background:white;padding:${f.margin}mm;box-shadow:0 3px 18px #0002}.document-running-head{max-width:${width}mm;box-sizing:border-box;padding:10px ${f.margin}mm;margin:0 auto;background:white;color:#547363;font:11px Arial,sans-serif;text-align:center}.document-running-foot{display:flex;justify-content:space-between;max-width:${width}mm;box-sizing:border-box;padding:8px ${f.margin}mm;margin:0 auto;background:white;color:#547363;font:11px Arial,sans-serif}}@media print{.document-running-head,.document-running-foot{display:none!important}body{background:white!important}main{max-width:none;width:100%;padding:0!important}}`;
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(qoWriter.name)+'</title><style>'+style+'</style></head><body>'+ (f.header?'<div class="document-running-head">'+esc(f.header)+'</div>':'')+'<main>'+safe+'</main>'+(f.footer||f.pageNumber?'<div class="document-running-foot"><span>'+esc(f.footer)+'</span><span>'+(f.pageNumber?'Стр. 1':'')+'</span></div>':'')+'</body></html>';
}
async function qoWriterExportDocx(){
 try{
  qoPersistWriter();
  const blob=await qoDocxExport(qoSafeRich(qoWriter.html),qoWriterLayout(),qoWriter.name);
  await download(`${safeFile(qoWriter.name)}.docx`,blob,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  if(!qoNativeDesktop)status('DOCX подготовлен к скачиванию. Проверьте загрузки.');
 }catch(error){status('Не удалось создать DOCX: '+error.message,true);}
}
function qoQdocFits(bytes){
 return bytes<=12_000_000;
}
async function qoWriterExport(format,asNew=false){
 qoPersistWriter();
 if(format==='txt'){
  const clone=document.createElement('div');clone.innerHTML=qoSafeRich(qoWriter.html);
  clone.querySelectorAll('[data-qo-break]').forEach(el=>el.replaceWith(document.createTextNode('\\n\\n--- Разрыв страницы ---\\n\\n')));
  await download(`${safeFile(qoWriter.name)}.txt`,clone.innerText||clone.textContent||'','text/plain;charset=utf-8');
 }else if(format==='qdoc'){
  // UTF-16 length is only a cheap lower bound; the final JSON byte size is authoritative.
  const raw=qoQdocFits(qoWriter.html.length)?JSON.stringify({format:'quantum-writer',version:2,name:qoWriter.name,html:qoSafeRich(qoWriter.html),layout:qoWriterLayout(),updated:Date.now()},null,2):null;
  if(raw===null||!qoQdocFits(new Blob([raw]).size)){
   if(confirm('QDOC не сохранён: предел 12 МБ. Сохранить полный документ отдельным файлом HTML для открытия в браузере?'))return await download(safeFile(qoWriter.name)+'.html',qoWriterHTMLDocument(),'text/html;charset=utf-8');
   status('QDOC не сохранён. Полный текст остаётся в редакторе. Для отдельной копии выберите «Файл» → «HTML».',true);return;
  }
  const filename=asNew&&!qoNativeDesktop?prompt('Сохранить QDOC как',qoWriter.name):qoWriter.name;
  if(!filename?.trim())return;
  await download(safeFile(filename.replace(/\.qdoc$/i,''))+'.qdoc',raw,'application/json;charset=utf-8');
 }else await download(`${safeFile(qoWriter.name)}.html`,qoWriterHTMLDocument(),'text/html;charset=utf-8');
}
function qoWriterPrint(){
 qoPersistWriter();const style=document.getElementById('qo-writer-print-style')||document.createElement('style');
 style.id='qo-writer-print-style';style.textContent=qoWriterPageRules(qoWriterLayout());
 document.head.append(style);window.print();
}
function qoSlide(){return qoSlides.slides[Math.max(0,Math.min(qoSlides.slides.length-1,qoSlides.active))];}
function qoPersistSlides(next=qoSlides){
 const title=document.getElementById('qo-slides-title'),candidate={...next};
 if(title&&title.value!==String(next.name??''))candidate.name=title.value.trim().slice(0,120)||'Новая презентация';
 const stamped={...candidate,updated:Date.now()};let accepted=stamped,raw=qoSlidesDraftWithinBudget(stamped);
 if(raw===null){accepted=candidate;raw=qoSlidesDraftWithinBudget(candidate);} // optional timestamp cannot make an opened file unsaveable
 if(raw===null){for(const k of ['active','selected'])if(!Object.prototype.propertyIsEnumerable.call(qoSlides,k)&&Object.hasOwn(candidate,k))Object.defineProperty(candidate,k,{enumerable:false});raw=qoSlidesDraftWithinBudget(candidate);}
 if(raw===null){if(title)title.value=qoSlides.name||'';status('Изменение не применено: QSLIDES превысит 32 МБ. Прежняя презентация сохранена в этом окне.',true);return false;}
 qoSlides=qoSlidesApplyView(accepted,{active:Object.hasOwn(next,'active')?next.active:qoSlides.active,selected:Object.hasOwn(next,'selected')?next.selected:qoSlides.selected},true);
 try{localStorage.setItem(qoSlidesKey,raw);qoSlidesSavedLocal=true;}catch{qoSlidesSavedLocal=false;status('Презентация не записана в браузере. Сохраните QSLIDES.',true);}updateSaveIndicator();return true;
}
function qoSlidePreview(slide,interactive){const items=slide.items.map(item=>{
 const dim=`left:${Number(item.x)}%;top:${Number(item.y)}%;width:${Number(item.w)}%;height:${Number(item.h)}%;`;
 if(item.kind==='image')return `<div class="qo-slide-object qo-slide-image${interactive&&qoSlides.selected===item.id?' selected':''}" style="${dim}" ${interactive?`data-slide-item="${esc(item.id)}"`:''}><img src="${esc(item.data)}" alt="Изображение слайда" draggable="false"></div>`;
 if(item.kind==='shape')return `<div class="qo-slide-object qo-slide-shape${interactive&&qoSlides.selected===item.id?' selected':''}" style="${dim}background:${esc(/^#[0-9a-f]{6}$/i.test(item.fill||'')?item.fill:'#2c9569')};" ${interactive?`data-slide-item="${esc(item.id)}"`:''}></div>`;
 return `<div class="qo-slide-object qo-slide-text${interactive&&qoSlides.selected===item.id?' selected':''}" style="${dim}font-size:${Math.max(10,Number(item.size)||20)}px;font-size:${Math.max(10,Number(item.size)||20)/9.6}cqw;color:${esc(item.color||'#233b33')};text-align:${esc(item.align||'left')};font-weight:${item.bold?'700':'400'}" ${interactive?`data-slide-item="${esc(item.id)}"`:''}>${esc(item.text||'').replace(/\n/g,'<br>')}</div>`;
 }).join('');return `<div class="qo-slide-frame" style="background:${esc(slide.bg||'#ffffff')}">${items}</div>`;}
// View-only panel state. It is not part of QSLIDES or draft serialization.
let qoSlideInspectorOpen=null;
function qoSlideInspectorVisible(){return qx4Pref('slides','rightOpen',qoSlideInspectorOpen??!globalThis.matchMedia?.('(max-width: 760px)').matches);}
function qoSlideInspectorApply(open){
 const layout=document.querySelector('.qo-slides-layout'),panel=document.getElementById('qo-slide-inspector'),button=document.getElementById('qo-slide-inspector-toggle');
 if(!layout||!panel||!button)return;
 if(!open&&panel.contains(document.activeElement))button.focus();
 panel.hidden=!open;layout.dataset.inspector=open?'open':'closed';
 button.setAttribute('aria-expanded',String(open));
}
globalThis.matchMedia?.('(max-width: 760px)').addEventListener('change',()=>{if(qoSlideInspectorOpen===null)qoSlideInspectorApply(qoSlideInspectorVisible());});
function qoSlidePaintProperty(id,key,value){
 const idx=qoSlide().items.findIndex(obj=>obj.id===id);if(idx<0)return;
 const frames=document.querySelectorAll('.qo-slide-stage .qo-slide-frame, .qo-slide-thumb.active .qo-slide-frame');
 for(const frame of frames){
  const node=frame.children[idx];if(!node)continue;
  const dim={x:'left',y:'top',w:'width',h:'height'}[key];
  if(dim)node.style[dim]=Number(value)+'%';
  else if(key==='size')node.style.fontSize=Math.max(10,Number(value)||20)/9.6+'cqw';
  else if(key==='bold')node.style.fontWeight=value?'700':'400';
  else if(key==='align')node.style.textAlign=value;
  else if(key==='color')node.style.color=value;
  else if(key==='fill')node.style.background=value;
 }
}
function qoSlideObjectSteps(current){
 const index=current.items.findIndex(i=>i.id===qoSlides.selected),total=current.items.length;
 const step=(delta,text)=>`<button type="button" id="qo-slide-object-${delta<0?'prev':'next'}" data-qo-command="tool" data-action="slides-step-object" data-direction="${delta}" title="${text}" aria-label="${text}" ${!total?'disabled':''}>${qoWorkIcon('chevron-right')}</button>`;
 return `<div class="qo-slide-object-steps" role="group" aria-label="Выбор объекта">${step(-1,'Предыдущий объект')}<span>${index<0?(total?'Выберите объект':'Нет объектов'):`Объект ${index+1} из ${total}`}</span>${step(1,'Следующий объект')}</div>`;
}
function qxSlideCaption(s){
 const title=s.items.find(x=>x.kind==='text'&&x.id==='title'&&x.text?.trim())||s.items.find(x=>x.kind==='text'&&x.text?.trim());
 return title?title.text.trim().replace(/\s+/g,' ').slice(0,90):s.items.length?'Без заголовка':'Пустой слайд';
}
function qoSlidesPage(){const current=qoSlide(),inspector=qoSlideInspectorVisible(),film=qx4Pref('slides','leftOpen',true);
 const slide=qoWorkGroup('Слайды',qoWorkButton('slides-add','Новый слайд','plus','','qo-accent-tool')+qoWorkButton('slides-duplicate','Дублировать','duplicate')+qoWorkButton('slides-remove','Удалить','trash'));
 const objects=qoWorkGroup('Объекты',qoWorkButton('slides-add-text','Текст','type')+qoWorkButton('slides-add-image','Изображение','image')+qoWorkButton('slides-atlas','Научный атлас','image')+qoWorkButton('slides-add-shape','Фигура','square'));
 const objectState=current.items.some(item=>item.id===qoSlides.selected)?'':'disabled';
 const arrange=qoWorkGroup('Объект',qoWorkButton('slides-duplicate-object','Дублировать объект','copy',objectState)+qoWorkButton('slides-front','На передний план','front',objectState)+qoWorkButton('slides-back','На задний план','back',objectState)+qoWorkButton('slides-center','По центру слайда','align-center',objectState));
 const design=qoWorkGroup('Оформление слайда',`<label class="qo-slide-bg qo-work-color-field"><span>Цвет фона</span><input id="qo-slides-bg" type="color" value="${esc(current.bg)}" title="Фон текущего слайда"></label><span class="qo-work-text">Формат 16:9 · 1280 × 720 px при экспорте PNG</span>`);
 const show=qoWorkGroup('Показ презентации',qoWorkButton('slides-present','Начать показ','play','','qo-accent-tool')+qoWorkButton('slides-export-png','Текущий слайд PNG','image'));
 const files=qoWorkGroup('Презентация',qoWorkButton('slides-import','Открыть файл','folder','','named-command')+qoWorkButton('slides-export','Сохранить .qslides','save','','named-primary'));
 return `<main class="qo-slides-workspace"><div class="qo-office-toolbar"> ${qx4Bar('slides',qoWorkTabBar('slides',[['home','Главная'],['insert','Вставка'],['design','Дизайн'],['show','Показ'],['file','Файл']]))}
 <div class="qo-work-ribbon" role="toolbar" aria-label="Инструменты презентации">${qoWorkPanel('slides','home',slide+qoWorkGroup('Вставить',qx4Tool('slides-add-text','Текст','type')+qx4Tool('slides-add-image','Изображение','image')+qx4Tool('slides-add-shape','Фигура','square'))+arrange)}${qoWorkPanel('slides','insert',objects)}${qoWorkPanel('slides','design',design)}${qoWorkPanel('slides','show',show)}${qoWorkPanel('slides','file',files)}</div></div>
 <div class="qo-slides-layout" data-inspector="${inspector?'open':'closed'}" data-qx4-film="${film?'open':'closed'}"><aside id="qx4-filmstrip" class="qo-slide-rail" ${film?'':'hidden'} aria-label="Слайды презентации"><div class="qo-slide-rail-heading"><strong>Слайды</strong><button data-action="slides-add" title="Добавить слайд" aria-label="Добавить слайд">${qoWorkIcon('plus')}</button></div><div class="qo-slide-rail-list">${qoSlides.slides.map((s,i)=>`<button class="qo-slide-thumb${i===qoSlides.active?' active':''}" data-action="slides-select" data-index="${i}" aria-current="${i===qoSlides.active?'true':'false'}" aria-label="Слайд ${i+1}: ${esc(qxSlideCaption(s))}"><span>${i+1}</span>${qoSlidePreview(s,false)}<small class="qx-slide-caption">${esc(qxSlideCaption(s))}</small></button>`).join('')}</div></aside>
 <section class="qo-slide-stage"><div class="qo-slide-stage-inner"><div class="qo-slide-stage-top"><button class="qx4-film-toggle" data-qo-command="tool" id="qx4-filmstrip-toggle" data-action="qx4-filmstrip" type="button" title="Показать или скрыть ленту миниатюр" aria-controls="qx4-filmstrip" aria-expanded="${film}">${qoWorkIcon('panel-left',16)}<span>Миниатюры</span></button><strong>Слайд ${qoSlides.active+1} из ${qoSlides.slides.length}</strong><span class="qo-slide-format">16:9</span><button type="button" class="qx-slide-present" data-qo-command="tool" id="qx-present-current" data-action="slides-present" title="Начать показ с этого слайда">${qoWorkIcon('play',16)}Показать</button><button type="button" id="qo-slide-inspector-toggle" data-qo-command="tool" data-action="slides-toggle-inspector" aria-controls="qo-slide-inspector" aria-expanded="${inspector}" title="Показать или скрыть свойства объектов">${qoWorkIcon('list')}Свойства</button></div>${qoSlidePreview(current,true)}<div class="qo-slide-stage-hint">Перетащите объект на слайде или задайте положение в «Свойствах»</div></div></section>
 <aside id="qo-slide-inspector" class="qo-slide-properties" aria-label="Свойства объекта" ${inspector?'':'hidden'}><div class="qo-inspector-header"><span class="qo-inspector-eyebrow">${wfSlideLabel(current)}</span><h3>Свойства объекта</h3></div>${qoSlideObjectSteps(current)}${qoSlideProperties(current)}</aside></div>
 <input type="file" id="qo-slide-image-picker" accept="image/png,image/jpeg,image/webp" hidden><input type="file" id="qo-slide-import-picker" accept=".qslides,application/json" hidden><dialog id="qo-slides-overlay" class="qo-slide-show" aria-label="Показ презентации" hidden></dialog></main>`;
}
function qoSlideProperties(slide){const item=slide.items.find(x=>x.id===qoSlides.selected);if(!item)return '<section class="qx4-slide-start"><h4>'+(!slide.items.length?'Добавить первый объект':'Объект не выбран')+'</h4><p>'+(!slide.items.length?'Начните с заголовка или вставьте иллюстрацию.':'Выберите объект на слайде или кнопками выше. Здесь появятся его параметры.')+'</p><div>'+qx4Tool('slides-add-text','Текст','type')+qx4Tool('slides-add-image','Изображение','image')+qx4Tool('slides-add-shape','Фигура','square')+'</div></section>';
 const position=`<div class="qo-slide-position"><label class="qo-slide-property"><span>X, %</span><input data-slide-prop="x" type="number" min="0" max="95" value="${Number(item.x)}"></label><label class="qo-slide-property"><span>Y, %</span><input data-slide-prop="y" type="number" min="0" max="95" value="${Number(item.y)}"></label><label class="qo-slide-property"><span>Ширина, %</span><input data-slide-prop="w" type="number" min="5" max="100" value="${Number(item.w)}"></label><label class="qo-slide-property"><span>Высота, %</span><input data-slide-prop="h" type="number" min="5" max="100" value="${Number(item.h)}"></label></div>`;
 if(item.kind==='image')return `<strong>Изображение</strong>${position}<button data-qo-command="danger" data-action="slides-delete-object">Удалить изображение</button>`;
 if(item.kind==='shape')return `<strong>Прямоугольник</strong><label class="qo-slide-property"><span>Цвет заливки</span><input data-slide-prop="fill" type="color" value="${esc(item.fill||'#2c9569')}"></label>${position}<button data-qo-command="danger" data-action="slides-delete-object">Удалить фигуру</button>`;
 return `<label class="qo-slide-property"><span>Текст</span><textarea id="qo-slide-text" maxlength="${QO_SLIDES_LIMITS.text}" rows="5">${esc(item.text||'')}</textarea></label><label class="qo-slide-property"><span>Размер</span><input data-slide-prop="size" type="number" min="10" max="100" value="${Number(item.size)||22}"></label>
 <label class="qo-slide-property"><span>Цвет</span><input data-slide-prop="color" type="color" value="${esc(item.color||'#233b33')}"></label>
 <label class="qo-slide-property"><span>Выравнивание</span><select data-slide-prop="align">${['left','center','right'].map(x=>`<option value="${x}"${item.align===x?' selected':''}>${{left:'Слева',center:'Центр',right:'Справа'}[x]}</option>`).join('')}</select></label>
 <label class="qo-choice qo-slide-checkbox"><input data-slide-prop="bold" type="checkbox"${item.bold?' checked':''}><span>Жирный</span></label>${position}<button data-qo-command="danger" data-action="slides-delete-object">Удалить объект</button>`;
}
function qoSlideSelect(id){wfSlideView(qoSlides.active,id);render();}
function qoSlideEditItem(item,changes){const s=qoSlide(),idx=s.items.indexOf(item);if(idx<0)return false;const items=s.items.slice();items[idx]={...item,...changes};const slides=qoSlides.slides.slice();slides[qoSlides.active]={...s,items};return qoPersistSlides({...qoSlides,slides});}
function qoSlidePushItem(item){
 const current=qoSlide();if(current.items.length>=QO_SLIDES_LIMITS.newObjects){status('Лимит добавления: '+QO_SLIDES_LIMITS.newObjects+' объектов на слайд. Существующие объекты сохранены.',true);return false;}
 const slides=qoSlides.slides.slice();slides[qoSlides.active]={...current,items:[...current.items,item]};
 try{qoCheckSlidesGrowth({...qoSlides,slides,selected:item.id});}catch(error){status(error.message,true);return false;}
 current.items.push(item);qoSlides.selected=item.id;return true;
}
function qoSlideInsertAfterCurrent(slide,selected){
 if(qoSlides.slides.length>=QO_SLIDES_LIMITS.slides){status('Лимит: '+QO_SLIDES_LIMITS.slides+' слайдов',true);return;}
 const slides=qoSlides.slides.slice(),active=qoSlides.active+1;slides.splice(active,0,slide);
 try{qoCheckSlidesGrowth({...qoSlides,slides,active,selected});}catch(error){status(error.message,true);return;}
 qoSlides.slides=slides;qoSlides.active=active;qoSlides.selected=selected;qoPersistSlides();render();
}
function qoSlideAddObject(kind,data=null){const id='obj-'+Date.now()+'-'+Math.random().toString(16).slice(2,6);
 const item=kind==='image'?{id,kind,data,x:25,y:24,w:50,h:50}:
 kind==='shape'?{id,kind:'shape',fill:'#2c9569',x:25,y:28,w:48,h:33}:
 {id,kind:'text',text:'Новый текст',x:22,y:30,w:56,h:19,size:26,bold:false,color:'#286a53',align:'center'};
 if(qoSlidePushItem(item)){qoPersistSlides();render();}}

async function qoSlidesExportPNG(){
 const slide=qoSlide(),canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
 const ctx=canvas.getContext('2d');ctx.fillStyle=slide.bg||'#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
 for(const item of slide.items){
  const x=canvas.width*item.x/100,y=canvas.height*item.y/100,w=canvas.width*item.w/100,h=canvas.height*item.h/100;
  if(item.kind==='shape'){ctx.fillStyle=/^#[0-9a-f]{6}$/i.test(item.fill||'')?item.fill:'#2c9569';ctx.fillRect(x,y,w,h);continue;}
  if(item.kind==='image'){
   try{const img=await new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>resolve(a);a.onerror=reject;a.src=item.data;});
   const fit=Math.min(w/img.naturalWidth,h/img.naturalHeight);ctx.drawImage(img,x+(w-img.naturalWidth*fit)/2,y+(h-img.naturalHeight*fit)/2,img.naturalWidth*fit,img.naturalHeight*fit);}catch{}continue;
  }
  ctx.fillStyle=item.color||'#213d30';ctx.font=`${item.bold?'bold ':''}${Math.max(10,Number(item.size)||20)*1.38}px "Segoe UI",Arial,sans-serif`;
  ctx.textAlign=item.align||'left';ctx.textBaseline='top';
  const sx=item.align==='center'?x+w/2:item.align==='right'?x+w:x;
  for(const [lineNo,line] of String(item.text||'').split('\n').entries())ctx.fillText(line,sx,y+lineNo*(Math.max(10,Number(item.size)||20)*1.55),w);
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)return status('Не удалось экспортировать PNG',true);await download(`${safeFile(qoSlides.name)}_${qoSlides.active+1}.png`,blob,'image/png');
}
async function qoSlidesDownload(){if(qoPersistSlides()===false)return;try{const data=qoEncodeSlides(qoSlides);await download(safeFile(qoSlides.name)+'.qslides',data,'application/json');}catch(error){status(error.message,true);}}
// Presentation cursor is transient: rehearsing must not move the editing selection or rewrite the file.
let qxShowTrigger=null;
function qoSlidesPresent(trigger=document.activeElement){
 const overlay=document.getElementById('qo-slides-overlay');if(!overlay||!overlay.hidden)return;
 qxShowTrigger=trigger;overlay.hidden=false;overlay.dataset.cursor=String(qoSlides.active);
 overlay.innerHTML=`<button class="qo-slide-show-exit" data-action="slides-exit">Завершить показ</button>${qoSlidePreview(qoSlide(),false)}<div class="qo-slide-show-controls"><button data-action="slides-prev" aria-label="Предыдущий слайд" title="Предыдущий слайд">${qoWorkIcon('arrow-left',16)}</button><output aria-live="polite"></output><button data-action="slides-next" aria-label="Следующий слайд" title="Следующий слайд">${qoWorkIcon('arrow-right',16)}</button></div>`;
 overlay.showModal();overlay.oncancel=e=>{e.preventDefault();qxCloseShow();};
 qxShowStep(0);overlay.querySelector('[data-action="slides-exit"]').focus();
}
function qxShowStep(step){
 const overlay=document.getElementById('qo-slides-overlay');if(!overlay||overlay.hidden)return;
 const old=Number(overlay.dataset.cursor),n=qoSlides.slides.length,i=Math.max(0,Math.min(n-1,old+step));
 if(i!==old){overlay.dataset.cursor=String(i);overlay.querySelector('.qo-slide-frame').outerHTML=qoSlidePreview(qoSlides.slides[i],false);}
 overlay.querySelector('output').textContent=(i+1)+' / '+n;
 overlay.querySelector('[data-action="slides-prev"]').setAttribute('aria-disabled',String(i===0));
 overlay.querySelector('[data-action="slides-next"]').setAttribute('aria-disabled',String(i===n-1));
}
function qxCloseShow(){
 const overlay=document.getElementById('qo-slides-overlay');if(!overlay||overlay.hidden)return;
 overlay.close();overlay.hidden=true;overlay.replaceChildren();
 if(qxShowTrigger?.isConnected)qxShowTrigger.focus({preventScroll:true});qxShowTrigger=null;
}
let qoSlideDrag=null;

// TASK095/QUANTUM DESIGN 04: appearance changes never rebuild or recolor document surfaces.
let qoGlobalTheme='light',qoThemePreference='light',qoAccent='green',qoThemeView=null;
const qoSystemTheme=matchMedia('(prefers-color-scheme: dark)');
try{qoThemePreference=localStorage.getItem('quantum-office-theme-v1')||'light';qoAccent=localStorage.getItem('quantum-office-accent-v1')||'green';}catch{}
const qoAppearanceController=qaController({doc:document,media:qoSystemTheme,store:qaWebPrefs,oldTheme:qoThemePreference,oldAccent:qoAccent,onApply(detail){qoGlobalTheme=detail.mode;globalThis.dispatchEvent(new CustomEvent('qo-appearance-change',{detail}));}});
globalThis.qoAppearanceTokens=()=>qoAppearanceController.tokens();
function qoCloseTheme(){if(qoThemeView){const v=qoThemeView;qoThemeView=null;v.close();}const trigger=document.querySelector('.qo-theme-toggle');trigger?.setAttribute('aria-expanded','false');trigger?.removeAttribute('aria-controls');}
function qoLegacyQuickControls(qoAccent,choice){
 const accents=[['green','Зелёный','#19805c'],['blue','Синий','#3676d8'],['violet','Фиолетовый','#8b5ed7'],['amber','Янтарный','#a76a15']];
 return '<details class="qa-quick"><summary>Быстрые темы и акценты</summary><div class="qa-quick-modes" data-qo-command-group="modes">'+[['light','Светлая'],['dark','Тёмная'],['system','Системная']].map(([id,label])=>`<button type="button" data-qo-command="mode" data-appearance-theme="${id}" aria-pressed="${choice===id}">${label}</button>`).join('')+'</div><div class="qo-accent-choices" role="group" aria-label="Быстрый выбор акцента">'+accents.map(([id,label,color])=>`<button type="button" data-appearance-accent="${id}" title="${label}" aria-label="${label}" aria-pressed="${qoAccent===id}" style="--swatch:${color}">${qoAccent===id?'✓':' '}</button>`).join('')+'</div></details>';
}
function qoToggleTheme(){if(document.getElementById('qo-appearance-menu')){qoCloseTheme();return;}
 const trigger=document.querySelector('.qo-theme-toggle');trigger?.setAttribute('aria-expanded','true');trigger?.setAttribute('aria-controls','qo-appearance-menu');
 qoThemeView=qaSettings({doc:document,download,quickMarkup:qoLegacyQuickControls,confirm:msg=>globalThis.confirm(msg),openLayout:typeof globalThis.qoOpenLayoutSettings==='function'?()=>globalThis.qoOpenLayoutSettings():null,onClose(){qoThemeView=null;trigger?.setAttribute('aria-expanded','false');trigger?.removeAttribute('aria-controls');if(trigger?.isConnected)trigger.focus({preventScroll:true});}},qoAppearanceController);
}
app.addEventListener('keydown',qoShellNavKey);
// TASK093: editable multi-object Quantum Studio workspace.
let qoPhotoHasBackgroundOpacity=false,qoTextEffectsOpen=false;let qoPhotoBackgroundOpacity=1,qoPhotoBrushOpacity=1,qoColorTarget='object',qoPaletteOpen=false,qoPickerSession=null;let qoRecentColors=[];try{const v=JSON.parse(localStorage.getItem('qo-studio-colors-v1')||'[]');if(Array.isArray(v))qoRecentColors=v.filter(x=>/^#[0-9a-f]{6}$/i.test(x.hex)&&Number.isFinite(x.alpha)&&x.alpha>=0&&x.alpha<=1).slice(0,16);}catch{}
let qoCropSession=null,qoCropDrag=null;const qoPhotoPixelCache=new Map();const qoPhotoOpenSections=new Set(['basic']);
let qoPhotoImage=null,qoPhotoImageSrc='',qoPhotoFile='Без названия',qoPhotoTool='select',qoPhotoColor='#137f5d',qoPhotoSize=7;
let qoPhotoAdjust={brightness:100,contrast:100,saturation:100};
let qoPhotoStrokes=[],qoPhotoHistory=[],qoPhotoRedo=[],qoPhotoActiveStroke=null;
let qoPhotoCanvasW=1100,qoPhotoCanvasH=650,qoPhotoBG='#ffffff',qoPhotoTransparent=false,qoPhotoZoom=.7;
let qoPhotoLeftOpen=innerWidth>1100,qoPhotoRightOpen=innerWidth>1100,qoPhotoCompare=false,qoPhotoGuides=[],qoPhotoDraftSaved=true;
let qoPhotoRulersOn=false,qoPhotoLayoutLoaded=false; // Screen chrome, deliberately absent from QSTUDIO and PNG.
let qoPhotoScreenGrid=false; // View only: not part of artwork, undo, QSTUDIO, or exported PNG.
let qoPhotoSidebar='templates',qoPhotoSelectedId=null,qoPhotoDrag=null,qoPhotoCounter=1;
const qoPhotoSelectedIds=new Set();let qoPhotoMarquee=null;
const qoPhotoImages=new Map(),qoPhotoStorageKey='quantum-studio-task093';
const qoPhotoPresets=[['wide','Пейзаж 16:9',1280,720],['square','Квадрат',1080,1080],['portrait','Публикация 4:5',1080,1350],['story','История 9:16',1080,1920],['letter','Лист A4',794,1123],['wide','Обложка видео',1280,720],['wide','Баннер',1920,640]];
function qoPhotoId(){return 'ps-'+qoPhotoCounter++;}
function qoPhotoButton(action,icon,label,extra=''){return `<button type="button" class="qs-btn" data-qo-command="${['export-project','crop-commit','crop-apply'].includes(action)?'primary':['delete','reset'].includes(action)?'danger':['load','export','crop-cancel','picker-cancel'].includes(action)?'command':'tool'}" data-action="photo-${action}" title="${esc(label)}" aria-label="${esc(label)}" ${extra}>${qoWorkIcon(icon)}<span class="qs-command-label">${esc(label)}</span></button>`;}
function qoPhotoSideButton(tab,icon,name){return `<button type="button" data-qo-command="mode" class="qs-rail-btn ${qoPhotoLeftOpen&&qoPhotoSidebar===tab?'active':''}" data-action="photo-panel" data-panel="${tab}" aria-pressed="${qoPhotoLeftOpen&&qoPhotoSidebar===tab}" aria-expanded="${qoPhotoLeftOpen&&qoPhotoSidebar===tab}" aria-controls="qs-sidebar" title="${tab==='text'&&!(qoPhotoLeftOpen&&qoPhotoSidebar===tab)?'Открыть панель текста':name}">${qoWorkIcon(icon)}<span>${name}</span></button>`;}
function qoPhotoElement(tool,label,icon){return `<button type="button" title="${esc(label)}" aria-label="${esc(label)}" class="qs-element" data-qo-command="tool" data-action="photo-add" data-tool="${tool}">${qoWorkIcon(icon)}<span>${label}</span></button>`;}
function qoPhotoSelection(){return qoPhotoStrokes.filter(o=>qoPhotoSelectedIds.has(o.id)||(qoPhotoSelectedIds.size===0&&o.id===qoPhotoSelectedId));}
function qoPhotoSetSelection(ids){qoPhotoSelectedIds.clear();for(const id of ids)if(qoPhotoStrokes.some(o=>o.id===id))qoPhotoSelectedIds.add(id);qoPhotoSelectedId=[...qoPhotoSelectedIds].at(-1)||null;}
function qoPhotoExpandSelection(o){return o?.groupId?qoPhotoStrokes.filter(x=>x.groupId===o.groupId).map(x=>x.id):o?[o.id]:[];}
function qoPhotoSelectObject(o,additive=false){const ids=qoPhotoExpandSelection(o);if(additive){const previous=new Set(qoPhotoSelection().map(x=>x.id)),all=ids.every(id=>previous.has(id));for(const id of ids){if(all)previous.delete(id);else previous.add(id);}qoPhotoSetSelection(previous);}else qoPhotoSetSelection(ids);}
function qoPhotoSelectionBounds(arr=qoPhotoSelection()){if(!arr.length)return null;const b=arr.map(qoPhotoVisualBounds);return {x:Math.min(...b.map(v=>v.x)),y:Math.min(...b.map(v=>v.y)),w:Math.max(...b.map(v=>v.x+v.w))-Math.min(...b.map(v=>v.x)),h:Math.max(...b.map(v=>v.y+v.h))-Math.min(...b.map(v=>v.y))};}
function qoPhotoGroupSelection(group){const chosen=qoPhotoSelection();if(group&&chosen.length<2)return;if(!chosen.length)return;qoPhotoSnapshot();const groupId=group?'g-'+qoPhotoId():null;for(const o of chosen)o.groupId=groupId;qoPhotoRefresh();}
function qoPhotoSetLock(locked){const selected=qoPhotoSelection();if(!selected.length)return;qoPhotoSnapshot();selected.forEach(o=>o.locked=locked);qoPhotoRefresh();}
function qoPhotoAlign(axis){const selected=qoPhotoSelection().filter(o=>!o.locked);if(!selected.length)return;qoPhotoSnapshot();const bounds=qoPhotoSelectionBounds(selected);for(const o of selected){const b=qoPhotoBounds(o);if(axis==='center')qoPhotoMove(o,bounds.x+bounds.w/2-(b.x+b.w/2),0);if(axis==='middle')qoPhotoMove(o,0,bounds.y+bounds.h/2-(b.y+b.h/2));if(axis==='canvas-center')qoPhotoMove(o,qoPhotoCanvasW/2-(bounds.x+bounds.w/2),0);if(axis==='canvas-middle')qoPhotoMove(o,0,qoPhotoCanvasH/2-(bounds.y+bounds.h/2));}qoPhotoRefresh();}
function qoPhotoRemoveSelection(){const ids=new Set(qoPhotoSelection().filter(o=>!o.locked).map(o=>o.id));if(!ids.size)return;qoPhotoSnapshot();qoPhotoStrokes=qoPhotoStrokes.filter(o=>!ids.has(o.id));qoPhotoSetSelection([]);qoPhotoRefresh();}
function qoPhotoDuplicateSelection(){const selected=qoPhotoSelection();if(!selected.length)return;qoPhotoSnapshot();const clones=selected.map(o=>structuredClone(o)),groups=new Map();for(const o of clones){o.id=qoPhotoId();if(o.groupId){if(!groups.has(o.groupId))groups.set(o.groupId,'g-'+qoPhotoId());o.groupId=groups.get(o.groupId);}o.locked=false;qoPhotoMove(o,24,24);}qoPhotoStrokes.push(...clones);qoPhotoSetSelection(clones.map(o=>o.id));qoPhotoRefresh();}

function qoPhotoSciencePanel(){
 const w=qoPhotoCanvasW,h=qoPhotoCanvasH;
 const button=(key,icon,title)=>'<button type="button" class="qs-construct" data-qo-command="command" data-action="photo-construct" data-kind="'+key+'">'+qoWorkIcon(icon,16)+'<span>'+title+'</span></button>';
 return '<section class="qs-side-section qs-science"><h4>Координаты и векторы</h4><p>Компоненты в пикселях документа. Положительные значения: X вправо, Y вверх.</p>'+
 '<div class="qs-dual"><label>ΔX, px<input id="qs-vector-dx" type="number" step="any" value="'+Math.round(w*.3)+'"></label><label>ΔY, px<input id="qs-vector-dy" type="number" step="any" value="'+Math.round(h*.25)+'"></label></div>'+
 button('vector','line','Вектор')+button('components','triangle','Вектор с проекциями')+'<h4>Опоры чертежа</h4>'+
 button('axes','chart-line','Координатные оси')+button('right-angle','triangle','Прямой угол')+
 '<p>Каждое построение — группа редактируемых слоёв. Разгруппируйте её, чтобы изменить отдельную линию.</p></section>';
}
function qoPhotoMakeConstruction(kind){
 const read=id=>document.getElementById(id)?.valueAsNumber;
 try{
  const dx=read('qs-vector-dx'),dy=read('qs-vector-dy'),items=studioConstruction(kind,qoPhotoCanvasW,qoPhotoCanvasH,{dx,dy,color:qoPhotoColor,size:qoPhotoSize});
  if(qoPhotoStrokes.length+items.length>5000||items.concat(qoPhotoStrokes).reduce((sum,o)=>sum+o.points.length,0)>300000)throw Error('В проекте недостаточно места для этого построения');
  const used=new Set(qoPhotoStrokes.flatMap(o=>[o.id,o.groupId]));
  const next=prefix=>{let id;do{id=prefix+qoPhotoId();}while(used.has(id));used.add(id);return id;};
  const groupId=next('g-'),objects=items.map(o=>({...o,id:next(''),groupId,opacity:qoPhotoBrushOpacity}));
  qoPhotoSnapshot();qoPhotoStrokes.push(...objects);qoPhotoSetSelection(objects.map(o=>o.id));qoPhotoTool='select';qoPhotoRefresh();
  for(const [id,value] of [['qs-vector-dx',dx],['qs-vector-dy',dy]]){const f=document.getElementById(id);if(f&&Number.isFinite(value))f.value=value;}
  document.querySelector('.qs-construct[data-kind="'+kind+'"]')?.focus({preventScroll:true});
 }catch(error){status(error.message,true);}
}
function qoPhotoContextHTML(){
 const selected=qoPhotoSelection(),o=selected.length===1?selected[0]:null,r=o?studioLineReadout(o):null;
 const info=r?'ΔX '+r.dx+' · ΔY '+r.dy+' · длина '+r.length+' px':selected.length>1?'Слоёв: '+selected.length:!o?qoPhotoCanvasW+' × '+qoPhotoCanvasH+' px':o.locked?'Слой заблокирован':'Редактируемый слой';
 const title=o?(o.name||({image:'Фотография',text:'Текст',line:'Линия',brush:'Штрих',ellipse:'Эллипс',rect:'Прямоугольник',triangle:'Треугольник'})[o.tool]):selected.length>1?'Выделение':'Холст';
 if(typeof ps02Context==='function')return ps02Context(title,info);
 return '<div class="qs-contextbar" aria-label="Контекст холста" role="group"><div class="qs-context-object"><strong>'+esc(title)+'</strong><span>'+esc(info)+'</span></div>'+
 '<div class="qs-context-actions" data-qo-command-group="toolbar"><button type="button" data-qo-command="tool" data-action="photo-reveal" data-panel="science" aria-controls="qs-sidebar">'+qoWorkIcon('chart-line',16)+'<span>Построения</span></button><button type="button" data-qo-command="tool" data-action="photo-reveal" data-panel="layers" aria-controls="qs-sidebar">'+qoWorkIcon('layers',16)+'<span>Слои</span></button><button type="button" data-qo-command="tool" data-action="photo-show-properties" aria-controls="qs-inspector">'+qoWorkIcon('sliders-horizontal',16)+'<span>Свойства</span></button></div></div>';
}

function qoPhotoUpdateSelectionInspector(){const context=document.querySelector('.qs-contextbar');if(context)context.outerHTML=qoPhotoContextHTML();const inspector=document.querySelector('.qs-inspector');if(inspector)inspector.outerHTML=qoPhotoInspectorHTML();const sidebar=document.querySelector('.qs-sidebar');if(sidebar&&qoPhotoSidebar==='layers')sidebar.outerHTML=qoPhotoSidebarHTML();else if(sidebar&&typeof ps02Redraw==='function'&&['photos','uploads','text','templates'].includes(qoPhotoSidebar))ps02Redraw();qoPhotoRender();}

let qoPhotoLayerFilter='';
function qoPhotoLayerLabel(o){
 return o.name||(o.tool==='text'?(o.text||'Текст').slice(0,28):({image:'Изображение',brush:'Штрих',rect:'Прямоугольник',ellipse:'Эллипс',triangle:'Треугольник',line:'Линия'})[o.tool]||'Объект');
}
function qoPhotoVisibleLayers(strokes,query){
 const words=String(query||'').trim().toLocaleLowerCase('ru').split(/\s+/).filter(Boolean),out=[];
 for(let i=strokes.length-1;i>=0;i--){const o=strokes[i],text=(qoPhotoLayerLabel(o)+(o.groupId?' группа':'')).toLocaleLowerCase('ru');
  if(words.every(w=>text.includes(w)))out.push({o,number:i+1});}
 return out;
}
function qoPhotoFilterLayerList(field){
 const side=field.closest('.qs-sidebar,.ps02-inspector'),list=side?.querySelector('.qs-layer-list');if(!list)return;
 qoPhotoLayerFilter=field.value;list.innerHTML=side.classList.contains('ps02-inspector')?ps02LayerRows():qoPhotoLayerRowsHTML();
}
function qoPhotoPickLayer(id,additive){
 const layer=qoPhotoStrokes.find(o=>o.id===id);if(!layer)return;
 qoPhotoSelectObject(layer,additive);qoPhotoTool='select';
 const context=document.querySelector('.qs-contextbar');if(context)context.outerHTML=qoPhotoContextHTML();
 const inspector=document.querySelector('.qs-inspector');if(inspector)inspector.outerHTML=qoPhotoInspectorHTML();
 const chosen=new Set(qoPhotoSelection().map(o=>o.id));
 for(const b of document.querySelectorAll('.qs-layer[data-id]')){const on=chosen.has(b.dataset.id);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
 for(const b of document.querySelectorAll('.qs-office-toolbar [data-action="photo-select-tool"],.qs-office-toolbar [data-action="photo-hand-tool"],.qs-office-toolbar [data-action="photo-brush-tool"]'))b.setAttribute('aria-pressed',String(b.dataset.action==='photo-select-tool'));
 qoPhotoRender();
}

function qoPhotoLayerRowsHTML(){
 const chosen=new Set(qoPhotoSelection().map(o=>o.id));
 return qoPhotoVisibleLayers(qoPhotoStrokes,qoPhotoLayerFilter).map(({o,number})=>`<div class="qs-layer-row" data-layer-id="${esc(o.id)}"><button draggable="${!o.locked}" class="qs-layer ${chosen.has(o.id)?'active':''}" data-action="photo-select-layer" aria-pressed="${chosen.has(o.id)}" data-id="${esc(o.id)}" title="${esc(qoPhotoLayerLabel(o))} · Shift или Ctrl — множественный выбор"><span class="qs-layer-icon">${qoWorkIcon(o.tool==='text'?'type':o.tool==='image'?'image':o.tool==='brush'?'brush':o.tool==='ellipse'?'ellipse':o.tool==='line'?'line':o.tool==='triangle'?'triangle':'square')}</span><span class="qs-layer-title">${esc(qoPhotoLayerLabel(o))}${o.groupId?' · группа':''}</span><small>${number}</small></button><button class="qs-layer-control" aria-label="${o.hidden?'Показать слой':'Скрыть слой'}: ${esc(qoPhotoLayerLabel(o))}" title="${o.hidden?'Показать':'Скрыть'}" data-action="photo-layer-visibility" data-id="${esc(o.id)}">${qoWorkIcon(o.hidden?'eye-off':'eye')}</button><button class="qs-layer-control" aria-label="${o.locked?'Разблокировать слой':'Заблокировать слой'}: ${esc(qoPhotoLayerLabel(o))}" title="${o.locked?'Разблокировать':'Заблокировать'}" data-action="photo-layer-lock" data-id="${esc(o.id)}">${qoWorkIcon(o.locked?'lock':'unlock')}</button></div>`).join('')||(qoPhotoLayerFilter?'<p role="status">Совпадений нет.</p>':'<p>Объектов пока нет.</p>');
}
function qoPhotoSidebarHTML(){const selected=qoPhotoObject();let body='';
 if(qoPhotoSidebar==='science'){body=qoPhotoSciencePanel();}else if(qoPhotoSidebar==='photos'){body='<div class="qs-side-section"><h4>Работа с фотографиями</h4><button class="qs-primary" data-action="photo-insert-image">Добавить фотографию</button><p>Выберите фото на холсте: коррекция, отражение и повторная обрезка доступны в свойствах. Исходник хранится в проекте.</p><button class="qs-secondary" data-qo-command="tool" data-action="photo-show-properties">Открыть свойства</button></div>';}else if(qoPhotoSidebar==='drawing'){body=`<div class="qs-side-section"><h4>Кисть</h4>${qoPhotoElement('brush','Кисть','brush')}<button class="qs-secondary" data-qo-command="tool" data-action="photo-show-properties">Настроить цвет и толщину</button><p>Выберите кисть и рисуйте на холсте. Каждый штрих — отдельный слой.</p></div>`;}else if(qoPhotoSidebar==='templates'){
  body=`<div class="qs-side-section"><h4>Размер макета</h4><p>Популярные форматы для публикаций и документов</p><div class="qs-preset-list">${qoPhotoPresets.map(([key,name,w,h])=>`<button class="qs-preset" data-action="photo-preset" data-w="${w}" data-h="${h}"><span class="qs-preset-illustration ${key}"></span><span><strong>${name}</strong><small>${w} × ${h} px</small></span></button>`).join('')}</div></div><div class="qs-side-section"><h4>Готовые композиции</h4><p>Все элементы можно изменять после вставки</p><div class="qs-layout-choices"><button data-action="photo-template" data-template="poster"><span class="qs-template-prev poster">ВАШ<br>ЗАГОЛОВОК</span>Афиша</button><button data-action="photo-template" data-template="minimal"><span class="qs-template-prev minimal">ЗАГОЛОВОК<br><i>Подзаголовок</i></span>Минимализм</button></div></div>`;
 }else if(qoPhotoSidebar==='elements'){
  body=`<div class="qs-side-section"><h4>Фигуры</h4><div class="qs-elements">${qoPhotoElement('rect','Прямоугольник','square')}${qoPhotoElement('ellipse','Эллипс','ellipse')}${qoPhotoElement('line','Линия','line')}${qoPhotoElement('triangle','Треугольник','triangle')}</div></div><div class="qs-side-section"><h4>Рисование</h4><div class="qs-elements">${qoPhotoElement('brush','Кисть','brush')}${qoPhotoElement('select','Выделить','mouse-pointer')}</div><p>Для выделения элемента используйте инструмент «Выделить».</p></div>`;
 }else if(qoPhotoSidebar==='text'){
  body=`<div class="qs-side-section"><h4>Добавить текст</h4><button class="qs-text-template headline" data-action="photo-add-text" data-size="70">Добавить заголовок</button><button class="qs-text-template subheading" data-action="photo-add-text" data-size="38">Добавить подзаголовок</button><button class="qs-text-template paragraph" data-action="photo-add-text" data-size="24">Добавить основной текст</button></div>`;
 }else if(qoPhotoSidebar==='uploads'){
  body=`<div class="qs-side-section"><h4>Изображения</h4><button class="qs-primary" data-action="photo-insert-image">${qoWorkIcon('upload')} Добавить изображение</button><button class="qs-secondary" data-action="photo-load">Открыть фото как фон</button><p>Загруженное изображение добавляется отдельным редактируемым слоем.</p></div>`;
 }else if(qoPhotoSidebar==='layers'){
  body=`<div class="qs-side-section"><h4>Слои <span>${qoPhotoStrokes.length}</span></h4><label class="qs-layer-search">Поиск слоёв<input id="qs-layer-filter" type="search" maxlength="120" placeholder="Имя слоя" value="${esc(qoPhotoLayerFilter)}"></label><p>Сверху — передний план. Shift или Ctrl добавляет объект к выделению.</p><div class="qs-layer-list">${qoPhotoLayerRowsHTML()}</div></div>`;
 }else if(qoPhotoSidebar==='background'){
  const colors=['#ffffff','#151d31','#e5f7f2','#fff0d9','#e9dcff','#fbd9d8','#184d59','#f6cf56','#22b7ad','#f5f5f5'];
  body=`<div class="qs-side-section"><h4>Фон холста</h4><div class="qs-color-grid">${colors.map(c=>`<button data-action="photo-bg-color" data-color="${c}" title="${c}" aria-pressed="${c===qoPhotoBG}" style="background:${c};"></button>`).join('')}</div><label class="qs-inspector-label">Свой цвет<input type="color" id="qs-background-color" value="${qoPhotoBG}"></label><label class="qo-choice qs-toggle"><input type="checkbox" id="qs-transparent" ${qoPhotoTransparent?'checked':''}><span>Прозрачный фон при экспорте</span></label></div><div class="qs-side-section"><h4>Размер документа</h4><div class="qs-dual"><label>Ширина<input type="number" id="qs-width" min="64" max="4096" value="${qoPhotoCanvasW}"></label><label>Высота<input type="number" id="qs-height" min="64" max="4096" value="${qoPhotoCanvasH}"></label></div><button class="qs-secondary" data-action="photo-resize">Применить размер</button></div>`;
 }
 return `<aside class="qs-sidebar" id="qs-sidebar" aria-label="Панель инструментов Студии"><div class="qs-sidebar-head"><strong>${({science:'Наука',styles:'Стили',templates:'Шаблоны',elements:'Элементы',text:'Текст',uploads:'Загрузки',layers:'Слои',background:'Фон и размер',photos:'Фотографии',drawing:'Рисование'})[qoPhotoSidebar]}</strong><button type="button" class="qs-panel-close" data-action="photo-toggle-left" title="Закрыть панель" aria-label="Закрыть панель инструментов">${qoWorkIcon('panel-left')}</button></div><div class="qs-sidebar-scroll">${qoPhotoSidebarHTML.decorate?.(body)??body}</div></aside>`;
}
function qoPhotoInspectorHTML(){
 const base=()=>{const selected=qoPhotoSelection(),o=selected.length===1?selected[0]:null;const b=o?qoPhotoBounds(o):null;
 if(selected.length>1){const grouped=selected.every(x=>x.groupId&&x.groupId===selected[0].groupId);return `<aside class="qs-inspector" id="qs-inspector" aria-label="Свойства Студии"><div class="qs-inspector-head"><strong>Выделено объектов: ${selected.length}</strong><small>${grouped?'Группа':'Несколько слоёв'}</small></div><div class="qs-inspector-body"><div class="qs-inspector-tools">${qoPhotoButton('group', 'combine','Сгруппировать')}${qoPhotoButton('ungroup','split','Разгруппировать')}${qoPhotoButton('duplicate','copy','Дублировать')}${qoPhotoButton('delete','trash','Удалить')}</div><div class="qs-inspector-tools">${qoPhotoButton('lock','lock','Заблокировать')}${qoPhotoButton('unlock','unlock','Разблокировать')}</div><label class="qs-inspector-label">Прозрачность выбранных слоёв<input id="qs-group-opacity" aria-label="Прозрачность выбранных слоёв" type="range" min="0" max="100" value="${Math.round((selected[0].opacity??1)*100)}" ${selected.every(x=>x.locked)?'disabled':''}></label><h4>Выравнивание</h4><div class="qs-inspector-tools">${qoPhotoButton('align-center','align-horizontal-justify-center','По горизонтали')}${qoPhotoButton('align-middle','align-vertical-justify-center','По вертикали')}${qoPhotoButton('canvas-center','move-horizontal','К центру страницы')}${qoPhotoButton('canvas-middle','move-vertical','К середине страницы')}</div><p>Перетаскивайте выделение целиком. Shift или Ctrl — добавить объект. Рамка на пустой области — выбрать несколько.</p></div></aside>`;}

 return `<aside class="qs-inspector" id="qs-inspector" aria-label="Свойства Студии"><div class="qs-inspector-head"><strong>${o?'Выбранный объект':'Свойства проекта'}</strong><small>${o?({text:'Текст',image:'Фотография',brush:'Штрих',rect:'Прямоугольник',ellipse:'Эллипс',line:'Линия',triangle:'Треугольник'})[o.tool]:`${qoPhotoCanvasW} × ${qoPhotoCanvasH} px`}</small></div>${o?`
 <div class="qs-inspector-body">${o.tool==='image'?qoPhotoImageInspector(o):o.tool==='text'?qoPhotoTextInspector(o):o.psShape&&typeof ps03ShapeGeometryMarkup==='function'?ps03ShapeGeometryMarkup(o):''}<div class="qs-inspector-tools">${qoPhotoButton('duplicate','copy','Дублировать')}${qoPhotoButton('front','arrow-up-to-line','Выше')}${qoPhotoButton('back','arrow-down-to-line','Ниже')}${qoPhotoButton('delete','trash','Удалить')}</div>
 <div class="qs-inspector-tools">${qoPhotoButton('lock','lock','Блокировать')}${qoPhotoButton('unlock','unlock','Разблокировать')}${o.groupId?qoPhotoButton('ungroup','split','Разгруппировать'):''}</div>
 <label class="qs-inspector-label">Прозрачность · ${Math.round((o.opacity??1)*100)}%<input id="qs-object-opacity" type="range" min="0" max="100" step="1" value="${Math.round((o.opacity??1)*100)}"></label>
 <label class="qs-inspector-label">Поворот (градусы)<input id="qs-object-rotation" type="number" min="-360" max="360" step="1" value="${o.rotation||0}"></label>
 ${o.tool!=='image'?`<label class="qs-inspector-label">Цвет <input id="qs-object-color" type="color" value="${esc(o.color||'#12805b')}"></label>`:''}
 ${o.tool!=='image'?qoPhotoColorPanel():''}${o.tool==='text'?'':o.tool!=='image'?`<label class="qs-inspector-label">Толщина линии<input id="qs-object-size" type="number" min="1" max="150" value="${o.size}"></label>`:''}
 ${['rect','ellipse'].includes(o.tool)?`<label class="qo-choice qs-toggle"><input id="qs-object-filled" type="checkbox" ${o.fill?'checked':''}><span>Заливка фигуры</span></label>`:''}
 <div class="qs-dual"><label>X<input id="qs-object-x" type="number" value="${Math.round(b.x)}"></label><label>Y<input id="qs-object-y" type="number" value="${Math.round(b.y)}"></label></div>
 ${o.tool!=='brush'?`<div class="qs-dual"><label>Ширина<input id="qs-object-w" type="number" min="1" value="${Math.round(b.w)}"></label><label>Высота<input id="qs-object-h" type="number" min="1" value="${Math.round(b.h)}"></label></div>`:''}
 <p>Перетащите объект на холсте. Угловые маркеры — размер; круг сверху — поворот. Shift — пропорции / шаг 15°. Alt — свободный размер фото.</p></div>`:`
 <div class="qs-inspector-body"><label class="qs-inspector-label">Цвет инструмента<input id="qo-photo-color" type="color" value="${qoPhotoColor}"></label><label class="qs-inspector-label">Толщина кисти <output id="qs-brush-output">${qoPhotoSize}</output><input id="qo-photo-size" aria-label="Толщина кисти" type="range" min="1" max="60" value="${qoPhotoSize}"></label>
 ${qoPhotoColorPanel()}${qoPhotoImageSrc?`<h4>Коррекция фонового фото</h4>${[['brightness','Яркость'],['contrast','Контраст'],['saturation','Насыщенность']].map(([key,label])=>`<label class="qs-adjust">${label}<output>${qoPhotoAdjust[key]}%</output><input type="range" aria-label="${label}" data-photo-adjust="${key}" min="0" max="200" value="${qoPhotoAdjust[key]}"></label>`).join('')}
 ${qoPhotoButton('reset','sun','Сбросить коррекцию')}`:'<p class="qs-context-note">Добавьте фоновое фото, чтобы открыть его коррекцию.</p>'}</div>`}</aside>`;

 };const core=base(),html=qoPhotoInspectorHTML.decorate?.(core)??core;return typeof design05PhotoInspectorMarkup==='function'?design05PhotoInspectorMarkup(html,document.documentElement.dataset.qoArtDirection):typeof studioGroupInspectorMarkup==='function'?studioGroupInspectorMarkup(html):html;
}
// Panel navigation is a view action: preserve the canvas, scroll position, undo stack and draft.
// Rulers measure document pixels, not viewport pixels. Their DOM belongs outside the canvas.
function qoStudioRulerTicks(length,zoom){
 if(!Number.isFinite(length)||length<=0||!Number.isFinite(zoom)||zoom<=0)return [];
 const power=10**Math.floor(Math.log10(56/zoom)),major=([1,2,5,10].find(n=>n*power*zoom>=56)||10)*power;
 const minor=major/5,ticks=[];
 for(let i=0;i*minor<=length;i++)ticks.push({at:i*minor,major:i%5===0});
 return ticks;
}
function qoStudioViewRulers(frame,w,h,z){if(frame)ps02BindViewport(frame,qoPhotoRulersOn);}
function qoStudioToggleRulers(){
 const s=document.getElementById('qs-stage'),a=ps02Anchor(s);qoPhotoRulersOn=!qoPhotoRulersOn;
 globalThis.qoLayoutPrefs?.set('photo','rulersOn',qoPhotoRulersOn);
 qoStudioViewRulers(s?.querySelector('.qs-stage-inner'));if(a)ps02PlaceAnchor(s,a);
}
function qoStudioReadLayout(){
 const p=globalThis.qoLayoutPrefs;if(!p)return;
 qoPhotoRulersOn=p.get('photo','rulersOn',false);
 qoPhotoLeftOpen=p.get('photo','leftOpen',innerWidth>1100);
 qoPhotoRightOpen=p.get('photo','rightOpen',innerWidth>1100);
 if(innerWidth<=1100&&qoPhotoLeftOpen&&qoPhotoRightOpen)qoPhotoLeftOpen=false;
}
// A live resize must use the same one-flyout policy as cold start, without overwriting
// desktop panel preferences or rebuilding a running crop / editable canvas.
globalThis.matchMedia?.('(max-width: 1100px)').addEventListener('change',()=>{
 if(!qoPhotoLayoutLoaded)return;
 const leftHadFocus=!!document.activeElement?.closest?.('.qs-sidebar');
 qoStudioReadLayout();if(innerWidth<=1100){qoPhotoLeftOpen=false;qoPhotoRightOpen=false;}qoPhotoSyncPanels(false,false);
 if(leftHadFocus&&!qoPhotoLeftOpen)document.querySelector('.qs-context-actions [data-panel="layers"]')?.focus({preventScroll:true});
});
window.addEventListener('qo-layout-changed',e=>{
 if(e.detail?.route!=='photo'||e.detail.key!=null)return;
 qoStudioReadLayout();if(document.querySelector('.qs-studio')){qoPhotoSyncPanels(false,false);qoStudioViewRulers(document.querySelector('.qs-stage-inner'));}
});
function qoPhotoSyncPanels(refreshSection=false,saveView=true){
 const p=globalThis.qoLayoutPrefs;
 if(saveView&&p){
  if(p.get('photo','leftOpen',null)!==qoPhotoLeftOpen)p.set('photo','leftOpen',qoPhotoLeftOpen);
  if(p.get('photo','rightOpen',null)!==qoPhotoRightOpen)p.set('photo','rightOpen',qoPhotoRightOpen);
 }
 const w=document.querySelector('.qs-studio');if(!w)return;
 const left=w.querySelector('.qs-sidebar');if(refreshSection&&left){left.outerHTML=qoPhotoSidebarHTML();qoPhotoSyncPanels.afterRefresh?.();}
 w.classList.toggle('qs-left-open',qoPhotoLeftOpen);w.classList.toggle('qs-right-open',qoPhotoRightOpen);
 for(const b of w.querySelectorAll('.qs-rail-btn[data-panel]')){
  const on=qoPhotoLeftOpen&&b.dataset.panel===qoPhotoSidebar;b.classList.toggle('active',on);
  b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-expanded',String(on));
  if(b.dataset.panel==='text')b.title=on?'Закрыть панель текста':'Открыть панель текста';
 }
 for(const b of w.querySelectorAll('.qo-office-toolbar [data-action="photo-toggle-left"],.qo-office-toolbar [data-action="photo-toggle-right"],.ps02-context [data-action="photo-toggle-right"]')){
  b.setAttribute('aria-expanded',String(b.dataset.action==='photo-toggle-left'?qoPhotoLeftOpen:qoPhotoRightOpen));
 }
 // Panel state is also used in standalone model/legacy document contexts without a viewport.
 if(typeof ps04QueueFit==='function')ps04QueueFit(document.getElementById?.('qs-stage'));
}
// PHOTO STUDIO 01: the library and editor are two views of the same workspace.
let psGalleryOpen=true,psFocus=false,psShowSafe=false,psUserRows=[],psReadShelf=false,psImageTicket=null,psIO=null;
const psBrowse={query:'',cat:'',onlyFav:false,favorites:new Set()};
try{for(const x of JSON.parse(localStorage.getItem('qo-ps-favorites-v1')||'[]'))if(typeof x==='string')psBrowse.favorites.add(x)}catch{}
const psCmd=(id,label,icon,role='command',attr='',short=false)=>psUiCommand(id,label,{icon,role,attr,short},qoWorkIcon);
const psRows=()=>[...psTemplateCatalog(),...psUserRows];
const psGuid=()=>globalThis.crypto?.randomUUID?.()||'p-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const psPageToken=()=>String(psProjectActiveId());
function qoPsEnterEditor(){psGalleryOpen=false;}
async function ps02MayLeaveDocument(){const epoch=psOpenEpoch;await psQueue;if(psOpenEpoch!==epoch){status('Проект изменился. Повтори переход.',true);return false;}if(!qoPsHasWork())return true;if(!psSessionDoc&&qoPhotoDraftSaved){const save=psPromoteLegacyDraft(qoPhotoState()),promotion=psOpenEpoch;await save;if(promotion!==psOpenEpoch){status('Проект изменился. Повтори переход.',true);return false;}}if(qoPhotoDraftSaved)return true;const r=await qoPsModal('Черновик не сохранён','<p>Для безопасного перехода сначала сохрани текущий проект в QSTUDIO.</p>',[['cancel','Остаться'],['export','Сохранить QSTUDIO']]);if(r.id==='export')await qoPhotoExportProject();return false;}
function qoPsDeskToolbar(){return '<div class="qo-office-toolbar qs-office-toolbar">'+qoWorkTabBar('photo',[['home','Мастерская'],['file','Файл']])+'<div class="qo-work-ribbon">'+qoWorkPanel('photo','home','<div class="ps-home-tabcontent">'+psCmd('blank','Новый макет','plus')+psCmd('continue','К холсту','layout-template')+'</div>')+qoWorkPanel('photo','file','<div class="ps-home-tabcontent">'+psCmd('load','Загрузить фотографию','image')+psCmd('file','Открыть файл проекта','folder-open')+'</div>')+'</div></div>';}
function qoPsTop(){if(typeof ps02Top==='function')return ps02Top();return '<div class="ps-tools-row"><div class="ps-top-name">'+psCmd('gallery','В мастерскую','arrow-left','tool','',true)+'<div><small class="ps-project-state" data-ps-draft-status role="status">'+esc(psDraftStatusText())+'</small><strong>'+esc(qoPhotoFile)+'</strong></div></div><div class="ps-project-tools">'+psCmd('save','Сохранить QSTUDIO','save')+psCmd('export','Экспорт…','download','primary')+'</div></div>';}
function qoPsRight(html){if(typeof ps02Inspector==='function')return ps02Inspector(html);const selected=qoPhotoSelection(),p=!selected.length?'<div class="ps-inset"><h4>Страница</h4><p>'+esc(psLivePage().name)+' · '+qoPhotoCanvasW+' × '+qoPhotoCanvasH+' px</p>'+psCmd('rename','Название страницы','pencil')+psCmd('variant','Версия в другом формате','layout-template')+psCmd('margins','Безопасные поля','crop')+'</div>':selected.length===1&&selected[0].tool==='image'?'<div class="ps-inset">'+psCmd('replace','Заменить фотографию','image','command',selected[0].locked?'disabled':'')+'</div>':'';const align=selected.filter(x=>!x.locked).length>=3?'<div class="ps-inset">'+psCmd('distribute-x','Равные интервалы по горизонтали','align-horizontal-justify-center')+psCmd('distribute-y','Равные интервалы по вертикали','align-vertical-justify-center')+'</div>':'';const layers=qoPhotoSidebar==='layers'&&qoPhotoLeftOpen?'':'<details class="ps-extra-layers"><summary>Слои · '+qoPhotoStrokes.length+'</summary><div class="qs-layer-list">'+qoPhotoLayerRowsHTML()+'</div></details>';return html.replace('<div class="qs-inspector-body">','<div class="qs-inspector-body">'+p+align).replace('</aside>',layers+'</aside>');}
// Editable surroundings and safe zones. Artwork coordinates remain independent of UI zoom.
// PS01 DEMO prefixes the entire storage adapter; ordinary and demo share this logical key.
function qoPsLegacyBrands(){try{const a=JSON.parse(localStorage.getItem('qo-ps-brand-v1')||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&['paper','ink','accent','line','surface'].every(k=>/^#[a-f0-9]{6}$/i.test(x[k]))).slice(0,30):[];}catch{return [];}}
function qoPsBrands(){const all=new Map(qoPsLegacyBrands().map(x=>[x.id,x]));for(const s of psLibStyles('palette'))all.set(s.id,{id:s.id,title:s.label,...s.value});return [...all.values()];}
function qoPsPalettes(){return [...PS_PALETTES,...qoPsBrands()];}
async function qoPsSaveBrand(){const sel=qoPhotoObject(),base=PS_PALETTES[0];const fields=[['paper','Бумага',qoPhotoBG],['ink','Текст',sel?.tool==='text'?sel.color:base.ink],['accent','Акцент',sel?.color||qoPhotoColor],['surface','Плашки',base.surface],['line','Линии',base.line]];const r=await qoPsModal('Новый фирменный набор','<div class="ps-size-form"><label>Название<input name="title" maxlength="60" required value="Моя палитра"></label>'+fields.map(([id,n,v])=>'<label>'+n+'<input type="color" name="'+id+'" value="'+esc(v||base[id])+'"></label>').join('')+'</div>',[['cancel','Отмена'],['ok','Сохранить']]);if(r.id!=='ok')return;const a=qoPsBrands();if(a.length>=30)throw Error('Сохранено 30 палитр. Лимит локального каталога достигнут');const p={id:'u-'+psGuid(),...r.values};if(!p.title.trim())return;psLibSaveStyle('palette',p.title.trim(),p,p.id);qoPhotoSyncPanels(true);status('Фирменная палитра сохранена');}
function qoPsActiveMargins(p){const d=p.safeMargins||{},w=p.width,h=p.height;return Object.fromEntries([['top',.07,h],['right',.08,w],['bottom',.12,h],['left',.08,w]].map(([k,f,n])=>[k,Math.min(n*.45,Math.max(0,Number.isFinite(d[k])?d[k]:Math.round(n*f)))]));}
function qoPsGuideStyle(){const p=psLivePage(),m=qoPsActiveMargins(p);return ['top','right','bottom','left'].map((k,i)=>'--ps-'+k+':'+(m[k]*100/(i%2?p.width:p.height))+'%').join(';');}
async function qoPsMarginDialog(){const p=psCurrentPage(),m=qoPsActiveMargins(p),r=await qoPsModal('Безопасные поля','<p>В пикселях холста. Поля сохраняются для страницы, но не попадают в экспорт.</p><div class="ps-size-form">'+Object.entries({top:'Сверху',right:'Справа',bottom:'Снизу',left:'Слева'}).map(([k,n],i)=>'<label>'+n+'<input type="number" step="1" min="0" max="'+Math.floor((i%2?p.width:p.height)*.45)+'" name="'+k+'" value="'+Math.round(m[k])+'" required></label>').join('')+'</div>',[['cancel','Отмена'],['ok','Применить']]);if(r.id!=='ok'||p.id!==psProjectActiveId())return;const safeMargins=Object.fromEntries(Object.entries(r.values).map(([k,v])=>[k,Number(v)]));psShowSafe=true;psSetPageExtras({safeMargins});}
function qoPsBackdropInspector(){
 const s=psLivePage().backgroundStyle;if(!s||s.kind==='transparent')return '';
 const col=(k,l,v)=>'<label>'+l+'<input type="color" data-ps-bg-prop="'+k+'" value="'+esc(v)+'"></label>',num=(k,l,min,max,step,v)=>'<label>'+l+'<input type="number" data-ps-bg-prop="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>';
 const grad=s.kind==='linear'||s.kind==='radial',photo=s.kind==='photo',solid=s.kind==='solid',fields=[];
 if(!grad&&!photo)fields.push(col('base','Основа',s.base));
 if(!grad&&!solid)fields.push(col('accent',photo?'Цвет тонировки':'Цвет узора',s.accent),num('opacity',photo?'Сила тонировки':'Непрозрачность узора',0,1,.05,s.opacity??.35));
 if(!solid)fields.push(num('scale',photo?'Приближение фото':'Масштаб',photo?1:.1,10,.1,s.scale??1));
 if(s.kind==='linear')fields.push(num('angle','Угол, °',-360,360,1,s.angle??0));
 if(grad||photo||s.kind==='waves')fields.push(num('offsetX','Центр X',0,1,.02,s.offsetX??.5));
 if(grad||photo)fields.push(num('offsetY','Центр Y',0,1,.02,s.offsetY??.5));
 if(grad)(s.stops||[]).forEach((stop,i)=>fields.push(col('stop'+i,'Точка '+(i+1),stop.color),num('pos'+i,'Положение '+(i+1),0,1,.01,stop.at)));
 return '<div class="ps-inset"><h4>'+esc(s.title||'Настройки фона')+'</h4><div class="ps-size-form">'+fields.join('')+'</div></div>';
}
app.addEventListener('change',e=>{const t=e.target,k=t.dataset?.psBgProp;if(!k||page!=='photo'||!t.checkValidity())return;const s=psCurrentPage().backgroundStyle;if(!s)return;const value=t.type==='color'?t.value:Number(t.value);if(k.startsWith('stop')||k.startsWith('pos')){const color=k.startsWith('stop'),index=Number(k.slice(color?4:3));if(!s.stops?.[index])return;s.stops[index][color?'color':'at']=value;}else s[k]=value;psSetPageExtras({backgroundStyle:s});});
function qoPsEqualGaps(b,dx,dy,moving){const pool=qoPhotoStrokes.filter(o=>!moving.includes(o.id)&&!o.hidden).map(qoPhotoVisualBounds);const out={dx,dy,guides:[]};for(const [axis,len,orth,extent,delta] of [['x','w','y','h',dx],['y','h','x','w',dy]]){const start=b[axis]+delta,end=start+b[len],otherStart=b[orth]+(axis==='x'?dy:dx),otherEnd=otherStart+b[extent];let lo=-Infinity,hi=Infinity;for(const p of pool){if(p[orth]>otherEnd||p[orth]+p[extent]<otherStart)continue;const far=p[axis]+p[len];if(far<=start+1&&far>lo)lo=far;if(p[axis]>=end-1&&p[axis]<hi)hi=p[axis];}if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo<=b[len])continue;const g=(hi-lo-b[len])/2,d=lo+g-start;if(Math.abs(d)>4/qoPhotoZoom||g<3/qoPhotoZoom)continue;if(axis==='x')out.dx+=d;else out.dy+=d;out.guides.push([axis==='x'?'gap-x':'gap-y',lo,lo+g,hi-g,hi,(otherStart+otherEnd)/2,g]);}return out;}
function qoPsDrawGap(ctx,g){const [axis,a,b,c,d,at,size]=g;ctx.save();ctx.setLineDash([]);ctx.font=(11/qoPhotoZoom)+'px sans-serif';ctx.fillStyle=ctx.strokeStyle;ctx.textAlign='center';const t=3/qoPhotoZoom;for(const [lo,hi] of [[a,b],[c,d]]){ctx.beginPath();if(axis==='gap-x'){ctx.moveTo(lo,at);ctx.lineTo(hi,at);ctx.moveTo(lo,at-t);ctx.lineTo(lo,at+t);ctx.moveTo(hi,at-t);ctx.lineTo(hi,at+t);ctx.fillText(String(Math.round(size)),(lo+hi)/2,at-t);}else{ctx.moveTo(at,lo);ctx.lineTo(at,hi);ctx.moveTo(at-t,lo);ctx.lineTo(at+t,lo);ctx.moveTo(at-t,hi);ctx.lineTo(at+t,hi);ctx.fillText(String(Math.round(size)),at+8/qoPhotoZoom,(lo+hi)/2);}ctx.stroke();}ctx.restore();}

function qoPsSide(body){if(qoPhotoSidebar==='templates')return '<div class="ps-inset">'+psCmd('variant','Версия в другом формате','layout-template')+psCmd('store-template','Сохранить свой шаблон','star')+psCmd('margins','Настроить безопасные поля','crop')+'</div>'+psTemplateLibrary(psRows(),psBrowse,qoWorkIcon)+'<details class="ps-classic-layouts"><summary>Классические макеты и форматы</summary>'+body+'</details>';
if(qoPhotoSidebar==='text')return body+qoPhotoTypeShelf();
if(qoPhotoSidebar==='photos')return '<section class="ps-inset"><h4>Фотолаборатория</h4><p>Выберите фотослой для коррекции. Кадр, цвет и маска не меняют исходное изображение.</p>'+qoPhotoButton('show-properties','sliders-horizontal','Открыть коррекцию',qoPhotoObject()?.tool==='image'?'':'disabled')+psCmd('replace','Заменить фотографию','image','command',qoPhotoObject()?.tool==='image'&&!qoPhotoObject().locked?'':'disabled')+'</section>';
if(qoPhotoSidebar==='elements')return body+'<div class="ps-inset"><h4>Редактируемые элементы</h4><div class="ps-palette-choices">'+PS_ELEMENTS.map(x=>'<button type="button" data-ps-element="'+esc(x.id)+'">'+esc(x.title)+'</button>').join('')+'</div></div>';
if(qoPhotoSidebar==='styles')return '<section class="ps-inset"><h4>Стили страницы</h4><p>Палитра меняет только смысловые цвета макета. Фото и цвета научных величин сохраняются.</p><label>Применить к <select id="ps-style-scope"><option value="all">всей странице</option><option value="selection">выбранным слоям</option></select></label><div class="ps-palette-choices">'+qoPsPalettes().map(x=>'<button type="button" data-ps-palette="'+esc(x.id)+'"><i>'+['paper','ink','accent','surface'].map(k=>'<b style="background:'+x[k]+'"></b>').join('')+'</i>'+esc(x.title)+'</button>').join('')+'</div>'+psCmd('store-brand','Сохранить свою палитру','save')+'</section>';
if(qoPhotoSidebar==='background')return qoPsBackdropInspector()+'<section class="ps-inset"><h4>Библиотека фонов</h4><div class="ps-background-choices">'+PS_BACKGROUNDS.map(x=>'<button type="button" data-ps-background="'+esc(x.id)+'"><canvas data-ps-bg-thumb="'+esc(x.id)+'" width="100" height="32"></canvas>'+esc(x.title)+'</button>').join('')+'</div></section>'+body;
if(qoPhotoSidebar==='uploads')return '<section class="ps-inset"><h4>Фотографии и файлы</h4>'+psCmd('load','Открыть как фотопроект','folder-open')+qoPhotoButton('insert-image','image','Добавить фото слоем')+psCmd('replace','Заменить фото в рамке','image','command',qoPhotoObject()?.tool==='image'&&!qoPhotoObject().locked?'':'disabled')+'<p>Перетащи файл на рамку для замены или на свободное место для добавления. Можно вставить изображение из буфера обмена.</p></section>';
return body;}
// PHOTO STUDIO 02 — profile integration
app.addEventListener('click',e=>{if(page!=='photo')return;const b=e.target.closest('[data-ps-libcmd]');if(!b||b.disabled)return;e.preventDefault();psLibCommand(b.dataset.psLibcmd,b.dataset.psLibid).catch(err=>status(err.message,true));});
function qoPsModal(title,content,options,after){const d=document.createElement('dialog');d.className='ps-dialog';d.setAttribute('aria-label',title);d.innerHTML='<form method="dialog"><h2>'+esc(title)+'</h2>'+content+'<div class="ps-dialog-actions">'+options.map(([id,n])=>'<button value="'+id+'" type="submit" data-qo-command="'+(id==='cancel'?'command':'primary')+'">'+esc(n)+'</button>').join('')+'</div></form>';const focus=document.activeElement;document.body.append(d);d.showModal();return new Promise(resolve=>{after?.(d);d.addEventListener('close',()=>{const out={id:d.returnValue||'cancel',values:Object.fromEntries(new FormData(d.querySelector('form')).entries())};d.remove();if(focus?.isConnected)focus.focus({preventScroll:true});resolve(out);},{once:true});});}
async function qoPsSource(id){if(id.startsWith('u-')){const t=await psLibGetRecord(id);const d=psUnpackProject(t.payload);return d.pages.find(p=>p.id===d.activePageId);}return psTemplatePage(id);}
function qoPsHasWork(){return Boolean(psSessionDoc||qoPhotoStrokes.length||qoPhotoImageSrc||qoPhotoHistory.length||qoPhotoCanvasW!==1100||qoPhotoCanvasH!==650||qoPhotoBG!=='#ffffff'||qoPhotoTransparent);}
async function qoPsUseTemplate(id,custom=null,chosen=null){if(id.startsWith('u-')){if(!(await ps02MayLeaveDocument()))return;return psLibCommand('open',id);}const p=custom||await qoPsSource(id);const fromGallery=psGalleryOpen;let mode=chosen||'new-project';
if(!chosen&&(!fromGallery||qoPsHasWork())){const result=await qoPsModal('Применить шаблон','<p>У отдельного проекта будет собственное имя. Замена и добавление страницы сохраняют имя текущего проекта.</p>',[['cancel','Отмена'],['new-project','Отдельный проект'],['replace','Заменить текущую'],['new-page','Добавить страницу']]);if(result.id==='cancel')return;mode=result.id;}if(mode==='new-project'&&!(await ps02MayLeaveDocument()))return;qoPsEnterEditor();qoPhotoSidebar='elements';qoPhotoLeftOpen=innerWidth>1000;qoPhotoRightOpen=innerWidth>1100;if(innerWidth<=1100)qoPhotoLeftOpen=false;psOpenPage(p,{mode,name:p.name,extraPages:typeof psTemplateCompanions==='function'?psTemplateCompanions(id):[]});qoPhotoTool='select';render();qoPhotoFit();}
function qoPsImageLayer(src,w,h,name,id=qoPhotoId()){return {id,name,tool:'image',src,w,h,points:[[0,0]],size:1,color:'#000000',psPhoto:true,opacity:1};}
function qoPsBasePage(name,d){return {version:1,id:psGuid(),name,...d,bg:'#ffffff',transparent:false,strokes:[],adjust:{brightness:100,contrast:100,saturation:100},imageSrc:''};}
async function qoPsOpenDecoded(spec,name){const {src,img,width,height}=spec,scale=Math.min(1,4096/width,4096/height),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));if(width>16384||height>16384||width*height>40000000)throw Error('Фото больше 40 Мп или 16384 px по стороне. Выберите меньшую копию');if(w<64||h<64)throw Error('Слишком узкая фотография для отдельного холста. Добавьте её как слой на существующую страницу.');const p=qoPsBasePage(name,{width:w,height:h,...(scale<1?{exportWidth:width,exportHeight:height}:{})}),o=qoPsImageLayer(src,w,h,name);p.transparent=true;p.strokes.push(o);let mode='new-project';
if(qoPsHasWork()){const result=await qoPsModal('Открыть фотопроект','<p>Существующий макет можно оставить в проекте, добавив новую страницу.</p>',[['cancel','Отмена'],['new-project','Отдельный проект'],['new-page','Новая страница']]);if(result.id==='cancel')return;mode=result.id;if(mode==='new-project'&&!(await ps02MayLeaveDocument()))return;}
qoPsEnterEditor();qoPhotoImages.set(src,img);qoPhotoSidebar='photos';qoPhotoRightOpen=true;qoPhotoLeftOpen=false;psOpenPage(p,{mode,name});qoPhotoSetSelection([o.id]);qoPhotoTool='select';render();qoPhotoFit();}
async function qoPsOpenImageFile(file){const token=psPageToken();const decoded=await psDecodePhoto(file);if(token!==psPageToken())return status('Страница изменилась: фото не открыто');return qoPsOpenDecoded(decoded,file.name);}
async function qoPsSample(){const src=psStudioImage('camera'),img=new Image();img.src=src;await img.decode();return qoPsOpenDecoded({src,img,width:img.naturalWidth,height:img.naturalHeight},'Этюд · Камера');}
async function qoPsReplace(file,ticket){if(!ticket)return;const {img,src,width,height}=await psDecodePhoto(file);const o=qoPhotoStrokes.find(x=>x.id===ticket.id);if(psPageToken()!==ticket.page||o!==ticket.object||!o||o.locked||o.tool!=='image')throw Error('Фотография изменилась. Выберите рамку ещё раз');qoPhotoSnapshot();qoPhotoImages.set(src,img);o.src=src;o.psPhoto=true;o.crop=psCoverCrop(width,height,o.w,o.h);o.frame={zoom:1,panX:0,panY:0};for(const k of ['localMasks','localMask','photoLook','adjust','psEquation'])delete o[k];qoPhotoSetSelection([o.id]);qoPhotoTool='select';qoPhotoRefresh();}
function qoPsTicket(o){return o&&o.tool==='image'&&!o.locked?{id:o.id,object:o,page:psPageToken()}:null;}
async function qoPsAddFile(file){const token=psPageToken();const {src,img,width,height}=await psDecodePhoto(file);if(token!==psPageToken())throw Error('Страница изменилась');const scale=Math.min(1,qoPhotoCanvasW*.72/width,qoPhotoCanvasH*.72/height),w=Math.max(1,width*scale),h=Math.max(1,height*scale),o=qoPsImageLayer(src,w,h,file.name);o.points=[[(qoPhotoCanvasW-w)/2,(qoPhotoCanvasH-h)/2]];qoPhotoSnapshot();qoPhotoImages.set(src,img);qoPhotoStrokes.push(o);qoPhotoSetSelection([o.id]);qoPhotoTool='select';qoPsEnterEditor();qoPhotoRefresh();}

// One canvas layout is shared with the single-page document renderer. The
// multi-page shell contributes presentation slots rather than replacing that DOM.
function qoPsInstallWorkspaceViews(){
 if(typeof ps02WireLayout==='function')ps02WireLayout();
 qoPhotoPage.views=Object.freeze({
  compact:typeof ps02Top==='function',
  gallery:()=>psGalleryOpen?psStudioGallery(psRows(),psBrowse,qoWorkIcon,qoPsDeskToolbar()):null,
  get focus(){return psFocus;},get showSafe(){return psShowSafe;},
  top:qoPsTop,guideStyle:qoPsGuideStyle,pages:()=>psPageStrip(psProjectPages(),psProjectActiveId(),qoWorkIcon),
  viewportCommands:()=>`${psCmd('focus','Чистый холст','panel-left','tool','aria-pressed="'+psFocus+'"',true)}${psCmd('safe','Безопасные поля','crop','tool','aria-pressed="'+psShowSafe+'"',true)}${psCmd('zoom-100','100 %','','tool')}`
 });
 qoPhotoSidebarHTML.decorate=typeof ps02LeftPanel==='function'?ps02LeftPanel:qoPsSide;qoPhotoInspectorHTML.decorate=qoPsRight;qoPhotoSyncPanels.afterRefresh=qoPsAfterRender;
}
const psPaperFormats=[['Видео 16:9 · 1280 × 720',1280,720,'px'],['Full HD · 1920 × 1080',1920,1080,'px'],['История · 1080 × 1920',1080,1920,'px'],['Пост · 1080 × 1350',1080,1350,'px'],['Квадрат · 1080 × 1080',1080,1080,'px'],['Обложка · 1920 × 640',1920,640,'px'],['Лист A4 · 210 × 297 мм',210,297,'mm'],['Лист A5 · 148 × 210 мм',148,210,'mm']];
async function ps04CreatePreset(index,name){
 const preset=psPaperFormats[index];if(!preset)return qoPsSize(false,false,-1,name,true);
 const dim=psNewPageDimensions(preset[1],preset[2],preset[3],300);
 if(!(await ps02MayLeaveDocument()))return;
 qoPsEnterEditor();psOpenPage(qoPsBasePage(name||preset[0],dim),{mode:'new-project',name:name||preset[0]});render();qoPhotoFit();
}
async function qoPsSize(variant=false,add=false,preset=null,initialTitle='',forceNew=false){
 const html='<div class="ps04-canvas-fields"><label>Формат<select data-ps-format>'+psPaperFormats.map((x,i)=>'<option value="'+i+'">'+esc(x[0])+'</option>').join('')+'<option value="-1">Свой размер</option></select></label><label>Ориентация<select data-ps04-orientation><option value="landscape">Альбомная</option><option value="portrait">Книжная</option><option value="square">Квадратная</option></select></label><div class="ps04-measures"><label>Ширина<input name="w" value="1280" type="number" min="0.01" step="any" required></label><label>Высота<input name="h" value="720" type="number" min="0.01" step="any" required></label></div><div class="ps04-size-sample"><i aria-hidden="true"></i><output aria-label="Пропорции будущего листа"></output></div><label>Единицы<select name="unit"><option value="px">Пиксели</option><option value="mm">Миллиметры</option></select></label><label class="ps04-full">Название<input name="title" value="'+esc(initialTitle||(variant?'Вариант':'Новый лист'))+'" maxlength="100"></label></div><details class="ps04-canvas-print"><summary>Параметры печати</summary><label>Разрешение, dpi<input name="dpi" type="number" min="36" max="1200" value="300" required></label></details><p class="ps-size-error" role="alert"></p>';
 const res=await qoPsModal(variant?'Версия в другом формате':'Новый холст',html,[['cancel','Отмена'],['ok',variant?'Создать версию':'Создать']],d=>{
  d.classList.add('ps04-canvas-dialog');const f=d.querySelector('form'),sel=d.querySelector('[data-ps-format]'),orient=d.querySelector('[data-ps04-orientation]'),field=k=>f.elements.namedItem(k);f.querySelector('[value=cancel]').formNoValidate=true;let oldUnit='px';
  const refresh=()=>{const w=Number(field('w').value),h=Number(field('h').value),r=w/h,valid=w>0&&h>0&&Number.isFinite(r),paper=d.querySelector('.ps04-size-sample i'),out=d.querySelector('output');paper.hidden=!valid;if(valid){paper.style.width=Math.max(2,Math.min(96,62*r))+'px';paper.style.height=Math.max(2,Math.min(62,96/r))+'px';orient.value=w===h?'square':w>h?'landscape':'portrait';out.textContent=field('w').value+' × '+field('h').value+' '+(field('unit').value==='px'?'px':'мм');}else out.textContent='Укажи размер';d.querySelector('[role=alert]').textContent='';};
  sel.onchange=()=>{const p=psPaperFormats[+sel.value];if(p){field('w').value=p[1];field('h').value=p[2];field('unit').value=oldUnit=p[3];}refresh();};if(preset!==null)sel.value=String(preset);sel.onchange();
  for(const k of ['w','h'])field(k).oninput=()=>{sel.value='-1';refresh();};
  field('unit').onchange=()=>{const next=field('unit').value,dpi=Number(field('dpi').value);if(next!==oldUnit&&dpi>0){for(const k of ['w','h']){const n=Number(field(k).value);if(n>0)field(k).value=next==='px'?Math.round(n*dpi/25.4):Number((n*25.4/dpi).toFixed(3));}}oldUnit=next;sel.value='-1';refresh();};
  orient.onchange=()=>{const side=orient.value,w=Number(field('w').value),h=Number(field('h').value);if(!(w>0&&h>0))return;const hi=Math.max(w,h),lo=Math.min(w,h);field('w').value=side==='landscape'?hi:lo;field('h').value=side==='portrait'?hi:lo;sel.value='-1';refresh();};
  f.addEventListener('invalid',e=>{if(e.target.name==='dpi')d.querySelector('details').open=true;},true);
  f.addEventListener('submit',e=>{if(e.submitter?.value==='cancel')return;try{psNewPageDimensions(field('w').value,field('h').value,field('unit').value,field('dpi').value)}catch(err){e.preventDefault();d.querySelector('[role=alert]').textContent=err.message;}});
 });if(res.id!=='ok')return;const v=res.values,dim=psNewPageDimensions(v.w,v.h,v.unit,v.dpi),name=v.title.trim()||'Новый лист';let p=qoPsBasePage(name,dim),warnings=[];if(variant){const a=psAdaptPage(psCurrentPage(),dim,psGuid());p=a.page;warnings=a.overflow;}const mode=variant||add?'new-page':psGalleryOpen||forceNew?'new-project':qoPsHasWork()?'new-page':'new-project';if(mode==='new-project'&&!(await ps02MayLeaveDocument()))return;qoPsEnterEditor();psOpenPage(p,{mode,name});render();qoPhotoFit();if(warnings.length)status('Проверьте границы: '+warnings.slice(0,4).join(', '));}
function qoPsDistribute(axis){const xs=qoPhotoSelection().filter(o=>!o.locked);if(xs.length<3)return;const pos=axis==='x'?'x':'y',size=axis==='x'?'w':'h',a=xs.map(o=>({o,b:qoPhotoVisualBounds(o)})).sort((u,v)=>u.b[pos]-v.b[pos]);const start=a[0].b[pos],end=a.at(-1).b[pos]+a.at(-1).b[size],gap=(end-start-a.reduce((s,n)=>s+n.b[size],0))/(a.length-1);qoPhotoSnapshot();let at=start;for(const {o,b} of a){const delta=at-b[pos];qoPhotoMove(o,axis==='x'?delta:0,axis==='y'?delta:0);at+=b[size]+gap;}qoPhotoRefresh();}
async function qoPsAct(act){if(['view-all','view-projects','view-templates','view-stars'].includes(act)){psBrowse.view=act.slice(5);psBrowse.onlyFav=false;psBrowse.cat='';psBrowse.query='';const home=app.querySelector('.ps04-home');if(home){home.querySelector('[data-ps-query]').value='';home.querySelector('[data-ps-category]').value='';psFilterTemplateGrid(app,psBrowse);home.scrollTop=0;}return;}switch(act){
case 'start-collage':return qoPsUseTemplate('collage',null,'new-project');case 'gallery':psGalleryOpen=true;render();break;case 'continue':qoPsEnterEditor();render();if(!wfPhotoRecall(psSessionDoc)||qoPhotoFit.active)qoPhotoFit();break;case 'shoot':return qoPsSample();case 'cover':return qoPsUseTemplate('calculator');case 'lesson':return qoPsUseTemplate('force');
case 'file':case 'load':{const f=document.querySelector('#qo-photo-file');if(f){f.accept=act==='file'?'.qstudio,application/json':'image/png,image/jpeg,image/webp';f.value='';f.click();}break;}
case 'store-brand':return qoPsSaveBrand();case 'margins':return qoPsMarginDialog();case 'replace':{psImageTicket=qoPsTicket(qoPhotoObject());const f=document.querySelector('#ps-replace-image');if(f&&psImageTicket){f.value='';f.click()}break;}
case 'save':return qoPhotoExportProject();case 'export':return qoPsExportDialog();case 'blank':return qoPsSize();case 'add':return qoPsSize(false,true);case 'variant':return qoPsSize(true);
case 'only-stars':psBrowse.onlyFav=!psBrowse.onlyFav;document.querySelectorAll('[data-ps-act=only-stars]').forEach(x=>x.setAttribute('aria-pressed',String(psBrowse.onlyFav)));psFilterTemplateGrid(app,psBrowse);break;
case 'delete':if((await qoPsModal('Удалить страницу?','<p>Остальные страницы сохранятся. Действие можно отменить.</p>',[['cancel','Отмена'],['ok','Удалить']])).id==='ok')psPageCommand('delete');break;
case 'rename':{const r=await qoPsModal('Название страницы','<label>Название <input name="name" maxlength="100" required value="'+esc(psCurrentPage().name||'Страница')+'"></label>',[['cancel','Отмена'],['ok','Сохранить']]);if(r.id==='ok'&&r.values.name.trim())psPageCommand('rename',r.values.name.trim());break;}
case 'duplicate':case 'up':case 'down':psPageCommand(act);break;
case 'store-template':return psLibCommand('save-page');
case 'focus':{const stage=document.getElementById('qs-stage'),anchor=ps02Anchor(stage);psFocus=!psFocus;document.querySelector('.qs-studio')?.setAttribute('data-ps-clean',String(psFocus));document.querySelectorAll('[data-ps-act=focus]').forEach(b=>b.setAttribute('aria-pressed',String(psFocus)));if(qoPhotoFit.active)qoPhotoFit();else if(anchor)ps02PlaceAnchor(stage,anchor);break;}
case 'safe':psShowSafe=!psShowSafe;document.querySelectorAll('.ps-safe-guide').forEach(n=>n.hidden=!psShowSafe);document.querySelectorAll('[data-ps-act=safe]').forEach(b=>b.setAttribute('aria-pressed',String(psShowSafe)));break;
case 'zoom-100':qoPhotoZoomTo(1);break;case 'distribute-x':return qoPsDistribute('x');case 'distribute-y':return qoPsDistribute('y');}}
function ps03FitHeading(o,value){const top=o.points[0][1]-o.size,max=o.size,box=o.textBox;if(!box)return;o.text=value;delete o.runs;let lo=8,hi=max;for(let i=0;i<14;i++){const m=(lo+hi)/2,layout=psTypeLayoutFor({...o,size:m,points:[[0,m]]});if(layout.contentHeight<=box.height&&layout.lines.every(l=>l.width<=box.width+.2))lo=m;else hi=m;}o.size=Math.floor(lo*10)/10;o.points[0][1]=top+o.size;}
async function ps03ShowDesign(id){const rows=psRows(),row=rows.find(x=>x.id===id);if(!row)return;const source=await qoPsSource(id),more=typeof psTemplateCompanions==='function'?psTemplateCompanions(id):[],canStyle=qoPsHasWork();const near=rows.filter(x=>x.id!==id).sort((a,b)=>{const score=x=>(x.categoryId===row.categoryId?4:0)+(x.format===row.format?2:0)+(x.id.startsWith('qx-')===id.startsWith('qx-')?1:0);return score(b)-score(a);}).slice(0,3);
 const head=!id.startsWith('u-')&&source.strokes.find(o=>ps04TitleSlot(source,o)),slot=head&&ps04TitleSlot(source,head),rewrite=!!slot;
 const desc='<div class="ps03-detail-grid"><div class="ps03-detail-art"><canvas aria-label="Предпросмотр дизайна"></canvas></div><div class="ps03-detail-side"><small>'+esc(row.category||'Личный шаблон')+'</small><p>'+esc(row.design||row.summary||'Редактируемый макет')+'</p><p>'+source.width+' × '+source.height+' · '+(1+more.length)+' стр. · '+source.strokes.length+' слоёв на первой странице</p>'+(rewrite?'<label class="ps03-rewrite">Надпись для своей копии<textarea rows="2" maxlength="180" name="sample" placeholder="Оставить исходную">'+esc(head.text)+'</textarea><small>Размер подберётся по месту; оригинал останется прежним.</small></label>':'')+'<h4>Похожие работы</h4><ul>'+near.map((x,i)=>'<li><button type="submit" value="near-'+i+'" data-qo-command="command">'+esc(x.title)+'</button></li>').join('')+'</ul></div></div>';const res=await qoPsModal(row.title,desc,[['cancel','Закрыть'],...(canStyle&&!id.startsWith('u-')?[['style','Применить стиль'],['replace','Заменить страницу'],['new-page','Добавить страницу']]:[]),['copy','Создать копию']],host=>{host.classList.add('ps03-detail');const c=host.querySelector('canvas');psRenderPage(source,{maxWidth:720}).then(art=>{if(c.isConnected){c.width=art.width;c.height=art.height;c.getContext('2d').drawImage(art,0,0);c.dataset.psDrawn='true';}}).catch(err=>{if(c.isConnected)c.parentNode.textContent='Предпросмотр недоступен: '+err.message;});});
 if(['copy','new-page','replace'].includes(res.id)){const chosen=res.id==='copy'?'new-project':res.id;if(chosen==='replace'&&(await qoPsModal('Заменить текущую страницу?','<p>Содержимое этой страницы заменится шаблоном. Другие страницы сохранятся. Замену можно отменить.</p>',[['cancel','Отмена'],['ok','Заменить страницу']])).id!=='ok')return;const value=res.values.sample?.trim();if(rewrite&&value&&value!==head.text){await psTypeLoadFor([head]);if(!ps04ApplyTitleFit(head,value,slot)){status('Надпись не помещается в это поле. Сократи текст или увеличь рамку в редакторе.',true);return;}return qoPsUseTemplate(id,source,chosen);}return qoPsUseTemplate(id,null,chosen);}if(res.id.startsWith('near-')){const n=near[+res.id.slice(5)];if(n)return ps03ShowDesign(n.id);}if(res.id!=='style'||!canStyle)return;
 const tone=role=>source.strokes.find(x=>x.styleRole===role&&!x.hidden)?.color;const f=role=>source.strokes.find(x=>x.tool==='text'&&x.brandRole===role)?.font;const ink=tone('ink')||'#283b36';const pal={paper:source.bg,ink,accent:tone('accent')||ink,surface:tone('surface')||source.bg,line:tone('line')||ink};
 psChangePages(doc=>{const p=doc.pages.find(a=>a.id===doc.activePageId),ids=p.strokes.filter(z=>!z.locked).map(z=>z.id);p.strokes=psApplyPalette(p.strokes,pal,ids).map(o=>{if(o.tool==='text'&&!o.locked&&f(o.brandRole)&&o.styleRole!=='science')o.font=f(o.brandRole);return o;});p.bg=source.bg;p.transparent=source.transparent||false;delete p.backgroundStyle;});qoPsEnterEditor();render();qoPhotoFit();status('Стиль применён к текущей странице. Можно отменить.');}
let ps04RecentIO;function ps04WatchRecentArt(host,rows){ps04RecentIO?.disconnect();if(!('IntersectionObserver'in window)){ps03RecentArt(host,rows);return;}const byId=new Map(rows.map(r=>[r.id,r]));let queue=Promise.resolve();ps04RecentIO=new IntersectionObserver(events=>{for(const r of events){if(!r.isIntersecting)continue;const c=r.target;ps04RecentIO.unobserve(c);const row=byId.get(c.dataset.ps03RecentArt);if(row)queue=queue.then(()=>ps03RecentArt(host,[row]));}},{root:host.closest('.ps04-home'),rootMargin:'100px'});for(const c of host.querySelectorAll('[data-ps03-recent-art]'))ps04RecentIO.observe(c);}
const ps03RecentCache=new Map();async function ps03RecentArt(host,rows){for(const x of rows){if(!host.isConnected)return;const el=[...host.querySelectorAll('canvas[data-ps03-recent-art]')].find(c=>c.dataset.ps03RecentArt===x.id);if(!el)continue;const box=el.parentElement.getBoundingClientRect(),edge=Math.min(768,Math.max(256,Math.ceil(Math.max(box.width,box.height)*Math.min(3,devicePixelRatio||1)*1.2/128)*128)),key=x.id+'|'+x.updatedAt+'|'+edge;try{let a=ps03RecentCache.get(key);if(!a){const raw=await psDiskStore().read(x.id);if(!raw||!el.isConnected)continue;const doc=psUnpackProject(JSON.parse(raw)),p=doc.pages.find(p=>p.id===doc.activePageId)||doc.pages[0];a=await psRenderPage(p,{maxWidth:edge});ps03RecentCache.set(key,a);if(ps03RecentCache.size>12)ps03RecentCache.delete(ps03RecentCache.keys().next().value);}if(el.isConnected){el.width=a.width;el.height=a.height;el.getContext('2d').drawImage(a,0,0);el.dataset.psDrawn='true';}}catch{el.title='Миниатюра недоступна';}}}
async function qoPsEvent(el){
 if(el.dataset.ps04Menu){const id=el.dataset.ps04Menu,row=psRows().find(x=>x.id===id);if(!row)return;const fav=psBrowse.favorites.has(id),r=await qoPsModal(row.title,'<p>Шаблон · '+esc(row.category||'Моя библиотека')+'</p>',[['cancel','Закрыть'],['fav',fav?'Убрать из избранного':'В избранное'],['view','Посмотреть шаблон']]);if(r.id==='view')return ps03ShowDesign(id);if(r.id==='fav'){const star=el.closest('[data-ps-card]')?.querySelector('[data-ps-star]');if(star)return qoPsEvent(star);el.closest('[data-ps02-card]')?.querySelector('[data-ps02-star]')?.click();}return;}
 if(el.dataset.ps03Detail&&!el.dataset.psTemplate)return ps03ShowDesign(el.dataset.ps03Detail);
 if(el.hasAttribute('data-ps03-format'))return ps04CreatePreset(+el.dataset.ps03Format,el.dataset.ps03Name);
 if(el.dataset.psAct)return qoPsAct(el.dataset.psAct);
 if(el.dataset.psTemplate){if(!el.dataset.ps02Track&&typeof psLibTouch==='function')psLibTouch('template',el.dataset.psTemplate,psTemplateCatalog().find(x=>x.id===el.dataset.psTemplate)?.title||el.dataset.psTemplate);return ps03ShowDesign(el.dataset.psTemplate);}
if(el.dataset.psRecent){if(!(await ps02MayLeaveDocument()))return;if(!(await psOpenRecent(el.dataset.psRecent)))return;qoPsEnterEditor();render();qoPhotoFit();return;}if(el.dataset.psPage){psSwitchPage(el.dataset.psPage);return;}
if(el.dataset.psStar){const id=el.dataset.psStar,row=psRows().find(x=>x.id===id);const on=psLibStar('template',id,row?.title||id);el.setAttribute('aria-pressed',String(on));el.setAttribute('aria-label',(on?'Убрать из избранного: ':'В избранное: ')+(row?.title||id));psFilterTemplateGrid(app,psBrowse);return;}
if(el.dataset.psElement){const a=(typeof ps02MakeElement==='function'?ps02MakeElement:psMakeElement)(el.dataset.psElement,qoPhotoCanvasW,qoPhotoCanvasH);if(!a.length)return;if(qoPhotoStrokes.length+a.length>5000||qoPhotoStrokes.concat(a).reduce((sum,o)=>sum+o.points.length,0)>300000)return status('Недостаточно места для этого элемента',true);qoPhotoSnapshot();const group=a.length>1?'g-'+psGuid():null;for(const x of a){x.id=qoPhotoId();if(group)x.groupId=group;}qoPhotoStrokes.push(...a);qoPhotoSetSelection(a.map(x=>x.id));qoPhotoTool='select';qoPhotoRefresh();return;}
if(el.dataset.psPalette){const scope=document.querySelector('#ps-style-scope')?.value==='selection',ids=scope?qoPhotoSelection().filter(x=>!x.locked).map(x=>x.id):qoPhotoStrokes.filter(x=>!x.locked).map(x=>x.id);if(scope&&!ids.length)return status('Сначала выделите слои');const pal=qoPsPalettes().find(p=>p.id===el.dataset.psPalette);if(!pal)return;const a=psApplyPalette(qoPhotoStrokes,pal,ids);psChangePages(d=>{const pp=d.pages.find(p=>p.id===d.activePageId);pp.strokes=a;if(!scope){pp.bg=pal.paper;delete pp.backgroundStyle;pp.transparent=false;}});return;}
if(el.dataset.psBackground){const spec=psBackdrop(el.dataset.psBackground);if(spec.photoKey)spec.photoSrc=psStudioImage(spec.photoKey);psChangePages(d=>{const p=d.pages.find(x=>x.id===d.activePageId);p.backgroundStyle=spec;p.transparent=spec.kind==='transparent';if(spec.base)p.bg=spec.base;});return;}}
app.addEventListener('click',e=>{if(page!=='photo')return;const t=e.target.closest('[data-ps04-menu],[data-ps03-detail],[data-ps03-format],[data-ps-act],[data-ps-template],[data-ps-star],[data-ps-recent],[data-ps-page],[data-ps-element],[data-ps-palette],[data-ps-background]');if(!t||t.disabled)return;qoPsEvent(t).catch(err=>status(err.message,true));});
app.addEventListener('input',e=>{if(e.target.hasAttribute('data-ps-query')){psBrowse.query=e.target.value;psFilterTemplateGrid(app,psBrowse);}});
app.addEventListener('change',e=>{const t=e.target;if(t.hasAttribute('data-ps-category')){psBrowse.cat=t.value;psFilterTemplateGrid(app,psBrowse);}if(t.id==='ps-replace-image'&&t.files[0]){const k=psImageTicket;psImageTicket=null;qoPsReplace(t.files[0],k).catch(err=>status(err.message,true));}});
app.addEventListener('dragover',e=>{if(page==='photo'&&e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
app.addEventListener('drop',e=>{if(page!=='photo'||!e.dataTransfer.files?.length)return;e.preventDefault();e.stopImmediatePropagation();const file=e.dataTransfer.files[0];if(file.name.toLowerCase().endsWith('.qstudio')){qoPhotoFileLoad(file).catch(err=>status(err.message,true));return;}const o=e.target.id==='qo-photo-canvas'?qoPhotoHit(qoPhotoCoords(e)):null,k=qoPsTicket(o);(psGalleryOpen?qoPsOpenImageFile(file):k?qoPsReplace(file,k):qoPsAddFile(file)).catch(err=>status(err.message,true));},true);
window.addEventListener('paste',e=>{if(page!=='photo'||e.target?.closest?.('input,textarea,[contenteditable=true]'))return;const f=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile();if(!f)return;e.preventDefault();(psGalleryOpen?qoPsOpenImageFile(f):qoPsAddFile(f)).catch(err=>status(err.message,true));});
app.addEventListener('wheel',e=>{if(page!=='photo'||!(e.ctrlKey||e.metaKey)||!e.target.closest?.('#qs-stage'))return;e.preventDefault();e.stopImmediatePropagation();qoPhotoZoomTo(qoPhotoZoom*Math.exp(-Math.sign(e.deltaY)*.12),{x:e.clientX,y:e.clientY});},{capture:true,passive:false});
window.addEventListener('keydown',e=>{if(page==='photo'&&document.getElementById('qs-stage'))ps02Shortcut(e,qoStudioToggleRulers);},true);

const psThumbCache=new Map(),psThumbQueue=[];let psThumbBusy=0,ps04ThumbTimer;window.addEventListener('resize',()=>{clearTimeout(ps04ThumbTimer);ps04ThumbTimer=setTimeout(()=>{if(page!=='photo')return;for(const c of app.querySelectorAll('.ps04-home [data-ps-preview][data-ps-drawn]')){const r=c.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight&&Math.max(r.width,r.height)*Math.min(3,devicePixelRatio||1)>Number(c.dataset.psRaster||0)*1.06){delete c.dataset.psQueued;qoPsQueue(c);}}},140);});
function qoPsQueue(canvas){if(canvas.dataset.psQueued)return;canvas.dataset.psQueued='1';psThumbQueue.push(canvas);qoPsThumbPump();}
async function qoPsThumbPump(){if(psThumbBusy>=2)return;const c=psThumbQueue.shift();if(!c)return;if(!c.isConnected){queueMicrotask(qoPsThumbPump);return;}psThumbBusy++;try{const id=c.dataset.psPreview,thumb=c.dataset.psPageThumb;if(!id&&!thumb)return;const frame=c.parentElement?.getBoundingClientRect(),display=frame?Math.max(frame.width,frame.height):300;const wide=thumb?68:Math.min(1536,Math.max(300,Math.ceil(display*Math.min(3,Math.max(1,window.devicePixelRatio||1))*1.2/128)*128));const cacheKey=id+'|'+wide;let art=id?psThumbCache.get(cacheKey):null;if(!art){const p=id?await qoPsSource(id):psProjectPages().find(x=>x.id===thumb);if(!p)return;art=await psRenderPage(p,{maxWidth:thumb?68:wide});if(id){psThumbCache.set(cacheKey,art);if(psThumbCache.size>76)psThumbCache.delete(psThumbCache.keys().next().value);}}if(c.isConnected){c.width=art.width;c.height=art.height;c.getContext('2d').drawImage(art,0,0);c.dataset.psDrawn='true';c.dataset.psRaster=String(wide);}}catch(err){c.title='Предпросмотр недоступен: '+err.message;}finally{psThumbBusy--;queueMicrotask(qoPsThumbPump);}}
function qoPsAfterRender(){if(page!=='photo')return;if(typeof ps02After==='function')queueMicrotask(ps02After);psFilterTemplateGrid(app,psBrowse);if(!psReadShelf){psReadShelf=true;psLibBoot();}
const rec=app.querySelector('[data-ps-recent-list]');if(rec){psRecentProjects().then(rows=>{if(!rec.isConnected)return;const safe=rows||[];rec.innerHTML=safe.map(x=>'<button type="button" class="ps-recent" data-qo-command="launch" data-ps-recent="'+esc(x.id)+'" data-ps-search="'+esc([x.name,x.pageName,x.width+' × '+x.height].filter(Boolean).join(' '))+'" aria-label="Открыть проект: '+esc(x.name)+'" title="'+esc(x.name)+'"><span class="ps04-recent-art"><canvas data-ps03-recent-art="'+esc(x.id)+'" aria-hidden="true"></canvas></span><strong class="ps04-recent-title">'+esc(x.name)+'</strong></button>').join('');rec.dataset.ready='true';psFilterTemplateGrid(app,psBrowse);ps04WatchRecentArt(rec,safe);}).catch(()=>{if(rec.isConnected){rec.dataset.error='true';rec.textContent='Локальная библиотека недоступна. Открой файл QSTUDIO.';psFilterTemplateGrid(app,psBrowse);}});}
if(psIO)psIO.disconnect();const nodes=app.querySelectorAll('canvas[data-ps-preview],canvas[data-ps-page-thumb]');if('IntersectionObserver'in window){psIO=new IntersectionObserver(entries=>{for(const r of entries){if(r.isIntersecting&&r.target.isConnected){psIO.unobserve(r.target);qoPsQueue(r.target);}}},{rootMargin:'60px'});for(const n of nodes)if(!n.dataset.psQueued)psIO.observe(n);}else for(const n of nodes)qoPsQueue(n);
for(const c of app.querySelectorAll('canvas[data-ps-bg-thumb]')){
 const spec=psBackdrop(c.dataset.psBgThumb),paint=img=>{if(c.isConnected)psPaintBackdrop(c.getContext('2d'),spec,c.width,c.height,img);};
 try{paint(null);if(spec.photoKey){const src=psStudioImage(spec.photoKey);if(src){const img=new Image();img.onload=()=>paint(img);img.src=src;}}}catch{}
}
}

function qoPhotoPage(ui=qoPhotoPage.views){
 const gallery=ui?.gallery();if(gallery)return gallery;
 if(globalThis.qoLayoutPrefs&&!qoPhotoLayoutLoaded){qoStudioReadLayout();if(innerWidth<=1100){qoPhotoLeftOpen=false;qoPhotoRightOpen=false;}qoPhotoLayoutLoaded=true;}
 const history=qoWorkGroup('История',qoPhotoButton('undo','undo','Отменить',!qoPhotoHistory.length?'disabled':'')+qoPhotoButton('redo','redo','Повторить',!qoPhotoRedo.length?'disabled':''));
 const navigation=qoWorkGroup('Панели',qoPhotoButton('toggle-left','panel-left','Левая панель','aria-controls="qs-sidebar" aria-expanded="'+qoPhotoLeftOpen+'"')+qoPhotoButton('toggle-right','sliders-horizontal','Свойства','aria-controls="qs-inspector" aria-expanded="'+qoPhotoRightOpen+'"'));
 const selection=qoWorkGroup('Выделение',qoPhotoButton('select-tool','mouse-pointer','Выделение','aria-pressed="'+(qoPhotoTool==='select')+'"')+qoPhotoButton('hand-tool','hand','Перемещение холста','aria-pressed="'+(qoPhotoTool==='hand')+'"'));
 const drawing=qoWorkGroup('Рисование',qoPhotoButton('brush-tool','brush','Кисть','aria-pressed="'+(qoPhotoTool==='brush')+'"')+qoPhotoButton('picker-start','pipette','Пипетка'));
 const insert=qoWorkGroup('Вставка',qoPhotoButton('add-text','type','Текст')+qoPhotoButton('insert-image','image','Изображение'));
 const file=qoWorkGroup('Проект',qoWorkButton('photo-load','Открыть фото или QSTUDIO','folder-open','','named-command')+qoWorkButton('photo-export-project','Сохранить QSTUDIO','save','','named-primary')+qoWorkButton('save-as','Сохранить как','save','','named-command'));
 const output=qoWorkGroup('Экспорт',qoWorkButton('photo-export','Скачать PNG','download','','named-command'));
 return `<main class="qo-photo-workspace qs-studio ${qoPhotoLeftOpen?'qs-left-open':''} ${qoPhotoRightOpen?'qs-right-open':''}" data-ps-clean="${ui?.focus??false}" aria-label="Quantum Studio">
 ${ui?.top()??''}${ui?.compact?'':`<div class="qo-office-toolbar qs-office-toolbar qs-studio-hide">
 ${qoWorkTabBar('photo',[['home','Главная'],['file','Файл']])}
 <div class="qo-work-ribbon" role="toolbar" aria-label="Инструменты Студии">
 ${qoWorkPanel('photo','home',history+navigation+selection+drawing+insert)}
 ${qoWorkPanel('photo','file',file+output+'<span class="qs-saved-indicator qs-ribbon-save">'+(qoPhotoDraftSaved?'Черновик в браузере':'Не записан в браузер')+'</span>')}
 </div></div>`}
 ${qoPhotoCropBar()}${qoPhotoPickerBar()}<section class="qs-editor-layout"><nav class="qs-nav" data-qo-command-group="toolbar" aria-label="Разделы редактора">
 ${typeof ps02Rail==='function'?ps02Rail():`${qoPhotoSideButton('science','chart-line','Чертёж')}${qoPhotoSideButton('templates','layout-template','Шаблоны')}${qoPhotoSideButton('elements','shapes','Элементы')}${qoPhotoSideButton('text','type','Текст')}${qoPhotoSideButton('uploads','upload','Загрузки')}${qoPhotoSideButton('photos','image','Фото')}${qoPhotoSideButton('drawing','brush','Рисование')}${qoPhotoSideButton('layers','layers','Слои')}${qoPhotoSideButton('background','image','Фоны')}${qoPhotoSideButton('styles','palette','Стили')}`}</nav>
 ${qoPhotoSidebarHTML()}
 <div class="qs-center" data-proof-background="${Boolean(qoPhotoImageSrc)||qoPhotoStrokes.some(o=>o.tool==='image')}">${qoPhotoContextHTML()}<div class="ps02-viewport" data-rulers="false"><div class="ps02-ruler-corner" aria-hidden="true"></div><div class="qs-ruler qs-ruler-x" data-qs-ruler="x" aria-hidden="true"></div><div class="qs-ruler qs-ruler-y" data-qs-ruler="y" aria-hidden="true"></div><div class="qs-canvas-stage" id="qs-stage" tabindex="0" role="region" aria-label="Рабочая область холста"><div class="ps02-plane"><div class="qs-stage-inner" data-view-grid="${qoPhotoScreenGrid}" style="--qs-grid:${25*qoPhotoZoom}px"><canvas id="qo-photo-canvas" tabindex="0" width="${qoPhotoCanvasW}" height="${qoPhotoCanvasH}" aria-label="Холст редактора дизайна"></canvas><div class="ps-safe-guide" style="${ui?.guideStyle()??''}" aria-hidden="true" ${ui?.showSafe?'':'hidden'}></div></div></div></div></div>
 <footer class="qs-bottom">${ui?.pages()??''}<div class="qs-document-size">${qoPhotoCanvasW} × ${qoPhotoCanvasH} px · ${qoPhotoStrokes.length} слоёв</div><div class="qs-zoom">${ui?.viewportCommands()??''}<button type="button" class="qs-ruler-toggle" data-qo-command="tool" data-action="photo-rulers" aria-pressed="false" aria-keyshortcuts="Shift+R" title="Координатные линейки в пикселях (Shift+R). Только на экране." aria-label="Координатные линейки в пикселях"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" width="16" height="16" aria-hidden="true"><path d="M3 6h18v12H3zM7 6v6m4-6v4m4-4v6m3-6v4"/></svg><span>Линейки</span></button><button type="button" class="qs-grid-toggle" data-qo-command="tool" aria-pressed="${qoPhotoScreenGrid}" data-action="photo-screen-grid" title="Сетка 25 пикселей. Только на экране." aria-label="Сетка холста, 25 пикселей">${qoWorkIcon('grid-2x2')}<span>Сетка</span></button><button type="button" data-qo-command="tool" data-action="photo-zoom-out" title="Уменьшить" aria-label="Уменьшить масштаб">${qoWorkIcon('zoom-out',16)}</button><input id="qs-zoom" aria-label="Масштаб холста, проценты" type="range" min="10" max="200" step="5" value="${Math.round(qoPhotoZoom*100)}"><button type="button" data-qo-command="tool" data-action="photo-zoom-in" title="Увеличить" aria-label="Увеличить масштаб">${qoWorkIcon('zoom-in',16)}</button><span id="qs-zoom-label">${Math.round(qoPhotoZoom*100)}%</span><button data-action="photo-fit" class="qs-fit" title="Вписать лист. На узком экране закрывает выдвижные панели.">Вписать</button></div></footer></div>
 ${qoPhotoInspectorHTML()}</section>
 <input type="file" id="qo-photo-file" hidden accept="image/png,image/jpeg,image/webp,.qstudio,application/json">
 <input type="file" id="qs-image-file" hidden accept="image/png,image/jpeg,image/webp"><input type="file" id="ps-replace-image" hidden accept="image/png,image/jpeg,image/webp">
 </main>`;}
function qoPhotoState(previous){if(typeof psSessionDoc!=='undefined'&&psSessionDoc)return psSnapshotDocument(psLiveDocumentView(),previous);return {...(!qoPhotoHasBackgroundOpacity&&qoPhotoBackgroundOpacity===1?{}:{backgroundOpacity:qoPhotoBackgroundOpacity}),version:1,name:qoPhotoFile,width:qoPhotoCanvasW,height:qoPhotoCanvasH,bg:qoPhotoBG,transparent:qoPhotoTransparent,strokes:previous?qoPhotoHistoryStrokes(qoPhotoStrokes,previous.strokes):structuredClone(qoPhotoStrokes),adjust:{...qoPhotoAdjust},imageSrc:qoPhotoImageSrc};}
function qoPhotoSnapshot(){qoPhotoHistory.push(qoPhotoState(qoPhotoHistory.at(-1)));if(qoPhotoHistory.length>35)qoPhotoHistory.shift();qoPhotoRedo=[];}
function qoPhotoLoadImageSrc(src){qoPhotoImageSrc=src||'';qoPhotoImage=null;if(src){const img=new Image();img.onload=()=>{if(qoPhotoImageSrc===src){qoPhotoImage=img;qoPhotoRender();}};img.src=src;}}
function qoPhotoApplyState(v){if(v?.version===2)return psApplySession(v);if(typeof psSessionDoc!=='undefined'&&!psApplyingPage){psSessionDoc=null;psStatusMessage='';++psOpenEpoch;++psRevision;}v=validateStudioProject(v);qoPhotoCompare=false;qoPhotoStrokes=v.strokes||[];qoPhotoCanvasW=v.width||1100;qoPhotoCanvasH=v.height||650;qoPhotoBG=v.bg||'#ffffff';qoPhotoBackgroundOpacity=v.backgroundOpacity??1;qoPhotoHasBackgroundOpacity=Object.hasOwn(v,'backgroundOpacity');qoPhotoTransparent=!!v.transparent;qoPhotoAdjust=v.adjust||{brightness:100,contrast:100,saturation:100};qoPhotoFile=v.name||'Без названия';qoPhotoSelectedId=null;qoPhotoSelectedIds.clear();qoPhotoCounter=Math.max(qoPhotoCounter,...qoPhotoStrokes.map(o=>Number((o.id||'').split('-')[1])||0))+1;qoPhotoLoadImageSrc(v.imageSrc||'');qoPhotoPruneImages(qoPhotoImages,qoPhotoStrokes,v.imageSrc);}
function qoPhotoPersist(){if(typeof psSessionDoc!=='undefined'&&psSessionDoc)return psEnqueueDraft();if(typeof psOpenEpoch!=='undefined')++psOpenEpoch;let legacy;try{legacy=qoPhotoState();const raw=JSON.stringify(legacy);if(raw.length>2000000&&typeof psPromoteLegacyDraft==='function')return psPromoteLegacyDraft(legacy);localStorage.setItem(qoPhotoStorageKey,raw);qoPhotoDraftSaved=true;}catch{if(legacy&&typeof psPromoteLegacyDraft==='function'){try{return psPromoteLegacyDraft(legacy);}catch{}}qoPhotoDraftSaved=false;}const indicator=document.querySelector('.qs-saved-indicator');if(indicator)indicator.textContent=qoNativeDesktop&&globalThis.qoDraftStatus?(globalThis.qoDraftStatusSummary?.()||globalThis.qoDraftStatus()):qoPhotoDraftSaved?'Черновик в браузере':'Не записан в браузер';updateSaveIndicator();}
function qoPhotoObject(){return qoPhotoStrokes.find(o=>o.id===qoPhotoSelectedId)||null;}
function qoPhotoBounds(o){const a=o.points?.[0]||[0,0],last=o.points?.at(-1)||a;
 if(o.tool==='text')return qoPhotoTextBounds(o);
 if(o.tool==='image')return {x:a[0],y:a[1],w:o.w||200,h:o.h||150};
 const pts=o.points||[a];const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);const pad=o.psShape?0:o.tool==='brush'||o.tool==='line'?o.size/2:0;
 return {x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,w:Math.max(1,Math.max(...xs)-Math.min(...xs)+pad*2),h:Math.max(1,Math.max(...ys)-Math.min(...ys)+pad*2)};
}
function qoPhotoDrawObject(ctx,o,overlay=false){if(o.hidden)return;const pts=o.points||[],a=pts[0];if(!a)return;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,o.opacity??1));if(o.rotation){const b=qoPhotoBounds(o);ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(Number(o.rotation)*Math.PI/180);ctx.translate(-b.x-b.w/2,-b.y-b.h/2);}ctx.lineWidth=Math.max(1,o.size||4);ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=o.color||'#137f5d';ctx.fillStyle=o.color||'#137f5d';
 if(o.psShape&&typeof ps03DrawShape==='function'){ps03DrawShape(ctx,o);}
 else if(o.tool==='text'){qoPhotoDrawText(ctx,o);}
 else if(o.tool==='image'){let img=qoPhotoImages.get(o.src);if(!img&&o.src){img=new Image();img.onload=()=>qoPhotoRender();img.src=o.src;qoPhotoImages.set(o.src,img);}if(img?.complete&&img.naturalWidth)qoPhotoDrawImage(ctx,o,img,overlay);}
 else if(o.tool==='triangle'){const b=qoPhotoBounds(o);ctx.beginPath();ctx.moveTo(b.x+b.w/2,b.y);ctx.lineTo(b.x+b.w,b.y+b.h);ctx.lineTo(b.x,b.y+b.h);ctx.closePath();o.fill?ctx.fill():ctx.stroke();}
 else if(o.tool==='rect'){const b=pts.at(-1);if(b){const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),w=Math.abs(b[0]-a[0]),h=Math.abs(b[1]-a[1]);o.fill?ctx.fillRect(x,y,w,h):ctx.strokeRect(x,y,w,h);}}
 else if(o.tool==='ellipse'){const b=pts.at(-1);if(b){const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,rx=Math.abs(a[0]-b[0])/2,ry=Math.abs(a[1]-b[1])/2;if(rx&&ry){ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);o.fill?ctx.fill():ctx.stroke();}}}
 else{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(pts.length===1)ctx.lineTo(a[0]+.1,a[1]+.1);ctx.stroke();}ctx.restore();}
function qoPhotoPaint(ctx,overlay=false){qoPsPaintPageContent(ctx,psLivePage(),overlay,qoPhotoImage);if(qoPhotoActiveStroke)qoPhotoDrawObject(ctx,qoPhotoActiveStroke);
 if(overlay){const selected=qoPhotoSelection();if(qoCropSession)qoPhotoDrawCropOverlay(ctx);else if(selected.length)qoPhotoDrawHandles(ctx,selected);qoPhotoDrawGuides(ctx);if(qoPhotoMarquee){const a=qoPhotoMarquee.start,p=qoPhotoMarquee.end;ctx.save();ctx.setLineDash([5,5]);const uiAccent=getComputedStyle(document.documentElement).getPropertyValue('--qo-paper-accent').trim();ctx.fillStyle=uiAccent;ctx.strokeStyle=uiAccent;ctx.globalAlpha=.13;ctx.fillRect(Math.min(a[0],p[0]),Math.min(a[1],p[1]),Math.abs(a[0]-p[0]),Math.abs(a[1]-p[1]));ctx.globalAlpha=1;ctx.strokeRect(Math.min(a[0],p[0]),Math.min(a[1],p[1]),Math.abs(a[0]-p[0]),Math.abs(a[1]-p[1]));ctx.restore();}}
}
function qoPhotoRender(){const canvas=document.getElementById('qo-photo-canvas');if(!canvas)return;canvas.parentElement?.style.setProperty('--qs-grid',25*qoPhotoZoom+'px');if(canvas.width!==qoPhotoCanvasW)canvas.width=qoPhotoCanvasW;if(canvas.height!==qoPhotoCanvasH)canvas.height=qoPhotoCanvasH;canvas.style.cursor=qoPhotoTool==='hand'?'grab':qoPhotoTool==='select'?'default':'crosshair';canvas.style.width=(qoPhotoCanvasW*qoPhotoZoom)+'px';canvas.style.height=(qoPhotoCanvasH*qoPhotoZoom)+'px';qoStudioViewRulers(canvas.parentElement,qoPhotoCanvasW,qoPhotoCanvasH,qoPhotoZoom);const ctx=canvas.getContext('2d');if(ctx)qoPhotoPaint(ctx,true);}
function qoPhotoCoords(e){const c=document.getElementById('qo-photo-canvas'),r=c.getBoundingClientRect();return [Math.max(0,Math.min(qoPhotoCanvasW,(e.clientX-r.left)*qoPhotoCanvasW/r.width)),Math.max(0,Math.min(qoPhotoCanvasH,(e.clientY-r.top)*qoPhotoCanvasH/r.height))];}
function qoPhotoHit(pos){for(let i=qoPhotoStrokes.length-1;i>=0;i--){if(qoPhotoStrokes[i].hidden)continue;const obj=qoPhotoStrokes[i],b=qoPhotoBounds(obj);const local=rotatePoint(pos,[b.x+b.w/2,b.y+b.h/2],-(obj.rotation||0)),margin=Math.max(9,qoPhotoStrokes[i].size/2||5);if(local[0]>=b.x-margin&&local[0]<=b.x+b.w+margin&&local[1]>=b.y-margin&&local[1]<=b.y+b.h+margin)return qoPhotoStrokes[i];}return null;}
function qoPhotoMove(o,dx,dy){o.points.forEach(p=>{p[0]+=dx;p[1]+=dy;});}
function qoPhotoResizeObject(o,w,h){w=Math.max(8,w);h=Math.max(8,h);const b=qoPhotoBounds(o);if(o.tool==='image'){o.w=w;o.h=h;}else if(o.tool==='text'){o.textBox={width:Math.min(4096,w),height:Math.min(10000,h)};}else{const fx=w/Math.max(1,b.w),fy=h/Math.max(1,b.h);o.points.forEach(p=>{p[0]=b.x+(p[0]-b.x)*fx;p[1]=b.y+(p[1]-b.y)*fy;});}}
function qoPhotoRefresh(){qoPhotoPruneImages(qoPhotoImages,qoPhotoStrokes,qoPhotoImageSrc);if(!qoPhotoSelectedId)qoPhotoSelectedIds.clear();else if(!qoPhotoSelectedIds.has(qoPhotoSelectedId)){qoPhotoSelectedIds.clear();qoPhotoSelectedIds.add(qoPhotoSelectedId);}render();qoPhotoPersist();}
function qoPhotoAdd(tool,options={}){if(!['brush','select'].includes(tool))qoPhotoSnapshot();const mid=[qoPhotoCanvasW/2,qoPhotoCanvasH/2];let o={id:qoPhotoId(),tool,color:qoPhotoColor,opacity:qoPhotoBrushOpacity,size:tool==='text'?options.size||42:Math.max(2,qoPhotoSize),fill:false,points:[[mid[0]-100,mid[1]-70],[mid[0]+100,mid[1]+70]]};
 if(tool==='text')o={...o,points:[[mid[0]-180,mid[1]]],text:options.text||'Ваш текст',bold:options.size>=60,textBox:{width:Math.min(360,qoPhotoCanvasW),height:80}};
 if(tool==='line')o.points=[[mid[0]-110,mid[1]],[mid[0]+110,mid[1]]];
 if(tool==='brush'){qoPhotoTool='brush';qoPhotoSidebar='elements';qoPhotoSelectedId=null;qoPhotoRefresh();return;}
 if(tool==='select'){qoPhotoTool='select';qoPhotoRefresh();return;}
 qoPhotoStrokes.push(o);qoPhotoSetSelection([o.id]);qoPhotoTool='select';qoPhotoRefresh();}
function qoPhotoChangeSize(w,h){w=Math.round(Number(w));h=Math.round(Number(h));if(!Number.isFinite(w)||!Number.isFinite(h)||w<64||h<64||w>4096||h>4096){status('Размер: от 64 до 4096 px',true);return;}if(typeof psSessionDoc!=='undefined'&&psSessionDoc){psChangePages(d=>{const p=d.pages.find(x=>x.id===d.activePageId);p.width=w;p.height=h;p.unit='px';for(const k of ['physical','physicalWidthMM','physicalHeightMM','exportWidth','exportHeight'])delete p[k];});qoPhotoFit();return;}qoPhotoSnapshot();qoPhotoCanvasW=w;qoPhotoCanvasH=h;qoPhotoSelectedId=null;qoPhotoRefresh();qoPhotoFit();}
function qoPhotoFit(revealArtwork=false){
 const stage=document.getElementById('qs-stage');if(!stage)return;
 // A deliberate Fit on a compact screen reveals the whole sheet; drawers are view-only.
 if(revealArtwork&&globalThis.innerWidth<=1100&&(qoPhotoLeftOpen||qoPhotoRightOpen)){qoPhotoLeftOpen=false;qoPhotoRightOpen=false;qoPhotoSyncPanels(false,false);}
 const css=getComputedStyle(stage),gutter=parseFloat(css.getPropertyValue?.('--ps02-fit-gutter'))||0;
 qoPhotoFit.active=true;const area=typeof ps04FitArea==='function'?ps04FitArea(stage):null;if(area)stage.dataset.ps04Fit=area.key;
 const spaceW=(area?.width??stage.clientWidth)-(parseFloat(css.paddingLeft)||0)-(parseFloat(css.paddingRight)||0)-2*gutter-2;
 const spaceH=stage.clientHeight-(parseFloat(css.paddingTop)||0)-(parseFloat(css.paddingBottom)||0)-2*gutter-2;
 qoPhotoZoom=Math.min(1.5,Math.max(.01,Math.min(spaceW/qoPhotoCanvasW,spaceH/qoPhotoCanvasH)));qoPhotoRender();
 if(stage.querySelector?.('.ps02-plane'))ps02PlaceAnchor(stage,{u:.5,v:.5},area?.point);
 const r=document.getElementById('qs-zoom');if(r)r.value=Math.round(qoPhotoZoom*100);const l=document.getElementById('qs-zoom-label');if(l)l.textContent=Math.round(qoPhotoZoom*100)+'%';
}
function qoPhotoZoomTo(value,point=null,anchor=null){
 const stage=document.getElementById('qs-stage'),a=anchor||ps02Anchor(stage,point);
 const n=Number(value);if(!Number.isFinite(n))return;qoPhotoFit.active=false;qoPhotoZoom=Math.max(.1,Math.min(2,n));
 qoPhotoRender();if(a)ps02PlaceAnchor(stage,a,point);
 const r=document.getElementById('qs-zoom');if(r)r.value=Math.round(qoPhotoZoom*100);const l=document.getElementById('qs-zoom-label');if(l)l.textContent=Math.round(qoPhotoZoom*100)+'%';
}
function qoPhotoFileDownload(name,content,type){return download(name,content,type);}
async function qoPhotoExport(){try{await qoPsExportRun('png');}catch(error){status(error.message,true);}}
async function qoPhotoExportProject(asNew=false){try{
 const filename=asNew&&!qoNativeDesktop?prompt('Сохранить QSTUDIO как',qoPhotoFile):qoPhotoFile;
 if(!filename?.trim())return;qoPhotoCancelCrop();const model=qoPhotoState();const data=model.version===2?psEncodeProject(model):JSON.stringify(validateStudioProject(model));if(new Blob([data]).size>PS_PROJECT_LIMIT)throw Error('Проект больше 64 МиБ');await qoPhotoFileDownload(safeFile(filename.replace(/\.[^.]+$/,''))+'.qstudio',data,'application/json');}catch(error){status(error.message,true);}}
async function qoPhotoReadImage(file){if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8_000_000)throw Error('Изображение: PNG, JPEG или WebP до 8 МБ');return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Ошибка чтения файла'));r.readAsDataURL(file);});}
async function qoPhotoFileLoad(file){
 if(!file.name.toLowerCase().endsWith('.qstudio')){
  if(typeof qoPsOpenImageFile==='function')return qoPsOpenImageFile(file);
  const src=await qoPhotoReadImage(file);await psDecodeImageSource(src);qoPhotoSnapshot();qoPhotoLoadImageSrc(src);qoPhotoFile=file.name;qoPhotoAdjust={brightness:100,contrast:100,saturation:100};qoPhotoSelectedId=null;qoPhotoRefresh();return;
 }
 const ticket=++psOpenEpoch;const doc=await psReadProjectFile(file);
 if(ticket!==psOpenEpoch)throw Error('Проект изменился во время открытия файла; открытие отменено');
 const missing=typeof psTypeLoadFor==='function'?await psTypeLoadFor(doc.pages.flatMap(p=>p.strokes)):[];
 if(ticket!==psOpenEpoch)throw Error('Проект изменился во время загрузки шрифтов; открытие отменено');
 if(missing.length&&typeof psTypeConfirmMissing==='function'&&!(await psTypeConfirmMissing(missing)))return;
 if(ticket!==psOpenEpoch)throw Error('Проект изменился во время выбора замены.');
 if(typeof ps02MayLeaveDocument==='function'&&!(await ps02MayLeaveDocument()))return;
 if(typeof qoPsEnterEditor==='function')qoPsEnterEditor();qoPhotoHistory=[];qoPhotoRedo=[];qoPhotoLayerFilter='';qoPhotoTool='select';
 if(typeof ps02ResetDock==='function')ps02ResetDock();qoPhotoOpenSections.clear();qoPhotoOpenSections.add('basic');
 if(doc.psLegacySource){qoPhotoApplyState(doc.psLegacySource);qoPhotoRefresh();}else psSetProject(psForkDocument(doc),{record:false});qoPhotoFit();
 if(missing?.length)status('Недоступны шрифты: '+missing.join(', ')+'. Подключите исходные файлы или выберите замену.',true);
}
async function qoPhotoInsertImage(file){return qoPsAddFile(file);}
try{const saved=JSON.parse(localStorage.getItem(qoPhotoStorageKey)||'null');if(saved?.version===1&&Array.isArray(saved.strokes))qoPhotoApplyState(saved);else if(saved?.version===2){if(saved.psDraftPointer)void psRestoreDraftPointer(saved.psDraftPointer);else if(saved.pages&&saved.resources)psApplySession(saved);}}catch{}

// TASK095: transforms, non-destructive image layers and text editing.
function qoPhotoVisualBounds(o){const b=qoPhotoBounds(o),c=[b.x+b.w/2,b.y+b.h/2],p=[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]].map(p=>rotatePoint(p,c,o.rotation||0));return {x:Math.min(...p.map(p=>p[0])),y:Math.min(...p.map(p=>p[1])),w:Math.max(...p.map(p=>p[0]))-Math.min(...p.map(p=>p[0])),h:Math.max(...p.map(p=>p[1]))-Math.min(...p.map(p=>p[1]))};}
function qoPhotoHandles(o){const b=qoPhotoBounds(o),c=[b.x+b.w/2,b.y+b.h/2];return [[b.x,b.y,'nw'],[b.x+b.w,b.y,'ne'],[b.x+b.w,b.y+b.h,'se'],[b.x,b.y+b.h,'sw'],[b.x+b.w/2,b.y-28/qoPhotoZoom,'rotate']].map(([x,y,key])=>({point:rotatePoint([x,y],c,o.rotation||0),key}));}
function qoPhotoDrawHandles(ctx,selected){ctx.save();ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--qo-paper-accent').trim()||'#19805c';ctx.lineWidth=1.5/qoPhotoZoom;if(selected.length===1){const o=selected[0],h=qoPhotoHandles(o);ctx.beginPath();h.slice(0,4).forEach((p,i)=>i?ctx.lineTo(...p.point):ctx.moveTo(...p.point));ctx.closePath();ctx.stroke();if(!o.locked){const b=qoPhotoBounds(o),top=rotatePoint([b.x+b.w/2,b.y],[b.x+b.w/2,b.y+b.h/2],o.rotation||0);ctx.beginPath();ctx.moveTo(...top);ctx.lineTo(...h[4].point);ctx.stroke();for(const {point:p,key} of h){const r=4/qoPhotoZoom;ctx.fillStyle='white';ctx.beginPath();key==='rotate'?ctx.arc(...p,r*1.3,0,Math.PI*2):ctx.rect(p[0]-r,p[1]-r,r*2,r*2);ctx.fill();ctx.stroke();}}}else{const b=qoPhotoSelectionBounds(selected);ctx.setLineDash([5/qoPhotoZoom,4/qoPhotoZoom]);ctx.strokeRect(b.x,b.y,b.w,b.h);}ctx.restore();}
function qoPhotoDrawGuides(ctx){ctx.save();ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--qo-guide').trim();ctx.lineWidth=1/qoPhotoZoom;ctx.setLineDash([4/qoPhotoZoom,3/qoPhotoZoom]);for(const g of qoPhotoGuides){const [axis,v]=g;if(axis.startsWith('gap-')){qoPsDrawGap(ctx,g);continue;}ctx.beginPath();if(axis==='x'){ctx.moveTo(v,0);ctx.lineTo(v,qoPhotoCanvasH);}else{ctx.moveTo(0,v);ctx.lineTo(qoPhotoCanvasW,v);}ctx.stroke();}if(qoPhotoDrag?.mode==='rotate'){ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--qo-paper-accent').trim();ctx.font=`${12/qoPhotoZoom}px sans-serif`;ctx.fillText(`${Math.round(qoPhotoObject()?.rotation||0)}°`,qoPhotoDrag.prev[0]+15/qoPhotoZoom,qoPhotoDrag.prev[1]);}ctx.restore();}
// TASK097: visual crop is a preview transaction; the source/model/history change only on Apply.
function qoPhotoCropBar(){if(!qoCropSession)return '';return `<div class="qs-crop-bar" role="region" aria-label="Визуальная обрезка"><strong>Обрезка</strong><label>Пропорции <select id="qs-crop-ratio" aria-label="Пропорции обрезки">${[['free','Свободно'],['1','1:1'],['.8','4:5'],['1.7777777777777777','16:9'],['.5625','9:16'],['1.5','3:2'],['original','Исходные']].map(([v,t])=>`<option value="${v}" ${qoCropSession.preset===v?'selected':''}>${t}</option>`).join('')}</select></label>${qoPhotoButton('crop-mode','move',qoCropSession.mode==='photo'?'Двигать рамку':'Двигать фото',`aria-pressed="${qoCropSession.mode==='photo'}"`)}${qoPhotoButton('crop-full','rotate-ccw','Весь исходник')}${qoWorkButton('photo-crop-commit','Применить','check','','named-primary')}${qoWorkButton('photo-crop-cancel','Отмена','x','','named-command')}<small>Enter — применить · Escape — отмена</small></div>`;}
function qoPhotoStartCrop(){const o=qoPhotoObject(),img=o&&qoPhotoImages.get(o.src);if(!o||o.tool!=='image'||o.locked||!img?.naturalWidth)return;const c=framePhotoCrop(o.crop||{x:0,y:0,w:1,h:1},o.frame),b=qoPhotoBounds(o),d={...c,x:o.flipX?1-c.x-c.w:c.x,y:o.flipY?1-c.y-c.h:c.y};qoCropSession={id:o.id,original:structuredClone(o),crop:d,full:{x:b.x-d.x*b.w/d.w,y:b.y-d.y*b.h/d.h,w:b.w/d.w,h:b.h/d.h},pivot:[b.x+b.w/2,b.y+b.h/2],rotation:o.rotation||0,ratio:0,preset:'free',mode:'frame',naturalRatio:img.naturalWidth/img.naturalHeight};qoCropSession.initial={crop:{...d},full:{...qoCropSession.full}};qoPhotoCompare=false;qoPhotoTool='select';render();}
function qoPhotoCancelCrop(refresh=true){if(!qoCropSession)return;qoCropSession=null;qoCropDrag=null;if(refresh&&page==='photo')render();}
function qoPhotoCommitCrop(){const d=qoCropSession,o=d&&qoPhotoStrokes.find(x=>x.id===d.id);if(!o||o.locked)return qoPhotoCancelCrop();if(['crop','full'].every(k=>Object.keys(d[k]).every(v=>Math.abs(d[k][v]-d.initial[k][v])<1e-8)))return qoPhotoCancelCrop();const c=d.crop,w=c.w*d.full.w,h=c.h*d.full.h,center=rotatePoint([d.full.x+(c.x+c.w/2)*d.full.w,d.full.y+(c.y+c.h/2)*d.full.h],d.pivot,d.rotation),next={...structuredClone(o),crop:{x:o.flipX?1-c.x-c.w:c.x,y:o.flipY?1-c.y-c.h:c.y,w:c.w,h:c.h},points:[[center[0]-w/2,center[1]-h/2]],w,h};delete next.frame;if(JSON.stringify(next)!==JSON.stringify(o)){qoPhotoSnapshot();delete o.frame;Object.assign(o,next);}qoCropSession=null;qoCropDrag=null;qoPhotoRefresh();}
function qoPhotoCropGeometry(){const d=qoCropSession;if(!d)return null;const c=d.crop,f=d.full,b={x:f.x+c.x*f.w,y:f.y+c.y*f.h,w:c.w*f.w,h:c.h*f.h};return {...b,handles:[['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]].map(([key,x,y])=>({key,point:rotatePoint([b.x+b.w*x,b.y+b.h*y],d.pivot,d.rotation)}))};}
function qoPhotoDrawCropOverlay(ctx){const d=qoCropSession,b=qoPhotoCropGeometry();if(!d||!b)return;const tokens=getComputedStyle(document.documentElement);ctx.save();ctx.translate(...d.pivot);ctx.rotate(d.rotation*Math.PI/180);ctx.translate(-d.pivot[0],-d.pivot[1]);ctx.fillStyle=tokens.getPropertyValue('--qo-crop-shade').trim();ctx.beginPath();ctx.rect(d.full.x,d.full.y,d.full.w,d.full.h);ctx.rect(b.x,b.y,b.w,b.h);ctx.fill('evenodd');ctx.lineWidth=3/qoPhotoZoom;ctx.strokeStyle=tokens.getPropertyValue('--qo-crop-shade').trim();ctx.strokeRect(b.x,b.y,b.w,b.h);ctx.strokeStyle=tokens.getPropertyValue('--qo-crop-line').trim();ctx.lineWidth=1/qoPhotoZoom;ctx.strokeRect(b.x,b.y,b.w,b.h);ctx.beginPath();for(const t of [1/3,2/3]){ctx.moveTo(b.x+b.w*t,b.y);ctx.lineTo(b.x+b.w*t,b.y+b.h);ctx.moveTo(b.x,b.y+b.h*t);ctx.lineTo(b.x+b.w,b.y+b.h*t);}ctx.stroke();ctx.restore();ctx.save();ctx.fillStyle=tokens.getPropertyValue('--qo-crop-line').trim();ctx.strokeStyle=tokens.getPropertyValue('--qo-paper-accent').trim();ctx.lineWidth=1.5/qoPhotoZoom;for(const h of b.handles){const r=4/qoPhotoZoom;ctx.fillRect(h.point[0]-r,h.point[1]-r,r*2,r*2);ctx.strokeRect(h.point[0]-r,h.point[1]-r,r*2,r*2);}ctx.restore();}
function qoPhotoCropLocal(e){const d=qoCropSession;return rotatePoint(qoPhotoCoords(e),d.pivot,-d.rotation);}
app.addEventListener('pointerdown',e=>{if(!qoCropSession||e.target.id!=='qo-photo-canvas'||e.button!==0)return;const d=qoCropSession,g=qoPhotoCropGeometry(),pos=qoPhotoCoords(e),local=qoPhotoCropLocal(e),hit=g.handles.find(h=>Math.hypot(h.point[0]-pos[0],h.point[1]-pos[1])<=11/qoPhotoZoom);if(hit||(local[0]>=g.x&&local[0]<=g.x+g.w&&local[1]>=g.y&&local[1]<=g.y+g.h)){qoCropDrag={handle:hit?.key,start:local,crop:{...d.crop},full:{...d.full}};e.target.setPointerCapture(e.pointerId);}e.preventDefault();e.stopImmediatePropagation();},true);
app.addEventListener('pointermove',e=>{if(!qoCropSession||e.target.id!=='qo-photo-canvas')return;if(qoCropDrag){const d=qoCropSession,t=qoCropDrag,p=qoPhotoCropLocal(e),dx=(p[0]-t.start[0])/t.full.w,dy=(p[1]-t.start[1])/t.full.h;if(t.handle)d.crop=resizePhotoCrop(t.crop,t.handle,[(p[0]-t.full.x)/t.full.w,(p[1]-t.full.y)/t.full.h],d.ratio);else if(d.mode==='photo'){d.crop=movePhotoCrop(t.crop,-dx,-dy);d.full.x=t.full.x+(t.crop.x-d.crop.x)*t.full.w;d.full.y=t.full.y+(t.crop.y-d.crop.y)*t.full.h;}else d.crop=movePhotoCrop(t.crop,dx,dy);qoPhotoRender();}e.stopImmediatePropagation();},true);
app.addEventListener('pointerup',e=>{if(!qoCropSession||e.target.id!=='qo-photo-canvas')return;qoCropDrag=null;e.stopImmediatePropagation();},true);
window.addEventListener('pointercancel',()=>{if(qoCropDrag){qoCropSession.crop=qoCropDrag.crop;qoCropSession.full=qoCropDrag.full;qoCropDrag=null;qoPhotoRender();}});
window.addEventListener('blur',()=>qoPhotoCancelCrop());
app.addEventListener('change',e=>{if(e.target.id!=='qs-crop-ratio'||!qoCropSession)return;const d=qoCropSession,value=e.target.value,ratio=value==='free'?0:(value==='original'?d.naturalRatio:Number(value))*d.full.h/d.full.w;try{d.crop=fitPhotoCrop(d.crop,ratio);d.ratio=ratio;d.preset=value;qoPhotoRender();}catch(error){e.target.value=d.preset;status(error.message,true);}},true);
app.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!qoCropSession||!action)return;if(action.startsWith('photo-crop-')){e.preventDefault();e.stopImmediatePropagation();if(action==='photo-crop-commit')qoPhotoCommitCrop();else if(action==='photo-crop-cancel')qoPhotoCancelCrop();else if(action==='photo-crop-mode'){qoCropSession.mode=qoCropSession.mode==='photo'?'frame':'photo';render();}else if(action==='photo-crop-full'){qoCropSession.crop={x:0,y:0,w:1,h:1};qoCropSession.ratio=0;qoCropSession.preset='free';render();}return;}qoPhotoCancelCrop();},true);
// A single selected-image preview may yield. Keep other layers exact during a
// repaint; export always uses its own exact synchronous path even mid-preview.
let qoPhotoPreview=null;
const qoPhotoRasterIDs=new WeakMap();let qoPhotoRasterID=0;
function qoPhotoRememberRaster(key,canvas){
 qoPhotoPixelCache.set(key,canvas);
 let pixels=0;for(const v of qoPhotoPixelCache.values())pixels+=v.width*v.height;
 while(qoPhotoPixelCache.size>1&&(pixels>20000000||qoPhotoPixelCache.size>6)){
  const k=qoPhotoPixelCache.keys().next().value,v=qoPhotoPixelCache.get(k);
  pixels-=v.width*v.height;qoPhotoPixelCache.delete(k);
 }
}
function qoPhotoRaster(o,img,c,w,h,screen=false){
 const interactive=screen&&o.id===qoPhotoSelectedId;
 if(!Object.entries(PHOTO_ADVANCED).some(([k,v])=>(o.adjust?.[k]??v)!==v)){
  if(interactive)qoPhotoPreview=null;return null;
 }
 if(!qoPhotoRasterIDs.has(img))qoPhotoRasterIDs.set(img,++qoPhotoRasterID);
 const scale=Math.min(1,4096/Math.max(w,h)),width=Math.max(1,Math.ceil(w*scale)),height=Math.max(1,Math.ceil(h*scale));
 const adjust=Object.fromEntries(Object.keys(PHOTO_ADVANCED).map(k=>[k,o.adjust?.[k]??PHOTO_ADVANCED[k]]));
 const key=JSON.stringify([qoPhotoRasterIDs.get(img),c,width,height,adjust]);
 if(qoPhotoPixelCache.has(key)){
  if(interactive&&qoPhotoPreview?.key!==key)qoPhotoPreview=null;
  return qoPhotoPixelCache.get(key);
 }
 function prepare(){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const x=canvas.getContext('2d',{willReadFrequently:true});x.drawImage(img,c.x*img.naturalWidth,c.y*img.naturalHeight,c.w*img.naturalWidth,c.h*img.naturalHeight,0,0,width,height);
  return {canvas,x,data:x.getImageData(0,0,width,height)};
 }
 if(interactive&&width*height>262144){
  if(qoPhotoPreview?.key===key)return null;
  const token={key};qoPhotoPreview=token;
  const current=()=>qoPhotoPreview===token&&qoPhotoSelectedId===o.id&&qoPhotoStrokes.includes(o)&&!!document.getElementById('qo-photo-canvas');
  setTimeout(async()=>{
   try{
    if(!current())return;const {canvas,x,data}=prepare();
    const rgba=await adjustPhotoPixelsAsync(data.data,width,height,adjust,{isCurrent:current});
    if(!rgba||!current())return;
    data.data.set(rgba);x.putImageData(data,0,0);qoPhotoRememberRaster(key,canvas);
    qoPhotoRender();
   }catch(error){if(current())status('Не удалось подготовить цветокоррекцию: '+error.message,true);}
   finally{if(qoPhotoPreview===token)qoPhotoPreview=null;}
  },0);
  return null;
 }
 const {canvas,x,data}=prepare();data.data.set(adjustPhotoPixels(data.data,width,height,adjust));
 x.putImageData(data,0,0);qoPhotoRememberRaster(key,canvas);return canvas;
}
function qoPhotoDrawPhotoPixels(ctx,o,img,c,x,y,w,h,screen=false){const selected=o.id===qoPhotoSelectedId,compare=screen&&qoPhotoCompare&&selected;if(psDrawPhotoLayer(ctx,o,img,c,x,y,w,h,screen,selected,compare))return;ctx.filter=compare?'none':photoFilter(o.adjust);const raster=compare?null:qoPhotoRaster(o,img,c,w,h,screen);if(raster)ctx.drawImage(raster,x,y,w,h);else ctx.drawImage(img,c.x*img.naturalWidth,c.y*img.naturalHeight,c.w*img.naturalWidth,c.h*img.naturalHeight,x,y,w,h);}
function qoPhotoMaskPath(ctx,o){if(!o.mask||o.mask==='none')return;const x=o.points[0][0],y=o.points[0][1],w=o.w,h=o.h;ctx.beginPath();if(o.mask==='circle'||o.mask==='ellipse')ctx.ellipse(x+w/2,y+h/2,o.mask==='circle'?Math.min(w,h)/2:w/2,o.mask==='circle'?Math.min(w,h)/2:h/2,0,0,Math.PI*2);else if(o.mask==='round')ctx.roundRect(x,y,w,h,Math.min(w,h)*(o.roundness??.15));else ctx.rect(x,y,w,h);ctx.clip();}
function qoPhotoDrawImage(ctx,o,img,overlay=false){ctx.save();const d=overlay&&qoCropSession?.id===o.id?qoCropSession:null;if(d){const f=d.full;ctx.translate(f.x+f.w/2,f.y+f.h/2);ctx.scale(o.flipX?-1:1,o.flipY?-1:1);qoPhotoDrawPhotoPixels(ctx,o,img,{x:0,y:0,w:1,h:1},-f.w/2,-f.h/2,f.w,f.h,overlay);}else{qoPhotoMaskPath(ctx,o);const c=framePhotoCrop(o.crop||{x:0,y:0,w:1,h:1},o.frame);ctx.translate(o.points[0][0]+o.w/2,o.points[0][1]+o.h/2);ctx.scale(o.flipX?-1:1,o.flipY?-1:1);qoPhotoDrawPhotoPixels(ctx,o,img,c,-o.w/2,-o.h/2,o.w,o.h,overlay);}ctx.restore();}

async function qoPhotoWaitImages(){const sources=[qoPhotoImageSrc,...qoPhotoStrokes.filter(o=>o.tool==='image'&&!o.hidden).map(o=>o.src)].filter(Boolean);await Promise.all(sources.map(src=>new Promise((resolve,reject)=>{let img=qoPhotoImages.get(src);if(!img){img=new Image();qoPhotoImages.set(src,img);img.src=src;}if(img.complete){img.naturalWidth?resolve():reject(Error('Изображение не загружено'));return;}img.addEventListener('load',resolve,{once:true});img.addEventListener('error',()=>reject(Error('Не удалось прочитать изображение')),{once:true});})));if(qoPhotoImageSrc)qoPhotoImage=qoPhotoImages.get(qoPhotoImageSrc);}
psInstallPhotoEditing({app,object:qoPhotoObject,image:o=>qoPhotoImages.get(o.src),coords:qoPhotoCoords,saveUndo:qoPhotoSnapshot,persist:qoPhotoPersist,redraw:qoPhotoRender,refresh:qoPhotoRefresh,notice:s=>status(s,true),cropActive:()=>!!qoCropSession,frameCrop:framePhotoCrop});
// The inspector title is sticky and can wrap with Office zoom. Keep keyboard focus clear of its measured edge.
app.addEventListener('focusin',event=>{
 const target=event.target;
 if(!target.closest?.('.qs-layer-adjust')||!target.matches(':focus-visible'))return;
 requestAnimationFrame(()=>{
  if(!target.isConnected||target!==document.activeElement)return;
  const panel=target.closest('.qs-inspector'),head=panel?.querySelector('.qs-inspector-head');if(!panel||!head||getComputedStyle(head).position!=='sticky')return;
  const box=target.getBoundingClientRect(),top=head.getBoundingClientRect().bottom+8,bottom=panel.getBoundingClientRect().bottom-8;
  if(box.top<top)panel.scrollTop+=box.top-top;else if(box.bottom>bottom)panel.scrollTop+=box.bottom-bottom;
 });
});
function qoPhotoAdjustControl(o,key,label,min,max,step,unit=''){const a={...PHOTO_DEFAULTS,...o.adjust};return `<div class="qs-adjust qs-layer-adjust"><label for="qs-adjust-${key}">${label}</label><output for="qs-adjust-${key}">${a[key]}${unit}</output><input id="qs-adjust-${key}" aria-label="${label} фотографии" data-layer-adjust="${key}" data-unit="${unit}" type="range" min="${min}" max="${max}" step="${step}" value="${a[key]}" ${o.locked?'disabled':''}><button type="button" class="qs-btn qs-param-reset" data-action="photo-adjust-reset" data-param="${key}" title="Сбросить: ${label}" aria-label="Сбросить: ${label}" ${o.locked?'disabled':''}>${qoWorkIcon('rotate-ccw')}</button>${typeof psPhotoNumeric==='function'?psPhotoNumeric(o,key,label,min,max,step,a[key]??0):''}</div>`;}
function qoPhotoImageInspector(o){document.querySelectorAll('[data-photo-section]').forEach(el=>el.open?qoPhotoOpenSections.add(el.dataset.photoSection):qoPhotoOpenSections.delete(el.dataset.photoSection));const a={...PHOTO_DEFAULTS,...o.adjust},c=o.crop||{x:0,y:0,w:1,h:1},f=o.frame||{zoom:1,panX:0,panY:0};return `<section class="qs-photo-properties"><h4>Фотография</h4>${o.psEquation&&typeof psTypeEquationButton==='function'?psTypeEquationButton(o):''}<div class="qx-photo-step">Кадр и сравнение</div><div class="qs-inspector-tools">${qoPhotoButton('crop-start','crop','Обрезка на холсте',o.locked?'disabled':'')}${qoPhotoButton('flip-x','flip-horizontal','Отразить ↔',o.locked?'disabled':'')}${qoPhotoButton('flip-y','flip-vertical','Отразить ↕',o.locked?'disabled':'')}${qoPhotoButton('compare','eye',qoPhotoCompare?'Вернуть коррекцию':'До / После',`aria-pressed="${qoPhotoCompare}"`)}</div>
 ${typeof psPhotoMoreInspector==='function'&&o.tool==='image'?psPhotoMoreInspector(o,{image:qoPhotoImages.get(o.src),button:qoPhotoButton,open:qoPhotoOpenSections,control:qoPhotoAdjustControl}):''}
 <details data-photo-section="basic" ${qoPhotoOpenSections.has('basic')?'open':''}><summary>Свет и цвет</summary>${[['brightness','Яркость',0,200,1,'%'],['contrast','Контраст',0,200,1,'%'],['saturation','Насыщенность',0,200,1,'%'],['exposure','Экспозиция',-3,3,.1,' EV'],['blur','Размытие',0,20,.5,' px']].map(v=>qoPhotoAdjustControl(o,...v)).join('')}<label class="qs-inspector-label">Фильтр<select data-layer-adjust="filter" aria-label="Фильтр фотографии" ${o.locked?'disabled':''}>${[['none','Оригинал'],['mono','Монохром'],['sepia','Сепия'],['vivid','Насыщенный']].map(([id,label])=>`<option value="${id}" ${id===a.filter?'selected':''}>${label}</option>`).join('')}</select></label>${qoPhotoAdjustControl(o,'intensity','Интенсивность',0,100,1,'%')}${qoPhotoButton('ps-reset-basic','rotate-ccw','Сбросить свет и цвет',o.locked?'disabled':'')}${qoPhotoButton('layer-reset','sun','Сбросить всю коррекцию',o.locked?'disabled':'')}</details>
 <details data-photo-section="crop" ${qoPhotoOpenSections.has('crop')?'open':''}><summary>Числовая обрезка · исходник сохранён</summary><p>Отступы от краёв исходника, %. Для работы мышью используйте «Обрезка на холсте».</p><div class="qs-dual">${[['left','Слева',c.x*100],['top','Сверху',c.y*100],['right','Справа',(1-c.x-c.w)*100],['bottom','Снизу',(1-c.y-c.h)*100]].map(([id,label,value])=>`<label>${label}<input type="number" data-qs-crop="${id}" aria-label="Обрезка ${label.toLowerCase()}" min="0" max="95" step=".5" value="${Math.round(value*10)/10}"></label>`).join('')}</div><div class="qs-inspector-tools">${qoPhotoButton('crop-apply','crop','Обрезать')}${qoPhotoButton('crop-reset','rotate-ccw','Весь исходник')}</div></details>
 <details data-photo-section="advanced" ${qoPhotoOpenSections.has('advanced')?'open':''}><summary>Точная коррекция</summary>${[['temperature','Температура',-100,100,1],['tint','Оттенок',-100,100,1],['highlights','Светлые участки',-100,100,1],['shadows','Тени',-100,100,1],['gamma','Гамма',.2,3,.05],['sharpness','Резкость',0,100,1],['vignette','Виньетка',0,100,1]].map(v=>qoPhotoAdjustControl(o,...v)).join('')}<p>Температура и оттенок — относительный баланс RGB, не шкала Кельвина. Обработка применяется только к этому слою.</p>${qoPhotoButton('ps-reset-advanced','rotate-ccw','Сбросить точную коррекцию',o.locked?'disabled':'')}</details>
 <details data-photo-section="mask" ${qoPhotoOpenSections.has('mask')?'open':''}><summary>Маска и положение фото</summary><label class="qs-inspector-label">Форма<select id="qs-photo-mask" aria-label="Маска фотографии" ${o.locked?'disabled':''}>${[['none','Без маски'],['rect','Прямоугольник'],['round','Скруглённая'],['circle','Круг'],['ellipse','Эллипс']].map(([v,t])=>`<option value="${v}" ${(o.mask||'none')===v?'selected':''}>${t}</option>`).join('')}</select></label><label class="qs-inspector-label">Скругление<input id="qs-photo-roundness" type="number" min="0" max="50" value="${Math.round((o.roundness??.15)*100)}" ${o.locked?'disabled':''}></label><label class="qs-inspector-label">Масштаб фотографии<input id="qs-frame-zoom" aria-label="Масштаб фотографии в рамке" type="range" min="1" max="${Math.min(10,c.w/.05,c.h/.05)}" step=".05" value="${f.zoom}" ${o.locked?'disabled':''}></label><div class="qs-dual"><label>Сдвиг X<input id="qs-frame-x" type="number" min="-100" max="100" value="${Math.round(f.panX*100)}" ${o.locked?'disabled':''}></label><label>Сдвиг Y<input id="qs-frame-y" type="number" min="-100" max="100" value="${Math.round(f.panY*100)}" ${o.locked?'disabled':''}></label></div>${qoPhotoButton('frame-move','move','Перемещать фото в рамке',`aria-pressed="${qoPhotoTool==='frame'}" ${o.locked||f.zoom<=1?'disabled':''}`)}${qoPhotoButton('frame-reset','rotate-ccw','Сбросить положение фото',o.locked?'disabled':'')}<p>Перемещение доступно после увеличения. Форма маски не меняет исходные пиксели. Снять маску можно в списке форм.</p></details><section class="qx-photo-delivery" aria-label="Результат работы"><h5>Результат</h5><p>Для доработки сохраните слои. Для вставки в документ экспортируйте весь холст как изображение.</p><div class="qs-inspector-tools">${qoPhotoButton('export-project','save','Проект со слоями · QSTUDIO')}${qoPhotoButton('export','download','Весь холст · PNG')}</div></section><p class="qs-original-note">Обрезка, маска и коррекция сохраняются отдельно от исходника в QSTUDIO.</p></section>`;}

const qoTextLayouts=new Map();
function qoPhotoFont(o){return studioTextFont(o);}
/* PS01 authoritative text layout */
function qoPhotoTextLayout(o){
 psTypeReady();const key=JSON.stringify([qoPhotoFont(o),o.text,o.runs,o.spacing,o.lineHeight,o.align,o.textBox,o.textCase]);let layout=qoTextLayouts.get(key);
 if(!layout){layout=psTypeLayoutFor({...o,points:[[0,o.size||30]]});qoTextLayouts.set(key,layout);if(qoTextLayouts.size>64)qoTextLayouts.delete(qoTextLayouts.keys().next().value);}
 const x=o.points[0][0],y=o.points[0][1]-(o.size||30);
 return {...layout,bounds:{...layout.bounds,x,y},lines:layout.lines.map(l=>({...l,x:l.x+x,y:l.y+y}))};
}
function qoPhotoTextBounds(o){return qoPhotoTextLayout(o).bounds;}
function qoPhotoDrawText(ctx,o){psTypePaint(ctx,o,qoPhotoTextLayout(o));}
function qoPhotoTextField(o,key,label,type='number',min='',max='',step='1',fallback=0){return `<label class="qs-inspector-label">${label}<input aria-label="${label}" data-qs-text="${key}" type="${type}" ${type==='number'?`min="${min}" max="${max}" step="${step}"`:''} value="${esc(o[key]??fallback)}" ${o.locked?'disabled':''}></label>`;}
function qoPhotoTextInspector(o){return ps03TextProperties(o);}
function qoPhotoChangeText(t){const o=qoPhotoObject();if(!o||o.tool!=='text'||o.locked)return;const key=t.dataset.qsText,next=structuredClone(o),ranges={spacing:[-3,30],lineHeight:[.7,3],outlineWidth:[0,20],shadowX:[-100,100],shadowY:[-100,100],shadowBlur:[0,50],textBackgroundOpacity:[0,1],textPadding:[0,96]};if(key==='wrap'){if(t.checked){const b=qoPhotoBounds(o);next.textBox={width:Math.max(80,Math.min(qoPhotoCanvasW,b.w)),height:Math.max(8,Math.min(10000,b.h))};}else delete next.textBox;}else if(t.type==='checkbox')next[key]=t.checked;else if(ranges[key]){const n=Number(t.value),[min,max]=ranges[key];if(!Number.isFinite(n)||n<min||n>max){status('Недопустимый параметр текста',true);qoPhotoRefresh();return;}next[key]=n;}else if(key==='textCase'&&['normal','upper','lower'].includes(t.value))next[key]=t.value;else if(key==='font'&&psTypeKnownFonts().includes(t.value)){next.font=t.value;psTypeRecent(t.value);}else if(['align','outlineColor','shadowColor','textBackgroundColor'].includes(key))next[key]=t.value;else return;if(JSON.stringify(o)!==JSON.stringify(next)){qoPhotoSnapshot();Object.assign(o,next);if(!next.textBox)delete o.textBox;}qoPhotoSyncFields();}

function qoPhotoColorScope(){const o=qoPhotoObject();return qoColorTarget==='object'&&(!o||o.tool==='image')?'tool':qoColorTarget;}
function qoPhotoCurrentColor(){const scope=qoPhotoColorScope(),o=qoPhotoObject();return scope==='background'?{hex:qoPhotoBG,alpha:qoPhotoTransparent?0:qoPhotoBackgroundOpacity}:scope==='object'?{hex:o.color||'#137f5d',alpha:o.opacity??1}:{hex:qoPhotoColor,alpha:qoPhotoBrushOpacity};}
function qoPhotoColorPanel(){const old=document.querySelector('.qs-color-palette');if(old)qoPaletteOpen=old.open;const c=qoPhotoCurrentColor(),scope=qoPhotoColorScope(),o=qoPhotoObject(),swatch=c=>`<button type="button" class="qs-color-swatch qs-btn" data-action="photo-color-use" data-hex="${c.hex}" data-alpha="${c.alpha}" title="${c.hex} · ${Math.round(c.alpha*100)}%" aria-label="${c.hex}, непрозрачность ${Math.round(c.alpha*100)}%"><span style="background:${c.hex};opacity:${c.alpha}"></span></button>`;return `<details class="qs-color-palette" ${qoPaletteOpen?'open':''}><summary>Палитра и пипетка</summary><label class="qs-inspector-label">Применить к<select id="qs-palette-target">${[['object','Выбранный объект'],['tool','Кисть / новый объект'],['background','Фон холста']].map(([k,t])=>`<option value="${k}" ${scope===k?'selected':''} ${k==='object'&&(!o||o.tool==='image')?'disabled':''}>${t}</option>`).join('')}</select></label><div class="qs-color-swatches">${['#000000','#ffffff','#e64c52','#e69f33','#edd55a','#3a9d69','#3d84db','#8258c4'].map(hex=>swatch({hex,alpha:1})).join('')}</div><div class="qs-dual"><label>HEX<input id="qs-palette-hex" aria-label="HEX цвета" value="${c.hex}" maxlength="7"></label><label>Свой цвет<input type="color" id="qs-palette-native" aria-label="Собственный цвет" value="${c.hex}"></label></div><label class="qs-inspector-label">Непрозрачность, %<input id="qs-palette-alpha" aria-label="Непрозрачность цвета" type="number" min="0" max="100" value="${Math.round(c.alpha*100)}"></label><div class="qs-inspector-tools">${qoPhotoButton('color-custom','palette','Применить цвет')}${qoPhotoButton('picker-start','pipette','Взять с холста')}</div><p>Пипетка копирует RGBA композиции без маркеров. Прозрачный пиксель задаёт непрозрачность 0%. Для объекта это меняет его общую прозрачность.</p><strong>Недавние цвета</strong><div class="qs-color-swatches">${qoRecentColors.map(swatch).join('')||'<small>Пока нет</small>'}</div></details>`;}
function qoPhotoRememberColor(c){qoRecentColors=[c,...qoRecentColors.filter(x=>x.hex!==c.hex||x.alpha!==c.alpha)].slice(0,16);try{localStorage.setItem('qo-studio-colors-v1',JSON.stringify(qoRecentColors));}catch{}}
function qoPhotoApplyColor(c,scope=qoPhotoColorScope(),id=qoPhotoSelectedId){if(!/^#[0-9a-f]{6}$/i.test(c.hex)||!Number.isFinite(c.alpha)||c.alpha<0||c.alpha>1)return;c={...c,hex:c.hex.toLowerCase()};const o=qoPhotoStrokes.find(x=>x.id===id);if(scope==='object'){if(!o||o.locked)return;if(o.color!==c.hex||(o.opacity??1)!==c.alpha){qoPhotoSnapshot();o.color=c.hex;o.opacity=c.alpha;}}else if(scope==='background'){if(qoPhotoBG!==c.hex||qoPhotoBackgroundOpacity!==c.alpha||qoPhotoTransparent!==(c.alpha===0)){qoPhotoSnapshot();qoPhotoBG=c.hex;qoPhotoBackgroundOpacity=c.alpha;qoPhotoHasBackgroundOpacity=true;qoPhotoTransparent=c.alpha===0;}}else{qoPhotoColor=c.hex;qoPhotoBrushOpacity=c.alpha;}qoPhotoRememberColor(c);qoPhotoRefresh();}
function qoPhotoPickerBar(){return qoPickerSession?`<div class="qs-crop-bar qs-color-picker-bar" aria-label="Пипетка"><strong>Пипетка</strong><span id="qs-picker-preview"></span><output id="qs-picker-output" aria-live="polite">Наведите курсор на холст</output><small>Щелчок — взять цвет · Escape — отмена</small>${qoPhotoButton('picker-cancel','x','Отмена')}</div>`:'';}
function qoPhotoStartPicker(){qoPhotoStopPicker(false);const canvas=document.createElement('canvas');canvas.width=qoPhotoCanvasW;canvas.height=qoPhotoCanvasH;const context=canvas.getContext('2d',{willReadFrequently:true});qoPhotoPaint(context,false);qoPickerSession={context,scope:qoPhotoColorScope(),id:qoPhotoSelectedId,previousTool:qoPhotoTool};qoPhotoTool='picker';render();}
function qoPhotoStopPicker(refresh=true){if(!qoPickerSession)return;qoPhotoTool=qoPickerSession.previousTool;qoPickerSession=null;if(refresh&&page==='photo')render();}
function qoPhotoSample(e){const p=qoPhotoCoords(e),d=qoPickerSession.context.getImageData(Math.min(qoPhotoCanvasW-1,Math.floor(p[0])),Math.min(qoPhotoCanvasH-1,Math.floor(p[1])),1,1).data,c=rgbaStudioColor(d),out=document.getElementById('qs-picker-output'),preview=document.getElementById('qs-picker-preview');if(out)out.textContent=`${c.hex.toUpperCase()} · RGB ${d[0]}, ${d[1]}, ${d[2]} · α ${Math.round(c.alpha*100)}%`;if(preview)preview.style.background=`rgba(${d[0]},${d[1]},${d[2]},${c.alpha})`;return c;}
app.addEventListener('pointermove',e=>{if(qoPickerSession&&e.target.id==='qo-photo-canvas'){qoPhotoSample(e);e.stopImmediatePropagation();}},true);
app.addEventListener('pointerdown',e=>{if(!qoPickerSession||e.target.id!=='qo-photo-canvas'||e.button!==0)return;const c=qoPhotoSample(e),{scope,id}=qoPickerSession;qoPhotoStopPicker(false);qoPhotoApplyColor(c,scope,id);e.preventDefault();e.stopImmediatePropagation();},true);
app.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(qoPickerSession&&action&&!action.startsWith('photo-picker-'))qoPhotoStopPicker();},true);
window.addEventListener('keydown',e=>{if(qoPickerSession&&e.key==='Escape'){qoPhotoStopPicker();e.preventDefault();e.stopImmediatePropagation();}},true);
window.addEventListener('blur',()=>qoPhotoStopPicker());
app.addEventListener('change',e=>{const t=e.target;if(qoPickerSession)qoPhotoStopPicker();if(t.id==='qs-palette-target'){qoColorTarget=t.value;qoPhotoUpdateSelectionInspector();}if(t.id==='qs-palette-native'){const hex=document.getElementById('qs-palette-hex');if(hex)hex.value=t.value;}},true);
function qoPhotoExtraAction(action,target){
 if(action==='photo-construct'){qoPhotoMakeConstruction(target.dataset.kind);return true;}
 if(action==='photo-reveal'){const panel=target.dataset.panel;if(!['layers','science'].includes(panel))return true;const changed=qoPhotoSidebar!==panel;qoPhotoSidebar=panel;qoPhotoLeftOpen=true;if(innerWidth<=1100)qoPhotoRightOpen=false;qoPhotoSyncPanels(changed);document.querySelector('.qs-sidebar '+(panel==='science'?'#qs-vector-dx':'#qs-layer-filter'))?.focus({preventScroll:true});return true;}
 if(action==='photo-rulers'){qoStudioToggleRulers();return true;}
 if(action==='photo-screen-grid'){qoPhotoScreenGrid=!qoPhotoScreenGrid;const stage=document.querySelector('.qs-stage-inner');if(stage)stage.dataset.viewGrid=String(qoPhotoScreenGrid);target.setAttribute('aria-pressed',String(qoPhotoScreenGrid));return true;}
 if(action==='photo-show-properties'){qoPhotoRightOpen=true;if(innerWidth<=1100)qoPhotoLeftOpen=false;qoPhotoSyncPanels();document.querySelector('.qs-inspector :is(input,button,select):not(:disabled)')?.focus();return true;}
 if(action==='photo-picker-start'){qoPhotoStartPicker();return true;}if(action==='photo-picker-cancel'){qoPhotoStopPicker();return true;}if(action==='photo-color-use'){qoPhotoApplyColor({hex:target.dataset.hex,alpha:Number(target.dataset.alpha)});return true;}if(action==='photo-color-custom'){const hex=document.getElementById('qs-palette-hex')?.value.trim(),alpha=Number(document.getElementById('qs-palette-alpha')?.value)/100;if(!/^#[0-9a-f]{6}$/i.test(hex)||!Number.isFinite(alpha)||alpha<0||alpha>1){status('Цвет: #RRGGBB, непрозрачность 0–100%',true);return true;}qoPhotoApplyColor({hex,alpha});return true;}
 if(action==='photo-adjust-reset'){const o=qoPhotoObject(),key=target.dataset.param;if(o?.tool==='image'&&!o.locked&&Object.hasOwn(PHOTO_DEFAULTS,key)&&(o.adjust?.[key]??PHOTO_DEFAULTS[key])!==PHOTO_DEFAULTS[key]){qoPhotoSnapshot();delete o.photoLook;o.adjust={...PHOTO_DEFAULTS,...o.adjust,[key]:PHOTO_DEFAULTS[key]};qoPhotoCompare=false;qoPhotoRefresh();}return true;}
 if(action==='photo-frame-move'){qoPhotoTool=qoPhotoTool==='frame'?'select':'frame';qoPhotoUpdateSelectionInspector();return true;}
 if(action==='photo-frame-reset'){const o=qoPhotoObject();if(o&&!o.locked&&o.frame){qoPhotoSnapshot();delete o.frame;qoPhotoTool='select';qoPhotoRefresh();}return true;}
 if(action==='photo-crop-start'){qoPhotoStartCrop();return true;}
 if(action==='photo-hand-tool'){qoPhotoTool=qoPhotoTool==='hand'?'select':'hand';qoPhotoRefresh();return true;}
 if(action==='photo-toggle-left'||action==='photo-toggle-right'){if(action.endsWith('left')){qoPhotoLeftOpen=!qoPhotoLeftOpen;if(qoPhotoLeftOpen&&innerWidth<=1100)qoPhotoRightOpen=false;}else{qoPhotoRightOpen=!qoPhotoRightOpen;if(qoPhotoRightOpen&&innerWidth<=1100)qoPhotoLeftOpen=false;}const fromSidebar=target.closest('.qs-sidebar');qoPhotoSyncPanels();if(fromSidebar&&!qoPhotoLeftOpen)document.querySelector('.qs-rail-btn[data-panel="'+qoPhotoSidebar+'"]')?.focus();return true;}
 if(action==='photo-compare'){
  qoPhotoCompare=!qoPhotoCompare;const label=qoPhotoCompare?'Вернуть коррекцию':'До / После';
  target.title=label;target.setAttribute('aria-label',label);target.setAttribute('aria-pressed',String(qoPhotoCompare));
  const caption=target.querySelector('span');if(caption)caption.textContent=label;
  qoPhotoRender();return true;
 }
 if(!['photo-flip-x','photo-flip-y','photo-layer-reset','photo-crop-apply','photo-crop-reset'].includes(action))return false;
 const o=qoPhotoObject();if(!o||o.tool!=='image'||o.locked)return true;
 let crop;if(action==='photo-crop-apply'){try{crop=photoCrop(...['left','top','right','bottom'].map(id=>document.querySelector(`[data-qs-crop="${id}"]`)?.value));}catch(error){status(error.message,true);return true;}}
 qoPhotoSnapshot();qoPhotoCompare=false;
 if(action==='photo-flip-x')o.flipX=!o.flipX;else if(action==='photo-flip-y')o.flipY=!o.flipY;else if(action==='photo-layer-reset'){delete o.photoLook;o.adjust={...PHOTO_DEFAULTS};}else{crop??={x:0,y:0,w:1,h:1};o.crop=crop;delete o.frame;const img=qoPhotoImages.get(o.src);if(img?.naturalWidth)o.h=Math.max(8,o.w*img.naturalHeight*crop.h/(img.naturalWidth*crop.w));}qoPhotoRefresh();return true;
}
let qoPhotoPan=null,qoPhotoSpace=false,qoPhotoBrushRedo=null;
window.addEventListener('keydown',e=>{if(page==='photo'&&e.code==='Space'&&!e.target.closest?.('input,textarea,select,[contenteditable]')){qoPhotoSpace=true;e.preventDefault();}});
window.addEventListener('keyup',e=>{if(e.code==='Space')qoPhotoSpace=false;});
app.addEventListener('pointerdown',e=>{const stage=e.target.closest('#qs-stage');if(page!=='photo'||!stage||(!qoPhotoSpace&&qoPhotoTool!=='hand'&&e.button!==1))return;qoPhotoPan={stage,x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};stage.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();},true);
window.addEventListener('pointermove',e=>{if(!qoPhotoPan)return;const d=qoPhotoPan;d.stage.scrollLeft=d.left-(e.clientX-d.x);d.stage.scrollTop=d.top-(e.clientY-d.y);});
window.addEventListener('pointerup',()=>{qoPhotoPan=null;});window.addEventListener('blur',()=>{qoPhotoPan=null;qoPhotoSpace=false;});
// Layer metadata and ordering use the same object history as canvas operations.
function qoPhotoReorder(ids,targetId,above){const movingIds=new Set(ids.flatMap(id=>qoPhotoExpandSelection(qoPhotoStrokes.find(o=>o.id===id)))),moving=qoPhotoStrokes.filter(o=>movingIds.has(o.id)),target=qoPhotoStrokes.find(o=>o.id===targetId);if(!moving.length||moving.some(o=>o.locked)||!target||movingIds.has(targetId))return;const rest=qoPhotoStrokes.filter(o=>!movingIds.has(o.id)),targetIds=new Set(qoPhotoExpandSelection(target)),indices=rest.flatMap((o,i)=>targetIds.has(o.id)?[i]:[]),at=above?Math.max(...indices)+1:Math.min(...indices),next=[...rest.slice(0,at),...moving,...rest.slice(at)];if(next.every((o,i)=>o===qoPhotoStrokes[i]))return;qoPhotoSnapshot();qoPhotoStrokes=next;qoPhotoRefresh();}
let qoLayerDrag=null;
app.addEventListener('dragstart',e=>{const button=e.target.closest('.qs-layer[data-id]');if(!button)return;const o=qoPhotoStrokes.find(x=>x.id===button.dataset.id);if(!o||o.locked){e.preventDefault();return;}qoLayerDrag={id:o.id,ids:qoPhotoSelection().some(x=>x.id===o.id)?qoPhotoSelection().map(x=>x.id):qoPhotoExpandSelection(o)};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-quantum-layer',o.id);});
app.addEventListener('dragover',e=>{const row=e.target.closest('[data-layer-id]');if(!qoLayerDrag||!row)return;e.preventDefault();document.querySelectorAll('.qs-drop-above,.qs-drop-below').forEach(x=>x.classList.remove('qs-drop-above','qs-drop-below'));row.classList.add(e.clientY<row.getBoundingClientRect().top+row.clientHeight/2?'qs-drop-above':'qs-drop-below');e.dataTransfer.dropEffect='move';});
app.addEventListener('drop',e=>{const row=e.target.closest('[data-layer-id]'),d=qoLayerDrag;if(!d||!row)return;e.preventDefault();const above=e.clientY<row.getBoundingClientRect().top+row.clientHeight/2;qoLayerDrag=null;qoPhotoReorder(d.ids,row.dataset.layerId,above);});
window.addEventListener('dragend',()=>{qoLayerDrag=null;document.querySelectorAll('.qs-drop-above,.qs-drop-below').forEach(x=>x.classList.remove('qs-drop-above','qs-drop-below'));});
let qoLayerLastClick=null;
app.addEventListener('input',e=>{if(e.target.id==='qs-layer-filter')qoPhotoFilterLayerList(e.target);});
function qoPhotoRenameLayer(id){const row=[...document.querySelectorAll('[data-layer-id]')].find(el=>el.dataset.layerId===id),title=row?.querySelector('.qs-layer-title'),o=qoPhotoStrokes.find(x=>x.id===id);if(!o||!title)return;const input=document.createElement('input');input.className='qs-layer-name';input.setAttribute('aria-label','Название слоя');input.maxLength=120;input.value=o.name||title.textContent.replace(/ · группа$/,'');title.replaceWith(input);let done=false;const finish=commit=>{if(done)return;done=true;const name=input.value.trim();if(commit&&name&&name!==o.name){qoPhotoSnapshot();o.name=name;qoPhotoRefresh();}else qoPhotoUpdateSelectionInspector();};input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')finish(true);if(e.key==='Escape')finish(false);};input.onblur=()=>finish(false);input.onclick=e=>e.stopPropagation();input.focus();input.select();}
app.addEventListener('dblclick',e=>{const row=e.target.closest('.qs-layer-title')?.closest('[data-layer-id]');if(row){e.preventDefault();e.stopImmediatePropagation();qoPhotoRenameLayer(row.dataset.layerId);}},true);
let qoGroupOpacityInput=null;
app.addEventListener('input',e=>{if(e.target.id!=='qs-group-opacity')return;const selected=qoPhotoSelection().filter(o=>!o.locked);if(!selected.length)return;if(qoGroupOpacityInput!==e.target){qoPhotoSnapshot();qoGroupOpacityInput=e.target;}selected.forEach(o=>o.opacity=Number(e.target.value)/100);qoPhotoRender();},true);
app.addEventListener('change',e=>{if(e.target.id==='qs-group-opacity'){qoGroupOpacityInput=null;qoPhotoRefresh();}},true);
function qoPhotoCloseContext(restore=false){const m=document.getElementById('qs-context-menu');if(!m)return;m.remove();if(restore===true)document.getElementById('qo-photo-canvas')?.focus({preventScroll:true});}
function qoPhotoPlaceContext(menu){
 if(!menu?.isConnected)return;const r=menu.getBoundingClientRect();
 menu.style.left=Math.max(4,Math.min(Number(menu.dataset.anchorX),innerWidth-r.width-4))+'px';
 menu.style.top=Math.max(4,Math.min(Number(menu.dataset.anchorY),innerHeight-r.height-4))+'px';
}
app.addEventListener('contextmenu',e=>{if(page!=='photo'||e.target.id!=='qo-photo-canvas'||qoCropSession)return;const o=qoPhotoHit(qoPhotoCoords(e));if(!o)return;e.preventDefault();if(!qoPhotoSelection().some(x=>x.id===o.id))qoPhotoSelectObject(o);qoPhotoUpdateSelectionInspector();qoPhotoOpenObjectMenu(e.clientX,e.clientY);});
function qoPhotoOpenObjectMenu(x,y){qoPhotoCloseContext();const selected=qoPhotoSelection();if(!selected.length)return;const allLocked=selected.every(x=>x.locked),menu=document.createElement('div');menu.id='qs-context-menu';menu.className='qs-context-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','Действия со слоями');menu.innerHTML=qoPhotoButton('duplicate','copy','Дублировать')+qoPhotoButton('front','arrow-up-to-line','Выше',allLocked?'disabled':'')+qoPhotoButton('back','arrow-down-to-line','Ниже',allLocked?'disabled':'')+qoPhotoButton('group','combine','Сгруппировать',selected.length<2?'disabled':'')+qoPhotoButton('ungroup','split','Разгруппировать',selected.some(x=>x.groupId)?'':'disabled')+qoPhotoButton(allLocked?'unlock':'lock',allLocked?'unlock':'lock',allLocked?'Разблокировать':'Заблокировать')+qoPhotoButton('delete','trash','Удалить',allLocked?'disabled':'');menu.querySelectorAll('button').forEach(b=>b.setAttribute('role','menuitem'));menu.dataset.anchorX=String(x);menu.dataset.anchorY=String(y);app.append(menu);qoPhotoPlaceContext(menu);menu.querySelector('button').focus();}
window.addEventListener('pointerdown',e=>{if(!e.target.closest('#qs-context-menu'))qoPhotoCloseContext();},true);
window.addEventListener('click',e=>{if(e.target.closest('#qs-context-menu [data-action]'))qoPhotoCloseContext();});
window.addEventListener('keydown',e=>{const menu=document.getElementById('qs-context-menu');if(!menu)return;if(e.key==='Escape'){qoPhotoCloseContext(true);e.stopImmediatePropagation();e.preventDefault();}else if(['ArrowDown','ArrowUp'].includes(e.key)){const buttons=[...menu.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement);buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();e.preventDefault();e.stopImmediatePropagation();}},true);
window.addEventListener('blur',qoPhotoCloseContext);window.addEventListener('resize',()=>qoPhotoPlaceContext(document.getElementById('qs-context-menu')));
// Photo placement is a single transaction, including rotated/flipped layers.
let qoFrameDrag=null;
function qoPhotoFinishFrame(commit=false){const d=qoFrameDrag;if(!d)return;qoFrameDrag=null;const o=qoPhotoStrokes.find(x=>x.id===d.id);if(!o)return;const next=structuredClone(o.frame);if(d.original)o.frame=d.original;else delete o.frame;if(commit&&JSON.stringify(next)!==JSON.stringify(d.original)){qoPhotoSnapshot();o.frame=next;}qoPhotoRefresh();}
app.addEventListener('pointerdown',e=>{if(page!=='photo'||qoPhotoTool!=='frame'||e.target.id!=='qo-photo-canvas'||e.button!==0)return;const o=qoPhotoObject();if(!o||o.locked||o.tool!=='image')return;const b=qoPhotoBounds(o),center=[b.x+b.w/2,b.y+b.h/2],p=rotatePoint(qoPhotoCoords(e),center,-(o.rotation||0));if(p[0]>=b.x&&p[0]<=b.x+b.w&&p[1]>=b.y&&p[1]<=b.y+b.h){qoFrameDrag={id:o.id,original:o.frame?structuredClone(o.frame):undefined,start:p,center,b,frame:{zoom:1,panX:0,panY:0,...o.frame}};e.target.setPointerCapture(e.pointerId);}e.preventDefault();e.stopImmediatePropagation();},true);
app.addEventListener('pointermove',e=>{if(!qoFrameDrag)return;const d=qoFrameDrag,o=qoPhotoStrokes.find(x=>x.id===d.id);if(!o)return;const p=rotatePoint(qoPhotoCoords(e),d.center,-(o.rotation||0)),c=o.crop||{x:0,y:0,w:1,h:1},z=framePhotoCrop(c,{zoom:d.frame.zoom}),ax=(c.w-z.w)/2,ay=(c.h-z.h)/2;const pan=(start,delta,size,view,available,flip)=>available?Math.max(-1,Math.min(1,start-delta/size*view/available*(flip?-1:1))):0;o.frame={zoom:d.frame.zoom,panX:pan(d.frame.panX,p[0]-d.start[0],d.b.w,z.w,ax,o.flipX),panY:pan(d.frame.panY,p[1]-d.start[1],d.b.h,z.h,ay,o.flipY)};qoPhotoRender();e.stopImmediatePropagation();},true);
app.addEventListener('pointerup',e=>{if(qoFrameDrag){qoPhotoFinishFrame(true);e.stopImmediatePropagation();}},true);
window.addEventListener('pointercancel',()=>qoPhotoFinishFrame(false));window.addEventListener('blur',()=>qoPhotoFinishFrame(false));
window.addEventListener('keydown',e=>{if(page==='photo'&&qoPhotoTool==='frame'&&e.key==='Escape'){qoPhotoFinishFrame(false);qoPhotoTool='select';qoPhotoUpdateSelectionInspector();e.preventDefault();e.stopImmediatePropagation();}},true);
let qoFrameInput=null;
app.addEventListener('input',e=>{const t=e.target;if(t.id!=='qs-frame-zoom')return;const o=qoPhotoObject();if(!o||o.locked||o.tool!=='image')return;if(qoFrameInput!==t){qoPhotoSnapshot();qoFrameInput=t;}o.frame={zoom:Number(t.value),panX:o.frame?.panX||0,panY:o.frame?.panY||0};qoPhotoRender();},true);
app.addEventListener('change',e=>{const t=e.target;if(!['qs-photo-mask','qs-photo-roundness','qs-frame-x','qs-frame-y','qs-frame-zoom'].includes(t.id))return;const o=qoPhotoObject();if(!o||o.locked||o.tool!=='image')return;if(t.id!=='qs-frame-zoom')qoPhotoSnapshot();if(t.id==='qs-photo-mask')o.mask=t.value;else if(t.id==='qs-photo-roundness')o.roundness=Math.max(0,Math.min(.5,Number(t.value)/100||0));else if(t.id!=='qs-frame-zoom')o.frame={zoom:o.frame?.zoom||1,panX:o.frame?.panX||0,panY:o.frame?.panY||0,[t.id==='qs-frame-x'?'panX':'panY']:Math.max(-1,Math.min(1,Number(t.value)/100||0))};qoFrameInput=null;qoPhotoRefresh();},true);
let qoLayerAdjustTransaction=null,qoBackgroundAdjustTransaction=null;
app.addEventListener('input',e=>{if(!e.target.matches('[data-photo-adjust]'))return;if(qoBackgroundAdjustTransaction!==e.target){qoPhotoSnapshot();qoBackgroundAdjustTransaction=e.target;}},true);
app.addEventListener('change',e=>{if(e.target.matches('[data-photo-adjust]')){qoBackgroundAdjustTransaction=null;qoPhotoRefresh();}},true);
app.addEventListener('input',e=>{const t=e.target;if(!t.matches('[data-layer-adjust]'))return;const o=qoPhotoObject();if(!o||o.tool!=='image'||o.locked)return;if(qoLayerAdjustTransaction!==t){qoPhotoSnapshot();qoLayerAdjustTransaction=t;}if(o.photoLook)delete o.photoLook;o.adjust={...PHOTO_DEFAULTS,...o.adjust,[t.dataset.layerAdjust]:t.dataset.layerAdjust==='filter'?t.value:Number(t.value)};qoPhotoCompare=false;if(t.previousElementSibling?.tagName==='OUTPUT')t.previousElementSibling.textContent=t.value+(t.dataset.unit||'');qoPhotoRender();},true);
app.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-layer-adjust]')){qoLayerAdjustTransaction=null;qoPhotoPersist();
 // The input handler already drew the corrected pixels and its readout. Replacing the inspector
 // here destroys keyboard focus and the user's scroll position on every arrow-key adjustment.
 const compare=document.querySelector('[data-action="photo-compare"][aria-pressed="true"]');
 if(compare){compare.outerHTML=qoPhotoButton('compare','eye','До / После','aria-pressed="false"');}
 return;}if(t.matches('[data-qs-text]'))qoPhotoChangeText(t);},true);
app.addEventListener('dblclick',e=>{if(page!=='photo'||e.target.id!=='qo-photo-canvas')return;const o=qoPhotoHit(qoPhotoCoords(e));if(o?.tool==='image'&&!o.locked){qoPhotoSetSelection([o.id]);qoPhotoStartCrop();return;}if(!o||o.tool!=='text'||o.locked)return;qoPhotoSetSelection([o.id]);psTypeEditStart(o,e.target);});

function placeholder(kind){const writer=kind==='writer';return `<main class="soon"><div class="soon-icon">${writer?'▤':'▣'}</div><span class="eyebrow">РАЗДЕЛ ЗАПЛАНИРОВАН</span><h1>${writer?'Quantum Writer':'Quantum Slides'}</h1><p>${writer?'Редактор текстов':'Редактор презентаций'} будет разработан после стабилизации таблиц. Мы не выдаём пустую имитацию за работающий редактор.</p><button class="primary-btn" data-action="route" data-target="sheet" aria-label="Таблицы" title="Таблицы">Перейти к таблицам →</button></main>`;}
function sizeTargets(kind,index){
 // A whole-sheet selection is a compact default-dimension change, not 100k per-row writes.
 if(selectedRects().some(a=>a.r1===0&&a.r2===LIMITS.rows-1&&a.c1===0&&a.c2===LIMITS.columns-1))
  return ['all'];
 const full=kind==='col'?LIMITS.rows-1:LIMITS.columns-1,which=kind==='col'?'c':'r';
 const selected=selectedRects().filter(a=>kind==='col'?
  a.r1===0&&a.r2===full:a.c1===0&&a.c2===full);
 const contains=selected.some(a=>kind==='col'?
  index>=a.c1&&index<=a.c2:index>=a.r1&&index<=a.r2);
 if(!contains)return [index];
 const indices=new Set();
 for(const a of selected)for(let j=a[which+'1'];j<=a[which+'2'];j++){
  indices.add(j);if(indices.size>500)throw Error('За один раз можно изменить не более 500 строк или столбцов');
 }
 return [...indices].sort((a,b)=>a-b);
}
function sizeContextPanel(){
 if(!sizeContext||!sheet())return '';
 const m=sizeContext,style='left:'+m.x+'px;top:'+m.y+'px;',title=m.kind==='row'?'Высота строки':'Ширина столбца';
 if(m.kind==='all')return '<div id="size-context-menu" class="size-context-menu" style="'+style+'" role="menu">'+
  '<strong class="context-title">Весь лист</strong><button data-action="size-context-mode" data-kind="row" role="menuitem">Высота всех строк…</button>'+
  '<button data-action="size-context-mode" data-kind="col" role="menuitem">Ширина всех столбцов…</button></div>';
 if(m.kind==='cell'){
  const multi=selectedRects().some(a=>a.r1!==a.r2||a.c1!==a.c2)||selectedRects().length>1;
  const selection=rectangle(activeCell,rangeEnd),sortAvailable=multi&&selectedRects().length===1&&selection&&selection.r1<selection.r2;
  const key=(sortAvailable&&m.sortColumn>=selection.c1&&m.sortColumn<=selection.c2)?m.sortColumn:selection?.c1;
  const placeLeft=m.x+230+258>window.innerWidth;
  const headerWords=sortAvailable?Array.from({length:selection.c2-selection.c1+1},(_,i)=>getCell(sheet(),cellName(selection.r1,selection.c1+i)).value.trim().toLocaleLowerCase('ru-RU')):[];
  const likelyHeader=headerWords.some(v=>/^(?:имя|имена|фамилия|фамилии|фио|ученик|ученики|родитель|родители|оценка|оценки|баллы|класс|предмет|телефон|контакт|группа|дата|ссылка|профиль|стоимость|оплачено|время|статус|примечание)$/.test(v));
  const submenu=sortAvailable?'<div class="sort-menu-item">'+
   '<button type="button" class="context-sort-trigger" data-action="context-sort-toggle" aria-haspopup="true" aria-expanded="false" role="menuitem">'+
   '<span>Сортировать</span><span aria-hidden="true">'+(placeLeft?'◂':'▸')+'</span></button>'+
   '<div class="sort-submenu '+(placeLeft?'sort-submenu-left':'')+'" role="group" aria-label="Параметры сортировки">'+
   '<strong class="sort-menu-heading">Сортировка диапазона</strong>'+
   '<label>Сортировать по столбцу<select id="context-sort-column" aria-label="Столбец сортировки">'+
   Array.from({length:selection.c2-selection.c1+1},(_,i)=>{
    const col=selection.c1+i,letter=colLabel(col);
    const title=getCell(sheet(),cellName(selection.r1,col)).value.trim().slice(0,28);
    return '<option value="'+col+'" '+(col===key?'selected':'')+'>'+esc(letter+(title?' — '+title:''))+'</option>';
   }).join('')+'<</select></label>'+
   '<label class="qo-choice sort-header-toggle"><input id="context-sort-header" type="checkbox" '+(likelyHeader?'checked':'')+'><span>Первая строка — заголовок</span></label>'+
   '<button data-action="context-sort" data-direction="asc" role="menuitem">А → Я · 0 → 9</button>'+
   '<button data-action="context-sort" data-direction="desc" role="menuitem">Я → А · 9 → 0</button>'+
   '<small>Строки перемещаются целиком внутри выделения, вместе со ссылками и оформлением.</small></div></div>':'';
  return '<div id="size-context-menu" class="size-context-menu cell-context-menu" style="'+style+'" role="menu">'+
   '<strong class="context-title">'+(multi?'Выделенный диапазон':'Ячейка '+esc(activeCell))+'</strong>'+
   submenu+
   '<button data-action="size-context-mode" data-kind="row" role="menuitem">Высота строки…</button><button data-action="size-context-mode" data-kind="col" role="menuitem">Ширина столбца…</button>'+
   '<button data-action="context-copy" role="menuitem">Копировать'+(multi?' диапазон':'')+'</button>'+
   '<button data-action="context-paste" role="menuitem">Вставить значения</button>'+
   '<button data-action="context-clear" role="menuitem">Очистить содержимое</button>'+
   (multi?'':'<button data-action="context-checkbox" role="menuitem">Вставить отметку</button><button data-action="context-link" role="menuitem">Гиперссылка…</button>')+
   '</div>';
 }
 let targets;try{targets=sizeTargets(m.kind,m.index);}catch(err){return '<div id="size-context-menu" class="size-context-menu" style="'+style+'">'+esc(err.message)+'</div>';}
 const min=m.kind==='row'?DIMENSIONS.minRow:DIMENSIONS.minColumn,
  max=m.kind==='row'&&targets[0]==='all'?DIMENSIONS.maxDefaultRow:m.kind==='row'?DIMENSIONS.maxRow:DIMENSIONS.maxColumn;
 const initial=m.kind==='row'?rowHeight(sheet(),m.index):columnWidth(sheet(),m.index);
 return '<div id="size-context-menu" class="size-context-menu" style="'+style+'" role="dialog" aria-label="'+title+'">'+
  '<label>'+title+(targets[0]==='all'?' (все)':'')+(targets.length>1?' ('+targets.length+')':'')+
  '<input id="size-context-number" type="number" step="1" min="'+min+'" max="'+max+'" value="'+initial+'" aria-label="'+title+' в пикселях"></label>'+
  '<small>Допустимо: '+min+'–'+max+' пикселей</small>'+
  '<div class="size-context-actions" data-qo-command-group="utilities"><button data-qo-command="command" data-action="size-context-close">Отмена</button>'+
  '<button class="size-context-confirm" data-qo-command="primary" data-action="size-context-apply">Применить</button></div></div>';
}
function openSizeContext(kind,index,x,y,sortColumn=null){
 commitEditor();
 sizeContext={kind,index,sortColumn,x:Math.max(6,Math.min(x,window.innerWidth-268)),y:Math.max(6,Math.min(y,window.innerHeight-200))};
 const existing=document.getElementById('size-context-menu');existing?.remove();
 const holder=document.createElement('div');holder.innerHTML=sizeContextPanel();
 if(holder.firstElementChild)app.append(holder.firstElementChild);
 if(kind!=='cell'){const input=document.getElementById('size-context-number');input?.focus();input?.select();}
}
function applyContextSize(){
 if(!sizeContext||!['row','col'].includes(sizeContext.kind))return;
 const {kind,index}=sizeContext,value=Number(document.getElementById('size-context-number')?.value);
 try{
  if(!Number.isInteger(value))throw Error('Введите целое число пикселей');
  const targets=sizeTargets(kind,index);
  if(value<(kind==='row'?DIMENSIONS.minRow:DIMENSIONS.minColumn)||
     value>(kind==='row'&&targets[0]==='all'?DIMENSIONS.maxDefaultRow:kind==='row'?DIMENSIONS.maxRow:DIMENSIONS.maxColumn))
   throw Error('Размер вне допустимых границ');
  if(targets[0]!=='all'&&targets.every(i=>(kind==='row'?rowHeight(sheet(),i):columnWidth(sheet(),i))===value)){
   sizeContext=null;document.getElementById('size-context-menu')?.remove();return;
  }
  transact(()=>{
   if(targets[0]==='all'){
    if(kind==='row'){sheet().defaultRowHeight=value;sheet().rowHeights={};}
    else{sheet().defaultColumnWidth=value;sheet().columnWidths={};}
    invalidateGridGeometry(sheet());
   }else for(const i of targets)if(kind==='row')setRowHeight(sheet(),i,value);else setColumnWidth(sheet(),i,value);
  });
  sizeContext=null;render();status('Размер '+(kind==='row'?'строк':'столбцов')+': '+value+' px ('+(targets[0]==='all'?'все':targets.length)+')');
 }catch(err){status(err.message,true);}
}
function changeSize(kind){if(sizeContext){sizeContext=null;document.getElementById('size-context-menu')?.remove();}commitEditor();const p=parseCell(activeCell);if(!p)return;const current=kind==='col'?columnWidth(sheet(),p.col):rowHeight(sheet(),p.row);const input=prompt(kind==='col'?'Ширина столбца (48–3000 пикселей)':'Высота строки (22–2000 пикселей)',String(current));if(input===null)return;const value=Number(input);
 try{if(!Number.isInteger(value))throw Error('Введите целое число');transact(()=>{if(kind==='col')setColumnWidth(sheet(),p.col,value);else setRowHeight(sheet(),p.row,value);});drawGrid();status(`Размер изменён: ${value} пикселей`);}catch(err){status(err.message,true);}}
function autoFitColumn(index=null){commitEditor();const p=parseCell(activeCell);if(!p||!sheet())return;const c=index??p.col;let chars=0;const {raw,ctx}=recalculator.view(book(),sheet());for(const ref of Object.keys(sheet().cells)){const cell=parseCell(ref);if(cell?.col===c){const str=String(displayedValue(sheet(),ref,raw,ctx));for(const line of str.split('\n'))chars=Math.max(chars,line.length);}}const width=Math.max(DIMENSIONS.minColumn,Math.min(DIMENSIONS.maxColumn,Math.ceil(chars*7.2+20)));
 transact(()=>setColumnWidth(sheet(),c,width));drawGrid();status(`Столбец ${cellName(0,c).replace(/\d+$/,'')}: ${width} пикселей`);}
function resetRowHeight(index=null){const p=parseCell(activeCell);if(!p)return;transact(()=>setRowHeight(sheet(),index??p.row,DIMENSIONS.defaultRow));drawGrid();}
function createSelectedSmartTable(){
 if(!requireSingleRange())return;
 commitEditor();const r=rectangle(activeCell,rangeEnd);
 try{
  const trial=structuredClone(sheet()),from=cellName(r.r1,r.c1),to=cellName(r.r2,r.c2);
  const result=createSmartTable(trial,from,to);
  if(result==='existing'){status('Этот диапазон уже является умной таблицей');return;}
  transact(()=>createSmartTable(sheet(),from,to));
  activeRibbon='data';render();status(result==='expanded'?'Диапазон умной таблицы расширен. Условия фильтра сброшены':'Умная таблица создана');
 }catch(e){status(e.message,true);}
}
function addSelectedSmartTableRow(){
 if(!sheet()?.smartTable){status('Сначала создайте умную таблицу',true);return;}
 commitEditor();const r=smartTableRange(sheet()),row=r.r2+1;
 try{
  // Never overwrite pre-existing user data immediately underneath the table.
  if(Array.from({length:r.c2-r.c1+1},(_,i)=>getCell(sheet(),cellName(row,r.c1+i)).value).some(Boolean))
   throw Error('Под таблицей уже есть данные. Добавьте строку в пустой области');
  transact(()=>appendSmartTableRow(sheet()));
  render();setSelection(cellName(row,r.c1));ensureVisible(row,r.c1);status('Добавлена строка с продолжением формул и оформления');
 }catch(e){status(e.message,true);}
}
function clearSelectedSmartTable(){
 if(!sheet()?.smartTable){status('На листе нет умной таблицы',true);return;}
 commitEditor();transact(()=>removeSmartTable(sheet()));render();status('Преобразовано в диапазон. Данные и оформление сохранены');
}
function toggleAutoFilter(){if(!requireSingleRange())return;commitEditor();if(sheet().autoFilter){transact(()=>{sheet().autoFilter=null});filterColumn=null;filterUiColumn=null;render();status('Автофильтр выключен — данные не изменены');return;}
 const rect=rectangle(activeCell,rangeEnd);try{const draft=structuredClone(sheet());setAutoFilter(draft,cellName(rect.r1,rect.c1),cellName(rect.r2,rect.c2));transact(()=>{sheet().autoFilter=draft.autoFilter});render();status('Автофильтр включён — выберите столбец в его заголовке');}catch(e){status(e.message,true);}}
function updateFreeze(rows,cols){commitEditor();try{transact(()=>setFreeze(sheet(),rows,cols));render();status(rows||cols?`Закреплено строк: ${rows}, столбцов: ${cols}`:'Закрепление снято');}catch(e){status(e.message,true);}}
let filterUiChoices=[],filterUiPicked=new Set(),filterUiQuery='',filterUiColumn=null;
function buildFilterChoices(){
 const rect=filterRange(sheet());if(!rect||filterColumn===null)return;
 const values=new Set();for(let r=rect.r1+1;r<=rect.r2;r++)values.add(getCell(sheet(),cellName(r,filterColumn)).value);
 filterUiChoices=[...values].sort((a,b)=>a.localeCompare(b,'ru-RU',{numeric:true}));
 const rule=sheet().autoFilter?.rules?.[filterColumn];
 filterUiPicked=new Set(typeof rule==='string'?[rule]:Array.isArray(rule)?rule:filterUiChoices);
 filterUiColumn=filterColumn;filterUiQuery='';
}
function filterVisibleChoices(){
 const q=filterUiQuery.toLocaleLowerCase('ru-RU');
 return filterUiChoices.map((value,index)=>({value,index})).filter(item=>!q||item.value.toLocaleLowerCase('ru-RU').includes(q));
}
function qoFilterChoiceMarkup(){
 const list=filterVisibleChoices();
 return list.slice(0,200).map(({value,index})=>`<label class="qo-choice filter-choice"><input type="checkbox" data-filter-index="${index}" ${filterUiPicked.has(value)?'checked':''}><span>${esc(value||'(пусто)')}</span></label>`).join('')+
 (list.length>200?`<p class="filter-tip">Показаны 200 из ${list.length}. Уточните поиск или используйте условие.</p>`:'');
}
function qoFilterRefreshChoices(){
 const list=document.getElementById('qo-filter-list'),counter=document.getElementById('qo-filter-counter');
 if(list)list.innerHTML=qoFilterChoiceMarkup();
 if(counter)counter.textContent=`Найдено: ${filterVisibleChoices().length} · выбрано: ${filterUiPicked.size}`;
}
function filterPopup(){const f=sheet()?.autoFilter,rect=filterRange(sheet());if(filterColumn===null||!f||!rect)return '';
 if(filterUiColumn!==filterColumn)buildFilterChoices();
 const column=filterColumn,rule=f.rules?.[column],condition=rule&&typeof rule==='object'&&!Array.isArray(rule)?rule:null;
 const op=condition?.op||'contains';
 const operators=[['contains','Текст содержит'],['notContains','Текст не содержит'],['startsWith','Начинается с'],['endsWith','Заканчивается на'],
  ['equals','Текст равен'],['notEquals','Текст не равен'],['empty','Пустые'],['notEmpty','Непустые'],
  ['gt','Число больше'],['gte','Число не меньше'],['lt','Число меньше'],['lte','Число не больше'],['numEq','Число равно'],['numNe','Число не равно']];
 return `<aside class="filter-popup qo-filter-popup" role="dialog" aria-label="Фильтр столбца ${esc(colLabel(column))}">
 <div class="filter-popup-head"><strong>Фильтр · ${esc(colLabel(column))}</strong><button data-action="filter-close" title="Закрыть" aria-label="Закрыть фильтр">${qoWorkIcon('x',16)}</button></div>
 <div class="qo-filter-content"><label class="qo-filter-label">Поиск значений<input type="search" id="qo-filter-search" placeholder="Например: Мария" value="${esc(filterUiQuery)}" autocomplete="off"></label>
 <div class="filter-bulk"><button data-action="filter-all">Выбрать найденные</button><button data-action="filter-none">Снять найденные</button><button data-action="filter-only-found">Только найденные</button></div>
 <div id="qo-filter-list" class="filter-choices" role="group" aria-label="Выбранные значения">${qoFilterChoiceMarkup()}</div>
 <small id="qo-filter-counter">Найдено: ${filterVisibleChoices().length} · выбрано: ${filterUiPicked.size}</small>
 <div class="filter-popup-actions"><button data-action="filter-apply">Показать выбранные</button></div>
 <div class="qo-filter-condition"><strong>Фильтр по условию</strong><select id="qo-filter-operator" aria-label="Условие фильтра">${operators.map(([key,label])=>`<option value="${key}"${op===key?' selected':''}>${label}</option>`).join('')}</select>
 <input id="qo-filter-term" placeholder="Значение условия" aria-label="Значение условия" value="${esc(condition?.value||'')}" ${['empty','notEmpty'].includes(op)?'disabled':''}>
 <button data-action="filter-condition-apply" class="qo-filter-main">Применить условие</button></div>
 <div class="qo-filter-footer"><button data-action="filter-reset">Сбросить этот столбец</button><button data-action="filter-reset-all">Сбросить все фильтры</button></div>
 <small>Фильтры скрывают строки, но не меняют данные. Условия разных столбцов действуют вместе.</small></div></aside>`;
}

// Consistent vector iconography; no external font or network requests.
const QO_ICON_ACTION={
 'undo':'undo-2','redo':'redo-2','copy':'copy','paste-values':'clipboard-paste',
 'clear':'trash','clear-format':'eraser','border-menu':'grid-2x2','fill-palette':'paint-bucket',
 'merge-cells':'combine','unmerge-cells':'split','wrap':'arrow-right-left',
 'conditional-open':'paintbrush','validation-open':'list-plus',
 'autosum':'sigma','print-open':'printer','find-open':'search',
 'sort-asc':'arrow-down-a-z','sort-desc':'arrow-up-z-a','filter-toggle':'list-filter','filter-clear-all':'eraser',
 'import':'folder-open','open-disk':'folder-open','csv':'file-text','xlsx':'file-spreadsheet',
 'save':'save','save-as':'save','backup':'archive','sheet-add':'list-plus',
 'sheet-rename':'pencil','insert-row':'rows-3','delete-row':'list-minus',
 'insert-col':'columns-3','delete-col':'list-minus',
 'column-width':'move-horizontal','row-height':'move-vertical',
 'column-fit':'columns-3','row-reset':'undo-2',
 'freeze-row':'panel-top','freeze-col':'panel-left','freeze-at':'panels-top-left',
 'freeze-clear':'split','smart-create':'grid-2x2','smart-add-row':'list-plus','smart-remove':'split','hide-row':'rows-3','hide-col':'columns-3',
 'show-rows':'rows-3','show-cols':'columns-3',
 'chart-bar':'chart-column','chart-stacked':'chart-column-stacked',
 'chart-stacked100':'chart-column-stacked','chart-line':'chart-line',
 'chart-scatter':'chart-scatter','chart-pie':'chart-pie','charts-open':'chart-no-axes-combined',
 'fill-up':'arrow-up-to-line','fill-down':'arrow-down-to-line',
 'fill-left':'arrow-left-to-line','fill-right':'arrow-right-to-line',
 'text-to-columns':'columns-3','remove-duplicates':'list-filter',
 'goto':'search','border-all':'grid-2x2'
};
const QO_FORMAT_ICON={general:'type',currency:'russian-ruble',percent:'percent',
 integer:'hash',date:'calendar-days',time:'clock-3',
 datetime:'calendar-clock',duration:'timer'};
const QO_VERTICAL_ICON={top:'align-vertical-justify-start',
 center:'align-vertical-justify-center',bottom:'align-vertical-justify-end'};
function qoButtonValue(extra){return /data-value="([^"]+)"/.exec(extra)?.[1]||'';}
function qoToolState(action,value=''){
 if(!sheet())return null;
 const style=getEffectiveStyle(sheet(),activeCell);
 if(['bold','italic','underline','strike','wrap'].includes(action))return !!style[action];
 if(action==='align')return (style.align||'left')===value;
 if(action==='valign')return (style.verticalAlign||'center')===value;
 if(action==='format')return (style.format||'general')===value;
 if(action==='border-menu')return !!borderMenuOpen;
 if(action==='text-palette')return activePalette==='color';
 if(action==='fill-palette')return activePalette==='bg';
 if(action==='filter-toggle')return !!sheet().autoFilter;
 return null;
}
function qoSyncRibbonState(){
 if(page!=='sheet'||!sheet())return;
 for(const el of document.querySelectorAll('.ribbon .tool-btn')){
  const state=qoToolState(el.dataset.action,el.dataset.value||'');
  el.classList.toggle('is-active',state===true);
  if(state!==null)el.setAttribute('aria-pressed',String(state));
 }
 const style=getEffectiveStyle(sheet(),activeCell);
 const fontName=(style.fontFamily&&FONT_FAMILIES.includes(style.fontFamily))?style.fontFamily:'Aptos';
 const picker=document.querySelector('#font-picker-trigger .font-picker-name');if(picker){picker.textContent=fontName;picker.style.fontFamily='\''+fontName+'\',sans-serif';}
 const native=document.getElementById('font-family-select');if(native&&native.value!==fontName)native.value=fontName;
 const size=document.getElementById('font-size-select');if(size){const current=String(style.fontSize||11);if([...size.options].some(o=>o.value===current))size.value=current;}
 for(const [action,value] of [['text-palette',style.color||'#151515'],['fill-palette',style.bg||'#2b946c']]){
  const swatch=document.querySelector('.ribbon [data-action="'+action+'"] .qo-swatch');
  if(swatch)swatch.style.backgroundColor=value;
 }
}
function toolIcon(action,original,extra=''){
 if(['bold','italic','underline','strike'].includes(action))return original;
 if(action==='text-palette')return '<span class="qo-text-color"><strong>А</strong><i class="qo-swatch"></i></span>';
 const value=qoButtonValue(extra);
 const lucideName=action==='valign'?QO_VERTICAL_ICON[value]:
  action==='format'?QO_FORMAT_ICON[value]:QO_ICON_ACTION[action];
 const lucide=QO_LUCIDE[lucideName];
 if(lucide){
  const svg=qoRenderIcon(lucideName,'sheet');
  if(action==='fill-palette')return '<span class="qo-paint-icon">'+svg+'<i class="qo-swatch"></i></span>';
  if(action==='chart-stacked100')return '<span class="qo-chart-100">'+svg+'<i aria-hidden="true">100%</i></span>';
  return svg;
 }

 if(['bold','italic','underline','strike'].includes(action))return original;
 if(action==='valign'){
  const where=/data-value="(top|center|bottom)"/.exec(extra)?.[1]||'center';
  const y=where==='top'?7:where==='bottom'?17:12;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 3h16M4 21h16" opacity=".25"/><path d="M6 ${y-3}h12M6 ${y}h12M6 ${y+3}h12"/></svg>`;
 }
 const direction=/data-value="(left|center|right)"/.exec(extra)?.[1];
 const name=action==='align'?'align'+({left:'Left',center:'Center',right:'Right'}[direction]||'Left'):action==='format'?({general:'num',currency:'currency',percent:'percent',integer:'integer',date:'date',time:'time',datetime:'datetime',duration:'duration'}[/data-value="([^"]+)"/.exec(extra)?.[1]]||'num'):
 ({'print-open':'print','validation-open':'validation','conditional-open':'conditional','chart-bar':'charts','chart-stacked':'charts','chart-stacked100':'charts','chart-line':'chartLine','chart-scatter':'chartLine','chart-pie':'chartPie','charts-open':'charts','copy':'copy','paste-values':'pasteValues','clear':'clear','clear-format':'eraser','bold':'bold','italic':'italic','autosum':'autosum','undo':'undo','redo':'redo','fill-down':'down','fill-right':'right','sort-asc':'sortAsc','sort-desc':'sortDesc','find-open':'search','filter-toggle':'filter','import':'fileOpen','csv':'csv','xlsx':'xlsx','save':'save','save-as':'save','open-disk':'fileOpen','backup':'backup','sheet-add':'plus','sheet-rename':'edit','freeze-row':'freezeRow','freeze-col':'freezeCol','freeze-at':'freezeAt','freeze-clear':'freezeOff','column-width':'width','column-fit':'columns','row-height':'height','row-reset':'refresh','goto':'home','insert-row':'insertRow','delete-row':'deleteRow','insert-col':'insertColumn','delete-col':'deleteColumn','border-all':'borderAll','border-none':'borderNone','border-menu':'borderOutline','border-outline':'borderOutline','border-bottom':'borderBottom','border-top':'borderTop','border-left':'borderLeft','border-right':'borderRight','merge-cells':'merge','unmerge-cells':'unmerge','text-palette':'textPalette','fill-palette':'fillPalette','wrap':'wrap','hide-row':'hideRow','show-rows':'showRows','hide-col':'hideCol','show-cols':'showCols'})[action];
 const path=icons[name];return path?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`:original;
}
function ribbon(){
 const chosenFont=getEffectiveStyle(sheet(),activeCell).fontFamily||'Aptos';
 const chosenSize=getEffectiveStyle(sheet(),activeCell).fontSize||11;
 const fontTools='<div class="font-selectors"><div class="font-choice"><select class="ribbon-font-picker-native" id="font-family-select" tabindex="-1" aria-label="Шрифт">'+
  FONT_TOP.concat(FONT_OTHERS).map(name=>'<option value="'+esc(name)+'"'+(name===chosenFont?' selected':'')+'>'+esc(name)+'</option>').join('')+
  '</select><button type="button" class="font-picker-trigger" data-action="font-menu" id="font-picker-trigger" aria-haspopup="listbox" aria-label="Выбор шрифта: '+esc(chosenFont)+'" aria-expanded="'+fontDropdownOpen+'"'+(fontDropdownOpen?' aria-controls="qo-sheet-font-options"':'')+'><span class="font-picker-name" style="font-family:'+esc(chosenFont)+',sans-serif">'+esc(chosenFont)+'</span><span class="font-picker-chevron" aria-hidden="true"><svg viewBox="0 0 20 20" focusable="false"><path d="m5 7.5 5 5 5-5"/></svg></span></button></div><select class="ribbon-font-size" id="font-size-select" title="Размер шрифта" aria-label="Размер шрифта">'+
  [8,9,10,11,12,14,16,18,20,24,28,32,36,48,72].map(value=>'<option value="'+value+'"'+(value===chosenSize?' selected':'')+'>'+value+'</option>').join('')+'</select></div>';
 const tabs=[['home','Главная'],['edit','Правка'],['insert','Вставка'],['formula','Формулы'],['data','Данные'],['view','Вид'],['file','Файл']];
 const labeled=new Set();
 const button=(action,label,icon='',extra='')=>{if(activeRibbon==='file')return qoWorkButton(action,label,({'save':'save','save-as':'save','open-disk':'folder-open',backup:'archive',import:'upload',csv:'download',xlsx:'download','print-open':'printer'})[action],'',action==='save'?'named-primary':'named-command');if(action==='formula-fn')icon='<span class="formula-fn-name">'+esc(label)+'</span>';const value=qoButtonValue(extra),pressed=qoToolState(action,value),disabled=['undo','redo'].includes(action)&&!(action==='undo'?undoStacks:redoStacks).get(book()?.id)?.length;return `<button type="button" data-qo-command="tool" class="tool-btn ${pressed===true?'is-active':''} ${action==='formula-fn'?'is-formula-fn':''} ${labeled.has(action)?'is-labeled':''}" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}"${pressed!==null?` aria-pressed="${pressed}"`:''}${disabled?' disabled aria-disabled="true"':''} ${extra}><span class="tool-symbol" aria-hidden="true">${toolIcon(action,icon,extra)}</span><span class="tool-label">${esc(label)}</span></button>`;};
 const group=(name,buttons)=>`<section class="ribbon-group ${name==='Шрифт'?'font-group':name==='Выравнивание'?'alignment-group':''}" aria-label="${esc(name)}"><div class="ribbon-group-content" data-qo-command-group="toolbar">${buttons}</div><div class="group-name">${esc(name)}</div></section>`;
 const colorTools=button('text-palette','Цвет текста','A')+button('fill-palette','Заливка ячеек','▰');
 let contents='';
 if(activeRibbon==='home')contents=
 group('Буфер',button('undo','Отменить','↶')+button('redo','Повторить','↷')+button('copy','Копировать','▢')+button('paste-values','Вставить значения','123')+button('clear','Очистить содержимое','⌫'))+
 group('Шрифт',fontTools+'<div class="font-action-row">'+button('bold','Жирный','<b class="font-letter">Ж</b>')+button('italic','Курсив','<i class="font-letter">К</i>')+button('underline','Подчёркнутый','<span class="font-letter underlined">Ч</span>')+button('strike','Зачёркнутый','<span class="font-letter struck">З</span>')+colorTools+'</div>')+
 group('Выравнивание','<div class="align-rows"><div class="align-row vertical">'+button('valign','По верхнему краю ячейки','▔','data-value="top"')+button('valign','По вертикальному центру','≡','data-value="center"')+button('valign','По нижнему краю ячейки','▁','data-value="bottom"')+'</div><div class="align-row horizontal">'+button('align','По левому краю','≡','data-value="left"')+button('align','По центру','≡','data-value="center"')+button('align','По правому краю','≡','data-value="right"')+'</div></div>')+
 group('Число',button('format','Общий','123','data-value="general"')+button('format','Рубли','₽','data-value="currency"')+button('format','Проценты','%','data-value="percent"')+button('format','Целое число','0','data-value="integer"')+button('format','Дата','📅','data-value="date"')+button('format','Время','⏱','data-value="time"')+button('format','Дата и время','◷','data-value="datetime"')+button('format','Длительность','◴','data-value="duration"'))+
 group('Вычисления',button('autosum','Автосумма','Σ'))+
 group('Оформление',button('border-menu','Границы','□')+button('merge-cells','Объединить ячейки','▣')+button('unmerge-cells','Разъединить','▤')+button('wrap','Перенос текста','↵')+button('conditional-open','Условное форматирование','▦')+button('clear-format','Сбросить формат','⟲'));
 if(activeRibbon==='edit')contents=
 group('История',button('undo','Отменить','↶')+button('redo','Повторить','↷'))+
 group('Ячейки',button('copy','Копировать','▢')+button('paste-values','Вставить значения','123')+button('clear','Очистить содержимое','⌫')+button('clear-format','Сбросить формат','⟲'))+
 group('Заполнение',button('fill-down','Заполнить вниз','↓')+button('fill-up','Заполнить вверх','↑')+button('fill-right','Заполнить вправо','→')+button('fill-left','Заполнить влево','←'))+
 group('Поиск',button('find-open','Найти / заменить','⌕'));
 if(activeRibbon==='formula')contents=
 group('Итоги',button('autosum','Автосумма','Σ')+['SUM','AVERAGE','MIN','MAX','COUNT'].map(fn=>button('formula-fn',fn,'ƒx',`data-fn="${fn}"`)).join(''))+
 group('Условия', ['SUMIF','SUMIFS','COUNTIF','COUNTIFS','AVERAGEIFS'].map(fn=>button('formula-fn',fn,'ƒx',`data-fn="${fn}"`)).join(''))+
 group('Поиск', ['VLOOKUP','HLOOKUP','XLOOKUP','INDEX','MATCH'].map(fn=>button('formula-fn',fn,'ƒx',`data-fn="${fn}"`)).join(''))+
 group('Текст', ['LEFT','RIGHT','MID','TEXTJOIN'].map(fn=>button('formula-fn',fn,'ƒx',`data-fn="${fn}"`)).join(''));
 if(activeRibbon==='data')contents=group('Умная таблица',button('smart-create','Преобразовать выделение в таблицу','▦')+button('smart-add-row','Добавить строку','+')+button('smart-remove','Преобразовать в диапазон','×'))+group('Сортировка',button('sort-asc','А → Я','↑')+button('sort-desc','Я → А','↓'))+group('Фильтр',button('filter-toggle','Автофильтр','⏷')+button('filter-clear-all','Сбросить условия фильтра','×'))+group('Очистка данных',button('text-to-columns','Текст по столбцам','⇥')+button('remove-duplicates','Удалить дубликаты','≡'))+group('Проверка',button('validation-open','Проверка данных','✓'))+group('Импорт и экспорт',button('import','Открыть','↥')+button('csv','CSV','⇩')+button('xlsx','XLSX','⇩'));
 if(activeRibbon==='insert')contents=group('Отметки',button('insert-checkbox','Вставить чекбокс','☑'))+group('Ссылки',button('insert-link','Вставить или изменить гиперссылку','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.72-1.71"/></svg>'))+group('Структура',button('insert-row','Вставить выбранные строки','+')+button('delete-row','Удалить выбранные строки','×')+button('insert-col','Вставить выбранные столбцы','+')+button('delete-col','Удалить выбранные столбцы','×'))+group('Диаграммы',button('chart-bar','Столбчатая диаграмма','▥')+
  button('chart-stacked','С накоплением','▥')+
  button('chart-stacked100','С накоплением 100%','▥')+button('chart-line','Линейная диаграмма','⌁')+button('chart-scatter','Точечная XY','·')+button('chart-pie','Круговая диаграмма','◉')+button('charts-open','Мои диаграммы','▣'))+group('Листы',button('sheet-add','Новый лист','+'));
 if(activeRibbon==='view')contents=group('Печать',button('print-open','Печать таблицы','▤'))+group('Закрепление',button('freeze-row','Верхняя строка','▔')+button('freeze-col','Первый столбец','▏')+button('freeze-at','По выбранной ячейке','◧')+button('freeze-clear','Снять закрепление','×'))+group('Размеры',button('column-width','Ширина столбца','↔')+button('column-fit','Автоподбор ширины','⇥')+button('row-height','Высота строки','↕')+button('row-reset','Стандартная высота','↺'))+group('Скрытие',button('hide-row','Скрыть строку','−')+button('show-rows','Показать строки','+')+button('hide-col','Скрыть столбец','−')+button('show-cols','Показать столбцы','+'))+group('Переход',button('goto','В начало','⌂','data-ref="A1"')+button('goto','Строка 100','↧','data-ref="A100"')+button('goto','Столбец Z','↦','data-ref="Z1"'))+group('Поиск',button('find-open','Найти','⌕'));
 if(activeRibbon==='file')contents=group('Документ',button('save','Сохранить QBOOK','⇩')+button('save-as','Сохранить QBOOK как','⇩')+button('open-disk','Открыть с диска','↥')+button('backup','Архив','▤')+button('import','Импорт','↥'))+group('Экспорт',button('csv','CSV','⇩')+button('xlsx','XLSX','⇩'))+group('Печать',button('print-open','Предпросмотр и печать','▤'));
 const finder=showFind?`<div class="find-bar" role="search"><label>Найти <input id="find-term" value="${esc(searchTerm)}" placeholder="Текст или ID" autocomplete="off"></label><label>Где <select id="find-scope" aria-label="Область поиска"><option value="sheet" ${searchScope==='sheet'?'selected':''}>Этот лист</option><option value="book" ${searchScope==='book'?'selected':''}>Вся книга</option></select></label><button data-action="find-next" title="Следующее совпадение">Далее ↵</button><button data-action="find-all" title="Показать найденные ячейки">Результаты</button><label>Заменить на <input id="replace-term" value="${esc(replaceTerm)}" placeholder="Новое значение" autocomplete="off"></label><button data-action="replace-all" title="Только текущий лист">Заменить здесь</button><button data-action="replace-preview" title="Проверить ячейки и выбрать замены">Предпросмотр замены</button><button data-action="find-close" aria-label="Закрыть поиск" title="Закрыть">${qoWorkIcon('x',16)}</button></div>`:'';
 const tabstrip=`<div class="ribbon-tabs" data-qo-command-group="modes" role="tablist" aria-label="Инструменты таблицы">${tabs.map(([id,name])=>`<button type="button" data-qo-command="mode" role="tab" id="qo-sheet-tab-${id}" aria-controls="qo-sheet-tabpanel" tabindex="${activeRibbon===id?0:-1}" aria-selected="${activeRibbon===id}" class="${activeRibbon===id?'chosen':''}" data-action="ribbon" data-target="${id}">${name}</button>`).join('')}<button type="button" class="qo-help-tab" data-action="help-open" aria-haspopup="dialog">Справка</button></div>`;
 const expanded=qx4Pref('sheet','ribbonOpen',true);
 return `<div class="ribbon" data-qx4-ribbon="${expanded?'open':'closed'}">${qx4Bar('sheet',tabstrip)}<div class="ribbon-controls" ${expanded?'':'hidden'} id="qo-sheet-tabpanel" role="tabpanel" aria-labelledby="qo-sheet-tab-${activeRibbon}">${contents}</div>${bordersPopup()}${qoFontMenu()}${finder}</div>`;
}



function validationDropdown(){
 if(!sheet()||activeCell!==rangeEnd)return '';
 const rule=validationAt(sheet(),activeCell);
 if(!rule||rule.kind!=='list')return '';
 const current=getCell(sheet(),activeCell).value;
 return '<label class="validation-cell-control" title="Выберите разрешённое значение"><span>Список</span><select id="validation-cell-select" aria-label="Выбрать значение ячейки">'+
  '<option value="" '+(current===''?'selected':'')+'>— Выберите —</option>'+
  rule.options.map(value=>'<option value="'+esc(value)+'" '+(value===current?'selected':'')+'>'+esc(value)+'</option>').join('')+
  '</select></label>';
}
function validationPanel(){
 if(!validationPanelOpen||page!=='sheet'||!sheet())return '';
 const rules=sheet().validations||[];
 const list=rules.map(rule=>'<div class="validation-rule"><div><strong>'+
   esc(rule.kind==='list'?'Выпадающий список: '+rule.options.join(', '):'Число от '+rule.min+' до '+rule.max)+
   '</strong><small>'+esc(rule.from+':'+rule.to)+'</small></div>'+
   '<button data-action="validation-delete" data-id="'+esc(rule.id)+'" aria-label="Удалить проверку" title="Удалить проверку">'+qoWorkIcon('trash',16)+'</button></div>').join('');
 return '<aside class="validation-panel" id="validation-panel" role="complementary" aria-label="Проверка данных">'+
 '<header class="validation-panel-head"><strong>Проверка данных</strong><span>'+rules.length+' / 32</span>'+
 '<button data-action="validation-close" aria-label="Закрыть проверку данных" title="Закрыть проверку данных">'+qoWorkIcon('x',16)+'</button></header>'+
 '<div class="validation-form"><small>Выделенный диапазон: '+esc(activeCell===rangeEnd?activeCell:activeCell+':'+rangeEnd)+'</small>'+
 '<label>Тип правила <select id="validation-kind"><option value="list">Выпадающий список</option><option value="number">Число в диапазоне</option></select></label>'+
 '<label id="validation-list-row">Элементы списка <textarea id="validation-list" rows="3" placeholder="Да; Нет; Не определено"></textarea></label>'+
 '<div id="validation-number-row" hidden><label>Минимум <input id="validation-min" type="number" step="any" value="0"></label>'+
 '<label>Максимум <input id="validation-max" type="number" step="any" value="100"></label></div>'+
 '<button class="validation-add" data-action="validation-add">Добавить правило</button></div>'+
 '<div class="validation-rules"><h4>Правила текущего листа</h4>'+ (list||'<p>Нет правил. Выделите нужные ячейки и добавьте первое.</p>')+'</div>'+
 '<div class="validation-note">Пустое значение разрешено; неверный ручной ввод и вставка блокируются. Формулы не ограничены до вычисления. В XLSX переносятся простые списки и числовые ограничения; для полной копии сохраняйте .qbook.</div></aside>';
}
function createValidationFromPanel(){
 if(!sheet())return;
 commitEditor();
 try{
  const kind=document.querySelector('#validation-kind')?.value;
  const payload=kind==='list'?document.querySelector('#validation-list')?.value||'':
   (document.querySelector('#validation-min')?.value||'')+';'+(document.querySelector('#validation-max')?.value||'');
  transact(()=>addDataRule(sheet(),activeCell,rangeEnd,kind,payload));
  render();status('Проверка данных установлена');
 }catch(err){status(err.message||'Невозможно установить проверку',true);}
}

function conditionalPanel(){
 if(!conditionalPanelOpen||page!=='sheet'||!sheet())return '';
 const kinds={gt:'Больше чем',lt:'Меньше чем',eq:'Равно',contains:'Содержит текст',scale:'Цветовая шкала'};
 const rules=sheet().conditionalRules||[];
 const list=rules.map(rule=>{
  const caption=rule.kind==='scale'?'Шкала от малого к большому':kinds[rule.kind]+' '+rule.target;
  return '<div class="cf-rule"><span class="cf-rule-swatch" style="background:'+(rule.kind==='scale'?'linear-gradient(90deg,'+(rule.lowColor||'#f7e2dc')+','+(rule.highColor||'#5fb486')+')':rule.color)+'"></span>'+
    '<div class="cf-rule-label"><strong>'+esc(caption)+'</strong><small>'+esc(rule.from+':'+rule.to)+'</small></div>'+
    '<button data-action="conditional-remove" data-id="'+esc(rule.id)+'" aria-label="Удалить правило" title="Удалить правило">'+qoWorkIcon('trash',16)+'</button></div>';
 }).join('');
 return '<aside class="cf-panel" id="cf-panel" role="complementary" aria-label="Условное форматирование">'+
   '<header class="cf-head"><strong>Условное форматирование</strong><span>'+rules.length+' / 24</span>'+
   '<button data-action="conditional-close" aria-label="Закрыть правила" title="Закрыть правила">'+qoWorkIcon('x',16)+'</button></header>'+
   '<div class="cf-form"><small>Новый диапазон: '+esc(activeCell===rangeEnd?activeCell:activeCell+':'+rangeEnd)+'</small>'+
   '<label>Условие <select id="cf-kind">'+Object.entries(kinds).map(([key,v])=>'<option value="'+key+'">'+v+'</option>').join('')+'</select></label>'+
   '<label id="cf-threshold-label">Значение <input id="cf-threshold" value="0" maxlength="150" placeholder="Число или фрагмент текста"></label>'+
   '<label id="cf-color-label">Цвет <input type="color" id="cf-color" value="#e2f2dc" aria-label="Цвет выделения"></label>'+
   '<button class="cf-add" data-action="conditional-add">Применить к выделению</button></div>'+
   '<div class="cf-rules"><h4>Правила листа</h4>'+(list||'<p>Пока нет правил. Выделите ячейки и задайте условие.</p>')+'</div>'+
   '<div class="cf-note">Значения и ручное оформление не изменяются. В XLSX переносятся простые условия и двухцветные шкалы; для полной копии сохраняйте .qbook.</div></aside>';
}
function addSelectedCondition(){
 if(!sheet())return;
 commitEditor();
 try{
  const kind=document.getElementById('cf-kind')?.value;
  const threshold=document.getElementById('cf-threshold')?.value||'';
  const color=document.getElementById('cf-color')?.value||'#e2f2dc';
  transact(()=>addConditionalRule(sheet(),activeCell,rangeEnd,kind,threshold,color));
  render();status('Правило условного форматирования добавлено');
 }catch(err){status(err.message||'Правило не создано',true);}
}

function chartPanel(){
 if(!chartDrawerOpen||page!=='sheet'||!book())return '';
 const saved=sheet().charts||[],selected=saved.find(c=>c.id===selectedChartId)||saved[0]||null;
 if(selected)selectedChartId=selected.id;
 let display='<section class="chart-empty qx4-chart-empty"><strong>Создать диаграмму из выделения</strong><p>Для линейной диаграммы выделите подписи и числовой ряд, для точечной — два числовых столбца X и Y.</p><div>'+qx4Tool('chart-line','Линейная','chart-line')+qx4Tool('chart-scatter','Точечная XY','chart-scatter')+'</div></section>';
 if(selected){try{display=chartSVG(chartData(book(),sheet(),selected,{allowEmpty:true}),selected.type,chartOptions(selected));}
  catch(err){display='<div class="chart-error">'+esc(err.message)+'</div>';}}
 const kinds={bar:'Столбчатая',stacked:'С накоплением',stacked100:'С накоплением 100%',line:'Линейная',scatter:'Точечная XY',pie:'Круговая'};
 const choices=saved.map(c=>'<button class="chart-choice '+(selected?.id===c.id?'active':'')+'" data-action="chart-open" data-id="'+esc(c.id)+'">'+esc(c.title)+'</button>').join('');
 const cfg=selected?chartOptions(selected):null,kind=selected?.type;
 const trendControls=selected&&kind==='scatter'?
  '<div class="chart-trend-controls"><strong>Аппроксимация XY</strong>'+
  '<label class="qo-choice"><input id="chart-trendline" type="checkbox" '+(cfg.trendline?'checked':'')+'><span>Линия тренда</span></label>'+
  '<label>Модель <select id="chart-trend-type" aria-label="Модель тренда">'+
  '<option value="linear" '+((cfg.trendType||'linear')==='linear'?'selected':'')+'>Линейная (1-я степень)</option>'+
  '<option value="quadratic" '+(cfg.trendType==='quadratic'?'selected':'')+'>Полиномиальная (2-я степень)</option>'+
  '</select></label>'+
  '<label class="qo-choice"><input id="chart-trend-equation" type="checkbox" '+(cfg.trendEquation?'checked':'')+'><span>Показать уравнение</span></label>'+
  '<label class="qo-choice"><input id="chart-trend-r2" type="checkbox" '+(cfg.trendR2?'checked':'')+'><span>Показать R²</span></label>'+
  (cfg.trendline?(()=>{
   try{
    const data=chartData(book(),sheet(),selected,{allowEmpty:true});
    if(!data.series?.some(s=>s.points.length))return '<small>Заполните числовые X и Y для расчёта тренда.</small>';
    return '<div class="chart-regression-results">'+data.series.map(item=>{
     const linear=linearRegression(item.points),quadratic=quadraticRegression(item.points),
      current=(cfg.trendType||'linear')==='quadratic'?quadratic:linear,
      equation=(cfg.trendType||'linear')==='quadratic'?quadraticLabel:regressionLabel;
     return '<div><b>'+esc(item.name)+'</b>: '+
      (current?esc(equation(current)):'невозможно рассчитать выбранную модель')+
      '<div>R² линейный: '+(linear?linear.r2.toFixed(4):'недоступен')+'</div>'+
      '<div>R² квадратичный: '+(quadratic?quadratic.r2.toFixed(4):'недоступен')+'</div>'+
      (linear&&quadratic?'<small>ΔR² = '+(quadratic.r2-linear.r2).toFixed(4)+
       ' (увеличение степени модели)</small>':'')+'</div>';
    }).join('')+'</div>';
   }catch(err){return '<small>'+esc(err.message)+'</small>';}
  })():'')+'</div>':'';
 const formatControls=selected?'<div class="chart-format" aria-label="Оформление диаграммы">'+
  '<strong>Оформление</strong><label class="qo-choice"><input id="chart-labels" type="checkbox" '+(cfg.labels?'checked':'')+'><span>Подписи значений</span></label>'+
  '<label>Легенда <select id="chart-legend">'+[['none','Скрыта'],['bottom','Снизу'],['right','Справа']].map(([v,label])=>'<option value="'+v+'" '+(cfg.legend===v?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
  (kind!=='pie'?'<label class="qo-choice"><input id="chart-grid" type="checkbox" '+(cfg.grid?'checked':'')+'><span>Линии сетки</span></label>'+
  (kind==='stacked100'?
   '<small>Процентная ось автоматически ограничена диапазоном 0–100%. Сумма в каждой категории должна быть положительной.</small>':
  '<div class="chart-axis-fields"><label>'+(kind==='scatter'?'Минимум Y':'Минимум оси')+' <input id="chart-axis-min" type="number" step="any" placeholder="Авто" value="'+(cfg.min??'')+'"></label>'+
  '<label>'+(kind==='scatter'?'Максимум Y':'Максимум оси')+' <input id="chart-axis-max" type="number" step="any" placeholder="Авто" value="'+(cfg.max??'')+'"></label>'+
  '<button data-action="chart-axis-save">Применить оси</button></div>'):'')+
  (kind!=='pie'?'<div class="chart-colors"><small>Цвета рядов</small>'+
    Array.from({length:Math.max(1,rectangle(selected.from,selected.to).c2-rectangle(selected.from,selected.to).c1)},(_,i)=>
    '<label>Ряд '+(i+1)+' <input type="color" data-chart-color="'+i+'" aria-label="Цвет ряда '+(i+1)+'" value="'+(cfg.colors[i]||CHART_COLORS[i])+'"></label>').join('')+'</div>':'')+
  trendControls+'<button data-action="chart-style-reset" class="chart-reset">Сбросить оформление</button></div>':'';
 const settings=selected?'<div class="chart-settings"><label>Название <input id="chart-title" maxlength="120" value="'+esc(selected.title)+'" aria-label="Название диаграммы"></label>'+
   '<div class="chart-source"><label>Источник данных <input id="chart-range" spellcheck="false" aria-label="Диапазон диаграммы" value="'+esc(selected.from+':'+selected.to)+'" placeholder="A1:D6"></label>'+
   '<div class="chart-source-actions"><button data-action="chart-source">Применить диапазон</button><button data-action="chart-use-selection">По выделению</button></div>'+
   '<div class="chart-manual"><label>Ввод данных вручную <textarea id="chart-manual-data" placeholder="Категория&#10;Пн&#9;5&#10;Вт&#9;7" aria-label="Ввод данных для диаграммы"></textarea></label>'+
   '<div class="chart-source-actions"><button data-action="chart-manual-apply">Вставить в лист и обновить источник</button></div></div></div>'+
   '<div class="chart-kinds">'+
   Object.entries(kinds).map(([key,label])=>'<button data-action="chart-type" data-type="'+key+'" class="'+(selected.type===key?'active':'')+'">'+label+'</button>').join('')+'</div>'+
   '<small>'+(kind==='scatter'?
   'Точечная XY: первый столбец — числовые X, следующие 1–4 столбца — числовые Y. Значения X не обязаны идти по порядку.':
   'Первый столбец — категории, следующие 1–4 столбца — числовые ряды. Круговая — один ряд. Можно создать диаграмму до заполнения данных.')+
   '</small></div>'+formatControls:'';
 return '<aside id="chart-panel" class="chart-panel" role="complementary" aria-label="Диаграммы листа">'+
   '<header class="chart-panel-head"><strong>Диаграммы</strong><span>'+saved.length+' / 30</span><button data-action="chart-close" aria-label="Закрыть диаграммы" title="Закрыть диаграммы">'+qoWorkIcon('x',16)+'</button></header>'+
   '<nav class="chart-list">'+(choices||'<span>На листе пока нет диаграмм</span>')+'</nav>'+
   settings+'<div id="chart-preview" class="chart-preview">'+display+'</div>'+
   (selected?'<div class="chart-panel-foot"><button data-action="chart-delete">Удалить диаграмму</button><span>Столбчатые, накопительные, линейные и точечные XY (до 4 рядов) и круговые (1 ряд) сохраняются в XLSX. Резервная копия — .qbook.</span></div>':'')+'</aside>';
}
function refreshChartPreview(){
 const el=document.getElementById('chart-preview');if(!el||!book())return;
 const c=(sheet().charts||[]).find(x=>x.id===selectedChartId);if(!c)return;
 try{el.innerHTML=chartSVG(chartData(book(),sheet(),c,{allowEmpty:true}),c.type,chartOptions(c));}
 catch(err){el.innerHTML='<div class="chart-error">'+esc(err.message)+'</div>';}
}
/** Charts are sheet children, not side-panel previews. The overlay lives beside the
 * virtualized grid canvas, so scroll does not rebuild or detach it. */
function refreshSheetCharts(){
 const layer=document.getElementById('grid-charts-layer');
 if(!layer||!book()||!sheet())return;
 const view=document.getElementById('grid-scroll'),s=sheet();
 layer.style.width=document.getElementById('grid-canvas')?.style.width||'100%';
 layer.style.height=document.getElementById('grid-canvas')?.style.height||'100%';
 layer.innerHTML=(s.charts||[]).map((chart,i)=>{
  const layout=chartLayout(s,chart,i);
  let content='';
  try{content=chartSVG(chartData(book(),s,chart,{allowEmpty:true}),chart.type,chartOptions(chart));}
  catch(err){content='<div class="chart-error">'+esc(err.message)+'</div>';}
  return '<section class="qo-sheet-chart'+(chart.id===selectedChartId?' is-chart-selected':'')+
   '" data-id="'+esc(chart.id)+'" style="left:'+layout.x+'px;top:'+layout.y+
   'px;width:'+layout.width+'px;height:'+layout.height+'px" role="group" aria-label="Диаграмма: '+esc(chart.title)+'">'+
   '<div class="qo-chart-toolbar"><span class="qo-chart-move" data-chart-drag="'+esc(chart.id)+
   '" title="Перетащите, чтобы переместить диаграмму">⋮⋮ '+esc(chart.title)+'</span>'+
   '<button data-action="chart-open" data-id="'+esc(chart.id)+'" title="Настройки диаграммы" aria-label="Настройки диаграммы">'+qoWorkIcon('settings',16)+'</button>'+
   '<button data-action="chart-remove" data-id="'+esc(chart.id)+'" title="Удалить диаграмму" aria-label="Удалить диаграмму">'+qoWorkIcon('trash',16)+'</button></div>'+
   '<div class="qo-chart-body">'+content+'</div>'+
   '<span class="qo-chart-resize" data-chart-resize="'+esc(chart.id)+'" role="button" tabindex="0" aria-label="Изменить размер диаграммы" title="Потяните для изменения размера"></span></section>';
 }).join('');
}
/** Every drag is one Undo transaction; preview positions are never persisted until release. */
function startChartPointerDrag(e){
 if(e.button!==0||!sheet()||!book()||resizeDrag)return;
 const handle=e.target.closest('[data-chart-drag],[data-chart-resize]');
 if(!handle)return;
 const id=handle.dataset.chartDrag||handle.dataset.chartResize,chart=(sheet().charts||[]).find(c=>c.id===id);
 if(!chart)return;
 e.preventDefault();e.stopPropagation();mouseSelecting=false;commitEditor();
 const layout=chartLayout(sheet(),chart,(sheet().charts||[]).indexOf(chart));
 const element=[...document.querySelectorAll('.qo-sheet-chart')].find(node=>node.dataset.id===id);
 chartDrag={id,sheetId:sheet().id,kind:handle.dataset.chartResize?'resize':'move',originX:e.clientX,originY:e.clientY,
  initial:layout,next:layout,element,moved:false};
 selectedChartId=id;
}
function previewChartPointerDrag(e){
 if(!chartDrag||!sheet()||sheet().id!==chartDrag.sheetId)return;
 const d=chartDrag,dx=Math.round(e.clientX-d.originX),dy=Math.round(e.clientY-d.originY);
 if(Math.abs(dx)+Math.abs(dy)<2&&!d.moved)return;
 const {x,y}=gridGeometry(sheet()),maxX=x.at(-1),maxY=y.at(-1)-headerH;
 const v={...d.initial};
 if(d.kind==='move'){
  v.x=Math.max(rowW,Math.min(maxX-v.width,v.x+dx));
  v.y=Math.max(0,Math.min(maxY-v.height,v.y+dy));
 }else{
  v.width=Math.max(CHART_MIN_WIDTH,Math.min(1000,maxX-v.x,v.width+dx));
  v.height=Math.max(CHART_MIN_HEIGHT,Math.min(700,maxY-v.y,v.height+dy));
 }
 d.next=v;d.moved=Object.keys(v).some(k=>v[k]!==d.initial[k]);
 if(d.element){
  d.element.style.left=v.x+'px';d.element.style.top=v.y+'px';
  d.element.style.width=v.width+'px';d.element.style.height=v.height+'px';
 }
 e.preventDefault();
}
function finishChartPointerDrag(commit){
 const d=chartDrag;chartDrag=null;
 if(!d||!commit||!d.moved||sheet()?.id!==d.sheetId)return;
 try{transact(()=>changeChart(sheet(),d.id,{layout:d.next}));refreshSheetCharts();status('Положение диаграммы сохранено (Ctrl+Z — отменить)');}
 catch(err){refreshSheetCharts();status(err.message,true);}
}
function createSelectedChart(type){if(!requireSingleRange())return;
 if(!sheet())return;
 commitEditor();
 try{
  const source=suggestChartRange(sheet(),activeCell,rangeEnd,type);
  let c;transact(()=>{c=addChart(book(),sheet(),type,source.from,source.to);});
  selectedChartId=c.id;chartDrawerOpen=true;render();
  status(source.mode==='empty'?'Пустая диаграмма создана: заполните категории и числа или измените источник данных.':
    source.mode==='detected'?'Диаграмма создана: редактор автоматически нашёл соседние данные.':
    'Диаграмма создана и связана с выбранными ячейками.');
 }catch(err){status(err.message||'Диаграмма не создана',true);}
}



function applyChartManualData(text){
 const chart=(sheet()?.charts||[]).find(c=>c.id===selectedChartId);if(!chart)throw Error('Диаграмма не выбрана');
 const raw=String(text||'').replace(/\u00a0/g,' ').trim();
 if(!raw)throw Error('Введите данные для диаграммы');
 const rows=raw.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
  const parts=line.includes('\t')?line.split('\t'):line.includes(';')?line.split(';'):line.split(',');
  return parts.map(v=>v.trim());
 });
 if(!rows.length)throw Error('Нет данных для вставки');
 const start=parseCell(chart.from);if(!start)throw Error('Некорректная стартовая ячейка диаграммы');
 const width=Math.max(...rows.map(r=>r.length));
 const from=cellName(start.row,start.col),to=cellName(start.row+rows.length-1,start.col+width-1);
 transact(()=>{
  rows.forEach((row,r)=>row.forEach((value,c)=>setTypedCell(sheet(),cellName(start.row+r,start.col+c),value)));
  changeChart(sheet(),selectedChartId,{from,to});
 });
 render();
 status('Данные вставлены в лист и привязаны к диаграмме');
}

function printPreviewPanel(){
 if(!printOpen||page!=='sheet'||!book())return '';
 const cfg=printSettings(sheet());let preview='',description='',canPrint=true;
 try{
  const layout=planPrint(book(),sheet());
  preview=printHTML(layout);
  description=layout.pages.length+' стр. · '+layout.range.from+':'+layout.range.to+
   ' · масштаб '+Math.round(layout.scale*100)+'%';
 }catch(error){
  canPrint=false;description=error.message||'Не удалось сформировать печатные страницы';
  preview='<div class="print-error">'+esc(description)+'</div>';
 }
 const option=(value,label,current)=>'<option value="'+value+'" '+(String(value)===String(current)?'selected':'')+'>'+label+'</option>';
 const marked=cfg.area?'Выбранная область '+cfg.area.from+':'+cfg.area.to:'Заполненная область листа';
 return '<section id="print-view" class="print-view" aria-label="Предварительный просмотр печати">'+
 '<div class="print-toolbar"><div class="print-title"><strong>Предпросмотр печати</strong><span>'+esc(description)+'</span></div>'+
 '<button data-action="print-close" aria-label="Закрыть печать" title="Закрыть печать">'+qoWorkIcon('x',16)+'</button></div>'+
 '<div class="print-layout"><aside class="print-settings">'+
 '<label>Бумага<select id="print-paper">'+option('A4','A4',cfg.paper)+option('Letter','Letter',cfg.paper)+'</select></label>'+
 '<label>Ориентация<select id="print-orientation">'+option('portrait','Книжная',cfg.orientation)+option('landscape','Альбомная',cfg.orientation)+'</select></label>'+
 '<label>Масштаб<select id="print-scale">'+[60,75,90,100,125].map(n=>option(n,n+'%',cfg.scale)).join('')+'</select></label>'+
 '<label class="qo-choice print-check"><input type="checkbox" id="print-fit" '+(cfg.fitWidth?'checked':'')+'><span>Подогнать по ширине</span></label>'+
 '<div class="print-section"><strong>Область печати</strong><small>'+esc(marked)+'</small>'+
 '<button data-action="print-use-selection">Печатать выделение</button>'+
 '<button data-action="print-use-used">Печатать заполненную область</button></div>'+
 '<p>Данные и формулы остаются в книге. Для экспорта сохраните отдельно исходный XLSX или .qbook.</p>'+
 '<button data-action="print-now" class="print-primary" '+(canPrint?'':'disabled')+'>Печатать / сохранить PDF</button>'+
 '</aside><div class="print-preview-pages">'+preview+'</div></div></section>';
}
function printSettingChange(patch){
 try{transact(()=>changePrintSettings(sheet(),patch));render();}
 catch(error){status(error.message||'Нельзя изменить параметры печати',true);}
}
function printNow(){
 try{
  const layout=planPrint(book(),sheet());
  let style=document.getElementById('print-page-rule');
  if(!style){style=document.createElement('style');style.id='print-page-rule';document.head.append(style);}
  style.textContent='@page {size: '+layout.paper+' '+layout.orientation+'; margin: 0;}';
  window.print();
 }catch(error){status(error.message||'Не удалось открыть печать',true);}
}

function dataToolPanel(){
 if(!dataTool||!sheet())return '';
 const t=dataTool,split=t.kind==='split',title=split?'Текст по столбцам':'Удалить дубликаты';
 let preview='',valid=true,summary='';
 try{
  const plan=split?
   planTextToColumns(sheet(),t.from,t.to,{delimiter:t.delimiter,overwrite:t.overwrite}):
   planRemoveDuplicates(sheet(),t.from,t.to,{header:t.header,key:t.key});
  summary=split?'Строк: '+plan.rows+' · Колонок: '+plan.cols:
   'Повторов: '+plan.removed+' · Останется: '+plan.kept;
  preview=split?'<div class="data-tool-preview">'+plan.preview.map(p=>
   '<div><b>'+p.row+'</b> '+p.fields.map(v=>'<span>'+esc(v.slice(0,60))+'</span>').join('')+'</div>').join('')+'</div>':
   '<div class="data-tool-preview"><p>'+(plan.removed?
    'Повторяющиеся строки: '+esc(plan.duplicateRows.join(', '))+(plan.removed>10?'…':''):
    'Повторов не найдено')+'</p></div>';
 }catch(err){valid=false;preview='<p class="data-tool-error">'+esc(err.message)+'</p>';}
 const controls=split?
  '<label>Разделитель <select id="data-tool-delimiter">'+
  [[';','Точка с запятой'],[',','Запятая'],['\t','Табуляция'],[' ','Пробел'],['|','Вертикальная черта']].map(([v,label])=>
   '<option value="'+esc(v)+'" '+(v===t.delimiter?'selected':'')+'>'+esc(label)+'</option>').join('')+
  '</select></label><label class="qo-choice data-tool-check"><input type="checkbox" id="data-tool-overwrite" '+
  (t.overwrite?'checked':'')+'><span>Заменять существующие ячейки справа</span></label>':
  '<label class="qo-choice data-tool-check"><input type="checkbox" id="data-tool-header" '+(t.header?'checked':'')+
  '><span>Первая строка — заголовки</span></label>'+
  '<label>Сравнивать <select id="data-tool-key"><option value="all" '+(t.key==='all'?'selected':'')+
  '>Все столбцы</option><option value="first" '+(t.key==='first'?'selected':'')+
  '>Первый столбец</option></select></label>';
 return '<aside id="data-tool-panel" class="data-tool-panel" role="dialog" aria-label="'+esc(title)+'">'+
  '<header><strong>'+esc(title)+'</strong><button data-action="data-tool-close" aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></header>'+
  '<div class="data-tool-body"><p class="data-tool-range">Диапазон: <b>'+esc(t.from+(t.from===t.to?'':':'+t.to))+
  '</b></p>'+controls+'<div class="data-tool-summary">'+esc(summary)+'</div>'+preview+
  '<p class="data-tool-caution">'+(split?'Поддерживаются кавычки CSV. Соседние ячейки не заменяются без разрешения.':
   'Строки уплотняются только внутри выделения. Формулы и объединения в нём не поддерживаются.')+
  '</p><div class="data-tool-actions"><button data-action="data-tool-close">Отмена</button>'+
  '<button class="data-tool-primary" data-action="data-tool-apply" '+(valid?'':'disabled')+
  '>Применить</button></div></div></aside>';
}
function hyperlinkPanel(){
 if(!linkEditorRef||!sheet())return '';
 const ref=linkEditorRef,cell=getCell(sheet(),ref),url=cellHyperlink(sheet(),ref)||'';
 const display=url&&cell.value===url?'':cell.value;
 return '<div class="qo-link-backdrop" data-action="link-close"><section class="qo-link-dialog" role="dialog" aria-modal="true" aria-label="Гиперссылка">'+
  '<header><div><strong>Гиперссылка</strong><small>Ячейка '+esc(ref)+'</small></div><button type="button" data-action="link-close" aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></header>'+
  '<div class="qo-link-fields"><label>Текст для отображения<input id="qo-link-label" maxlength="50000" spellcheck="false" placeholder="Например, Профиль ученика" value="'+esc(display)+'"></label>'+
  '<label>Адрес ссылки<input id="qo-link-url" maxlength="2048" type="url" spellcheck="false" placeholder="https://example.com/profile" value="'+esc(url)+'"></label>'+
  '<p>Можно вставлять адреса сайтов и почтовые ссылки mailto:. Открытие происходит в новой вкладке.</p></div>'+
  '<footer>'+(url?'<button type="button" class="qo-link-remove" data-action="link-remove">Удалить ссылку</button>':'')+
  '<button type="button" data-action="link-close">Отмена</button><button type="button" class="qo-link-primary" data-action="link-save">Сохранить ссылку</button></footer></section></div>';
}
function openLinkEditor(ref=activeCell){
 if(!sheet()||!validRef(ref))return;
 if(!commitEditor())return;
 linkEditorRef=mergeAt(sheet(),ref)?.from||ref;
 render();document.getElementById('qo-link-url')?.focus({preventScroll:true});
}
function saveLinkEditor(){
 const ref=linkEditorRef;if(!ref||!sheet())return;
 const url=document.getElementById('qo-link-url')?.value.trim()||'',
  label=document.getElementById('qo-link-label')?.value||'';
 try{transact(()=>setHyperlink(sheet(),ref,url,label));linkEditorRef=null;render();status('Гиперссылка сохранена');}
 catch(err){status(err.message,true);document.getElementById('qo-link-url')?.focus();}
}
function smartTableHelpPanel(){
 if(!smartTableHelpOpen||page!=='sheet')return '';
 return `<div class="qo-help-backdrop" data-action="help-close-backdrop"><section class="qo-smart-help qo-central-help" role="dialog" aria-modal="true" aria-label="Справка Quantum Office" tabindex="-1">
 <header><div><small>QUANTUM OFFICE</small><strong>Справка по таблицам</strong></div><button data-action="help-close" aria-label="Закрыть справку" title="Закрыть">${qoWorkIcon('x',16)}</button></header>
 <div class="qo-smart-help-body">
 <h3>Фильтр</h3><p>Фильтр временно скрывает строки, которые не соответствуют выбранным значениям или условиям. Данные остаются в ячейках и не удаляются. Условия по разным столбцам действуют одновременно.</p>
 <p><b>Применение:</b> выделяется диапазон вместе с заголовками → «Данные» → «Автофильтр» → стрелка в заголовке столбца → выбор значений → «Показать выбранные».</p>
 <p><b>Сброс:</b> «Сбросить этот столбец» или «Сбросить все фильтры».</p>
 <h3>Умная таблица</h3><p>Умная таблица — прямоугольный список с заголовком и одной записью в каждой строке. При вводе в первой строке под таблицей диапазон расширяется; оформление и формулы продолжаются.</p>
 <p><b>Создание:</b> выделяется весь список, включая заголовки → «Данные» → «Создать». Повторяющиеся названия столбцов разрешены. Допускается таблица из одного столбца.</p>
 <p><b>Расширение:</b> существующая умная таблица может быть расширена новым выделением, полностью содержащим её исходный диапазон. При расширении условия фильтра сбрасываются.</p>
 <h3>Ограничения</h3><p>Одна умная таблица на листе. Вложенные таблицы не создаются. Объединённые ячейки внутри диапазона не поддерживаются. Для отдельных списков используются разные листы.</p>
 <h3>Выбор диапазона</h3><p>Для сортировки записей вместе с контактами, ссылками и оценками выделяются все связанные столбцы. Выделение одного столбца не перемещает соседние данные.</p>
 <h3>Сохранение</h3><p>QBOOK сохраняет структуру умной таблицы. XLSX сохраняет данные, оформление, формулы и автофильтр, но не создаёт полноценный объект Excel Table.</p>
 </div></section></div>`;
}
function qxSheetFormulaKey(e){
 if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!['Escape','Enter'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Escape')e.target.value=getCell(sheet(),activeCell).value;
 // Moving focus commits via the existing change handler. Escape restores its exact raw value first.
 document.getElementById('grid-scroll')?.focus({preventScroll:true});
}
function sheetpage(){const b=book(),s=sheet();return `<main class="sheet-page">${ribbon()}<div class="formula-line"><label class="qx-formula-label" for="name-box">Перейти к</label><input id="name-box" title="Адрес ячейки или диапазон, затем Enter" aria-label="Адрес выбранной ячейки" value="${esc(activeCell===rangeEnd?activeCell:activeCell+':'+rangeEnd)}" spellcheck="false"><div id="validation-choice-slot">${validationDropdown()}</div><label class="fx-symbol" for="formula-input" title="Формула или значение">ƒx</label><input id="formula-input" title="Enter — применить, Esc — отменить ввод" aria-label="Формула или значение" spellcheck="false" value="${esc(getCell(s,activeCell).value)}" placeholder="Значение или формула (например, =SUM(A1:A9))"></div>${filterPopup()}<div id="grid-frame" class="grid-frame"><div id="grid-scroll" class="grid-scroll" tabindex="0" role="grid" aria-label="Лист ${esc(s.name)}"><div id="grid-canvas" class="grid-canvas"></div><div id="grid-charts-layer" class="grid-charts-layer" aria-label="Диаграммы на листе"></div></div><div id="grid-fill-handle" class="grid-fill-handle" role="button" aria-label="Маркер автозаполнения" title="Перетащите для продолжения значений или формул" hidden></div><div id="grid-frozen-rows" class="grid-frozen-rows" aria-label="Закреплённые строки"></div><div id="grid-frozen-cols" class="grid-frozen-cols" aria-label="Закреплённые столбцы"></div><div id="grid-col-overlay" class="grid-col-overlay" aria-label="Заголовки столбцов"></div><div id="grid-row-overlay" class="grid-row-overlay" aria-label="Заголовки строк"></div><button id="grid-corner" class="grid-corner-fixed" data-action="select-all" aria-label="Выделить весь лист" title="Выделить весь лист"></button>${palettePopup()}</div><div class="sheet-footer"><div class="sheet-tabs" role="group" aria-label="Листы книги"><button class="sheet-menu" data-action="sheet-add" title="Добавить лист" aria-label="Добавить лист">${qoWorkIcon('plus',16)}</button><button class="qo-sheet-nav-button" data-action="sheet-navigator" title="Найти и открыть лист" aria-label="Найти и открыть лист">${qoWorkIcon('sheet-list',16)}</button>${b.sheets.map(x=>`<button class="sheet-tab ${s.id===x.id?'selected':''}" aria-current="${s.id===x.id?'page':'false'}" data-action="sheet-select" data-id="${esc(x.id)}" title="Двойной щелчок — переименовать лист; правый клик — меню">${esc(x.name)}</button>`).join('')}<button class="qo-sheet-more" data-action="sheet-more" aria-label="Действия с листом" title="Действия с листом">${qoWorkIcon('ellipsis',16)}</button><button class="sheet-options" data-action="sheet-delete" title="Удалить лист" aria-label="Удалить лист">${qoWorkIcon('trash',16)}</button></div><div class="sheet-status"><span id="selection-info">${esc(activeCell)}</span><div id="selection-stats">Выделено: 1</div></div></div>${hyperlinkPanel()}${chartPanel()}${conditionalPanel()}${validationPanel()}${printPreviewPanel()}${dataToolPanel()}${smartTableHelpPanel()}</main>`;}
let qoGridResizeObserver=null;
function render(){
 const wfComingFrom=qoLastRenderedPage;
 wfCaptureWriter();
 // A full rerender can replace the workbook or grid while a pointer is down.
 if(fillDrag)endFillDrag(false);
 if(qoLastRenderedPage!==page){qoRouteRevision++;qoLastRenderedPage=page;document.getElementById('qw-dialog')?.remove();}
 qoGridResizeObserver?.disconnect();qoGridResizeObserver=null;
 qoMiniSheetHide();
 closeBulkReplacePreview();closeWorkbookSearchResults();closeSheetNavigator();clearSheetTabDrag();closeSheetContextMenu();closeFillOptions();qoCloseTheme();
 const oldStage=document.getElementById('qs-stage'),stageScroll=oldStage?ps02Anchor(oldStage):null;
 const previousGrid=document.getElementById('grid-scroll');
 if(previousGrid&&previousGrid.dataset.sheetId===sheet()?.id&&previousGrid.dataset.bookId===book()?.id){
  scrollLeft=previousGrid.scrollLeft;scrollTop=previousGrid.scrollTop;
 }
 app.innerHTML=topbar()+(page==='home'?(typeof design06HomeMarkup==='function'&&document.documentElement.dataset.qoHomeDirection?design06HomeMarkup(homepage(),document.documentElement.dataset.qoHomeDirection):typeof design05HomeMarkup==='function'?design05HomeMarkup(homepage(),document.documentElement.dataset.qoArtDirection):homepage()):page==='templates'?templatesPage():page==='sheet'&&book()?sheetpage():page==='illustrations'?'<main class="qo-document-workspace qo-education-workspace qo-illustration-workspace" data-workspace="illustrations" aria-label="Банк иллюстраций"><div class="qo-education-body"><section id="qo-illustration-library"></section></div></main>':page==='studio'?'<main id="material-studio"></main>':page==='writer'?qoWriterPage():['diagnostics','work','bank'].includes(page)?qoEducationPage(page):page==='slides'?qoSlidesPage():page==='photo'?qoPhotoPage():placeholder(page))+`<input id="qo-office-restore-file" type="file" accept=".qbackup,application/json" hidden><input id="file-picker" type="file" accept=".qbook,.qbackup,.csv,.xlsx" hidden><div id="toast" class="toast" role="status"></div>`;
 qoApplyShellLayout(app,qoShellPrefs,page);qoMeasureShellHeader();
 if(document.documentElement.dataset.qoHomeDirection && typeof design06HomeBind==='function') design06HomeBind(app,page);
 globalThis.qoDraftAttachToast?.(app.querySelector('#toast'));
 // Keep the filter dialog inside the scrollable worksheet frame, below the ribbon.
 if(page==='writer'){
  qwStudyFonts();qoWriterStats();qoWriterNavRefresh();
  const editor=document.getElementById('qo-writer-page');
  wfRestoreWriter(editor,wfComingFrom!=='writer');
  document.getElementById('qo-writer-edit-scroll').addEventListener('scroll',wfQueueWriterCapture,{passive:true});
  editor.addEventListener('keydown',qoWriterHandleKey);
  editor.addEventListener('focus',()=>document.execCommand('defaultParagraphSeparator',false,'p'));
  editor.addEventListener('blur',qoWriterRememberSelection);
  editor.addEventListener('dblclick',e=>{const eq=e.target.closest('[data-qo-equation]');if(eq)qoWriterEditFormula(eq);});
 }
 if(page==='diagnostics')qoDiagnosticMount();
 if(page==='work')qwRender();
 if(page==='bank')void qwBank();
 if(page==='studio')void materialMount();
 if(page==='illustrations')qoIllustrationMount();
 if(page==='photo'){qoPhotoRender();qoPsAfterRender();const stage=document.getElementById('qs-stage');if(stage){const same=oldStage&&oldStage.wfDoc===psSessionDoc?.id&&oldStage.wfPage===psSessionDoc?.activePageId;const a=same?stageScroll:wfPhotoAnchor();wfPhotoStage(stage);if(a)ps02PlaceAnchor(stage,a);}}
 document.title='Quantum Office '+QO_RELEASE_VERSION+' — '+({writer:'Тексты',slides:'Презентации',photo:'Фото',sheet:'Таблицы',home:'Обзор',templates:'Шаблоны',diagnostics:'Диагностики',work:'Конструктор заданий',bank:'Банк заданий',illustrations:'Банк иллюстраций',studio:'Студия'}[page]||'Офис');
 const filterDialog=app.querySelector('.qo-filter-popup'),frame=app.querySelector('#grid-frame');
 if(filterDialog&&frame)frame.append(filterDialog);
 if(page==='sheet'&&book()){const view=document.getElementById('grid-scroll');view.dataset.sheetId=sheet().id;view.dataset.bookId=book().id;wfSheetOpened=true;
 // Materialize virtual canvas before restoring scrollTop to avoid Chromium clamp to 0.
 const canvas=view.querySelector('#grid-canvas'),geometry=gridGeometry(sheet());
 canvas.style.width=geometry.x[geometry.x.length-1]+'px';
 canvas.style.height=(geometry.y[geometry.y.length-1]-headerH)+'px';
 const freezeHeight=qoFrozenHeight(sheet());
 view.style.top=(headerH+freezeHeight)+'px';
 view.scrollLeft=scrollLeft;view.scrollTop=Math.max(scrollTop,freezeHeight);scrollTop=view.scrollTop;
 view.addEventListener('scroll',()=>{
  // Detached views can still dispatch queued scroll events after switching books.
  if(!view.isConnected||view.dataset.sheetId!==sheet()?.id)return;
  scrollLeft=view.scrollLeft;scrollTop=view.scrollTop;
  if(view._gridFrame)return;
  view._gridFrame=requestAnimationFrame(()=>{
   view._gridFrame=null;
   if(view.isConnected&&view.dataset.sheetId===sheet()?.id)drawGrid(true);
  });
 },{passive:true});drawGrid();
 // Virtualized rows/columns must be materialized again when the actual viewport changes.
 if(typeof ResizeObserver==='function'){let width=view.clientWidth,height=view.clientHeight;qoGridResizeObserver=new ResizeObserver(()=>{if(!view.isConnected||view.dataset.sheetId!==sheet()?.id)return;const w=view.clientWidth,h=view.clientHeight;if(w===width&&h===height)return;width=w;height=h;drawGrid();refreshSheetCharts();});qoGridResizeObserver.observe(view);}
 refreshSheetCharts();updateSelectionStats();}updateSaveIndicator();syncHistoryButtons();}
let frozenRowScrollX=null;
function refreshFillHandle(){
 const handle=document.getElementById('grid-fill-handle'),frame=document.getElementById('grid-frame');
 if(!handle||!frame)return;
 const rects=selectedRects();
 if(page!=='sheet'||!sheet()||editing||rects.length!==1||fillDrag){
  handle.hidden=true;return;
 }
 const r=rects[0];
 if((r.r2-r.r1+1)*(r.c2-r.c1+1)>10000){handle.hidden=true;return;}
 const end=cellName(r.r2,r.c2),cell=Array.from(frame.querySelectorAll('.grid-cell')).find(el=>el.dataset.ref===end);
 if(!cell){handle.hidden=true;return;}
 const view=frame.querySelector('#grid-scroll');if(!view){handle.hidden=true;return;}
 const box=cell.getBoundingClientRect(),parent=frame.getBoundingClientRect(),vr=view.getBoundingClientRect(),
  sx=parent.width/(frame.offsetWidth||parent.width)||1,sy=parent.height/(frame.offsetHeight||parent.height)||1,
  left=vr.left+(view.clientLeft+rowW)*sx,top=vr.top+(view.clientTop+headerH+qoFrozenHeight())*sy,
  right=vr.left+(view.clientLeft+view.clientWidth)*sx,bottom=vr.top+(view.clientTop+view.clientHeight)*sy;
 if(box.right<=left||box.left>=right||box.bottom<=top||box.top>=bottom){handle.hidden=true;return;}
 handle.hidden=false;
 const hw=handle.offsetWidth,hh=handle.offsetHeight;
 handle.style.left=Math.max((left-parent.left)/sx,Math.min((box.right-parent.left)/sx-hw/2,(right-parent.left)/sx-hw))+'px';
 handle.style.top=Math.max((top-parent.top)/sy,Math.min((box.bottom-parent.top)/sy-hh/2,(bottom-parent.top)/sy-hh))+'px';
}
function showFillDragPreview(){
 const d=fillDrag,source=d?.source,area=d?.area;
 for(const el of document.querySelectorAll('.grid-cell')){
  const p=parseCell(el.dataset.ref);
  const inDestination=p&&area&&p.row>=area.r1&&p.row<=area.r2&&p.col>=area.c1&&p.col<=area.c2;
  const inSource=p&&source&&p.row>=source.r1&&p.row<=source.r2&&p.col>=source.c1&&p.col<=source.c2;
  el.classList.toggle('fill-preview',!!inDestination&&!inSource);
 }
}
function fillDragTargetAt(x,y){
 const d=fillDrag,view=document.getElementById('grid-scroll');
 if(!d||!sheet()||!view)return;
 const box=view.getBoundingClientRect();
 const sx=Math.max(box.left+rowW+2,Math.min(box.right-7,x));
 const sy=Math.max(box.top+headerH+2,Math.min(box.bottom-7,y));
 const node=document.elementFromPoint(sx,sy)?.closest('.grid-cell');
 let p=parseCell(node?.dataset.ref);
 // The pointer may be over a scrollbar, frozen overlay or outside the viewport.
 // Use grid geometry in that case rather than losing the drag at the boundary.
 if(!p){
  const {x:gx,y:gy}=gridGeometry(sheet());
  p={row:firstVisibleIndex(gy,view.scrollTop+sy-box.top+headerH),
     col:firstVisibleIndex(gx,view.scrollLeft+sx-box.left)};
 }
 if(!p||!rowVisible(sheet(),p.row)||!columnVisible(sheet(),p.col))return;
 const a=d.source;
 const candidates=[
  {direction:'up',distance:Math.max(0,a.r1-p.row),target:p.row},
  {direction:'down',distance:Math.max(0,p.row-a.r2),target:p.row},
  {direction:'left',distance:Math.max(0,a.c1-p.col),target:p.col},
  {direction:'right',distance:Math.max(0,p.col-a.c2),target:p.col}
 ];
 const winner=candidates.reduce((best,part)=>part.distance>best.distance?part:best);
 const direction=winner.distance?winner.direction:null,target=direction?winner.target:null;
 if(direction===d.direction&&target===d.target)return;
 d.direction=direction;d.target=target;
 d.area=direction?{
  r1:direction==='up'?target:a.r1,c1:direction==='left'?target:a.c1,
  r2:direction==='down'?target:a.r2,c2:direction==='right'?target:a.c2
 }:null;
 showFillDragPreview();
}
// Scroll while a drag remains near or beyond the visible grid boundary.
// Each frame resolves the target against the newly scrolled virtual grid.
let fillScrollFrame=null;
function startFillAutoScroll(){
 if(fillScrollFrame!==null)return;
 const frame=()=>{
  fillScrollFrame=null;
  const d=fillDrag,view=document.getElementById('grid-scroll');
  if(!d||!view)return;
  const box=view.getBoundingClientRect(),edge=25;
  const axisSpeed=(point,min,max)=>point<min+edge?
   -Math.min(36,Math.ceil((min+edge-point)/3)):
   point>max-edge?Math.min(36,Math.ceil((point-(max-edge))/3)):0;
  const dx=axisSpeed(d.pointerX,box.left+rowW,box.right-8),
   dy=axisSpeed(d.pointerY,box.top+headerH,box.bottom-8);
  if(dx||dy){
   const previousX=view.scrollLeft,previousY=view.scrollTop;
   view.scrollLeft+=dx;view.scrollTop+=dy;
   if(previousX!==view.scrollLeft||previousY!==view.scrollTop)
    fillDragTargetAt(d.pointerX,d.pointerY);
  }
  fillScrollFrame=requestAnimationFrame(frame);
 };
 fillScrollFrame=requestAnimationFrame(frame);
}
// TASK125: compact options appear only after a fill-drag, not in the ribbon.
let pendingFillOptions=null;
function closeFillOptions(){
 document.getElementById('qo-fill-options')?.remove();
 pendingFillOptions=null;
}
function selectFillOption(mode){
 const d=pendingFillOptions,b=book();
 if(!d||!b||b.id!==d.bookId||undoStacks.get(b.id)?.at(-1)!==d.undoSnapshot){
  closeFillOptions();return;
 }
 try{
  const baseSheet=d.undoSnapshot.sheets.find(x=>x.id===d.sheetId),
   destination=b.sheets.find(x=>x.id===d.sheetId);
  if(!baseSheet||!destination)throw Error('Исходный лист больше недоступен');
  const rewritten=structuredClone(baseSheet);
  const out=extendFillHandle(rewritten,cellName(d.source.r1,d.source.c1),
   cellName(d.source.r2,d.source.c2),d.direction,d.target,mode);
  const before=structuredClone(b);
  destination.cells=rewritten.cells;
  try{
   invalidateGridGeometry(destination);
   recalculator.reconcile(b,before);
  }catch(err){
   destination.cells=before.sheets.find(x=>x.id===d.sheetId).cells;
   invalidateGridGeometry(destination);recalculator.reset();throw err;
  }
  changed();setSelection(out.from,out.to);
  status(({auto:'Ряд продолжен',copy:'Ячейки скопированы',
   formats:'Скопировано только оформление',values:'Заполнено без изменения оформления'})[mode]);
  closeFillOptions();
 }catch(err){status(err.message,true);}
}
function showFillOptions(d,mode){
 closeFillOptions();
 const b=book(),snapshot=undoStacks.get(b?.id)?.at(-1);
 if(!b||!snapshot)return;
 pendingFillOptions={...d,bookId:b.id,undoSnapshot:snapshot};
 const holder=document.createElement('div');holder.id='qo-fill-options';
 holder.className='qo-fill-options';
 holder.innerHTML=`<button type="button" class="qo-fill-options-button" aria-label="Параметры автозаполнения" title="Выбрать режим автозаполнения" aria-expanded="false">${qoWorkIcon('chevron-down',16)}</button>
  <div class="qo-fill-options-menu" role="menu" hidden>
   <button type="button" role="menuitem" data-fill-mode="auto">Продолжить ряд</button>
   <button type="button" role="menuitem" data-fill-mode="copy">Копировать ячейки</button>
   <button type="button" role="menuitem" data-fill-mode="formats">Только оформление</button>
   <button type="button" role="menuitem" data-fill-mode="values">Без оформления</button>
  </div>`;
 document.body.append(holder);
 const left=Math.max(8,Math.min(window.innerWidth-37,d.pointerX+6));
 const top=Math.max(8,Math.min(window.innerHeight-34,d.pointerY+6));
 holder.style.left=left+'px';holder.style.top=top+'px';
 holder.querySelector('.qo-fill-options-button').addEventListener('click',()=>{
  const pop=holder.querySelector('.qo-fill-options-menu');pop.hidden=!pop.hidden;
  holder.querySelector('.qo-fill-options-button').setAttribute('aria-expanded',String(!pop.hidden));
  if(!pop.hidden){
   pop.style.left=Math.min(0,window.innerWidth-left-222)+'px';
   pop.style.top=(top+205>window.innerHeight?'-204px':'26px');
  }
 });
 holder.querySelectorAll('[data-fill-mode]').forEach(btn=>btn.addEventListener('click',()=>selectFillOption(btn.dataset.fillMode)));
}
document.addEventListener('pointerdown',e=>{
 if(pendingFillOptions&&!e.target.closest('#qo-fill-options'))closeFillOptions();
},true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&pendingFillOptions){closeFillOptions();return;}
 if(pendingFillOptions&&!e.target.closest?.('#qo-fill-options')&&!['Control','Shift','Alt','Meta'].includes(e.key))closeFillOptions();
},true);
function endFillDrag(apply,copyCells=false){
 const d=fillDrag;if(!d)return;
 fillDrag=null;
 if(fillScrollFrame!==null){cancelAnimationFrame(fillScrollFrame);fillScrollFrame=null;}
 document.body.classList.remove('is-fill-dragging');
 document.querySelectorAll('.grid-cell.fill-preview').forEach(el=>el.classList.remove('fill-preview'));
 if(apply&&page==='sheet'&&d.direction&&d.target!=null&&book()?.id===d.bookId&&sheet()?.id===d.sheetId){
  try{
   const reverse=d.direction==='up'||d.direction==='left',
    vertical=d.direction==='up'||d.direction==='down',
    edge=vertical?(reverse?d.source.r1:d.source.r2):(reverse?d.source.c1:d.source.c2),
    width=vertical?d.source.c2-d.source.c1+1:d.source.r2-d.source.r1+1,
    count=Math.abs(d.target-edge)*width;
   if(count>10000)throw Error('Автозаполнение ограничено 10 000 ячеек');
   let out;transact(()=>{out=extendFillHandle(sheet(),
    cellName(d.source.r1,d.source.c1),cellName(d.source.r2,d.source.c2),d.direction,d.target,copyCells?'copy':'auto');});
   setSelection(out.from,out.to);status('Автозаполнено: '+out.count+' ячеек'+(copyCells?' (копирование)':''));
   showFillOptions(d,copyCells?'copy':'auto');
  }catch(err){status(err.message,true);drawGrid();}
 }else refreshFillHandle();
}
function drawGrid(fromScroll=false){if(page!=='sheet'||!sheet())return;const view=document.getElementById('grid-scroll'),canvas=document.getElementById('grid-canvas');if(!view||!canvas||editing)return;
 const s=sheet();if(view.dataset.sheetId!==s.id)return;
 // Use the live viewport offsets, not values left by another disposed view.
 scrollLeft=view.scrollLeft;scrollTop=view.scrollTop;
 const {x,y}=gridGeometry(s),freezeR=s.freeze?.rows||0,freezeC=s.freeze?.cols||0;
 const freezeHeight=Math.max(0,y[freezeR]-headerH);
 const desiredTop=(headerH+freezeHeight)+'px';
 if(view.style.top!==desiredTop)view.style.top=desiredTop;
 if(view.scrollTop<freezeHeight){view.scrollTop=freezeHeight;scrollTop=freezeHeight;}
 canvas.style.width=`${x.at(-1)}px`;canvas.style.height=`${y.at(-1)-headerH}px`;
 const firstR=Math.max(0,firstVisibleIndex(y,view.scrollTop+headerH)-16),lastR=Math.min(LIMITS.rows-1,firstVisibleIndex(y,view.scrollTop+view.clientHeight+headerH)+16);
 const firstC=Math.max(0,firstVisibleIndex(x,view.scrollLeft)-3),lastC=Math.min(LIMITS.columns-1,firstVisibleIndex(x,view.scrollLeft+view.clientWidth)+3);
 const rows=[...new Set([...Array.from({length:lastR-firstR+1},(_,i)=>firstR+i),...Array.from({length:freezeR},(_,i)=>i)])].sort((a,b)=>a-b);
 const cols=[...new Set([...Array.from({length:lastC-firstC+1},(_,i)=>firstC+i),...Array.from({length:freezeC},(_,i)=>i)])].sort((a,b)=>a-b);
 const smart=smartTableRange(s);
 const rect=rectangle(activeCell,rangeEnd),allSelection=selectedRects(),filter=filterRange(s);const {raw,ctx}=recalculator.view(book(),s);const scaleStats=prepareConditionalScales(s,raw,ctx);let html='',pinnedRowsHtml='',pinnedColsHtml='';
 for(const m of s.merges||[]){const bounds=rectangle(m.from,m.to);if(bounds.r2>=firstR&&bounds.r1<=lastR&&bounds.c2>=firstC&&bounds.c1<=lastC){if(!rows.includes(bounds.r1))rows.push(bounds.r1);if(!cols.includes(bounds.c1))cols.push(bounds.c1);}}
 rows.sort((a,b)=>a-b);cols.sort((a,b)=>a-b);
 for(const r of rows)for(const c of cols){
  if(!rowVisible(s,r)||!columnVisible(s,c))continue;
  const ref=cellName(r,c),merged=mergeAt(s,ref);if(merged&&merged.from!==ref)continue;const bounds=merged?rectangle(merged.from,merged.to):null;
  const item=getCell(s,ref),selected=allSelection.some(a=>r>=a.r1&&r<=a.r2&&c>=a.c1&&c<=a.c2),active=ref===activeCell,style={...getEffectiveStyle(s,ref)};
  if(s.conditionalRules?.length){const fill=conditionalFill(s,ref,resultOf(s,ref,raw,ctx),scaleStats);if(fill)style.bg=fill;}
  const boundary={
   top:bounds?([...Array(bounds.c2-bounds.c1+1)].map((_,j)=>resolveBorderSide(getEffectiveStyle(s,cellName(bounds.r1,bounds.c1+j)),'top')).find(Boolean)||resolveBorderSide(style,'top')):resolveBorderSide(style,'top'),
   bottom:bounds?([...Array(bounds.c2-bounds.c1+1)].map((_,j)=>resolveBorderSide(getEffectiveStyle(s,cellName(bounds.r2,bounds.c1+j)),'bottom')).find(Boolean)||resolveBorderSide(style,'bottom')):resolveBorderSide(style,'bottom'),
   left:bounds?([...Array(bounds.r2-bounds.r1+1)].map((_,j)=>resolveBorderSide(getEffectiveStyle(s,cellName(bounds.r1+j,bounds.c1)),'left')).find(Boolean)||resolveBorderSide(style,'left')):resolveBorderSide(style,'left'),
   right:bounds?([...Array(bounds.r2-bounds.r1+1)].map((_,j)=>resolveBorderSide(getEffectiveStyle(s,cellName(bounds.r1+j,bounds.c2)),'right')).find(Boolean)||resolveBorderSide(style,'right')):resolveBorderSide(style,'right')
  };
  const val=displayedValue(s,ref,raw,ctx),align=style.align||s.defaultAlign||(/^[-+]?\d+(\.\d+)?$/.test(val)?'right':'left');
  const appearance=`justify-content:${align==='center'?'center':align==='right'?'flex-end':'flex-start'};${style.bg?`background:${style.bg};border-right-color:color-mix(in srgb,${style.bg} 86%,#193b2e);border-bottom-color:color-mix(in srgb,${style.bg} 86%,#193b2e);`:''}${style.color?`color:${style.color};`:''}${style.bold?'font-weight:750;':''}${style.italic?'font-style:italic;':''}${style.underline||style.strike?`text-decoration-line:${style.underline&&style.strike?'underline line-through':style.underline?'underline':'line-through'};text-decoration-thickness:1px;text-underline-offset:2px;`:''}${style.verticalAlign?`align-items:${style.verticalAlign==='top'?'flex-start':style.verticalAlign==='bottom'?'flex-end':'center'};`:''}${style.fontSize?`font-size:${Math.round(style.fontSize*4/3*100)/100}px;`:''}${style.fontFamily&&FONT_FAMILIES.includes(style.fontFamily)?`font-family:'${style.fontFamily}',sans-serif;`:''}${style.border==='thin'?`box-shadow:inset 0 0 0 1px ${style.borderColor||'#526d5c'};`:''}${['left','right','top','bottom'].map(side=>borderCSS(side,boundary[side])).join('')}${merged&&!boundary.right?`border-right:1px solid ${style.bg?`color-mix(in srgb,${style.bg} 72%,#193b2e)`:'#9baea5'};`:''}text-align:${align};`;
  const pinnedR=r<freezeR,pinnedC=c<freezeC;
  const action=(filter&&r===filter.r1&&c>=filter.c1&&c<=filter.c2)?`<button class="filter-head ${Object.hasOwn(s.autoFilter?.rules||{},c)?'has-rule':''}" data-action="filter-menu" data-col="${c}" title="Фильтр столбца ${esc(cellName(0,c).replace(/\d+$/,''))}" aria-label="Фильтр столбца ${esc(cellName(0,c).replace(/\d+$/,''))}">${qoWorkIcon('chevron-down',16)}</button>`:'';
  const destination=pinnedR?'row':pinnedC?'col':'main';
  const href=cellHyperlink(s,ref),linkAction=href?`<a class="qo-cell-link" data-action="link-open" data-ref="${ref}" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="Открыть ссылку: ${esc(href)}" aria-label="Открыть ссылку из ${ref}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 5H19v5.5"/><path d="M19 5l-9.5 9.5"/><path d="M19 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4.5"/></svg></a>`:'';
  const cellMarkup=`<div class="grid-cell ${merged?'is-merged':''} ${style.wrap?'is-wrapped':''} ${selected?'is-selected':''} ${active?'is-active':''} ${pinnedR?'frozen-row':''} ${pinnedC?'frozen-col':''}" data-ref="${ref}" role="gridcell" aria-selected="${selected}" style="top:${destination==='row'?y[r]-headerH:destination==='col'?y[r]-headerH-scrollTop:y[r]-headerH}px;left:${destination==='row'?x[c]-rowW-(pinnedC?0:scrollLeft):destination==='col'?x[c]-rowW:x[c]}px;width:${(bounds?x[bounds.c2+1]:x[c+1])-x[c]}px;height:${(bounds?y[bounds.r2+1]:y[r+1])-y[r]}px;${appearance}" title="${esc(ref)}">${val==='☐'||val==='☑'?`<button type="button" class="cell-checkbox" role="checkbox" data-action="checkbox-toggle" data-ref="${ref}" aria-label="Отметка ${ref}" aria-checked="${val==='☑'}" title="${val==='☑'?'Отмечено':'Отметить'}">${val==='☑'?'✓':''}</button>`:href?`<span class="qo-link-text">${esc(val)}</span>`:esc(val)}${linkAction}${action}</div>`;
  if(destination==='row')pinnedRowsHtml+=cellMarkup;
  else if(destination==='col')pinnedColsHtml+=cellMarkup;
  else html+=cellMarkup;
 }
 const rowOverlay=document.getElementById('grid-row-overlay'),colOverlay=document.getElementById('grid-col-overlay');
 let rowHtml='',colHtml='';
 for(const r of rows){if(!rowVisible(s,r))continue;const pinned=r<freezeR;
  rowHtml+=`<div class="rowhead ${pinned?'frozen-row':''} ${allSelection.some(a=>a.r1<=r&&r<=a.r2)?'header-selected':''} ${parseCell(activeCell)?.row===r?'header-active':''}" data-action="select-row" data-index="${r}" title="Выделить строку ${r+1}" style="top:${y[r]-headerH-(pinned?0:view.scrollTop)+(pinned?0:freezeHeight)}px;left:0;width:${rowW}px;height:${y[r+1]-y[r]}px">${r+1}<span class="grid-resizer row-resizer" data-resize="row" data-index="${r}" title="Изменить высоту строки ${r+1}"></span></div>`;
 }
 for(const c of cols){if(!columnVisible(s,c))continue;const pinned=c<freezeC;
  colHtml+=`<div class="colhead ${pinned?'frozen-col':''} ${allSelection.some(a=>a.c1<=c&&c<=a.c2)?'header-selected':''} ${parseCell(activeCell)?.col===c?'header-active':''}" data-action="select-col" data-index="${c}" title="Выделить столбец ${cellName(0,c).replace(/\d+$/,'')}" style="top:0;left:${x[c]-rowW-(pinned?0:view.scrollLeft)}px;width:${x[c+1]-x[c]}px;height:${headerH}px">${esc(cellName(0,c).replace(/\d+$/,''))}<span class="grid-resizer col-resizer" data-resize="col" data-index="${c}" title="Потянуть для изменения ширины; двойной щелчок — автоподбор"></span></div>`;
 }
 rowOverlay.innerHTML=rowHtml;colOverlay.innerHTML=colHtml;
 canvas.innerHTML=html;
 const top=document.getElementById('grid-frozen-rows'),left=document.getElementById('grid-frozen-cols');
 if(top){top.style.height=`${y[freezeR]-headerH}px`;top.style.display=freezeR?'block':'none';
  if(!fromScroll||frozenRowScrollX!==view.scrollLeft||top.dataset.sheetId!==s.id){top.innerHTML=pinnedRowsHtml;frozenRowScrollX=view.scrollLeft;top.dataset.sheetId=s.id;}}
 if(left){left.style.top=(headerH+freezeHeight)+'px';left.style.width=`${x[freezeC]-rowW}px`;left.style.display=freezeC?'block':'none';left.innerHTML=pinnedColsHtml;}
 if(fillDrag)showFillDragPreview();
 refreshFillHandle();
 qoSyncRibbonState();
}
// Selecting a row/column header by dragging should work like Excel.
let headerSelectionDrag=null,headerIgnoreClick=null;
function headerRange(axis,start,end){
 const lo=Math.min(start,end),hi=Math.max(start,end);
 return axis==='row'?
  [cellName(lo,0),cellName(hi,LIMITS.columns-1)]:
  [cellName(0,lo),cellName(LIMITS.rows-1,hi)];
}
app.addEventListener('pointerdown',e=>{
 if(e.button!==0||!sheet()||e.target.closest('.grid-resizer'))return;
 const header=e.target.closest('.rowhead,.colhead');
 if(!header)return;
 const axis=header.classList.contains('rowhead')?'row':'col',index=Number(header.dataset.index);
 if(!Number.isInteger(index))return;
 headerSelectionDrag={axis,start:index,end:index,moved:false,additive:e.ctrlKey||e.metaKey};
 // Prevent native text selection in the header; the regular click still selects one row/column.
 e.preventDefault();
},true);
window.addEventListener('pointermove',e=>{
 const drag=headerSelectionDrag;
 if(!drag||!(e.buttons&1)||!sheet())return;
 const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.rowhead,.colhead');
 if(!target||target.classList.contains('rowhead')!==(drag.axis==='row'))return;
 const index=Number(target.dataset.index);
 if(!Number.isInteger(index)||index===drag.end)return;
 drag.end=index;
 if(!drag.moved){
  drag.moved=true;
  const [a,b]=headerRange(drag.axis,drag.start,index);
  if(drag.additive)addSelection(a,b);
  else setSelection(a,b);
 }else{
  const [a,b]=headerRange(drag.axis,drag.start,index);
  setSelection(a,b,drag.additive);
 }
});
window.addEventListener('pointerup',()=>{
 if(headerSelectionDrag?.moved){
  headerIgnoreClick={axis:headerSelectionDrag.axis,until:performance.now()+120};
 }
 headerSelectionDrag=null;
});
window.addEventListener('pointercancel',()=>{headerSelectionDrag=null;});
app.addEventListener('input',e=>{if(e.target.matches?.('.qo-home-filter'))qoFilterHomeBooks(e.target.closest('.qo-home-library'),e.target.value);});
app.addEventListener('click',async e=>{const target=e.target.closest('[data-action]');if(!target)return;const {id,value,ref,fn}=target.dataset,shortcut=target.dataset.action==='qx4-shortcut';
 const action=shortcut?qx4Shortcut(page,target.dataset.qx4Command):target.dataset.action;if(!action)return;
 if(shortcut&&action==='writer-nav-find'){qoWriterNavToggle(true,'find');return;}
 if(action.startsWith('qx4-')&&qx4OfficeAction(action,target))return;
 if(page==='writer'&&(action==='writer-focus-toggle'||action==='writer-map-toggle')){qxWriterViewCommand(action,target);return;}
 if(action==='slides-toggle-inspector'&&page==='slides'){
  qoSlideInspectorOpen=target.getAttribute('aria-expanded')!=='true';qx4PrefSet('slides','rightOpen',qoSlideInspectorOpen);qoSlideInspectorApply(qoSlideInspectorOpen);return;
 }
 if(action==='slides-step-object'&&page==='slides'){
  const items=qoSlide().items,n=items.length;if(!n)return;
  const dir=target.dataset.direction==='-1'?-1:1,at=items.findIndex(i=>i.id===qoSlides.selected);
  const next=at<0?(dir<0?n-1:0):(at+dir+n)%n;
  if(qoSlides.selected===items[next].id||!wfSlideView(qoSlides.active,items[next].id))return;
  const focusID=target.id;render();document.getElementById(focusID)?.focus({preventScroll:true});return;
 }
 if(action==='workspace-tab'){qoWorkSwitchTab(target.dataset.editor,target.dataset.tab);return;}
 if(action==='section-menu'){qoOpenSectionMenu(target);return;}
 if(action==='layout-settings'){globalThis.qoOpenLayoutSettings();return;}
 if(action==='focus-workspace'){qoFocusWorkspace();return;}
 if(action==='theme-toggle'){qoToggleTheme();return;}
 if(action==='launcher-work'||action==='launcher-bank'){
  route(action==='launcher-bank'?'bank':'work');
  return;
 }
 if(action==='launcher-writer-open'){route('writer');document.getElementById('qo-writer-file')?.click();return;}
 if(action==='route-bank'){route('bank');return;}
 if(action==='launcher-photo-open'||action==='launcher-photo-layer'){qxPhotoLauncherInput(action==='launcher-photo-layer');return;}

 if(action.startsWith('photo-')){
  if(qoPhotoExtraAction(action,target))return;
  if(action==='photo-panel'){const changed=qoPhotoSidebar!==target.dataset.panel;qoPhotoLeftOpen=changed||!qoPhotoLeftOpen;qoPhotoSidebar=target.dataset.panel;if(qoPhotoLeftOpen&&innerWidth<=1100)qoPhotoRightOpen=false;qoPhotoSyncPanels(changed);return;}
  if(action==='photo-load'){document.getElementById('qo-photo-file')?.click();return;}
  if(action==='photo-insert-image'){document.getElementById('qs-image-file')?.click();return;}
  if(action==='photo-select-tool'||action==='photo-brush-tool'){qoPhotoTool=action==='photo-select-tool'?'select':'brush';qoPhotoSelectedId=null;qoPhotoRefresh();return;}
  if(action==='photo-add'){qoPhotoAdd(target.dataset.tool);return;}
  if(action==='photo-add-text'){qoPhotoAdd('text',{size:Number(target.dataset.size),text:target.dataset.size==='70'?'Ваш заголовок':target.dataset.size==='38'?'Подзаголовок':'Ваш текст'});return;}
  if(action==='photo-preset'){qoPhotoChangeSize(target.dataset.w,target.dataset.h);return;}
  if(action==='photo-template'){qoPhotoSnapshot();const w=qoPhotoCanvasW,h=qoPhotoCanvasH;qoPhotoStrokes=[];qoPhotoBG=target.dataset.template==='poster'?'#152841':'#e5f4ed';qoPhotoTransparent=false;const poster=target.dataset.template==='poster';qoPhotoStrokes.push({id:qoPhotoId(),tool:'rect',color:poster?'#d9ad75':'#378d67',size:3,fill:true,points:[[w*.1,h*.15],[w*.9,h*.18]]},{id:qoPhotoId(),tool:'text',text:poster?'ВАШ ЗАГОЛОВОК':'Новый проект',color:poster?'#f9e1b8':'#24503d',bold:true,size:Math.max(20,Math.round(w*.052)),points:[[w*.13,h*.47]]},{id:qoPhotoId(),tool:'text',text:'Подзаголовок или описание',color:poster?'#fff6e1':'#47705d',size:Math.max(12,Math.round(w*.027)),points:[[w*.13,h*.58]]});qoPhotoSelectedId=null;qoPhotoRefresh();return;}
  if(action==='photo-bg-color'){if(psLivePage().backgroundStyle){psChangePages(d=>{const p=d.pages.find(q=>q.id===d.activePageId);delete p.backgroundStyle;p.bg=target.dataset.color;p.transparent=false;});return;}qoPhotoSnapshot();qoPhotoBG=target.dataset.color;qoPhotoTransparent=false;qoPhotoRefresh();return;}
  if(action==='photo-resize'){qoPhotoChangeSize(document.getElementById('qs-width')?.value,document.getElementById('qs-height')?.value);return;}
  if(action==='photo-select-layer'){const id=target.dataset.id,add=e.shiftKey||e.ctrlKey||e.metaKey;if(!add&&e.detail>0&&qoLayerLastClick?.id===id&&e.timeStamp-qoLayerLastClick.time<450){qoLayerLastClick=null;qoPhotoRenameLayer(id);return;}qoLayerLastClick={id,time:e.timeStamp};qoPhotoPickLayer(id,add);return;}
  if(action==='photo-layer-lock'||action==='photo-layer-visibility'){const o=qoPhotoStrokes.find(x=>x.id===target.dataset.id);if(o){qoPhotoSnapshot();if(action==='photo-layer-lock')o.locked=!o.locked;else o.hidden=!o.hidden;qoPhotoRefresh();}return;}
  if(action==='photo-group'||action==='photo-ungroup'){qoPhotoGroupSelection(action==='photo-group');return;}
  if(action==='photo-lock'||action==='photo-unlock'){qoPhotoSetLock(action==='photo-lock');return;}
  if(action==='photo-align-center'||action==='photo-align-middle'||action==='photo-canvas-center'||action==='photo-canvas-middle'){qoPhotoAlign(action==='photo-align-center'?'center':action==='photo-align-middle'?'middle':action==='photo-canvas-center'?'canvas-center':'canvas-middle');return;}
  if(action==='photo-add-text'){qoPhotoAdd('text');return;}
  if(action==='photo-undo'||action==='photo-redo'){qoPhotoStep(action==='photo-redo');return;}
  if(action==='photo-duplicate'){qoPhotoDuplicateSelection();return;}
  if(action==='photo-delete'){qoPhotoRemoveSelection();return;}
  if(action==='photo-front'||action==='photo-back'){const chosen=qoPhotoSelection(),ids=new Set(chosen.map(o=>o.id)),forward=action==='photo-front',index=forward?Math.max(...chosen.map(o=>qoPhotoStrokes.indexOf(o))):Math.min(...chosen.map(o=>qoPhotoStrokes.indexOf(o))),target=qoPhotoStrokes[index+(forward?1:-1)];if(target)qoPhotoReorder([...ids],target.id,forward);return;}
  if(action==='photo-reset'){qoPhotoSnapshot();qoPhotoAdjust={brightness:100,contrast:100,saturation:100};qoPhotoRefresh();return;}
  if(action==='photo-zoom-out'||action==='photo-zoom-in'){qoPhotoZoomTo(qoPhotoZoom+(action==='photo-zoom-in'?.1:-.1));return;}
  if(action==='photo-fit'){qoPhotoFit(true);return;}
  if(action==='photo-export'){qoPhotoExport();return;}
  if(action==='photo-export-project'){qoOfficeSave();return;}
  return;
 }
 if(action.startsWith('writer-')&&!action.startsWith('writer-diag-')&&page!=='writer')return;
 if(action==='writer-indent-less'){qoWriterParagraphIndent(-5);return;}
 if(action==='writer-indent-more'){qoWriterParagraphIndent(5);return;}
 if(action==='writer-para-reset'){qoWriterParagraphApply('reset');return;}
 if(action==='writer-cmd'){qoWriterCommand(target.dataset.command);return;}
 if(action==='writer-formula'){qoWriterEditFormula();return;}
 if(action==='writer-symbols'){qoWriterOpenSymbols();return;}
 if(action==='writer-toc-insert'){qoWriterTocInsert();return;}
 if(action==='writer-toc-update'){qoWriterTocUpdate();return;}
 if(action==='writer-toc-remove'){qoWriterTocRemove();return;}
 if(action==='writer-link'){
  const url=prompt('Адрес ссылки (https://...)');if(url===null)return;
  const safe=qoSafeURL(url.trim());if(!safe){status('Допустимы HTTPS, HTTP и mailto',true);return;}
  qoWriterFocusSelection();document.execCommand('createLink',false,safe);qoPersistWriter();return;
 }
 if(action.startsWith('writer-diag-')){
   if(page==='diagnostics')qdRibbonAction(action);return;
 }
 if(action==='writer-new'){qoWriterCreateFromTemplate('writer-blank');return;}
 if(action==='writer-import'){document.getElementById('qo-writer-file')?.click();return;}
 if(action==='writer-export-docx'){qoWriterExportDocx();return;}
 if(action==='writer-export-html'){qoWriterExport('html');return;}
 if(action==='writer-export-txt'){qoWriterExport('txt');return;}
 if(action==='writer-print'){qoWriterPrint();return;}
 if(action==='writer-export-qdoc'){qoOfficeSave();return;}
 if(action==='writer-break'){qoWriterInsertBreak();return;}
 if(action==='writer-table'){
  const raw=prompt('Размер таблицы: строки × столбцы (например, 3x4)','3x3');if(raw===null)return;
  const match=raw.trim().match(/^(\d{1,2})\s*[xх×*]\s*(\d{1,2})$/i);
  if(!match){status('Укажите строки и столбцы в формате 3x4',true);return;}
  const count=Math.min(20,+match[1]),cols=Math.min(12,+match[2]);if(count<1||cols<1){status('Недопустимый размер таблицы',true);return;}
  const tr=Array.from({length:count},(_,i)=>`<tr>${Array.from({length:cols},()=>`<${i===0?'th':'td'}><br></${i===0?'th':'td'}>`).join('')}</tr>`).join('');
  qoWriterInsertTable(tr);return;
 }
 if(['writer-add-row','writer-add-col','writer-delete-row','writer-delete-table'].includes(action)){qoWriterTableAction(action);return;}
 if(action==='writer-atlas'){void qoSci04WorkspaceInsert('writer');return;}
 if(action==='writer-image'){document.getElementById('qo-writer-image-file')?.click();return;}
 if(action==='writer-remove-image'){
  if(qoWriterSelectedImage?.isConnected){qoWriterSelectedImage.remove();qoWriterImageSelect(null);qoPersistWriter();}return;
 }
 if(action.startsWith('slides-')){
  if(action==='slides-add'){qoSlideInsertAfterCurrent(qoNewSlide(qoSlides.slides.length+1),'title');return;}
  if(action==='slides-duplicate'){const clone=structuredClone(qoSlide());clone.id='slide-'+Date.now();qoSlideInsertAfterCurrent(clone,qoSlides.selected);return;}
  if(action==='slides-remove'){if(qoSlides.slides.length===1){status('Необходимо оставить хотя бы один слайд',true);return;}const slides=qoSlides.slides.slice();slides.splice(qoSlides.active,1);if(qoPersistSlides({...qoSlides,slides,active:Math.max(0,qoSlides.active-1),selected:null})!==false)render();return;}
  if(action==='slides-select'){const active=Math.max(0,Math.min(qoSlides.slides.length-1,Number(target.dataset.index)||0));wfSlideView(active,null);render();return;}
  if(action==='slides-add-text'){qoSlideAddObject('text');return;}
  if(action==='slides-add-shape'){qoSlideAddObject('shape');return;}
  if(action==='slides-atlas'){void qoSci04WorkspaceInsert('slides');return;}
  if(action==='slides-add-image'){document.getElementById('qo-slide-image-picker')?.click();return;}
  if(['slides-duplicate-object','slides-front','slides-back','slides-center'].includes(action)){
   const items=qoSlide().items,index=items.findIndex(x=>x.id===qoSlides.selected);
   if(index<0){status('Сначала выберите объект на слайде',true);return;}
   const item=items[index];
   if(action==='slides-duplicate-object'){
    const clone=structuredClone(item);clone.id='obj-'+Date.now()+'-'+Math.random().toString(16).slice(2,7);clone.x=Math.min(100-clone.w,clone.x+4);clone.y=Math.min(100-clone.h,clone.y+4);if(!qoSlidePushItem(clone))return;
   }else if(action==='slides-center'){qoSlideEditItem(item,{x:(100-item.w)/2,y:(100-item.h)/2});render();return;}
   else{items.splice(index,1);action==='slides-front'?items.push(item):items.unshift(item);}
   qoPersistSlides();render();return;
  }
  if(action==='slides-delete-object'){const slides=qoSlides.slides.slice(),s=qoSlide();slides[qoSlides.active]={...s,items:s.items.filter(item=>item.id!==qoSlides.selected)};if(qoPersistSlides({...qoSlides,slides,selected:null})!==false)render();return;}
  if(action==='slides-present'){qoSlidesPresent(target);return;}
  if(action==='slides-exit'){qxCloseShow();return;}
  if(action==='slides-next'||action==='slides-prev'){qxShowStep(action==='slides-next'?1:-1);return;}
  if(action==='slides-export'){qoSlidesDownload();return;}
  if(action==='slides-import'){document.getElementById('qo-slide-import-picker')?.click();return;}
  if(action==='slides-export-png'){await qoSlidesExportPNG();return;}
  if(action==='slides-print'){window.print();return;}
 }

 if(action==='link-open'){e.stopPropagation();return;}
 const educationMode=document.querySelector('.qw-mode-host')?.dataset.qwMode;
 if(target.closest('.global-bar')&&educationMode&&action==='import'){status('Сначала вернитесь из текущего редактора');return;}
 if(target.closest('.global-bar')&&educationMode==='visual'&&action==='save'){status('Сначала примените изменения рисунка');return;}
 if(target.closest('.global-bar')&&educationMode==='bank-edit'&&action==='save'){document.querySelector('[data-qw-action="bank-edit-save"]')?.click();return;}
 if(['writer','photo'].includes(page)&&['save','save-as'].includes(action)){await qoOfficeSave(action==='save-as');return;}
 switch(action){case 'templates':templateKind=target.dataset.kind||'sheet';page='templates';render();break;case 'template-create':{
 const t=target.dataset.template;
 if(t.startsWith('writer-')){qoWriterCreateFromTemplate(t);break;}
 if(t.startsWith('slides-')){
  const blank=qoNewSlides(),first=qoSlides.slides[0],blankFirst=blank.slides[0];
  const untouched=qoSlides.name===blank.name&&qoSlides.slides.length===1&&JSON.stringify({...first,id:''})===JSON.stringify({...blankFirst,id:''});
  if(!untouched&&!confirm('Заменить текущий черновик презентации новым? Чтобы сначала сохранить QSLIDES, нажми «Отмена».'))break;
  if(t==='slides-lesson'){blank.name='Учебная презентация';blank.slides.push(qoNewSlide(2));}
  if(t==='slides-report'){blank.name='Доклад';blank.slides=[['Тема доклада','Имя автора · дата'],['Основной вопрос','Приведи аргумент, пример и подтверждение.'],['Выводы','Сформулируй главный результат.']].map(([title,body],i)=>{const slide=qoNewSlide(i+1);slide.items[0].text=title;slide.items[1].text=body;return slide;});}
  qoSlides=blank;page='slides';render();qoPersistSlides();break;}
 createBook(t==='new'?false:t);break;}case 'select-row':{if(headerIgnoreClick?.axis==='row'&&performance.now()<headerIgnoreClick.until){headerIgnoreClick=null;break;}const index=Number(target.dataset.index),a=cellName(index,0),b=cellName(index,LIMITS.columns-1);if(e.ctrlKey||e.metaKey)addSelection(a,b);else setSelection(a,b);break;}case 'select-col':{if(headerIgnoreClick?.axis==='col'&&performance.now()<headerIgnoreClick.until){headerIgnoreClick=null;break;}const index=Number(target.dataset.index),a=cellName(0,index),b=cellName(LIMITS.rows-1,index);if(e.ctrlKey||e.metaKey)addSelection(a,b);else setSelection(a,b);break;}case 'select-all':setSelection('A1',cellName(LIMITS.rows-1,LIMITS.columns-1));break;case 'route':{const destination=target.dataset.target,keyboardNav=e.detail===0&&document.activeElement===target&&target.closest('.qo-unified-shell .modules');route(destination);if(keyboardNav&&page===destination)app.querySelector('.qo-unified-shell .module[aria-current="page"]')?.focus();break;}case 'new':createBook();break;case 'schedule':createBook('schedule');break;case 'example':createBook(true);break;case 'open':openBook(id);break;case 'clone':cloneBook(id);break;case 'rename-book':renameBookInline(id,target);break;case 'delete':removeBook(id);break;
 case 'import':if(page==='studio'){if(materialRoot()?.classList.contains('ms-reading'))materialDraw();document.querySelector('#material-file')?.click();break;}if(page==='photo'){document.getElementById('qo-photo-file')?.click();break;}if(page==='writer'){document.getElementById('qo-writer-file')?.click();break;}if(page==='diagnostics'){document.getElementById('qo-diag-file')?.click();break;}if(page==='work'){document.getElementById('qw-file')?.click();break;}if(page==='bank'){document.getElementById('qw-bank-import-file')?.click();break;}if(page==='slides'){document.getElementById('qo-slide-import-picker')?.click();break;}document.querySelector('#file-picker')?.click();break;case 'reset-education-view':qoResetEducationView();break;case 'open-disk':await openBookFromDisk();break;case 'restore-backup':document.getElementById('qo-office-restore-file')?.click();break;case 'backup':backup();break;case 'save':if(page==='studio'){await materialSaveLibrary();break;}if(page==='diagnostics'){qdExport();break;}if(page==='work'){qwSaveFile();break;}if(page==='bank'){(document.querySelector('[data-qw-action="bank-edit-save"]')||document.querySelector('[data-qw-action="bank-export"]'))?.click();break;}if(page==='slides'){qoSlidesDownload();break;}await saveBook();break;case 'save-as':await saveBook(true);break;
 case 'xlsx':if(book()){try{if(!commitEditor())break;const data=await exportXLSX(book());await download(`${safeFile(book().name)}.xlsx`,data,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');if(!qoNativeDesktop)status('Скачивание XLSX запрошено: диаграммы, проверки данных, условное форматирование, области и параметры печати включены. Совместимость с Excel остаётся частичной; сохраните .qbook.');}catch(err){status(err.message||'Ошибка экспорта XLSX',true);}}break;
 case 'csv':if(sheet()){if(!commitEditor())break;await download(`${safeFile(book().name)}-${safeFile(sheet().name)}.csv`,'\uFEFF'+exportCSV(sheet(),book()),'text/csv;charset=utf-8');if(!qoNativeDesktop)status('Скачивание CSV запрошено (текущий лист).');}break;
 case 'size-context-close':sizeContext=null;document.getElementById('size-context-menu')?.remove();break;
 case 'size-context-mode':if(sizeContext)openSizeContext(target.dataset.kind,parseCell(activeCell)?.[target.dataset.kind==='col'?'col':'row']??sizeContext.index,sizeContext.x,sizeContext.y);break;
 case 'size-context-apply':applyContextSize();break;
 case 'context-copy':sizeContext=null;document.getElementById('size-context-menu')?.remove();await copySelection();break;
 case 'context-paste':sizeContext=null;document.getElementById('size-context-menu')?.remove();pasteOnlyValues();break;
 case 'context-clear':sizeContext=null;document.getElementById('size-context-menu')?.remove();clearSelected();break;
 case 'context-checkbox':sizeContext=null;document.getElementById('size-context-menu')?.remove();insertCheckboxes();break;
 case 'context-link':sizeContext=null;document.getElementById('size-context-menu')?.remove();openLinkEditor();break;
 case 'context-sort-toggle':{
  const parent=target.closest('.sort-menu-item');const expanded=parent?.classList.toggle('is-open');
  target.setAttribute('aria-expanded',String(!!expanded));
  if(expanded)parent.querySelector('#context-sort-column')?.focus();break;}
 case 'context-sort':sortFromContext(target.dataset.direction);break;
 case 'text-to-columns':case 'remove-duplicates':
  if(!requireSingleRange())break;
  commitEditor();chartDrawerOpen=false;conditionalPanelOpen=false;validationPanelOpen=false;printOpen=false;
  dataTool={kind:action==='text-to-columns'?'split':'dedup',from:activeCell,to:rangeEnd,
   delimiter:';',overwrite:false,header:true,key:'all'};render();break;
 case 'data-tool-close':dataTool=null;render();break;
 case 'data-tool-apply':{
  if(!dataTool)break;
  try{
   const t=dataTool,plan=t.kind==='split'?
    planTextToColumns(sheet(),t.from,t.to,{delimiter:t.delimiter,overwrite:t.overwrite}):
    planRemoveDuplicates(sheet(),t.from,t.to,{header:t.header,key:t.key});
   if(t.kind==='dedup'&&!plan.removed){dataTool=null;render();status('Повторов не найдено');break;}
   transact(()=>{if(t.kind==='split')applyTextToColumns(sheet(),plan);else applyRemoveDuplicates(sheet(),plan);validateWorkbook(book());});
   dataTool=null;render();status(t.kind==='split'?'Текст разделён по '+plan.cols+' столбцам':
    'Удалено повторов: '+plan.removed);
  }catch(err){render();status(err.message,true);}
  break;
 }
 case 'validation-open':chartDrawerOpen=false;conditionalPanelOpen=false;validationPanelOpen=true;render();document.getElementById('validation-kind')?.focus({preventScroll:true});break;
 case 'validation-close':validationPanelOpen=false;render();document.querySelector('[data-action=validation-open]')?.focus({preventScroll:true});break;
 case 'validation-add':createValidationFromPanel();break;
 case 'validation-delete':try{transact(()=>deleteDataRule(sheet(),id));render();status('Проверка удалена');}catch(err){status(err.message,true);}break;
 case 'conditional-open':chartDrawerOpen=false;conditionalPanelOpen=true;render();document.getElementById('cf-kind')?.focus({preventScroll:true});break;
 case 'conditional-close':conditionalPanelOpen=false;render();document.querySelector('[data-action=conditional-open]')?.focus({preventScroll:true});break;
 case 'conditional-add':addSelectedCondition();break;
 case 'conditional-remove':try{transact(()=>removeConditionalRule(sheet(),id));render();status('Правило удалено');}catch(err){status(err.message,true);}break;
 case 'chart-bar':createSelectedChart('bar');break;case 'chart-stacked':createSelectedChart('stacked');break;case 'chart-stacked100':createSelectedChart('stacked100');break;case 'chart-line':createSelectedChart('line');break;case 'chart-scatter':createSelectedChart('scatter');break;case 'chart-pie':createSelectedChart('pie');break;
 case 'charts-open':chartDrawerOpen=true;render();break;
 case 'chart-close':chartDrawerOpen=false;render();break;
 case 'chart-open':selectedChartId=id;chartDrawerOpen=true;render();break;
 case 'chart-remove':try{selectedChartId=id||selectedChartId;transact(()=>removeChart(sheet(),selectedChartId));chartDrawerOpen=false;selectedChartId=(sheet().charts||[])[0]?.id||null;render();status('Диаграмма удалена');}catch(err){status(err.message,true);}break;
 case 'chart-manual-apply':try{applyChartManualData(document.getElementById('chart-manual-data')?.value||'');}catch(err){status(err.message||'Не удалось вставить данные',true);}break;
 case 'chart-type':try{transact(()=>changeChart(sheet(),selectedChartId,{type:target.dataset.type}));render();}catch(err){status(err.message,true);}break;
 case 'chart-source':{const value=document.getElementById('chart-range')?.value.trim().replaceAll('$','').toUpperCase();
  const match=/^([A-Z]+[1-9]\d*):([A-Z]+[1-9]\d*)$/.exec(value||'');
  if(!match){status('Введите диапазон из 2–5 соседних столбцов, например A1:D6',true);break;}
  try{transact(()=>changeChart(sheet(),selectedChartId,{from:match[1],to:match[2]}));render();status('Источник диаграммы изменён');}
  catch(err){status(err.message,true);}break;}
 case 'chart-use-selection':try{const source=suggestChartRange(sheet(),activeCell,rangeEnd,(sheet().charts||[]).find(c=>c.id===selectedChartId)?.type||'bar');
  transact(()=>changeChart(sheet(),selectedChartId,{from:source.from,to:source.to}));render();status('Источник диаграммы привязан к выделению');}
  catch(err){status(err.message,true);}break;
 case 'chart-axis-save':{
  const read=id=>{const value=document.getElementById(id)?.value?.trim()||'';return value===''?null:Number(value);};
  try{transact(()=>changeChart(sheet(),selectedChartId,{options:{min:read('chart-axis-min'),max:read('chart-axis-max')}}));render();status('Границы осей обновлены');}
  catch(err){status(err.message,true);}break;
 }
 case 'chart-style-reset':try{transact(()=>changeChart(sheet(),selectedChartId,{options:{
  labels:false,legend:(sheet().charts||[]).find(c=>c.id===selectedChartId)?.type==='pie'?'right':'bottom',
  grid:true,min:null,max:null,colors:[],trendline:false,trendEquation:false,trendR2:false,trendType:'linear'}}));render();status('Оформление сброшено');}
  catch(err){status(err.message,true);}break;
 case 'chart-delete':try{transact(()=>removeChart(sheet(),selectedChartId));selectedChartId=(sheet().charts||[])[0]?.id||null;render();status('Диаграмма удалена');}catch(err){status(err.message,true);}break;
 case 'print-open':commitEditor();printOpen=true;render();document.querySelector('[data-action=print-close]')?.focus({preventScroll:true});break;
 case 'print-close':printOpen=false;render();document.querySelector('[data-action=print-open]')?.focus({preventScroll:true});break;
 case 'print-use-selection':printSettingChange({area:selectedPrintArea(activeCell,rangeEnd)});break;
 case 'print-use-used':printSettingChange({area:null});break;
 case 'print-now':printNow();break;
 case 'ribbon':if(!qx4Pref('sheet','ribbonOpen',true))qx4PrefSet('sheet','ribbonOpen',true);activeRibbon=target.dataset.target;activePalette=null;borderMenuOpen=false;render();document.getElementById('qo-sheet-tab-'+activeRibbon)?.focus();break;case 'sort-asc':sortRange('asc');break;case 'sort-desc':sortRange('desc');break;case 'find-open':showSearch();break;case 'find-close':closeWorkbookSearchResults();showFind=false;render();break;case 'find-next':nextMatch();break;case 'find-all':showWorkbookSearchResults();break;case 'replace-preview':showBulkReplacePreview();break;case 'replace-all':replaceAll();break;case 'undo':undo();break;case 'redo':redo();break;case 'clear':clearSelected();break;case 'clear-format':clearSelectedFormat();break;case 'autosum':autoSum();break;case 'fill-down':fillSelected('down');break;case 'fill-up':fillSelected('up');break;case 'fill-right':fillSelected('right');break;case 'fill-left':fillSelected('left');break;
 case 'smart-help':case 'help-open':smartTableHelpTrigger=target.dataset.action;smartTableHelpOpen=true;render();document.querySelector('.qo-central-help [data-action=help-close]')?.focus({preventScroll:true});break;case 'smart-help-close':case 'help-close':closeSmartTableHelp();break;case 'help-close-backdrop':if(e.target===target)closeSmartTableHelp();break;
 case 'smart-create':createSelectedSmartTable();break;case 'smart-add-row':addSelectedSmartTableRow();break;case 'smart-remove':clearSelectedSmartTable();break;
 case 'filter-toggle':toggleAutoFilter();break;
 case 'filter-clear-all':if(!sheet()?.autoFilter){status('Автофильтр не включён');break;}transact(()=>{sheet().autoFilter.rules={};invalidateGridGeometry(sheet());});filterColumn=null;filterUiColumn=null;render();status('Все условия фильтра очищены');break;
 case 'filter-menu':filterColumn=Number(target.dataset.col);buildFilterChoices();render();break;
 case 'filter-close':filterColumn=null;filterUiColumn=null;render();break;
 case 'filter-reset':transact(()=>setFilterValue(sheet(),filterColumn,null));filterColumn=null;filterUiColumn=null;render();break;
 case 'filter-reset-all':transact(()=>{sheet().autoFilter.rules={};invalidateGridGeometry(sheet());});filterColumn=null;filterUiColumn=null;render();status('Все фильтры сброшены');break;
 case 'filter-only-found':{const found=filterVisibleChoices();if(found.length>200){status('Найдено больше 200 вариантов — уточните поиск',true);break;}filterUiPicked=new Set(found.map(p=>p.value));qoFilterRefreshChoices();break;}
 case 'filter-all':case 'filter-none':for(const {value} of filterVisibleChoices())if(action==='filter-all')filterUiPicked.add(value);else filterUiPicked.delete(value);qoFilterRefreshChoices();break;
 case 'filter-apply':{
  if(filterColumn===null)break;
  if(!filterUiPicked.size){status('Выберите хотя бы одно значение',true);break;}
  const chosen=filterUiChoices.filter(value=>filterUiPicked.has(value));
  if(chosen.length>200&&chosen.length!==filterUiChoices.length){status('Больше 200 значений — используется фильтр по условию',true);break;}
  // Rebuild only from the current column; stale popup selections cannot enter a rule.
  const rule=chosen.length===filterUiChoices.length?null:chosen;
  try{transact(()=>setFilterValue(sheet(),filterColumn,rule));filterColumn=null;filterUiColumn=null;render();status('Фильтр значений применён');}catch(err){status(err.message,true);}break;
 }
 case 'filter-condition-apply':{
  const op=document.getElementById('qo-filter-operator')?.value,term=document.getElementById('qo-filter-term')?.value??'';
  try{const rule={kind:'condition',op,value:term.trim()};transact(()=>setFilterValue(sheet(),filterColumn,rule));filterColumn=null;filterUiColumn=null;render();status('Условие фильтра применено');}catch(err){status(err.message,true);}break;
 }
 case 'freeze-row':updateFreeze(1,sheet().freeze?.cols||0);break;
 case 'freeze-col':updateFreeze(sheet().freeze?.rows||0,1);break;
 case 'freeze-at':{const pos=parseCell(activeCell);updateFreeze(pos.row,pos.col);break;}
 case 'freeze-clear':updateFreeze(0,0);break;
 case 'column-width':changeSize('col');break;case 'column-fit':autoFitColumn();break;case 'row-height':changeSize('row');break;case 'row-reset':resetRowHeight();break;
  case 'text-palette':case 'fill-palette':recordColorSelection();activePalette=action==='text-palette'?'color':'bg';paletteExpanded=false;qoSetCustomColor(getEffectiveStyle(sheet(),activeCell)[activePalette]|| (activePalette==='color'?'#111111':'#36936A'));borderMenuOpen=false;fontDropdownOpen=false;render();break;
 case 'palette-pick':qoApplyPaletteKeepOpen(activePalette,value);break;
 case 'palette-clear':qoApplyPaletteKeepOpen(activePalette,undefined);break;
 case 'palette-more':paletteExpanded=!paletteExpanded;render();if(paletteExpanded){const pop=document.querySelector('.palette-popover');if(pop)pop.scrollTop=pop.scrollHeight;}break;
 case 'palette-custom-apply':{const hex=qoColorHex();qoApplyPaletteKeepOpen(activePalette,hex);break;}
 case 'font-menu':if(fontDropdownOpen){qoCloseSheetFonts(true);break;}fontDropdownOpen=true;activePalette=null;borderMenuOpen=false;render();qoFocusFontOption();break;
 case 'font-menu-close':qoCloseSheetFonts(true);break;
 case 'font-pick':qoPickFont(value);qoFocusSheetFont();break;
 case 'border-menu':borderMenuOpen=!borderMenuOpen;activePalette=null;fontDropdownOpen=false;render();(borderMenuOpen?document.querySelector('.border-popover [role=menuitem]'):document.querySelector('[data-action=border-menu]'))?.focus({preventScroll:true});break;
 case 'border-mode':setCellBorders(value);if(!borderMenuOpen)document.querySelector('[data-action=border-menu]')?.focus({preventScroll:true});break;
 case 'popup-close':{const wasBorder=borderMenuOpen;activePalette=null;paletteExpanded=false;borderMenuOpen=false;fontDropdownOpen=false;render();if(wasBorder)document.querySelector('[data-action=border-menu]')?.focus({preventScroll:true});break;}
 case 'insert-link':openLinkEditor();break;
 case 'link-save':saveLinkEditor();break;
 case 'link-close':if(e.target.closest('.qo-link-dialog')&&target.classList.contains('qo-link-backdrop'))break;linkEditorRef=null;render();break;
 case 'link-remove':if(linkEditorRef){transact(()=>removeHyperlink(sheet(),linkEditorRef));linkEditorRef=null;render();status('Гиперссылка удалена');}break;
 case 'insert-checkbox':insertCheckboxes();break;case 'checkbox-toggle':e.preventDefault();toggleCellCheckbox(ref);break;
 case 'merge-cells':updateMerge('merge');break;case 'unmerge-cells':updateMerge('unmerge');break;
 case 'border-all':setCellBorders('all');break;case 'border-none':setCellBorders('none');break;case 'wrap':toggleWrap();break;
 case 'bold':applyStyle({bold:!getEffectiveStyle(sheet(),activeCell).bold});break;case 'italic':applyStyle({italic:!getEffectiveStyle(sheet(),activeCell).italic});break;
 case 'underline':applyStyle({underline:!getEffectiveStyle(sheet(),activeCell).underline});break;
 case 'strike':applyStyle({strike:!getEffectiveStyle(sheet(),activeCell).strike});break;
 case 'valign':applyStyle({verticalAlign:value});break;case 'align':applyStyle({align:value});break;case 'format':applyStyle({format:value});break;
 case 'formula-fn':{
  const p=parseCell(activeCell),from=p.row>0?cellName(0,p.col):cellName(1,p.col),to=p.row>0?cellName(p.row-1,p.col):cellName(9,p.col);
  const range=from+':'+to,examples={SUMIF:`SUMIF(${range},"условие")`,SUMIFS:`SUMIFS(${range},${range},"условие")`,
   COUNTIF:`COUNTIF(${range},"условие")`,COUNTIFS:`COUNTIFS(${range},"условие")`,AVERAGEIFS:`AVERAGEIFS(${range},${range},"условие")`,
   VLOOKUP:'VLOOKUP(A1,A2:C10,2,FALSE)',HLOOKUP:'HLOOKUP(A1,A1:J3,2,FALSE)',XLOOKUP:'XLOOKUP(A1,A2:A10,B2:B10,"Не найдено")',
   INDEX:'INDEX(A1:C10,2,2)',MATCH:'MATCH(A1,B1:B10,0)',LEFT:'LEFT(A1,3)',RIGHT:'RIGHT(A1,3)',
   MID:'MID(A1,2,4)',TEXTJOIN:'TEXTJOIN(", ",TRUE,A1:A10)'};
  const formula='='+ (examples[fn]||fn+'('+range+')');
  const field=document.querySelector('#formula-input');if(field){field.value=formula;field.focus();field.setSelectionRange(formula.length,formula.length);
   status('Заготовка '+fn+' добавлена в строку формул. Исправьте аргументы и нажмите Enter');}break;}
 case 'copy':await copySelection();break;case 'paste-values':pasteOnlyValues();break;case 'goto':setSelection(ref);ensureVisible(parseCell(ref).row,parseCell(ref).col);break;
 case 'hide-row':visibilityAction('row',false);break;case 'show-rows':visibilityAction('row',true);break;case 'hide-col':visibilityAction('col',false);break;case 'show-cols':visibilityAction('col',true);break;
 case 'insert-row':structuralAction('row','insert');break;case 'delete-row':structuralAction('row','delete');break;case 'insert-col':structuralAction('col','insert');break;case 'delete-col':structuralAction('col','delete');break;
 case 'sheet-add':addSheet();break;case 'sheet-rename':renameSheet();break;case 'sheet-delete':deleteSheet();break;case 'sheet-select':if(e.detail>=2){renameSheet(id);break;}selectWorksheetById(id);break;
 }});
app.addEventListener('contextmenu',e=>{
 const header=e.target.closest('.rowhead,.colhead'),cell=e.target.closest('.grid-cell'),corner=e.target.closest('#grid-corner');
 if(!header&&!cell&&!corner)return; // keep browser context menu outside the spreadsheet grid
 e.preventDefault();e.stopPropagation();
 if(corner){setSelection('A1',cellName(LIMITS.rows-1,LIMITS.columns-1));openSizeContext('all',0,e.clientX,e.clientY);return;}
 if(header){
  const kind=header.classList.contains('colhead')?'col':'row',index=Number(header.dataset.index);
  const fullSelected=selectedRects().some(r=>kind==='col'?
   r.r1===0&&r.r2===LIMITS.rows-1&&index>=r.c1&&index<=r.c2:
   r.c1===0&&r.c2===LIMITS.columns-1&&index>=r.r1&&index<=r.r2);
  if(!fullSelected)kind==='col'?setSelection(cellName(0,index),cellName(LIMITS.rows-1,index)):
   setSelection(cellName(index,0),cellName(index,LIMITS.columns-1));
  openSizeContext(kind,index,e.clientX,e.clientY);
 }else{
  const ref=cell.dataset.ref;
  if(!inAnySelection(parseCell(ref).row,parseCell(ref).col))setSelection(ref);
  openSizeContext('cell',0,e.clientX,e.clientY,parseCell(ref)?.col);
 }
},true);
app.addEventListener('pointerdown',e=>{
 if(sizeContext&&!e.target.closest('#size-context-menu')){
  sizeContext=null;document.getElementById('size-context-menu')?.remove();
 }
},true);
app.addEventListener('pointerdown',e=>{
 if(fillDrag||e.button!==0||!e.target.closest('#grid-fill-handle')||!sheet())return;
 e.preventDefault();e.stopPropagation();if(!commitEditor())return;
 const rects=selectedRects();if(rects.length!==1)return;
 fillDrag={source:rects[0],pointerId:e.pointerId,bookId:book().id,sheetId:sheet().id,direction:null,target:null,area:null,pointerX:e.clientX,pointerY:e.clientY};
 startFillAutoScroll();
 mouseSelecting=false;document.body.classList.add('is-fill-dragging');
 document.getElementById('grid-fill-handle').hidden=true;
},true);
window.addEventListener('pointermove',e=>{if(fillDrag&&e.pointerId===fillDrag.pointerId){fillDrag.pointerX=e.clientX;fillDrag.pointerY=e.clientY;fillDragTargetAt(e.clientX,e.clientY);}});
window.addEventListener('pointerup',e=>{if(fillDrag&&e.pointerId===fillDrag.pointerId)endFillDrag(true,!!(e.ctrlKey||e.metaKey));});
window.addEventListener('pointercancel',e=>{if(fillDrag&&e.pointerId===fillDrag.pointerId)endFillDrag(false);});
window.addEventListener('blur',()=>{if(fillDrag)endFillDrag(false);});
window.addEventListener('keydown',e=>{if(fillDrag&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();endFillDrag(false);}},true);
app.addEventListener('pointerdown',startChartPointerDrag,true);
window.addEventListener('pointermove',previewChartPointerDrag);
window.addEventListener('pointerup',()=>finishChartPointerDrag(true));
window.addEventListener('pointercancel',()=>finishChartPointerDrag(false));
app.addEventListener('pointerdown',e=>{if(e.target.closest('.ribbon-color'))recordColorSelection();},true);
app.addEventListener('pointerdown',e=>{if((activePalette||borderMenuOpen)&&!e.target.closest('.format-popover,[data-action=fill-palette],[data-action=text-palette],[data-action=border-menu]')){activePalette=null;paletteExpanded=false;borderMenuOpen=false;document.querySelectorAll('.format-popover').forEach(el=>el.remove());}if(fontDropdownOpen&&!e.target.closest('.font-menu,.font-picker-trigger')){qoCloseSheetFonts();}},true);
app.addEventListener('focusin',e=>{if(e.target?.matches?.('input[type=color]')&&!pendingColorSelection)recordColorSelection();});
let qoSVActive=false;
app.addEventListener('pointerdown',e=>{
 const zone=e.target.closest('#palette-sv');if(!zone)return;
 qoSVActive=true;qoPaletteSVAt(e.clientX,e.clientY);try{zone.setPointerCapture(e.pointerId);}catch{}e.preventDefault();
});
app.addEventListener('pointermove',e=>{if(qoSVActive)qoPaletteSVAt(e.clientX,e.clientY);});
window.addEventListener('pointerup',()=>{qoSVActive=false;});
window.addEventListener('keydown',e=>{
 if(borderMenuOpen&&document.querySelector('.border-popover')&&['Escape','Tab','ArrowDown','ArrowUp','Home','End'].includes(e.key)){const items=[...document.querySelectorAll('.border-popover [role=menuitem]')];if(e.key==='Escape'){borderMenuOpen=false;render();document.querySelector('[data-action=border-menu]')?.focus({preventScroll:true});}else if(items.length){const i=items.indexOf(document.activeElement);const next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+((e.key==='ArrowUp'||(e.key==='Tab'&&e.shiftKey))?-1:1)+items.length)%items.length;items[next].focus({preventScroll:true});}e.preventDefault();e.stopImmediatePropagation();return;}if(smartTableHelpOpen&&document.querySelector('.qo-central-help')){if(e.key==='Escape'){closeSmartTableHelp();e.preventDefault();e.stopImmediatePropagation();}else if(e.key==='Tab'){const panel=document.querySelector('.qo-central-help');const nodes=[...panel.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(n=>n.getClientRects().length);if(nodes.length){const i=nodes.indexOf(document.activeElement);nodes[(i<0?(e.shiftKey?nodes.length-1:0):(i+(e.shiftKey?-1:1)+nodes.length)%nodes.length)].focus({preventScroll:true});}e.preventDefault();e.stopImmediatePropagation();}}
},true);
window.addEventListener('keydown',e=>{
 if(page==='photo'&&qoCropSession&&e.key==='Escape'){qoPhotoCancelCrop();e.preventDefault();e.stopImmediatePropagation();return;}
 if(page!=='photo'||e.defaultPrevented||document.querySelector('dialog[open]:modal')||document.getElementById('qo-appearance-menu')||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 if(qoCropSession){if(e.key==='Escape')qoPhotoCancelCrop();else if(e.key==='Enter')qoPhotoCommitCrop();else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const step=e.shiftKey?10:1;qoCropSession.crop=movePhotoCrop(qoCropSession.crop,(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0)/qoCropSession.full.w,(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0)/qoCropSession.full.h);qoPhotoRender();}e.preventDefault();e.stopImmediatePropagation();return;}
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&(['KeyZ','KeyY'].includes(e.code)||['z','y'].includes(e.key.toLowerCase()))){
  e.preventDefault();qoPhotoStep(e.code==='KeyY'||e.key.toLowerCase()==='y'||e.shiftKey);return;
 }
 if((e.key==='Delete'||e.key==='Backspace')&&qoPhotoSelection().length){e.preventDefault();qoPhotoRemoveSelection();return;}
 if(e.key==='Escape'&&(qoPhotoDrag||qoPhotoActiveStroke||qoPhotoMarquee)){qoPhotoCancelPointer();e.preventDefault();e.stopPropagation();return;}
 if(e.key==='Escape'&&qoPhotoSelection().length){qoPhotoSetSelection([]);qoPhotoRefresh();e.preventDefault();}
},true);
app.addEventListener('keydown',e=>{
 if(fontDropdownOpen&&e.target.closest('.font-menu,.font-picker-trigger')){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();qoCloseSheetFonts(true);return;}
  if(e.key==='Tab'){qoCloseSheetFonts(true);return;}
  const options=Array.from(document.querySelectorAll('.sheet-page .font-menu [role=option]')),i=options.indexOf(e.target);
  if(options.length&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   const k=e.key==='Home'?0:e.key==='End'?options.length-1:e.key==='ArrowDown'?Math.min(options.length-1,i+1):Math.max(0,i-1);
   e.preventDefault();e.stopPropagation();options[k].focus();return;
  }
 }
 if(e.target.id==='palette-sv'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
  if(e.key==='ArrowUp')paletteVal=Math.min(100,paletteVal+2);
  if(e.key==='ArrowDown')paletteVal=Math.max(0,paletteVal-2);
  if(e.key==='ArrowLeft')paletteSat=Math.max(0,paletteSat-2);
  if(e.key==='ArrowRight')paletteSat=Math.min(100,paletteSat+2);
  qoColorPickerPreview();e.preventDefault();
 }
 if(e.key==='Escape'&&sizeContext){sizeContext=null;document.getElementById('size-context-menu')?.remove();e.preventDefault();return;}
 if(e.key==='Escape'&&smartTableHelpOpen){closeSmartTableHelp();e.preventDefault();return;}
 if(e.key==='Escape'&&linkEditorRef){linkEditorRef=null;render();return;}
 if(e.key==='Escape'&&(fontDropdownOpen||activePalette)){fontDropdownOpen=false;activePalette=null;paletteExpanded=false;render();}
});

app.addEventListener('input',e=>{
 if(e.target.id==='qo-photo-size'){qoPhotoSize=Number(e.target.value);const out=document.getElementById('qs-brush-output');if(out)out.textContent=String(qoPhotoSize);return;}
 if(e.target.id==='qs-zoom'){qoPhotoZoomTo(Number(e.target.value)/100);return;}
 if(e.target.id==='qs-project-title'){qoPhotoFile=e.target.value.slice(0,120)||'Без названия';qoPhotoPersist();return;}
 if(e.target.matches('[data-photo-adjust]')){qoPhotoAdjust[e.target.dataset.photoAdjust]=Number(e.target.value);e.target.previousElementSibling.textContent=String(e.target.value)+'%';qoPhotoRender();qoPhotoPersist();return;}
 if(e.target.id==='qo-writer-header'||e.target.id==='qo-writer-footer'){
  const key=e.target.id==='qo-writer-header'?'header':'footer';qoWriter.layout[key]=e.target.value.slice(0,120);qoWriter.layout=qoWriterLayout();qoWriterUpdatePagePreview();qoPersistWriter();return;
 }
 if(e.target.id==='qo-writer-page'||e.target.id==='qo-writer-title'){qoPersistWriter();if(e.target.id==='qo-writer-page')qoWriterStats();return;}
 if(e.target.id==='qo-slides-title'){qoPersistSlides();return;}
 if(e.target.id==='qo-slide-text'){
  const item=qoSlide()?.items.find(i=>i.id===qoSlides.selected);if(item){const value=e.target.value.slice(0,QO_SLIDES_LIMITS.text);if(!qoSlideEditItem(item,{text:value})){e.target.value=item.text||'';return;}const el=document.querySelector('.qo-slide-stage [data-slide-item="'+CSS.escape(item.id)+'"]');if(el)el.textContent=value;
   const thumb=document.querySelector('.qo-slide-thumb.active');
   if(thumb){
    const s=qoSlide(),caption=qxSlideCaption(s),label=thumb.querySelector('.qx-slide-caption'),index=s.items.findIndex(x=>x.id===item.id),node=thumb.querySelector('.qo-slide-frame')?.children[index];
    if(node)node.textContent=value;if(label)label.textContent=caption;thumb.setAttribute('aria-label','Слайд '+(qoSlides.active+1)+': '+caption);
   }
  }
  return;
 }
 if(e.target.id==='qo-filter-search'){filterUiQuery=e.target.value;qoFilterRefreshChoices();return;}if(e.target.matches('[data-filter-index]')){const value=filterUiChoices[Number(e.target.dataset.filterIndex)];if(value!==undefined){if(e.target.checked)filterUiPicked.add(value);else filterUiPicked.delete(value);}qoFilterRefreshChoices();return;}if(e.target.id==='find-term')searchTerm=e.target.value;else if(e.target.id==='replace-term')replaceTerm=e.target.value;else if(e.target.id==='palette-hue'){paletteHue=Number(e.target.value);qoColorPickerPreview();}else if(e.target.id==='palette-hex'){if(qoSetCustomColor(e.target.value))qoColorPickerPreview();}});
app.addEventListener('change',async e=>{const t=e.target;
 if(page==='writer'&&t.id?.startsWith('qo-writer-para-')){
  const kind=t.id.slice('qo-writer-para-'.length);
  if(Object.hasOwn(QO_WRITER_PARAGRAPH_FIELDS,kind)){
   qoWriterParagraphApply(kind,t.value);t.value=String(qoWriterParagraphMeasure(t.value,kind));return;
  }
 }
 if(t.id==='qo-writer-file'){
  const file=t.files?.[0];if(!file)return;t.value='';
  const kind=file.name.toLowerCase(),docx=kind.endsWith('.docx')||file.type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if(!docx&&!/\.(qdoc|txt|html?)$/.test(kind)){t.value='';status('Поддерживаются DOCX, QDOC, HTML и TXT. Исходный документ сохранён.',true);return;}
  const qdoc=!docx&&kind.endsWith('.qdoc');
  if(qdoc&&!qoQdocFits(file.size)){status('QDOC превышает предел 12 МБ. Текущий документ не изменён.',true);return;}
  if(!qdoc&&file.size>(docx?12_000_000:3_000_000)){status('Файл превышает допустимый размер',true);return;}
  try{
   if(docx){
    const incoming=await qoDocxImport(file);
    qoReplaceWriter({name:incoming.name,html:qoSafeRich(incoming.html),layout:{...qoWriterDefaults(),...incoming.layout},updated:Date.now()});

   }else{
    const raw=await file.text();
    if(raw.startsWith('PK')||raw.includes('\u0000'))throw Error('Двоичный файл нельзя открыть как текст');
    if(kind.endsWith('.qdoc')){
     const doc=JSON.parse(raw);if(doc?.format!=='quantum-writer'||typeof doc.html!=='string')throw Error('Недопустимый QDOC');
     // Earlier readers accepted unversioned and v1 documents; never down-convert an explicitly unknown version.
     if(Object.hasOwn(doc,'version')&&doc.version!==1&&doc.version!==2)throw Error('Неподдерживаемая версия QDOC. Исходный файл и текущий документ не изменены.');
     const next={name:(doc.name||file.name).slice(0,120),html:qoSafeRich(doc.html,true),layout:doc.layout,updated:Date.now()};
     if(doc.diagnostic&&confirm('В QDOC есть диагностика. Заменить текущую диагностику содержимым файла?')){
      qoWriter={...next,diagnostic:doc.diagnostic,diagnosticMode:doc.diagnosticMode};qdForgetAuthorPosition();
     }
     else qoReplaceWriter(next);
    }else qoReplaceWriter({name:file.name.replace(/\.[^.]+$/,''),html:/\.html?$/.test(kind)?qoSafeRich(raw,true):'<p>'+esc(raw).replace(/\n/g,'<br>')+'</p>',layout:qoWriterDefaults(),updated:Date.now()});
   }
   qoWriter.layout=qoWriterLayout();qoWriterSelectionRange=null;qoWriterImageSelect(null);render();qoPersistWriter();
   if(docx)status('DOCX импортирован. Базовое форматирование сохранено; сложная вёрстка Word может отличаться.');
  }catch(error){status('Не удалось открыть документ: '+error.message,true);}return;
 }
 if(t.id==='qo-writer-image-file'){
  const file=t.files?.[0];if(!file)return;
  if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>1_500_000){status('Допустимы PNG/JPEG/WebP/GIF размером до 1,5 МБ',true);return;}
  const reader=new FileReader();reader.onload=()=>{
   const img=String(reader.result||'');if(!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(img)){status('Не удалось открыть изображение',true);return;}
   qoWriterInsert('<p><img src="'+img+'" alt="Изображение" style="width:75%"></p><p><br></p>');
  };reader.readAsDataURL(file);t.value='';return;
 }
 if(['qo-writer-margin','qo-writer-font','qo-writer-size','qo-writer-line','qo-writer-paper','qo-writer-orientation'].includes(t.id)){
  const key=t.id.replace('qo-writer-','');qoWriter.layout[key]=['font','paper','orientation'].includes(key)?t.value:Number(t.value);
  qoWriter.layout=qoWriterLayout();qoWriterUpdatePagePreview();qoPersistWriter();return;
 }
 if(t.id==='qo-writer-page-number'){qoWriter.layout.pageNumber=t.checked;qoWriter.layout=qoWriterLayout();qoWriterUpdatePagePreview();qoPersistWriter();return;}
 if(t.id==='qo-writer-text-color'||t.id==='qo-writer-highlight'){
  qoWriterFocusSelection();document.execCommand(t.id==='qo-writer-highlight'?'hiliteColor':'foreColor',false,t.value);qoWriterRememberSelection();qoPersistWriter();return;
 }
 if(t.id==='qo-writer-img-width'){
  if(qoWriterSelectedImage?.isConnected){qoWriterSelectedImage.style.width=t.value+'%';qoPersistWriter();}return;
 }
 if(page==='photo'&&t.id==='qs-image-file'){const f=t.files?.[0];if(f)try{await qoPhotoInsertImage(f);}catch(error){status(error.message,true);}t.value='';return;}
 if(page==='photo'&&t.id==='qs-background-color'){if(psLivePage().backgroundStyle){psChangePages(d=>{const p=d.pages.find(q=>q.id===d.activePageId);delete p.backgroundStyle;p.bg=t.value;p.transparent=false;});return;}qoPhotoSnapshot();qoPhotoBG=t.value;qoPhotoTransparent=false;qoPhotoRefresh();return;}
 if(page==='photo'&&t.id==='qs-transparent'){qoPhotoSnapshot();qoPhotoTransparent=t.checked;qoPhotoRefresh();return;}
 if(page==='photo'&&t.id.startsWith('qs-object-')){const current=qoPhotoObject();if(!current)return;if(current.locked){qoPhotoSyncFields();return;}const o=structuredClone(current),key=t.id.slice('qs-object-'.length),b=qoPhotoBounds(o);
  if(t.type==='number'&&(!t.value||!t.validity.valid)){qoPhotoSyncFields();return;}
  if(key==='opacity')o.opacity=Number(t.value)/100;else if(key==='rotation')o.rotation=Math.max(-360,Math.min(360,Number(t.value)||0));else if(key==='color')o.color=t.value;else if(key==='text'){const v=t.value.slice(0,10000),slot=typeof ps04TitleSlot==='function'&&ps04TitleSlot(psLivePage(),o);
   if(v!==o.text&&slot){if(!ps04ApplyTitleFit(o,v,slot)){t.setAttribute('aria-invalid','true');status(ps04HeadingTooLong,true);return;}t.removeAttribute('aria-invalid');}
   else{if(o.runs)o.runs=psTypeRebaseRuns(o.text||'',v,o.runs);o.text=v;}}else if(key==='size')o.size=Math.max(1,Math.min(300,Number(t.value)||1));else if(key==='filled')o.fill=t.checked;
  else if(key==='x')qoPhotoMove(o,Number(t.value)-b.x,0);else if(key==='y')qoPhotoMove(o,0,Number(t.value)-b.y);else if(key==='w')qoPhotoResizeObject(o,Number(t.value),b.h);else if(key==='h')qoPhotoResizeObject(o,b.w,Number(t.value));
  if(JSON.stringify(o)!==JSON.stringify(current)){
   qoPhotoSnapshot();
   if(key==='text'&&!o.runs)delete current.runs;Object.assign(current,o);
  }
  qoPhotoSyncFields();return;
 }
 if(t.id==='qo-photo-color'){qoPhotoColor=t.value;return;}
 if(t.id==='qo-photo-file'){const file=t.files?.[0];if(file)try{await qoPhotoFileLoad(file);}catch(error){status(error.message,true);}t.value='';return;}
 if(t.id==='qo-writer-block'){
  const tag=t.value;qoWriterFocusSelection();document.execCommand('formatBlock',false,tag);qoWriterRememberSelection();qoWriterSyncCommands();qoPersistWriter();return;
 }
 if(t.id==='qo-slides-bg'){const slides=qoSlides.slides.slice();slides[qoSlides.active]={...qoSlide(),bg:t.value};qoPersistSlides({...qoSlides,slides});render();return;}
 if(t.matches('[data-slide-prop]')){
  const live=qoSlide()?.items.find(i=>i.id===qoSlides.selected);if(!live)return;const item={...live};
  const prop=t.dataset.slideProp;
  if(prop==='bold')item.bold=t.checked;
  else if(['x','y','w','h','size'].includes(prop))item[prop]=Math.max(prop==='size'?10:prop==='w'||prop==='h'?5:0,Math.min(prop==='size'?100:100,Number(t.value)||0));
  else if(prop==='color')item.color=t.value;
  else if(prop==='fill'&&/^#[0-9a-f]{6}$/i.test(t.value))item.fill=t.value;
  else if(prop==='align'&&['left','center','right'].includes(t.value))item.align=t.value;
  const ok=qoSlideEditItem(live,item),value=(ok?item:live)[prop];
  if(prop==='bold')t.checked=!!value;else t.value=value??t.defaultValue??'';
  if(ok)qoSlidePaintProperty(live.id,prop,value);return;
 }
 if(t.id==='qo-slide-image-picker'||t.id==='qo-slide-import-picker'){
  const file=t.files?.[0];if(!file)return;
  try{
   if(t.id==='qo-slide-image-picker'){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1_500_000)throw Error('Поддерживаются PNG, JPG или WebP до 1,5 МБ');
    const result=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Ошибка чтения изображения'));reader.readAsDataURL(file);});
    qoSlideAddObject('image',result);
   }else{
    if(file.size>QO_SLIDES_LIMITS.fileBytes)throw Error('Файл презентации превышает 32 МБ');
    const next=qoDecodeSlides(await file.text());qoSlides=next;render();qoPersistSlides();
   }
  }catch(error){status(error.message,true);}
  return;
 }

 if(t.id==='qo-filter-operator'){const el=document.getElementById('qo-filter-term');if(el)el.disabled=['empty','notEmpty'].includes(t.value);return;}
if(t.id==='font-family-select'){if(FONT_FAMILIES.includes(t.value))qoPickFont(t.value);return;}
 if(t.id==='font-size-select'){const value=Number(t.value);if(Number.isInteger(value)&&value>=6&&value<=72)applyStyle({fontSize:value});return;}

 if(dataTool&&['data-tool-delimiter','data-tool-overwrite','data-tool-header','data-tool-key'].includes(t.id)){
  if(t.id==='data-tool-delimiter')dataTool.delimiter=t.value;
  if(t.id==='data-tool-overwrite')dataTool.overwrite=t.checked;
  if(t.id==='data-tool-header')dataTool.header=t.checked;
  if(t.id==='data-tool-key')dataTool.key=t.value;
  render();return;
 }
 if(['chart-labels','chart-legend','chart-grid','chart-trendline','chart-trend-equation','chart-trend-r2','chart-trend-type'].includes(t.id)||t.dataset.chartColor!==undefined){
  const patch=t.id==='chart-labels'?{labels:t.checked}:t.id==='chart-legend'?{legend:t.value}:
   t.id==='chart-grid'?{grid:t.checked}:
   t.id==='chart-trendline'?{trendline:t.checked}:
   t.id==='chart-trend-equation'?{trendEquation:t.checked}:
   t.id==='chart-trend-r2'?{trendR2:t.checked}:
   t.id==='chart-trend-type'?{trendType:t.value}:(()=>{const chart=(sheet()?.charts||[]).find(c=>c.id===selectedChartId),range=rectangle(chart.from,chart.to),colors=Array.from({length:range.c2-range.c1},(_,i)=>chartOptions(chart).colors[i]||CHART_COLORS[i]);
     colors[Number(t.dataset.chartColor)]=t.value;return {colors};})();
  try{transact(()=>changeChart(sheet(),selectedChartId,{options:patch}));render();}
  catch(err){status(err.message,true);}return;
 }
 if(t.id==='print-paper'){printSettingChange({paper:t.value});return;}if(t.id==='print-orientation'){printSettingChange({orientation:t.value});return;}if(t.id==='print-scale'){printSettingChange({scale:Number(t.value)});return;}if(t.id==='print-fit'){printSettingChange({fitWidth:t.checked});return;}if(t.id==='validation-cell-select'){try{transact(()=>setTypedCell(sheet(),activeCell,t.value));setSelection(activeCell);status('Значение выбрано из списка');}catch(err){status(err.message,true);}return;}if(t.id==='validation-kind'){document.getElementById('validation-list-row').hidden=t.value!=='list';document.getElementById('validation-number-row').hidden=t.value!=='number';return;}if(t.id==='cf-kind'){document.getElementById('cf-threshold-label').hidden=t.value==='scale';document.getElementById('cf-color-label').hidden=t.value==='scale';return;}if(t.id==='chart-title'){try{transact(()=>changeChart(sheet(),selectedChartId,{title:t.value}));render();}catch(err){status(err.message,true);}return;}if(t.id==='find-term'){searchTerm=t.value;}else if(t.id==='find-scope'){searchScope=t.value==='book'?'book':'sheet';findIndex=-1;}else if(t.id==='replace-term'){replaceTerm=t.value;}else if(t.id==='qo-office-restore-file'){void qoChooseOfficeRestore(t.files?.[0]);t.value='';}else if(t.id==='file-picker'){importFile(t.files?.[0]);t.value='';}else if(t.id==='book-name'){if(!book())return;const next=t.value.trim();if(next){transact(()=>{book().name=next});}else t.value=book().name;}else if(t.id==='text-color'){applySelectedColor('color',t.value);}else if(t.id==='fill-color'){applySelectedColor('bg',t.value);}else if(t.id==='palette-custom-color'){applySelectedColor(activePalette,t.value);activePalette=null;render();document.getElementById('grid-scroll')?.focus({preventScroll:true});}else if(t.id==='formula-input'){if(t.value===getCell(sheet(),activeCell).value)return;try{transact(()=>setTypedCell(sheet(),activeCell,t.value));drawGrid();setSelection(activeCell);}catch(err){status(err.message||'Недопустимое значение',true);t.value=getCell(sheet(),activeCell).value;}}});
app.addEventListener('keydown',e=>{if(e.target.id==='size-context-number'&&e.key==='Enter'){e.preventDefault();applyContextSize();return;}if(e.target.id==='size-context-number'&&e.key==='Escape'){e.preventDefault();sizeContext=null;document.getElementById('size-context-menu')?.remove();return;}if(e.target.id==='find-term'&&e.key==='Enter'){e.preventDefault();nextMatch();return;}if(e.target.id==='name-box'&&e.key==='Enter'){e.preventDefault();const val=e.target.value.toUpperCase().replaceAll('$',''),match=/^([A-Z]+[1-9]\d*)(?::([A-Z]+[1-9]\d*))?$/.exec(val);if(match&&parseCell(match[1])?.row<LIMITS.rows&&parseCell(match[1])?.col<LIMITS.columns&&rowVisible(sheet(),parseCell(match[1]).row)&&columnVisible(sheet(),parseCell(match[1]).col)){setSelection(match[1],match[2]&&parseCell(match[2])?.row<LIMITS.rows&&parseCell(match[2])?.col<LIMITS.columns?match[2]:match[1]);const p=parseCell(match[1]);ensureVisible(p.row,p.col);e.target.blur();document.getElementById('grid-scroll')?.focus({preventScroll:true});}else status('Неверный адрес ячейки',true);}if(e.target.id==='formula-input')qxSheetFormulaKey(e);});
app.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-resize]');if(!handle||e.button!==0||!sheet())return;e.preventDefault();e.stopPropagation();commitEditor();mouseSelecting=false;
 const axis=handle.dataset.resize,index=Number(handle.dataset.index);resizeDrag={axis,index,start:axis==='col'?e.clientX:e.clientY,original:axis==='col'?columnWidth(sheet(),index):rowHeight(sheet(),index),value:null,sheetId:sheet().id};document.body.classList.add('is-resizing');});
window.addEventListener('pointermove',e=>{if(!resizeDrag||!sheet()||sheet().id!==resizeDrag.sheetId)return;const d=resizeDrag;const offset=(d.axis==='col'?e.clientX:e.clientY)-d.start;const min=d.axis==='col'?DIMENSIONS.minColumn:DIMENSIONS.minRow,max=d.axis==='col'?DIMENSIONS.maxColumn:DIMENSIONS.maxRow;const next=Math.min(max,Math.max(min,Math.round(d.original+offset)));
 if(d.value===next)return;d.value=next;if(d.axis==='col')setColumnWidth(sheet(),d.index,next);else setRowHeight(sheet(),d.index,next);drawGrid();});
window.addEventListener('pointerup',()=>{if(!resizeDrag)return;const d=resizeDrag;resizeDrag=null;document.body.classList.remove('is-resizing');if(!sheet()||sheet().id!==d.sheetId)return;
 if(d.axis==='col')setColumnWidth(sheet(),d.index,d.original);else setRowHeight(sheet(),d.index,d.original);
 if(d.value!==null&&d.value!==d.original){transact(()=>{if(d.axis==='col')setColumnWidth(sheet(),d.index,d.value);else setRowHeight(sheet(),d.index,d.value);});status(`Размер: ${d.value} px`);}drawGrid();});
window.addEventListener('pointercancel',()=>{if(!resizeDrag)return;const d=resizeDrag;resizeDrag=null;document.body.classList.remove('is-resizing');if(sheet()?.id===d.sheetId){if(d.axis==='col')setColumnWidth(sheet(),d.index,d.original);else setRowHeight(sheet(),d.index,d.original);drawGrid();}});
app.addEventListener('dblclick',e=>{const handle=e.target.closest('[data-resize]');if(!handle)return;e.preventDefault();e.stopPropagation();if(handle.dataset.resize==='col')autoFitColumn(Number(handle.dataset.index));else resetRowHeight(Number(handle.dataset.index));},true);
document.addEventListener('selectionchange',()=>{if(page==='writer'){wfQueueWriterCapture();qoWriterRememberSelection();qoWriterParagraphSync();qoWriterSyncCommands();}});
app.addEventListener('click',e=>{
 if(page!=='writer')return;
 if(e.target.matches('#qo-writer-page img'))qoWriterImageSelect(e.target);
 else if(e.target.closest('#qo-writer-page'))qoWriterImageSelect(null);
});
app.addEventListener('keydown',e=>{if(qoWriterSelectedImage&&e.target.closest?.('#qo-writer-page')&&(e.key.length===1||/^(Arrow|Home|End|Backspace|Delete|Enter)/.test(e.key)))qoWriterImageSelect(null);});
app.addEventListener('mousedown',e=>{if(e.target.closest('[data-action^="writer-"]'))e.preventDefault();},true);
app.addEventListener('paste',e=>{
 if(e.target.closest('#qo-writer-page')){
  e.preventDefault();document.execCommand('insertText',false,e.clipboardData?.getData('text/plain')||'');qoPersistWriter();
 }
},true);
// TASK095: Studio pointer transactions and cancellation.
app.addEventListener('pointerdown',e=>{
 if(page!=='photo'||e.button!==0||e.target.id!=='qo-photo-canvas')return;
 const pos=qoPhotoCoords(e);qoPhotoCompare=false;qoPhotoGuides=[];
 if(qoPhotoTool==='select'){
  const selected=qoPhotoSelection(),single=selected.length===1?selected[0]:null;
  const handle=single&&!single.locked?qoPhotoHandles(single).find(h=>Math.hypot(pos[0]-h.point[0],pos[1]-h.point[1])<10/qoPhotoZoom):null;
  const obj=handle?single:qoPhotoHit(pos),additive=e.shiftKey||e.ctrlKey||e.metaKey;
  if(obj){if(additive&&!handle){qoPhotoSelectObject(obj,true);}else{
   if(!qoPhotoSelection().some(o=>o.id===obj.id))qoPhotoSelectObject(obj,false);
   const editable=qoPhotoSelection().filter(o=>!o.locked);if(editable.length){const b=qoPhotoBounds(obj);qoPhotoDrag={id:obj.id,start:pos,prev:pos,mode:handle?.key==='rotate'?'rotate':handle?'resize':'move',handle:handle?.key,bounds:b,initial:structuredClone(obj),objects:structuredClone(editable),ids:editable.map(o=>o.id),before:qoPhotoState(qoPhotoHistory.at(-1)),redo:qoPhotoRedo.slice(),started:false};}
  }}else{qoPhotoMarquee={start:pos,end:pos,additive,initial:additive?qoPhotoSelection().map(x=>x.id):[]};if(!additive)qoPhotoSetSelection([]);}
  qoPhotoUpdateSelectionInspector();e.target.setPointerCapture?.(e.pointerId);e.preventDefault();return;
 }
 if(qoPhotoTool!=='brush')return;qoPhotoBrushRedo=qoPhotoRedo.slice();qoPhotoSnapshot();qoPhotoActiveStroke={id:qoPhotoId(),tool:'brush',color:qoPhotoColor,opacity:qoPhotoBrushOpacity,size:qoPhotoSize,points:[pos],fill:false};qoPhotoSetSelection([]);e.target.setPointerCapture?.(e.pointerId);e.preventDefault();
});
app.addEventListener('pointermove',e=>{
 if(page!=='photo')return;
 if(qoPhotoDrag){const d=qoPhotoDrag,pos=qoPhotoCoords(e),o=qoPhotoStrokes.find(x=>x.id===d.id);if(!o)return;
  if(!d.started&&Math.hypot(pos[0]-d.start[0],pos[1]-d.start[1])<1)return;
  if(!d.started){qoPhotoSnapshot();d.started=true;}
  if(d.mode==='move'){
   let dx=pos[0]-d.start[0],dy=pos[1]-d.start[1];const b=qoPhotoSelectionBounds(d.objects);qoPhotoGuides=[];
   if(!e.altKey){const equal=qoPsEqualGaps(b,dx,dy,d.ids);dx=equal.dx;dy=equal.dy;qoPhotoGuides.push(...equal.guides);for(const axis of ['x','y']){if(equal.guides.some(g=>g[0]==='gap-'+axis))continue;const start=axis==='x'?b.x:b.y,size=axis==='x'?b.w:b.h,delta=axis==='x'?dx:dy;const candidates=[0,(axis==='x'?qoPhotoCanvasW:qoPhotoCanvasH)/2,axis==='x'?qoPhotoCanvasW:qoPhotoCanvasH];for(const other of qoPhotoStrokes.filter(x=>!d.ids.includes(x.id)&&!x.hidden)){const v=qoPhotoVisualBounds(other),a=axis==='x'?v.x:v.y,z=axis==='x'?v.w:v.h;candidates.push(a,a+z/2,a+z);}let distance=6/qoPhotoZoom,correction=0,guide=null;for(const target of candidates)for(const offset of [0,size/2,size]){const diff=target-(start+delta+offset);if(Math.abs(diff)<distance){distance=Math.abs(diff);correction=diff;guide=target;}}if(guide!==null){if(axis==='x')dx+=correction;else dy+=correction;qoPhotoGuides.push([axis,guide]);}}}
   for(const original of d.objects){const target=qoPhotoStrokes.find(x=>x.id===original.id);Object.assign(target,structuredClone(original));qoPhotoMove(target,dx,dy);}
  }else if(d.mode==='rotate'){const b=d.bounds,c=[b.x+b.w/2,b.y+b.h/2],angle=(Math.atan2(pos[1]-c[1],pos[0]-c[0])-Math.atan2(d.start[1]-c[1],d.start[0]-c[0]))*180/Math.PI+(d.initial.rotation||0);o.rotation=e.shiftKey?Math.round(angle/15)*15:Math.round(angle*10)/10;
  }else{
   const b=d.bounds,c=[b.x+b.w/2,b.y+b.h/2],sx=d.handle.includes('e')?1:-1,sy=d.handle.includes('s')?1:-1,anchor=rotatePoint([sx===1?b.x:b.x+b.w,sy===1?b.y:b.y+b.h],c,d.initial.rotation||0),local=rotatePoint(pos,anchor,-(d.initial.rotation||0));let w=Math.max(8,(local[0]-anchor[0])*sx),h=Math.max(8,(local[1]-anchor[1])*sy);if((d.initial.tool==='image'&&!e.altKey)||e.shiftKey){const ratio=b.w/Math.max(1,b.h);if(w/h>ratio)h=w/ratio;else w=h*ratio;}Object.assign(o,structuredClone(d.initial));qoPhotoResizeObject(o,w,h);const after=qoPhotoBounds(o),center=rotatePoint([anchor[0]+sx*after.w/2,anchor[1]+sy*after.h/2],anchor,o.rotation||0);qoPhotoMove(o,center[0]-after.w/2-after.x,center[1]-after.h/2-after.y);
  }d.prev=pos;qoPhotoRender();return;
 }
 if(qoPhotoMarquee){qoPhotoMarquee.end=qoPhotoCoords(e);qoPhotoRender();return;}if(qoPhotoActiveStroke){qoPhotoActiveStroke.points.push(qoPhotoCoords(e));qoPhotoRender();}
});
app.addEventListener('pointerup',()=>{if(page!=='photo')return;if(qoPhotoDrag){const changed=qoPhotoDrag.started;qoPhotoDrag=null;qoPhotoGuides=[];if(changed)qoPhotoRefresh();else qoPhotoUpdateSelectionInspector();return;}if(qoPhotoMarquee){const a=qoPhotoMarquee.start,b=qoPhotoMarquee.end,ids=new Set(qoPhotoMarquee.initial),x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),w=Math.abs(a[0]-b[0]),h=Math.abs(a[1]-b[1]);if(w>4&&h>4)for(const o of qoPhotoStrokes){if(o.hidden)continue;const v=qoPhotoVisualBounds(o);if(v.x<x+w&&v.x+v.w>x&&v.y<y+h&&v.y+v.h>y)for(const id of qoPhotoExpandSelection(o))ids.add(id);}qoPhotoMarquee=null;qoPhotoSetSelection(ids);qoPhotoRefresh();return;}if(qoPhotoActiveStroke){qoPhotoStrokes.push(qoPhotoActiveStroke);qoPhotoActiveStroke=null;qoPhotoRefresh();}});
function qoPhotoCancelPointer(){if(!qoPhotoDrag&&!qoPhotoActiveStroke&&!qoPhotoMarquee)return;if(qoPhotoDrag?.started){const state=qoPhotoDrag.before,redo=qoPhotoDrag.redo;qoPhotoHistory.pop();qoPhotoApplyState(state);qoPhotoRedo=redo;}if(qoPhotoActiveStroke){const state=qoPhotoHistory.pop();if(state)qoPhotoApplyState(state);qoPhotoRedo=qoPhotoBrushRedo||[];}qoPhotoDrag=null;qoPhotoActiveStroke=null;qoPhotoMarquee=null;qoPhotoGuides=[];qoPhotoRefresh();}
window.addEventListener('pointercancel',qoPhotoCancelPointer);window.addEventListener('blur',qoPhotoCancelPointer);
window.addEventListener('keydown',e=>{if(page==='photo'&&e.key==='Escape')qoPhotoCancelPointer();});

app.addEventListener('pointerdown',e=>{
 if(page!=='slides'||e.button!==0)return;
 const object=e.target.closest('.qo-slide-stage [data-slide-item]');if(!object)return;
 const item=qoSlide().items.find(i=>i.id===object.dataset.slideItem);if(!item)return;
 e.preventDefault();if(qoSlides.selected!==item.id&&!wfSlideView(qoSlides.active,item.id))return;qoSlideDrag={id:item.id,originalX:item.x,originalY:item.y,x:e.clientX,y:e.clientY,element:object};
 document.querySelectorAll('.qo-slide-stage .qo-slide-object').forEach(el=>el.classList.toggle('selected',el===object));
});
window.addEventListener('pointermove',e=>{
 if(!qoSlideDrag||page!=='slides')return;
 const rect=qoSlideDrag.element.closest('.qo-slide-frame')?.getBoundingClientRect();if(!rect)return;
 const item=qoSlide().items.find(i=>i.id===qoSlideDrag.id);if(!item)return;
 qoSlideDrag.nextX=Math.max(0,Math.min(100-item.w,qoSlideDrag.originalX+100*(e.clientX-qoSlideDrag.x)/rect.width));
 qoSlideDrag.nextY=Math.max(0,Math.min(100-item.h,qoSlideDrag.originalY+100*(e.clientY-qoSlideDrag.y)/rect.height));
 qoSlideDrag.element.style.left=qoSlideDrag.nextX+'%';qoSlideDrag.element.style.top=qoSlideDrag.nextY+'%';
});
window.addEventListener('pointerup',()=>{if(qoSlideDrag){const d=qoSlideDrag;qoSlideDrag=null;const item=qoSlide().items.find(x=>x.id===d.id);if(item&&Number.isFinite(d.nextX)&&Number.isFinite(d.nextY))qoSlideEditItem(item,{x:d.nextX,y:d.nextY});if(page==='slides')render();}});
window.addEventListener('keydown',e=>{if(page!=='slides')return;
 const overlay=document.getElementById('qo-slides-overlay');if(!overlay||overlay.hidden)return;
 if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){e.preventDefault();qxCloseShow();return;}
 if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();qxShowStep(e.key==='ArrowRight'?1:-1);}
});
app.addEventListener('mousedown',e=>{if(e.button!==0)return;const cell=e.target.closest('.grid-cell');if(cell){if(e.target.closest('.filter-head,.cell-checkbox,.qo-cell-link'))return;e.preventDefault();const ref=cell.dataset.ref;window.getSelection()?.removeAllRanges();const additive=e.ctrlKey||e.metaKey,alreadySelected=additive&&inAnySelection(parseCell(ref).row,parseCell(ref).col);
 if(additive)toggleCellSelection(ref);else setSelection(e.shiftKey?activeCell:ref,ref);
 if(e.detail>=2&&!additive){mouseSelecting=false;editCell();}
 else{mouseSelecting=!additive||!alreadySelected;document.getElementById('grid-scroll')?.focus({preventScroll:true});}}});
app.addEventListener('mouseover',e=>{if(!mouseSelecting)return;const cell=e.target.closest('.grid-cell');if(cell&&cell.dataset.ref!==rangeEnd)setSelection(activeCell,cell.dataset.ref,true);});
window.addEventListener('mouseup',()=>{mouseSelecting=false;});
app.addEventListener('dblclick',e=>{const cell=e.target.closest('.grid-cell');if(cell){if(e.target.closest('.filter-head,.cell-checkbox,.qo-cell-link'))return;setSelection(cell.dataset.ref);editCell();}});
function captureSelection(){if(!requireSingleRange())return null;if(!sheet()||refuseHiddenSelection())return null;const rect=rectangle(activeCell,rangeEnd);if(rect&&(rect.r2-rect.r1+1)*(rect.c2-rect.c1+1)>10000){status('Копирование ограничено 10 000 ячеек',true);return null;}try{internalClipboard=copyCells(sheet(),activeCell,rangeEnd,book());return internalClipboard;}catch(error){status(error.message,true);return null;}}
async function cutSelection(){
 const clip=captureSelection();if(!clip)return false;
 clip.mode='cut';clip.bookId=book().id;clip.sheetId=sheet().id;
 internalClipboard=clip;
 try{await navigator.clipboard.writeText(clip.text);}catch{/* Retain internal clipboard without a browser permission */}
 status('Вырезано: исходные ячейки сохраняются до успешной вставки Ctrl+V');
 return true;
}
async function copySelection(){const clip=captureSelection();if(!clip)return false;
 try{await navigator.clipboard.writeText(clip.text);status('Скопировано','success');}catch{status('Скопировано внутри Quantum Sheets (буфер браузера недоступен)','warning');}
 return true;}
function pasteOnlyValues(){
 if(!requireSingleRange())return false;
 if(!sheet())return false;
 if(!internalClipboard){status('Сначала скопируйте диапазон через Ctrl+C',true);return false;}
 if(refuseHiddenSelection())return false;
 try{
  let info;
  transact(()=>{info=pasteValuesCells(sheet(),activeCell,internalClipboard,book());});
  setSelection(activeCell,info.end);
  status(`Вставлены только значения: ${info.rows} × ${info.cols}`);return true;
 }catch(error){status(error.message||'Вставка значений отменена',true);return false;}
}
function pasteIntoCells(text,clip=null){if(!requireSingleRange())return false;if(!sheet()||refuseHiddenSelection())return false;
 try{
  if(!clip&&typeof text!=='string')throw Error('Буфер обмена пуст');
  if(!clip&&text.length===0)throw Error('Буфер обмена пуст');
  let info;const moving=clip?.mode==='cut';
  transact(()=>{info=moving?moveCells(book(),sheet(),activeCell,clip):clip?pasteCells(sheet(),activeCell,clip):pasteTSV(sheet(),activeCell,text);});
  if(moving)internalClipboard=null;
  setSelection(activeCell,info.end);status(moving?`Перемещено: ${info.rows} × ${info.cols}`:`Вставлено: ${info.rows} × ${info.cols}`);return true;
 }catch(error){status(error.message||'Вставка не выполнена',true);return false;}
}
// Clipboard events handle external data. In-app keyboard copy/paste also works on file:// without Clipboard API permissions.
window.addEventListener('copy',e=>{
 if(page!=='sheet'||editing||e.target?.matches?.('input,textarea,[contenteditable]')){internalClipboard=null;return;}
 const clip=captureSelection();if(!clip)return;
 if(e.clipboardData){e.preventDefault();e.clipboardData.setData('text/plain',clip.text);status('Скопировано');}
});
window.addEventListener('cut',e=>{
 if(page!=='sheet'||editing||e.target?.matches?.('input,textarea,[contenteditable]'))return;
 e.preventDefault();cutSelection();
 if(e.clipboardData&&internalClipboard?.mode==='cut')e.clipboardData.setData('text/plain',internalClipboard.text);
});
window.addEventListener('paste',e=>{
 if(page!=='sheet'||editing||e.target?.matches?.('input,textarea,[contenteditable]'))return;
 const text=e.clipboardData?.getData('text/plain');if(text===undefined)return;e.preventDefault();
 const clip=internalClipboard&&(text===internalClipboard.text||text==='')?internalClipboard:null;
 pasteIntoCells(text,clip);
});
// Copying in other windows invalidates a stale private clipboard; external paste stays native.
window.addEventListener('blur',()=>{internalClipboard=null;});
window.addEventListener('keydown',e=>{if(page!=='sheet'||!sheet()||e.defaultPrevented||e.isComposing)return;
 // Grid navigation is not keyboard navigation in a dialog, menu or focused native control.
 if(e.target?.closest?.('dialog[open],select'))return;
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target?.closest?.('button,a[href],summary,[role="button"],input[type="checkbox"],input[type="range"]'))return;
 const t=e.target,form=t?.matches('input,textarea,[contenteditable]');
 // KeyboardEvent.key is layout dependent: physical Ctrl+Z may report "я"
 // on Russian keyboards. KeyboardEvent.code remains KeyZ / KeyY.
 const shortcut=(latin,code)=>e.code===code||e.key?.toLowerCase()===latin;
 // Preserve native text undo ONLY for a cell editor or actively modified input.
 const textEdit=!!editing||!!(form&&!t?.matches('#name-box,input[type=color]')&&
   !(t?.id==='formula-input'&&t.value===getCell(sheet(),activeCell).value));

 if((e.ctrlKey||e.metaKey)&&(e.code==='KeyK'||e.key.toLowerCase()==='k')&&!form){e.preventDefault();openLinkEditor();return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();showSearch();return;}
 if((e.ctrlKey||e.metaKey)&&shortcut('s','KeyS')){e.preventDefault();saveBook(e.shiftKey);return;}
 if((e.ctrlKey||e.metaKey)&&shortcut('z','KeyZ')&&!textEdit){e.preventDefault();if(e.shiftKey)redo();else undo();return;}
 if((e.ctrlKey||e.metaKey)&&shortcut('y','KeyY')&&!textEdit){e.preventDefault();redo();return;}
 if((e.ctrlKey||e.metaKey)&&shortcut('d','KeyD')&&!form){e.preventDefault();fillSelected('down');return;}
 if((e.ctrlKey||e.metaKey)&&shortcut('r','KeyR')&&!form){e.preventDefault();fillSelected('right');return;}
 if(form)return;
 if(e.altKey&&(e.key==='='||e.code==='Equal')){e.preventDefault();autoSum();return;}
 if((e.ctrlKey||e.metaKey)&&(e.key.toLowerCase()==='c'||e.code==='KeyC')){e.preventDefault();copySelection();return;}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&shortcut('v','KeyV')){e.preventDefault();pasteOnlyValues();return;}
 if((e.ctrlKey||e.metaKey)&&(e.key.toLowerCase()==='v'||e.code==='KeyV')&&internalClipboard){e.preventDefault();pasteIntoCells(null,internalClipboard);return;}
 if((e.ctrlKey||e.metaKey)&&shortcut('x','KeyX')){e.preventDefault();cutSelection();return;}
 if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();clearSelected();return;}
 if(e.key==='F2'){e.preventDefault();editCell();return;}
 const steps={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Tab:[0,e.shiftKey?-1:1],Enter:[e.shiftKey?-1:1,0]};
 if(steps[e.key]){e.preventDefault();moveSelection(...steps[e.key],e.shiftKey&&e.key.startsWith('Arrow'));return;}
 if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();editCell(e.key);}
});
window.addEventListener('keydown',e=>{
 if(!['writer','photo'].includes(page)||e.defaultPrevented||e.isComposing||e.altKey||!(e.ctrlKey||e.metaKey))return;
 if(e.code!=='KeyS'&&e.key.toLowerCase()!=='s')return;
 e.preventDefault();
 if(e.repeat||document.querySelector('dialog:modal,#qo-writer-symbols-dialog')||qoCropSession)return;
 qoOfficeSave(e.shiftKey);
},true);
// Education shortcuts must never invoke a command of another editor.
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||!(e.ctrlKey||e.metaKey)||e.altKey||!['diagnostics','work','bank','studio'].includes(page))return;
 const modal=document.querySelector('dialog[open]:not(.qw-bank-inline)');
 if(modal)return;
 const key=e.code==='KeyO'?'o':e.code==='KeyS'?'s':e.code==='KeyP'?'p':e.key.toLowerCase();
 if(key==='o'){if(document.querySelector('.qw-bank-edit-dialog[open]'))return;e.preventDefault();document.querySelector('.global-bar [data-action="import"]')?.click();}
 else if(key==='s'){e.preventDefault();document.querySelector('.global-bar [data-action="save"]')?.click();}
 else if(key==='p'){
  e.preventDefault();
  if(page==='studio'){if(materialSession.doc)materialPrint(materialSession.doc,false);return;}
  if(page==='work'){qwPreview();return;}
  if(page==='diagnostics'){
   const variant=document.querySelector('[data-qd-action="variant-print"][data-variant-kind="student"]');
   if(variant&&!variant.disabled&&variant.getClientRects().length)variant.click();
   else status('Откройте параметры вариантов или отчёт диагностики для печати.');
   return;
  }
  status('Для печати выберите задания и соберите вариант в конструкторе.');
 }
});
window.addEventListener('beforeunload',e=>{if((editing&&!commitEditor())||storeWarning){e.preventDefault();e.returnValue='';}});
qoWriterNavigationInstall();
qoReadEducationView();
page=qoEducationView.area||'home';
render();
if(page==='work')qoRestoreWorkView();
for(const event of ['click','change','scroll','input'])document.addEventListener(event,qoScheduleEducationView,{capture:true,passive:true});
window.addEventListener('pagehide',qoRememberEducationView);
window.addEventListener('beforeunload',qoRememberEducationView);
qoMiniSheetInstall();
if(qoNativeDesktop){
 globalThis.qoFlushForClose=()=>{if(!commitEditor())throw Error('Закрытие отменено: исправьте значение в ячейке или нажмите Esc.');qoRememberEducationView();};
 globalThis.qoDraftStatusChanged=()=>{updateSaveIndicator();const label=document.getElementById('qw-save-state');if(label)label.textContent=qwStorageError||(globalThis.qoDraftStatusSummary?.()||globalThis.qoDraftStatus());const studio=document.querySelector('.qs-saved-indicator');if(studio)studio.textContent=(globalThis.qoDraftStatusSummary?.()||globalThis.qoDraftStatus());};
 globalThis.qoDraftStatusChanged();
 void qwBankOpen().catch(error=>status('Банк SQLite: '+error.message,true));
}

// RELEASE-0.4.4: read-only version information, no storage changes.
document.addEventListener("click",event=>{const trigger=event.target.closest("[data-action=release-about]");if(trigger)qaReleaseAbout(document,trigger,QO_RELEASE_VERSION,qoNativeDesktop);});
