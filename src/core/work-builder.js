import {qt04Transport,QW_TIME04} from './scientific-time04.js';
import {qs4ArtGet,qs4ArtSet,qs4ArtCommit,qs4ArtOptions} from './scientific-art.js';
/* TASK144: standalone mathematics/physics workbench, reusing Office shell/symbols. */
const QW_KEY='quantum-office.work-builder.v1',QW_BANK_KEY='quantum-office.work-bank.v1',
 QW_BANK_NUMBER_KEY='quantum-office.work-bank.number-sequence.v1';
let qwDoc=qwProject(),qwSelected='',qwLeft=false,qwRight=false,qwStorageError='',qwCorrupt='',qwUndo=[],qwRedo=[],qwExported='',qwBusy=false,qwRecentWork=null,qwWorkZoom={percent:100,fit:''};
qwDoc.layout='compact';
try{const raw=localStorage.getItem(QW_KEY);if(raw)try{qwDoc=qwValidate(JSON.parse(raw));}catch(e){qwCorrupt=raw;qwStorageError='Не удалось открыть черновик. Скачайте исходные данные.';}}catch(e){qwStorageError='Хранилище недоступно. Сохраняйте QWORK.';}

// TASK167.3: view preferences only; never include these in QWORK/QWBANK.
const QW_PANELS_KEY='quantum-office.education-panels.v1';
const qwPanelDefaults={work:{left:228,right:260,hideLeft:false,hideRight:false},visual:{left:254,right:278,hideLeft:false,hideRight:false},pdf:{left:254,hideLeft:false},diagnostics:{left:240,right:272,hideLeft:false,hideRight:false},bank:{left:208,right:350,hideLeft:false,hideRight:false},bankEdit:{right:282,hideRight:false}};
function qwPanelPreference(key){let saved={};try{saved=JSON.parse(localStorage.getItem(QW_PANELS_KEY)||'{}')[key]||{};}catch{}const result={...qwPanelDefaults[key]};for(const side of ['left','right'])if(side in result){const n=saved[side];if(typeof n==='number'&&Number.isFinite(n))result[side]=Math.max(180,Math.min(440,n));result[side==='left'?'hideLeft':'hideRight']=saved[side==='left'?'hideLeft':'hideRight']===true;}return result;}
function qwSavePanelPreference(key,value){
 try{
  const all=JSON.parse(localStorage.getItem(QW_PANELS_KEY)||'{}');
  if(!all||typeof all!=='object'||Array.isArray(all))throw Error('Некорректные сохранённые настройки панелей');
  all[key]=value;localStorage.setItem(QW_PANELS_KEY,JSON.stringify(all));return true;
 }catch(error){
  // Async native failures are reported by the durable storage retry/recovery UI.
  console.warn('Настройки панелей не записаны:',error);
  status('Не удалось сохранить настройки панелей. Изменения действуют до закрытия рабочей области.',true);return false;
 }
}
/* Saved Layout-dialog widths and native splitters cooperate. No keys are
 * created for legacy users, so their 180..440px panel preferences stay intact. */
function qwDockLayoutBridge(key,root){
 const prefs=globalThis.qoLayoutPrefs,registered=['diagnostics','work','bank'].includes(key);
 const saved=side=>registered&&prefs?prefs.get(key,side+'Width',null):null;
 const local=side=>'--qo-layout-'+side;
 return {
  size(side,n){return saved(side)===null?Math.max(180,Math.min(440,Math.round(n))):Math.max(160,Math.min(420,Math.round(n)));},
  has(side){return saved(side)!==null;},
  preview(side,n){if(saved(side)!==null)root.style.setProperty(local(side),n+'px');},
  commit(side,n){if(saved(side)!==null){prefs.set(key,side+'Width',n);root.style.removeProperty(local(side));}}
 };
}

function qwInstallPanels(root,key,toolbar,panels){
 if(!root||!toolbar)return;let pref=qwPanelPreference(key);const shared=qwDockLayoutBridge(key,root);
 root.dataset.qwPanelKind=key;root.classList.add('qw-dock-layout');
 const tools=document.createElement('div');tools.className='qw-dock-controls';toolbar.append(tools);
 const entries=Object.entries(panels).map(([side,[selector,label,direction=side==='left'?1:-1]])=>{
  const panel=root.querySelector(selector),button=document.createElement('button'),handle=document.createElement('div');
  button.type='button';button.dataset.qwDockToggle=side;button.textContent=label;button.setAttribute('aria-controls',panel.id||(panel.id='qw-dock-'+key+'-'+side));
  handle.className='qw-dock-divider qw-dock-'+side;handle.dataset.qwDockResize=side;handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-label','Ширина: '+label);handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-valuemin','180');handle.setAttribute('aria-valuemax','440');handle.setAttribute('aria-controls',panel.id);
  // The work inspector starts below the command bands. Its true resizing surface
  // is the two-column layout, not the whole work frame (whose title and toolbars
  // remain full width). With no task there is no resize target.
  const handleHost=key==='work'&&side==='right'?panel.closest('.qw-bank-edit-layout'):root;
  tools.append(button);handleHost?.append(handle);
  const hide=side==='left'?'hideLeft':'hideRight';
  button.onclick=()=>{pref[hide]=!pref[hide];apply();qwSavePanelPreference(key,pref);};
  const resize=n=>{pref[side]=shared.size(side,n);shared.preview(side,pref[side]);apply();};
  handle.onfocus=()=>{handle.setAttribute('aria-valuemin',shared.has(side)?'160':'180');handle.setAttribute('aria-valuemax',shared.has(side)?'420':'440');handle.setAttribute('aria-valuenow',String(Math.round(panel.getBoundingClientRect().width)));};
  handle.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();resize(e.key==='Home'?(shared.has(side)?160:180):e.key==='End'?(shared.has(side)?420:440):panel.getBoundingClientRect().width+(e.key==='ArrowRight'?1:-1)*direction*(e.shiftKey?32:8));shared.commit(side,pref[side]);qwSavePanelPreference(key,pref);});
  let start=null;
  handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();start={x:e.clientX,w:panel.getBoundingClientRect().width};handle.setPointerCapture(e.pointerId);});
  handle.addEventListener('pointermove',e=>{if(start)resize(start.w+(e.clientX-start.x)*direction);});
  const finish=()=>{if(start){start=null;shared.commit(side,pref[side]);qwSavePanelPreference(key,pref);}};
  handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);handle.addEventListener('lostpointercapture',finish);
  return{side,hide,button,handle};
 });
 const reset=document.createElement('button');reset.type='button';reset.dataset.qwDockReset=key;reset.textContent='Сброс панелей';reset.onclick=()=>{pref={...qwPanelDefaults[key]};for(const {side} of entries)shared.commit(side,pref[side]);apply();qwSavePanelPreference(key,pref);};tools.append(reset);
 function apply(){
  if(key==='bank')for(const {side,hide} of entries){toolbar.style.setProperty('--di-bank-'+side,pref[side]+'px');toolbar.classList.toggle('di-bank-no-'+side,pref[hide]);}
  for(const {side,hide,button,handle} of entries){root.style.setProperty('--qw-dock-'+side,pref[side]+'px');root.classList.toggle('qw-dock-hide-'+side,pref[hide]);button.setAttribute('aria-expanded',String(!pref[hide]));handle.setAttribute('aria-valuenow',String(pref[side]));handle.hidden=pref[hide];}}
 apply();
}
// An internal mode occupies the same shell body; no modal top layer, no second route.
// Keep the underlying document DOM mounted (including scroll and selection).
function qwReleaseMode(d){
 const host=d?.closest('.qw-mode-host'),body=host?.parentElement;if(!body)return;
 host.remove();
 const parent=[...body.children].filter(el=>el.classList.contains('qw-mode-host')).at(-1);
 body.classList.toggle('qw-mode-active',!!parent);
 for(const el of body.children)el.inert=!!parent&&el!==parent;
 if(host.qwReturnScroll!==undefined){const center=body.querySelector('.qw-center');if(center)center.scrollTop=host.qwReturnScroll;}
 // A nested mode is not a native modal; its opener was temporarily inert.
 // The command can be recreated while applying a working copy.
 if(host.qwModeOpener)queueMicrotask(()=>{
  if(!body.isConnected||(host.qwModeOwner&&!host.qwModeOwner.open))return;
  const opener=host.qwModeOpener,action=opener.dataset.qaAction;
  const target=opener.isConnected?opener:action&&[...body.querySelectorAll('[data-qa-action]')].find(el=>el.dataset.qaAction===action);
  if(target?.isConnected&&!target.closest('[inert]'))target.focus({preventScroll:true});
 });
}
// Local child cancellation and global abandonment are different decisions.
function qwActiveEditorDirty(){
 if(globalThis.QuantumOfficeInkHost?.dirty?.())return true;
 const nested=document.querySelector('.qw-equation-editor:modal,.ms-illustration:modal');
 const d=document.getElementById('qw-dialog')||document.getElementById('qw-task-editor');
 return !!(nested?.qwDirty?.()||d?.qwDirty?.()||d?.qwParentDirty?.());
}
function qwCanNavigate(){
 if(globalThis.QuantumOfficeInkHost?.busy?.())return false;
 const d=document.getElementById('qw-dialog')||document.getElementById('qw-task-editor');
 if(!globalThis.QuantumOfficeInkHost?.embedded&&globalThis.QuantumOfficeInkHost?.dirty?.()&&!confirm('Отменить несохранённые изменения рукописи?'))return false;
 if(d?.qwBusy?.())return false;
 const nested=document.querySelector('.qw-equation-editor:modal,.ms-illustration:modal');
 if(nested?.qwDirty?.())return confirm('Отменить незаписанные правки и закрыть редактор?');
 if(d?.qwParentDirty?.())return confirm('Отменить несохранённые изменения задания?');
 return !d?.qwCanLeave||d.qwCanLeave();
}
globalThis.qoCanCloseEditors=qwCanNavigate;
if(typeof window!=='undefined')window.addEventListener('beforeunload',e=>{if(!globalThis.__TAURI__&&qwActiveEditorDirty()){e.preventDefault();e.returnValue='';}});
function qwEnsureEducationMode(){if(!document.querySelector('.qo-education-workspace>.qo-education-body'))route('work');return !!document.querySelector('.qo-education-workspace>.qo-education-body');}
function qwOpenMode(d,mode,body=document.querySelector('.qo-education-workspace>.qo-education-body')){
 if(!body)throw Error('Рабочая область недоступна');
 const host=document.createElement('section');host.className='qw-mode-host';host.dataset.qwMode=mode;host.setAttribute('aria-label',d.querySelector('header strong').textContent);
 const modalOwner=body.closest('dialog:modal');
 if(document.activeElement!==document.body&&(body.contains(document.activeElement)||!modalOwner)){host.qwModeOpener=document.activeElement;host.qwModeOwner=modalOwner;}
 host.qwReturnScroll=body.querySelector('.qw-center')?.scrollTop;for(const el of body.children)el.inert=true;body.classList.add('qw-mode-active');body.append(host);host.append(d);d.classList.add('qw-workspace-mode');
 d.querySelector('[data-qw-close]').setAttribute('aria-label','Вернуться');d.querySelector('[data-qw-close]').title='Вернуться';
 const close=d.close.bind(d),remove=d.remove.bind(d);d.close=(...args)=>{close(...args);qwReleaseMode(d);};d.remove=()=>{qwReleaseMode(d);remove();};
 const leave=()=>{if(d.qwRequestClose){d.qwRequestClose();return;}if(!d.qwCanLeave||d.qwCanLeave())d.close();};
 d.querySelector('[data-qw-close]').onclick=leave;
 if(modalOwner){
  // Let the active control/inner drawer handle Escape first. Then consume the
  // default synchronously: otherwise Chromium ALSO cancels the enclosing modal.
  host.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||e.target.closest?.('dialog')!==d)return;
   e.preventDefault();e.stopPropagation();if(d.isConnected&&d.open)leave();
  });
 }else d.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.closest?.('.qw-workspace-mode')===d)queueMicrotask(()=>{if(!e.defaultPrevented&&d.isConnected&&d.open)leave();});});
 d.show();
}

function qwFocusCondition(surface){const start={path:[],offset:0};qwLiveRestore(surface,[start,start]);}
function qwCurrent(){return qwDoc.tasks.find(q=>q.id===qwSelected)||null;}
function qwActive(){return typeof page!=='undefined'&&page==='work';}
function qwRemember(value=JSON.stringify(qwDoc)){if(qwUndo.at(-1)!==value)qwUndo.push(value);qwUndo=qwUndo.slice(-20);qwRedo=[];}
function qwPersist(){
 if(qwCorrupt)return false;
 qwDoc.version=qwDoc.tasks.some(q=>q.type==='matching'||q.illustrations?.length)?2:1;
 try{localStorage.setItem(QW_KEY,JSON.stringify(qwDoc));qwStorageError='';}catch(e){qwStorageError='Черновик не записан. Скачайте QWORK.';}
 if(typeof page!=='undefined')qwFooter(qwActive());
 const el=document.getElementById('qw-save-state');if(el)el.textContent=qwStorageError|| (qoNativeDesktop&&globalThis.qoDraftStatus?(globalThis.qoDraftStatusSummary?.()||globalThis.qoDraftStatus()):qwExported===JSON.stringify(qwDoc)?(qoNativeDesktop?'Экспортирован QWORK':'Скачивание QWORK запрошено'):'Черновик на устройстве');return !qwStorageError;
}
function qwChange(fn){qwRemember();fn();qwPersist();qwRender();}
// DI03. Only command families from the work/bank shell opt in. Science renderers retain their own grammar.
const qwWorkCommandRoles=Object.freeze({
 'bank-new':'primary','bank-edit-save':'primary','confirm-bank-save':'primary','meta-apply':'primary','preview-pdf':'primary',
 'bank-solve-selection':'command','bank-add-selection':'command','bank-assemble':'command','bank-years':'command','bank-classify':'command',
 'bank-edit-back':'command','bank-export':'command','bank-import':'command','bank-backup':'command','bank-restore':'command',
 'bank-zip-backup':'command','bank-zip-restore':'command','bank-zip-verify':'command','bank-zip-protections':'command',
 'bank-zip-temporary':'command','bank-clean-assets':'danger','bank-copies':'command','bank-cancel-backup':'command',
 'add':'primary','new':'command','open':'command','bank':'launch','recent':'launch','example':'launch',
 'left':'command','right':'command','return-bank':'launch','settings':'command','undo':'tool','redo':'tool',
 'quick-add':'command','preview-cancel':'command','delete':'danger','duplicate':'command','preview-tasks':'command','preview-answers':'command'
});
function qwButton(action,label,extra=''){const role=qwWorkCommandRoles[action];return '<button '+(role?'data-qo-command="'+role+'" ':'')+'type="button" data-qw-action="'+action+'" '+extra+'>'+label+'</button>';}
function qwOptions(values,current){return values.map(([k,v])=>'<option value="'+qwEsc(k)+'" '+(String(k)===String(current)?'selected':'')+'>'+qwEsc(v)+'</option>').join('');}
function qwField(key,label,value,type='text',extra=''){return '<label>'+label+'<input data-qw-field="'+key+'" type="'+type+'" value="'+qwEsc(value)+'" '+extra+'></label>';}
function qwSelect(key,label,values,value){return '<label>'+label+'<select data-qw-field="'+key+'">'+qwOptions(values,value)+'</select></label>';}
function qwCheck(key,label,on){return '<label class="qo-choice qw-check"><input type="checkbox" data-qw-field="'+key+'" '+(on?'checked':'')+'><span>'+label+'</span></label>';}
function qwQuickButtons(){return '<div class="qw-quick-add" aria-label="Добавить задание">'+[['short','Краткий ответ','line'],['extended','Развёрнутый ответ','text'],['test','Тест','rect'],['matching','Соответствие','line'],['diagram','Рисунок / схема','triangle'],['graph','График','quadratic'],['text','Текстовое задание','text']].map(([type,title,icon])=>qwButton('quick-add',qwVisualIcon(icon)+'<span>'+title+'</span>','data-type="'+type+'"')).join('')+'</div>';}
function qwTaskSummary(value){
 return String(value||'').slice(0,1600)
  .replace(/^\s{0,3}(?:>[ \t]?)+/gm,'')
  .replace(/^[ \t]*::format [^\r\n]*(?:\r?\n|$)/gm,'')
  .replace(/^[ \t]*\[\![a-z]+(?: [^\]\r\n]*)?\][ \t]*/gm,'')
  .replace(/\[\[(?:style [^\]\r\n]{1,180}|\/style)\]\]/g,'')
  .replace(/^[ \t]*(?:#{1,4}|::(?:left|center|right|justify))\s+/gm,'')
  .replace(/\\\((.*?)\\\)|\$([^$\n]{1,600})\$/g,(_,explicit,dollar)=>{
   const formula=explicit??dollar;return /[\\{}]/.test(formula)?'…':formula;
  })
  .replace(/(\*\*|__|~~|\+\+|\x60)([^\n]+?)\1/g,'$2')
  .replace(/(^|[\s(])([*_])([^*_\n]+)\2/g,'$1$3')
  .replace(/\s+/g,' ').trim().slice(0,185);
}
function qwTaskLabel(task){
 return task.title||qwTaskSummary(task.prompt)||(!task.answerVisible&&task.type==='short'?'Текстовое задание':QW_TYPES[task.type]);
}
/* QD02: search the outline without mutating tasks, drag order, selection or the active editor. */
let qwStructureQuery='';
function qwStructureFilter(nav,needle){
 const words=needle.trim().toLocaleLowerCase('ru-RU').replaceAll('ё','е').split(/\s+/).filter(Boolean);
 let group=null,visible=0,groupHits=0;
 const flush=()=>{if(group)group.hidden=!!words.length&&!groupHits;};
 for(const node of nav.children){
  if(node.matches('[data-task-part]')){flush();group=node;groupHits=0;continue;}
  if(!node.matches('[data-task-row]'))continue;
  const hay=((group?.dataset.taskPart||'')+' '+node.textContent).toLocaleLowerCase('ru-RU').replaceAll('ё','е');
  node.hidden=!words.every(word=>hay.includes(word));if(!node.hidden){groupHits++;visible++;}
 }
 flush();return visible;
}
function qwBindStructureSearch(host){
 const input=host.querySelector('[data-qw-structure-search]'),nav=host.querySelector('nav[aria-label="Порядок заданий"]');
 if(!input||!nav)return;
 const status=host.querySelector('.qw-structure-status');
 const apply=()=>{const n=qwStructureFilter(nav,qwStructureQuery);status.textContent=qwStructureQuery?(n?'Найдено: '+n:'Нет совпадений'):'';};
 input.addEventListener('input',()=>{qwStructureQuery=input.value.slice(0,150);apply();});
 input.addEventListener('keydown',e=>{if(e.isComposing)return;if(e.key==='Escape'&&input.value){e.preventDefault();e.stopPropagation();input.value=qwStructureQuery='';apply();}else if(e.key==='Enter'){const row=[...nav.querySelectorAll('[data-task-row]')].find(r=>!r.hidden);if(row){e.preventDefault();row.querySelector('[data-qw-action="select"]')?.click();}}});
 apply();
}
function qwTaskNavigation(){return qwDoc.tasks.map((t,i)=>((!i||qwDoc.tasks[i-1].part!==t.part)?'<h3 data-task-part="'+qwEsc(t.part)+'" data-task-gap="'+i+'">'+qwEsc(t.part||'Без части')+'</h3>':'')+'<div class="qw-nav-row" data-task-row="'+i+'" data-task-id="'+qwEsc(t.id)+'"><button type="button" draggable="true" class="qw-task-drag" data-drag-id="'+qwEsc(t.id)+'" aria-label="Перетащить задание '+(i+1)+'" title="Перетащите для изменения порядка"><svg viewBox="0 0 12 20" aria-hidden="true"><path d="M4 4h0m4 0h0M4 10h0m4 0h0M4 16h0m4 0h0" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></button><button type="button" class="qw-nav-task" data-qw-action="select" data-id="'+qwEsc(t.id)+'" aria-current="'+(t.id===qwSelected)+'" title="'+qwEsc(qwTaskLabel(t))+'"><b>'+(i+1)+'</b><span>'+qwEsc(qwTaskLabel(t))+'</span></button></div>').join('');}
function qwToolbar(){
 const tool=(action,title,icon)=>qoWorkButton(action,title,icon,'','qw-ribbon-icon');
 const group=buttons=>'<div class="qw-ribbon-group" data-qo-command-group="toolbar">'+buttons.join('')+'</div>';
 return group([tool('work-new','Создать работу','new'),tool('work-open','Открыть QWORK','folder'),tool('work-save','Сохранить QWORK','save')])+
  group([tool('work-preview','Предпросмотр A4','eye'),tool('work-pdf','Печать листа ученика / PDF','printer'),tool('work-answers','Предпросмотр ключа преподавателя','file-text')])+
  group([tool('work-bank','Собрать работу из банка','folder')]);
}
function qwLayoutSelect(current){
 return '<label class="qw-pdf-format-field" id="qw-pdf-format"><span>Формат PDF</span><select name="qw-pdf-layout">'+qwFormatOptions(current)+'</select></label>';
}
function qwFigureLayoutControls(){
 const figures=qwDoc.tasks.filter(q=>q.figure!=='none'&&(q.figure!=='image'||q.image));
 if(!figures.length)return '';
 const q=figures.find(q=>q.id===qwSelected)||figures[0],manual=q.figureWidthMode==='manual';
 return '<section class="qw-figure-layout"><h3>Иллюстрация</h3><label class="qw-pdf-field"><span>Задание</span><select id="qw-layout-figure-task">'+qwOptions(figures.map(q=>[q.id,'№ '+(qwDoc.tasks.indexOf(q)+1)+' — '+({graph:'График',diagram:'Схема',image:'Изображение'}[q.figure])]),q.id)+'</select></label>'+
 '<label class="qw-pdf-field"><span>Размер</span><select id="qw-layout-figure-mode">'+qwOptions([['auto','Автоматически'],['manual','Вручную']],manual?'manual':'auto')+'</select></label>'+
 '<label class="qw-pdf-field"><span>Ширина, мм</span><input id="qw-layout-figure-width" type="number" min="31.75" max="124.35" step="any" value="'+(q.figureWidth*25.4/96).toFixed(2)+'" '+(manual?'':'disabled')+'></label>'+
 '<button type="button" id="qw-layout-figure-reset" '+(manual?'':'disabled')+'>Автоматический размер</button><output id="qw-layout-figure-effective" aria-live="polite"></output></section>';
}
const QW_PUBLISH_SECTIONS={prompt:'Условие',comment:'Решение',answer:'Ответ',criteria:'Критерии'};
function qwPublishObjects(task){
 const objects=[];
 if(task.figure!=='none'&&(task.figure!=='image'||task.image))objects.push({id:'figure',kind:'figure',label:{graph:'График',diagram:'Схема',image:'Изображение'}[task.figure]});
 for(const [field,name] of Object.entries(QW_PUBLISH_SECTIONS)){
  if(!task[field]?.includes('|'))continue;
  const template=document.createElement('template');template.innerHTML=qwPrintFieldHTML(task[field]);
  [...template.content.querySelectorAll('table')].slice(0,40).forEach((table,index)=>objects.push({id:field+':'+index,kind:'table',field,index,columns:table.rows[0].cells.length,label:name+' · таблица '+(index+1)}));
 }
 return objects;
}
const QW_FIGURE_POSITIONS={auto:'Автоматически',left:'Слева',right:'Справа',below:'Под условием'};
function qwPlacementNote(task,actual){
 const requested=qwFigurePosition(task);
 return actual&&requested!==actual?'Задано: '+QW_FIGURE_POSITIONS[requested]+'. В макете: '+QW_FIGURE_POSITIONS[actual]+'.':'';
}
function qwPublishInspector(){
 return '<section class="qw-publish-inspector" data-qw-publish><h3>Объекты задания</h3><label data-publish-task-label>Задание<select data-publish-task></select></label>'+
  '<label>Объект<select data-publish-object></select></label><div class="qw-design-fields" data-publish-fields></div><p data-publish-message role="status" hidden></p></section>';
}
function qwBindPublishInspector(host,getTasks,onApply,selectedTask=()=>null){
 const taskPicker=host.querySelector('[data-publish-task]'),objectPicker=host.querySelector('[data-publish-object]'),fields=host.querySelector('[data-publish-fields]'),message=host.querySelector('[data-publish-message]');
 let tasks=[],objects=[];
 const selected=()=>tasks.find(task=>task.id===taskPicker.value);
 const current=()=>objects.find(object=>object.id===objectPicker.value);
 const warning=text=>{message.textContent=text;message.hidden=!text;};
 const styleOf=(task,object)=>object.kind==='figure'?task.publishing?.figure:task.publishing?.tables?.[object.field]?.[object.index];
 const field=(name,caption,control)=>'<label class="qw-pdf-field"><span>'+caption+'</span>'+control.replace(' DATA',' data-style-field="'+name+'"')+'</label>';
 const number=(name,caption,value,min,max,step=1)=>field(name,caption,'<input DATA type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">');
 const choice=(name,caption,value,options)=>field(name,caption,'<select DATA>'+qwOptions(options,value)+'</select>');
 function showFields(){
  const task=selected(),object=current();warning('');
  if(!object){fields.innerHTML='';return;}
  const settings=qwPublishStyle(styleOf(task,object)??{},object.kind),figure=object.kind==='figure';
  const align=[['left','Слева'],['center','По центру'],['right','Справа']];
  fields.innerHTML=(figure?
   number('width','Ширина, %',settings.width,15,100)+number('maxMm','Максимум, мм',settings.maxMm,20,190)+
   choice('position','Размещение',qwFigurePosition(task),Object.entries(QW_FIGURE_POSITIONS))+
   choice('align','Выравнивание рисунка под условием',settings.align,align)+number('gapMm','Внешний отступ, мм',settings.gapMm,0,8,.5):
   number('width','Ширина, % (0 — по содержимому)',settings.width,0,100)+
   field('columns','Доли столбцов через пробел','<input DATA type="text" inputmode="numeric" maxlength="48" value="'+settings.columns.join(' ')+'" placeholder="Автоматически">')+
   choice('align','Выравнивание ячеек',settings.align,align)+number('fontPt','Шрифт, пт',settings.fontPt,7,14,.5)+
   number('padMm','Отступ в ячейках, мм',settings.padMm,0,4,.25)+number('borderPt','Границы, пт',settings.borderPt,.25,2,.25)+
   choice('header','Заголовочная строка',settings.header,[['plain','Обычная'],['bold','Жирный текст'],['shade','Жирный текст с заливкой']]))+
   '<button type="button" data-publish-reset>Сбросить оформление</button>';
 }
 function chooseObjects(){
  const task=selected(),previous=objectPicker.value;objects=task?qwPublishObjects(task):[];
  objectPicker.innerHTML=qwOptions(objects.length?objects.map(o=>[o.id,o.label]):[['','Нет иллюстраций и таблиц']],previous);
  objectPicker.disabled=!objects.length;showFields();
 }
 function sync(){
  const previous=taskPicker.value||selectedTask();tasks=getTasks();
  taskPicker.innerHTML=qwOptions(tasks.map((task,index)=>[task.id,'№ '+(index+1)+(task.title?' · '+task.title:'')]),previous);
  host.querySelector('[data-publish-task-label]').hidden=tasks.length<=1;chooseObjects();
 }
 function apply(reset=false,changedField=''){
  const task=selected(),object=current();if(!task||!object)return;
  try{
   // Position alone must not opt a legacy illustration into a different sizing model.
   if(changedField==='position'){
    const position=fields.querySelector('[data-style-field=position]').value;
    if(position!==qwFigurePosition(task))onApply(task,task.publishing||{},position);
    return;
   }
   let style=null;
   if(!reset){
    const values={};
    for(const input of fields.querySelectorAll('[data-style-field]')){
     if(input.type==='number'&&(!input.value||!input.checkValidity()))return;
     values[input.dataset.styleField]=input.type==='number'?input.valueAsNumber:input.value;
    }
    if(typeof values.columns==='string'){
     values.columns=values.columns.trim()?values.columns.trim().split(/\s+/).map(Number):[];
     if(values.columns.length&&values.columns.length!==object.columns)throw Error('Укажите '+object.columns+' долей или оставьте поле пустым для автоширины');
    }
    style=qwPublishStyle(values,object.kind);
   }
   const publishing=structuredClone(task.publishing||{});
   if(object.kind==='figure'){if(style)publishing.figure=style;else delete publishing.figure;}
   else{
    publishing.tables??={};const table=publishing.tables[object.field]??=[];
    while(table.length<=object.index)table.push(null);
    table[object.index]=style;
   }
   const normalized=qwPublishSettings(publishing);
   if(JSON.stringify(normalized)!==JSON.stringify(task.publishing||{}))onApply(task,normalized,object.kind==='figure'&&reset?'auto':undefined);
   warning('');if(reset)showFields();
  }catch(error){warning(error.message);}
 }
 taskPicker.onchange=chooseObjects;objectPicker.onchange=showFields;
 fields.addEventListener('input',e=>{if(e.target.type==='number'||e.target.tagName==='SELECT')apply(false,e.target.dataset.styleField);});
 fields.addEventListener('change',e=>apply(false,e.target.dataset.styleField));
 fields.addEventListener('click',e=>{if(e.target.closest('[data-publish-reset]'))apply(true);});
 sync();return sync;
}
function qwUsePublishing(task,publishing,position){
 if(position!==undefined){
  task.position=position;
  if(publishing.figure)publishing={...publishing,figure:{...publishing.figure,position}};
 }
 if(Object.keys(publishing).length)task.publishing=publishing;else delete task.publishing;
}
const QW_ZOOM_STEPS=[50,75,100,125,150,175,200];
function qwPublishZoomControls(){
 return '<div class="qw-zoom" data-qo-command-group="toolbar" role="group" aria-label="Масштаб просмотра">'+
  '<span class="qw-zoom-scale">'+
  '<button data-qo-command="tool" type="button" data-zoom-step="-1" title="Уменьшить масштаб" aria-label="Уменьшить масштаб">'+qoWorkIcon('zoom-out',16)+'</button>'+
  '<select data-publish-zoom aria-label="Масштаб">'+qwOptions(QW_ZOOM_STEPS.map(n=>[n,n+'%']),100)+'</select>'+
  '<button data-qo-command="tool" type="button" data-zoom-step="1" title="Увеличить масштаб" aria-label="Увеличить масштаб">'+qoWorkIcon('zoom-in',16)+'</button></span>'+
  '<span class="qw-zoom-fit" role="group" aria-label="Вписать лист">'+
  '<button data-qo-command="mode" type="button" data-publish-fit="width" aria-pressed="false">По ширине</button>'+
  '<button data-qo-command="mode" type="button" data-publish-fit="page" aria-pressed="false">Целая страница</button></span></div>';
}
function qwBindZoom(control,state,viewports,measure,paint){
 const select=control.querySelector('select'),steps=[...control.querySelectorAll('[data-zoom-step]')],
  modes=[...control.querySelectorAll('[data-publish-fit]')];
 const apply=()=>{
  const geometry=measure();
  if(state.fit&&geometry?.width&&geometry.view.clientWidth){
   const across=(geometry.view.clientWidth-8)/geometry.width;
   const down=(geometry.view.clientHeight-16)/geometry.height;
   state.percent=Math.max(50,Math.min(200,Math.floor(100*Math.min(across,state.fit==='page'?down:2))));
  }
  select.querySelector('[data-zoom-computed]')?.remove();
  if(!QW_ZOOM_STEPS.includes(state.percent)){
   const option=new Option(state.percent+'%',state.percent);option.dataset.zoomComputed='';select.add(option);
  }
  select.value=state.percent;
  steps[0].disabled=state.percent<=50;steps[1].disabled=state.percent>=200;
  for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.publishFit===state.fit));
  paint(state.percent/100);
 };
 const set=percent=>{state.percent=percent;state.fit='';apply();};
 select.onchange=()=>set(Number(select.value));
 steps[0].onclick=()=>set(QW_ZOOM_STEPS.findLast(n=>n<state.percent)??50);
 steps[1].onclick=()=>set(QW_ZOOM_STEPS.find(n=>n>state.percent)??200);
 for(const button of modes)button.onclick=()=>{state.fit=button.dataset.publishFit;apply();};
 const resize=new ResizeObserver(()=>{if(control.isConnected)apply();else resize.disconnect();});
 viewports.forEach(view=>resize.observe(view));
 apply();return apply;
}
function qwFrameZoomGeometry(frame){
 const doc=frame.contentDocument,sheet=doc?.querySelector('.qw-print-document>:is(.qw-print-sheet,.qw-print-page)');
 if(!sheet)return null;
 const view=frame.parentElement,root=doc.documentElement;
 // Measure the physical sheets, not the zoomed viewport. The frame expands to
 // the entire paginated document; only the outer workspace owns scrolling.
 const width=Math.ceil(sheet.getBoundingClientRect().width)+26,height=sheet.offsetHeight;
 frame.style.width=width+'px';
 const bottom=sheet.parentElement.lastElementChild.getBoundingClientRect().bottom;
 frame.style.height=(Math.ceil(Math.max(doc.body.getBoundingClientRect().height,bottom+12))+2)+'px';
 if(root.scrollHeight>root.clientHeight)frame.style.height=(root.scrollHeight+2)+'px';
 if(root.scrollWidth>root.clientWidth)frame.style.width=(root.scrollWidth+2)+'px';
 if(frame.qwScrollDocument!==doc){
  frame.qwScrollDocument=doc;view.tabIndex=0;view.setAttribute('aria-label','Рабочая область предпросмотра A4');
  // Wheel/trackpad events over the embedded document must scroll the outer workspace.
  doc.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.defaultPrevented)return;
   const unit=e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1;
   const x=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*unit,y=(e.shiftKey&&!e.deltaX?0:e.deltaY)*unit;
   if((x&&view.scrollWidth>view.clientWidth)||(y&&view.scrollHeight>view.clientHeight)){e.preventDefault();view.scrollBy(x,y);}
  },{passive:false});
  doc.addEventListener('keydown',e=>{
   if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'&&frame.id==='qw-print-preview-frame'){
    e.preventDefault();void qwSaveFile();return;
   }
   if(e.key==='Escape'&&frame.id==='qw-print-preview-frame'){
    e.preventDefault();frame.closest('dialog')?.querySelector('[data-qw-close]')?.click();return;
   }
   if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,button,a,[contenteditable]'))return;
   const delta={ArrowDown:[0,40],ArrowUp:[0,-40],ArrowRight:[40,0],ArrowLeft:[-40,0],PageDown:[0,view.clientHeight],PageUp:[0,-view.clientHeight],' ':[0,(e.shiftKey?-1:1)*view.clientHeight],Home:[0,-view.scrollHeight],End:[0,view.scrollHeight]}[e.key];
   if(delta){e.preventDefault();view.scrollBy(...delta);}
  });
 }
 return {view,width:frame.offsetWidth,height};
}
function qwBindPublishZoom(host,frame){
 return qwBindZoom(host.querySelector('.qw-zoom'),{percent:100,fit:''},[frame.parentElement],
  ()=>qwFrameZoomGeometry(frame),scale=>{frame.style.zoom=scale;});
}
function qwStudyFigureHTML(q,printing=false){
 const visual=q.figure==='graph'?qwGraphSVG(q.graph,false,{publishing:true,...(printing?{axisFont:21,titleFont:22}:{})}):q.figure==='diagram'?qwDiagramSVG(q.diagram):q.figure==='image'&&q.image?'<img alt="Иллюстрация задания" src="'+q.image+'">':'';
 const settings=q.publishing?.figure,legacy=Math.min(q.figureWidth,470);
 const attributes=settings?' data-publish-width="'+settings.width+'" data-publish-max="'+settings.maxMm+'" data-publish-align="'+settings.align+'" data-publish-gap="'+settings.gapMm+'"':'';
 const width=settings?'min('+settings.width+'cqw,'+settings.maxMm+'mm)':legacy+'px';
 return visual?'<figure data-figure-kind="'+q.figure+'" data-requested-width="'+legacy+'" data-width-mode="'+(q.figureWidthMode==='manual'?'manual':'auto')+'"'+attributes+' style="width:'+width+(settings?';--qw-figure-gap:'+settings.gapMm+'mm':'')+'">'+visual+'</figure>':'';
}
function qwPublishedFieldHTML(q,field,renderer=qwPrintFieldHTML){
 const positioned=q.illustrations?.some(a=>a.part===qwFigurePart(field)&&a.afterBlock!==undefined);
 const html=qwIllustratedField(q,field,(positioned?qwRichMarkdownHTML:renderer)(q[field]||''))+(field==='prompt'?qwMatchHTML(q)+qwMatchTable(q):''),settings=q.publishing?.tables?.[field];
 const style=qwTextStyleAttrs(q.publishing?.text,true);
 const decorate=markup=>style?'<div class="qw-format-block"'+style+'>'+markup+'</div>':markup;
 if(!settings?.length)return decorate(html);
 const template=document.createElement('template');template.innerHTML=html;
 qwStylePublishedTables(template.content,settings);
 return decorate(template.innerHTML);
}
function qwStylePublishedTables(scope,settings){
 if(!settings?.length)return;
 [...scope.querySelectorAll('table')].forEach((table,index)=>{
  const style=settings[index];if(!style)return;
  const values={'--qw-table-font':style.fontPt+'pt','--qw-table-pad':style.padMm+'mm','--qw-table-border':style.borderPt+'pt','--qw-table-align':style.align};
  for(const [key,value] of Object.entries(values))table.style.setProperty(key,value);
  if(style.width){table.style.width=style.width+'%';table.parentElement.dataset.publishFluid='';}
  table.dataset.publishHeader=style.header;
  if(style.columns.length===table.rows[0]?.cells.length){
   const group=document.createElement('colgroup'),total=style.columns.reduce((sum,n)=>sum+n,0);
   for(const width of style.columns){const col=document.createElement('col');col.style.width=width/total*100+'%';group.append(col);}
   table.prepend(group);
   if(style.width)table.style.tableLayout='fixed';
  }
 });
}
function qwStudyFonts(){
 if(qoNativeDesktop||document.getElementById('qw-study-fonts'))return;
 const style=document.createElement('style');style.id='qw-study-fonts';style.textContent=QW_PRINT_FONT_CSS+QW_MATH_FONT_CSS;
 document.head.append(style);
}
function qwStudySolution(q){
 const solutionTitle=/(^|\n)\s*#{1,4}\s*Решение(?=\s|$)/i.test(q.comment||'')?'':'<h3>Решение</h3>';
 const field=(key,placeholder)=>(q[key]?.trim()||q.illustrations?.some(a=>a.part===qwFigurePart(key)))?qwPublishedFieldHTML(q,key):'<p>'+placeholder+'</p>';
 return '<details class="qw-bank-solution"><summary>Ответ и решение</summary><div class="qw-bank-solution-body qw-rich">'+
  '<section>'+solutionTitle+field('comment','Решение ещё не записано.')+'</section>'+
  '<section><h3>Ответ</h3>'+field('answer','Ответ не указан.')+'</section>'+
  '<section><h3>Критерии оценивания</h3>'+field('criteria','Критерии ещё не указаны.')+'</section></div></details>';
}
function qwConstructorStudyTask(q,index){
 if(qwDoc.printSettings?.text)q={...q,publishing:{...q.publishing,text:{...qwDoc.printSettings.text,...q.publishing?.text}}};
 return qwTaskPreview(q,index)+([q.comment,q.answer,q.criteria].some(value=>value?.trim())||q.illustrations?.some(a=>['answer','solution','criteria'].includes(a.part))?qwStudySolution(q):'');
}
function qwPrintBankLabel(number){
 if(!qwBankNumber(number))return '';
 return '<span class="qw-booklet-bank-id qw-study-id" data-qw-bank-number="'+number+'">№ '+String(number).padStart(5,'0')+'.</span>';
}
function qwExamNumberHTML(index,bankNumber){
 const number=qwBankNumber(bankNumber);
 return '<b class="qw-task-number qw-print-number qw-exam-number-line"'+(number?' data-qw-bank-number="'+number+'"':'')+'>'+qwExamNumberText(index,number)+'</b>';
}
function qwTaskHeading(index,bankNumber,exam=false,inkPinnedLayout=false){
 return '<header class="qw-task-heading">'+(exam?qwExamNumberHTML(index,bankNumber):'<b class="qw-task-number qw-print-number qw-task-marker">'+(index+1)+(inkPinnedLayout?'':'.')+'</b>'+qwPrintBankLabel(bankNumber))+'</header>';
}
function qwCatalogueNumber(number){
 return qwBankNumber(number)?'<b class="qw-catalogue-number" data-qw-bank-number="'+number+'">№ '+String(number).padStart(5,'0')+'.</b>':'';
}
function qwStudyTask(q,index,preferences,bankNumber,showWritingSpace,exam=false,catalogue=false){
 qwStudyFonts();
 const rich=q.prompt?qwPublishedFieldHTML(q,'prompt',qwRichMarkdownHTML):'<p>Условие не заполнено</p>';
 const template=document.createElement('template');template.innerHTML=rich;
 const tables=[...template.content.querySelectorAll('.qw-rich-table-scroll')];
 tables.forEach(table=>table.remove());
 const figure=qwStudyFigureHTML(q);
 const settings=q.publishing?.figure;
 const position=qwFigurePosition(q,preferences);
 const placement=!figure?'none':position==='below'||tables.length||position==='auto'&&(settings?settings.width>46:q.figureWidth>300)?'below':position==='left'?'left':'right';
 const permanent=bankNumber===null||bankNumber===undefined?(q.source?.kind==='external-bank'||exam&&q.source?.kind!=='bank'?0:q.source?.number):qwBankNumber(bankNumber);
 const answer=q.answerVisible&&!qwMatchTable(q)?'<div class="qw-study-answer">Ответ: '+(exam?'<span class="qw-study-line"></span>':q.answerStyle==='boxes'?
  '<span class="qw-study-boxes">'+Array.from({length:q.boxes},()=>'<i></i>').join('')+'</span>':
  '<span class="'+(q.answerStyle==='box'?'qw-study-box':'qw-study-line')+'"></span>')+'</div>':'';
 return '<article class="qw-paper-task qw-study-task '+(catalogue?'qw-catalogue-task':'qw-standard-task')+(exam?' qw-exam-publication':'')+'" data-qw-study-figure="'+placement+'">'+
  (catalogue?qwCatalogueNumber(permanent):qwTaskHeading(Number.isInteger(index)?index:0,permanent,exam))+
  '<div class="qw-study-flow"><div class="qw-study-condition qw-study-text qw-task-text qw-rich">'+template.innerHTML+
  (q.type==='choice'?'<ol class="qw-choice-list">'+q.choices.map(c=>'<li>'+qwPrintFieldHTML(c)+'</li>').join('')+'</ol>':'')+'</div>'+
  figure+(tables.length?'<div class="qw-study-tables qw-study-text qw-rich">'+tables.map(table=>table.outerHTML).join('')+'</div>':'')+
  answer+'</div>'+(showWritingSpace&&q.solutionVisible?'<div aria-label="Место для решения" class="qw-solution-preview qw-solution-'+q.solutionStyle+'" style="height:'+q.solutionHeight+'px"></div>':'')+'</article>';
}
function qwTaskPreview(q,index=0,layout=qwDoc.layout,printing=false,preferences=null,rich=false,bankNumber=null,exam=null,inkPinnedLayout=false){
 exam=exam??(!printing&&!rich&&qwExamPublication(qwDoc,layout));
 if(!printing)return qwStudyTask(q,index,preferences||(rich?null:qwDoc.printSettings),bankNumber,!exam&&!rich&&layout==='worksheet',exam);
 const figure=qwStudyFigureHTML(q,true);
 const permanent=bankNumber===null?(q.source?.kind==='bank'?qwBankNumber(q.source.number):0):qwBankNumber(bankNumber);
 const standardized=exam||layout==='booklet'||!!permanent;
 const richText=rich||qwHasRichSyntax(q.prompt||'');
 const format=richText?qwRichMarkdownHTML:qwContentHTML;
 const text='<div class="qw-task-text'+(richText?' qw-rich qw-print-rich':'')+'">'+(q.prompt?qwPublishedFieldHTML(q,'prompt',format):format('Условие не заполнено'))+(q.type==='choice'?'<ol class="qw-choice-list">'+q.choices.map(c=>'<li>'+qwPrintFieldHTML(c)+'</li>').join('')+'</ol>':'')+'</div>';
 const position=qwFigurePosition(q,preferences);
 const flow='<div class="qw-task-flow qw-figure-'+position+'">'+text+figure+'</div>';
 const heading=standardized?qwTaskHeading(index,permanent,exam,inkPinnedLayout):'';
 if(layout==='booklet'||exam)return '<article class="qw-paper-task qw-compact-entry qw-booklet-entry qw-standard-task'+(exam?' qw-exam-publication':'')+'">'+heading+flow+
  (q.answerVisible&&!qwMatchTable(q)?'<div class="qw-booklet-answer">Ответ: <span></span></div>':'')+'</article>';
 const standardClass=standardized?' qw-standard-task':'';
 if(layout==='compact'||layout==='practice')return '<article class="qw-paper-task qw-compact-entry'+standardClass+'">'+(heading||'<header><b class="qw-task-number qw-print-number">'+(index+1)+'.</b></header>')+flow+'</article>';
 if(layout==='exam')return standardized?'<article class="qw-paper-task qw-exam-task qw-standard-task">'+heading+flow+'</article>':'<article class="qw-paper-task qw-exam-task"><div class="qw-exam-grid"><b class="qw-exam-number qw-print-number">'+(index+1)+'.</b><div class="qw-exam-body">'+flow+'</div></div></article>';
 return '<article class="qw-paper-task qw-worksheet-task'+standardClass+'">'+(heading||'<header><b class="qw-print-number">'+((index+1)+'.')+'</b></header>')+flow+
  (q.answerVisible&&!qwMatchTable(q)?'<div class="qw-answer-preview">Ответ: '+(q.answerStyle==='boxes'?Array.from({length:q.boxes},()=>'<i></i>').join(''):q.answerStyle==='box'?'<i class="qw-answer-box"></i>':'<span></span>')+'</div>':'')+
  (q.solutionVisible?'<div class="qw-solution-preview qw-solution-'+q.solutionStyle+'" style="height:'+q.solutionHeight+'px"></div>':'')+'</article>';
}
function qwRender(){
 const host=document.getElementById('qo-work-root');if(!host)return;
 const shellTitle=document.getElementById('qw-shell-title');if(shellTitle)shellTitle.textContent=qwDoc.title;
 if(!qwDoc.tasks.some(q=>q.id===qwSelected))qwSelected=qwDoc.tasks[0]?.id||'';
 qwFooter(qwActive());
 const q=qwCurrent(),navScroll=host.querySelector('.qw-left')?.scrollTop||0;
 const previousTask=host.querySelector('.qw-nav-task[aria-current="true"]')?.dataset.id;
 const actions=q?'<div class="qw-row qw-task-order">'+
  qwButton('up',qoWorkIcon('arrow-up'),'aria-label="Переместить выше" title="Переместить выше" '+(!qwDoc.tasks.indexOf(q)?'disabled':''))+
  qwButton('down',qoWorkIcon('arrow-down'),'aria-label="Переместить ниже" title="Переместить ниже" '+(qwDoc.tasks.indexOf(q)===qwDoc.tasks.length-1?'disabled':''))+
  qwButton('duplicate',qoWorkIcon('copy'),'aria-label="Копировать задание" title="Копировать задание"')+
  qwButton('delete',qoWorkIcon('trash-2'),'aria-label="Удалить задание" title="Удалить задание"')+'</div>':'';
 host.className='qw-frame qw-author-workspace'+(qwLeft?' qw-left-open':'')+(qwRight?' qw-right-open':'');
 host.innerHTML='<aside class="qw-left" aria-label="Структура работы">'+qwButton('close-panels','Закрыть','class="qw-drawer-close"')+
  '<header><strong>Задания</strong><span>'+qwDoc.tasks.length+'</span></header>'+qwQuickButtons()+
  '<div class="qw-row">'+qwButton('part',qoWorkIcon('plus')+'<span>Часть</span>')+'</div>'+
  (qwDoc.tasks.length?'<label class="qw-structure-search"><input type="search" maxlength="150" data-qw-structure-search aria-label="Найти задание в работе" placeholder="Найти задание или часть" value="'+qwEsc(qwStructureQuery)+'"></label><output class="qw-structure-status" aria-live="polite"></output>':'')+'<nav aria-label="Порядок заданий">'+qwTaskNavigation()+'</nav>'+actions+
  '<div class="qw-row">'+qwButton('from-diag','Копии из открытой диагностики…')+'</div></aside>'+
  '<main class="qw-center"><div class="qw-center-head"><div class="qw-work-identity"><h1>'+qwEsc(qwDoc.title)+'</h1>'+
  (q?'<small>Задание '+(qwDoc.tasks.indexOf(q)+1)+' из '+qwDoc.tasks.length+(q.source?.kind==='bank'?' · копия № '+String(q.source.number||'').padStart(5,'0')+' из банка':q.source?.kind==='diagnostic'?' · независимая копия из диагностики':' · в документе')+'</small>':'')+'</div><div class="qw-row">'+
  (q?.source?.kind==='bank'?'<button type="button" data-work-update-original>Обновить текст оригинала…</button>':'')+
  qwButton('left','Задания','class="qw-mobile"')+qwButton('right','Свойства','class="qw-mobile"')+
  (qwBankWorkReturn===qwDoc.id?qwButton('return-bank','К карточке в Банке'):'')+
  qwButton('settings',qoWorkIcon('settings')+'<span>Параметры</span>','title="Параметры работы"')+
  qwButton('undo',qoWorkIcon('undo'),'aria-label="Отменить изменение работы" title="Отменить изменение работы" '+(qwUndo.length?'':'disabled'))+
  qwButton('redo',qoWorkIcon('redo'),'aria-label="Повторить изменение работы" title="Повторить изменение работы" '+(qwRedo.length?'':'disabled'))+
  '<span id="qw-save-state" role="status">'+qwEsc(qwStorageError||(qoNativeDesktop&&globalThis.qoDraftStatus?(globalThis.qoDraftStatusSummary?.()||globalThis.qoDraftStatus()):'Черновик на устройстве'))+
  '</span></div></div>'+
  (qwCorrupt?'<div class="qw-error" role="alert">'+qwEsc(qwStorageError)+qwButton('recovery','Скачать исходные данные')+qwButton('new','Новая работа')+'</div>':'')+
  (q?'<div id="qw-work-task-mount"></div>':'<section class="qw-empty qw-start-work"><h2>'+(!qwDoc.tasks.length&&qwDoc.title==='Новая работа'?'Конструктор заданий':'Задания')+'</h2><p class="qw-start-guide">Добавьте условие с ответом или соберите задания из банка. Затем проверьте лист A4 и выгрузите работу для учеников.</p><div class="qw-row">'+
    qwButton('add',qoWorkIcon('plus')+'<span>Добавить задание</span>','class="qw-primary"')+qwButton('new','Создать работу')+qwButton('open','Открыть QWORK')+
    qwButton('bank','Собрать работу из банка')+(qwRecentWork?qwButton('recent','Открыть недавнюю работу','title="'+qwEsc(qwRecentWork.title)+'"'):'')+
    '</div>'+qwButton('example','Открыть демонстрационный пример','class="qw-example"')+'</section><aside class="qw-bank-edit-side qw-empty-work-side" hidden></aside>')+
  '</main><input type="file" id="qw-file" accept=".qwork,application/json" hidden>';
 qwBindStructureSearch(host);
 if(q)qwTaskEditor({task:structuredClone(q)},{work:{id:q.id,mount:host.querySelector('#qw-work-task-mount')}});
 qwInstallPanels(host,'work',host.querySelector('.qw-center-head>.qw-row'),{left:['.qw-left','Задания'],right:['.qw-bank-edit-side','Свойства']});
 host.querySelector('.qw-left').scrollTop=navScroll;
 if(previousTask!==qwSelected)host.querySelector('.qw-nav-task[aria-current="true"]')?.scrollIntoView({block:'nearest'});
}
// Remeasure the text at the actual live viewport, not only the detached
// SVG generation size. Keep viewBox and model positions stable on resize.
function qwRefreshLiveGraphText(scope){
 if(!scope)return;
 for(const svg of scope.querySelectorAll('svg:has(.qw-axis-title[data-axis-tip-x])'))if(svg.getCTM())qwAlignSVGText(svg);
}
function qwPreviewSelected(){const p=document.getElementById('qw-task-preview'),q=qwCurrent();if(p&&q){const open=p.querySelector('.qw-bank-solution')?.open;p.innerHTML=qwConstructorStudyTask(q,qwDoc.tasks.indexOf(q));const solution=p.querySelector('.qw-bank-solution');if(solution)solution.open=!!open;qwRefreshLiveGraphText(p);}const t=document.querySelector('.qw-nav-task[aria-current="true"] span');if(t&&q){const label=qwTaskLabel(q);t.textContent=label;t.parentElement.title=label;}}
function qwDialog(title,body,footer='',inline=false,modeHost,dialogId='qw-dialog'){const opener=document.activeElement,old=document.getElementById(dialogId);qwReleaseMode(old);old?.remove();const d=document.createElement('dialog');d.id=dialogId;d.className='qw-dialog';d.innerHTML='<header><strong>'+title+'</strong><button type="button" data-qw-close aria-label="Закрыть">'+qoWorkIcon('x')+'</button></header><div class="qw-dialog-body">'+body+'</div>'+(footer?'<footer>'+footer+'</footer>':'');d.setAttribute('aria-label',d.querySelector('header>strong').textContent.trim());d.addEventListener('close',()=>{d.remove();if(!inline&&opener?.isConnected&&document.activeElement===document.body)opener.focus({preventScroll:true});});d.querySelector('[data-qw-close]').onclick=()=>d.close();if(typeof inline==='string'){qwOpenMode(d,inline,modeHost);}else if(inline){const host=document.getElementById('qo-bank-root');if(!host)throw Error('Bank workspace unavailable');d.classList.add('qw-bank-inline');host.append(d);d.show();d.querySelector('[data-qw-close]').onclick=()=>route(qoBankReturnPage);}else{document.body.append(d);d.showModal();}return d;}
function qwFormatOptions(current){return qwOptions([['booklet','Экзаменационный сборник'],['compact','Компактный сборник'],['practice','Лист для решения'],['worksheet','Обычная контрольная работа'],...(current==='exam'?[['exam','Прежний компактный макет (без проверки ФИПИ)']]:[])],current);}
function qwPracticeControls(settings={},attribute='data-practice'){
 return '<label>Задач на странице<select '+attribute+'="perPage">'+qwOptions([[1,'Одна'],[2,'Две'],[3,'Три'],[4,'Четыре']],settings.perPage||2)+'</select></label><label>Пространство для решения<select '+attribute+'="grid">'+qwOptions([['none','Без разлиновки'],['fine','Мелкая светлая клетка'],['normal','Обычная клетка']],settings.grid||'fine')+'</select></label>';
}
function qwSettings(){
 const d=qwDialog('Параметры работы','<div class="qw-settings">'+['title','grade','topic','variant'].map((k,i)=>'<label>'+['Название','Класс','Тема','Вариант №'][i]+'<input data-meta="'+k+'" value="'+qwEsc(qwDoc[k])+'" maxlength="160"></label>').join('')+'<label>Предмет<select data-meta="subject">'+qwOptions(Object.entries(QW_SUBJECTS),qwDoc.subject)+'</select></label><label>Формат PDF<select data-meta="layout">'+qwFormatOptions(qwDoc.layout)+'</select></label><div class="qw-settings-wide qw-row" data-practice-controls>'+qwPracticeControls(qwDoc.practice)+'</div><label class="qw-settings-wide">Инструкция для обычной контрольной<textarea data-meta="instructions" rows="4" maxlength="4000">'+qwEsc(qwDoc.instructions)+'</textarea></label></div>',qwButton('meta-apply','Применить','class="qw-primary"'));
 const format=d.querySelector('[data-meta="layout"]'),toggle=()=>d.querySelector('[data-practice-controls]').hidden=format.value!=='practice';format.onchange=toggle;toggle();
 const existing=qwDoc.printSettings||{};
 const profileField=document.createElement('label');profileField.textContent='Профиль оформления';
 const profile=document.createElement('select');profile.dataset.workProfile='';
 profile.innerHTML=qwOptions([['','Текущие настройки'],...Object.entries(QW_PUBLISH_PROFILES).map(([key,[title]])=>[key,title])],existing.profile||'');
 profileField.append(profile);format.closest('label').before(profileField);
 profile.onchange=()=>{if(profile.value){format.value=QW_PUBLISH_PROFILES[profile.value][1];toggle();}};
 d.querySelector('[data-qw-action="meta-apply"]').onclick=()=>{qwChange(()=>{
  for(const e of d.querySelectorAll('[data-meta]'))qwDoc[e.dataset.meta]=qwText(e.value,e.dataset.meta==='instructions'?4000:160);
  if(profile.value!==(existing.profile||'')){
   const settings={...existing};
   if(profile.value){settings.profile=profile.value;settings.monochrome=profile.value==='exam';delete settings.numbering;}
   else delete settings.profile;
   qwDoc.printSettings=qwPrintSettings(settings);
  }
  if(format.value==='practice')qwDoc.practice={perPage:Number(d.querySelector('[data-practice="perPage"]').value),grid:d.querySelector('[data-practice="grid"]').value};
  qwDoc.title=qwDoc.title.trim()||'Новая работа';
 });d.close();};
}
/* Online publishing: browser's native print-to-PDF preserves selectable text and vector SVG.
   The older one-click raster PDF exporter remains available as a compatibility fallback. */
/* Unified high-quality browser PDF. Native font shaping and vector SVG are kept. */
function qwPreviewTaskIndex(index,options){
 return options.singleTaskPreview&&Number.isInteger(options.singleTaskIndex)&&options.singleTaskIndex>=0?options.singleTaskIndex+index:index;
}
function qwAnswerSections(d,options={},exam=false){
 const mode=options.keyMode,detailed=mode==='detailed'||(!mode&&(options.includeComments===true||options.includeCriteria===true));
 const permanent=q=>(exam||options.includeNumbers!==false)&&q.source?.kind==='bank'?qwBankNumber(q.source.number):0;
 const answerSource=q=>q.answer.trim().replace(/^\s*(?:\*\*|__)?Ответ\s*:\s*(?:\*\*|__)?\s*/i,'');
 const field=(q,key,value)=>qwPublishedFieldHTML({...q,[key]:value},key);
 if(!detailed){
  const columns=d.tasks.length>=12?3:d.tasks.length>=6?2:1,rows=[];
  for(let i=0;i<d.tasks.length;i+=columns){
   const entries=d.tasks.slice(i,i+columns).map((q,j)=>{
    const number=i+j+1;
    return '<div class="qw-answer-item'+(exam?' qw-exam-brief-item':'')+'" data-answer-number="'+number+'">'+(exam?qwExamNumberHTML(qwPreviewTaskIndex(i+j,options),permanent(q)):'<b class="qw-print-number">'+number+'.</b>')+'<div class="qw-answer-text qw-print-rich">'+(exam?'':qwPrintBankLabel(permanent(q)))+field(q,'answer',answerSource(q)||'—')+'</div></div>';
   }).join('');
   rows.push('<section class="qw-print-section qw-answer-row" data-task="'+(i+1)+'"><article class="qw-paper-task"><div class="qw-task-flow"><div class="qw-task-text qw-answer-columns" style="--qw-answer-columns:'+columns+'">'+entries+'</div></div></article></section>');
  }
  return rows.join('');
 }
 const showPrompt=options.includePrompt===true,sections=[];
 const section=(q,key,title,source)=>{
  const heading=new RegExp('(^|\\n)\\s*#{1,4}\\s+'+title+'\\s*:?\\s*(?=\\n|$)','i');
  if(heading.test(source))return field(q,key,source);
  const inlineHeading=new RegExp('^\\s*(?:\\*\\*|__)?'+title+'\\s*:?(?:\\*\\*|__)?[ \\t]*(?:\\n|$)','i');
  return '<h3 class="qw-print-answer-heading">'+title+'</h3>'+field(q,key,source.replace(inlineHeading,''));
 };
 d.tasks.forEach((q,i)=>{
  const number=i+1,value=answerSource(q);
  const answer=field(q,'answer',value||'—').replace(/<br\s*\/?>/g,' ');
  const lines=q.comment.trimEnd().split('\n'),last=lines.at(-1)?.match(/^\s*(?:\*\*|__)?Ответ\s*:\s*(?:\*\*|__)?\s*(.+)$/i);
  const withoutEnding=text=>text.replace(/(?:\*\*|__)?[.\s]*$/,'').trim();
  if(last&&value&&withoutEnding(last[1])===withoutEnding(value))lines.pop();
  const solution=lines.join('\n').trim();
  const showSolution=(mode==='detailed'||options.includeComments===true)&&(!!solution||q.illustrations?.some(a=>a.part==='solution'));
  const showCriteria=(exam?options.includeCriteria!==false:options.includeCriteria===true)&&(!!q.criteria.trim()||q.illustrations?.some(a=>a.part==='criteria'));
  const body=(showSolution?section(q,'comment','Решение',solution):'')+
   '<div class="qw-answer-caption"><b>Ответ:</b> '+answer+'</div>'+
   (showCriteria?section(q,'criteria','Критерии оценивания',q.criteria):'');
  if(showPrompt){
   const condition=qwTaskPreview({...q,answerVisible:false,source:!exam&&options.includeNumbers===false?null:q.source},qwPreviewTaskIndex(i,options),'booklet',true,d.printSettings,false,null,exam)
    .replace('</article>','<div class="qw-teacher-notes qw-key-solutions qw-print-rich" data-answer-number="'+number+'">'+body+'</div></article>');
   sections.push('<section class="qw-print-section qw-answer-long" data-qw-key-condition data-task="'+number+'">'+condition+'</section>');
  }else sections.push('<section class="qw-print-section qw-answer-long" data-task="'+number+'"><article class="qw-paper-task qw-compact-entry qw-standard-task'+(exam?' qw-exam-publication':'')+'">'+qwTaskHeading(qwPreviewTaskIndex(i,options),permanent(q),exam)+'<div class="qw-task-flow"><div class="qw-task-text qw-print-rich" data-answer-number="'+number+'">'+body+'</div></div></article></section>');
 });return sections.join('');
}
function qwPrintDocumentHTML(project,teacher=false,options={answers:true,criteria:true,comments:true}){
 const d=qwValidate(project),requested=options.format||(teacher?'answers':d.layout),
  examStandard=options.singleTaskPreview?options.examPublication===true:qwExamPublication(d,requested),
  format=examStandard&&requested==='exam'?'booklet':requested,exam=format==='exam',subject=QW_SUBJECTS[d.subject];
 if(!['worksheet','exam','compact','practice','answers','booklet'].includes(format))throw Error('Неизвестный формат PDF');
 if(!d.tasks.length)throw Error('Добавьте задания в работу');
 const p=qwPrintSettings(d.printSettings||{}),showTitle=p.showTitle??(d.title!=='Новая работа'),showMeta=p.showMeta??format!=='booklet',showVariant=p.showVariant!==false;
 if(p.text)for(const task of d.tasks)task.publishing={...task.publishing,text:{...p.text,...task.publishing?.text}};
 const numbering=examStandard?'auto':p.numbering||(p.profile==='notes'?'none':'auto');
 const heading=p.titleText===undefined?d.title:p.titleText;
 const sectionTitle=q=>q.part&&!/^Часть \d+$/.test(q.part)?q.part:q.topic||q.part;
 let previousTopic='';const topics=new Set(d.tasks.map(sectionTitle).filter(Boolean));
 const tasks=format==='answers'?qwAnswerSections(d,options,examStandard):d.tasks.map((q,i)=>{
  if(!q.prompt.trim())throw Error('Заполните условие задания '+(i+1));
  const topic=sectionTitle(q),showTopic=(format==='compact'||p.profile==='practice')&&p.topicHeadings&&topic!==previousTopic&&(topics.size>1||topic&&!/^Часть \d+$/.test(topic));previousTopic=topic;
  const partHeading=format==='booklet'&&p.partHeadings&&q.part&&q.part!==d.tasks[i-1]?.part?q.part:'';
  const heading=examStandard?
   (p.examPartHeadings&&q.part&&q.part!==d.tasks[i-1]?.part?q.part:
    p.examTopicHeadings&&q.topic&&q.topic!==d.tasks[i-1]?.topic?q.topic:''):
   partHeading||(showTopic?topic:'');
  return '<section class="qw-print-section" data-task="'+(i+1)+'" data-explicit-break="'+(q.pageBreak&&i>0)+'">'+(heading?'<h2 class="qw-topic-title">'+qwEsc(heading)+'</h2>':'')+qwTaskPreview(q,qwPreviewTaskIndex(i,options),format,true,d.printSettings,false,null,examStandard,options.inkPinnedLayout===true)+'</section>';
 }).join('');
 const printTheme=qwPrintTheme({theme:p.theme??(['booklet','answers'].includes(format)?'academic':''),monochrome:p.monochrome??false,...options}),styles=qwPrintStyles(p.orientation??'portrait','spread',undefined,options.inkPinnedLayout===true);
 const meta=showMeta?(qwEsc(subject)+(d.grade?' · '+qwEsc(d.grade)+' класс':'')+(format!=='booklet'&&showVariant&&d.variant?' · Вариант '+qwEsc(d.variant):'')+(format==='answers'?' · Ключ ответов':'')):'';
 const detailed=options.keyMode==='detailed'||(!options.keyMode&&(options.includeComments===true||options.includeCriteria===true));
 const examTitle='Вариант '+qwExamVariant(d.variant)+(format==='answers'?
  detailed?(options.includePrompt===true?' — условия и решения':' — решения и критерии'):' — ответы':'');
 const header=qwPrintBrand()+(examStandard?(options.singleTaskPreview?'':'<h1 class="qw-print-title">'+qwEsc(examTitle)+'</h1>'):
  (showTitle&&heading.trim()?'<h1 class="qw-print-title">'+(format==='answers'?'Ответы — ':'')+qwEsc(heading)+'</h1>':'')+
  (showMeta&&d.topic&&d.topic!==heading?'<p class="qw-print-topic">'+qwEsc(d.topic)+'</p>':'')+
  (format==='booklet'&&showVariant&&d.variant?'<p class="qw-booklet-variant">Вариант №'+qwEsc(d.variant)+'</p>':'')+
  (meta?'<div class="qw-print-meta">'+meta+'</div>':'')+
  (format==='worksheet'&&d.instructions?'<p class="qw-print-intro">'+qwContentHTML(d.instructions)+'</p>':''));
 const css=(d.printSettings?'--qw-print-size:'+p.fontPt+'pt;':'')+'--qw-title-size:'+(p.titlePt??14)+'pt;--qw-title-color:'+(examStandard?'#000000':p.titleColor??'#000000')+
  ';--qw-body-color:'+(examStandard?'#000000':p.bodyColor??'#000000')+';--qw-title-align:'+(p.titleAlign??'center')+';';
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>'+qwEsc(d.title)+
  '</title>'+(qoNativeDesktop?'<link rel="stylesheet" href="'+qwEsc(new URL('print-'+(p.orientation??'portrait')+(options.inkPinnedLayout?'-ink-pinned':'')+'.css',location.href).href)+'">':'<style>'+styles+'</style>')+'</head><body '+(options.inkPinnedLayout?'data-qw-ink-pinned="true" ':'')+'style="'+css+'" data-qw-font="'+(p.bodyFont??(['booklet','answers'].includes(format)?'serif':'sans'))+'" data-qw-title-custom="'+(['titlePt','titleFont','titleColor','titleAlign'].some(k=>p[k]!==undefined))+'" data-qw-math-custom="'+(p.bodyFont!==undefined)+'" data-qw-title-font="'+(p.titleFont??'sans')+
  '" data-qw-show-pages="'+(p.showPageNumbers!==false)+'" data-qw-orientation="'+(p.orientation??'portrait')+'" data-qw-landscape-layout="spread" '+(printTheme.id?'data-qw-theme="'+printTheme.id+'" ':'')+'data-qw-monochrome="'+printTheme.monochrome+
  '" data-qw-exam-standard="'+examStandard+'" data-qw-profile="'+(p.profile||'')+'" data-qw-format="'+format+'" data-practice-count="'+(d.practice?.perPage||2)+'" data-practice-grid="'+(d.practice?.grid||'fine')+'" class="'+(exam?'qw-print-exam':'qw-print-worksheet')+
  '"><main class="qw-print-document" data-qw-numbering="'+(format==='answers'?'auto':numbering)+'"><div class="qw-print-source"><header class="qw-print-header">'+header+'</header>'+tasks+'</div></main>'+(qoNativeDesktop?'<script src="'+qwEsc(new URL('print.js',location.href).href)+'"></script>':'<script>'+qwAlignSVGText.toString()+';'+qwMeasureSVGInk.toString()+';'+qwPreparePrintDocument.toString()+';window.qwPrintReady=qwPreparePrintDocument().catch(error=>{window.__qwPrintError=error.message;document.body.textContent=error.message;document.body.className="qw-print-error";return null;});</script>')+'</body></html>';
}
function qwPrintPreparedFrame(frame,retainPreview=false){
 const win=frame.contentWindow;
 if(!retainPreview)win.addEventListener('afterprint',()=>frame.remove(),{once:true});
 win.focus();win.print();status('В окне печати выберите «Сохранить как PDF»');
}
function qwPrintTextPDF(teacher=false,options){
 status('Подготовка PDF и подсчёт страниц…');
 let html;try{html=qwPrintDocumentHTML(qwDoc,teacher,options);}catch(e){status('PDF: '+e.message,true);return;}
 const frame=document.createElement('iframe');frame.title='Подготовка PDF';
 const landscape=qwPrintSettings(qwDoc.printSettings||{}).orientation==='landscape';
 frame.style.cssText='position:fixed;left:-9999px;top:0;width:'+(landscape?1160:830)+'px;height:'+(landscape?830:1160)+'px;opacity:0;pointer-events:none';
 const dialog=document.createElement('dialog'),controller=new AbortController();dialog.className='qw-dialog';
 dialog.innerHTML='<header><strong>Подготовка PDF</strong></header><div class="qw-dialog-body"><output role="status">Расчёт страниц…</output></div><footer><button type="button">Отменить подготовку</button></footer>';
 const output=dialog.querySelector('output');frame.__qwPreparation={signal:controller.signal,report:(stage,done,total)=>{if(!controller.signal.aborted)output.textContent=stage+' — '+done+' из '+total;}};
 const close=()=>{if(dialog.open)dialog.close();dialog.remove();};
 const cancel=()=>{controller.abort();frame.remove();close();status('Подготовка PDF отменена. Работа не изменена.');};
 dialog.querySelector('button').onclick=cancel;dialog.oncancel=e=>{e.preventDefault();cancel();};
 document.body.append(dialog);dialog.showModal();document.body.append(frame);
 frame.onload=async()=>{
  try{const win=frame.contentWindow,prepared=win.document;if(!prepared.body?.dataset.qwFormat)return;
   if(!win.qwPrintReady)throw Error('Не загружен модуль печати');await win.qwPrintReady;if(controller.signal.aborted||frame.contentDocument!==prepared)return;
   if(win.__qwPrintError||prepared.body.dataset.qwLayoutReady!=='true')throw Error(win.__qwPrintError||'Макет PDF не готов');
   close();qwPrintPreparedFrame(frame);}
  catch(e){if(!controller.signal.aborted)status('PDF: '+e.message,true);close();frame.remove();}
 };
 frame.srcdoc=html;
}
async function qwSaveFile(){try{const data=qwValidate(qwDoc),snapshot=JSON.stringify(qwDoc);const saved=await download((typeof safeFile==='function'?safeFile(data.title):'Работа')+'.qwork',JSON.stringify(data),'application/json');if(qoNativeDesktop&&!saved)return;if(JSON.stringify(qwDoc)===snapshot){qwExported=snapshot;qwPersist();}if(!qoNativeDesktop)status('QWORK подготовлен для скачивания');}catch(e){status(e.message,true);}}
async function qwExportPDF(teacher=false,options){if(teacher||['compact','practice','booklet','worksheet','exam'].includes(qwDoc.layout)){qwPrintTextPDF(teacher,options);return;}if(qwBusy)return;qwBusy=true;try{status('Подготовка страниц PDF…');const bytes=await qwPDFBytes(qwDoc,false,options);await download(safeFile(qwDoc.title)+'_ученик.pdf',bytes,'application/pdf');if(!qoNativeDesktop)status('PDF подготовлен для скачивания');}catch(e){status('PDF: '+e.message,true);}finally{qwBusy=false;}}
function qwPrintLabelDiagnostics(doc,tasks){
 const warnings=[];
 const sheets=doc.querySelectorAll('.qw-print-document > :is(.qw-print-sheet,.qw-print-page)');
 for(const [pageIndex,sheet] of Array.from(sheets).entries())for(const svg of sheet.querySelectorAll('.qw-print-section svg')){
  const labels=[...svg.querySelectorAll('[data-qw-label]')];
  if(!labels.length||!svg.getBoundingClientRect().width)continue;
  const taskIndex=Number(svg.closest('[data-answer-number]')?.dataset.answerNumber||svg.closest('[data-task]')?.dataset.task)-1,task=tasks[taskIndex];
  if(!task)continue;
  const id=svg.closest('[data-illustration-id]')?.dataset.illustrationId;
  const item=task.illustrations?.find(a=>a.id===id);
  const number=item?task.illustrations.filter(a=>a.part===item.part).indexOf(item)+1:1;
  const context={taskIndex,page:pageIndex+1,part:item?.part||'prompt',figure:item?.caption||(item?'Рисунок '+number:'Основной рисунок'),id};
  const {matrix,point,rect}=qwLabelGeometry(svg),segments=qwLabelSegments(svg,matrix,point,rect,true);
  const text=[...svg.querySelectorAll('text')].filter(e=>!e.closest('[data-qw-label],defs'));
  const boxes=[...labels,...text].map(e=>({label:e.textContent.trim()||e.dataset.qwLabel,box:rect(e)}));
  for(const [i,e] of labels.entries()){
   const {label,box}=boxes[i];
   const location={...context,labelId:e.dataset.qwLabel};
   for(const other of boxes.slice(i+1))if(qwLabelBoxOverlap(box,other.box)>0)
    warnings.push({...location,reason:'Пересекаются подписи «'+label+'» и «'+other.label+'»'});
   const hits=new Set(),near=new Set(),risks=new Set();
   for(const s of segments){
    if(s.maxX<box.x-s.pad||s.minX>box.x+box.w+s.pad||s.maxY<box.y-s.pad||s.minY>box.y+box.h+s.pad)continue;
    if(s.ink!==null&&qwLabelSegmentHits(s.a,s.b,box,s.ink))hits.add(s.owner);
    else if(qwLabelSegmentHits(s.a,s.b,box,s.pad))(s.ink===null?risks:near).add(s.owner);
   }
   for(const owner of new Set([...hits,...near])){
    const object=/^d:(\d+)$/.exec(owner);
    const name=object?'контур фигуры '+(Number(object[1])+1):({circle:'точка',x:'горизонтальная ось',y:'вертикальная ось',path:'линия графика',line:'линия',rect:'рамка'})[owner]||'контур рисунка';
    warnings.push({...location,reason:(hits.has(owner)?'Пересечение':'Малый зазор')+' · подпись «'+label+'» и '+name});
   }
   if((risks.size||e.dataset.labelConflict==='true')&&!hits.size&&!near.size&&!boxes.some((b,j)=>j!==i&&qwLabelBoxOverlap(box,b.box)>0))
    warnings.push({...location,reason:'Проверьте положение подписи «'+label+'» возле границы или соседнего обозначения'});
  }
 }
 return warnings;
}
function qwShowPrintWarnings(host,doc,tasks,openCorrection){
 const warnings=qwPrintLabelDiagnostics(doc,tasks),groups=new Map();
 for(const w of warnings){if(!groups.has(w.taskIndex))groups.set(w.taskIndex,[]);groups.get(w.taskIndex).push(w);}
 host.replaceChildren();host.hidden=!groups.size;
 if(!groups.size)return;
 const title=document.createElement('summary');title.textContent='Проверка оформления · предупреждений: '+warnings.length+' · заданий: '+groups.size;host.append(title);
 const parts={prompt:'Условие',answer:'Ответ',solution:'Решение',criteria:'Критерии',matching:'Соответствия'};
 for(const [index,list] of groups){
  const task=tasks[index],group=document.createElement('section'),heading=document.createElement('strong');
  heading.textContent=qwExamNumberText(index,task.source?.number);group.append(heading);host.append(group);
  for(const w of list){
   const part=parts[w.part]||parts.prompt;
   const button=document.createElement('button');button.type='button';
   button.textContent='Стр. '+w.page+' · '+part+' · '+w.figure+' — '+w.reason;
   button.onclick=()=>openCorrection(task,w,part);
   group.append(button);
  }
 }
}
// Resolve the same illustration independently in the work and in a freshly read bank row.
function qwCorrectionField(task,id,kind){
 if(!id)return task.figure===kind?{owner:task,key:kind}:null;
 const item=task.illustrations?.find(entry=>entry.id===id&&entry.kind===kind);
 return item?{owner:item,key:'model'}:null;
}
function qwPrintCorrection(task,warning,part,preview,returned){
 const kind=warning.id?task.illustrations?.find(item=>item.id===warning.id)?.kind:task.figure;
 if(!['graph','diagram'].includes(kind)){status('Рисунок больше не найден. Откройте макет повторно.',true);return;}
 const field=qwCorrectionField(task,warning.id,kind),original=structuredClone(field.owner[field.key]);
 const project=qwDoc,source=task.source,linked=source?.kind==='bank'&&!!source.id;
 const same=(a,b)=>bankStableJSON(a)===bankStableJSON(b);
 const documentCurrent=()=>project===qwDoc&&project.tasks.includes(task)&&preview.isConnected;
 let writtenModel=null,notice='',confirmedCreation=source?.createdAt;
 async function save(model,toBank){
  if(!documentCurrent())throw Error('Рабочий документ изменился.');
  let record,bankField,repository;
  if(toBank){
   repository=await qwBankOpen();record=await repository.getTask(source.id);
   if(!record)throw Error('Исходное задание отсутствует в банке. Можно сохранить только в документе.');
   if(record.bankNumber!==source.number||(confirmedCreation?record.createdAt!==confirmedCreation:!qwSameBankContent(task,record.task)))
    throw Error('Связь с оригиналом не подтверждена. Можно сохранить только в документе.');
   confirmedCreation=record.createdAt;
   bankField=qwCorrectionField(record.task,warning.id,kind);
   if(!bankField||(!same(bankField.owner[bankField.key],original)&&!same(bankField.owner[bankField.key],model)))
    throw Error('Рисунок в банке уже изменён. Можно сохранить свою версию только в документе.');
  }
  if(!documentCurrent())throw Error('Рабочий документ изменился.');
  const previous=field.owner[field.key],undo=same(previous,model)?null:JSON.stringify(qwDoc);
  if(undo)field.owner[field.key]=model;
  if(!qwPersist()){field.owner[field.key]=previous;throw Error('Черновик документа не записан. Исправление открыто для повторной попытки.');}
  if(qoNativeDesktop){
   try{await globalThis.qoDraftStorage.flush();}
   catch(error){
    field.owner[field.key]=previous;qwPersist();
    throw Error('SQLite не подтвердила запись черновика. Банк не обновлён. Повторите сохранение. '+(error.message||error));
   }
  }
  if(undo)qwRemember(undo);
  writtenModel=structuredClone(model);
  notice='Исправление сохранено в документе.';
  if(toBank&&!same(bankField.owner[bankField.key],model)){
   bankField.owner[bankField.key]=model;
   try{await repository.updateTask(record.id,record,record.revision);}
   catch(error){throw Error('Документ сохранён. Банк не подтвердил запись: '+(error.message||error));}
  }
  if(toBank)notice='Исправление сохранено в банке и документе.';
 }
 preview.id='qw-parent-preview';
 const back=()=>{
  if(!documentCurrent())return;
  preview.id='qw-dialog';qwSelected=task.id;qwRender();
  returned(notice);
 };
 qwVisualEditor(kind,{[kind]:original},null,back,null,preview.parentElement,{
  title:qwExamNumberText(warning.taskIndex,source?.number)+' · '+part+' · '+warning.figure,
  label:warning.labelId,linked,save,back,changed:model=>!same(writtenModel||original,model)
 });
}
async function qwPreview(output='tasks',restored=null){
 if(!qwEnsureEducationMode())return;
 const key=output==='answers',prefs=qwPrintSettings(qwDoc.printSettings||{}),hasAnswers=qwDoc.tasks.some(q=>q.answer.trim()||q.comment.trim()||q.criteria.trim());
 const selected=(name,on)=>'<label class="qw-check qo-choice"><input type="checkbox" data-print-setting="'+name+'" '+(on?'checked':'')+'><span>'+({
  showTitle:'Добавить заголовок',showMeta:'Предмет и класс',showVariant:'Номер варианта',
  showPageNumbers:'Номера страниц',topicHeadings:'Заголовки тем',partHeadings:'Заголовки частей',examTopicHeadings:'Заголовки тем',examPartHeadings:'Заголовки частей',monochrome:'Чёрно-белый PDF'
 }[name]||name)+'</span></label>';
 const label=(title,control)=>'<label class="qo-field qw-pdf-field"><span>'+title+'</span>'+control+'</label>';
 const opt=(items,current)=>qwOptions(items,current);
 const design='<aside class="qw-pdf-design" aria-label="Оформление PDF">'+
  '<h3>Заголовок</h3>'+label('Номер варианта','<input type="number" data-exam-variant min="1" max="999999999" step="1" value="'+qwExamVariant(qwDoc.variant)+'">')+selected('showTitle',prefs.showTitle??qwDoc.title!=='Новая работа')+
  '<div id="qw-title-controls" class="qw-design-fields">'+
   label('Текст заголовка','<input type="text" data-print-setting="titleText" maxlength="160" placeholder="Введите заголовок" value="'+qwEsc(prefs.titleText??(qwDoc.title==='Новая работа'?'':qwDoc.title))+'">')+
   label('Шрифт заголовка','<select data-print-setting="titleFont">'+opt([['sans','Без засечек'],['serif','Книжный']],prefs.titleFont??'sans')+'</select>')+
   label('Размер заголовка, пт','<input type="number" data-print-setting="titlePt" min="11" max="26" step="1" value="'+(prefs.titlePt??14)+'">')+
   label('Выравнивание','<select data-print-setting="titleAlign">'+opt([['left','Слева'],['center','По центру'],['right','Справа']],prefs.titleAlign??'center')+'</select>')+
   label('Цвет заголовка','<input type="color" data-print-setting="titleColor" value="'+(prefs.titleColor??'#000000')+'">')+
  '</div><h3>Текст и страница</h3>'+
  label('Шрифт заданий','<select data-print-setting="bodyFont">'+opt([['serif','Книжный'],['sans','Без засечек']],prefs.bodyFont??(qwDoc.layout==='booklet'?'serif':'sans'))+'</select>')+
  label('Размер текста, пт','<input type="number" data-print-setting="fontPt" min="9" max="12" step="0.5" value="'+prefs.fontPt+'">')+
  label('Ориентация A4','<select data-print-setting="orientation">'+opt([['portrait','Книжная (вертикальная)'],['landscape','Альбомная (горизонтальная)']],prefs.orientation??'portrait')+'</select>')+

  label('Цвет текста','<input type="color" data-print-setting="bodyColor" value="'+(prefs.bodyColor??'#000000')+'">')+
  label('Рисунки без индивидуального оформления','<select data-print-setting="figurePosition">'+opt(Object.entries(QW_FIGURE_POSITIONS),prefs.figurePosition)+'</select>')+
  selected('showMeta',prefs.showMeta??qwDoc.layout!=='booklet')+
  selected('showVariant',prefs.showVariant!==false)+selected('showPageNumbers',prefs.showPageNumbers!==false)+
  selected('topicHeadings',prefs.topicHeadings)+(!key?selected('examPartHeadings',prefs.examPartHeadings===true)+selected('examTopicHeadings',prefs.examTopicHeadings===true):'')+
  (!key?label('Нумерация заданий','<select data-print-setting="numbering">'+opt([['auto','По формату'],['none','Без номера'],['continuous','Порядковый номер']],prefs.numbering??(prefs.profile==='notes'?'none':'auto'))+'</select>'):'')+
  (!key&&qwDoc.layout==='booklet'&&new Set(qwDoc.tasks.map(q=>q.part).filter(Boolean)).size>1?selected('partHeadings',prefs.partHeadings===true):'')+
  '<div data-practice-controls>'+qwPracticeControls(qwDoc.practice)+'</div>'+
  (key?'':qwFigureLayoutControls())+qwPublishInspector()+'<h3>Оформление QX</h3>'+
  label('Фирменный уголок','<select data-print-setting="theme">'+opt([['','Без бренда'],['academic','QX | Квант Икс']],prefs.theme===undefined?(qwDoc.layout==='booklet'?'academic':''):prefs.theme?'academic':'')+'</select>')+
  selected('monochrome',prefs.monochrome===true)+
  '</aside>';
 const answers='<div class="qw-row qw-preview-options">'+
  ['includeComments','includePrompt','includeCriteria','includeNumbers'].map((k,i)=>'<label class="qo-choice qw-check"><input type="checkbox" data-key-option="'+k+'" '+(i===3?'checked':'')+'><span>'+['Подробный ключ','Условия','Критерии оценивания','Постоянные номера'][i]+'</span></label>').join('')+'</div>';
 const d=qwDialog(key?'Ключ преподавателя · предпросмотр':'Лист ученика · предпросмотр',
  '<div class="qw-pdf-controls">'+(key?answers:qwLayoutSelect(qwDoc.layout))+
  (key?'':'<div class="qw-publication-switch" role="group" aria-label="Предпросмотр PDF"><button data-qo-command="mode" type="button" data-publication-mode="student" aria-pressed="true">Лист ученика</button><button data-qo-command="mode" type="button" data-publication-mode="teacher" aria-pressed="false">Решения преподавателя</button></div><label class="qo-choice qw-check"><input type="checkbox" data-publication-grid><span>Клетка в решениях</span></label>')+
  qwPublishZoomControls()+'<div class="qw-preview-navigation" role="group" aria-label="Навигация по страницам"><button type="button" data-preview-step="-1" aria-label="Предыдущая страница" disabled title="Предыдущая страница">'+qoWorkIcon('chevron-left',16)+'</button><select id="qw-preview-page" aria-label="Страница предпросмотра" disabled></select><button type="button" data-preview-step="1" aria-label="Следующая страница" disabled title="Следующая страница">'+qoWorkIcon('chevron-right',16)+'</button></div></div>'+
  '<div class="qw-pdf-workspace">'+design+
  '<div class="qw-publication-center"><aside class="qw-preview-rail" aria-label="Миниатюры страниц"><iframe id="qw-preview-thumbs" title="Миниатюры страниц"></iframe></aside><div id="qw-pages"><iframe id="qw-print-preview-frame" title="Макет PDF" loading="eager"></iframe></div></div></div>'+
  '<p id="qw-publication-notice" role="status" hidden></p>'+
  '<details id="qw-label-warnings" hidden></details>',
  '<output id="qw-page-count" role="status">Расчёт страниц…</output>'+qwButton('preview-cancel','Отменить подготовку','hidden')+
  (key?qwButton('preview-tasks','К листу ученика'):qwButton('preview-answers','Предпросмотр ключа',hasAnswers?'':'disabled'))+
  (!key?'<label class="qo-choice qw-check"><input type="checkbox" data-ink-export="student" checked><span>Только задания</span></label><label class="qo-choice qw-check"><input type="checkbox" data-ink-export="teacher"><span>С рукописными решениями</span></label>':'')+
  qwButton('preview-pdf',key?'Печать ключа / PDF':'Печать / Сохранить PDF','class="qw-primary"'),'pdf');
 d.classList.add('qw-print-preview-dialog','qw-print-design-dialog');
 const returnToWork=d.querySelector('[data-qw-close]');returnToWork.setAttribute('aria-label','К редактированию работы');returnToWork.title='К редактированию работы';
 const returnToStudent=event=>{if(!event.defaultPrevented&&!event.altKey&&(event.ctrlKey||event.metaKey)&&(event.code==='KeyP'||event.key.toLowerCase()==='p')){event.preventDefault();event.stopPropagation();if(key||publicationMode==='teacher'){d.close();void qwPreview();}else{qwPrintTextPDF(false,{format:qwDoc.layout});}}};
 d.addEventListener('keydown',returnToStudent,true);
 // Preserve existing controls, IDs, handlers and settings; group the original inspector.
 const designPanel=d.querySelector('.qw-pdf-design');
 const buckets=[...designPanel.children],groupSpecs=[
  ['document','Документ',true,['showTitle','titleText','showMeta','showVariant','examVariant']],
  ['typography','Типографика',false,['titleFont','titlePt','titleAlign','titleColor','bodyFont','fontPt','bodyColor']],
  ['page','Страница',true,['orientation','showPageNumbers','practice']],
  ['numbering','Нумерация',true,['numbering']],
  ['illustrations','Иллюстрации',false,['figurePosition','figure','objects']],
  ['extra','Дополнительное оформление',false,['topicHeadings','partHeadings','examTopicHeadings','examPartHeadings','theme','monochrome']]
 ];
 const fields=new Map();
 for(const node of buckets){
  if(node.tagName==='H3'){node.remove();continue;}
  if(node.id==='qw-title-controls'){
   for(const label of [...node.children])fields.set(label.querySelector('[data-print-setting]').dataset.printSetting,label);
   // Keep the existing title visibility hook; move the title field into this wrapper.
   node.replaceChildren(fields.get('titleText'));fields.set('titleText',node);continue;
  }
  const setting=node.querySelector('[data-print-setting]')?.dataset.printSetting;
  const name=setting||(node.querySelector('[data-exam-variant]')?'examVariant':node.hasAttribute('data-practice-controls')?'practice':node.matches('.qw-figure-layout')?'figure':node.matches('[data-qw-publish]')?'objects':null);
  if(name)fields.set(name,node);
 }
 for(const [id,title,opened,names] of groupSpecs){
  const group=document.createElement('details');group.className='qw-design-group';group.dataset.designGroup=id;group.open=opened;
  const summary=document.createElement('summary');summary.textContent=title;group.append(summary);
  const body=document.createElement('div');body.className='qw-design-group-fields';
  for(const name of names){const node=fields.get(name);if(node)body.append(node);}
  if(body.children.length){group.append(body);designPanel.append(group);}
 }
 // Compact advanced controls remain available via the same collapsible groups.
 const teacherHint=document.createElement('p');teacherHint.className='qw-pinned-hint';teacherHint.textContent='Решения: A4 и исходная геометрия закреплены. Заголовок, номера и QX применяются только в свободных полях.';teacherHint.hidden=true;designPanel.prepend(teacherHint);
 qwInstallPanels(d.querySelector('.qw-pdf-workspace'),'pdf',d.querySelector('.qw-pdf-controls'),{left:['.qw-pdf-design','Оформление']});
 d.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();void qwSaveFile();}});
 const preview=d.querySelector('#qw-print-preview-frame'),printButton=d.querySelector('[data-qw-action="preview-pdf"]'),pages=d.querySelector('#qw-pages'),notice=d.querySelector('#qw-publication-notice');
 const pager=d.querySelector('#qw-preview-page'),thumbFrame=d.querySelector('#qw-preview-thumbs'),pageSteps=[...d.querySelectorAll('[data-preview-step]')],gridControl=d.querySelector('[data-publication-grid]');
 let publicationMode='student',teacherHost=null,teacherMount=null,teacherDoc=null,teacherOpening=Promise.resolve(),exporting=false,navigation=null;
 if(gridControl)gridControl.checked=!!restored?.printGrid;
 const options=()=>{
  const flags=Object.fromEntries([...d.querySelectorAll('[data-key-option]')].map(e=>[e.dataset.keyOption,e.checked]));
  return {format:key?'answers':qwDoc.layout,...flags,...(key?{keyMode:flags.includeComments?'detailed':'brief'}:{})};
 };
 const zoom={percent:Math.max(50,Math.min(200,Number(restored?.percent)||100)),fit:['width','page'].includes(restored?.fit)?restored.fit:''};
 const sheetsOf=doc=>[...doc.querySelectorAll('main>:is(.qw-print-sheet,.qw-print-page)')];
 const rezoom=qwBindZoom(d.querySelector('.qw-zoom'),zoom,[pages],()=>{
  if(publicationMode==='student')return qwFrameZoomGeometry(preview);
  const sheet=teacherDoc&&sheetsOf(teacherDoc)[0];
  return sheet?{view:teacherDoc.documentElement,width:sheet.offsetWidth+26,height:sheet.offsetHeight}:null;
 },scale=>{if(publicationMode==='teacher'){if(teacherDoc)teacherDoc.body.style.zoom=scale;}else preview.style.zoom=scale;});
 d.qwView=()=>({output,percent:zoom.percent,fit:zoom.fit,top:pages.scrollTop,printGrid:!!gridControl?.checked});
 let renderRevision=0,typingTimer=0,returnAnchor=null,editedTask=false,preparationController=null;
 const cancelPreparation=d.querySelector('[data-qw-action="preview-cancel"]');
 function beginPreparation(){preparationController?.abort();const controller=new AbortController();preparationController=controller;cancelPreparation.hidden=false;cancelPreparation.textContent='Отменить подготовку';
  return {signal:controller.signal,report:(stage,done,total)=>{if(preparationController===controller&&!controller.signal.aborted&&d.isConnected)d.querySelector('#qw-page-count').textContent=stage+' — '+done+' из '+total;}};
 }
 function endPreparation(preparation){if(preparationController?.signal!==preparation?.signal)return;preparationController=null;cancelPreparation.hidden=true;}
 cancelPreparation.onclick=()=>{if(!preparationController){refresh();return;}const wasExport=exporting;preparationController.abort();preparationController=null;renderRevision++;stopTeacher();resetNavigation();preview.__qwPreparation=null;preview.srcdoc='<!doctype html><html><body></body></html>';printButton.disabled=true;pages.setAttribute('aria-busy','false');d.querySelector('#qw-page-count').textContent='Подготовка отменена. Работа не изменена.';cancelPreparation.hidden=false;cancelPreparation.textContent='Повторить подготовку';if(wasExport){exporting=false;d.querySelector('.qw-ink-export-mount')?.remove();}};
 function resetNavigation(){
  navigation?.cleanup?.();navigation=null;pager.replaceChildren();pager.disabled=true;pageSteps.forEach(b=>b.disabled=true);
  thumbFrame.onload=null;thumbFrame.srcdoc='<!doctype html><html><body></body></html>';
 }
 function stopTeacher(){
  const host=teacherHost,mount=teacherMount;teacherHost=null;teacherMount=null;teacherDoc=null;
  host?.close();mount?.remove();
 }
 function pageSelection(nav,index){
  if(navigation!==nav)return;
  nav.index=Math.max(0,Math.min(nav.sheets.length-1,index));pager.value=String(nav.index);
  pageSteps[0].disabled=nav.index===0;pageSteps[1].disabled=nav.index===nav.sheets.length-1;
  const list=nav.thumbList;if(!list)return;
  // Only five real pages are cloned at a time; the print document remains untouched.
  const start=Math.max(0,Math.min(nav.index-2,nav.sheets.length-5));
  if(nav.thumbStart!==start){
   nav.thumbStart=start;list.replaceChildren();
   for(let i=start;i<Math.min(start+5,nav.sheets.length);i++){
    const source=nav.sheets[i],td=list.ownerDocument,button=td.createElement('button'),clone=td.importNode(source,true),label=td.createElement('span');
    button.type='button';button.dataset.index=String(i);button.setAttribute('aria-label','Страница '+(i+1));button.onclick=()=>goPage(i);
    clone.style.cssText+=';margin:0!important;box-shadow:none!important;pointer-events:none;zoom:'+Math.min(1,106/Math.max(1,source.offsetWidth))+';';
    clone.querySelectorAll('img').forEach(img=>img.loading='lazy');label.textContent=String(i+1);button.append(clone,label);list.append(button);
   }
  }
  for(const button of list.children)button.setAttribute('aria-current',String(Number(button.dataset.index)===nav.index));
 }
 function goPage(index){
  const nav=navigation;if(!nav||!nav.sheets[index])return;
  nav.locked=true;pageSelection(nav,index);
  const rect=nav.sheets[index].getBoundingClientRect();
  if(nav.teacher)nav.doc.scrollingElement.scrollBy({top:rect.top-8,behavior:'instant'});
  else pages.scrollBy({top:preview.getBoundingClientRect().top+rect.top*Number(preview.style.zoom||1)-pages.getBoundingClientRect().top-8,behavior:'instant'});
 }
 function setupNavigation(doc,teacher=false){
  resetNavigation();const sheets=sheetsOf(doc);if(!sheets.length)return;
  const nav={doc,sheets,teacher,index:0,locked:false,thumbStart:-1,thumbList:null};navigation=nav;
  pager.replaceChildren(...sheets.map((_,i)=>new Option((i+1)+' / '+sheets.length,String(i))));pager.disabled=false;
  const target=teacher?doc:pages;let queued=false;
  const sync=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{
   queued=false;if(navigation!==nav||nav.locked)return;
   const height=teacher?doc.documentElement.clientHeight:pages.clientHeight,scale=teacher?1:Number(preview.style.zoom||1),offset=teacher?0:preview.getBoundingClientRect().top-pages.getBoundingClientRect().top;
   let selected=nav.index,best=-1;
   nav.sheets.forEach((sheet,i)=>{const r=sheet.getBoundingClientRect(),top=offset+r.top*scale,bottom=offset+r.bottom*scale,visible=Math.max(0,Math.min(height,bottom)-Math.max(0,top));if(visible>best){best=visible;selected=i;}});
   if(best>0)pageSelection(nav,selected);
  });};
  const unlock=()=>{nav.locked=false;};
  const inputTargets=teacher?[doc]:[pages,doc];
  target.addEventListener('scroll',sync,{passive:true});
  for(const el of inputTargets){el.addEventListener('wheel',unlock,{passive:true});el.addEventListener('pointerdown',unlock,{passive:true});el.addEventListener('keydown',unlock);}
  nav.cleanup=()=>{target.removeEventListener('scroll',sync);for(const el of inputTargets){el.removeEventListener('wheel',unlock);el.removeEventListener('pointerdown',unlock);el.removeEventListener('keydown',unlock);}};
  const styles=[...doc.head.querySelectorAll('style,link[rel="stylesheet"]')].map(e=>e.outerHTML).join('');
  const body=doc.body.cloneNode(false);body.style.zoom='';body.innerHTML='<div id="qw-thumb-list"></div>';
  thumbFrame.onload=()=>{if(navigation!==nav)return;nav.thumbList=thumbFrame.contentDocument.getElementById('qw-thumb-list');if(nav.thumbList)pageSelection(nav,nav.index);};
  thumbFrame.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8">'+styles+
   '<style>html,body{height:auto!important;min-height:0!important;width:auto!important;min-width:0!important;margin:0!important;padding:0!important;background:#e8edf2!important}#qw-thumb-list{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 3px}#qw-thumb-list>button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px;border:1px solid #aeb9c4;border-radius:4px;background:#fff;color:#344054;max-width:100%;overflow:hidden;cursor:pointer;font:12px sans-serif}#qw-thumb-list>button[aria-current=true]{border:2px solid #2778a6;background:#e3f3ff;padding:3px}#qw-thumb-list>button>span{font:12px sans-serif}</style></head>'+body.outerHTML+'</html>';
  pageSelection(nav,0);sync();
 }
 pager.onchange=()=>goPage(Number(pager.value));pageSteps.forEach(b=>b.onclick=()=>goPage((navigation?.index||0)+Number(b.dataset.previewStep)));
 function showTeacher(revision,preparation){
  const current=()=>d.isConnected&&!exporting&&publicationMode==='teacher'&&revision===renderRevision;
  teacherOpening=teacherOpening.catch(()=>{}).then(async()=>{
   if(!current())return;
   const mount=document.createElement('section');mount.className='qw-ink-preview-mount';teacherMount=mount;pages.append(mount);pages.scrollTop=0;
   const failed=error=>{if(!current())return;endPreparation(preparation);printButton.disabled=true;pages.setAttribute('aria-busy','false');d.querySelector('#qw-page-count').textContent='Ошибка: '+error.message;};
   try{
    const host=await qwOpenInk({work:structuredClone(qwDoc),mount,publicationPreview:true,printGrid:!!gridControl?.checked,preparation,
     onPublicationReady:(doc,warnings)=>{if(!current()||mount!==teacherMount)return;endPreparation(preparation);teacherDoc=doc;rezoom();setupNavigation(doc,true);pages.setAttribute('aria-busy','false');doc.addEventListener('keydown',returnToStudent,true);d.querySelector('#qw-page-count').textContent='Решения · заданий: '+qwDoc.tasks.length+' · страниц: '+sheetsOf(doc).length;notice.textContent=['Расположение условия и рукописи закреплено. Ориентация и размеры текста относятся к ученическому макету.',...warnings,...(JSON.parse(doc.body.dataset.inkTextCollisions||'[]').length?['Возможное пересечение текста и рукописи: '+JSON.parse(doc.body.dataset.inkTextCollisions).map(p=>'задание '+p.task+', лист '+p.sheet).join('; ')+'. Проверьте расположение перед печатью.']:[]),Number(doc.body.dataset.inkSkippedHeaders)?'На '+doc.body.dataset.inkSkippedHeaders+' листах колонтитулы пропущены, чтобы не перекрыть рукопись.':'',Number(doc.body.dataset.inkSkippedIdentity)?'На '+doc.body.dataset.inkSkippedIdentity+' листах дополнительная метка банка скрыта для сохранения рукописи.':''].filter(Boolean).join(' ');notice.hidden=false;printButton.disabled=false;},
     onPublicationError:failed});
    if(!current()||mount!==teacherMount){host?.close();mount.remove();return;}
    teacherHost=host;if(!host)failed(Error('Предпросмотр не открыт'));
   }catch(error){failed(error);}
  });
 }
 d.addEventListener('close',()=>{
  preparationController?.abort();preparationController=null;renderRevision++;resetNavigation();stopTeacher();
  if(editedTask&&qwActive())document.querySelector('.qw-nav-task[aria-current="true"]')?.scrollIntoView({block:'nearest'});
 });
 function openCorrection(task,w,part){
  const list=d.querySelector('#qw-label-warnings'),view=preview.parentElement;
  const scroll={list:list.scrollTop,top:view.scrollTop,left:view.scrollLeft};
  qwPrintCorrection(task,w,part,d,notice=>{
   editedTask=true;returnAnchor={task,w,scroll,notice};
   refresh();
  });
 }
 const refresh=()=>{
  if(exporting)return;
  const revision=++renderRevision;const preparation=beginPreparation();
  resetNavigation();stopTeacher();notice.hidden=true;
  delete preview.dataset.ready;d.querySelector('#qw-label-warnings').hidden=true;
  printButton.disabled=true;d.querySelector('#qw-pages').setAttribute('aria-busy','true');const effective=d.querySelector('#qw-layout-figure-effective');if(effective)effective.textContent='';
  d.querySelector('#qw-page-count').textContent='Расчёт страниц…';
  const practice=d.querySelector('[data-practice-controls]');if(practice)practice.hidden=qwDoc.layout!=='practice';

  const title=d.querySelector('#qw-title-controls'),standard=qwExamPublication(qwDoc,key?'answers':qwDoc.layout);
  if(title)title.hidden=!standard&&!d.querySelector('[data-print-setting="showTitle"]').checked;
  for(const field of ['titleFont','titlePt','titleAlign','titleColor']){
   const node=d.querySelector('[data-print-setting="'+field+'"]');if(node)node.closest('label').hidden=!!title?.hidden;
  }
  for(const name of ['showTitle','titleText','titleAlign','titleColor','bodyColor','showMeta','showVariant','topicHeadings','partHeadings','numbering']){
   const control=d.querySelector('[data-print-setting="'+name+'"]');if(control)control.closest('label').hidden=standard;
  }
  for(const name of ['examPartHeadings','examTopicHeadings']){
   const control=d.querySelector('[data-print-setting="'+name+'"]');if(control)control.closest('label').hidden=!standard;
  }
  d.querySelector('[data-exam-variant]').closest('label').hidden=!standard;
  const includeNumbers=d.querySelector('[data-key-option="includeNumbers"]');if(includeNumbers){includeNumbers.disabled=standard;if(standard)includeNumbers.checked=true;}
  const pinned=publicationMode==='teacher';designPanel.dataset.publicationMode=publicationMode;teacherHint.hidden=!pinned;
  // Geometry-dependent controls are hidden as groups, not applied to historical Ink.
  for(const name of ['typography','illustrations']){const group=designPanel.querySelector('[data-design-group="'+name+'"]');if(group)group.hidden=pinned;}
  for(const name of ['orientation','showMeta','showVariant','topicHeadings','partHeadings','examTopicHeadings','examPartHeadings','monochrome']){
   const control=d.querySelector('[data-print-setting="'+name+'"]');if(control){const label=control.closest('label');if(pinned)label.dataset.pinnedHidden='true';else delete label.dataset.pinnedHidden;}
  }
  const practiceGroup=d.querySelector('[data-practice-controls]');if(practiceGroup&&pinned)practiceGroup.hidden=true;
  if(pinned){preview.hidden=true;showTeacher(revision,preparation);return;}
  preview.hidden=false;
  preview.onload=async()=>{
   const win=preview.contentWindow,atLoad=win.document;
   if(atLoad.documentElement.dataset.qwRender!==String(revision)||!win.qwPrintReady)return;
   await win.qwPrintReady;
   if(revision!==renderRevision||preview.contentDocument!==atLoad)return;
   endPreparation(preparation);preview.dataset.ready=String(revision);d.querySelector('#qw-pages').setAttribute('aria-busy','false');rezoom();
   if(!win.__qwPrintError){setupNavigation(atLoad);atLoad.addEventListener('keydown',returnToStudent,true);}
   if(restored){preview.parentElement.scrollTop=Number(restored.top)||0;restored=null;}
   printButton.disabled=!!win.__qwPrintError;
   d.querySelector('#qw-page-count').textContent=win.__qwPrintError?'Ошибка: '+win.__qwPrintError:win.__qwPrintLayout.layout==='spread'?'Листов A4: '+win.__qwPrintLayout.sheets+' · полос: '+win.__qwPrintLayout.pages.length:'Страниц: '+win.__qwPrintLayout.pages.length;
   if(!win.__qwPrintError)d.querySelector('#qw-page-count').prepend((key?'Ключ':'Лист ученика')+' · заданий: '+qwDoc.tasks.length+' · ');
   updateEffectiveWidth();
   const list=d.querySelector('#qw-label-warnings');
   qwShowPrintWarnings(list,win.document,qwDoc.tasks,openCorrection);
   if(returnAnchor){
    const {task,w,scroll,notice}=returnAnchor;returnAnchor=null;
    const n=qwDoc.tasks.indexOf(task)+1,selector='[data-answer-number="'+n+'"],.qw-print-section[data-task="'+n+'"]';
    const targets=[...win.document.querySelectorAll(selector)].filter(el=>el.closest('.qw-print-sheet,.qw-print-page'));
    const target=targets.flatMap(el=>[...el.querySelectorAll('[data-illustration-id]')]).find(el=>el.dataset.illustrationId===w.id)||targets[0];
    const view=preview.parentElement;view.scrollTop=scroll.top;view.scrollLeft=scroll.left;
    if(target){
     const top=target.getBoundingClientRect().top*Number(preview.style.zoom||1)+preview.getBoundingClientRect().top-view.getBoundingClientRect().top;
     if(top<0||top>view.clientHeight-60)view.scrollTop+=top-24;
    }
    list.scrollTop=scroll.list;
    const outcome=[notice,list.hidden?'Предупреждений нет.':''].filter(Boolean).join(' ');
    if(outcome&&!win.__qwPrintError)d.querySelector('#qw-page-count').append(' · '+outcome);
    (list.hidden?view:list.querySelector('summary')).focus({preventScroll:true});
   }
  };
  try{preview.__qwPreparation=preparation;preview.srcdoc=qwPrintDocumentHTML(key?qwDoc:qwInkStudentWork(qwDoc),false,options()).replace('<html lang="ru">','<html lang="ru" data-qw-render="'+revision+'">');}
  catch(error){endPreparation(preparation);preview.srcdoc='<p role="alert">'+qwEsc(error.message)+'</p>';d.querySelector('#qw-page-count').textContent=error.message;d.querySelector('#qw-pages').setAttribute('aria-busy','false');}
 };
 function commit(e){
  const layout=d.querySelector('select[name="qw-pdf-layout"]');
  const next=qwPrintSettings(qwDoc.printSettings||{});
  if(e?.dataset?.printSetting){
   const field=e.dataset.printSetting;
   next[field]=e.type==='checkbox'?e.checked:e.type==='number'?Number(e.value):e.value;
   if(field==='titleText'&&e.value.trim()){next.showTitle=true;d.querySelector('[data-print-setting="showTitle"]').checked=true;}
  }
  try{
   const normalized=qwPrintSettings(next);
   qwRemember();
   if(layout){qwDoc.layout=layout.value;layout.innerHTML=qwFormatOptions(qwDoc.layout);}
   if(e?.dataset?.practice)qwDoc.practice={perPage:Number(d.querySelector('[data-practice="perPage"]').value),grid:d.querySelector('[data-practice="grid"]').value};
   qwDoc.printSettings=normalized;qwPersist();qwRender();refresh();
  }catch(error){d.querySelector('#qw-page-count').textContent=error.message;}
 }
 d.querySelectorAll('[name="qw-pdf-layout"],[data-practice],[data-print-setting]').forEach(e=>{
  e.addEventListener('change',()=>{clearTimeout(typingTimer);commit(e);});
  if(e.matches('[data-print-setting="titleText"]'))e.addEventListener('input',()=>{clearTimeout(typingTimer);typingTimer=setTimeout(()=>commit(e),280);});
 });
 d.querySelector('[data-exam-variant]').addEventListener('change',e=>{
  const value=e.target.value;
  if(!e.target.checkValidity()||!value){e.target.value=qwExamVariant(qwDoc.variant);return;}
  qwRemember();qwDoc.variant=qwExamVariant(value);qwPersist();qwRender();refresh();
 });
 const taskControl=d.querySelector('#qw-layout-figure-task'),modeControl=d.querySelector('#qw-layout-figure-mode'),widthControl=d.querySelector('#qw-layout-figure-width'),resetControl=d.querySelector('#qw-layout-figure-reset');
 function updateEffectiveWidth(){
  const output=d.querySelector('#qw-layout-figure-effective');if(!output||!taskControl)return;
  const number=qwDoc.tasks.findIndex(q=>q.id===taskControl.value)+1;
  const figure=preview.contentDocument?.querySelector('.qw-print-section[data-task="'+number+'"] figure');
  const width=figure?.getBoundingClientRect().width;
  const task=qwDoc.tasks[number-1],mm=width*25.4/96,requested=task?.figureWidth*25.4/96;
  output.textContent=width>0?'На странице: '+mm.toFixed(1)+' мм'+(task?.figureWidthMode==='manual'&&Math.abs(mm-requested)>.15? ' (ограничение макета или читаемости)':'')+' '+qwPlacementNote(task,figure.dataset.printPosition):'';
 }
 if(taskControl){
  const selectedFigure=()=>qwDoc.tasks.find(q=>q.id===taskControl.value);
  const syncFigure=()=>{const q=selectedFigure();if(!q)return;const manual=q.figureWidthMode==='manual';modeControl.value=manual?'manual':'auto';widthControl.value=(q.figureWidth*25.4/96).toFixed(2);widthControl.disabled=resetControl.disabled=!manual;};
  const changeFigure=(mode,width)=>{const q=selectedFigure();if(!q)return;const next={...q};if(!qwSetFigureWidth(next,mode,width)){syncFigure();return;}qwRemember();q.figureWidth=next.figureWidth;if(next.figureWidthMode)q.figureWidthMode=next.figureWidthMode;else delete q.figureWidthMode;const publishing={...q.publishing};delete publishing.figure;qwUsePublishing(q,publishing);qwPersist();qwRender();syncFigure();syncPublishing();refresh();};
  taskControl.addEventListener('change',()=>{qwSelected=taskControl.value;qwRender();syncFigure();updateEffectiveWidth();});
  modeControl.addEventListener('change',()=>changeFigure(modeControl.value,selectedFigure()?.figureWidth));
  widthControl.addEventListener('change',()=>{const raw=widthControl.value;changeFigure('manual',raw.trim()===''?NaN:Number(raw)*96/25.4);});
  resetControl.addEventListener('click',()=>changeFigure('auto'));
 }
 const syncPublishing=qwBindPublishInspector(d.querySelector('[data-qw-publish]'),()=>qwDoc.tasks,(task,publishing,position)=>{
  qwRemember();qwUsePublishing(task,publishing,position);qwPersist();qwRender();
  clearTimeout(typingTimer);
  if(position!==undefined)refresh();else typingTimer=setTimeout(refresh,140);
 },()=>qwSelected);
 function keyOptionsChanged(){
  const detailed=d.querySelector('[data-key-option="includeComments"]')?.checked;
  d.querySelectorAll('[data-key-option="includePrompt"],[data-key-option="includeCriteria"]').forEach(e=>{e.disabled=!detailed;});
  refresh();
 }
 d.querySelectorAll('[data-key-option]').forEach(e=>e.addEventListener('change',()=>{
  if(e.dataset.keyOption==='includeComments'&&e.checked&&qwExamPublication(qwDoc,'answers'))d.querySelector('[data-key-option="includeCriteria"]').checked=true;
  keyOptionsChanged();
 }));
 
 d.querySelectorAll('[data-publication-mode]').forEach(button=>button.onclick=()=>{
  if(exporting||publicationMode===button.dataset.publicationMode)return;
  publicationMode=button.dataset.publicationMode;d.querySelector('header>strong').textContent=publicationMode==='teacher'?'Решения преподавателя · предпросмотр':'Лист ученика · предпросмотр';for(const b of d.querySelectorAll('[data-publication-mode]'))b.setAttribute('aria-pressed',String(b===button));pages.scrollTop=0;refresh();
 });
 if(gridControl)gridControl.onchange=()=>{if(publicationMode==='teacher')refresh();};
 const answersBtn=d.querySelector('[data-qw-action="preview-answers"]');if(answersBtn)answersBtn.onclick=()=>{d.close();qwPreview('answers');};
 const tasksBtn=d.querySelector('[data-qw-action="preview-tasks"]');if(tasksBtn)tasksBtn.onclick=()=>{d.close();qwPreview();};
 printButton.onclick=async()=>{
  if(key){qwPrintTextPDF(false,options());return;}
  const modes=[...d.querySelectorAll('[data-ink-export]:checked')].map(e=>e.dataset.inkExport);
  if(!modes.length){status('Выберите хотя бы один вариант PDF',true);return;}
  if(exporting)return;exporting=true;printButton.disabled=true;const preparation=beginPreparation();
  const mount=document.createElement('section');mount.className='qw-ink-export-mount';mount.style.cssText='height:100%;min-height:60vh;width:100%;';
  const restore=()=>{mount.remove();if(preparation.signal.aborted)return;endPreparation(preparation);exporting=false;if(!d.isConnected)return;if(publicationMode==='teacher')refresh();else{preview.hidden=false;printButton.disabled=false;d.querySelector('#qw-page-count').textContent='Диалог печати закрыт. Работа не изменена.';}};
  try{
   const work=structuredClone(qwDoc);renderRevision++;stopTeacher();await teacherOpening;
   if(!d.isConnected||preparation.signal.aborted){restore();return;}
   preview.hidden=true;pages.append(mount);
   const host=await qwOpenInk({work,publicationModes:modes,mount,printGrid:!!gridControl?.checked,preparation,onPublicationPrepared:()=>{endPreparation(preparation);d.querySelector('#qw-page-count').textContent='Файл можно сохранить в диалоге печати…';},onPublicationError:error=>{if(!preparation.signal.aborted)status('PDF: '+error.message,true);},onClose:restore});
   if(!host)restore();
  }catch(e){restore();if(!preparation.signal.aborted)status(e.message,true);}
 };
 keyOptionsChanged();
}
/* TASK166.1: IndexedDB is the only live bank. These short-lived snapshots only
   support older UI/tests at <=500 items; never act as a persistence backend. */
let qwBankSnapshot=[];
function qwBankNumber(value){return Number.isInteger(value)&&value>0&&value<=999999999?value:0;}
function qwBankNormalize(x){
 if(!x||typeof x!=='object'||!x.task)throw Error('Некорректная запись банка');
 const task=qwValidate({...qwProject(),tasks:[x.task]}).tasks[0];
 return {id:qwText(x.id,80)||qwId(),bankNumber:qwBankNumber(x.bankNumber),subject:['physics','math','geometry','algebra'].includes(x.subject)?x.subject:'physics',
  grade:qwText(qwGradeList(x.grade??task.grade).join(','),24).trim(),exam:['general','oge','ege'].includes(x.exam)?x.exam:task.exam,
  topic:qwText(x.topic??task.topic,120).trim(),subtopic:qwText(x.subtopic??task.subtopic,120).trim(),
  origin:['original','adapted','generated'].includes(x.origin)?x.origin:task.origin,
  year:/^(19|20)\d{2}$/.test(String(x.year??''))?String(x.year):'',
  part:['1','2'].includes(String(x.part??''))?String(x.part):'',
  slot:/^([1-9]|[1-3]\d|40)$/.test(String(x.slot??''))?String(x.slot):'',
  difficulty:['basic','advanced','high'].includes(x.difficulty)?x.difficulty:'',...(x.examYears!==undefined?{examYears:bankValidateExamYears({...x,exam:['general','oge','ege'].includes(x.exam)?x.exam:task.exam})}:{}),task};
}
const qwBankRepository=createOfficeBankRepository({normalize:qwBankNormalize});
const qwBankStorageName=qoNativeDesktop?'SQLite':'IndexedDB';
async function qwBankOpen(){await qwBankRepository.open({onProgress:count=>status('Перенос изображений банка: '+count+' заданий…')});return qwBankRepository;}
// EXAM-01: verify portable bank references by record identity, not display number.
function qwBankSource(entry){
 return {kind:'bank',id:entry.id,number:entry.bankNumber,...(entry.slot?{slot:entry.slot}:{}),...(entry.createdAt?{createdAt:entry.createdAt}:{})};
}
async function qwBankTextBase(task){
 const encoder=new TextEncoder();
 return Object.fromEntries(await Promise.all(QW_BANK_SECTIONS.map(async ([key])=>[key,await bankAssetSHA(encoder.encode(task[key]||''))])));
}
function qwSameBankContent(a,b){
 return ['type','prompt','answer','comment','criteria','choices','points','figure','graph','diagram','image','illustrations','matching'].every(key=>JSON.stringify(a[key])===JSON.stringify(b[key]));
}
async function qwCheckWorkBankLinks(project){
 const candidates=project.tasks.filter(q=>['bank','external-bank'].includes(q.source?.kind));
 if(!candidates.length)return {rebound:0,external:0};
 // A damaged/unavailable bank must not prevent access to independent QWORK content.
 let repository;try{repository=await qwBankOpen();}catch(error){console.warn('Не удалось проверить ссылки QWORK:',error);}
 const records=new Map();
 let rebound=0,external=0;
 for(const task of candidates){
  const source=task.source;
  if(!records.has(source.id)){
   let record;try{record=await repository?.getTask(source.id);}catch(error){console.warn('Не удалось проверить запись QWORK:',source.id,error);}
   records.set(source.id,record);
  }
  const entry=records.get(source.id);
  if(entry&&entry.id===source.id&&qwBankNumber(entry.bankNumber)&&
   ((source.createdAt&&source.createdAt===entry.createdAt)||qwSameBankContent(task,entry.task))){
   if(source.kind!=='bank'||source.number!==entry.bankNumber)rebound++;
   task.source={...source,kind:'bank',number:entry.bankNumber};
   if(source.createdAt&&entry.createdAt)task.source.createdAt=entry.createdAt;
  }else{
   task.source={...source,kind:'external-bank'};external++;
  }
 }
 return {rebound,external};
}
async function qwBankSnapshotSmall(){
 const stats=await qwBankRepository.getStatistics();
 qwBankSnapshot=stats.count<=500?await qwBankRepository.snapshotMetadata():[];
 return stats;
}
function qwBankRead(){
 // Read-only compatibility for historical QWBANK test fixtures before the
 // first IndexedDB migration. UI never writes to or lists this legacy store.
 if(!qwBankRepository.db){
  let raw;try{raw=qwBankRepository.legacyStorage?.getItem(BANK_LEGACY_KEY);}catch{}
  if(raw){
   const entries=JSON.parse(raw).map(qwBankNormalize),used=new Set();
   let next=Math.max(0,...entries.map(e=>e.bankNumber));
   for(const item of entries){
    if(!item.bankNumber||used.has(item.bankNumber)){
     item.bankNumber=++next;
    }
    used.add(item.bankNumber);
   }
   return entries;
  }
 }
 return structuredClone(qwBankSnapshot);
}
function qwYearTagHTML(entry){
 if(!['ege','oge'].includes(entry.exam))return '';
 const years=bankValidateExamYears(entry);
 return '<span class="qw-year-tags">'+(years.length?years.map(y=>'<span class="qw-year-tag">'+y+'</span>').join(''):'<span class="qw-year-empty">Не проверено</span>')+'</span>';
}
function qwParseYearInput(text){
 const parts=String(text).trim().split(/[\s,;]+/).filter(Boolean);
 if(parts.some(v=>!/^\d{4}$/.test(v)))throw Error('Введите годы от 1900 до 2099');
 return bankExamYears(parts.map(Number));
}
// SR01: transfer an independent snapshot. Never copy a diagnostic session or resolve teacher fields into pupil text.
let qwDiagnosticTransferBusy=false;
async function qwDiagnosticTransfer(entries,destination,opener,onDone){
 if(qwDiagnosticTransferBusy||!entries.length)return;
 const ownerPage=page,revision=qoRouteRevision,owner=qwDoc,active=()=>page===ownerPage&&qoRouteRevision===revision&&qwDoc===owner&&(!opener||opener.isConnected);
 const forBank=destination==='bank',warnings=new Set(),tasks=[];
 qwDiagnosticTransferBusy=true;
 try{
  if(!forBank&&(owner.examYear||qwCorrupt))throw Error(owner.examYear?'Сначала откройте работу без привязки к экзаменационной модели.':'Сначала восстановите текущий черновик или создайте новую работу.');
  for(const entry of entries){
   const q=entry.question,t=qwFromDiagnostic(q,entry);
   if(entry.section)t.part=entry.section;
   if(q.hint?.trim())warnings.add('Подсказка ученику останется только в диагностике.');
   if(q.partialCredit!==undefined&&q.partialCredit!==0)warnings.add('Процент за частичный ответ останется в диагностике.');
   if(['numeric','single','multiple'].includes(q.type))warnings.add('Автопроверка останется в диагностике. Ключ передаётся отдельно от условия.');
   if(q.promptRich||q.answerRich){
    for(const key of ['prompt','answer'])if(q[key+'Rich']){
     const surface=document.createElement('div');surface.innerHTML=qdRichSafe(q[key+'Rich']);
     const source=qwLiveSource(surface),field=key==='answer'&&t.comment?'comment':key;
     if(source)t[field]=source;
    }
    warnings.add('Текст, формулы, списки и таблицы получат оформление Конструктора.');
   }
   for(const kind of ['prompt','answer']){
    const ref=q[kind+'Media'];if(!ref)continue;
    const asset=await qdMediaGet(ref.id);if(!asset?.blob)throw Error('Иллюстрация недоступна на этом устройстве. Ничего не перенесено; откройте исходный файл с изображениями.');
    if(Math.ceil(asset.blob.size/3)*4+32>6000000)throw Error('Иллюстрация превышает размер для QWORK (до 6 млн символов data URL). Копия не создана; уменьшите рисунок в отдельной копии вопроса.');
    const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('Не удалось прочитать иллюстрацию.'));reader.readAsDataURL(asset.blob);});
    (t.illustrations??=[]).push({id:qwId(),kind:'image',part:kind,layout:'below',align:'center',width:{small:32,medium:56,wide:90}[ref.display]||56,caption:ref.caption||'',numbered:false,data});
   }
   if(!forBank&&owner.tasks.some(x=>x.source?.kind==='diagnostic'&&(x.source.id===t.source.id||x.prompt===t.prompt&&x.answer===t.answer&&x.criteria===t.criteria)))warnings.add('Копия этого вопроса уже есть в работе. Продолжайте только для добавления ещё одной.');
   tasks.push(t);
  }
  if(!active())return;
  qwValidate({...owner,tasks:forBank?tasks:[...owner.tasks,...tasks]});
  const message=forBank?'Перейти к проверке метаданных постоянного задания?':'Добавить '+(tasks.length===1?'независимую копию':'копии ('+tasks.length+')')+' в работу «'+owner.title+'»?';
  if((!forBank||warnings.size)&&!confirm([message,...warnings,'Исходные вопросы не изменятся.'].join('\n')))return;
  if(forBank){qwBankSave(tasks[0],true);return;}
  if(ownerPage!=='work'){route('work');if(page!=='work'||qwDoc!==owner)return;}
  onDone?.();qwChange(()=>{qwDoc.tasks.push(...tasks);qwSelected=tasks[0].id;});
  status(qwStorageError||('Копии в работе «'+qwDoc.title+'»: '+tasks.length+'. В Банке заданий новых записей нет.'),!!qwStorageError);
 }catch(e){if(active())status('Перенос не выполнен: '+e.message,true);}
 finally{qwDiagnosticTransferBusy=false;}
}
function qwBankSave(q=qwCurrent(),standalone=false){
 if(!q)return;
 const diagnostic=q.source?.kind==='diagnostic',sourceSubject=diagnostic?q.source.subject:null;
 const subjects=Object.entries(QW_SUBJECTS).filter(([id])=>['math','algebra','geometry','physics'].includes(id));
 const subject=sourceSubject||qwDoc.subject;
 const validSubject=subjects.some(([id])=>id===subject);
 if(!q.prompt.trim()){status('Заполните условие задания перед сохранением в банк',true);return;}
 const fields='<div class="qw-settings">'+
  '<label>Предмет<select id="qw-bank-new-subject">'+qwOptions(validSubject?subjects:[['','Выберите предмет Банка'],...subjects],validSubject?subject:'')+'</select></label>'+
  qwGradeControl(q.grade,'id="qw-bank-new-grade"')+
  '<label>Назначение<select id="qw-bank-new-exam">'+qwOptions([['general','Практика'],['oge','ОГЭ'],['ege','ЕГЭ']],q.exam)+'</select></label>'+
  '<label>Год происхождения<input id="qw-bank-new-year" type="number" min="1900" max="2099" step="1" placeholder="2018" value=""></label>'+
  '<label>Часть<select id="qw-bank-new-part">'+qwOptions([['','Без части'],['1','Часть 1'],['2','Часть 2']],'')+'</select></label>'+
  '<label>Номер задания<input id="qw-bank-new-slot" type="number" min="1" max="40" step="1" placeholder="1–40"></label>'+
  '<label>Уровень<select id="qw-bank-new-difficulty">'+qwOptions([['','Без уровня'],['basic','Базовый'],['advanced','Повышенный'],['high','Высокий']],diagnostic?q.source.difficulty||'':'')+'</select></label>'+
  '<label>Тема<input id="qw-bank-new-topic" maxlength="120" placeholder="Механика" value="'+qwEsc(q.topic||qwDoc.topic)+'"></label>'+
  '<label>Подтема<input id="qw-bank-new-subtopic" maxlength="120" placeholder="Кинематика" value="'+qwEsc(q.subtopic)+'"></label>'+
  '<label>Происхождение<select id="qw-bank-new-origin">'+qwOptions([['original','Авторская задача'],['adapted','Самостоятельный аналог'],['generated','С помощью ИИ']],q.origin)+'</select></label></div>';
 const d=qwDialog('Постоянное задание в Банке',(!validSubject?'<p class="qw-muted">Исходный предмет не представлен в Банке. Выберите предмет явно или отмените создание.</p>':'')+fields+'<p class="qw-error" role="alert" data-bank-create-error hidden></p>',qwButton('confirm-bank-save','Создать постоянное задание','class="qw-primary"'),false,null,standalone?'qw-personal-publish-dialog':'qw-dialog');
 let pending=false;
 const receipt=(entry,created)=>{
  const label='№ '+String(entry.bankNumber).padStart(5,'0');d.close();
  if(!diagnostic){status('Задание '+label+' сохранено в Банке заданий');return;}
  const result=qwDialog(created?'Задание создано':'Задание уже есть в Банке','<p>Постоянное задание <strong>'+label+'</strong>. Изменения копии не меняют эту запись.</p>',qwButton('open-created-bank','Открыть '+label,'class="qw-primary"')+qwButton('close-created-bank','Закрыть'),false,null,'qw-publication-result');
  result.querySelector('[data-qw-action="close-created-bank"]').onclick=()=>result.close();
  result.querySelector('[data-qw-action="open-created-bank"]').onclick=()=>{
   result.close();const view={search:'№ '+entry.bankNumber,__view:entry.id,__editedNumber:entry.bankNumber};qwBankViewState=view;
   if(page==='bank')void qwBank(view);else route('bank');
  };
  status((created?'В Банке создано задание ':'В Банке уже есть задание ')+label);
 };
 qwBindGrades(d.querySelector('.qw-grade-picker'));
 const exam=d.querySelector('#qw-bank-new-exam');
 const syncExamFields=()=>{for(const key of ['part','slot'])d.querySelector('#qw-bank-new-'+key).closest('label').hidden=exam.value==='general';};
 exam.onchange=syncExamFields;syncExamFields();
 const commit=d.querySelector('[data-qw-action="confirm-bank-save"]');
 commit.onclick=async()=>{
  if(pending)return;pending=true;commit.disabled=true;
  const close=d.querySelector('[data-qw-close]');close.disabled=true;
  const cancel=e=>{if(pending)e.preventDefault();};d.addEventListener('cancel',cancel);
  try{
   await qwBankOpen();
   if(!d.isConnected||!d.open)return;
   const get=k=>d.querySelector('#qw-bank-new-'+k).value;
   const metadata={subject:get('subject'),grade:get('grade').trim().slice(0,24),exam:get('exam'),
    topic:get('topic').trim().slice(0,120),subtopic:get('subtopic').trim().slice(0,120),origin:get('origin'),
    year:get('year').trim(),part:get('part'),slot:get('slot').trim(),difficulty:get('difficulty')};
   if(!subjects.some(([id])=>id===metadata.subject))throw Error('Выберите предмет постоянного задания');
   if(metadata.year&&!/^(19|20)\d{2}$/.test(metadata.year))throw Error('Год должен быть четырёхзначным');
   if(metadata.slot&&!/^([1-9]|[1-3]\d|40)$/.test(metadata.slot))throw Error('Номер задания: 1–40');
   const task=structuredClone(q);if(qwDoc.printSettings?.text)task.publishing={...task.publishing,text:{...qwDoc.printSettings.text,...task.publishing?.text}};Object.assign(task,{grade:metadata.grade,exam:metadata.exam,
    topic:metadata.topic,subtopic:metadata.subtopic,origin:metadata.origin});
   let id=qwId();
   if(diagnostic&&q.source.id){
    id='diag-'+q.source.id;
    const existing=await qwBankRepository.getTask(id);
    if(!d.isConnected||!d.open)return;
    if(existing){
     if(!confirm('Для этого исходного вопроса уже существует задание № '+String(existing.bankNumber).padStart(5,'0')+'. Создать ещё одно отдельное задание? Отмена покажет существующую запись.')){receipt(existing,false);return;}
     id=qwId();
    }
   }
   const entry=await qwBankRepository.createTask(qwBankNormalize({id,bankNumber:0,...metadata,task}));
   if(!qwBankNumber(entry?.bankNumber))throw Error('Хранилище не вернуло номер. Проверьте Банк перед повторной попыткой.');
   try{await qwBankSnapshotSmall();}catch(e){console.warn('Не обновлён предварительный список банка:',e);}
   if(d.isConnected)receipt(entry,true);
  }catch(e){if(d.isConnected){const warning=d.querySelector('[data-bank-create-error]');warning.textContent=e.message;warning.hidden=false;}status('Банк: '+e.message,true);}
  finally{pending=false;commit.disabled=false;close.disabled=false;d.removeEventListener('cancel',cancel);}
 };
}
/* TASK164: Markdown editing of existing bank fields; QWBANK schema stays unchanged. */
const QW_BANK_SECTIONS=[
 ['prompt','Условие'],['answer','Ответ'],['comment','Подробное решение'],['criteria','Критерии оценивания']
];
function qwBankFormatButton(kind,label,title=label){
 return '<button data-qo-command="tool" type="button" data-bank-format="'+kind+'" aria-label="'+title+'" title="'+title+'">'+label+'</button>';
}
function qwBankFormatSelect(kind,title,options){
 return '<select data-bank-format-select="'+kind+'" aria-label="'+title+'" title="'+title+'"><option value="" selected>'+title+'</option>'+
  options.map(([value,label])=>'<option value="'+qwEsc(value)+'">'+qwEsc(label)+'</option>').join('')+'</select>';
}
function qwCompactToolbar(line){
 const tools=line.querySelector('.qw-bank-rich-tools'),items=[...tools.children];
 const more=document.createElement('button'),menu=document.createElement('div');
 more.type='button';more.dataset.qoCommand='command';more.textContent='Ещё ▾';more.setAttribute('aria-expanded','false');
 menu.className='qw-more-tools';menu.popover='auto';tools.append(more,menu);
 more.onclick=()=>{
  if(!menu.togglePopover())return;
  const rect=more.getBoundingClientRect();
  menu.style.left=Math.max(6,Math.min(rect.left,innerWidth-menu.offsetWidth-8))+'px';
  menu.style.top=Math.max(6,Math.min(rect.bottom+3,innerHeight-menu.offsetHeight-8))+'px';
 };
 menu.ontoggle=()=>more.setAttribute('aria-expanded',String(menu.matches(':popover-open')));
 menu.addEventListener('change',()=>menu.hidePopover());
 menu.addEventListener('click',e=>{if(e.target.closest('button'))menu.hidePopover();});
 function fit(){
  if(!line.clientWidth)return;
  const cutoff=items.findIndex(el=>el.dataset.bankFormat==='quote');
  items.forEach((el,i)=>{if(i>=cutoff)menu.append(el);else tools.insertBefore(el,more);});
  while(more.previousElementSibling&&tools.scrollWidth>tools.clientWidth+1)menu.prepend(more.previousElementSibling);
 }
 const observer=new ResizeObserver(fit);observer.observe(tools);fit();
}
function qwBankRichField(key,title,value,extra='',work=false){
 return '<section id="qw-bank-field-'+key+'" class="qw-bank-rich-editor" role="tabpanel" aria-labelledby="qw-bank-tab-'+key+'" data-bank-rich="'+key+'" hidden>'+
  (key==='prompt'?'<header class="qw-editor-exam-heading qw-exam-publication" data-editor-exam-heading hidden></header>':'')+
  '<textarea '+(work&&key==='prompt'?'id="qw-prompt" ':'')+'data-bank-task-field="'+key+'" maxlength="'+QW_LIMITS.text+'" spellcheck="true" aria-label="'+title+'">'+qwEsc(value)+'</textarea>'+
  '<div class="qw-bank-live qw-study-text qw-rich" data-bank-live="'+key+'" contenteditable="true" role="textbox" aria-multiline="true" aria-label="'+title+'" spellcheck="true" hidden></div>'+
  (key==='prompt'?'<div class="qw-bank-live-figure" data-bank-live-figure hidden></div>':'')+
  extra+'<div data-edit-gallery hidden></div><div '+(key==='prompt'?'id="qw-bank-edit-preview" ':'')+'class="qw-bank-rich-render qw-rich'+(key==='prompt'?'':' qw-study-text')+'" data-bank-render="'+key+'" aria-label="Предпросмотр: '+title+'" hidden></div></section>';
}
function qwBankMarkup(source,start,end,kind,argument=''){
 const selected=source.slice(start,end);
 const inline={
  bold:['**','**','текст'],italic:['*','*','текст'],underline:['++','++','текст'],
  strike:['~~','~~','текст'],
  sup:['^{','}','2'],sub:['~{','}','0'],math:['\\(','\\)','F=ma'],
  fraction:['\\(\\frac{','}{b}\\)','a'],root:['\\(\\sqrt{','}\\)','x'],
  rootfrac:['\\(\\sqrt{\\frac{','}{b}}\\)','a'],index:['\\(','_{i}\\)','x'],
  vector:['\\(\\vec{','}\\)','v'],greek:['\\(','\\)','\\alpha'],power:['\\(','^{2}\\)','x']
 };
 if(Object.hasOwn(inline,kind)){
  const [left,right,fallback]=inline[kind];
  const wrapped=line=>line.startsWith(left)&&line.endsWith(right)&&line.length>left.length+right.length;
  if(selected.includes('\n')&&['bold','italic','underline'].includes(kind)){
   const lines=selected.split('\n');
   const remove=lines.filter(line=>line.trim()).every(wrapped);
   const formatted=lines.map(line=>{
    if(!line.trim())return line;
    if(remove)return line.slice(left.length,-right.length);
    return wrapped(line)?line:left+line+right;
   }).join('\n');
   return {start,end,text:formatted,select:[0,formatted.length]};
  }
  if(wrapped(selected))
   return {start,end,text:selected.slice(left.length,-right.length),select:[0,selected.length-left.length-right.length]};
  if(selected&&start>=left.length&&source.slice(start-left.length,start)===left&&source.slice(end,end+right.length)===right)
   return {start:start-left.length,end:end+right.length,text:selected,select:[0,selected.length]};
  const text=selected||fallback;
  return {start,end,text:left+text+right,select:[left.length,left.length+text.length]};
 }
 if(kind==='symbol')return {start,end,text:argument};
 if(kind==='blank')return {start,end,text:'[[blank:4]]'};
 if(kind==='clear')return {start,end,text:selected.replace(/\[\[(?:style [^\]\n]+|\/style)\]\]|^::format [^\n]+\n|(\*\*|__|~~|\+\+)([^\n]+?)\1/gm,(_,marker,text)=>text||'')};
 if(['heading','align','list','numbered','quote'].includes(kind)){
  const first=start?source.lastIndexOf('\n',start-1)+1:0;
  const last=source.indexOf('\n',Math.max(start,end-1));
  const stop=last===-1?source.length:last;
  const text=source.slice(first,stop).split('\n').map((line,i)=>{
   if(kind==='align')return '::'+argument+' '+(line.replace(/^\s{0,3}::(?:left|center|right|justify)[ \t]+/,'')||'Текст');
   if(kind==='heading')return '#'.repeat(Number(argument)||3)+' '+(line.replace(/^\s{0,3}#{1,4}\s+/,'')||'Название раздела');
   if(kind==='quote')return '> '+(line.replace(/^\s{0,3}>\s?/,'')||'Пояснение');
   return (kind==='list'?'- ':(i+1)+'. ')+(line.replace(/^\s{0,3}(?:[-*+]|\d{1,3}[.)])\s+/,'')||'Пункт');
  }).join('\n');
  return {start:first,end:stop,text,select:[0,text.length]};
 }
 const snippets={
  rule:'---',
  callout:Object.hasOwn(QW_CALLOUTS,argument)?'> [!'+argument+'] '+QW_CALLOUTS[argument][0]+'\n'+(selected?selected.split('\n').map(line=>'> '+line).join('\n'):'>'):'',
  table:'| Величина | Значение |\n| --- | --- |\n| '+(selected.trim()||'Название').replace(/[\n|]/g,' ')+' | Значение |',
  cases:'$$\n\\begin{cases}\nx+y=5 \\\\\nx-y=1\n\\end{cases}\n$$',
  ege:'### Физическая модель и обоснование\n[Объясните применимость физических законов.]\n\n### Решение\n1. [Запишите законы и формулы.]\n2. [Выполните преобразования.]\n3. [Подставьте значения с единицами.]',
  rubric:'### Критерии для этой задачи\n| Элемент решения | Баллы |\n| --- | --- |\n| Обоснование физических законов | — |\n| Преобразования и вычисления | — |\n| Результат и единица измерения | — |\n\n> Сверьте с критериями конкретного задания ЕГЭ.'
 };
 if(!Object.hasOwn(snippets,kind))return null;
 const before=source.slice(0,start),after=source.slice(end);
 return {start,end,text:(before&&!before.endsWith('\n\n')?(before.endsWith('\n')?'\n':'\n\n'):'')+
  snippets[kind]+(after&&!after.startsWith('\n\n')?(after.startsWith('\n')?'\n':'\n\n'):'')};
}
function qwBankTextState(input){
 return {value:input.value,start:input.selectionStart,end:input.selectionEnd};
}
const QW_AUTHOR_STYLES_KEY='quantum-office.author-styles.v1';
function qwWriteAuthorStyles(rows){localStorage.setItem(QW_AUTHOR_STYLES_KEY,JSON.stringify(rows));}
function qwReadAuthorStyles(){
 const raw=localStorage.getItem(QW_AUTHOR_STYLES_KEY);if(raw===null)return [];
 const rows=JSON.parse(raw);if(!Array.isArray(rows))throw Error('Не удалось прочитать библиотеку стилей');
 return rows.map(row=>{if(typeof row.name!=='string'||typeof row.id!=='string')throw Error('Повреждена запись стиля');return {...row,text:qwTextStyle(row.text)};});
}
function qwEditorTextTools(work){
 const fontChoices=Object.entries(QW_TEXT_FONTS).map(qwFontChoice);
 const sizes=[8,9,10,11,12,14,16,18,20,24,28,32,36,48];
 const picker=(key,caption,options)=>'<label>'+caption+' <select data-editor-style="'+key+'"><option value="">—</option>'+qwOptions(options,'')+'</select></label>';
 const color=(key,caption,style='editor-style',value='#16202a')=>'<label title="'+caption+'"><span>'+caption+'</span><input type="color" aria-label="'+caption+'" data-'+style+'="'+key+'" value="'+value+'"></label>';
 return '<div class="qw-editor-text-tools" role="group" aria-label="Шрифт и абзац">'+
  qwLibraryMarkup(work)+picker('font','Шрифт',fontChoices)+'<label>Размер <input data-editor-style="size" list="qw-author-sizes" aria-label="Размер в пунктах" inputmode="decimal" autocomplete="off"> пт</label><datalist id="qw-author-sizes">'+sizes.map(n=>'<option value="'+n+'"></option>').join('')+'</datalist>'+
  color('color','Текст')+color('highlight','Маркер','editor-style','#ffe396')+
  '<label>Применить к <select data-editor-scope>'+qwOptions([['selection','Выделению'],['paragraph','Абзацу'],['task','Заданию'],...(work?[['document','Всему документу']]:[])],'selection')+'</select></label>'+
  '<details class="qw-editor-popover"><summary>Абзац</summary><div>'+
  picker('line','Интервал строки',[1,1.15,1.3,1.5,1.75,2,2.5,3].map(n=>[n,n]))+
  picker('align','Выравнивание',[['left','По левому краю'],['center','По центру'],['right','По правому краю'],['justify','По ширине']])+
  ['before','after','indent'].map((key,i)=>'<label>'+['До абзаца','После абзаца','Первая строка'][i]+' <input data-editor-style="'+key+'" type="number" min="0" max="48" step=".5" aria-label="'+['До абзаца, пт','После абзаца, пт','Первая строка, пт'][i]+'"></label>').join('')+
  '</div></details>'+
  '<details class="qw-editor-popover"><summary>Заголовки</summary><div><label>Кегль, пт <input title="Размер заголовков задания или документа" data-editor-style="headingsize" type="number" min="6" max="64" step="0.5"></label>'+color('headingcolor','Цвет заголовков')+'</div></details>'+
  qwBankFormatSelect('callout','Блок',Object.entries(QW_CALLOUTS).map(([key,[title]])=>[key,title]))+
  '<details class="qw-editor-popover" data-editor-callout hidden><summary>Свойства блока</summary><div>'+
  '<label>Тип <select data-callout-setting="type">'+qwOptions(Object.entries(QW_CALLOUTS).map(([key,[title]])=>[key,title]),'info')+'</select></label>'+
  '<label>Схема <select data-callout-setting="tone">'+qwOptions([['','По типу'],['blue','Синяя'],['green','Зелёная'],['purple','Фиолетовая'],['amber','Янтарная'],['red','Красная'],['gray','Серая']],'')+'</select></label>'+
  '<label class="qo-choice"><input type="checkbox" data-callout-setting="icon" checked><span>Иконка</span></label>'+
  '<label class="qo-choice"><input type="checkbox" data-callout-setting="borderVisible" checked><span>Граница</span></label>'+
  color('color','Акцент','callout-setting')+color('background','Фон','callout-setting','#edf5fc')+color('border','Цвет границы','callout-setting','#1d4f91')+
  '<label>Внутренний отступ <input type="number" data-callout-setting="pad" min="2" max="24" value="9"></label>'+
  '</div></details></div>';
}
function qwEditorContextTools(){
 const tools=[['bold','<b>Ж</b>','Жирный'],['italic','<i>К</i>','Курсив'],
  ['strike','<s>З</s>','Зачёркивание'],['underline','<u>Ч</u>','Подчёркивание'],
  ['highlight','▨','Выделить маркером'],['sup','x²','Верхний индекс'],['sub','x₀','Нижний индекс'],
  ['math','∑','Формула'],['quote','❝','Цитата']];
 return '<div class="qw-editor-context" role="toolbar" aria-label="Форматирование выделения" hidden>'+
  tools.map(([id,icon,title])=>'<button type="button" data-editor-context="'+id+'" title="'+title+'" aria-label="'+title+'">'+icon+'</button>').join('')+'</div>';
}
/* TASK156: transactional editing of a bank item, independent of the open QWORK. */
async function qwBankEdit(id,draft=null,returnFilters={},transaction=null,initialTab='prompt',recoveryId=null){
 if(!qwEnsureEducationMode())return;
 if(page==='bank')qwRememberBankView();
 qwStudyFonts();
 const originPage=page,originRevision=qoRouteRevision,editorTicket=++qwBankRequest;
 const active=()=>page===originPage&&qoRouteRevision===originRevision&&qwBankRequest===editorTicket;
 const creating=id===null;
 let stored;
 if(!creating){
  try{if(transaction)stored=transaction.stored;else{await qwBankOpen();stored=await qwBankRepository.getTask(id);}}catch(error){status(error.message,true);return;}
  if(!active())return;
  if(!stored){status('Задание больше не найдено в банке',true);return;}
 }
 let recovery=null,baseHash=stored?await bankRecoveryBase(stored):null;
 if(!transaction&&!draft&&(id||recoveryId)){
  try{
   await qwBankOpen();const checkpoint=await qwBankRepository.readInkRecovery(id||recoveryId,{binaryResources:true});
   if(!active())return;
   if(checkpoint){
    const bank=await qwBankRepository.currentInkIdentity();
    if(checkpoint.baseRevision!==(stored?.revision||0)||checkpoint.baseHash!==baseHash||(checkpoint.baseBank&&checkpoint.baseBank!==bank)||(creating&&await qwBankRepository.getTask(recoveryId))){
     if(active())await qwBank(returnFilters);status('Черновик относится к изменённому заданию. Он сохранён отдельно; откройте «Черновики решений» для скачивания или явного удаления.',true);return;
    }
    if(confirm('Найден защищённый черновик от '+new Date(checkpoint.updatedAt).toLocaleString('ru-RU')+'. Восстановить несохранённое решение?')){recovery=checkpoint;draft=structuredClone(checkpoint.candidate);initialTab='comment';}
    else if(confirm('Удалить этот защищённый черновик без восстановления?'))await qwBankRepository.discardInkRecovery(id||recoveryId,checkpoint.token);
    else{if(active())await qwBank(returnFilters);return;}
   }
  }catch(e){if(active())await qwBank(returnFilters);status('Не удалось открыть черновик: '+e.message,true);return;}
 }
 if(!active())return;
 draft??=creating
  ?{id:qwId(),bankNumber:0,subject:'physics',grade:'',exam:'general',year:'',part:'',slot:'',
    difficulty:'',topic:'',subtopic:'',origin:'adapted',task:{...qwTask('short'),part:''}}
  :structuredClone(stored);
 return qwTaskEditor(draft,{id,stored,creating,active,originPage,returnFilters,transaction,initialTab,recovery,baseHash});
}

/* Presentation only. Move the original controls, not copies: input handlers,
 * validated drafts, keyboard IDs and publishing state keep a single owner. */
const qwPropertyFolders={work:{},bank:{}};
function qwPropertyFamily(keys){
 return keys.some(k=>['points','type','part'].includes(k))?'task':keys.some(k=>['answerVisible','position','answerStyle','boxes','solutionVisible','solutionHeight','solutionStyle','pageBreak'].includes(k))?'print':'catalog';
}
function qwArrangeProperties(parent,mode){
 if(!parent||parent.dataset.hybrid==='true')return;
 const groups=new Map(),initial=Array.from(parent.children);parent.dataset.hybrid='true';
 for(const [key,name] of [['task','Задание и баллы'],['print','Лист ученика'],['catalog','Классификация и банк']]){
  const panel=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('div');
  panel.className='qw-property-folder';panel.dataset.propertyFolder=key;head.textContent=name;body.className='qw-folder-fields';
  panel.open=qwPropertyFolders[mode][key]!==false;panel.ontoggle=()=>{if(panel.isConnected)qwPropertyFolders[mode][key]=panel.open;};
  panel.append(head,body);groups.set(key,[panel,body]);
 }
 for(const item of initial){const keys=[...item.querySelectorAll('[data-qw-field],[data-bank-task-field],[data-bank-edit-field]')].map(e=>e.dataset.qwField||e.dataset.bankTaskField||e.dataset.bankEditField);groups.get(qwPropertyFamily(keys))[1].append(item);}
 for(const [panel,body] of groups.values())if(body.children.length)parent.append(panel);
}
function qwActiveQueryBadges(keys,read,label,search,tags,scopeName){
 const out=[];if(scopeName)out.push(['__scope','Раздел: '+scopeName]);if(search.trim())out.push(['__search','Поиск: '+search.trim()]);
 for(const key of keys){const value=read(key);if(value&&value!=='all')out.push([key,label(key,value)]);}
 if(tags.length)out.push(['__tags','Теги: '+tags.join(', ')]);
 return out;
}

function qwTaskEditor(draft,{id=null,stored,creating=false,active=()=>true,originPage,returnFilters={},transaction=null,work=null,initialTab='prompt',recovery=null,baseHash=null}={}){
 qwStudyFonts();
 const titles={subject:'Предмет',exam:'Экзамен',part:'Часть',difficulty:'Сложность',origin:'Происхождение'};
 const opts=(k,items)=>'<label>'+(titles[k]||k)+'<select data-bank-edit-field="'+k+'">'+qwOptions(items,draft[k])+'</select></label>';
 const field=(k,title,max=120)=>'<label>'+title+'<input data-bank-edit-field="'+k+'" maxlength="'+max+'" value="'+qwEsc(draft[k]||'')+'"></label>';
 const task=draft.task;let renderMatching,illustrations;
 const queue=returnFilters.__inkQueue||[],queueIndex=returnFilters.__inkIndex||0,nextInk=queue[queueIndex+1];
 const returnView={...returnFilters};delete returnView.__inkQueue;delete returnView.__inkIndex;
 const examContext=()=>work?qwExamPublication(qwDoc):['ege','oge'].includes(draft.exam);
 const taskIndex=()=>work?Math.max(0,qwDoc.tasks.findIndex(q=>q.id===work.id)):/^[1-9]\d*$/.test(String(draft.slot||''))?Number(draft.slot)-1:0;
 const permanentNumber=()=>work?(task.source?.kind==='bank'?qwBankNumber(task.source.number):0):qwBankNumber(draft.bankNumber);
 const choices='<div data-bank-choices-wrap><label>Варианты ответа, по одному в строке<textarea data-bank-choices rows="4" maxlength="3600">'+qwEsc((task.choices||[]).join('\n'))+'</textarea></label><button type="button" data-choice-equation>Формула в варианте</button><ol class="qw-choice-list qw-rich" data-bank-choice-preview></ol></div>';
 const fields=QW_BANK_SECTIONS.map(([key,title])=>qwBankRichField(key,title,task[key],key==='prompt'?choices:'',!!work)).join('');
 const tabs='<div class="qw-bank-edit-tabs" data-qo-command-group="modes" role="tablist" aria-label="Содержание задания">'+
  QW_BANK_SECTIONS.map(([key,title])=>'<button data-qo-command="mode" type="button" role="tab" id="qw-bank-tab-'+key+'" data-bank-tab="'+key+'" aria-controls="qw-bank-field-'+key+'">'+(key==='comment'?(work&&!(task.source?.kind==='bank'&&task.source.createdAt)?'Решение для ключа':'Решение'):title)+'</button>').join('')+'</div>';
 const formatButtons=[
  ['bold','<b>Ж</b>','Жирный (Ctrl+B)'],['italic','<i>К</i>','Курсив (Ctrl+I)'],
  ['underline','<u>Ч</u>','Подчёркивание (Ctrl+U)'],['list','•','Маркированный список'],['numbered','1.','Нумерованный список'],
  ['sup','x²','Верхний индекс'],['sub','x₀','Нижний индекс'],['table','Таблица','Вставить таблицу']
 ];
 const undoRedo=qwBankFormatButton('undo',qoWorkIcon('undo'),'Отменить (Ctrl+Z)')+
  qwBankFormatButton('redo',qoWorkIcon('redo'),'Повторить (Ctrl+Y)');
 const insertFormula=qwBankFormatSelect('formula','Формула',[['math','Выражение'],['fraction','Дробь'],['power','Степень'],['root','Корень'],['rootfrac','Корень с дробью'],['index','Индекс'],['vector','Вектор'],['greek','Греческая буква'],['cases','Система уравнений']]);
 const textTools='<div class="qw-bank-rich-tools" role="group" aria-label="Форматирование">'+
  (work?'':'<div class="qw-bank-tool-group">'+undoRedo+'</div>')+
  qwBankFormatSelect('heading','Заголовок',[['1','Заголовок 1'],['2','Заголовок 2'],['3','Заголовок 3'],['4','Заголовок 4']])+
  '<div class="qw-bank-tool-group">'+formatButtons.slice(work?2:0,5).map(item=>qwBankFormatButton(...item)).join('')+'</div>'+
  qwBankFormatSelect('align','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа'],['justify','По ширине']])+
  '<div class="qw-bank-tool-group">'+formatButtons.slice(5,7).map(item=>qwBankFormatButton(...item)).join('')+'</div>'+
  (work?'':insertFormula)+
  qwBankFormatSelect('symbol','Символы',['α','β','γ','Δ','θ','λ','μ','π','ρ','σ','φ','ω','Ω','±','×','·','÷','≤','≥','≠','≈','∞','→','∠','°','√','∑','∫'].map(symbol=>[symbol,symbol]))+
  qwBankFormatButton(...formatButtons[7])+qwBankFormatButton('quote','❝','Цитата')+
  qwBankFormatButton('strike','<s>З</s>','Зачёркивание')+
  qwBankFormatButton('rule','—','Горизонтальный разделитель')+
  qwBankFormatButton('clear',qoWorkIcon('eraser'),'Очистить форматирование')+
  qwBankFormatButton('blank','Поле','Вставить поле для записи')+
  '<span data-bank-template="comment" hidden>'+qwBankFormatButton('ege','Шаблон решения')+'</span>'+
  '<span data-bank-template="criteria" hidden>'+qwBankFormatButton('rubric','Шаблон критериев')+'</span>'+
  '</div>';
 const visualTools='<div class="qw-bank-edit-visual-actions" role="group" aria-label="Иллюстрации">'+
  '<button data-qo-command="command" type="button" data-bank-visual="graph">График</button>'+
  '<button data-qo-command="command" type="button" data-bank-visual="diagram">Схема</button>'+
  '<button data-qo-command="command" type="button" data-bank-visual="image">Изображение</button><button data-qo-command="command" type="button" data-bank-visual="library">Из библиотеки</button><select data-picture-list aria-label="Рисунки раздела" hidden></select>'+
  '<input type="file" id="qw-bank-edit-image" accept="image/png,image/jpeg,image/webp" hidden>'+
  '</div>';
 const workFields=work?
  qwField('part','Часть',task.part,'text','maxlength="120"')+qwField('points','Баллы',task.points,'number','min="0" max="100"')+
  qwGradeControl(task.grade,'data-bank-task-field="grade"')+['topic','subtopic'].map((k,i)=>'<label>'+['Тема','Подтема'][i]+
   '<input data-bank-task-field="'+k+'" maxlength="120" value="'+qwEsc(task[k]||'')+'"></label>').join('')+
  '<label>Экзамен<select data-bank-task-field="exam">'+qwOptions([['general','Практика'],['oge','ОГЭ'],['ege','ЕГЭ']],task.exam)+'</select></label>'+
  qwSelect('position','Расположение рисунка',Object.entries(QW_FIGURE_POSITIONS),qwFigurePosition(task))+
  qwSelect('answerStyle','Формат ответа',[['line','Строка'],['box','Рамка'],['boxes','Ячейки']],task.answerStyle)+
  (task.answerStyle==='boxes'?qwField('boxes','Количество ячеек',task.boxes,'number','min="1" max="30"'):'')+
  qwCheck('solutionVisible','Место для решения',task.solutionVisible)+(task.solutionVisible?qwField('solutionHeight','Высота, пт',task.solutionHeight,'number','min="24" max="500"')+
  qwSelect('solutionStyle','Разлиновка',[['lines','Строки'],['grid','Клетка'],['blank','Без разлиновки']],task.solutionStyle):'')+
  qwCheck('pageBreak','С новой страницы',task.pageBreak)+
  qwButton('bank-save',task.source?.kind==='bank'?'Создать отдельное задание в Банке…':'Создать постоянное задание в Банке…','class="qw-bank-publish-meta"'):'';
 const category='<div class="qw-bank-edit-categories">'+
  '<label class="qw-bank-publish-meta">Название для каталога<input data-bank-task-field="title" maxlength="120" value="'+qwEsc(task.title||'')+'"></label>'+
  '<button type="button" class="qw-bank-publish-meta" data-bank-move-title>Перенести первый заголовок</button>'+
  qwTagControl('Тематические теги')+
  '<label class="qo-choice qw-check"><input type="checkbox" data-bank-olympiad '+(task.olympiad?'checked':'')+'><span>Олимпиадная задача</span></label>'+
  '<label>Тип<select data-bank-task-field="type">'+qwOptions(Object.entries(QW_TYPES),task.type)+'</select></label>'+
  '<label hidden>Иллюстрация<select data-bank-task-field="figure">'+qwOptions([['none','Без рисунка'],['graph','График'],['diagram','Схема'],['image','Изображение']],task.figure)+'</select></label>'+
  '<label class="qo-choice qw-check"><input type="checkbox" data-bank-task-field="answerVisible" '+(task.answerVisible?'checked':'')+'><span>Поле ответа в PDF</span></label>'+
  (work?workFields:opts('subject',Object.entries(QW_SUBJECTS).filter(([key])=>['physics','math','geometry','algebra'].includes(key)))+
  qwGradeControl(draft.grade,'data-bank-edit-field="grade"')+
  opts('exam',[['general','Практика'],['oge','ОГЭ'],['ege','ЕГЭ']])+
  field('year','Год происхождения',4)+
  '<section class="qw-exam-years-editor"><strong>Актуальность для экзамена</strong><div class="qw-year-tags" data-exam-year-chips></div>'+
  '<div class="qw-year-entry"><input data-exam-year-input type="number" min="1900" max="2099" step="1" aria-label="Год актуальности" placeholder="Год"><button type="button" data-exam-year-add>Добавить</button></div>'+
  '<div class="qw-year-entry">'+[new Date().getFullYear()-1,new Date().getFullYear(),new Date().getFullYear()+1].filter(y=>y>=1900&&y<=2099).map(y=>'<button type="button" data-exam-year-quick="'+y+'">'+y+'</button>').join('')+'<button type="button" data-exam-year-clear>Очистить</button></div></section>'+
  opts('part',[['','Без части'],['1','Часть 1'],['2','Часть 2']])+
  field('slot','Номер задания',2)+
  opts('difficulty',[['','Без уровня'],['basic','Базовый'],['advanced','Повышенный'],['high','Высокий']])+
  opts('origin',[['original','Авторская'],['adapted','Авторский аналог'],['generated','С помощью ИИ']])+
  field('topic','Тема')+field('subtopic','Подтема'))+
 '</div>';
 const inspector=qwPublishInspector();
 const publishing='<section class="qw-bank-publishing" data-bank-publishing hidden>'+(work?'':inspector)+
  '<div class="qw-bank-publish-main"><div class="qw-bank-publish-toolbar">'+
  '<label>Ориентация A4 <select data-bank-publish-orientation><option value="portrait">Книжная</option><option value="landscape">Альбомная · две колонки</option></select></label></div>'+
  '<p class="qw-error" data-bank-publish-error role="status" hidden></p>'+
  '<div class="qw-bank-publish-paper"><iframe data-bank-publish-frame title="Макет задания A4"></iframe></div></div></section>';
 const typeDisclosure='<details class="di02-type-tools"><summary data-qo-command="command">Оформление</summary><div class="di02-typesheet">'+textTools+qwEditorTextTools(work)+'</div></details>';
 const freshToolbar=work?'<div class="qw-bank-edit-commandbar di02-work-commands"><div class="di02-work-tools" data-qo-command-group="toolbar" role="group" aria-label="Инструменты задания">'+
   undoRedo+qwBankFormatButton(...formatButtons[0])+qwBankFormatButton(...formatButtons[1])+
   insertFormula+visualTools+typeDisclosure+'</div><div class="qw-ill-context" data-ill-editor hidden></div></div>':null;
 const markup='<div class="qw-bank-edit-top">'+tabs+
   '<button data-qo-command="mode" type="button" data-bank-preview-toggle="prompt" data-bank-publish-toggle aria-pressed="false">'+qoWorkIcon('eye')+'<span>'+(work?'Лист задания':'Предпросмотр')+'</span></button>'+
   '<button data-qo-command="mode" type="button" data-bank-source aria-pressed="false">Исходный текст</button>'+
   qwPublishZoomControls()+'</div>'+
   '<div data-placement-note class="qw-placement-note" role="status" hidden></div>'+
   '<div class="qw-bank-edit-layout">'+
   '<section class="qw-bank-edit-main">'+(freshToolbar||'<div class="qw-bank-edit-commandbar"><div class="qw-tool-line">'+textTools+visualTools+'</div><div class="qw-style-line">'+qwEditorTextTools(work)+'<div class="qw-ill-context" data-ill-editor hidden></div></div></div>')+
   '<div class="qw-edit-scroll">'+fields+'<section data-match-editor hidden></section></div>'+'<section data-bank-ink-mount hidden style="height:100%;min-height:65vh;flex:1;overflow:hidden"></section>'+publishing+qwEditorContextTools()+'</section>'+
   '<aside class="qw-bank-edit-side" aria-label="'+(work?'Свойства задания':'Метаданные задания')+'">'+(work?qwButton('close-panels','Закрыть','class="qw-drawer-close"'):'')+category+
   (work?'<details class="qw-work-publishing"><summary>Рисунки и таблицы</summary>'+inspector+'</details>':'')+'</aside>'+
   '</div><p id="qw-bank-edit-error" role="alert" class="qw-error" hidden></p>';
 let d;
 if(work){
  d=work.mount;d.id='qw-task-editor';d.className='qw-inline-task-editor';d.innerHTML=markup;
 }else{
  d=qwDialog(creating?'Новое задание в банке':'Оригинал банка № '+String(draft.bankNumber).padStart(5,'0'),markup,
   '<span data-bank-edit-state role="status">'+(queue.length?'Решение '+(queueIndex+1)+' из '+queue.length:'')+'</span><span data-ink-recovery-state role="status"></span><button type="button" data-ink-recovery-export hidden>Скачать черновик</button>'+qwButton('bank-edit-back','К списку')+qwButton('bank-edit-save',nextInk?'Сохранить и далее':'Сохранить и вернуться','class="qw-primary"'),originPage==='bank'?true:'bank-edit');
  d.classList.add('qw-bank-edit-dialog');
 }
 qwArrangeProperties(d.querySelector('.qw-bank-edit-categories'),work?'work':'bank');
 const layout=d.querySelector('.qw-bank-edit-layout'),top=d.querySelector('.qw-bank-edit-top');
 if(!work)qwCompactToolbar(layout.querySelector('.qw-tool-line'));
 if(!work)qwInstallPanels(layout,'bankEdit',top,{right:['.qw-bank-edit-side','Метаданные']});
 const error=d.querySelector('#qw-bank-edit-error');
 const save=d.querySelector('[data-qw-action="bank-edit-save"]');
 const previewButton=top.querySelector('[data-bank-preview-toggle]');
 const editors=[...d.querySelectorAll('[data-bank-rich]')];
 const tabsList=[...d.querySelectorAll('[data-bank-tab]')];
 const ink02Tabs=top.querySelector('.qw-bank-edit-tabs'),ink02Anchor=document.createComment('Bank tabs home');ink02Tabs.before(ink02Anchor);
 function compactInkShell(on){if(work)return;const header=d.querySelector(':scope > header');if(!header)return;d.toggleAttribute('data-ink02-compact',on);top.hidden=on;if(on&&ink02Tabs.parentNode!==header)header.querySelector('[data-qw-close]').before(ink02Tabs);if(!on&&ink02Tabs.parentNode!==top)ink02Anchor.after(ink02Tabs);}
 let saving=false,imagePending=false,inkHost=null,inkSession=null,inkMount=d.querySelector('[data-bank-ink-mount]');
 let recoveryToken=recovery?.token||null,recoveryBaseBank=recovery?.baseBank??null,recoveryTimer=0,recoveryPending=null,recoveryPaused=false,recoverySeq=0,recoveryAck=0,recoveryModel=null,recoveryFingerprint=JSON.stringify(draft),recoveryError='';
 let acknowledgedResources=new Map();
 const recoveryState=d.querySelector('[data-ink-recovery-state]'),recoveryExport=d.querySelector('[data-ink-recovery-export]');
 function recoveryNotice(message,bad=false){if(!recoveryState)return;recoveryState.textContent=message;recoveryState.classList.toggle('qw-error',bad);recoveryExport.hidden=!bad;}
 function scheduleRecovery(dirty,model){
  if(work||recoveryPaused||!d.isConnected||(!dirty&&!recoveryToken))return;
  if(model!==undefined){if(model!==recoveryModel){recoveryModel=model;recoverySeq++;}}
  else{const fingerprint=JSON.stringify(draft);if(fingerprint!==recoveryFingerprint){recoveryFingerprint=fingerprint;recoverySeq++;}}
  if(recoverySeq!==recoveryAck){
   if(!recoveryPending&&!recoveryError)recoveryNotice('Есть новые изменения…');
   if(!recoveryTimer&&!recoveryPending)recoveryTimer=setTimeout(()=>{recoveryTimer=0;void checkpointRecovery();},600);
  }
 }
 async function recoverySnapshot(){
  const candidate=JSON.parse(JSON.stringify(draft)),inkDraft=await inkHost?.captureRecovery?.();
  return inkDraft?{version:1,candidate,baseRevision:stored?.revision||0,baseHash,baseBank:recoveryBaseBank,updatedAt:new Date().toISOString(),inkDraft}:null;
 }
 async function checkpointRecovery(){
  if(recoveryPaused||!d.isConnected||work||recoveryPending||recoverySeq===recoveryAck)return;
  const sequence=recoverySeq;
  recoveryPending=(async()=>{
   try{
    const snapshot=await recoverySnapshot();if(!snapshot)return;
    recoveryNotice('Запись черновика…');
    const entries=snapshot.inkDraft.resources;
    let payload=snapshot;
    if(qwBankRepository.compactRecovery||qwBankRepository.experimentalCompactRecovery){
     const resources=entries.map(e=>{
      const old=acknowledgedResources.get(e.ref.key);
      return recoveryToken&&old&&old.data===e.data&&inkResourceEqual(old.ref,e.ref)?{ref:e.ref}:e;
     });
     payload={...snapshot,inkDraft:{...snapshot.inkDraft,resources}};
    }
    recoveryToken=await qwBankRepository.writeInkRecovery(draft.id,payload,recoveryToken);
    acknowledgedResources=new Map(entries.map(e=>[e.ref.key,e]));
    recoveryAck=sequence;recoveryError='';recoveryNotice(recoverySeq===sequence?'Черновик защищён':'Есть новые изменения…');
   }catch(e){recoveryError=e.message;recoveryNotice('Черновик не записан: '+e.message,true);}
  })();
  await recoveryPending;recoveryPending=null;
  if(!recoveryPaused&&d.isConnected&&!recoveryError&&recoverySeq!==recoveryAck&&!recoveryTimer)recoveryTimer=setTimeout(()=>{recoveryTimer=0;void checkpointRecovery();},600);
 }
 async function pauseRecovery(){recoveryPaused=true;clearTimeout(recoveryTimer);recoveryTimer=0;if(recoveryPending)await recoveryPending;}
 async function removeRecovery(){if(recoveryToken){await qwBankRepository.discardInkRecovery(draft.id,recoveryToken);recoveryToken=null;}}
 if(recoveryExport)recoveryExport.onclick=async()=>{try{const snapshot=await recoverySnapshot();if(!snapshot)throw Error('Завершите текущий жест');snapshot.inkDraft.resources=await inkPortableEntries(snapshot.inkDraft.resources);await download('Ink-recovery-'+draft.id+'.json',JSON.stringify(snapshot),'application/json');}catch(e){showError(e.message);}};
 const onRecoveryHidden=()=>{if(document.hidden&&recoverySeq!==recoveryAck){clearTimeout(recoveryTimer);recoveryTimer=0;void checkpointRecovery();}};
 if(!work){document.addEventListener('visibilitychange',onRecoveryHidden);const detach=new MutationObserver(()=>{if(!d.isConnected){clearTimeout(recoveryTimer);document.removeEventListener('visibilitychange',onRecoveryHidden);detach.disconnect();}});detach.observe(document.getElementById('app'),{childList:true,subtree:true});d.addEventListener('close',()=>{clearTimeout(recoveryTimer);document.removeEventListener('visibilitychange',onRecoveryHidden);detach.disconnect();});}
 const live=key=>d.querySelector('[data-bank-live="'+key+'"]');
 let equationDialog;
 const focusFormula=()=>equationDialog?.querySelector('input:enabled,textarea')?.focus();
 const sourceButton=top.querySelector('[data-bank-source]');
 const publishingPane=d.querySelector('[data-bank-publishing]'),publishFrame=publishingPane.querySelector('[data-bank-publish-frame]');
 const publishToggle=top.querySelector('[data-bank-publish-toggle]'),orientation=publishingPane.querySelector('[data-bank-publish-orientation]');
 const moveTitle=d.querySelector('[data-bank-move-title]');
 const catalogName=d.querySelector('[data-bank-task-field="title"]');
 qwBindGrades(d.querySelector('.qw-grade-picker'));
 const tags=qwBindTags(d.querySelector('[data-tag-control]'),task.tags||[],async()=>{await qwBankOpen();return (await qwBankRepository.listFacets(['tags'])).tags;},()=>{collect();preview();});
 const olympiad=d.querySelector('[data-bank-olympiad]');olympiad.onchange=()=>{collect();preview();};
 const bookmarks=new WeakMap(),contextBar=d.querySelector('.qw-editor-context'),calloutPanel=d.querySelector('[data-editor-callout]');
 let currentCallout=null;
 let formula=null,composing=false;
 let publishRevision=0,publishTimer=0,rezoom=()=>{};
 function refreshPublishing(){
  if(!d.isConnected||transaction.view.mode!=='publish')return;
  const revision=++publishRevision,notice=publishingPane.querySelector('[data-bank-publish-error]');
  delete publishFrame.dataset.ready;
  transaction.view.orientation=orientation.value;
  const exam=examContext(),options={...(work?qwDoc.printSettings:{}),figurePosition:work?qwDoc.printSettings?.figurePosition:'auto',orientation:orientation.value,showTitle:false,showVariant:false,showMeta:false,...(exam?{profile:'exam',monochrome:true}:{})};
  const q={...task,...(!work&&permanentNumber()?{source:{kind:'bank',id:draft.id,number:permanentNumber()}}:{})};
  const setError=text=>{notice.hidden=!text;notice.textContent=text;};
  setError('');
  publishFrame.style.width=(orientation.value==='landscape'?1150:820)+'px';
  try{
   const teacher=transaction.view.tab!=='prompt';
   const project={...qwProject(),layout:'booklet',tasks:[q],printSettings:options};
   const previewOptions={singleTaskPreview:true,examPublication:exam,singleTaskIndex:exam?taskIndex():0};
   const html=teacher?qwPrintDocumentHTML(project,true,{format:'answers',keyMode:'detailed',includePrompt:true,includeCriteria:true,...previewOptions}):qwPrintDocumentHTML(project,false,previewOptions);
   publishFrame.onload=async()=>{
    const win=publishFrame.contentWindow,doc=publishFrame.contentDocument;
    if(doc.documentElement.dataset.qwRender!==String(revision)||!win.qwPrintReady)return;
    await win.qwPrintReady;
    if(revision!==publishRevision||doc!==publishFrame.contentDocument)return;
    if(win.__qwPrintError){setError(win.__qwPrintError);return;}
    publishFrame.dataset.ready=String(revision);rezoom();
   };
   publishFrame.srcdoc=html.replace('<html lang="ru">','<html lang="ru" data-qw-render="'+revision+'">');
  }catch(error){publishFrame.srcdoc='';setError(error.message);}
 }
 orientation.onchange=refreshPublishing;
 const syncPublishing=qwBindPublishInspector(d.querySelector('[data-qw-publish]'),()=>[task],(edited,settings,position)=>{
  qwUsePublishing(edited,settings,position);saveWorking();
  const control=d.querySelector('[data-qw-field=position]');
  if(control)control.value=qwFigurePosition(task);
  if(task.type==='choice')renderChoices();
  const graphic=d.querySelector('[data-bank-live-figure]');
  if(!graphic.hidden){
   updateFigurePlacement(live('prompt'));graphic.innerHTML=qwStudyFigureHTML(task);qwRefreshLiveGraphText(graphic);
   updatePlacementNote();
  }
  for(const surface of d.querySelectorAll('[data-bank-live]'))delete surface.qwRenderedSource;
  clearTimeout(publishTimer);
  if(position!==undefined)refreshPublishing();else publishTimer=setTimeout(refreshPublishing,110);
 });
 function mountLive(surface,input){
  qwLiveMount(surface,input.value);
  styleSurface(surface);
  qwStylePublishedTables(surface,task.publishing?.tables?.[surface.dataset.bankLive]);
  for(const node of surface.children){const source=surface.qwSourceBlocks.get(node);if(source)source.html=node.outerHTML;}
  surface.qwRenderedSource=input.value;
 }
 function authorStyle(){const p=work?qwDoc.printSettings:null;return {...(p?.bodyFont?{font:p.bodyFont}:{}),...(p?.fontPt?{size:p.fontPt}:{}),...(p?.bodyColor?{color:p.bodyColor}:{}),...p?.text,...task.publishing?.text};}
 function styleSurface(surface){
  const style=authorStyle();
  qwLiveApplyStyle(surface,style,true);
 }
 function appearance(){
  const surface=live(transaction.view.tab),range=qwLiveRange(surface);
  if(range){surface.qwLastRange=range.cloneRange();rememberLive(surface);}
  const scope=d.querySelector('[data-editor-scope]').value;
  const target=scope==='selection'||scope==='paragraph'?(range||surface.qwLastRange):null;
  const defaults=authorStyle();
  let result;
  if(work&&scope==='document'){
   const probe=surface.cloneNode(false);probe.removeAttribute('id');probe.hidden=false;probe.style.visibility='hidden';probe.style.position='absolute';
   const p=qwDoc.printSettings||{},docStyle={...(p.bodyFont?{font:p.bodyFont}:{}),...(p.fontPt?{size:p.fontPt}:{}),...(p.bodyColor?{color:p.bodyColor}:{}),...p.text};
   qwLiveApplyStyle(probe,docStyle,true);surface.after(probe);
   try{result={style:{...qwReadAppearance(probe,probe),...docStyle},mixed:new Set()};}finally{probe.remove();}
   return result;
  }
  result=qwSelectionAppearance(surface,target&&surface.contains(target.commonAncestorContainer)?target:null);
  if(scope==='task')Object.assign(result.style,defaults);
  for(const key of ['headingsize','headingcolor'])if(defaults[key]!==undefined)result.style[key]=defaults[key];
  return result;
 }
 function syncTextControls(){
  const {style,mixed}=appearance();
  for(const control of d.querySelectorAll('[data-editor-style]')){
   const key=control.dataset.editorStyle,value=style[key];
   if(control===document.activeElement&&control.tagName==='INPUT'&&control.type!=='color')continue;
   control.title=mixed.has(key)?'Смешанное оформление':String(value??'');
   if(control.type==='color'){
    control.dataset.mixed=mixed.has(key)?'true':'false';control.value=value||(key==='highlight'?'#ffe396':'#000000');
   }else{
    if(control.tagName==='SELECT'&&value!==undefined&&![...control.options].some(o=>o.value===String(value)))control.add(new Option(String(value),value));
    control.value=value??'';if(control.tagName==='INPUT')control.placeholder=mixed.has(key)?'—':'Авто';
   }
  }
  for(const [cmd,key,test] of [['bold','weight',v=>v==='bold'],['italic','slant',v=>v==='italic'],['underline','decoration',v=>v?.includes('underline')],['strike','decoration',v=>v?.includes('line-through')]]){
   for(const button of d.querySelectorAll('[data-bank-format="'+cmd+'"],[data-editor-context="'+cmd+'"]'))button.setAttribute('aria-pressed',mixed.has(cmd==='underline'||cmd==='strike'?cmd:key)?'mixed':String(cmd==='underline'||cmd==='strike'?!!(style[cmd]??test(style[key])):!!test(style[key])));
  }
 }
 function applyAuthorStyle(next,scope){
  if(scope==='document'&&work){
   const settings={...qwDoc.printSettings};
   if(next)settings.text={...next};else delete settings.text;
   qwRemember();qwDoc.printSettings=qwPrintSettings(settings);qwPersist();
  }else{
   const settings={...task.publishing};
   if(next)settings.text={...next};else delete settings.text;
   qwUsePublishing(task,settings);saveWorking();
  }
  for(const [section] of QW_BANK_SECTIONS)styleSurface(live(section));
  syncTextControls();preview();refreshPublishing();
 }
 function changeDocText(key,value,scope=d.querySelector('[data-editor-scope]').value){
  const current=scope==='document'&&work?qwDoc.printSettings?.text:task.publishing?.text;
  const requested=key?{...current,version:1}:{version:1};
  if(key){if(value===undefined)delete requested[key];else requested[key]=value;}
  const format=qwTextStyle(requested);
  applyAuthorStyle(qwStyleSource(format)?format:null,scope);
 }
 function changeTextStyle(key,argument,scope){
  let value;
  try{value=key==='size'?qwPointValue(argument):QW_TEXT_RULES[key].min===undefined?argument:Number(argument);qwTextStyle({version:1,[key]:value});}catch(error){showError(error.message);return;}
  showError('');if(key.startsWith('heading')&&scope!=='document')scope='task';
  if(scope==='document'||scope==='task'){changeDocText(key,value,scope);return;}
  const input=fieldInput(transaction.view.tab),surface=live(transaction.view.tab);
  if(transaction.view.mode==='source'){
   const before=qwBankTextState(input),{start,end}=before, spec=key+'='+value;
   if(scope==='paragraph'||QW_PARAGRAPH_STYLES.has(key)){
    const first=start?input.value.lastIndexOf('\n',start-1)+1:0;
    const previous=first?input.value.lastIndexOf('\n',first-2)+1:0;
    const prior=input.value.slice(previous,first).match(/^::format ([^\n]+)\n$/);
    const existing=prior&&qwReadTextStyle(prior[1]);
    const next=qwStyleSource({...existing,version:1,[key]:value});
    input.setRangeText('::format '+next+'\n',existing?previous:first,first,'preserve');
   }else if(start!==end)input.setRangeText('[[style '+spec+']]'+input.value.slice(start,end)+'[[/style]]',start,end,'select');
   recordText(input,before);return;
  }
  qwLiveRestore(surface,qwLiveBookmark(surface)||bookmarks.get(surface));
  const before=currentSnapshot(input,surface),range=qwLiveRange(surface);
  const changed=scope==='paragraph'||QW_PARAGRAPH_STYLES.has(key)?qwLiveParagraphStyle(surface,range,key,value):
   qwLiveTextSelection(surface,range,key,value);
  if(changed){historyFor(input).before=before;commitLive(surface);syncTextControls();showError('');}
  else showError('Выделите текст или выберите область «Абзацу» или «Заданию».');
 }
 function syncCallout(block){
  if(block===currentCallout)return;
  currentCallout=block;
  calloutPanel.hidden=!block;
  if(!block){calloutPanel.open=false;return;}
  const type=block.dataset.qwCallout,options=qwCalloutOptions(type,block.dataset.qwCalloutOptions)||{};
  const look=qwCalloutLook(type,options),[ink,paper]=QW_CALLOUT_TONES[look.tone];
  const values={type,tone:options.tone||'',icon:options.icon!=='0',borderVisible:options.border!=='none',color:options.color||ink,
   background:options.background||paper,border:options.border&&options.border!=='none'?options.border:ink,pad:options.pad||9};
  for(const control of calloutPanel.querySelectorAll('[data-callout-setting]')){
   const value=values[control.dataset.calloutSetting];
   if(control.type==='checkbox')control.checked=value;else control.value=value;
  }
 }
 function changeCallout(control){
  if(!currentCallout?.isConnected)return;
  const block=currentCallout,type=block.dataset.qwCallout,key=control.dataset.calloutSetting;
  const input=fieldInput(transaction.view.tab),surface=live(transaction.view.tab);
  const options=qwCalloutOptions(type,block.dataset.qwCalloutOptions)||{};
  const nextType=key==='type'?control.value:type;
  if(key==='icon')options.icon=control.checked?'1':'0';
  else if(key==='borderVisible'){if(control.checked)delete options.border;else options.border='none';}
  else if(key==='tone'&&!control.value)delete options.tone;
  else if(key!=='type')options[key]=control.value;
  const spec=qwCalloutOptionSource(options),valid=qwCalloutOptions(nextType,spec);
  if(!valid){showError('Проверьте настройки блока');return;}
  const before=currentSnapshot(input,surface),look=qwCalloutLook(nextType,valid);
  block.dataset.qwCallout=nextType;block.dataset.qwCalloutOptions=spec;block.style.cssText=look.css;
  const heading=block.querySelector('.qw-callout-title');
  heading.querySelector('.qw-callout-icon')?.remove();
  if(look.icon){const icon=document.createElement('span');icon.className='qw-callout-icon';icon.contentEditable='false';
   icon.setAttribute('aria-hidden','true');icon.textContent=look.icon;heading.prepend(icon);}
  historyFor(input).before=before;commitLive(surface);currentCallout=null;syncCallout(block);
 }
 // A standalone constructor task still has an editable text solution for
 // the explicit separate key; handwritten publication remains bank-only.
 function isInkTab(key){return key==='comment'&&(!work||task.source?.kind==='bank'&&!!task.source.createdAt);}
 function updateEducationSelection(){
  if(isInkTab(transaction.view.tab)||transaction.view.mode!=='visual'||formula||d.closest('[inert]')){contextBar.hidden=true;syncCallout(null);return;}
  const surface=live(transaction.view.tab),range=qwLiveRange(surface);
  const anchor=range?.startContainer.nodeType===1?range.startContainer:range?.startContainer.parentElement;
  if(!calloutPanel.open&&range&&surface.contains(document.activeElement))syncCallout(anchor?.closest('[data-qw-callout]')||null);
  syncTextControls();
  if(!surface.contains(document.activeElement)||!range||range.collapsed||!range.toString().trim()){contextBar.hidden=true;return;}
  const selected=range.getBoundingClientRect(),viewport=surface.closest('.qw-edit-scroll').getBoundingClientRect();
  if(selected.top<viewport.top||selected.bottom>viewport.bottom){contextBar.hidden=true;return;}
  contextBar.hidden=false;
  const area=contextBar.getBoundingClientRect(),above=selected.top-8-area.height;
  const top=above>=viewport.top?above:selected.bottom+8;
  if(top+area.height>viewport.bottom){contextBar.hidden=true;return;}
  contextBar.style.left=Math.max(viewport.left+6,Math.min(viewport.right-area.width-6,(selected.left+selected.right-area.width)/2))+'px';
  contextBar.style.top=top+'px';
 }
 function currentSnapshot(input,surface){
  const state=qwBankTextState(input);
  if(surface)state.anchors=illustrations?.anchors();
  if(surface)state.bookmark=qwLiveBookmark(surface)||bookmarks.get(surface);
  return state;
 }
 function rememberLive(surface){
  const mark=qwLiveBookmark(surface);
  if(mark)bookmarks.set(surface,mark);
 }
 function recordText(input,before){
  const history=historyFor(input),current=qwBankTextState(input);
  before??=history.before||history.current;
  if(current.value!==before.value){
   history.undo.push({...before,order:performance.now()});transaction.pictures.redo.length=0;if(history.undo.length>60)history.undo.shift();
   history.redo.length=0;
  }
  current.anchors=illustrations?.anchors();history.current=current;history.before=null;
  collect();updateHistoryButtons();preview();
 }
 function commitLive(surface){
  const input=fieldInput(surface.dataset.bankLive),history=historyFor(input);
  const before=history.before||history.current,next=qwLiveSource(surface);
  if(next.length>input.maxLength){
   mountLive(surface,input);qwLiveRestore(surface,before.bookmark);
   history.before=null;showError('Превышена допустимая длина поля');return;
  }
  input.value=next;surface.qwRenderedSource=next;illustrations?.syncAnchors(surface);
  surface.toggleAttribute('data-empty',!next.trim());
  if(surface.dataset.bankLive==='prompt')updateFigurePlacement(surface);
  if(transaction.view.zoom?.fit==='page'||work&&qwWorkZoom.fit==='page')rezoom();
  rememberLive(surface);recordText(input,before);
 }
 function choiceFormula(value){
  return qwEquationSource(value,{size:100,mode:'inline'});
 }
 function editEquation(value){
  equationDialog=qwEquationEditor(value,(next,color,layout)=>finishEquation(true,next,layout),formula.display,()=>finishEquation(false),next=>{
   const field=formula?.target;
   if(field&&field.maxLength>=0&&field.value.length+choiceFormula(next).length-field.selectionEnd+field.selectionStart>field.maxLength)
    throw Error('Формула превышает длину поля');
  },'',formula.target?null:qwLiveEquationFormat(formula.atom,formula.display));
 }
 function openEquation(surface,value,display=false,atom=null){
  rememberLive(surface);formula={surface,display,atom,initial:value};editEquation(value);
 }
 function finishEquation(apply,value,layout){
  if(!formula)return;
  const {surface,display,atom,target,initial}=formula;
  const same=atom&&qwLiveEquationFormat(atom);
  if(value===initial&&(formula.preserveSource||same&&same.size===layout?.size&&same.mode===layout?.mode))apply=false;
  formula=null;equationDialog=null;
  if(target){
   if(apply&&target.isConnected){
    const text=choiceFormula(value);
    if(target.value.length+text.length-target.selectionEnd+target.selectionStart>target.maxLength){showError('Формула превышает длину элемента');return;}
    target.setRangeText(text,target.selectionStart,target.selectionEnd,'end');
    target.dispatchEvent(new Event('input',{bubbles:true}));
    target.dispatchEvent(new Event('change',{bubbles:true}));
   }
   if(target.hidden)target.closest('[data-match-id]')?.querySelector('[data-match-action=formula]')?.focus();
   else target.focus();
   return;
  }
  qwLiveRestore(surface,bookmarks.get(surface));
  if(!apply)return;
  const input=fieldInput(surface.dataset.bankLive),history=historyFor(input);
  history.before=currentSnapshot(input,surface);
  const replacement=document.createElement('template');
  replacement.innerHTML=qwLiveHTML(qwEquationSource(value,layout));
  qwLivePlaceFormula(surface,replacement.content.querySelector('[data-qw-live-atom]'),atom);
  commitLive(surface);
 }
 function matchEquation(target,selectedValue){
  if(formula)return;
  let start=target.selectionStart,end=target.selectionEnd;
  const tokens=[...target.value.matchAll(/(?:\[\[eq:\d{2,3}:(?:inline|left|center|right)(?::3)?\]\])?\\\(([\s\S]*?)\\\)/g)];
  const token=tokens.find(m=>m.index<=start&&end<=m.index+m[0].length);
  if(token){start=token.index;end=start+token[0].length;target.setSelectionRange(start,end);}
  const initial=selectedValue??token?.[1]??target.value.slice(start,end);
  formula={target,display:false,initial,preserveSource:!!token||selectedValue!==undefined};editEquation(initial);
 }
 const choiceField=d.querySelector('[data-bank-choices]');
 d.querySelector('[data-choice-equation]').onclick=()=>matchEquation(choiceField);
 choiceField.ondblclick=()=>matchEquation(choiceField);
 d.querySelector('[data-bank-choice-preview]').ondblclick=e=>{
  const math=e.target.closest('math'),row=e.target.closest('li');if(!math||!row)return;
  const lines=choiceField.value.split('\n'),line=[...row.parentElement.children].indexOf(row),token=math.dataset.qwMathSource||math.getAttribute('aria-label');
  const offset=lines.slice(0,line).reduce((sum,s)=>sum+s.length+1,0),pos=lines[line]?.indexOf(token);
  if(pos>=0){choiceField.setSelectionRange(offset+pos,offset+pos+token.length);matchEquation(choiceField);}
 };
 function showError(message){error.hidden=!message;error.textContent=message||'';if(!work&&transaction)updateEditState();}
 function renderExamYears(){
  const root=d.querySelector('.qw-exam-years-editor');if(!root)return;
  const years=bankExamYears(draft.examYears),enabled=['ege','oge'].includes(draft.exam);
  root.hidden=!enabled;
  for(const key of ['part','slot'])d.querySelector('[data-bank-edit-field="'+key+'"]').closest('label').hidden=!enabled;
  root.querySelector('[data-exam-year-chips]').innerHTML=years.length?years.map(y=>'<button type="button" class="qw-year-tag" data-exam-year-remove="'+y+'" aria-label="Удалить год '+y+'">'+y+' ×</button>').join(''):'<span class="qw-year-empty">Не проверено</span>';
  root.querySelectorAll('input,button').forEach(el=>el.disabled=!enabled);
 }
 function updateEditorExamHeading(){
  const heading=d.querySelector('[data-editor-exam-heading]');
  heading.hidden=(work?!examContext():!permanentNumber())||transaction?.view.mode==='preview';
  heading.innerHTML=heading.hidden?'':work?qwExamNumberHTML(taskIndex(),permanentNumber()):qwCatalogueNumber(permanentNumber());
 }
 function collect(){
  for(const control of d.querySelectorAll('.qw-bank-edit-dialog .qw-bank-edit-categories select,[data-bank-edit-field=topic],[data-bank-edit-field=subtopic]')){
   control.title=control.selectedOptions?.[0]?.textContent??control.value;
  }
  const examControl=d.querySelector('[data-bank-edit-field="exam"]');
  if(examControl&&examControl.value!==draft.exam&&bankExamYears(draft.examYears).length){
   if(confirm('Сменить экзамен и сбросить подтверждённые годы актуальности?')){
    draft.examYears=[];if(transaction)transaction.confirmExamReset=true;
   }else examControl.value=draft.exam;
  }
  for(const el of d.querySelectorAll('[data-bank-edit-field]'))draft[el.dataset.bankEditField]=el.value.trim();
  for(const el of d.querySelectorAll('[data-bank-task-field]')){
   const k=el.dataset.bankTaskField;
   task[k]=el.type==='checkbox'?el.checked:el.value;
  }
  if(task.type==='matching'){
   task.matching??=qwNewMatching();task.answer=qwMatchingKey(task.matching);fieldInput('answer').value=task.answer;
  }
  fieldInput('answer').readOnly=task.type==='matching';live('answer').contentEditable=String(task.type!=='matching');
  renderMatching?.();
  if(tags.values.length)task.tags=tags.values;else delete task.tags;
  if(olympiad.checked)task.olympiad=true;else delete task.olympiad;
  moveTitle.disabled=!!task.title.trim()||!/^\s*#{1,4}\s+[^\n]+(?:\n|$)/.test(task.prompt);
  const choicesControl=d.querySelector('[data-bank-choices]'),choicesWrap=d.querySelector('[data-bank-choices-wrap]');
  const isChoice=task.type==='choice';
  choicesWrap.hidden=!isChoice||transaction?.view.mode==='preview';
  if(isChoice){
   task.choices=choicesControl.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   renderChoices();
  }
  if(work){updateEditorExamHeading();saveWorking();return;}
  task.grade=draft.grade;task.exam=draft.exam;task.topic=draft.topic;
  task.subtopic=draft.subtopic;task.origin=draft.origin;
  if(draft.part)task.part='Часть '+draft.part;
  updateEditorExamHeading();renderExamYears();
  updateEditState();
 }
 function updateEditState(dirty=!!inkHost?.dirty?.(),model){
  if(work||!transaction)return;
  const state=d.querySelector('[data-bank-edit-state]');
  const label=(queue.length?'Решение '+(queueIndex+1)+' из '+queue.length+' · ':'')+(!error.hidden?'Изменения не сохранены':dirty||tags.pending||JSON.stringify(draft)!==transaction.initialDraft?'Есть несохранённые изменения':creating?'Новое задание':'Сохранено в банке');
  if(state){if(state.textContent!==label)state.textContent=label;state.classList.toggle('qw-error',!error.hidden);}
  scheduleRecovery(dirty,model);
 }
 function renderChoices(){
  const list=d.querySelector('[data-bank-choice-preview]');if(!list)return;
  const source=JSON.stringify(task.choices||[]);if(list.qwSource===source)return;
  list.qwSource=source;list.innerHTML=(task.choices||[]).map(c=>'<li>'+qwPrintFieldHTML(c)+'</li>').join('');
  list.hidden=!list.querySelector('math');
 }
 function preview(){
  if(transaction.view.mode!=='preview')return;
  const key=transaction.view.tab,area=d.querySelector('[data-bank-render="'+key+'"]');
  try{
   area.innerHTML=key==='prompt'?
    (work?qwTaskPreview(task,taskIndex(),'worksheet',false,null,true,permanentNumber(),examContext()):qwStudyTask(task,null,null,permanentNumber(),false,examContext(),true)):
    qwPublishedFieldHTML(task,key);
   if(key==='prompt')qwRefreshLiveGraphText(area);
  }catch(e){area.textContent='Предпросмотр: '+e.message;}
 }
 function saveWorking(){
  if(!work||!transaction)return;
  const fingerprint=JSON.stringify(task);
  if(fingerprint===transaction.workSource)return;
  transaction.workSource=fingerprint;
  const current=qwCurrent();
  if(!current||current.id!==work.id)return;
  let next={...task};
  for(const key of ['part','points','answerStyle','boxes','solutionVisible','solutionHeight','solutionStyle','pageBreak'])next[key]=current[key];
  try{next=qwValidate({...qwProject(),tasks:[next]}).tasks[0];transaction.workInvalid=false;showError('');}
  catch(error){transaction.workInvalid=true;showError(error.message);return;}
  if(JSON.stringify(current)===JSON.stringify(next))return;
  if(!transaction.recorded){qwRemember();transaction.recorded=true;}
  qwDoc.tasks[qwDoc.tasks.indexOf(current)]=next;
  qwPersist();qwPreviewSelected();
  const toolbar=d.closest('#qo-work-root').querySelector('.qw-center-head');
  toolbar.querySelector('[data-qw-action="undo"]').disabled=!qwUndo.length;
  toolbar.querySelector('[data-qw-action="redo"]').disabled=!qwRedo.length;
 }
 const fieldInput=key=>d.querySelector('[data-bank-task-field="'+key+'"]');
 const historyFor=input=>transaction.history[input.dataset.bankTaskField];
 function updateHistoryButtons(){
  const history=historyFor(fieldInput(transaction.view.tab));
  d.querySelector('[data-bank-format="undo"]').disabled=!history.undo.length&&!transaction.pictures.undo.length;
  d.querySelector('[data-bank-format="redo"]').disabled=!history.redo.length&&!transaction.pictures.redo.length;
 }
 function selectSection(key,focus=false,internal=false){
  if(saving&&!internal||imagePending)return;
  if(inkHost?.busy?.())return;
  // Keep the live notebook mounted while editing other fields. No implicit writes or discard on tab changes.
  if(key!=='comment'&&inkHost&&work){if(inkHost.dirty?.()&&!confirm('Отменить несохранённые изменения решения?'))return;inkHost.close();inkHost=null;}
  const view=transaction.view,scroller=d.querySelector('.qw-edit-scroll');
  view.offsets??={};if(view.tab!==key)view.offsets[view.tab]=scroller.scrollTop;
  transaction.view.tab=key;
  for(const btn of tabsList){
   const selected=btn.dataset.bankTab===key;
   btn.setAttribute('aria-selected',String(selected));btn.tabIndex=selected?0:-1;
   if(selected&&focus)btn.focus();
  }
  renderEditor();scroller.scrollTop=view.offsets[key]??0;
  if(isInkTab(key)&&!inkHost)void openInlineInk();
  else if(key==='comment'&&!work&&inkHost&&!internal)void checkInlineSource().catch(e=>showError(e.message));
 }
 function updateFigurePlacement(surface){
  const picture=task.publishing?.figure,position=qwFigurePosition(task,work?qwDoc.printSettings:null);
  const wide=position==='below'||position==='auto'&&(picture?picture.width>46:task.figureWidth>300);
  const figure=d.querySelector('[data-bank-live-figure]');
  figure.toggleAttribute('data-wide',wide||!!surface.querySelector('table'));
  figure.dataset.align=picture?.align||'center';
  figure.dataset.position=position;
  figure.style.setProperty('--qw-editor-figure-gap',(picture?.gapMm??2)+'mm');
  figure.parentElement.style.setProperty('--qw-editor-figure-width',picture?'min('+picture.width+'%,'+picture.maxMm+'mm)':Math.min(task.figureWidth,470)+'px');
 }
 function updatePlacementNote(){
  const note=d.querySelector('[data-placement-note]');
  let actual;
  if(transaction.view.mode==='publish'&&publishFrame.dataset.ready){
   actual=publishFrame.contentDocument.querySelector('.qw-print-page figure')?.dataset.printPosition;
  }else if(transaction.view.mode==='visual'&&transaction.view.tab==='prompt'&&task.figure!=='none'){
   const graphic=d.querySelector('[data-bank-live-figure]').getBoundingClientRect();
   const text=live('prompt').getBoundingClientRect();
   actual=graphic.right<=text.left+1?'left':graphic.left>=text.right-1?'right':'below';
  }
  const message=qwPlacementNote(task,actual);
  if(note.textContent!==message)note.textContent=message;
  note.hidden=!message||transaction.view.mode!=='publish';
 }
 function renderEditor(){
  const {tab,mode}=transaction.view,show=mode==='preview',publish=mode==='publish';
  compactInkShell(isInkTab(tab));
  layout.classList.toggle('qw-ink-focus',!work&&tab==='comment');
  top.querySelector('.qw-dock-controls')?.toggleAttribute('hidden',!work&&tab==='comment');
  if(isInkTab(tab)){
   publishingPane.hidden=true;d.querySelector('.qw-bank-edit-commandbar').hidden=true;d.querySelector('.qw-edit-scroll').hidden=true;
   sourceButton.hidden=previewButton.hidden=true;top.querySelector('.qw-zoom').hidden=true;inkMount.hidden=false;return;
  }
  if(inkMount)inkMount.hidden=true;sourceButton.hidden=previewButton.hidden=false;top.querySelector('.qw-zoom').hidden=false;
  renderMatching?.();

  publishToggle.setAttribute('aria-pressed',String(publish));
  publishingPane.hidden=!publish;
  d.querySelector('.qw-bank-edit-commandbar').hidden=publish;
  sourceButton.disabled=previewButton.disabled=publish;
  previewButton.dataset.bankPreviewToggle=tab;
  previewButton.innerHTML=qoWorkIcon(publish?'eye-off':'eye')+'<span>'+(publish?'Редактировать':work?'Лист задания':'Предпросмотр')+'</span>';
  previewButton.disabled=false;
  previewButton.setAttribute('aria-pressed',String(publish));d.querySelector('.qw-edit-scroll').hidden=publish;
  sourceButton.setAttribute('aria-pressed',String(mode==='source'));
  sourceButton.textContent=mode==='source'?'Визуальный режим':'Исходный текст';
  d.querySelector('.qw-bank-rich-tools').hidden=show;
  d.querySelectorAll('[data-bank-template]').forEach(el=>{el.hidden=el.dataset.bankTemplate!==tab;});
  for(const pane of editors){
   const key=pane.dataset.bankRich;
   pane.hidden=publish||key!==tab;
   const input=fieldInput(key),surface=live(key);
   input.hidden=mode!=='source';surface.hidden=mode!=='visual';
   if(mode==='visual'&&key===tab&&surface.qwRenderedSource!==input.value)mountLive(surface,input);
   surface.toggleAttribute('data-empty',!input.value.trim());
   pane.querySelector('[data-bank-render]').hidden=!show;
  }
  d.querySelector('[data-bank-choices-wrap]').hidden=show||task.type!=='choice';
  if(task.type==='choice')renderChoices();
  const graphic=d.querySelector('[data-bank-live-figure]');
  graphic.hidden=mode!=='visual'||tab!=='prompt'||task.figure==='none';
  if(graphic.hidden)graphic.replaceChildren();
  else{
   updateFigurePlacement(live(tab));
   graphic.innerHTML=qwStudyFigureHTML(task);qwRefreshLiveGraphText(graphic);
  }
  illustrations.render();updateEditorExamHeading();updateHistoryButtons();preview();updateEducationSelection();
  if(work||publish)syncPublishing();
  rezoom();
  if(publish){if(transaction.view.orientation)orientation.value=transaction.view.orientation;refreshPublishing();}
 }
 function historyStep(input,redo,surface=null){
  const history=historyFor(input);
  const from=redo?history.redo:history.undo,to=redo?history.undo:history.redo;
  const pictures=transaction.pictures,images=redo?pictures.redo:pictures.undo;
  if(images.length&&(!from.length||images.at(-1).order>from.at(-1).order)){
   const step=images.at(-1),state=redo?step.after:step.before;
   const ids=new Set(state.illustrations.filter(a=>a.part==='matching').map(a=>a.id));
   if(task.matching&&[...task.matching.left,...task.matching.right].some(r=>r.figure&&!ids.has(r.figure))){showError('Сначала снимите ссылку на рисунок в соответствии');return;}
   images.pop();(redo?pictures.undo:pictures.redo).push({...step,order:performance.now()});
   transaction.view.tab=step.key;illustrations.restore(state);selectSection(step.key);
   (d.querySelector('[data-bank-rich]:not([hidden]) [data-edit-figure].is-selected')||live(step.key)).focus({preventScroll:true});return;
  }
  if(!from.length)return;
  to.push({...currentSnapshot(input,surface),order:performance.now()});
  const restored=from.pop();
  input.value=restored.value;illustrations.restoreAnchors(restored.anchors);
  if(surface){mountLive(surface,input);illustrations.render();qwLiveRestore(surface,restored.bookmark);}
  else{input.focus();input.setSelectionRange(restored.start,restored.end);}
  history.current=restored;history.before=null;
  collect();updateHistoryButtons();preview();
 }
 function visualFormat(kind,argument){
  const input=fieldInput(transaction.view.tab),surface=live(transaction.view.tab);
  const history=historyFor(input);
  qwLiveRestore(surface,qwLiveBookmark(surface)||bookmarks.get(surface));
  if(kind==='undo'||kind==='redo'){historyStep(input,kind==='redo',surface);return;}
  const commands={bold:'bold',italic:'italic',underline:'underline',strike:'strikeThrough',clear:'removeFormat',sup:'superscript',sub:'subscript',
   list:'insertUnorderedList',numbered:'insertOrderedList'};
  const align={left:'justifyLeft',center:'justifyCenter',right:'justifyRight',justify:'justifyFull'};
  const templates={math:null,fraction:'frac',power:'sup',root:'sqrt',rootfrac:'sqrt',index:'sub',vector:'vec',greek:null,cases:'cases'};
  if(Object.hasOwn(templates,kind)){
   const selected=window.getSelection().toString().trim();
   openEquation(surface,selected,kind==='cases');
   const tool=templates[kind];
   if(tool){
    const input=equationDialog.querySelector('[data-eq-build] input');
    input?.select();
    equationDialog.querySelector('[data-eq-tool="'+tool+'"]').click();
    if(kind==='rootfrac')equationDialog.querySelector('[data-eq-tool=frac]').click();
   }
   return;
  }
  const originalHTML=surface.innerHTML;
  history.before=currentSnapshot(input,surface);
  if(kind==='clear'&&d.querySelector('[data-editor-scope]').value==='document'){changeDocText('');history.before=null;return;}
  if(commands[kind])document.execCommand(commands[kind],false,null);
  else if(kind==='align'&&align[argument])document.execCommand(align[argument],false,null);
  else if(kind==='heading'||kind==='quote')document.execCommand('formatBlock',false,kind==='quote'?'blockquote':'h'+(2+Number(argument)));
  else if(kind==='callout'||kind==='rule'||kind==='table'){
   const range=qwLiveRange(surface),selected=range&&!range.collapsed?qwLiveSource(range.cloneContents()):'';
   const snippet=qwBankMarkup(selected,0,selected.length,kind,argument);
   if(snippet){
    const block=qwLiveInsertBlock(surface,qwLiveHTML(snippet.text));
    if(kind==='table'&&block){
     const cell=block.querySelector('td');if(cell){const cursor=document.createRange();cursor.selectNodeContents(cell);window.getSelection().removeAllRanges();window.getSelection().addRange(cursor);}
    }
   }
  }
  else if(kind==='symbol'||kind==='blank'){
   const range=qwLiveRange(surface);
   if(range){
    const template=document.createElement('template');
    if(kind==='blank')template.innerHTML=qwLiveHTML('[[blank:4]]');
    const insert=kind==='symbol'?document.createTextNode(argument):template.content.querySelector('[data-qw-live-atom]');
    range.deleteContents();range.insertNode(insert);range.setStartAfter(insert);range.collapse(true);
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
   }
  }
  else {
   const snippet=qwBankMarkup('',0,0,kind,argument);
   if(snippet)document.execCommand('insertHTML',false,qwLiveHTML(snippet.text)+'<p><br></p>');
  }
  if(history.before&&surface.innerHTML!==originalHTML)commitLive(surface);
  history.before=null;
 }
 function format(kind,argument){
  const input=fieldInput(transaction.view.tab);
  if(formula||transaction.view.mode==='preview'||saving)return;
  const scope=d.querySelector('[data-editor-scope]').value;
  if(scope==='paragraph'&&['bold','italic','underline','strike','align'].includes(kind)){
   const current=appearance().style;
   if(kind==='align')changeTextStyle('align',argument,scope);
   else if(kind==='bold'||kind==='italic'){const key=kind==='bold'?'weight':'slant';changeTextStyle(key,current[key]===kind?'normal':kind,scope);}
   else{const line=kind==='underline'?'underline':'line-through';const lines=['underline','line-through'].filter(k=>!!current.decoration?.includes(k)!==(k===line));changeTextStyle('decoration',lines.join('-')||'none',scope);}
   return;
  }
  if(scope==='document'||scope==='task'){
   if(kind==='clear'){changeDocText('');return;}
   const defaults=scope==='document'&&work?qwDoc.printSettings?.text:authorStyle();
   if(kind==='align'){changeDocText('align',argument);return;}
   if(kind==='bold'||kind==='italic'){
    const key=kind==='bold'?'weight':'slant';changeDocText(key,defaults?.[key]===kind?'normal':kind);return;
   }
   if(kind==='underline'||kind==='strike'){
    const line=kind==='underline'?'underline':'line-through',existing=defaults?.decoration||'';
    const active=['underline','line-through'].filter(decoration=>existing.includes(decoration)!==(decoration===line));
    changeDocText('decoration',active.length?active.join('-'):undefined);return;
   }
  }
  if(transaction.view.mode==='visual'){visualFormat(kind,argument);return;}
  if(kind==='undo'||kind==='redo'){historyStep(input,kind==='redo');return;}
  const before=qwBankTextState(input);
  const change=qwBankMarkup(before.value,before.start,before.end,kind,argument);
  if(!change)return;
  if(before.value.length-change.end+change.start+change.text.length>input.maxLength){
   showError('Форматирование превышает допустимую длину поля');return;
  }
  historyFor(input).before=before;
  input.setRangeText(change.text,change.start,change.end,'end');input.focus();
  if(change.select)input.setSelectionRange(change.start+change.select[0],change.start+change.select[1]);
  input.dispatchEvent(new Event('input',{bubbles:true}));
  showError('');
 }
 for(const surface of d.querySelectorAll('[data-bank-live]')){
  const input=fieldInput(surface.dataset.bankLive);
  surface.addEventListener('pointerup',()=>rememberLive(surface));
  surface.addEventListener('keyup',()=>rememberLive(surface));
  surface.addEventListener('compositionstart',()=>{composing=true;historyFor(input).before=currentSnapshot(input,surface);});
  surface.addEventListener('compositionend',()=>{composing=false;commitLive(surface);});
  surface.addEventListener('beforeinput',event=>{
   if(event.inputType==='historyUndo'||event.inputType==='historyRedo'){
    if(event.cancelable){event.preventDefault();historyStep(input,event.inputType==='historyRedo',surface);}
   }else if(!composing)historyFor(input).before=currentSnapshot(input,surface);
  });
  surface.addEventListener('input',event=>{if(!composing&&!event.isComposing)commitLive(surface);});
  surface.addEventListener('paste',event=>{
   event.preventDefault();
   const source=event.clipboardData.getData('application/x-quantum-task-markdown');
   historyFor(input).before=currentSnapshot(input,surface);
   if(source&&source.length<=input.maxLength)document.execCommand('insertHTML',false,qwLiveHTML(source));
   else document.execCommand('insertText',false,event.clipboardData.getData('text/plain').slice(0,input.maxLength));
  });
  surface.addEventListener('drop',event=>{
   event.preventDefault();
   const range=document.caretRangeFromPoint(event.clientX,event.clientY);
   if(!range||!surface.contains(range.startContainer))return;
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
   historyFor(input).before=currentSnapshot(input,surface);
   document.execCommand('insertText',false,event.dataTransfer.getData('text/plain').slice(0,input.maxLength));
  });
  function copy(event,cut){
   const range=qwLiveRange(surface);
   if(!range||range.collapsed)return;
   const fragment=range.cloneContents(),source=qwLiveSource(fragment);
   event.clipboardData.setData('text/plain',window.getSelection().toString());
   event.clipboardData.setData('application/x-quantum-task-markdown',source);
   event.preventDefault();
   if(cut){
    historyFor(input).before=currentSnapshot(input,surface);
    document.execCommand('delete');
   }
  }
  surface.addEventListener('copy',event=>copy(event,false));
  surface.addEventListener('cut',event=>copy(event,true));
  function editAtom(event){
   const atom=event.target.closest('[data-qw-live-atom]:not([data-qw-live-atom=blank])');
   if(!atom)return;
   event.preventDefault();
   openEquation(surface,atom.querySelector("math")?.dataset.qwMathSource||atom.dataset.qwLiveValue,atom.dataset.qwLiveAtom==='display',atom);
  }
  surface.addEventListener('dblclick',editAtom);
  surface.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target!==surface)editAtom(event);});
 }
 d.querySelector(work?'.di02-work-tools':'.qw-bank-rich-tools').addEventListener('pointerdown',()=>{
  if(transaction.view.mode==='visual')rememberLive(live(transaction.view.tab));
 });
 d.addEventListener('beforeinput',event=>{
  const history=historyFor(event.target);
  if(!history)return;
  if(event.inputType==='historyUndo'||event.inputType==='historyRedo'){
   if(event.cancelable){event.preventDefault();historyStep(event.target,event.inputType==='historyRedo');}
  }else history.before=qwBankTextState(event.target);
 });
 d.addEventListener('input',event=>{
  const input=event.target,history=historyFor(input);
  if(history){recordText(input);return;}
  if(input.matches('[data-bank-edit-field],[data-bank-task-field],[data-bank-choices]')){collect();preview();}
 });
 d.addEventListener('change',event=>{
  if(event.target.matches('[data-qw-field=position]')){
   event.stopPropagation();
   transaction.recorded=false;
   qwUsePublishing(task,task.publishing||{},event.target.value);
   saveWorking();renderEditor();return;
  }
  if(event.target.matches('[data-editor-scope]')){syncTextControls();return;}
  if(event.target.matches('[data-editor-style]')){
   if(event.target.value!=='')changeTextStyle(event.target.dataset.editorStyle,event.target.value,d.querySelector('[data-editor-scope]').value);
   return;
  }
  if(event.target.matches('[data-callout-setting]')){changeCallout(event.target);return;}
  const select=event.target.closest('[data-bank-format-select]');
  if(select&&select.value){
   format(select.dataset.bankFormatSelect==='formula'?select.value:select.dataset.bankFormatSelect,select.value);
   select.value='';return;
  }
  if(['type','figure'].includes(event.target.dataset.bankTaskField)){
   if(event.target.dataset.bankTaskField==='type'&&fieldInput('figure').value==='none'&&['graph','diagram'].includes(event.target.value)){
    fieldInput('figure').value=event.target.value;
   }
   collect();renderEditor();return;
  }
  if(event.target.matches('[data-bank-edit-field],[data-bank-task-field],[data-bank-choices]')){collect();preview();}
 });
 d.addEventListener('click',event=>{
  const yearButton=event.target.closest('.qw-exam-years-editor button');
  if(yearButton){
   try{
    const old=bankExamYears(draft.examYears);
    if(yearButton.hasAttribute('data-exam-year-clear'))draft.examYears=[];
    else if(yearButton.hasAttribute('data-exam-year-remove'))draft.examYears=old.filter(y=>y!==Number(yearButton.dataset.examYearRemove));
    else{
     const input=d.querySelector('[data-exam-year-input]'),years=qwParseYearInput(yearButton.dataset.examYearQuick||input.value);
     if(!years.length)throw Error('Введите год');
     draft.examYears=bankChangeExamYears(draft,'add',years);input.value='';
    }
    renderExamYears();showError('');
   }catch(e){showError(e.message);}
   return;
  }
  const context=event.target.closest('[data-editor-context]');
  if(context){
   const key=context.dataset.editorContext;
   if(key==='highlight')changeTextStyle(key,d.querySelector('[data-editor-style=highlight]').value,'selection');
   else format(key);
   return;
  }
  const tab=event.target.closest('[data-bank-tab]');
  if(tab){if(formula)focusFormula();else{if(transaction.view.mode==='publish')transaction.view.mode=transaction.view.beforePublishing;selectSection(tab.dataset.bankTab);
   if(transaction.view.mode==='visual'&&tab.dataset.bankTab!=='comment')live(tab.dataset.bankTab).focus({preventScroll:true});
  }return;}
  if(event.target.closest('[data-bank-publish-toggle]')){
   if(formula){focusFormula();return;}
   collect();const view=transaction.view;
   if(view.mode==='publish')view.mode=view.beforePublishing;
   else{view.beforePublishing=view.mode;view.mode='publish';}
   renderEditor();return;
  }
  if(event.target.closest('[data-bank-move-title]')&&!moveTitle.disabled){
   const input=fieldInput('prompt'),heading=input.value.match(/^\s*#{1,4}\s+([^\n]+)(?:\n|$)/);
   if(!heading||heading[1].trim().length>120){showError('Название задания: до 120 символов');return;}
   const before=qwBankTextState(input);catalogName.value=heading[1].trim();input.value=input.value.slice(heading[0].length).trimStart();
   recordText(input,before);renderEditor();return;
  }
  const action=event.target.closest('[data-bank-format]');
  if(action){format(action.dataset.bankFormat);return;}
  if(event.target.closest('[data-bank-source]')){
   if(formula){focusFormula();return;}
   transaction.view.mode=transaction.view.mode==='source'?'visual':'source';renderEditor();
  }
 });
 d.addEventListener('keydown',event=>{
  const tab=event.target.closest('[data-bank-tab]');
  if(!formula&&tab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
   event.preventDefault();
   const index=tabsList.indexOf(tab),last=tabsList.length-1;
   const next=event.key==='Home'?0:event.key==='End'?last:(index+(event.key==='ArrowLeft'?last:1))%tabsList.length;
   selectSection(tabsList[next].dataset.bankTab,true);return;
  }
  if(!(event.ctrlKey||event.metaKey)||event.altKey||event.isComposing)return;
  if(event.code==='KeyS'){event.preventDefault();if(work){if(formula)focusFormula();else void qwSaveFile();}else save.click();return;}
  if(!event.target.closest('.qw-bank-rich-editor textarea[data-bank-task-field],[data-bank-live],.qw-bank-rich-tools,.di02-work-tools,[data-edit-gallery],[data-ill-action],[data-edit-figure],[data-picture-list]'))return;
  const commands={KeyB:'bold',KeyI:'italic',KeyU:'underline',KeyZ:event.shiftKey?'redo':'undo',KeyY:'redo'};
  if(commands[event.code]){event.preventDefault();format(commands[event.code]);}
 });
 renderMatching=qwBindMatching(d.querySelector('[data-match-editor]'),task,()=>{
  fieldInput('answer').value=task.answer;delete live('answer').qwRenderedSource;if(work&&transaction)transaction.recorded=false;saveWorking();renderEditor();
 },showError,()=>!transaction||transaction.view.tab==='prompt'&&['visual','source'].includes(transaction.view.mode),matchEquation);
 function pictureAnchor(event){
  const key=transaction.view.tab,surface=live(key),input=fieldInput(key);
  if(!input.value.trim())return {index:0};
  if(transaction.view.mode==='source'){
   const prefix=input.value.slice(0,input.selectionStart),template=document.createElement('template');
   template.innerHTML=qwRichMarkdownHTML(prefix);return {index:template.content.childNodes.length};
  }
  const range=(event?.type==='drop'&&document.caretRangeFromPoint(event.clientX,event.clientY))||qwLiveRange(surface);
  const blocks=[...surface.childNodes].filter(qwPictureTextBlock);
  if(!range||!surface.contains(range.startContainer))return {index:blocks.length};
  if(range.startContainer===surface)return {index:[...surface.childNodes].slice(0,range.startOffset).filter(qwPictureTextBlock).length};
  let block=range.startContainer;while(block.parentNode!==surface)block=block.parentNode;
  const index=[...surface.childNodes].slice(0,[...surface.childNodes].indexOf(block)).filter(qwPictureTextBlock).length;
  if(!qwPictureTextBlock(block))return {index,before:block.nextElementSibling?.querySelector('[data-edit-figure]')?.dataset.editFigure};
  const left=document.createRange(),right=document.createRange();
  left.selectNodeContents(block);right.selectNodeContents(block);
  left.setEnd(range.startContainer,range.startOffset);right.setStart(range.startContainer,range.startOffset);
  const has=r=>r.toString().trim()||r.cloneContents().querySelector('math,table,hr,[data-qw-live-atom]');
  if(!has(left))return {index};
  if(!has(right)||!block.matches?.('p,h1,h2,h3,h4,h5,h6,div')||block.querySelector('table,ul,ol,aside'))return {index:index+1};
  // Defer a paragraph split until the file has decoded. Cancellation leaves the source untouched.
  const box=document.createElement('div');box.qwSourceBlocks=new WeakMap();
  for(const node of blocks){
   if(node===block){for(const r of [left,right]){const half=block.cloneNode(false);half.append(r.cloneContents());box.append(half);}}
   else{const copy=node.cloneNode(true);box.append(copy);const known=surface.qwSourceBlocks.get(node);if(known)box.qwSourceBlocks.set(copy,known);}
  }
  return {index:index+1,source:qwLiveSource(box),original:input.value};
 }
 function pictureText(key,value){
  const input=fieldInput(key);
  if(value!==undefined){input.value=value;historyFor(input).current=qwBankTextState(input);delete live(key).qwRenderedSource;}
  return input.value;
 }
 function pictureChanged(){
  fieldInput('figure').value=task.figure;renderMatching();
  if(work)transaction.recorded=false;
  saveWorking();renderEditor();
 }
 function openScience(kind,model,accept){
  collect();
  const key=transaction.view.tab,surface=live(key),input=fieldInput(key);
  const mark=qwLiveBookmark(surface)||bookmarks.get(surface),offset=scroll.scrollTop;
  const start=input.selectionStart,end=input.selectionEnd;
  const parentDirty=!!d.qwDirty();
  // Keep the actual parent and its history mounted under the drawing workspace.
  if(!work)d.id='qw-parent-task';
  const resume=()=>{
   if(!d.isConnected||!active())return;
   if(!work)d.id='qw-dialog';
   if(transaction.view.mode==='source'){
    input.focus({preventScroll:true});input.setSelectionRange(start,end);
   }else if(transaction.view.mode==='visual'&&mark)qwLiveRestore(surface,mark);
   scroll.scrollTop=offset;
  };
  const number=work?taskIndex()+1:permanentNumber(),sourceLabel=(work?'Работа · задание ':'Банк · задание ')+(number?'№ '+(work?number:String(number).padStart(5,'0')):'без номера'),tabLabel=tabsList.find(el=>el.dataset.bankTab===key)?.textContent||'Задание';
  qwVisualEditor(kind,{[kind]:model,viewOrigin:{sourceLabel,tabLabel}},(_,validated)=>{
   if(!active()||!d.isConnected)return false;
   accept(validated);collect();return resume;
  },resume,()=>parentDirty);
 }
 illustrations=qwBindIllustrations(d.querySelector('[data-ill-editor]'),task,{
  tab:()=>transaction.view.tab,mode:()=>transaction.view.mode,anchor:pictureAnchor,text:pictureText,changed:pictureChanged,openScience,onError:showError,
  pending(value){if(value&&(saving||imagePending))return false;imagePending=value;if(save)save.disabled=value;return true;},
  remember(key,before,after){
   const history=transaction.pictures;
   history.undo.push({key,before,after,order:performance.now()});if(history.undo.length>30)history.undo.shift();
   history.redo.length=0;for(const h of Object.values(transaction.history))h.redo.length=0;
  }
 });
 d.querySelectorAll('[data-bank-visual]').forEach(button=>button.onclick=()=>{
  if(formula){focusFormula();return;}
  if(saving||imagePending)return;
  collect();illustrations.run(button.dataset.bankVisual);
 });
 collect();
 transaction??={initialDraft:JSON.stringify(draft),stored,view:{tab:initialTab,mode:'visual',previousMode:'visual'},
  history:Object.fromEntries(QW_BANK_SECTIONS.map(([key])=>[key,{undo:[],redo:[],before:null,current:qwBankTextState(fieldInput(key))}]))};
 transaction.pictures??={undo:[],redo:[]};
 if(work)transaction.workSource=JSON.stringify(task);
 else collect();
 d.qwDirty=()=>{collect();return !!recovery||!!inkHost?.dirty?.()||tags.pending||transaction.workInvalid||work&&!!qwStorageError||(formula&&equationDialog?.querySelector('textarea').value!==formula.initial)||!work&&JSON.stringify(draft)!==transaction.initialDraft;};
 d.qwBusy=()=>saving||imagePending||!!inkHost?.busy?.();
 d.qwCanLeave=()=>{if(d.qwBusy())return false;if(!d.qwDirty())return true;if(!work&&inkHost?.dirty?.()){if(recoveryAck!==recoverySeq||!recoveryToken||recoveryError){showError('Черновик ещё не записан. Сохраните задание или используйте «К списку» для явной отмены.');return false;}return confirm('Закрыть редактор? Защищённый черновик останется для восстановления.');}return confirm('Отменить несохранённые изменения задания?');};
 const scroll=d.querySelector('.qw-edit-scroll'),sheetView=publishFrame.parentElement;
 const zoom=work?qwWorkZoom:(transaction.view.zoom??={percent:100,fit:''});
 rezoom=qwBindZoom(top.querySelector('.qw-zoom'),zoom,[scroll,sheetView],()=>{
  if(transaction.view.mode==='publish')return qwFrameZoomGeometry(publishFrame);
  const width=Math.max(160,Math.min(820,scroll.clientWidth-32));
  scroll.style.setProperty('--qw-editor-width',width+'px');
  return {view:scroll,width:width+32,height:Math.max(120,editors.find(surface=>!surface.hidden)?.offsetHeight||0)+32};
 },scale=>{scroll.style.setProperty('--qw-edit-scale',scale);publishFrame.style.zoom=scale;updatePlacementNote();});
 contextBar.addEventListener('pointerdown',event=>event.preventDefault());
 const toolsBar=d.querySelector('.qw-editor-text-tools');
 toolsBar.addEventListener('pointerdown',()=>rememberLive(live(transaction.view.tab)));
 const sizeControl=toolsBar.querySelector('[data-editor-style=size]');
 sizeControl.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();sizeControl.blur();}});
 qwBindLibrary(toolsBar.querySelector('.qw-author-library'),qwReadAuthorStyles,qwWriteAuthorStyles,()=>{
  const {style,mixed}=appearance();if(mixed.size)throw Error('Для образца выберите текст с единым оформлением');
  return qwTextStyle({version:1,...Object.fromEntries(Object.entries(style).filter(([key,value])=>Object.hasOwn(QW_TEXT_RULES,key)&&value!==undefined))});
 },applyAuthorStyle);
 const caretEvents=new AbortController();
 document.addEventListener('selectionchange',updateEducationSelection,{signal:caretEvents.signal});
 scroll.addEventListener('scroll',updateEducationSelection,{signal:caretEvents.signal});
 const detach=new MutationObserver(()=>{
  if(!d.isConnected){caretEvents.abort();detach.disconnect();}
 });
 detach.observe(document.getElementById('app'),{childList:true,subtree:true});
 scroll.addEventListener('click',event=>{
  if(!event.target.matches('[data-bank-rich]')||transaction.view.mode!=='visual')return;
  const input=live(transaction.view.tab);
  if(fieldInput(transaction.view.tab).value)qwLiveRestore(input,bookmarks.get(input));else qwFocusCondition(input);
 });
 selectSection(transaction.view.tab);syncTextControls();
 d.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const popup=d.querySelector(':popover-open'),menu=d.querySelector('.qw-editor-popover[open],.qw-author-library[open]');
  if(!popup&&!menu)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(popup){
   const invoker=popup.id&&[...d.querySelectorAll('[aria-controls]')].find(x=>x.getAttribute('aria-controls')===popup.id);
   popup.hidePopover();invoker?.focus({preventScroll:true});
  }else{menu.open=false;menu.querySelector('summary')?.focus();}
 },true);
 if(creating&&!task.prompt&&transaction.view.mode==='visual'){
  requestAnimationFrame(()=>{if(d.isConnected&&!live('prompt').hidden)qwFocusCondition(live('prompt'));});
 }
 if(work){
  const updateOriginal=d.closest('#qo-work-root').querySelector('[data-work-update-original]');
  if(updateOriginal){
   const opening=task.source.textBase&&task.source.createdAt?null:structuredClone(task);
   updateOriginal.onclick=async()=>{
    if(saving||imagePending||formula)return;
    collect();if(transaction.workInvalid||tags.pending){showError('Завершите редактирование полей задания.');return;}
    const current=qwCurrent(),sameEditor=()=>d.isConnected&&qwCurrent()===current;
    if(!current||current.id!==work.id)return;
    saving=true;updateOriginal.disabled=true;layout.inert=true;top.inert=true;showError('');
    try{
     const source=current.source,base=source.textBase||await qwBankTextBase(opening);
     const wanted=await qwBankTextBase(current);
     const changes=QW_BANK_SECTIONS.filter(([key])=>wanted[key]!==base[key]);
     if(!changes.length){status(source.textBase?'Текст документа не содержит новых правок.':'Для этой копии доступны правки текущего сеанса редактирования.');return;}
     const repo=await qwBankOpen(),record=await repo.getTask(source.id);
     if(!record||record.bankNumber!==source.number||(source.createdAt?source.createdAt!==record.createdAt:!qwSameBankContent(opening,record.task)))
      throw Error('Оригинал отсутствует или связь с ним не подтверждена.');
     const fresh=await qwBankTextBase(record.task);
     for(const [key,title] of changes){
      if(fresh[key]!==base[key]&&fresh[key]!==wanted[key])throw Error('В банке уже изменён раздел «'+title+'». Откройте оригинал для сверки.');
      if(key==='answer'&&(record.task.type==='matching'||current.type==='matching'))throw Error('Ответ для соответствий меняется вместе с таблицей. Откройте оригинал в банке.');
     }
     if(!sameEditor()||!confirm('Обновить оригинал № '+String(source.number).padStart(5,'0')+' в банке?\n\n'+changes.map(([,title])=>title).join(', ')))return;
     if(!qwPersist())throw Error('Черновик документа не записан. Банк не обновлён.');
     if(qoNativeDesktop)await globalThis.qoDraftStorage.flush();
     if(!sameEditor())return;
     if(changes.some(([key])=>fresh[key]!==wanted[key])){
      for(const [key] of changes)record.task[key]=current[key];
      await repo.updateTask(record.id,record,record.revision);
     }
     if(!sameEditor())return;
     // Unedited sections retain their original common ancestor, including concurrent bank edits.
     task.source.textBase=current.source.textBase={...base,...Object.fromEntries(changes.map(([key])=>[key,wanted[key]]))};
     task.source.createdAt=current.source.createdAt=record.createdAt;
     if(!qwPersist())throw Error('Банк обновлён. Не удалось записать сведения об обновлении в документ.');
     if(qoNativeDesktop)await globalThis.qoDraftStorage.flush();
     status('Текст сохранён в оригинале и документе.');
    }catch(error){showError(error.message||String(error));}
    finally{saving=false;updateOriginal.disabled=false;layout.inert=false;top.inert=false;}
   };
  }
  d.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||e.defaultPrevented)return;
   if(formula){e.stopPropagation();e.preventDefault();finishEquation(false);}
   else if(qwBankWorkReturn===qwDoc.id){e.preventDefault();route('bank');}
  });
  return;
 }
 const back=async(event)=>{
  if(event?.detail>1&&d.qwVisualExitAt&&performance.now()-d.qwVisualExitAt<500)return;
  const child=[...d.querySelectorAll('.qw-visual-dialog[open]')].at(-1);
  if(child?.qwRequestClose){child.qwRequestClose();return;}
  if(d.qwBusy())return;
  if((d.qwDirty()||recoveryToken)&&!confirm('Отменить несохранённые изменения задания и удалить защищённый черновик?'))return;
  saving=true;layout.inert=true;top.inert=true;
  try{await pauseRecovery();await removeRecovery();inkHost?.close();d.close();if(active())void qwBank(returnView);}
  catch(e){recoveryPaused=false;recoveryNotice('Черновик не удалён: '+e.message,true);showError(e.message);}
  finally{saving=false;layout.inert=false;top.inert=false;}
 };
 d.addEventListener('cancel',event=>{if(event.target!==d)return;event.preventDefault();back();});
 d.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented){event.preventDefault();if(formula)finishEquation(false);else back();}});
 d.querySelector('[data-qw-close]').onclick=back;
 d.querySelector('[data-qw-action="bank-edit-back"]').onclick=back;
 async function checkInlineSource(){
  if(!inkHost?.refreshSource)return;
  const ready=await inkHost.refreshSource();
  // The Ink toolbar owns the actionable review state, not a blocking alert
  // on the parent task editor. All changes remain in the mounted session.
  if(ready)showError('');
  return ready;
 }
 async function openInlineInk(){
  if(saving||imagePending||!d.isConnected||inkHost)return;
  saving=true;if(save)save.disabled=true;layout.inert=true;top.inert=true;
  try{
   if(work){
    const ref=task.source;await qwBankOpen();
    if(ref?.kind!=='bank'||!ref.createdAt){inkMount.textContent='Чтобы написать и сохранить решение, сначала добавьте это задание в банк.';return;}
    const row=await qwBankRepository.getTask(ref.id);
    if(!row||row.createdAt!==ref.createdAt||row.bankNumber!==ref.number)throw Error('Оригинал задания не найден или изменился');
    if(await InkContract.digest(InkContract.condition({...task,id:row.task.id}))!==await InkContract.digest(InkContract.condition(row.task)))throw Error('Условие в работе отличается от оригинала банка. Сначала сохраните изменения в оригинале.');
    inkMount.replaceChildren();inkHost=await qwOpenInk({id:ref.id,mount:inkMount,onClose:()=>{inkHost=null;}});return;
   }
   if(!tags.commit())throw Error('Исправьте тематические теги');collect();if(!task.prompt.trim())throw Error('Сначала заполните условие задания');
   if(draft.year&&!/^(19|20)\d{2}$/.test(draft.year))throw Error('Введите год из четырёх цифр');
   if(draft.slot&&!/^([1-9]|[1-3]\d|40)$/.test(draft.slot))throw Error('Номер задания: от 1 до 40');
   const candidate=qwBankNormalize({...draft,id:creating?draft.id:id,task});await qwBankOpen();
   if(!inkSession){
    const currentBank=await qwBankRepository.currentInkIdentity();if(!recoveryBaseBank)recoveryBaseBank=currentBank;
    if(creating)inkSession={bank:currentBank||recovery?.inkDraft.record.bankId||bankIdentity(),task:{id:draft.id,number:0,born:recovery?.inkDraft.record.born||new Date().toISOString(),revision:0,generation:recovery?.inkDraft.record.generation||bankIdentity(),task:candidate.task},ink:null,resources:[]};
    else{
     inkSession=await qwBankRepository.readInk(id,{binaryResources:!!qwBankRepository.compactRecovery});
     if(inkSession.task.revision!==stored.revision)throw Error('Задание изменено в другом окне. Сохранение отменено.');
     if(recovery&&!inkSession.ink){inkSession.bank=currentBank||recovery.inkDraft.record.bankId;inkSession.task.generation=recovery.inkDraft.record.generation;}
    }
    if(recovery){if((inkSession.ink?.sha256||null)!==recovery.inkDraft.previousHash)throw Error('Базовая редакция решения изменилась. Черновик сохранён отдельно.');inkSession.recovery=recovery.inkDraft;}
   }
   if(!d.isConnected||transaction.view.tab!=='comment')return;
   const readDraft=()=>({...inkSession,task:{...inkSession.task,task:qwBankNormalize({...draft,id:creating?draft.id:id,task}).task}});
   inkHost=await qwOpenInk({id:creating?draft.id:id,mount:inkMount,draftSession:readDraft,requestSave:()=>save.click(),onDirtyChanged:updateEditState,onClose:()=>{inkHost=null;}});
   if(inkHost)inkHost.onConditionUpdated=()=>{if(error.textContent.includes('Условие изменилось. Обновите условие во вкладке'))showError('');};

  }catch(e){showError(e.message);inkMount.textContent=e.message;}
  finally{saving=false;if(save)save.disabled=false;layout.inert=false;top.inert=false;}
 }
 save.onclick=async()=>{
  if(inkHost?.busy?.())return;
  if(formula){focusFormula();return;}
  if(!active()||!d.isConnected||saving||imagePending)return;
  saving=true;save.disabled=true;layout.inert=true;top.inert=true;
  try{
   if(!tags.commit())throw Error('Исправьте тематические теги');
   collect();if(!task.prompt.trim())throw Error('Условие задания не может быть пустым');
   if(draft.year&&!/^(19|20)\d{2}$/.test(draft.year))throw Error('Введите год из четырёх цифр');
   if(draft.slot&&!/^([1-9]|[1-3]\d|40)$/.test(draft.slot))throw Error('Номер задания: от 1 до 40');
   const candidate=qwBankNormalize({...draft,id:creating?draft.id:id,task});
   await qwBankOpen();
   if(!active()||!d.isConnected)return;
   if(inkHost?.refreshSource){
    // Paginator must measure a visible iframe. Save from the condition tab
    // switches to the solution only when the condition differs.
    if(await inkHost.sourceHash()!==await InkContract.digest(InkContract.condition(candidate.task)))selectSection('comment',false,true);
    if(!(await inkHost.refreshSource())){
     selectSection('comment',false,true);
     throw Error('Условие изменилось. Обновите условие во вкладке «Решение» и подтвердите сверку. Изменения остаются в редакторе и ещё не записаны в банк.');
    }
   }
   await pauseRecovery();
   const inkDraft=inkHost?.collectDraft?await inkHost.collectDraft():null;
   if(recovery&&!inkDraft)throw Error('Откройте восстановленное решение перед сохранением.');
   if(inkHost&&!inkHost.collectDraft)throw Error('Редактор решения ещё загружается');
   const saved=creating?
    await qwBankRepository.createTask(candidate,{inkDraft}):
    await qwBankRepository.updateTask(id,candidate,stored.revision,{inkDraft,confirmExamReset:transaction.confirmExamReset===true||
     (stored.exam!==candidate.exam&&bankExamYears(stored.examYears).length>0&&bankExamYears(candidate.examYears).length===0&&confirm('Подтвердите сброс годов при смене экзамена'))});
   // Commit confirmed. Only the exact acknowledged checkpoint may be removed.
   let cleanupWarning='';try{await removeRecovery();}catch(e){cleanupWarning='; черновик остался: '+e.message;}
   try{await qoIllustrationCaptureRows([saved]);}catch(e){cleanupWarning+='; библиотека иллюстраций не обновлена: '+e.message;}
   recovery=null;
   inkHost?.close();inkHost=null;
   stored=saved;transaction.initialDraft=JSON.stringify(draft);
   if(!active()||!d.isConnected)return;
   // The transaction has committed, but the compatibility snapshot is
   // asynchronous. Do not close/announce a completed editor transition
   // until the catalogue snapshot has been refreshed.
   try{await qwBankSnapshotSmall();if(!active()||!d.isConnected)return;d.close();if(nextInk){await qwBankEdit(nextInk,null,{...returnFilters,__inkIndex:queueIndex+1},null,'comment');if(!document.querySelector('.qw-bank-edit-dialog[open]'))await qwBank(returnView);}else await qwBank(queue.length?returnView:{...returnView,__view:saved.id,__editedNumber:saved.bankNumber});}
   catch(e){if(d.isConnected)d.close();status('Задание сохранено. Не удалось обновить список: '+e.message,true);return;}
   status((creating?'Задание добавлено в банк':'Изменения сохранены в банке')+cleanupWarning,!!cleanupWarning);
  }catch(e){showError('Не удалось сохранить: '+e.message);recoveryPaused=false;if(inkHost?.dirty?.())scheduleRecovery(true);}
  finally{saving=false;save.disabled=false;layout.inert=false;top.inert=false;}
 };
}
let qwBankRequest=0,qwBankViewState={},qwBankWorkReturn=null;
function qwRememberBankView(){
 const catalogue=document.querySelector('#qw-dialog.qw-bank-inline');
 if(catalogue?.qwViewState)qwBankViewState=catalogue.qwViewState();
}
async function qwBank(previousFilters=page==='bank'?qwBankViewState:{}){
 if(!qwEnsureEducationMode())return;
 const bankDocument=qwDoc,bankPage=page,routeRevision=qoRouteRevision,ticket=++qwBankRequest;
 const sameWorkspace=()=>qwDoc===bankDocument&&page===bankPage&&qoRouteRevision===routeRevision&&ticket===qwBankRequest;
 let org,scope=previousFilters.__scope||"all",xs=[],facets,totalCount=0,assetMigrationError=null,recoveries=[];
 const facetKeys=['grade','topic','subtopic','year','examYear','tags'];
 try{
  await qwBankOpen();
  org=await qwBankRepository.organization();
  recoveries=await qwBankRepository.listInkRecoveries();
  const stats=await qwBankSnapshotSmall();
  totalCount=stats.count;assetMigrationError=stats.assetMigrationError;facets=await qwBankRepository.listFacets(facetKeys);
 }catch(e){
  if(!sameWorkspace())return;
  status('Банк не открыт: '+e.message,true);
  const raw=qwBankRepository.getLegacyRecovery();
  if(raw!==null){
   const recovery=qwDialog('Ошибка открытия банка',
    '<p class="qw-error">IndexedDB не подтвердила сохранность данных. Автоматического переключения нет.</p>'+
    '<p>'+qwEsc(e.message)+'</p><p>Исходный localStorage сохранён без изменений. Скачайте его перед дальнейшими действиями.</p>',
    qwButton('bank-recover-raw','Скачать старые данные','class="qw-primary"'));
   recovery.querySelector('[data-qw-action="bank-recover-raw"]').onclick=()=>
    download('QuantumOffice_старый_банк_восстановление.json',raw,'application/json');
  }
  return;
 }
 if(!sameWorkspace())return;
 const filterKeys=['olympiad','subject','grade','exam','topic','subtopic','year','examYear','part','slot','difficulty','type','origin','inkReady'];
 const advancedKeys=['year','part','slot','difficulty','type','origin'];
 const bankExams={general:'Практика',oge:'ОГЭ',ege:'ЕГЭ'};
 const bankSubjects=Object.entries(QW_SUBJECTS).filter(([key])=>!['mixed','other'].includes(key));
 const pageSize=30;
 const selected=new Map((previousFilters.__selected||[]).map(id=>[id,true]));
 const diagnostic=typeof qdBankRead==='function'?qdBankRead():[];
 let activeId=previousFilters.__view||'',pageOffset=previousFilters.__offset||0,requestSequence=0,addPending=false;
 let editedNumber=previousFilters.__editedNumber;
 let revealEdited=!!editedNumber;
 const filter=(key,title,options=[])=>'<label>'+title+'<select id="qw-bank-'+key+'">'+qwOptions([['all','Все'],...options],'all')+'</select></label>';
 const catalogue='<div class="qw-bank-catalogue di-bank-register">'+
  '<nav id="qw-bank-filters" class="qw-bank-navigation" aria-label="Категории заданий">'+
   '<div class="di-bank-index-head di-kicker">Навигация</div><button data-qo-command="command" type="button" data-bank-reset>Все задания</button><div data-bank-directory></div><details open><summary>Фильтры</summary>'+
   '<details class="qw-bank-subjects" open><summary>Предметы</summary><div>'+
    [['all','Все предметы'],...bankSubjects].map(([key,label])=>'<button data-qo-command="mode" type="button" data-bank-subject="'+key+'" aria-pressed="false">'+label+'</button>').join('')+
   '</div></details><input type="hidden" id="qw-bank-subject" value="all">'+
   filter('inkReady','Рукописное решение',[['missing','Отсутствует'],['ready','Готово'],['review','Требует сверки']])+filter('grade','Классы')+filter('exam','Экзамены',Object.entries(bankExams))+filter('examYear','Год актуальности',[['none','Без подтверждённых годов']])+
   filter('olympiad','Олимпиадная категория',[['yes','Олимпиадные'],['no','Остальные']])+qwTagControl('Тематические теги')+
   '<label>Совпадение тегов<select id="qw-bank-tag-mode"><option value="all">Все выбранные (И)</option><option value="any">Любой выбранный (ИЛИ)</option></select></label>'+filter('topic','Разделы и темы')+filter('subtopic','Подтемы')+
   '<details class="qw-bank-extra-filters"><summary>Дополнительные фильтры</summary><div class="qw-bank-extra-grid">'+
    filter('year','Год происхождения')+filter('part','Часть',[['1','Часть 1'],['2','Часть 2']])+
    filter('slot','№ задания',Array.from({length:40},(_,i)=>[String(i+1),String(i+1)]))+
    filter('difficulty','Сложность',[['basic','Базовый'],['advanced','Повышенный'],['high','Высокий']])+
    filter('type','Тип',Object.entries(QW_TYPES))+
    filter('origin','Происхождение',[['original','Авторская'],['adapted','Аналог'],['generated','С помощью ИИ']])+
   '</div></details></details></nav>'+
  '<section class="qw-bank-catalogue-results" aria-label="Список заданий">'+
   '<div class="qw-bank-selection-line"><strong class="di-bank-register-heading">Реестр</strong><output id="qw-bank-count" role="status"></output><span id="qw-bank-selected-count">Выбрано: 0</span><div class="qw-year-entry"><button data-qo-command="command" type="button" data-bank-select-page>Страница</button><button data-qo-command="command" type="button" data-bank-select-all>Все результаты</button><button data-qo-command="command" type="button" data-bank-clear-selection>Снять</button></div></div>'+
   '<div class="qw-bank-chips" data-bank-active-filters role="group" aria-label="Применённые фильтры" hidden></div><div id="qw-bank-list" class="qw-bank-catalogue-list"></div>'+
   '<nav class="qw-bank-pages" aria-label="Страницы банка"><select id="qw-bank-sort" aria-label="Порядок заданий">'+qwOptions([['forward','Прямой порядок'],['reverse','Обратный порядок']],previousFilters.__sort)+'</select><button type="button" data-bank-page="prev" aria-label="Назад" disabled>'+qoWorkIcon('arrow-left')+'</button><output id="qw-bank-page"></output><button type="button" data-bank-page="next" aria-label="Вперёд" disabled>'+qoWorkIcon('arrow-right')+'</button></nav></section>'+
  '<section class="qw-bank-catalogue-preview" aria-label="Подробный просмотр задания"><div id="qw-bank-preview"></div></section></div>';
 const zipTrial=qoNativeDesktop?qwBankRepository.archiveEnabled===true:qwBankRepository.archiveEnabled===true;
 const legacyActions=qwButton('bank-backup',zipTrial?'Создать копию старого формата':'Создать копию')+qwButton('bank-restore',zipTrial?'Восстановить старую копию':'Восстановить из копии');
 const maintenance=qwButton('bank-clean-assets','Очистить вложения')+(qoNativeDesktop?
  '<button type="button" id="qw-native-folder">Открыть папку данных</button><button type="button" id="qw-native-snapshot">Служебный снимок базы</button>':'');
 const operations='<details class="qw-bank-operations"><summary data-qo-command="command">'+qoWorkIcon('folder')+' Файлы и данные</summary><div>'+
  qwButton('bank-import','Импорт заданий')+qwButton('bank-export','Экспорт заданий')+
  qwButton('bank-copies','Резервные копии')+
  '<details class="qw-bank-maintenance"><summary data-qo-command="command">Обслуживание</summary><div>'+maintenance+'</div></details></div></details>';

 const d=qwDialog('Банк заданий',catalogue+
  '<input type="file" id="qw-bank-import-file" accept=".qwbank,application/json" hidden>'+
  '<input type="file" id="qw-bank-restore-file" accept=".qwbank,.json,application/json" hidden>'+
  (zipTrial?'<input type="file" id="qw-bank-zip-file" accept=".zip,.qbank.zip,application/zip" hidden>':''),
  '<div class="qw-bank-storage-bar"><span id="qw-bank-storage-count">'+qwBankStorageName+' · '+totalCount+'</span>'+
  '<span id="qw-bank-save-status" role="status"></span>'+qwButton('bank-cancel-backup','Отмена','hidden')+'</div>',bankPage==='bank'?true:'bank');
 d.classList.add('qw-bank-assemble-dialog');
 const toolbar=document.createElement('div');
 d.classList.add('di-workspace','di-bank');
 toolbar.className='qw-bank-toolbar di-toolbar';
 const selectedCommands='<div class="di-bank-batch" data-di-batch hidden role="group" aria-label="Действия с выбранными заданиями"><span class="di-kicker">С выборкой</span><div class="qw-bank-primary-actions" data-qo-command-group="toolbar">'+
  qwButton('bank-solve-selection','Решить выбранные','disabled')+qwButton('bank-add-selection','В работу','disabled')+qwButton('bank-assemble','Собрать → PDF','disabled')+'</div>'+
  '<details class="qw-bank-operations qw-bank-selection-menu"><summary data-qo-command="command">С выбранными</summary><div>'+qwButton('bank-years','Актуальность','disabled')+qwButton('bank-classify','Классификация','disabled')+'</div></details></div>';
 toolbar.innerHTML='<div class="di-bank-title"><strong role="heading" aria-level="1">Банк заданий</strong><span class="di-kicker">Методическая библиотека</span></div>'+
  '<label class="di-bank-search">'+qoWorkIcon('search',16)+'<input id="qw-bank-search" type="search" aria-label="Поиск по банку" placeholder="Номер, условие или тема" title="Точный номер: № 815 или 00815. Для обычного поиска цифр: текст:00815"></label>'+
  '<div class="di-bank-source-actions di-group" data-qo-command-group="toolbar" role="group" aria-label="Пополнение и данные">'+qwButton('bank-new',qoWorkIcon('plus')+'<span>Новое задание</span>','class="qw-primary di-command di-command--primary" aria-label="Новое задание" title="Новое задание"')+operations+'</div>';
 d.querySelector('.qw-bank-storage-bar').insertAdjacentHTML('beforebegin',selectedCommands);
 if(recoveries.length){
  const recoveryMenu=document.createElement('details');recoveryMenu.className='qw-bank-operations qw-recovery-menu';
  recoveryMenu.innerHTML='<summary>Черновики решений ('+recoveries.length+')</summary><div>'+recoveries.map(r=>'<section class="qw-recovery-row"><strong>'+qwEsc(r.title)+'</strong><small>'+qwEsc(new Date(r.updatedAt).toLocaleString('ru-RU'))+(r.baseRevision?'':' · Новое задание')+'</small><div><button data-recovery-open="'+qwEsc(r.id)+'">Восстановить</button><button data-recovery-export="'+qwEsc(r.id)+'">Скачать</button><button data-qo-command="danger" data-recovery-discard="'+qwEsc(r.id)+'">Удалить</button></div></section>').join('')+'</div>';
  toolbar.append(recoveryMenu);
  recoveryMenu.onclick=async e=>{
   const button=e.target.closest('[data-recovery-open],[data-recovery-export],[data-recovery-discard]');if(!button)return;
   const id=button.dataset.recoveryOpen||button.dataset.recoveryExport||button.dataset.recoveryDiscard,entry=recoveries.find(r=>r.id===id);if(!entry)return;
   button.disabled=true;
   try{
    if(button.dataset.recoveryExport){const saved=await qwBankRepository.readInkRecovery(id);if(!saved)throw Error('Черновик уже отсутствует');await download('Ink-recovery-'+id+'.json',JSON.stringify(saved),'application/json');}
    else if(button.dataset.recoveryDiscard){if(confirm('Удалить защищённый черновик? Основная запись банка не изменится.')){await qwBankRepository.discardInkRecovery(id,entry.token);await qwBank(viewState());}}
    else{await qwBankEdit(entry.baseRevision?id:null,null,viewState(),null,'comment',id);}
   }catch(error){status(error.message,true);}finally{button.disabled=false;}
  };
 }
 const header=d.querySelector('header');
 d.setAttribute('aria-label','Банк заданий');
 header.querySelector('strong').hidden=true;header.querySelector('[data-qw-close]')?.setAttribute('data-qo-command','tool');
 header.prepend(toolbar);
 const workspace=d.querySelector('.qw-bank-catalogue');
 qwInstallPanels(workspace,'bank',toolbar,{
  left:['.qw-bank-navigation','Категории'],right:['.qw-bank-catalogue-results','Каталог',1]
 });
 const dockReset=toolbar.querySelector('[data-qw-dock-reset]');
 if(dockReset){
  dockReset.title=dockReset.getAttribute('aria-label')||dockReset.textContent;
  dockReset.setAttribute('aria-label',dockReset.title);
  dockReset.innerHTML=qoWorkIcon('rotate-ccw',16)+'<span>Сброс панелей</span>';
 }
 const menus=[...d.querySelectorAll('.qw-bank-operations')];
 for(const menu of menus){
  menu.addEventListener('toggle',()=>{if(menu.open)for(const other of menus)if(other!==menu)other.open=false;});
  menu.addEventListener('focusout',event=>{if(menu.open&&event.relatedTarget&&!menu.contains(event.relatedTarget))menu.open=false;});
  menu.addEventListener('click',event=>{if(event.target.closest('button'))menu.open=false;});
 }
 d.querySelector('.qw-dialog-body').insertAdjacentHTML('afterbegin',
  '<section id="qw-bank-restore-review" class="qw-bank-restore-review" hidden aria-label="Проверенная резервная копия">'+
   '<h3>Проверка резервной копии</h3><p id="qw-bank-restore-detail"></p>'+
   '<p id="qw-bank-restore-warning"></p>'+
   '<button type="button" id="qw-bank-backup-current" hidden>Скачать защитную копию текущего банка</button>'+
   '<label class="qo-choice" id="qw-bank-restore-accept-label" hidden><input type="checkbox" id="qw-bank-restore-accept"><span>Подтверждаю замену заданий после сохранения защитной копии</span></label>'+
   '<button type="button" id="qw-bank-restore-confirm" class="qw-primary">Восстановить в пустой банк</button>'+
   '<button type="button" id="qw-bank-restore-dismiss">Отмена</button></section>');
 d.querySelector('.qw-dialog-body').insertAdjacentHTML('afterbegin','<section class="qw-bank-year-operation" data-bank-year-operation hidden><strong>Актуальность выбранных заданий</strong><span data-bank-year-target-count></span><label>Операция<select data-bank-year-mode><option value="add">Добавить годы</option><option value="remove">Удалить годы</option><option value="replace">Заменить годы</option></select></label><label>Годы<input data-bank-year-values placeholder="2026, 2027"></label><button data-qo-command="primary" type="button" data-bank-year-apply class="qw-primary">Применить</button><button data-qo-command="command" type="button" data-bank-year-cancel>Отмена</button></section>');
 const get=k=>d.querySelector('#qw-bank-'+k),pick=k=>get(k).value;
 const state=d.querySelector('#qw-bank-save-status');
 if(qoNativeDesktop){d.querySelector('#qw-native-folder').onclick=()=>qwBankRepository.openDataFolder().catch(e=>status(e.message,true));d.querySelector('#qw-native-snapshot').onclick=()=>qwBankRepository.nativeSnapshot().then(x=>status('Снимок SQLite: '+x.path)).catch(e=>status(e.message,true));}
 const reportStatus=(message,bad=false,technical='')=>{state.textContent=message;state.classList.toggle('qw-error',bad);const dialog=d.querySelector('.qw-bank-copies-dialog[open]');if(dialog){const output=dialog.querySelector('[data-copies-status]'),info=dialog.querySelector('[data-copies-technical]');output.hidden=false;output.textContent=message;output.classList.toggle('qw-error',bad);info.hidden=!technical;info.querySelector('p').textContent=technical;}};
 if(assetMigrationError)reportStatus('Перенос изображений не завершён: '+assetMigrationError,true);
 else if(qwBankRepository.migrationWarning)reportStatus(qwBankRepository.migrationWarning,true);
 const list=get('list');
 const preview=get('preview');
 const previewPane=preview.parentElement;
 const results=list.parentElement;
 const previousPage=d.querySelector('[data-bank-page="prev"]');
 const nextPage=d.querySelector('[data-bank-page="next"]');
 let previewSequence=0,previewId='',catalogueScroll=0,searchTimer,queryError='',paperView=false,rezoomPreview=()=>{};
 const previewZoom={percent:Math.min(200,Math.max(50,Number(previousFilters.__zoom)||100)),fit:['width','page'].includes(previousFilters.__fit)?previousFilters.__fit:''};
 let restorePreviewTop=previousFilters.__previewTop||0;
 function setQueryPending(on){
  results.setAttribute('aria-busy',String(on));
  workspace.classList.toggle('qw-bank-query-pending',on);
  list.inert=on;
  if(on){
   previousPage.disabled=true;nextPage.disabled=true;
   get('count').textContent='Загрузка…';
  }
 }
 function fillCategories(saved={}){
  for(const key of facetKeys.filter(k=>k!=='tags')){
   const control=get(key),value=saved[key]||control.value||'all';
   const names=new Set(key==='grade'?facets.grade.flatMap(qwGradeList):facets[key]||[]);
   if(value!=='all'&&value!=='none')names.add(value);
   const sorted=[...names].sort((a,b)=>['year','examYear'].includes(key)?Number(b)-Number(a):a.localeCompare(b,'ru',{numeric:true}));
   control.innerHTML=qwOptions([['all',key==='examYear'?'Все годы':'Все'],...(key==='examYear'?[['none','Без подтверждённых годов']]:[]),...sorted.map(name=>[name,name])],value);
  }
 }
 const group=()=>org.collections.find(c=>c.id===scope);
 const scopeIds=()=>scope==='favorites'?org.favorites:scope==='recent'?org.recent:group()?.ids;
 const star=id=>'<button data-qo-command="tool" type="button" class="qw-bank-star" data-star="'+qwEsc(id)+'" title="Избранное" aria-label="Избранное" aria-pressed="'+org.favorites.includes(id)+'">'+qoWorkIcon('star',16)+'</button>';
 const directory=d.querySelector('[data-bank-directory]');
 let naming=null,menuId=null;
 function startNaming(id){
  naming=id;menuId=null;drawDirectory();const input=directory.querySelector('[data-group-name]');input.focus();input.select();
 }
 function drawDirectory(){
  const link=(key,label)=>'<button data-qo-command="mode" type="button" data-scope="'+qwEsc(key)+'" aria-pressed="'+(key===scope)+'">'+(key==='favorites'?qoWorkIcon('star',15):key==='recent'?qoWorkIcon('clock',15):'')+qwEsc(label)+'</button>';
  const command=(key,label)=>'<button type="button" data-qo-command="'+(['delete','clear'].includes(key)?'danger':['rename','create'].includes(key)?'primary':'command')+'" data-org="'+key+'">'+label+'</button>';
  directory.innerHTML='<div class="qw-bank-directory-shortcuts" role="group" aria-label="Разделы каталога">'+link('favorites','Избранное')+link('recent','Недавние')+'<button data-qo-command="launch" type="button" data-bank-stat>'+qoWorkIcon('chart-column',15)+'Статистика</button>'+(scope==='recent'?command('clear','Очистить историю'):'')+'</div>'+
   '<div class="qw-collection-head"><strong>Подборки</strong><button data-qo-command="tool" type="button" data-org="new" aria-label="Создать подборку" title="Создать подборку">'+qoWorkIcon('plus',16)+'</button></div>'+
   (naming!==null?'<form data-group-editor><input data-group-name aria-label="Название подборки" placeholder="Название подборки" maxlength="150" required value="'+qwEsc(org.collections.find(c=>c.id===naming)?.name||'')+'">'+command(naming?'rename':'create','Сохранить')+command('cancel','Отмена')+'</form>':'')+
   org.collections.map(c=>'<div class="qw-collection" data-collection="'+qwEsc(c.id)+'"><div><button data-qo-command="mode" type="button" data-scope="'+qwEsc(c.id)+'" aria-pressed="'+(scope===c.id)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h7l2 3h9v11H3z"/></svg><span>'+qwEsc(c.name)+'</span></button><button data-qo-command="tool" type="button" data-org="menu" aria-expanded="'+(menuId===c.id)+'" aria-label="Меню подборки '+qwEsc(c.name)+'" title="Меню подборки '+qwEsc(c.name)+'">'+qoWorkIcon('ellipsis',16)+'</button></div>'+
    (menuId===c.id?'<div class="qw-group-menu">'+command('add-here','Добавить выбранные')+command('edit-name','Переименовать')+command('copy','Дублировать')+command('delete','Удалить')+'</div>':'')+'</div>').join('')+
   '<details><summary>Действия с заданиями</summary><div class="qw-org-buttons">'+command('favorite','В избранное')+command('unfavorite','Из избранного')+
   (org.collections.length?'<label>Подборка<select data-group-target>'+qwOptions(org.collections.map(c=>[c.id,c.name]),scope)+'</select></label>'+command('include','В подборку'):'')+
   (group()?command('exclude','Исключить из подборки')+command('append','Добавить всю подборку в работу')+command('variant','Новый вариант из подборки'):'')+'</div></details>';
 }
 drawDirectory();
 let orgQueue=Promise.resolve();
 function changeOrg(change,refreshCatalogue=true){
  orgQueue=orgQueue.then(async()=>{
   const before=await qwBankRepository.organization(),next=structuredClone(before);
   change(next);org=await qwBankRepository.saveOrganization(before,next);
   if(!d.isConnected)return;if(!['all','recent','favorites'].includes(scope)&&!group())scope='all';
   if(refreshCatalogue||scope==='recent'){drawDirectory();previewId='';await refresh();}
  }).catch(e=>reportStatus(e.message,true));
  return orgQueue;
 }
 function goScope(key){menuId=naming=null;closeStatistics();scope=key;drawDirectory();previewId='';filterChanged();}
 function ordered(ids){
  const order=scopeIds();if(!order)return ids;
  const remaining=new Set(ids),visible=order.filter(id=>remaining.delete(id));
  return [...visible,...remaining];
 }
 directory.onclick=e=>{
  if(e.target.closest('[data-bank-stat]')){void showStatistics().catch(err=>reportStatus(err.message,true));return;}
  const nav=e.target.closest('[data-scope]');if(nav){goScope(nav.dataset.scope);return;}
  const op=e.target.closest('[data-org]')?.dataset.org;if(!op)return;
  const owner=e.target.closest('[data-collection]')?.dataset.collection;
  if(op==='menu'){menuId=menuId===owner?null:owner;naming=null;drawDirectory();return;}
  if(op==='new'||op==='edit-name'){startNaming(owner||'');return;}
  if(op==='cancel'){naming=null;drawDirectory();return;}
  const name=directory.querySelector('[data-group-name]')?.value.trim(),key=owner||naming||scope,target=owner||directory.querySelector('[data-group-target]')?.value;
  const ids=selected.size?[...selected.keys()]:(activeId?[activeId]:[]);
  if(['append','variant'].includes(op)){void loadAndAdd(group().ids,{replace:op==='variant'});return;}
  if(['create','rename'].includes(op)&&!name){directory.querySelector('[data-group-name]').focus();return;}
  if(op==='delete'&&!confirm('Удалить подборку «'+org.collections.find(c=>c.id===key).name+'»?'))return;
  menuId=naming=null;
  changeOrg(next=>{
   const g=next.collections.find(c=>c.id===key);
   if(op==='clear')next.recent=[];
   if(op==='favorite')next.favorites=[...new Set([...next.favorites,...ids])];
   if(op==='unfavorite')next.favorites=next.favorites.filter(id=>!ids.includes(id));
   if(op==='create'||op==='copy'){const id=qwId();next.collections.push({id,name:op==='copy'?g.name.slice(0,142)+' (копия)':name,ids:op==='copy'?[...g.ids]:[]});scope=id;pageOffset=0;}
   if(op==='rename')g.name=name;
   if(op==='delete')next.collections=next.collections.filter(c=>c.id!==key);
   if(op==='include'||op==='add-here'){const to=next.collections.find(c=>c.id===target);to.ids=[...new Set([...to.ids,...ids])];}
   if(op==='exclude')g.ids=g.ids.filter(id=>!ids.includes(id));
  });
 };
 directory.onsubmit=e=>{e.preventDefault();directory.querySelector('[data-org="'+(naming?'rename':'create')+'"]').click();};
 directory.onkeydown=e=>{if(e.key==='Escape'&&(menuId||naming!==null)){e.preventDefault();e.stopPropagation();menuId=naming=null;drawDirectory();}};
 function highlightDrop(node){
  d.querySelectorAll('.qw-drop-target').forEach(el=>el.classList.remove('qw-drop-target'));node?.classList.add('qw-drop-target');
 }
 directory.ondragover=e=>{
  if(!e.dataTransfer.types.includes('application/x-qw-collection'))return;
  const dest=e.target.closest('[data-collection]');highlightDrop(dest);if(dest)e.preventDefault();
 };
 directory.ondragleave=e=>{if(!directory.contains(e.relatedTarget))highlightDrop(null);};
 directory.ondrop=e=>{
  highlightDrop(null);const key=e.target.closest('[data-collection]')?.dataset.collection,id=e.dataTransfer.getData('application/x-qw-collection');
  if(!key||!id)return;e.preventDefault();
  const ids=selected.has(id)?ordered([...selected.keys()]):[id];
  changeOrg(next=>{const dest=next.collections.find(c=>c.id===key);dest.ids=[...new Set([...dest.ids,...ids])];});
 };
 list.ondragend=()=>highlightDrop(null);
 list.ondragstart=e=>{const row=e.target.closest('[data-bank-entry]');if(row)e.dataTransfer.setData('application/x-qw-collection',row.dataset.bankEntry);};
 list.ondragover=e=>{if(group()&&e.dataTransfer.types.includes('application/x-qw-collection')){e.preventDefault();highlightDrop(e.target.closest('[data-bank-entry]'));}};
 list.ondrop=e=>{highlightDrop(null);const from=e.dataTransfer.getData('application/x-qw-collection'),to=e.target.closest('[data-bank-entry]')?.dataset.bankEntry,key=scope;
  if(!group()||!from||!to||from===to)return;e.preventDefault();
  changeOrg(next=>{const ids=next.collections.find(c=>c.id===key).ids;const a=ids.indexOf(from),b=ids.indexOf(to);if(a>=0&&b>=0){ids.splice(a,1);ids.splice(b,0,from);}});
 };
 const statsPanel=document.createElement('section');statsPanel.className='qw-bank-statistics';statsPanel.setAttribute('aria-label','Статистика банка');statsPanel.hidden=true;workspace.append(statsPanel);
 let statsTicket=0;
 function closeStatistics(){++statsTicket;workspace.classList.remove('qw-show-statistics');statsPanel.hidden=true;toolbar.removeAttribute('data-di-statistics');}
 async function showStatistics(){
  const ticket=++statsTicket,rows=await qwBankRepository.coverageRows();
  if(ticket!==statsTicket||!d.isConnected)return;
  workspace.classList.add('qw-show-statistics');statsPanel.hidden=false;toolbar.setAttribute('data-di-statistics','');
  const registry=org.taxonomy||[],sections=new Map(registry.map(r=>[JSON.stringify([r.subject,r.topic]),r.section]));
  const tree=new Map(),drills=[];
  function add(row,n){
   const path=[row.subject,sections.get(JSON.stringify([row.subject,row.topic]))||'',row.topic,row.subtopic];
   let nodes=tree;
   for(const name of path){if(!nodes.has(name))nodes.set(name,{count:0,children:new Map()});const item=nodes.get(name);item.count+=n;nodes=item.children;}
  }
  registry.forEach(r=>add(r,0));rows.forEach(r=>add(r,1));
  const bar=(name,count,parent=rows.length)=>{
   const share=rows.length?100*count/rows.length:0;
   const ratio=parent?Math.round(100*count/parent)+'%':'—';
   return '<span class="qw-stat-line" data-empty="'+(!count)+'"><span>'+qwEsc(name)+'</span><small title="Доля внутри группы">'+ratio+'</small><b>'+count+'</b><i style="--share:'+share+'%"></i></span>';
  };
  function branch(nodes,parent=[],total=rows.length){
   return [...nodes].sort(([a],[b])=>String(a).localeCompare(String(b),'ru')).map(([name,node])=>{
    const path=[...parent,name],level=parent.length,label=level===0?(QW_SUBJECTS[name]||name):name;
    const line=bar(label||['Без предмета','Без раздела','Без темы','Без подтемы'][level],node.count,total);
    const idx=drills.push({subject:path[0],topic:path[2],subtopic:path[3]})-1;
    const button='<button data-qo-command="command" type="button" data-drill="'+idx+'">Открыть задания ('+node.count+')</button>';
    return node.children.size?'<details data-level="'+level+'" '+(!level?'open':'')+'><summary>'+line+'</summary>'+(level===2?button:'')+branch(node.children,path,node.count)+'</details>':'<button data-qo-command="command" type="button" data-drill="'+idx+'">'+line+'</button>';
   }).join('');
  }
  const metrics=[['Всего заданий',rows.length],['С иллюстрациями',rows.filter(r=>r.illustrated).length],['С решением',rows.filter(r=>r.solution).length],['С критериями',rows.filter(r=>r.criteria).length],['Олимпиадные',rows.filter(r=>r.olympiad).length],['Подборки',org.collections.length]];
  const distribution=(key,title,labels={})=>{
   const counts=new Map();for(const r of rows){const values=key==='grade'?qwGradeList(r.grade):[r[key]];for(const value of values.length?values:[''])counts.set(value,(counts.get(value)||0)+1);}
   return '<details><summary>'+title+'</summary>'+[...counts].sort(([a],[b])=>String(a).localeCompare(String(b),'ru',{numeric:true})).map(([k,n])=>bar(labels[k]||k||'Не указано',n)).join('')+'</details>';
  };
  statsPanel.innerHTML='<header><h2>Статистика банка</h2><button data-qo-command="command" type="button" data-back-list>К заданиям</button></header><div class="qw-stat-metrics">'+metrics.map(([k,n])=>'<div>'+k+'<strong>'+n+'</strong></div>').join('')+'</div><h3>Предметы, разделы и темы</h3><p class="qw-stat-help">Длина полосы показывает долю всего банка. Процент справа относится к родительской группе.</p>'+branch(tree)+distribution('grade','Классы')+distribution('exam','Экзамены',bankExams)+distribution('difficulty','Сложность',{basic:'Базовая',advanced:'Повышенная',high:'Высокая'})+
   '<details><summary>Зарегистрировать тему</summary><form><label>Предмет<select name="subject">'+qwOptions(bankSubjects,'physics')+'</select></label>'+['section','topic','subtopic'].map((k,i)=>'<label>'+['Раздел','Тема','Подтема'][i]+'<input name="'+k+'" maxlength="120" '+(k==='topic'?'required':'')+'></label>').join('')+'<button type="submit" data-qo-command="primary">Сохранить</button></form></details>';
  statsPanel.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const item=Object.fromEntries(new FormData(ev.target));for(const k in item)item[k]=item[k].trim();if(!item.topic)return;
   await changeOrg(next=>{next.taxonomy??=[];for(const r of next.taxonomy)if(r.subject===item.subject&&r.topic===item.topic)r.section=item.section;if(!next.taxonomy.some(r=>r.subject===item.subject&&r.topic===item.topic&&r.subtopic===item.subtopic))next.taxonomy.push(item);});await showStatistics();};
  statsPanel.onclick=ev=>{if(ev.target.closest('[data-back-list]')){closeStatistics();return;}
   const b=ev.target.closest('[data-drill]');if(!b)return;const filters=drills[Number(b.dataset.drill)];
   scope='all';drawDirectory();for(const k of filterKeys)get(k).value='all';searchInput.value='';filterTags.reset();
   for(const [k,v] of Object.entries(filters)){if(v===undefined||k==='subject')continue;const val=v||'__empty';if(![...get(k).options].some(o=>o.value===val))get(k).add(new Option(v||'Не указано',val));get(k).value=val;}
   setSubject(filters.subject);closeStatistics();filterChanged();};
 }
 const summary=qwTaskSummary;
 let readiness=Object.create(null);
 const inkBadge=value=>'<span class="qw-ink-state" data-ink-state="'+(value==='unknown'?'review':value||'missing')+'">'+({missing:'Нет решения',ready:'Решение готово',review:'Сверить решение',unknown:'Сверить решение'}[value]||'Нет решения')+'</span>';
 async function matchingTargets(query){
  const targets=await qwBankRepository.listYearTargets(query);
  if(qwBankRepository.indexedInkCatalogue||!query.inkReady||query.inkReady==='all')return targets;
  const states=await qwBankRepository.inkReadiness(targets.filter(t=>t.inkGeneration).map(t=>t.id));
  return targets.filter(t=>(states[t.id]||'missing')===query.inkReady);
 }
 const filterTags=qwBindTags(get('filters').querySelector('[data-tag-control]'),previousFilters.tags||[],()=>facets.tags,()=>filterChanged());
 get('tag-mode').value=previousFilters.tagMode==='any'?'any':'all';
 const readFilters=()=>({...Object.fromEntries(filterKeys.map(key=>[key,pick(key)])),tags:filterTags.values,tagMode:pick('tag-mode'),...bankSearchInput(pick('search'))});
 const viewState=()=>({...readFilters(),search:pick('search'),__scope:scope,__view:activeId,__offset:pageOffset,__sort:pick('sort'),
  __scroll:list.scrollTop,__navScroll:get('filters').scrollTop,__selected:[...selected.keys()],__zoom:previewZoom.percent,__fit:previewZoom.fit,__previewTop:previewPane.scrollTop,
  __advanced:d.querySelector('.qw-bank-extra-filters').open});
 d.qwViewState=viewState;
 const markSelection=()=>{
  const outside=selected.size-xs.filter(row=>selected.has(row.id)).length;
  d.querySelector('[data-di-batch]').hidden=selected.size===0;
  get('selected-count').textContent='Выбрано: '+selected.size+(outside?' · вне страницы: '+outside:'');
  for(const key of ['bank-add-selection','bank-assemble','bank-solve-selection','bank-years','bank-classify'])d.querySelector('[data-qw-action="'+key+'"]').disabled=addPending||!selected.size;
  const selectionMenu=d.querySelector('.qw-bank-selection-menu');if(selectionMenu)selectionMenu.querySelector('summary').textContent=selected.size?'С выбранными ('+selected.size+')':'С выбранными';
  for(const button of d.querySelectorAll('[data-bank-add],[data-diag-bank]'))button.disabled=addPending;
 };
 function setEnlarged(on){
  if(on)preview.qwHideAnswer?.();
  if(on)catalogueScroll=list.scrollTop;
  d.classList.toggle('qw-bank-expanded',on);
  const button=d.querySelector('[data-bank-enlarge]');
  if(button){
   button.textContent=on?'Свернуть':'Увеличить';
   button.setAttribute('aria-pressed',String(on));
   button.focus({preventScroll:true});
  }
  if(!on)list.scrollTop=catalogueScroll;
  rezoomPreview();
  qwRefreshLiveGraphText(preview);
  if(restorePreviewTop){if(id===previousFilters.__view)previewPane.scrollTop=restorePreviewTop;restorePreviewTop=0;}
 }
 function setPaperView(on){
  paperView=on;if(on)preview.qwHideAnswer?.();const authorButton=preview.querySelector('[data-bank-author-answer]');if(authorButton)authorButton.hidden=on;
  previewPane.classList.toggle('qw-bank-paper-view',on);
  const button=preview.querySelector('[data-bank-paper]');
  if(button)button.setAttribute('aria-pressed',String(on));
 }
 async function showPreview(){
  const token=++previewSequence,id=activeId;
  for(const row of list.querySelectorAll('[data-bank-entry]')){
   const current=row.dataset.bankEntry===id;
   row.classList.toggle('is-active',current);
   row.querySelector('[data-bank-view]').setAttribute('aria-current',String(current));
  }
  if(id&&id===previewId)return;
  previewId='';
  if(!id){
   {
    const msg=document.createElement('div');msg.className='q5-bank-empty';
    const title=document.createElement('strong');title.textContent=totalCount===0?'Постоянных заданий пока нет':xs.length?'Просмотр задания':'Нет подходящих заданий';
    const hint=document.createElement('p');hint.textContent=totalCount===0?'Создайте задание или импортируйте QWBANK. Личные вопросы диагностики не входят в этот счётчик.':xs.length?'Выберите задание в реестре, чтобы открыть его условие.':'Измените запрос или сбросьте фильтры в реестре. Сохранённые задания остаются в банке.';
    msg.classList.add('di-bank-empty');msg.append(title,hint);preview.replaceChildren(msg);
   }
   return;
  }
  previewPane.scrollTop=0;
  preview.textContent='';
  let entry;
  try{entry=await qwBankRepository.getTask(id);}
  catch(error){
   if(token===previewSequence&&d.isConnected){preview.textContent='Не удалось открыть задание: '+error.message;reportStatus(error.message,true);}
   return;
  }
  if(token!==previewSequence||id!==activeId||!d.isConnected||!sameWorkspace())return;
  if(!entry)return;
  previewId=id;
  const task=entry.task;
  const subject=QW_SUBJECTS[entry.subject]||entry.subject;
  const designation=(entry.exam==='ege'?'ЕГЭ':entry.exam==='oge'?'ОГЭ':'Практика')+
   (entry.grade?' · '+qwGradeList(entry.grade).join(', ')+' кл.':'')+(entry.task.olympiad?' · Олимпиадная':'')+(entry.slot?' · № '+entry.slot:'');
  const exam=['ege','oge'].includes(entry.exam);
  const paper=qwStudyTask(task,null,null,entry.bankNumber,false,exam,true),hasAnswer=!!task.answer?.trim()||task.illustrations?.some(a=>a.part==='answer');
  preview.innerHTML='<div class="qw-bank-preview-toolbar di-bank-detail"><div class="qw-bank-preview-meta">'+
   '<div class="di-bank-folio"><span class="di-kicker">Карточка задания</span><b>№ '+String(entry.bankNumber).padStart(5,'0')+'</b></div>'+
   '<strong class="di-bank-topic">'+qwEsc(task.title||entry.topic||subject||'Задание')+'</strong><span class="di-bank-classification">'+qwEsc([subject,designation].filter(Boolean).join(' · '))+'</span>'+
   '<div class="di-bank-identifiers">'+(entry.subtopic||(task.title&&entry.topic)?'<small>'+qwEsc([task.title?entry.topic:'',entry.subtopic].filter(Boolean).join(' / '))+'</small>':'')+'<small>Год происхождения: '+qwEsc(entry.year||'—')+'</small>'+qwYearTagHTML(entry)+inkBadge(readiness[entry.id])+'</div>'+((task.tags||[]).length?'<details class="di-bank-tag-details"><summary>Тематические теги · '+task.tags.length+'</summary><ul>'+task.tags.map(t=>'<li>'+qwEsc(t)+'</li>').join('')+'</ul></details>':'')+'</div>'+
   '<div class="qw-bank-preview-actions di-bank-act" data-qo-command-group="toolbar" role="group" aria-label="Работа с заданием"><button data-qo-command="primary" type="button" class="qw-primary di-command di-command--primary" data-bank-ink="'+qwEsc(entry.id)+'">'+qoWorkIcon('pencil',16)+'Решение</button>'+
   '<button data-qo-command="command" type="button" data-bank-author-answer aria-expanded="false" aria-controls="qw-author-answer-panel" '+(hasAnswer?'':'disabled')+'>'+(hasAnswer?'Ответ автора':'Нет ответа автора')+'</button><button data-qo-command="command" type="button" data-bank-add="'+qwEsc(entry.id)+'">Копию в работу</button><button data-qo-command="command" type="button" data-bank-edit="'+qwEsc(entry.id)+'">Редактировать</button>'+star(entry.id)+
   '<button data-qo-command="danger" type="button" data-bank-delete="'+qwEsc(entry.id)+'" aria-label="Удалить из банка" title="Удалить из банка">'+qoWorkIcon('trash-2')+'</button></div>'+
   '<div class="di-bank-reader-tools" data-qo-command-group="toolbar" role="group" aria-label="Вид условия"><span class="di-kicker">Просмотр</span><button data-qo-command="mode" type="button" data-bank-paper aria-pressed="false">Белый лист</button><button data-qo-command="mode" type="button" data-bank-enlarge aria-pressed="false">Увеличить</button><div class="qw-bank-zoom">'+qwPublishZoomControls()+'</div></div></div>'+
   '<div data-wf-answer-display hidden id="qw-author-answer-panel" class="qw-author-answer-panel" aria-label="Ответ преподавателя"></div><div class="qw-bank-study-page"><div class="qw-bank-video-canvas" aria-label="Просмотр условия задачи">'+paper+'</div></div>';
  const answerPanel=preview.querySelector('[data-wf-answer-display]'),answerButton=preview.querySelector('[data-bank-author-answer]');
  preview.qwHideAnswer=()=>{answerPanel.hidden=true;answerPanel.replaceChildren();answerButton.setAttribute('aria-expanded','false');};
  answerButton.onclick=()=>{if(paperView||!hasAnswer||!answerPanel.hidden){preview.qwHideAnswer();return;}answerPanel.innerHTML=qwPublishedFieldHTML(task,'answer');answerPanel.hidden=false;answerButton.setAttribute('aria-expanded','true');};
  setPaperView(paperView);
  const sheet=preview.querySelector('.qw-bank-study-page');
  rezoomPreview=qwBindZoom(preview.querySelector('.qw-zoom'),previewZoom,[previewPane],()=>{
   const width=Math.min(760,previewPane.clientWidth-28);
   sheet.style.setProperty('--qw-bank-preview-width',width+'px');
   return {view:previewPane,width,height:sheet.offsetHeight+44};
  },scale=>{sheet.style.setProperty('--qw-bank-preview-zoom',scale);qwRefreshLiveGraphText(sheet);});
  qwRefreshLiveGraphText(preview);
  const illustration=preview.querySelector('img[alt="Иллюстрация задания"]');
  if(illustration){const failed=()=>{if(token===previewSequence&&d.isConnected)reportStatus('Изображение повреждено. Исходные данные сохранены; можно заменить рисунок через редактирование.',true);};illustration.addEventListener('error',failed,{once:true});if(illustration.complete&&!illustration.naturalWidth)failed();}
 }
 let catalogueController=null;
 d.addEventListener('close',()=>catalogueController?.abort());
 const refresh=async(listScroll=null)=>{
  if(!d.isConnected||!sameWorkspace())return;
  const token=++requestSequence;
  catalogueController?.abort();const ctrl=new AbortController();catalogueController=ctrl;
  const query=readFilters();
  setQueryPending(true);
  let result;
  try{
   if(scopeIds()||query.inkReady!=='all'&&!qwBankRepository.indexedInkCatalogue){
    const matches=await matchingTargets(query),valid=new Set(matches.map(x=>x.id)),ids=scopeIds()?(scopeIds()||[]).filter(id=>valid.has(id)):matches.map(x=>x.id);
    if(pick('sort')==='reverse')ids.reverse();
    result={items:await qwBankRepository.summariesById(ids.slice(pageOffset,pageOffset+pageSize)),total:ids.length,hasMore:ids.length>pageOffset+pageSize};
   }else result=await qwBankRepository.listTasks(query,{offset:pageOffset,limit:pageSize,includeImages:false,descending:pick('sort')==='reverse',signal:ctrl.signal,onProgress:p=>{if(token===requestSequence&&d.isConnected){reportStatus('Проверено решений: '+p.done+'. Изменение фильтра прерывает проверку; следующий запуск продолжит её.');}}});
   if(editedNumber&&activeId&&!result.items.some(row=>row.id===activeId)){
    const matches=await matchingTargets(query);
    if(token!==requestSequence||!sameWorkspace()||!d.isConnected)return;
    const valid=new Set(matches.map(row=>row.id));
    const ids=scopeIds()?scopeIds().filter(id=>valid.has(id)):[...valid];
    if(pick('sort')==='reverse')ids.reverse();
    const position=ids.indexOf(activeId);
    if(position>=0){pageOffset=Math.floor(position/pageSize)*pageSize;editedNumber=null;return refresh(0);}
    reportStatus('Задание № '+String(editedNumber).padStart(5,'0')+' сохранено. Оно больше не входит в текущую выдачу.');
   }
   const states=await qwBankRepository.inkReadiness(result.items.filter(x=>x.inkGeneration).map(x=>x.id),{signal:ctrl.signal});
   if(token!==requestSequence||!sameWorkspace()||!d.isConnected)return;
   readiness=states;
   if(token===requestSequence)editedNumber=null;
  }
  catch(e){if(token===requestSequence&&d.isConnected&&sameWorkspace()){
   ++previewSequence;previewId='';activeId='';xs=[];
   list.replaceChildren();preview.replaceChildren();
   get('page').textContent='';get('count').textContent='Ошибка чтения';
   setQueryPending(false);
   queryError=e.message;reportStatus(queryError,true);
  }return;}
  if(token!==requestSequence||!d.isConnected||!sameWorkspace())return;
  const lastOffset=Math.max(0,Math.floor((result.total-1)/pageSize)*pageSize);
  if(pageOffset>lastOffset){pageOffset=lastOffset;return refresh(listScroll);}
  if((queryError&&state.textContent===queryError)||state.textContent.startsWith('Проверено решений:'))reportStatus('');
  queryError='';
  xs=result.items;
  get('count').textContent='Найдено: '+result.total+' / '+totalCount;
  d.querySelector('#qw-bank-page').textContent=result.total?String(pageOffset+1)+'–'+String(pageOffset+xs.length)+' из '+result.total:'0';
  previousPage.disabled=pageOffset===0;
  nextPage.disabled=!result.hasMore;
  const advanced=advancedKeys.filter(key=>query[key]!=='all');
  d.querySelector('[data-bank-reset]').setAttribute('aria-pressed',String(!query.search&&!query.exactNumber&&!query.tags.length&&filterKeys.every(key=>query[key]==='all')));
  for(const key of filterKeys)get(key).classList.toggle('is-filtered',query[key]!=='all');
  drawActiveFilters();
  d.querySelector('.qw-bank-extra-filters summary').textContent='Дополнительные фильтры'+(advanced.length?' · применено: '+advanced.length:'');
  const scroll=list.scrollTop;
  const items=xs.map(x=>{
   const id=qwEsc(x.id);
   const number=String(x.bankNumber).padStart(5,'0');
   const label=summary(x.task.title||x.task.prompt)||QW_TYPES[x.task.type];
   const tags=[QW_SUBJECTS[x.subject]||x.subject,x.grade?qwGradeList(x.grade).join(', ')+' кл.':'',x.task.olympiad?'Олимпиадная':'',bankExams[x.exam],x.year,x.topic,x.subtopic,...(x.task.tags||[])].filter(Boolean).join(' · ');
   return '<div class="qw-bank-item qw-bank-choice" data-bank-entry="'+id+'" draggable="true">'+
    '<input type="checkbox" data-bank-select="'+id+'" '+(selected.has(x.id)?'checked':'')+' aria-label="Выбрать задание № '+number+'">'+
    '<button type="button" data-bank-view="'+id+'" title="'+qwEsc(label)+'">'+
     '<span class="qw-bank-row-main"><b class="qw-bank-number">№ '+number+'.</b><span class="qw-bank-summary">'+qwEsc(label)+'</span></span><small>'+qwEsc(tags)+'</small>'+qwYearTagHTML(x)+inkBadge(readiness[x.id])+'</button>'+star(x.id)+'</div>';
  }).join('');
  const applicable=['subject','grade','topic','type'];
  const diagnosticExtra=['exam','year','examYear','part','slot','difficulty','subtopic','origin'];
  const diag=(scopeIds()?[]:diagnostic).filter(x=>{
   if(query.exactNumber||query.inkReady!=='all'||query.tags.length||query.olympiad!=='all'||diagnosticExtra.some(key=>query[key]!=='all'))return false;
   const taskType=x.question?.type==='practice'?'extended':['single','multiple'].includes(x.question?.type)?'choice':'short';
   const values={...x,type:taskType};
   return applicable.every(key=>query[key]==='all'||values[key]===query[key])&&
    [x.question?.prompt,x.question?.answer,x.topic].some(value=>String(value||'').toLocaleLowerCase('ru-RU').includes(query.search));
  }).slice(0,pageSize);
  const other=!pageOffset&&diag.length?'<h3>Личные вопросы диагностики</h3><p class="qw-muted">Без постоянного номера. Копии сохраняются отдельно.</p>'+diag.map(x=>
   '<div class="qw-bank-item qw-bank-diagnostic"><span>'+qwEsc(summary(x.question?.prompt))+'</span>'+
   '<div class="qw-row"><button data-qo-command="command" type="button" data-diag-bank="'+qwEsc(x.id)+'">Копию в работу…</button><button data-qo-command="command" type="button" data-diag-publish="'+qwEsc(x.id)+'">Создать в Банке…</button></div></div>').join(''):'';
  list.innerHTML=items+other||'<p class="qw-muted">Заданий не найдено</p>'+(scope!=='all'||d.querySelector('[data-bank-reset]').getAttribute('aria-pressed')==='false'?'<button data-qo-command="command" type="button" data-qw-clear-empty>Сбросить фильтры и показать все задания</button>':'');
  const clearEmpty=list.querySelector('[data-qw-clear-empty]');if(clearEmpty)clearEmpty.onclick=()=>{d.querySelector('[data-bank-reset]').click();searchInput.focus();};
  if(!xs.some(x=>x.id===activeId))activeId=xs[0]?.id||'';
  if(listScroll!==null)list.scrollTop=listScroll;
  else list.scrollTop=scroll;
  markSelection();
  const rendering=showPreview();
  if(revealEdited){
   revealEdited=false;
   list.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});
  }
  setQueryPending(false);
  await rendering;markSelection();
 };

 let backupController=null,restoreController=null,restorePlan=null,protectionRequested=false,restoreBusy=false;
 const copies=document.createElement('dialog');copies.className='qw-dialog qw-bank-copies-dialog';copies.setAttribute('aria-label','Резервные копии');
 copies.innerHTML='<header><strong>Резервные копии банка</strong><button data-qo-command="command" type="button" data-copies-close aria-label="Закрыть" title="Закрыть">'+qoWorkIcon('x',16)+'</button></header><div class="qw-dialog-body">'+
  '<p class="qw-copies-intro">Копия содержит задания, иллюстрации, рукописные решения, черновики и организацию банка. Studio, работы и настройки Office сохраняются отдельно.</p>'+
  '<div class="qw-copies-primary">'+(zipTrial?qwButton('bank-zip-backup','Создать копию','class="qw-primary"')+qwButton('bank-zip-restore','Восстановить из копии')+qwButton('bank-zip-protections','Защитные копии'):legacyActions)+'</div>'+
  (zipTrial?'<details class="qw-copies-extra"><summary>Дополнительные возможности</summary><div>'+qwButton('bank-zip-verify','Проверить копию')+legacyActions+(!qoNativeDesktop?qwButton('bank-zip-temporary','Временные архивы'):'')+'<small>Старый формат предназначен для совместимости. Основные действия используют новый архивный формат.</small></div></details>':'')+
  '<p data-copies-status role="status" hidden></p><details data-copies-technical hidden><summary>Подробности</summary><p></p></details><div data-copies-review></div></div>'+
  '<footer>'+qwButton('bank-copies-cancel','Отменить операцию','hidden')+'<button type="button" data-copies-done>Закрыть</button></footer>';
 d.append(copies);
 const copyStatus=copies.querySelector('[data-copies-status]'),copyTechnical=copies.querySelector('[data-copies-technical]');
 const openCopies=()=>{if(!copies.open){copyStatus.hidden=true;copyTechnical.hidden=true;copies.showModal();}};
 d.querySelector('[data-qw-action="bank-copies"]').onclick=openCopies;
 copies.querySelector('[data-copies-close]').onclick=copies.querySelector('[data-copies-done]').onclick=()=>copies.close();
 copies.querySelector('[data-qw-action="bank-copies-cancel"]').onclick=()=>d.querySelector('[data-qw-action="bank-cancel-backup"]').click();
 const backupButton=d.querySelector('[data-qw-action="bank-backup"]');
 const restoreButton=d.querySelector('[data-qw-action="bank-restore"]');
 const cancelBackup=d.querySelector('[data-qw-action="bank-cancel-backup"]');
 const restoreFile=d.querySelector('#qw-bank-restore-file');
 const review=d.querySelector('#qw-bank-restore-review');
 const accept=d.querySelector('#qw-bank-restore-accept');
 const confirmRestore=d.querySelector('#qw-bank-restore-confirm');
 const protectButton=d.querySelector('#qw-bank-backup-current');
 const acceptLabel=d.querySelector('#qw-bank-restore-accept-label');
 const details=d.querySelector('#qw-bank-restore-detail');
 const warning=d.querySelector('#qw-bank-restore-warning');
 if(zipTrial){
  // Use the existing bank workspace, review styling and status line. The
  // legacy QWBANK actions remain independently available.
  const panel=document.createElement('section');panel.className='qw-bank-restore-review';panel.id='qw-bank-zip-review';panel.hidden=true;
  panel.innerHTML='<h3 id="qw-bank-zip-title">Резервная копия банка</h3><p id="qw-bank-zip-detail"></p><p id="qw-bank-zip-warning"></p><details id="qw-bank-zip-info" hidden><summary>Технические сведения</summary><p id="qw-bank-zip-info-text"></p></details><div id="qw-bank-zip-protection-list"></div><label class="qo-choice" id="qw-bank-zip-accept-label" hidden><input type="checkbox" id="qw-bank-zip-accept"><span>Подтверждаю замену банка. Прежний банк будет сохранён.</span></label><button type="button" class="qw-primary" id="qw-bank-zip-confirm" hidden disabled>Восстановить банк</button><button type="button" id="qw-bank-zip-close">Закрыть</button>';
  copies.querySelector('[data-copies-review]').append(panel);
  const el=id=>panel.querySelector('#qw-bank-zip-'+id),input=d.querySelector('#qw-bank-zip-file'),actions=[...d.querySelectorAll('[data-qw-action^="bank-zip-"]')];
  let controller=null,plan=null,restoreMode=false,committed=false;
  const bytes=n=>n>=1024**3?(n/1024**3).toFixed(2)+' ГиБ':(n/1024**2).toFixed(2)+' МиБ';
  const stages={meta:'метаданные',tasks:'задания',assets:'растровые ресурсы',ink_vectors:'векторные ресурсы',task_assets:'связи иллюстраций',ink_raster_refs:'история растров',ink_vector_refs:'история векторов',ink_recovery_raster_refs:'черновики: растры',ink_recovery_vector_refs:'черновики: векторы',raster:'бинарные ресурсы'};
  const progress=p=>{const [phase,...name]=p.stage.split('-'),label=stages[name.join('-')]||p.stage;reportStatus(phase==='export'?'Создание резервной копии…':phase==='restore'||p.stage==='catalogue-rebuild'?'Восстановление банка…':'Проверка копии…',false,label+(p.total?' ('+(p.done+1)+'/'+p.total+')':p.done?' · '+p.done:''));};
  const clear=async()=>{const old=plan;plan=null;el('accept').checked=false;el('accept-label').hidden=true;el('confirm').hidden=true;el('confirm').disabled=true;el('protection-list').replaceChildren();el('info').hidden=true;if(old?.dispose)try{await old.dispose();}catch{}};
  const close=async()=>{if(controller){controller.abort();reportStatus('Отмена незавершённой операции…');return;}await clear();panel.hidden=true;};
  el('close').onclick=close;
  const cancelCopies=e=>{if(controller){e?.preventDefault();controller.abort();reportStatus('Отмена операции…');return false;}return true;};
  copies.addEventListener('cancel',e=>{if(!cancelCopies(e))return;void clear();panel.hidden=true;});
  copies.querySelector('[data-copies-close]').onclick=copies.querySelector('[data-copies-done]').onclick=()=>{if(cancelCopies()){void close();copies.close();}};
  copies.addEventListener('close',()=>{if(!controller){void clear();panel.hidden=true;}});
  d.addEventListener('close',()=>{controller?.abort();if(!controller)void clear();});
  cancelBackup.addEventListener('click',()=>controller?.abort());
  const run=async work=>{
   if(controller||backupController||restoreBusy)return;
   const ctrl=new AbortController();controller=ctrl;committed=false;
   for(const action of actions)action.disabled=true;
   backupButton.disabled=restoreButton.disabled=true;cancelBackup.hidden=false;copies.querySelector('[data-qw-action="bank-copies-cancel"]').hidden=false;
   try{await work(ctrl.signal);}
   catch(e){const cancelled=!committed&&(ctrl.signal.aborted||e.code==='CANCELLED'||e.name==='AbortError');reportStatus(committed?'Банк уже восстановлен. Требуется повторная проверка.':cancelled?'Операция отменена':e.code==='ARCHIVE_SEMANTIC'?'Копия записана, но не подтверждена проверкой.':'Не удалось выполнить операцию.',!cancelled,e.message);}
   finally{controller=null;for(const action of actions)action.disabled=false;backupButton.disabled=restoreButton.disabled=false;cancelBackup.hidden=true;copies.querySelector('[data-qw-action="bank-copies-cancel"]').hidden=true;}
  };
  // Ask the browser for a destination while a real user gesture is active.
  // Nonempty existing files are never overwritten. Browser-download fallback
  // retains the staged OPFS file because JS cannot observe download durability.
  const choose=async()=>{
   if(qoNativeDesktop){const selected=await qwBankRepository.pickZip64('write');if(!selected)throw new BankStorageError('Выбор файла отменён','CANCELLED');return selected;}
   if(typeof globalThis.showSaveFilePicker!=='function')return null;
   const handle=await showSaveFilePicker({suggestedName:'QuantumOffice-bank-'+Date.now()+'.qbank.zip',types:[{description:'Резервная копия банка',accept:{'application/zip':['.zip']}}]});
   if((await handle.getFile()).size!==0)throw Error('Выберите новый файл: исправная копия не будет перезаписана.');
   return handle;
  };
  const save=async(archive,handle,signal)=>{
   if(!archive.verified)throw Error('Архив не проверен');
   if(qoNativeDesktop){reportStatus('Копия сохранена.');return;}
   if(handle){
    bankGenerationCancel(signal);
    if((await handle.getFile()).size!==0)throw Error('Файл изменился после выбора. Перезапись запрещена.');
    const writer=await handle.createWritable();await archive.file.stream().pipeTo(writer,{signal});
    // Cancellation after a successful close is not an ordinary cancellation.
    const actual=await handle.getFile(),hash=async file=>{const h=globalThis.sha256.create(),r=file.stream().getReader();try{for(;;){const x=await r.read();if(x.done)return h.hex();h.update(x.value);}}finally{r.releaseLock();}};
    if(actual.size!==archive.bytes||await hash(actual)!==await hash(archive.file))throw Error('Файл записан, но повторная проверка не прошла. Сохраните временную копию.');
    await archive.dispose();reportStatus('Копия сохранена.');
   }else{
    bankGenerationCancel(signal);const url=await archive.downloadURL(),a=document.createElement('a');a.href=url;a.download='QuantumOffice-bank-'+Date.now()+'.qbank.zip';a.click();
    // Object URL and stage remain valid for the browser download. The user
    // must verify the downloaded file; do not claim filesystem durability.
    reportStatus('Архив проверен. Скачивание запрошено; проверьте файл на диске.');
   }
  };
  d.querySelector('[data-qw-action="bank-zip-backup"]').onclick=()=>run(async signal=>{reportStatus('Создание резервной копии…');const handle=await choose();const archive=qoNativeDesktop?await qwBankRepository.exportZip64(handle,{signal,onProgress:progress}):await qwBankRepository.exportZip64({signal,onProgress:progress});await save(archive,handle,signal);});
  const inspect=async(file,mode,signal,dispose=null)=>{
   await clear();panel.hidden=false;el('title').textContent='Проверка резервной копии банка';el('detail').textContent='Проверяем содержимое…';el('warning').textContent='';
   const inspection=await qwBankRepository.verifyZip64(file,{signal,onProgress:progress});
   const m=inspection.manifest;
   el('detail').textContent='Заданий: '+m.tasks+' · черновиков: '+inspection.drafts+' · размер копии: '+bytes(file.size);el('info').hidden=false;el('info-text').textContent='Ресурсов: '+m.rasterCount+' · редакций Ink: '+inspection.history+' · последовательность: '+m.sequence;
   el('warning').textContent='Дополнительное место: примерно '+bytes(inspection.estimatedAdditionalBytes)+' (приблизительная оценка). Прежний банк будет сохранён в защитной копии.'+(inspection.omittedDrafts.length?' Черновики, которых нет в архиве: '+inspection.omittedDrafts.map(x=>x.title||x.id).join('; ')+'. Они останутся в защитной копии.':'');
   if(mode){plan={file,inspection,dispose};el('accept-label').hidden=false;el('confirm').hidden=false;el('confirm').disabled=true;}
   else if(dispose)await dispose();
   reportStatus('Копия проверена. Банк не изменён.');
  };
  const select=mode=>{if(controller)return;if(qoNativeDesktop){void run(async signal=>{const file=await qwBankRepository.pickZip64('read');if(!file){reportStatus('Операция отменена');return;}const dispose=()=>qwBankRepository.releaseZip64(file);try{await inspect(file,mode,signal,dispose);}catch(e){await dispose();throw e;}});return;}restoreMode=mode;input.click();};
  d.querySelector('[data-qw-action="bank-zip-verify"]').onclick=()=>select(false);
  d.querySelector('[data-qw-action="bank-zip-restore"]').onclick=()=>select(true);
  input.onchange=()=>{const file=input.files?.[0];input.value='';if(file)void run(signal=>inspect(file,restoreMode,signal));};input.addEventListener('cancel',()=>reportStatus('Операция отменена'));
  el('accept').onchange=()=>{el('confirm').disabled=!el('accept').checked||!plan;};
  el('confirm').onclick=()=>run(async signal=>{
   if(!plan||!el('accept').checked)return;
   const chosen=plan;el('confirm').disabled=true;reportStatus('Восстановление банка…');
   const outcome=await qwBankRepository.restoreZip64(chosen.file,chosen.inspection,{signal,onProgress:progress});
   committed=outcome.restored===true;
   if(!committed||!outcome.verified){el('warning').textContent='Исход требует повторной проверки. Прежнее поколение сохранено. Откройте банк заново.';reportStatus(el('warning').textContent,true);return;}
   org=await qwBankRepository.organization();scope='all';selected.clear();drawDirectory();totalCount=(await qwBankSnapshotSmall()).count;facets=await qwBankRepository.listFacets(facetKeys);
   d.querySelector('#qw-bank-storage-count').textContent=qwBankStorageName+' · '+totalCount;fillCategories();pageOffset=0;previewId='';await refresh(0);
   await clear();panel.hidden=true;reportStatus('Банк восстановлен.');
  });
  const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;};
  const tempButton=d.querySelector('[data-qw-action="bank-zip-temporary"]');if(tempButton)tempButton.onclick=()=>run(async signal=>{
   await clear();panel.hidden=false;el('title').textContent='Временные архивы банка';
   const files=await qwBankRepository.listArchiveTemporaryFiles(),list=el('protection-list');
   el('detail').textContent='Временных файлов: '+files.length+' · '+bytes(files.reduce((n,x)=>n+x.bytes,0));
   el('warning').textContent='Не удаляйте единственную проверенную копию. Скачивание само по себе не подтверждает сохранность файла на диске.';
   const labels={writing:'Запись прервана или ещё выполняется',verified:'Проверен','download-pending':'Скачивание запрошено',unclassified:'Статус неизвестен'};
   for(const file of files){
    const row=document.createElement('div'),desc=document.createElement('p');desc.textContent=(labels[file.state]||file.state)+' · '+bytes(file.bytes)+' · '+(file.createdAt?new Date(file.createdAt).toLocaleString('ru-RU'):file.name);row.append(desc);
    if(file.exists){
     row.append(button('Проверить временный архив',()=>run(async signal=>{const f=await qwBankRepository.openArchiveTemporaryFile(file.name);await inspect(f,false,signal);})));
     row.append(button('Скачать временный архив',()=>run(async signal=>{
      const url=await qwBankRepository.downloadArchiveTemporaryFile(file.name,{signal,onProgress:progress});
      const a=document.createElement('a');a.href=url;a.download=file.name;a.click();
      // Retain until this page is closed; the browser provides no download ACK.
      reportStatus('Проверенный архив запрошен на скачивание. Проверьте файл на диске.');
     })));
    }
    row.append(button('Удалить временный файл',()=>run(async()=>{
     if(!confirm('Удалить эту временную копию? Убедитесь, что она не является единственной проверенной копией.'))return;
     await qwBankRepository.removeArchiveTemporaryFile(file.name,{confirmed:true});row.remove();reportStatus('Временный файл удалён по подтверждению.');
    })));list.append(row);
   }
   const detached=await qwBankRepository.listDetachedArchiveCandidates();
   if(detached.length){const p=document.createElement('p');p.textContent='Неподключённых кандидатных баз: '+detached.length+'. Они могут принадлежать другой вкладке. Автоматическое удаление запрещено.';list.append(p);}
  });
  d.querySelector('[data-qw-action="bank-zip-protections"]').onclick=()=>run(async signal=>{
   await clear();panel.hidden=false;el('title').textContent='Защитные копии банка';el('detail').textContent='Прежние банки не удаляются автоматически.';el('warning').textContent='Восстановление заменяет банк целиком. Черновики не объединяются автоматически.';
   const snapshots=await qwBankRepository.listProtectiveSnapshots(),list=el('protection-list');
   if(!snapshots.length)list.textContent='Защитных копий пока нет.';
   for(const snapshot of snapshots){
    const row=document.createElement('div'),desc=document.createElement('p');
    if(snapshot.available===false){desc.textContent='Защитная копия недоступна: '+(snapshot.warning||snapshot.name);row.append(desc);list.append(row);continue;}desc.textContent=new Date(snapshot.protectedAt).toLocaleString('ru-RU')+' · заданий: '+snapshot.tasks+' · черновиков: '+snapshot.drafts.length+' · номер: '+snapshot.sequence;row.append(desc);
    row.append(button('Скачать копию',()=>run(async signal=>{const handle=await choose(),a=qoNativeDesktop?await qwBankRepository.exportProtectiveSnapshot(snapshot.name,handle,{signal,onProgress:progress}):await qwBankRepository.exportProtectiveSnapshot(snapshot.name,{signal,onProgress:progress});await save(a,handle,signal);})));
    row.append(button('Восстановить эту копию',()=>run(async signal=>{if(qoNativeDesktop){const handle=await choose();const a=await qwBankRepository.exportProtectiveSnapshot(snapshot.name,handle,{signal,onProgress:progress});await save(a,handle,signal);reportStatus('Копия сохранена. Выберите её для восстановления.');const file=await qwBankRepository.pickZip64('read');if(!file){reportStatus('Операция отменена');return;}const dispose=()=>qwBankRepository.releaseZip64(file);try{await inspect(file,true,signal,dispose);}catch(e){await dispose();throw e;}return;}const a=await qwBankRepository.exportProtectiveSnapshot(snapshot.name,{signal,onProgress:progress});try{await inspect(a.file,true,signal,a.dispose);}catch(e){await a.dispose();throw e;}})));
    for(const draft of snapshot.drafts)row.append(button('Извлечь черновик: '+(draft.title||draft.id),()=>run(async()=>{
     const value=await qwBankRepository.readProtectiveDraft(snapshot.name,draft.id);if(!value)throw Error('Черновик не найден');
     const {token,...data}=value;await download('Ink-recovery-'+draft.id+'.json',JSON.stringify(data),'application/json');reportStatus('Проверенный аварийный файл черновика запрошен на скачивание. Банк не изменён.');
    })));
    list.append(row);
   }
  });
 }
 d.addEventListener('close',()=>{clearTimeout(searchTimer);backupController?.abort();restoreController?.abort();qwBankRepository.cancelRestore();});
 cancelBackup.onclick=()=>{backupController?.abort();};
 async function bankMakeCopy(protect=false){
  if(backupController)throw Error('Операция резервного копирования уже выполняется');
  const ctrl=new AbortController();backupController=ctrl;
  backupButton.disabled=true;restoreButton.disabled=true;cancelBackup.hidden=false;
  try{
   const archive=await qwBankRepository.createVerifiedBackup({
    signal:ctrl.signal,onProgress:message=>reportStatus(message)
   });
   if(ctrl.signal.aborted)throw Error('Операция отменена');
   reportStatus('Проверен SHA-256. Подготовка скачивания…');
   await new Promise(resolve=>setTimeout(resolve,0));
   const text=JSON.stringify(archive);
   if(ctrl.signal.aborted)throw Error('Операция отменена');
   const saved=await download((protect?'QuantumOffice_банк_защитная_копия_':'QuantumOffice_банк_SHA256_')+
    new Date().toISOString().slice(0,10)+'.qwbank',text,'application/json;charset=utf-8');
   if(qoNativeDesktop&&saved!==true)throw Error('Файл не сохранён');
   reportStatus(qoNativeDesktop?'Архив проверен SHA-256 и сохранён.':'Архив проверен SHA-256, скачивание запрошено. Проверьте, что файл появился на диске.');
   return archive;
  }finally{
   backupController=null;backupButton.disabled=false;restoreButton.disabled=false;cancelBackup.hidden=true;
  }
 }
 backupButton.onclick=async()=>{
  copies.close();try{await bankMakeCopy();}
  catch(e){reportStatus('Копия не создана: '+e.message,true);}
 };
 function dismissRestore(){
  if(restoreBusy){restoreController?.abort();reportStatus('Прерывание восстановления…');return;}
  resetRestoreReview();
 }
 function resetRestoreReview(){
  review.hidden=true;restorePlan=null;protectionRequested=false;accept.checked=false;confirmRestore.disabled=true;
  qwBankRepository.cancelRestore();
 }
 d.querySelector('#qw-bank-restore-dismiss').onclick=dismissRestore;
 restoreButton.onclick=()=>{dismissRestore();(copies.close(),restoreFile.click());};
 restoreFile.onchange=()=>{const file=restoreFile.files?.[0];restoreFile.value='';if(file)void inspectBankFile(file);};
 async function inspectBankFile(file){
  restoreButton.disabled=true;
  try{
   if(file.size>260_000_000)throw Error('Архив слишком большой (максимум 260 МБ)');
   reportStatus('Чтение файла, проверка структуры и SHA-256…');
   const inspected=await qwBankRepository.inspectRestore(await file.text());
   if(!d.isConnected){qwBankRepository.cancelRestore();return;}
   restorePlan=inspected;protectionRequested=false;accept.checked=false;
   details.textContent='Создан: '+new Date(inspected.createdAt).toLocaleString('ru-RU')+
    ' · заданий: '+inspected.count+' · формат v'+inspected.version+
    ' · SHA-256 проверен · '+Math.ceil(inspected.bytes/1024)+' КБ';
   const hasOld=inspected.mode==='replace';
   warning.textContent=hasOld?
    'Банк содержит задания или архив рукописей ('+inspected.currentCount+' заданий). Замена необратима без отдельной копии. Перед заменой скачайте защитную копию и проверьте её на диске.':
    'Банк пуст. Записи и постоянные номера будут восстановлены из проверенного архива.';
   protectButton.hidden=!hasOld;
   acceptLabel.hidden=!hasOld;
   confirmRestore.textContent=hasOld?'Заменить существующий банк':'Восстановить в пустой банк';
   confirmRestore.disabled=hasOld;
   review.hidden=false;
   reportStatus('Архив проверен, данные не изменены. Выберите действие.');
  }catch(e){dismissRestore();reportStatus('Восстановление запрещено: '+e.message,true);}
  finally{restoreButton.disabled=false;}
 };
 protectButton.onclick=async()=>{
  try{
   await bankMakeCopy(true);
   protectionRequested=true;
   warning.textContent='Защитный файл запрошен на скачивание. Убедитесь, что он сохранён и открывается, прежде чем продолжать.';
   confirmRestore.disabled=!accept.checked;
  }catch(e){reportStatus('Не удалось подготовить защитную копию: '+e.message,true);}
 };
 accept.onchange=()=>{confirmRestore.disabled=!protectionRequested||!accept.checked;};
 confirmRestore.onclick=async()=>{
  if(restoreBusy||!restorePlan)return;
  const plan=restorePlan,mode=plan.mode;
  if(mode==='replace'&&(!protectionRequested||!accept.checked))return;
  if(mode==='replace'&&!confirm('Заменить '+plan.currentCount+
   ' существующих заданий на '+plan.count+
   ' из проверенной копии? Отмена после записи невозможна.'))return;
  restoreBusy=true;confirmRestore.disabled=true;restoreButton.disabled=true;
  restoreController=new AbortController();let committed=null;
  try{
   reportStatus('Атомарное восстановление '+qwBankStorageName+'. Можно нажать «Отмена», чтобы прервать незавершённую транзакцию.');
   const outcome=await qwBankRepository.restoreVerifiedBackup({token:plan.token,mode,signal:restoreController.signal});committed=outcome;resetRestoreReview();
   org=await qwBankRepository.organization();scope='all';selected.clear();drawDirectory();
   totalCount=(await qwBankSnapshotSmall()).count;facets=await qwBankRepository.listFacets(facetKeys);
   d.querySelector('#qw-bank-storage-count').textContent=qwBankStorageName+' · '+totalCount;
   fillCategories();pageOffset=0;previewId='';await refresh(0);
   reportStatus('Восстановлено и повторно проверено: '+outcome.restored+' заданий. Счётчик номеров сохранён.');
  }catch(e){
   resetRestoreReview();
   reportStatus((committed?'Банк уже восстановлен: '+committed.restored+'. Повторно откройте каталог; не удалось обновить список: ':'Восстановление не подтверждено. Повторно выберите копию для проверки: ')+e.message,true);
  }finally{restoreController=null;restoreBusy=false;restoreButton.disabled=false;}
 };

 d.querySelector('[data-qw-action="bank-export"]').onclick=async()=>{
  try{
   reportStatus('Подготовка экспорта…');
   const payload=await qwBankRepository.exportBank();
   const saved=await download('QuantumOffice_банк_заданий.qwbank',JSON.stringify(payload,null,2),'application/json');
   if(qoNativeDesktop&&saved!==true){reportStatus('QWBANK не сохранён: отмена или ошибка записи.',true);return;}
   reportStatus(qoNativeDesktop?'QWBANK сохранён. Это отдельная копия данных.':'Скачивание QWBANK запрошено. Проверьте файл на диске.');
  }catch(e){reportStatus('Экспорт не выполнен: '+e.message,true);status('Банк: '+e.message,true);}
 };
 d.querySelector('[data-qw-action="bank-clean-assets"]').onclick=async()=>{
  try{
   const before=await qwBankRepository.assetDiagnostics();
   if(!before.orphans){reportStatus('Неиспользуемых изображений нет.');return;}
   if(!confirm('Удалить '+before.orphans+' неиспользуемых изображений? Используемые задания останутся без изменений.'))return;
   const result=await qwBankRepository.assetDiagnostics({clean:true});reportStatus('Удалено неиспользуемых изображений: '+result.deleted);
  }catch(error){reportStatus('Очистка не выполнена: '+error.message,true);}
 };
 const fileInput=d.querySelector('#qw-bank-import-file');
 d.querySelector('[data-qw-action="bank-import"]').onclick=()=>fileInput.click();
 fileInput.onchange=async()=>{
  const file=fileInput.files?.[0];fileInput.value='';if(!file)return;
  try{
   if(file.size>240_000_000)throw Error('Файл больше 240 МБ — проверьте тип архива');
   reportStatus('Проверка файла и импорт…');
   const imported=await qwBankRepository.importBank(JSON.parse(await file.text()));
   totalCount=(await qwBankSnapshotSmall()).count;
   facets=await qwBankRepository.listFacets(facetKeys);
   d.querySelector('#qw-bank-storage-count').textContent=qwBankStorageName+' · '+totalCount;
   fillCategories();pageOffset=0;previewId='';await refresh(0);
   reportStatus('Сохранено: '+imported.imported+' · пропущено совпадений: '+imported.skipped+(imported.classificationConflicts?' · различается классификация: '+imported.classificationConflicts+' (локальная сохранена)':'')+(imported.yearConflicts?' · различаются годы актуальности: '+imported.yearConflicts+' (локальные сохранены)':''));
  }catch(error){
   reportStatus('Импорт не выполнен: '+error.message,true);
   status('Импорт банка: '+error.message,true);
  }
 };
 // TASK166.3 final: one in-flight hydration per dialog. Capture document identity,
 // not just its ID (reopening the same file also creates a different model).
 const canAdd=()=>d.isConnected&&d.open&&sameWorkspace();
 async function loadAndAdd(ids,{replace=false,single=false}={}){
  if(addPending||!canAdd()||!ids.length)return;
  const filterYear=pick('examYear'),filterExam=pick('exam');
  const modelYear=/^\d{4}$/.test(filterYear)?Number(filterYear):!replace?qwDoc.examYear:undefined;
  const modelExam=filterExam==='all'?(qwDoc.examYear&&!replace?qwDoc.exam:null):filterExam;
  addPending=true;d.setAttribute('aria-busy','true');markSelection();
  reportStatus('Загрузка выбранных заданий и изображений…');
  try{
   const found=[];let size=0;
   for(let i=0;i<ids.length;i+=12){
    if(!canAdd())return;
    const batch=await Promise.all(ids.slice(i,i+12).map(id=>qwBankRepository.getTask(id)));
    for(const row of batch)size+=new TextEncoder().encode(JSON.stringify(row?.task)||'').length;
    if(size>QW_LIMITS.bytes)throw Error('Выбранные задания превышают 18 МБ. Разделите проект на части.');
    found.push(...batch);
    if(ids.length>12)reportStatus('Загружено заданий '+found.length+' из '+ids.length+'…');
   }
   if(!canAdd())return;
   if(found.some((entry,i)=>!entry||entry.id!==ids[i]||!entry.task))
    throw Error('Выбранное задание недоступно. Ничего не добавлено.');
   if(modelYear){
    const exam=modelExam||found[0].exam;
    const incompatible=found.filter(e=>e.exam!==exam||!bankValidateExamYears(e).includes(modelYear)).length;
    if(incompatible)throw Error('Не соответствуют выбранной модели: '+incompatible+'. Ничего не добавлено.');
    if(!replace&&qwDoc.tasks.length&&(qwDoc.examYear!==modelYear||qwDoc.exam!==exam))throw Error('Текущая работа не относится к выбранной модели. Создайте новый вариант.');
   }
   // Unmigrated legacy rows may still contain invalid raster data. Do not
   // append an incomplete task even if its database read was successful.
   for(const image of new Set(found.filter(e=>e.task.figure==='image').map(e=>e.task.image))){
    if(!image)throw Error('Изображение недоступно. Ничего не добавлено.');
    await qwImage(image);
    if(!canAdd())return;
   }
   if(modelYear){
    const exam=modelExam||found[0].exam;
    const fresh=new Map((await qwBankRepository.listYearTargets({exam,examYear:String(modelYear)})).map(e=>[e.id,e.revision]));
    if(!canAdd())return;
    const stale=found.filter(e=>fresh.get(e.id)!==e.revision).length;
    if(stale)throw Error('Актуальность или содержание изменились: '+stale+'. Ничего не добавлено.');
    if(!replace&&qwDoc.tasks.some(t=>t.source?.kind!=='bank'||!fresh.has(t.source.id)))throw Error('В текущей работе есть задания без подтверждения актуальности. Создайте новый вариант.');
   }
   const sources=await Promise.all(found.map(async entry=>{
    const source=qwBankSource(entry);
    if(globalThis.crypto?.subtle)source.textBase=await qwBankTextBase(entry.task);
    return source;
   }));
   if(canAdd()){
    if(pick('examYear')!==filterYear||pick('exam')!==filterExam)throw Error('Фильтр изменился. Повторите выбор.');
    addTasks(found,sources,replace,single,modelYear);
   }
  }catch(error){
   if(canAdd())reportStatus('Добавление не выполнено: '+error.message,true);
  }finally{
   addPending=false;d.removeAttribute('aria-busy');
   if(d.isConnected&&d.open)markSelection();
  }
 }
 function addTasks(choices,sources,replace=false,single=false,modelYear){
  if(!canAdd())return;
  if(!choices.length)return;
  if(replace&&qwDoc.tasks.length&&!confirm('Заменить текущую работу выбранными заданиями? Сначала сохраните QWORK при необходимости.'))return;
  const copies=choices.map((entry,i)=>{
   const t=structuredClone(entry.task);t.id=qwId();t.source=sources[i];
   if(single&&!modelYear&&!qwExamPublication(qwDoc)){if(qwGradeList(entry.grade).length>1)t.grade=entry.grade;return t;}
   t.grade=entry.grade;t.exam=entry.exam;t.topic=entry.topic;t.subtopic=entry.subtopic;
   t.part=entry.part?'Часть '+entry.part:'';
   return t;
  });
  // Validate the combined project before touching the draft or its undo history.
  let next;
  if(replace){
    const result=qwProject();result.layout='booklet';
    const subject=choices.every(x=>x.subject===choices[0].subject)?choices[0].subject:'mixed';
    result.subject=Object.hasOwn(QW_SUBJECTS,subject)?subject:'mixed';
    const year=choices.every(x=>x.year&&x.year===choices[0].year)?choices[0].year:'';
    const exam=choices.every(x=>x.exam===choices[0].exam)?choices[0].exam:'general';
    result.exam=exam==='oge'?'oge':'ege';if(modelYear)result.examYear=modelYear;
    result.grade=choices.every(x=>x.grade===choices[0].grade)?choices[0].grade:'11';
    result.title=(exam==='ege'?'Аналоги ЕГЭ':exam==='oge'?'Аналоги ОГЭ':'Сборник заданий')+(year?' '+year:'');
    result.printSettings={...qwPrintSettings(),profile:'exam',fontPt:10.5,showTitle:true,titleText:result.title,
      showMeta:false,showVariant:false,bodyFont:'serif',titleFont:'sans'};
    result.tasks=copies;next=result;
  }else next={...qwDoc,...(modelYear?{examYear:modelYear,exam:choices[0].exam}:{}),tasks:[...qwDoc.tasks,...copies]};
  qwValidate(next);
  if(bankPage==='bank'){qwBankViewState=viewState();qwBankWorkReturn=next.id;}
  qwChange(()=>{qwDoc=next;qwSelected=copies[0].id;});
  d.close();
  if(bankPage==='bank')route('work');
  if(replace)qwPreview();
 }
 function filterChanged(delay=0){
  clearTimeout(searchTimer);
  // Invalidate both outstanding queries and preview loads at input time, even
  // while the replacement search is still waiting for its debounce interval.
  ++requestSequence;++previewSequence;
  previewId='';pageOffset=0;
  setQueryPending(true);
  if(delay)searchTimer=setTimeout(()=>void refresh(0),delay);
  else void refresh(0);
 }
 const searchInput=get('search'),chipHost=d.querySelector('[data-bank-active-filters]');
 function drawActiveFilters(){
  const titles={olympiad:'Категория',subject:'Предмет',grade:'Класс',exam:'Экзамен',topic:'Тема',subtopic:'Подтема',year:'Год',examYear:'Актуальность',part:'Часть',slot:'Номер',difficulty:'Сложность',type:'Тип',origin:'Источник',inkReady:'Решение'};
  const list=qwActiveQueryBadges(filterKeys,pick,(k,v)=>titles[k]+': '+(k==='subject'?(bankSubjects.find(x=>x[0]===v)?.[1]||v):get(k).selectedOptions[0]?.textContent||v),searchInput.value,filterTags.values,scope==='all'?'':scope==='recent'?'Недавние':scope==='favorites'?'Избранное':group()?.name||'Подборка');
  chipHost.hidden=!list.length;chipHost.replaceChildren();
  for(const [k,text] of list){const b=document.createElement('button');b.type='button';b.dataset.removeFacet=k;b.setAttribute('aria-label','Снять фильтр: '+text);b.title='Снять фильтр: '+text;const label=document.createElement('span');label.textContent=text;b.append(label);b.insertAdjacentHTML('beforeend',qoWorkIcon('x',16));chipHost.append(b);}
 }
 chipHost.onclick=e=>{const b=e.target.closest('[data-remove-facet]');if(!b)return;const k=b.dataset.removeFacet;
  if(k==='__scope'){scope='all';drawDirectory();}else if(k==='__search')searchInput.value='';else if(k==='__tags')filterTags.reset();else if(k==='subject')setSubject('all');else if(filterKeys.includes(k))get(k).value='all';else return;
  searchInput.focus({preventScroll:true});filterChanged();
 };
 get('sort').onchange=()=>filterChanged();
 searchInput.addEventListener('input',event=>{if(!event.isComposing)filterChanged(180);});
 searchInput.addEventListener('compositionend',()=>filterChanged(180));
 get('filters').addEventListener('change',event=>{if(event.target.matches('select'))filterChanged();});
 const subjectButtons=[...d.querySelectorAll('[data-bank-subject]')];
 function setSubject(subject){
  get('subject').value=subject;
  for(const button of subjectButtons)button.setAttribute('aria-pressed',String(button.dataset.bankSubject===subject));
 }
 for(const button of subjectButtons)button.onclick=()=>{
  if(pick('subject')===button.dataset.bankSubject)return;
  setSubject(button.dataset.bankSubject);filterChanged();
 };
 d.querySelector('[data-bank-reset]').onclick=()=>{
  const query=readFilters();
  if(workspace.classList.contains('qw-show-statistics'))closeStatistics();
  if(scope!=='all'){scope='all';drawDirectory();}else if(!searchInput.value&&!query.tags.length&&pick('tag-mode')==='all'&&filterKeys.every(key=>query[key]==='all'))return;
  for(const key of filterKeys)get(key).value='all';
  filterTags.reset();get('tag-mode').value='all';setSubject('all');searchInput.value='';filterChanged();
 };
 d.querySelectorAll('[data-bank-page]').forEach(button=>button.onclick=()=>{
  if(workspace.classList.contains('qw-bank-query-pending'))return;
  clearTimeout(searchTimer);
  ++previewSequence;
  pageOffset=Math.max(0,pageOffset+(button.dataset.bankPage==='next'?pageSize:-pageSize));
  void refresh(0);
 });
 d.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const openMenu=menus.find(menu=>menu.open);
  if(openMenu){
   event.preventDefault();event.stopPropagation();openMenu.open=false;openMenu.querySelector('summary').focus();
  }else if(d.classList.contains('qw-bank-expanded')){
   event.preventDefault();event.stopPropagation();setEnlarged(false);
  }else if(bankPage==='bank'){
   event.preventDefault();route(qoBankReturnPage);
  }
 });
 d.addEventListener('change',e=>{
  const checkbox=e.target.closest('[data-bank-select]');
  if(!checkbox)return;
  const id=checkbox.dataset.bankSelect;
  if(checkbox.checked){selected.set(id,true);}
  else selected.delete(id);
  markSelection();
 });
 const bulk=d.querySelector('[data-bank-year-operation]');let bulkTargets=[],bulkBusy=false;
 bulk.insertAdjacentHTML('afterend','<section class="qw-bank-year-operation qw-class-operation" data-bank-class-operation hidden><div class="qw-class-summary"><strong>Классификация</strong><output></output></div><label class="qw-class-mode">Операция<select data-class-mode><option value="add">Добавить теги</option><option value="remove">Удалить теги</option><option value="olympiad">Назначить олимпиадными</option><option value="grades">Задать классы</option></select></label><div class="qw-class-parameters">'+qwTagControl('Теги для выбранных заданий')+qwGradeControl('')+'</div><div class="qw-class-actions"><button data-qo-command="primary" type="button" class="qw-primary" data-class-apply>Применить</button><button data-qo-command="command" type="button" data-class-cancel>Отмена</button></div></section>');
 const classPanel=d.querySelector('[data-bank-class-operation]'),classMode=classPanel.querySelector('select');
 const classTagControl=classPanel.querySelector('[data-tag-control]'),classTags=qwBindTags(classTagControl,[],()=>facets.tags,()=>{});
 const gradeControl=classPanel.querySelector('fieldset'),classGrade=qwBindGrades(gradeControl);
 classMode.onchange=()=>{gradeControl.hidden=classMode.value!=='grades';classTagControl.hidden=!['add','remove'].includes(classMode.value);};
 classPanel.querySelector('[data-class-cancel]').onclick=()=>{classPanel.hidden=true;};
 classPanel.querySelector('[data-class-apply]').onclick=async()=>{
  if(bulkBusy||!canAdd())return;
  try{
   if(!classTagControl.hidden&&!classTags.commit())return;
   const mode=classMode.value,values=mode==='grades'?qwGradeList(classGrade.value).map(Number):mode==='olympiad'?[]:classTags.values;
   bulkBusy=true;classPanel.inert=true;
   const result=await qwBankRepository.updateClassification(bulkTargets,mode,values);
   if(!canAdd())return;
   await qwBankSnapshotSmall();facets=await qwBankRepository.listFacets(facetKeys);fillCategories();previewId='';await refresh();
   classPanel.hidden=true;reportStatus('Классификация обновлена: '+result.changed+' из '+bulkTargets.length);
  }catch(e){reportStatus(e.message,true);}finally{bulkBusy=false;classPanel.inert=false;}
 };
 const syncSelection=()=>{for(const box of list.querySelectorAll('[data-bank-select]'))box.checked=selected.has(box.dataset.bankSelect);markSelection();};
 async function selectAllResults(){
  if(addPending||bulkBusy)return;
  const query=readFilters(),token=requestSequence;
  try{
   let targets=await matchingTargets(query);if(scopeIds()){const allowed=new Set(scopeIds());targets=targets.filter(t=>allowed.has(t.id));}
   if(!canAdd()||token!==requestSequence)return;
   if(!targets.length||!confirm('Выбрать все '+targets.length+' заданий по текущему фильтру?'))return;
   if(pick('sort')==='reverse')targets.reverse();
   targets.forEach(t=>selected.set(t.id,true));syncSelection();
  }catch(e){reportStatus(e.message,true);}
 }
 async function openYears(classify=false){
  if(bulkBusy||addPending||!selected.size)return;
  const ids=new Set(selected.keys());
  try{
   const targets=(await qwBankRepository.listYearTargets({})).filter(t=>ids.has(t.id));
   if(!canAdd())return;if(targets.length!==ids.size)throw Error('Некоторые задания удалены. Повторите выбор.');
   bulkTargets=targets;classPanel.hidden=!classify;bulk.hidden=classify;
   if(classify){classPanel.querySelector('output').textContent='Выбрано: '+targets.length;classTags.reset();classMode.value='add';for(const box of classPanel.querySelectorAll(':checked'))box.checked=false;classGrade.value='';classMode.onchange();return;}
   bulk.querySelector('[data-bank-year-target-count]').textContent='Выбрано: '+targets.length;
   bulk.querySelector('[data-bank-year-values]').value='';bulk.querySelector('[data-bank-year-mode]').value='add';bulk.hidden=false;
  }catch(e){reportStatus(e.message,true);}
 }
 bulk.querySelector('[data-bank-year-cancel]').onclick=()=>{if(!bulkBusy)bulk.hidden=true;};
 bulk.querySelector('[data-bank-year-apply]').onclick=async()=>{
  if(bulkBusy||!canAdd())return;
  try{
   const years=qwParseYearInput(bulk.querySelector('[data-bank-year-values]').value),mode=bulk.querySelector('[data-bank-year-mode]').value;
   if(mode!=='replace'&&!years.length)throw Error('Введите годы');
   if(mode==='replace'&&!confirm('Заменить все годы актуальности у '+bulkTargets.length+' заданий?'))return;
   bulkBusy=true;bulk.inert=true;const result=await qwBankRepository.updateExamYears(bulkTargets,mode,years);
   if(!canAdd())return;bulk.hidden=true;await qwBankSnapshotSmall();facets=await qwBankRepository.listFacets(facetKeys);fillCategories();previewId='';await refresh();
   reportStatus('Актуальность обновлена: '+result.changed+' из '+bulkTargets.length);
  }catch(e){reportStatus('Актуальность: '+e.message,true);}
  finally{bulkBusy=false;bulk.inert=false;}
 };
 d.onclick=e=>{
  const action=e.target.closest('[data-qw-action]')?.dataset.qwAction;
  if(e.target.closest('[data-bank-select-page]')){xs.forEach(x=>selected.set(x.id,true));syncSelection();return;}
  if(e.target.closest('[data-bank-select-all]')){void selectAllResults();return;}
  if(e.target.closest('[data-bank-clear-selection]')){selected.clear();syncSelection();return;}
  if(action==='bank-years'||action==='bank-classify'){void openYears(action==='bank-classify');return;}
  if(!e.target.closest('summary'))for(const menu of menus)if(menu.open)menu.open=false;
  if(workspace.classList.contains('qw-bank-query-pending')&&e.target.closest('.qw-bank-catalogue-results,.qw-bank-catalogue-preview'))return;
  const fav=e.target.closest('[data-star]');if(fav){const id=fav.dataset.star;changeOrg(next=>{next.favorites=next.favorites.includes(id)?next.favorites.filter(x=>x!==id):[...next.favorites,id];});return;}
  if(action==='bank-new'){qwBankEdit(null,null,viewState());return;}
  const row=e.target.closest('[data-bank-entry]');
  if(row&&(!e.target.closest('button,input')||e.target.closest('[data-bank-view]'))){
   activeId=row.dataset.bankEntry;const opened=activeId;void showPreview();changeOrg(next=>{next.recent=[opened,...next.recent.filter(id=>id!==opened)].slice(0,20000);},false);return;
  }
  if(e.target.closest('[data-bank-enlarge]')){setEnlarged(!d.classList.contains('qw-bank-expanded'));return;}
  if(e.target.closest('[data-bank-paper]')){setPaperView(!paperView);return;}
  if(action==='bank-solve-selection'){
   const ids=ordered([...selected.keys()]);if(!ids.length)return;
   const view=viewState();void qwBankEdit(ids[0],null,{...view,__inkQueue:ids,__inkIndex:0},null,'comment');return;
  }
  if(action==='bank-assemble'){void loadAndAdd(ordered([...selected.keys()]),{replace:true});return;}
  if(action==='bank-add-selection'){void loadAndAdd(ordered([...selected.keys()]));return;}
  const ink=e.target.closest('[data-bank-ink]');
  if(ink){const view=viewState();if(bankPage==='bank')qwBankViewState=view;void qwBankEdit(ink.dataset.bankInk,null,view,null,'comment').catch(e=>reportStatus(e.message,true));return;}
  const edit=e.target.closest('[data-bank-edit]');
  if(edit){const view=viewState();if(bankPage==='bank')qwBankViewState=view;qwBankEdit(edit.dataset.bankEdit,null,view);return;}
  const add=e.target.closest('[data-bank-add],[data-diag-bank],[data-diag-publish]'),del=e.target.closest('[data-bank-delete]');
  if(add){
   if(addPending||!canAdd())return;
   const bankId=add.dataset.bankAdd;
   if(bankId){void loadAndAdd([bankId],{single:true});return;}
   const publish=add.hasAttribute('data-diag-publish');
   const item=diagnostic.find(x=>x.id===(publish?add.dataset.diagPublish:add.dataset.diagBank));
   if(item)void qwDiagnosticTransfer([item],publish?'bank':'work',add,()=>{if(d.isConnected&&d.open)d.close();});
   else reportStatus('Личный вопрос не найден',true);
  }
  if(del&&confirm('Удалить задание из личного банка?')){
   const entry=xs.find(x=>x.id===del.dataset.bankDelete);
   if(!entry)return;
   void (async()=>{
    try{
     await qwBankRepository.deleteTask(entry.id,entry.revision);org=await qwBankRepository.organization();drawDirectory();
     totalCount=(await qwBankSnapshotSmall()).count;
     facets=await qwBankRepository.listFacets(facetKeys);
     d.querySelector('#qw-bank-storage-count').textContent=qwBankStorageName+' · '+totalCount;
     selected.delete(entry.id);if(activeId===entry.id)activeId='';
     fillCategories();previewId='';await refresh();
     reportStatus('Удаление подтверждено базой данных.');
    }catch(e){reportStatus('Удаление не выполнено: '+e.message,true);status(e.message,true);}
   })();
  }
 };
 fillCategories(previousFilters);
 setSubject(subjectButtons.some(button=>button.dataset.bankSubject===previousFilters.subject)?previousFilters.subject:'all');
 for(const key of filterKeys){
  if(key==='subject')continue;
  const input=get(key),value=previousFilters[key];
  if([...input.options].some(option=>option.value===value))input.value=value;
 }
 searchInput.value=previousFilters.search||'';
 d.querySelector('.qw-bank-extra-filters').open=!!previousFilters.__advanced||advancedKeys.some(key=>pick(key)!=='all');
 get('filters').scrollTop=previousFilters.__navScroll||0;
 void refresh(previousFilters.__scroll??0);
 // One-shot handoff from the Office archive review. This is the same integrity
 // check, protection and explicit confirmation used by the manual file picker.
 if(qoOfficeBankHandoff&&page==='bank'){const chosen=qoOfficeBankHandoff;qoOfficeBankHandoff=null;await inspectBankFile(chosen);}
}
function qwExample(subject='physics'){
 const d=qwProject();d.title=subject==='math'?'Математика · тренировочная работа':'Физика · движение и тепловые явления';d.subject=subject;d.topic='Тренировочный вариант';d.instructions='Запишите краткие ответы и оформите решения. Графики и схемы используйте для обоснования.';
 const data=subject==='math'?[['short','Вычислите \\(\\frac{3}{4}+\\frac{1}{8}\\).','7/8'],['extended','Решите уравнение \\(x^{2}-5x+6=0\\). Обоснуйте ответ.','2; 3'],['graph','По графику определите значение y при x = 4.','6'],['diagram','На рисунке изображён прямоугольный треугольник ABC. Катеты AB = 6 см и AC = 4 см. Найдите его площадь.','12 см²'],['blanks','Заполните: \\(\\sqrt{81}\\) = [[blank:3]], \\(2^{5}\\) = [[blank:4]].','9; 32'],['combined','По графику функции определите промежутки возрастания и убывания, найдите наибольшее значение. Обоснуйте ответ.','Возрастает на [0; 2], убывает на [6; 9], наибольшее значение — 6.']]:[['short','Тело прошло 120 м за 15 с. Найдите среднюю скорость \\(v=\\frac{s}{t}\\), м/с.','8'],['extended','Воду массой 2 кг нагрели от 20 °C до 30 °C. Удельная теплоёмкость воды 4200 Дж/(кг·°C). Найдите количество теплоты и запишите формулу \\(Q=cm\\Delta t\\).','84 000 Дж'],['graph','На рисунке приведена зависимость скорости от времени. Найдите путь за первые 6 с.','30 м'],['diagram','На тело действуют две силы. Изобразите и опишите направление равнодействующей.','Вдоль большей силы'],['blanks','Заполните обозначения: сила — [[blank:3]], энергия — [[blank:3]], единица давления — [[blank:4]].','F; E; Па'],['combined','Ученик исследовал движение тележки по горизонтальной дорожке. Датчик регистрировал скорость через равные промежутки времени, а программа построила график зависимости v(t). Направление движения тележки приняли за положительное. Во время опыта тележка разгонялась, затем некоторое время двигалась с постоянной скоростью и наконец тормозила. Масса тележки и состояние поверхности дорожки не менялись.\n\nПеред началом работы ученик проверил показания датчика на неподвижной тележке. Опыт повторили три раза при одинаковых настройках привода. Полученные графики имели одинаковую форму, однако отдельные показания скорости немного различались. На рисунке приведён один из результатов измерений; значения времени указаны в секундах, скорости — в метрах в секунду.\n\nа) Укажите интервал равномерного движения и значение скорости на нём. б) Сравните модули ускорения при разгоне и торможении. в) Найдите путь тележки за весь показанный промежуток времени и объясните геометрический смысл расчёта. г) Предложите способ оценки погрешности результата по повторным измерениям.','Равномерное движение от 2 до 6 с; скорость 6 м/с. Модули ускорения: 3 м/с² при разгоне и 2 м/с² при торможении. Площадь под графиком — путь; за 9 с путь равен 39 м. Погрешность можно оценить по разбросу повторных измерений.']];
 d.tasks=data.map(([type,prompt,answer],i)=>{const q=qwTask(type);q.prompt=prompt;q.answer=answer;q.criteria='1 балл — правильная зависимость; 1 балл — обоснование.';q.comment='Допустим другой обоснованный способ решения.';q.graph.points=[{x:0,y:0,label:'A'},{x:2,y:6,label:'B'},{x:6,y:6,label:'C'},{x:9,y:0,label:'D'}];if(subject==='math'){q.graph.xlabel='x';q.graph.ylabel='y';}q.diagram=[{kind:'rect',x:180,y:120,x2:330,y2:220,label:'Тело'},{kind:'arrow',x:330,y:170,x2:470,y2:170,label:'F₁'},{kind:'arrow',x:180,y:170,x2:80,y2:170,label:'F₂'}];if(subject==='math'){q.diagram=qwValidateDiagram([{kind:'rightTriangle',x:130,y:70,x2:390,y2:260,label:'',vertices:[{x:130,y:260,label:'A'},{x:390,y:260,label:'B'},{x:130,y:70,label:'C'}],edgeLabels:['6 см','','4 см']}]);if(type==='graph'){Object.assign(q.graph,{xmin:-5,xmax:5,ymin:0,ymax:10,curveFamily:'quadratic',xlabel:'x',ylabel:'y',points:[]});q.graph.curve={...q.graph.curve,a:.375,b:0,c:0};}}if(i>3)q.part='Часть 2';if(type==='combined'){q.position='below';q.figureWidth=360;q.solutionHeight=170;}return q;});return d;
}
function qwSolidSettings(o){
 const labels={...qwSolidDimensionLabels,side:'Сторона основания',radius:o.solid.topRadius?'Радиус снизу':'Радиус',topRadius:'Радиус сверху',topSide:'Сторона сверху'};
 if(o.solid.topSide)labels.side='Сторона снизу';
 const field=(key,label,val,min,max)=>'<label class="qo-field qo-field--compact">'+label+'<input type="number" step="any" min="'+min+'" max="'+max+'" data-solid="'+key+'" value="'+Number(val.toFixed(5))+'"></label>';
 const p=o.solid,dimensions=Object.keys(QW_SOLIDS_ALL[o.kind][1]);
 return '<section class="sci-property-section qo-parameter-group"><h3>Размеры модели</h3>'+(dimensions.length?'<div class="qw-primitive-settings">'+dimensions.map(k=>field(k,labels[k],p[k],...qwSolidRange(k))).join('')+'</div>':'')+'</section>'+
  '<details class="sci-property-section" data-sci-disclosure="view" open><summary>Вид на листе</summary><div class="qo-parameter-group"><label class="qo-field qo-field--compact">Размер на листе, ед. листа'+
  '<input type="number" data-solid="size" min="8" max="320" step="any" value="'+Number((o.x2-o.x).toFixed(4))+'"></label>'+
  (p.radius?'<div>Ракурс · ортогональная проекция</div>':'<label class="qo-field qo-field--compact">Камера<select data-solid="projection">'+qwOptions([['orthographic','Ортогональная'],['perspective','Перспективная']],p.projection)+'</select></label>')+'<div class="qw-primitive-settings">'+
  field('azimuth','Азимут, °',p.azimuth,-180,180)+field('elevation','Подъём, °',p.elevation,-90,90)+'</div>'+
  (p.radius?'<small>Для тела вращения смена азимута не меняет контур.</small>':'')+
  '<label class="qo-choice qw-solid-hidden"><input type="checkbox" data-solid="hidden" '+(p.hidden?'checked':'')+'><span>Невидимые линии</span></label>'+(p.radius?'<label class="qo-choice"><input type="checkbox" data-solid="axis" '+(p.axis?'checked':'')+'><span>Ось тела</span></label>':'')+'</div></details>';
}
const QW_VISUAL_TOOLS=[
 ...Object.entries(QW_SOLIDS_ALL).map(([kind,[title]])=>[kind,title]),
 ['ray','Луч'],['infiniteLine','Прямая'],['parallel','Параллельная прямая'],['perpendicular','Перпендикуляр'],['midpoint','Середина отрезка'],['angleBisector','Биссектриса угла'],['perpendicularBisector','Серединный перпендикуляр'],['equalMarks','Равные отрезки'],
 ['select','Выбрать и переместить'],['point','Точка'],['line','Отрезок'],
 ['polyline','Ломаная'],['arc','Дуга окружности'],['dimension','Размерная линия'],['doubleArrow','Двусторонняя стрелка'],
 ['arrow','Вектор / стрелка'],['dashed','Пунктир'],['rope','Нить / верёвка'],
 ['rect','Прямоугольник'],['circle','Окружность'],['ellipse','Эллипс'],['regularPolygon','Правильный многоугольник'],['text','Текстовая подпись'],
 ['angle','Угол'],['triangle','Треугольник'],['rightTriangle','Прямоугольный треугольник'],
 ['quadrilateral','Четырёхугольник'],['block','Брусок'],['incline','Наклонная плоскость'],
 ['pulley','Неподвижный блок'],['movablePulley','Подвижный блок'],['spring','Пружина'],['ground','Опора'],
 ['forceVector','Вектор силы'],['velocityVector','Вектор скорости'],['accelerationVector','Вектор ускорения'],['torque','Момент силы'],['dynamometer','Динамометр'],['weightSet','Система грузов'],
 ['coordinateAxes','Координатные оси'],['rightAngleMark','Связанный угол 90°'],['freeRight','Свободный маркер 90°'],['angleArc','Дуга угла'],
 ['mirror','Плоское зеркало'],['convergingLens','Собирающая линза'],['divergingLens','Рассеивающая линза'],['focusMark','Фокусная отметка'],['opticalAxis','Главная оптическая ось'],
 ['capacitor','Конденсатор'],['inductor','Катушка'],['resistor','Резистор'],['rheostat','Реостат'],['cell','Элемент питания'],['battery','Батарея'],['lamp','Лампа'],['switchOpen','Выключатель разомкнут'],['switchClosed','Выключатель замкнут'],
 ['ammeter','Амперметр'],['voltmeter','Вольтметр'],['wireOrth','Проводник'],['junction','Узел']
];
function qwVisualIcon(kind){
 if(qwIsSolid(kind))return '<svg aria-hidden="true" viewBox="0 0 100 100">'+qwSolidSVG({kind,x:3,y:3,x2:97,y2:97,solid:qwSolidDefaults(kind)},'currentColor',4.5)+'</svg>';
 const paths={
 ray:'<circle cx="4" cy="18" r="2"/><path d="M4 18L23 2"/>',
 infiniteLine:'<path d="M1 22L23 2"/>',parallel:'<path d="M2 15L15 2M9 22L22 9"/>',
 perpendicular:'<path d="M2 20h20M12 20V2M12 15h5v5"/>',equalMarks:'<path d="M2 16h20M10 11l-3 10m10-10l-3 10"/>',
 select:'<path d="M4 3l2 16 4-4 4 6 3-2-4-6 6-1z"/>',
 polyline:'<path d="M3 18L9 6l6 11 6-13"/>',
 quadratic:'<path d="M3 3Q12 38 21 3"/>',
 sin:'<path d="M2 12C5-1 9-1 12 12s7 13 10 0"/>',
 cos:'<path d="M2 5C8 5 7 19 12 19s5-14 10-14"/>',
 point:'<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>',
 line:'<path d="M4 19L20 5"/><circle cx="4" cy="19" r="1.5"/><circle cx="20" cy="5" r="1.5"/>',
 arrow:'<path d="M4 19L20 5m-8 0h8v8"/>',
 doubleArrow:'<path d="M3 18L21 6m-6 0h6v6M3 12v6h6"/>',
 dimension:'<path d="M3 12h18M3 7v10M21 7v10M8 5h8"/>',
 arc:'<path d="M4 20A16 16 0 0120 4"/><circle cx="4" cy="4" r="1"/>',
 dashed:'<path stroke-dasharray="4 3" d="M3 18L21 6"/>',
 rope:'<path d="M3 7q5-5 10 2t8 8"/>',
 rect:'<rect x="3" y="6" width="18" height="12" rx="1"/>',
 circle:'<circle cx="12" cy="12" r="9"/>',
 ellipse:'<ellipse cx="12" cy="12" rx="10" ry="6"/>',
 regularPolygon:'<path d="M12 2L21.5 9L18 20H6L2.5 9Z"/>',
 midpoint:'<path d="M2 17L22 7"/><circle cx="12" cy="12" r="2.8" fill="currentColor" stroke="none"/>',
 angleBisector:'<path d="M3 21L20 21L3 3M3 21l13-8"/>',
 perpendicularBisector:'<path d="M3 12H21M12 2V22M12 8h4v4"/>',
 text:'<path d="M4 6h16M12 6v14M9 20h6"/>',
 angle:'<path d="M3 20l9-16 9 16"/><path d="M8 20a5 5 0 013.1-4.6"/>',
 triangle:'<path d="M12 3L22 21H2z"/>',
 rightTriangle:'<path d="M3 3v18h18zM3 16h5v5"/>',
 quadrilateral:'<path d="M6 4l15 3-2 14-16-3z"/>',
 block:'<rect x="4" y="7" width="16" height="14"/><path d="M4 7l4-4h13l-1 4"/>',
 incline:'<path d="M3 20h18V5z"/>',
 movablePulley:'<circle cx="12" cy="10" r="7"/><path d="M12 10v12m-7-12V1m14 9V1"/>',
 pulley:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4V1"/>',
 spring:'<path d="M2 12h3l2-7 3 14 3-14 3 14 3-7h3"/>',
 capacitor:'<path d="M2 12h8m4 0h8M10 5v14m4-14v14"/>',
 inductor:'<path d="M1 14h3a2 4 0 0 1 4 0 2 4 0 0 1 4 0 2 4 0 0 1 4 0 2 4 0 0 1 4 0h3"/>',
 coordinateAxes:'<path d="M2 15h19l-4-3m4 3-4 3M8 22V2l-3 4m3-4 3 4"/>',
 freeRight:'<path d="M5 19h13V6"/>',angleArc:'<path d="M4 19A15 15 0 0 0 19 4"/>',
 rightAngleMark:'<path d="M4 19h15V4"/><path d="M13 19v-6h6"/><circle cx="4" cy="19" r="1.5" fill="currentColor"/><circle cx="19" cy="4" r="1.5" fill="currentColor"/>',
 mirror:'<path d="M10 2v20m0-16 5 4m-5 2 5 4m-5 2 5 4"/>',
 divergingLens:'<path d="M12 7v10M7 2l5 5 5-5M7 22l5-5 5 5"/>',
 convergingLens:'<path d="M12 2v20M7 7l5-5 5 5M7 17l5 5 5-5"/>',
 opticalAxis:'<path d="M1 12h22" stroke-dasharray="6 2 1 2"/>',
 focusMark:'<path d="M12 5v14"/><circle cx="12" cy="12" r="2"/>',
 ground:'<path d="M2 12h20M5 12l-3 5m9-5l-3 5m9-5l-3 5"/>',
 forceVector:'<path d="M3 19L20 4m-7 1l7-1-1 7"/><circle cx="3" cy="19" r="2"/>',
 velocityVector:'<path d="M2 19L22 6m-8 0h8v8"/>',
 accelerationVector:'<path d="M4 20L20 5m-9 0h9v9"/>',
 torque:'<path d="M7 19a9 9 0 1 1 12-8m-6-1h6V4"/>',
 dynamometer:'<rect x="7" y="3" width="10" height="15"/><path d="M11 7h3m-3 3h3m-3 3h3M12 18v3"/>',
 weightSet:'<path d="M2 5h20M7 5v8m10-8v8"/><rect x="4" y="13" width="6" height="8"/><rect x="14" y="13" width="6" height="8"/>',
 resistor:'<path d="M1 12h5m12 0h5"/><rect x="6" y="8" width="12" height="8"/>',
 rheostat:'<path d="M1 12h5m12 0h5"/><rect x="6" y="8" width="12" height="8"/><path d="M6 19L18 5m-5 0h5v5"/>',
 cell:'<path d="M2 12h7m4 0h9M9 5v14M13 8v8"/>',
 battery:'<path d="M2 12h4m12 0h4M6 5v14m3-11v8m4-11v14m4-11v8"/>',
 lamp:'<circle cx="12" cy="12" r="8"/><path d="M6 6l12 12M18 6L6 18M1 12h3m16 0h3"/>',
 switchOpen:'<path d="M2 12h5m10 0h5M7 12l10-7"/><circle cx="7" cy="12" r="2"/><circle cx="17" cy="12" r="2"/>',
 switchClosed:'<path d="M2 12h5l10 0h5"/><circle cx="7" cy="12" r="2"/><circle cx="17" cy="12" r="2"/>',
 ammeter:'<circle cx="12" cy="12" r="9"/><text x="12" y="16" font-size="12" text-anchor="middle" stroke="none" fill="currentColor">A</text>',
 voltmeter:'<circle cx="12" cy="12" r="9"/><text x="12" y="16" font-size="12" text-anchor="middle" stroke="none" fill="currentColor">V</text>',
 wireOrth:'<path d="M2 4h10v16h10"/>',
 junction:'<path d="M2 12h20M12 2v20"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
 undo:'<path d="M9 4L4 9l5 5M4 9h10a6 6 0 010 12"/>',
 up:'<path d="M12 20V4m-6 6l6-6 6 6"/>',
 trash:'<path d="M4 6h16M9 3h6M7 6l1 15h8l1-15M10 9v8m4-8v8"/>'
 };
 return '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[kind]||paths.line)+'</svg>';
}
function qwPhysicsPreset(kind){
 const list={
  surface:[
   {kind:'ground',x:70,y:246,x2:450,y2:246,label:''},
   {kind:'block',x:220,y:178,x2:320,y2:246,label:'m',rotation:0},
   {kind:'arrow',x:270,y:178,x2:270,y2:100,label:'N'},
   {kind:'arrow',x:270,y:212,x2:270,y2:295,label:'mg'}
  ],
  incline:[
   {kind:'incline',x:80,y:90,x2:450,y2:260,label:''},
   {kind:'block',x:230,y:135,x2:300,y2:175,label:'m',rotation:-25},
   {kind:'arrow',x:272,y:145,x2:272,y2:235,label:'mg'}
  ],
  pulley:[
   {kind:'ground',x:195,y:42,x2:327,y2:42,label:''},
   {kind:'pulley',x:220,y:56,x2:300,y2:136,label:''},
   {kind:'rope',x:220,y:96,x2:220,y2:211,label:''},
   {kind:'rope',x:300,y:96,x2:300,y2:211,label:''},
   {kind:'block',x:189,y:211,x2:251,y2:271,label:'m₁'},
   {kind:'block',x:269,y:211,x2:331,y2:271,label:'m₂'}
  ],
  movable:[
   {kind:'ground',x:160,y:42,x2:260,y2:42,label:''},
   {kind:'movablePulley',x:224,y:154,x2:296,y2:226,label:''},
   {kind:'rope',x:224,y:42,x2:224,y2:122,label:''},
   {kind:'rope',x:296,y:60,x2:296,y2:122,label:''},
   {kind:'arrow',x:296,y:60,x2:296,y2:20,label:'F'},
   {kind:'block',x:226,y:244,x2:294,y2:298,label:'m'}
  ],
  spring:[
   {kind:'ground',x:68,y:245,x2:450,y2:245,label:''},
   {kind:'rect',x:68,y:150,x2:84,y2:245,label:''},
   {kind:'spring',x:84,y:209,x2:287,y2:209,label:'k'},
   {kind:'block',x:287,y:166,x2:372,y2:245,label:'m'}
  ]
 };
 if(!Object.hasOwn(list,kind))throw Error('Неизвестная готовая схема');
 if(kind==='incline'){const block=list.incline[1],angle=qwInclineAngle(list.incline[0]),a=angle*Math.PI/180,center={x:265-Math.sin(-a)*20,y:175-Math.cos(a)*20};Object.assign(block,{x:center.x-35,y:center.y-20,x2:center.x+35,y2:center.y+20,rotation:angle});}
 return qwValidateDiagram(list[kind]);
}
function qwVisualPalette(selected){
 const titles={select:'Выделение',point:'Точка',line:'Отрезок',arrow:'Стрелка',text:'Подпись',rightTriangle:'Прям. треугольник',quadrilateral:'4-угольник',dashed:'Вспом. линия',pulley:'Неподвижный блок',movablePulley:'Подвижный блок',rope:'Нить'};
 return [['Основные',['select','point','line','text','arrow','dashed']],['Геометрия',['coordinateAxes','rightAngleMark','freeRight','angleArc','rect','circle','ellipse','regularPolygon','polyline','arc','dimension','doubleArrow','angle','triangle','rightTriangle','quadrilateral','ray','infiniteLine','parallel','perpendicular','midpoint','angleBisector','perpendicularBisector','equalMarks']],['Стереометрия',Object.keys(QW_SOLIDS_ALL)],['Механика',['block','incline','pulley','movablePulley','rope','spring','ground','forceVector','velocityVector','accelerationVector','torque','dynamometer','weightSet']],['Оптика',['mirror','convergingLens','divergingLens','opticalAxis','focusMark']],['Электричество',['capacitor','inductor','resistor','rheostat','cell','battery','lamp','switchOpen','switchClosed','ammeter','voltmeter','wireOrth','junction']]].map(([title,keys])=>
  (title==='Геометрия'?qs3ToolPanel():'')+'<details class="qw-tool-group sci-shelf-group" open><summary>'+title+'</summary><div role="group" aria-label="'+title+'">'+keys.map(kind=>{
   const title=titles[kind]||Object.fromEntries(QW_VISUAL_TOOLS)[kind];
   return '<button type="button" class="qw-tool-tile" data-qo-command="tool" data-tool="'+kind+'" title="'+qwEsc(title)+'" aria-label="'+qwEsc(title)+'" aria-pressed="'+(selected===kind)+'">'+qwVisualIcon(kind)+'<span>'+qwEsc(({rect:'Прямоуг.',solidBox:'Параллеле\u00adпипед',solidPyramid:'Пирамида',solidTriPrism:'Призма · 3',solidHexPrism:'Призма · 6',solidTetrahedron:'Тетраэдр',solidPyramidFrustum:'Усечённая пирамида',solidConeFrustum:'Усечённый конус'})[kind]||title)+'</span></button>';
  }).join('')+'</div>'+(title==='Геометрия'?'<button type="button" id="qw-finish-polyline" data-qo-command="command" disabled>Завершить ломаную (Enter)</button>':'')+'</details>').join('');
}
/* Desktop-first graph tools: drawing, axes and templates have distinct purposes. */
function qwGraphSidebar(tool,coordinateMode){
 const drawing=[['select','Выделение'],['point','Точка'],['line','Отрезок'],['polyline','Ломаная'],['arrow','Вектор'],['text','Подпись'],['quadratic','Парабола'],['sin','Синус'],['cos','Косинус']];
 return qgPanelHTML()+'<details class="qw-tool-group qw-drawing-group" open><summary>Рисование</summary><div class="qw-tool-grid">'+drawing.map(([key,title])=>'<button type="button" class="qw-tool-tile" data-qo-command="tool" data-tool="'+key+'" aria-label="'+title+'" title="'+title+'" aria-pressed="'+(tool===key)+'">'+qwVisualIcon(key)+'<span>'+title+'</span></button>').join('')+'</div>'+
  '<button type="button" id="qw-finish-polyline" data-qo-command="command" disabled>Завершить ломаную (Enter)</button></details>'+
  '<details class="qw-tool-group qw-coordinate-group" open><summary>Координатная система</summary><label>Режим осей<select id="qw-coordinate-mode" aria-label="Координатная система" title="Координатная система">'+qwOptions([['first','Первая четверть'],['positiveX','X ≥ 0, Y ±'],['math','X ±, Y ±'],['custom','Свой диапазон']],coordinateMode||'first')+'</select></label><button type="button" id="qw-equal-axis-range" data-qo-command="command" title="Одна единица по X и Y отображается одинаковой длиной. Рисунок не обрезается.">Одинаковый масштаб X и Y</button><p class="qw-muted" id="qw-coordinate-hint"></p></details>'+
  '<details class="qw-tool-group qw-template-group" open><summary>Шаблоны</summary><label>Готовый график<select id="qw-graph-preset">'+qwOptions([['custom','Свой график'],['v','v(t)'],['x','x(t)'],['a','a(t)'],['p','p(V)'],['i','I(U)'],['parabola','Парабола'],['sin','Синус'],['cos','Косинус']],'custom')+'</select></label><div id="qw-graph-mode"></div><button type="button" id="qw-add-point" data-tool="legacyPoint" aria-label="Добавить точку шаблона">'+qwVisualIcon('point')+'<span>Точка шаблона</span></button></details>';
}
function qwVisualEditor(kind,bankTask=null,onCommit=null,onCancel=null,parentDirty=null,modeHost=null,correction=null){
 if(!modeHost&&!qwEnsureEducationMode())return;
 const q=bankTask||qwCurrent();if(!q)return;
 const diagramPreference=(()=>{try{const p=JSON.parse(localStorage.getItem(QW_PANELS_KEY)||'{}'),saved=p.diagramEditor||{};return {showGrid:saved.showGrid!==false,snap:saved.snap!==false,step:[10,20,40].includes(saved.step)?saved.step:20,objectListOpen:saved.objectListOpen===true};}catch{return {showGrid:true,snap:true,step:20,objectListOpen:false};}})();
 let value=structuredClone(kind==='graph'?q.graph:q.diagram),selected=-1,labelSelected='',tool='select',drag=null,history=[],future=[],showGrid=diagramPreference.showGrid,snapGeometry=diagramPreference.snap,geometryStep=diagramPreference.step,objectListOpen=diagramPreference.objectListOpen,multi=new Set(),polyline=[],anglePoints=[],angleHover=null,constructionReference=-1;
 const saveDiagramPreference=()=>{try{const all=JSON.parse(localStorage.getItem(QW_PANELS_KEY)||'{}');all.diagramEditor={showGrid,snap:snapGeometry,step:geometryStep,objectListOpen};localStorage.setItem(QW_PANELS_KEY,JSON.stringify(all));}catch{}};
 const q3=qs3GuideState();
 const linear=o=>o&&['line','dashed','arrow','dimension','doubleArrow','ray','infiniteLine'].includes(o.kind);
 const panelButton=(panel,title)=>'<button type="button" data-visual-panel="'+panel+'" aria-controls="qw-visual-'+panel+'" aria-expanded="false">'+title+'</button>';
 const d=qwDialog((kind==='graph'?'Редактор графика':'Редактор схемы')+(correction?' · '+qwEsc(correction.title):''),
  '<nav class="qw-visual-panel-nav" aria-label="Панели редактора">'+panelButton('tools','Инструменты')+panelButton('properties','Свойства')+'</nav>'+
  '<aside class="qw-visual-tools di-workspace sci-command-shelf" id="qw-visual-tools" aria-label="Инструменты"><div class="sci-desk-label"><span>01</span> Инструменты</div>'+
  (kind==='graph'?qwGraphSidebar(tool,value.coordinateMode):qwVisualPalette(tool))+'</aside>'+
  '<section class="qw-visual-canvas" aria-label="Рабочий холст"><div class="qw-visual-stage-space"><div id="qw-visual-stage" tabindex="0" aria-label="Поле редактирования '+(kind==='graph'?'графика':'схемы')+'"></div></div>'+
  (kind==='diagram'?'<div class="qw-visual-canvas-footer"><label class="qo-choice qw-check"><input id="qw-show-grid-geometry" type="checkbox" '+(showGrid?'checked':'')+'><span>Показывать сетку</span></label><label class="qo-choice qw-check"><input id="qw-snap-geometry" type="checkbox" '+(snapGeometry?'checked':'')+'><span>Привязка к сетке</span></label><label class="qw-grid-step-label">Шаг<select id="qw-grid-step-geometry" aria-label="Шаг сетки">'+qwOptions([['10','10 px'],['20','20 px'],['40','40 px']],String(geometryStep))+'</select></label><label>В документе <select id="qw-canvas-frame">'+qwOptions([['','Как в профиле'],['ink','По границам содержимого'],['full','Полный холст']],value[0]?.canvasFrame||'')+'</select></label></div>':'')+'</section>'+
  '<aside class="qw-visual-inspector di-workspace sci-object-desk" aria-label="Свойства и действия"><div class="sci-desk-label"><span>02</span> Свойства</div><label class="qw-art-picker">Стиль<select id="qw-science-art" aria-label="Стиль научной иллюстрации" title="Оформление при редактировании, печати и экспорте. Авторские цвета сохраняются.">'+qs4ArtOptions()+'</select></label><div id="qw-visual-properties" aria-label="Свойства выбранного объекта" tabindex="0"></div><div class="qw-visual-actions" role="group" data-qo-command-group="toolbar" aria-label="Действия с выделением"><button type="button" id="qw-visual-undo" data-qo-command="tool" aria-label="Отменить" title="Отменить последнее изменение" disabled>'+qoWorkIcon('undo',16)+'<span>Отменить</span></button><button type="button" id="qw-visual-redo" data-qo-command="tool" aria-label="Повторить" title="Повторить отменённое" disabled>'+qoWorkIcon('redo',16)+'<span>Повторить</span></button><button type="button" id="qw-visual-copy" data-qo-command="tool" aria-label="Копировать выбранное" title="Дублировать выделение" disabled>'+qoWorkIcon('copy',16)+'<span>Копия</span></button><button type="button" id="qw-visual-delete" data-qo-command="danger" aria-label="Удалить выбранное" title="Удалить выбранный объект" disabled>'+qoWorkIcon('trash',16)+'<span>Удалить</span></button></div></aside>',
  '<span id="qw-visual-state" role="status"></span>'+qwButton('visual-cancel',correction?'Назад к PDF':'Отменить редактирование')+
  (correction?.linked?qwButton('visual-bank','Обновить оригинал и документ','class="qw-primary" title="Сохранить рисунок в исходном задании банка и в этом документе"'):'')+
  qwButton('visual-apply',correction?(correction.linked?'Сохранить только в документе':'Сохранить в документе'):'Применить',correction?.linked?'':'class="qw-primary"'),'visual',modeHost||undefined,modeHost?.closest('.qo-sci04-atlas')?'qw-atlas-copy-visual':modeHost?.closest('#qw-dialog')?'qw-nested-visual':'qw-dialog');
 // Scientific commits are independent of saving their owner. In PDF-correction mode the linked-bank action is the primary one.
 for(const b of d.querySelectorAll('footer [data-qw-action]'))b.dataset.qoCommand=b.classList.contains('qw-primary')?'primary':'command';
 d.classList.add('qw-visual-dialog','qw-visual-'+kind,'di-scientific-desk');d.querySelector('.qw-dialog-body').classList.add('qw-visual-body');
 qwInstallPanels(d.querySelector('.qw-visual-body'),'visual',d.querySelector('header'),{left:['.qw-visual-tools','Инструменты'],right:['.qw-visual-inspector','Свойства']});
 // Explicit destination action; keep the current editor (and its Undo stack) mounted.
 const atlasButton=document.createElement('button');atlasButton.type='button';atlasButton.id='qw-visual-atlas';atlasButton.dataset.qoCommand='launch';atlasButton.textContent='Научный атлас';atlasButton.setAttribute('aria-haspopup','dialog');
 const header=d.querySelector('header'),closeEditor=header.querySelector('[data-qw-close]'),dock=header.querySelector('.qw-dock-controls');
 const description=kind==='graph'?'график':'схему',scope=kind==='graph'?'графика':'схемы';
 closeEditor.setAttribute('aria-label','Закрыть редактор '+scope);closeEditor.title='Закрыть редактор '+scope;
 closeEditor.dataset.qoCommand='tool';
 if(dock){dock.setAttribute('role','group');dock.setAttribute('aria-label','Управление панелями');for(const b of dock.querySelectorAll('button'))b.dataset.qoCommand=b.hasAttribute('data-qw-dock-toggle')?'tool':'command';}
 if(dock)header.insertBefore(dock,closeEditor);header.insertBefore(atlasButton,closeEditor);
 if(!correction){const apply=d.querySelector('[data-qw-action="visual-apply"]');apply.textContent='Применить '+description;apply.title='Перенести изменения в открытый документ. Сам документ сохраняется отдельно.';}
 const viewOrigin=bankTask?.viewOrigin,atlasCopy=!!modeHost?.closest('.qo-sci04-atlas'),inkSource=modeHost?.matches('.qw-ink-dialog,.qw-ink-embedded')||modeHost?.querySelector(':scope > iframe'),returnPlace=viewOrigin?'К заданию':atlasCopy?'К атласу':correction?'К предпросмотру':inkSource?'К рукописи':modeHost?.closest('.material-studio')?'К материалу':modeHost?.closest('.qo-il-workspace')?'К иллюстрациям':null;
 const cancelEditor=d.querySelector('[data-qw-action="visual-cancel"]');cancelEditor.textContent=returnPlace||'Закрыть редактор';cancelEditor.title=returnPlace?'Вернуться: '+returnPlace:'Закрыть редактор '+scope;
 if(returnPlace){closeEditor.title=cancelEditor.title;closeEditor.setAttribute('aria-description',returnPlace);}
 if(viewOrigin){
  const context=d.querySelector(':scope > header > strong');
  context.textContent+=' · '+viewOrigin.sourceLabel+' · '+viewOrigin.tabLabel;
  d.setAttribute('aria-label',context.textContent);
  const scopeText=document.createElement('small');scopeText.className='qw-scientific-apply-scope';scopeText.textContent='В черновик задания';
  d.querySelector('[data-qw-action="visual-apply"]').before(scopeText);
 }
 if(atlasCopy){
  const copyTitle=modeHost.querySelector('.qa-detail h3')?.textContent;
  if(copyTitle){const name=d.querySelector(':scope > header > strong');name.textContent+=' · '+copyTitle;d.setAttribute('aria-label',name.textContent);}
  const button=d.querySelector('[data-qw-action="visual-apply"]');button.textContent='Применить к копии';button.title='Вернуться к атласу с изменённой копией. Запись в библиотеку или вставка в документ выполняется отдельно.';
 }
 // Parent save and the scientific working copy are different transactions.
 // The scoped message is visible only while its actual child dialog exists;
 // dismiss/apply/teardown immediately exposes the original live Bank status.
 const bankDialog=d.closest('.qw-bank-edit-dialog'),bankState=bankDialog?.querySelector(':scope > footer > [data-bank-edit-state]');
 if(bankState&&!bankState.parentNode.querySelector('[data-science-bank-scope]')){
  const notice=document.createElement('span');notice.setAttribute('data-science-bank-scope','');
  notice.textContent='Рабочая копия. Сначала примените изменения в редакторе, затем сохраните задание.';
  bankState.after(notice);
 }
 if(bankState&&!correction)d.querySelector('[data-qw-action="visual-apply"]').title='Применить изменения к решению. Для записи в банк затем сохраните задание.';
 const undoCommand=d.querySelector('#qw-visual-undo'),redoCommand=d.querySelector('#qw-visual-redo');
 undoCommand.setAttribute('aria-label','Отменить последнее действие в редакторе '+scope);undoCommand.title=undoCommand.getAttribute('aria-label');
 redoCommand.setAttribute('aria-label','Повторить действие в редакторе '+scope);redoCommand.title=redoCommand.getAttribute('aria-label');
 if(modeHost?.closest('.qo-sci04-atlas')){atlasButton.textContent='К атласу';atlasButton.removeAttribute('aria-haspopup');atlasButton.title='Вернуться к уже открытому атласу';atlasButton.onclick=()=>d.qwRequestClose();}
 else atlasButton.onclick=async()=>{
  if(saving||!d.isConnected)return;
  if(drag||polyline.length||anglePoints.length||q3.active||d.querySelector('[data-qg-dirty="1"]')){hint.textContent='Сначала завершите текущее построение или отмените незавершённый ввод.';return;}
  try{time04?.settle();const docs=await qoScientificLibrary04Open({pick:true,limit:1,session:d,editorKind:kind,insertLabel:'Открыть модель в редакторе'});if(!d.isConnected||!docs?.length)return;
   const item=qoIllustrationItem(docs[0]);if(item.kind!==kind)return;const next=kind==='graph'?qwValidateGraph(structuredClone(item.model)):qwValidateDiagram(structuredClone(item.model));
   if(JSON.stringify(next)===JSON.stringify(value))return;
   if((kind==='graph'||value.length)&&!confirm('Заменить текущую модель на «'+docs[0].title+'»? Прежнюю можно вернуть кнопкой «Отменить».'))return;
   remember();value=next;emptyArt='';selectOnly(-1);tool='select';draw();stage.focus({preventScroll:true});
  }catch(error){hint.textContent=error.message||String(error);}
 };
 const artSelect=d.querySelector('#qw-science-art'),artBox=artSelect.closest('label');let emptyArt='';
 artSelect.onchange=()=>{remember();if(kind==='diagram'&&!value.length)emptyArt=artSelect.value;qs4ArtSet(value,artSelect.value);draw();};
 const canvasFrame=d.querySelector('#qw-canvas-frame'),initialFrame=canvasFrame?.value;
 let visualCommitted=false,saving=false;const initialVisual=JSON.stringify(value);
 d.qwDirty=()=>!visualCommitted&&(!!d.querySelector('[data-qg-dirty="1"]')||polyline.length>0||anglePoints.length>0||!!(q3.active&&q3.count)||!!pendingField?.dirty||!!drag||canvasFrame?.value!==initialFrame||(correction?correction.changed(value):JSON.stringify(value)!==initialVisual));
 d.qwBusy=()=>saving;
 d.qwCanLeave=()=>!saving&&(!d.qwDirty()||confirm('Отменить несохранённые изменения рисунка?'));d.qwParentDirty=parentDirty;
 // Local close is a separate three-way transaction. Global navigation retains
 // its synchronous boolean contract; it must not accept a Promise as permission.
 const taskClose=bankDialog?.querySelector(':scope > header > [data-qw-close]');
 const priorTaskClose=taskClose&&{title:taskClose.title,label:taskClose.getAttribute('aria-label')};
 if(taskClose){taskClose.title=closeEditor.title;taskClose.setAttribute('aria-label',closeEditor.title);}
 d.addEventListener('close',()=>{if(taskClose&&priorTaskClose){taskClose.title=priorTaskClose.title;taskClose.setAttribute('aria-label',priorTaskClose.label||'Закрыть');}},{once:true});
 let exitDialog=null,pendingField=null,lastFocus=null,fieldError='';
 // Preserve the actual active editor field, not the X that received the click.
 // Browser blur delivers change during showModal; defer it until explicit apply.
 const trackField=e=>{
  const field=e.target;
  if(field.matches?.('input:not([type=checkbox]):not([type=radio]),textarea')&&!field.closest('[data-qg-panel]')){
   if(pendingField?.field!==field)pendingField={field,baseline:field.value,dirty:false};
  }
  if(d.querySelector('.qw-dialog-body').contains(field))lastFocus=field;
 };
 d.addEventListener('focusin',trackField);
 d.addEventListener('input',e=>{if(pendingField?.field===e.target)pendingField.dirty=e.target.value!==pendingField.baseline;});
 const preserveFocus=e=>{if(e.button===0&&d.contains(document.activeElement)){lastFocus=document.activeElement;e.preventDefault();}};
 for(const x of [closeEditor,cancelEditor,taskClose].filter(Boolean))x.addEventListener('pointerdown',preserveFocus);
 d.addEventListener('close',()=>{for(const x of [closeEditor,cancelEditor,taskClose].filter(Boolean))x.removeEventListener('pointerdown',preserveFocus);
  if(bankDialog)bankDialog.qwVisualExitAt=performance.now();
 },{once:true});
 function exitPrompt(){
  if(saving||!d.open||!d.isConnected||exitDialog?.open)return;
  if(!d.qwDirty()){d.close();return;}
  const active=document.activeElement,focus=d.querySelector('.qw-dialog-body').contains(active)?active:lastFocus,selection=focus&&typeof focus.selectionStart==='number'?[focus.selectionStart,focus.selectionEnd,focus.selectionDirection]:null;
  const dialog=document.createElement('dialog');exitDialog=dialog;
  dialog.className='qw-dialog qw-visual-close-confirm';dialog.setAttribute('aria-label','Сохранить изменения '+scope+'?');
  dialog.innerHTML='<header><strong>Сохранить изменения '+scope+'?</strong><button type="button" data-visual-exit="x" data-qo-command="tool" aria-label="Продолжить редактирование" title="Продолжить редактирование">'+qoWorkIcon('x')+'</button></header>'+
   '<div class="qw-dialog-body"><p>'+ (correction?'Выберите место сохранения. Банк не изменяется без отдельного выбора.':bankDialog?'Изменение останется в решении. Задание сохраняется отдельно.':'Изменение будет применено к текущей рабочей копии. Исходная модель не изменяется.')+'</p>'+
   '<p>Можно продолжить работу или отказаться только от изменений этого редактора.</p>'+
   (correction?.linked?'<label class="qo-choice"><input type="checkbox" data-visual-exit-bank><span>Также обновить связанный оригинал в банке</span></label>':'')+'</div>'+
   '<footer><button type="button" data-visual-exit="continue" data-qo-command="command">Продолжить редактирование</button><button type="button" data-visual-exit="discard" data-qo-command="danger">Выйти без сохранения</button><button type="button" data-visual-exit="save" data-qo-command="primary" class="qw-primary">Сохранить и выйти</button></footer>';
  const returnFocus=()=>{if(d.open&&d.isConnected){if(focus?.isConnected){focus.focus({preventScroll:true});if(selection)focus.setSelectionRange(...selection);}else stage.focus({preventScroll:true});}};
  const dismiss=()=>{dialog.close();dialog.remove();exitDialog=null;returnFocus();};
  dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();dismiss();});
  dialog.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}
   else if(e.key==='Tab'){const items=[...dialog.querySelectorAll('button,input')].filter(n=>!n.disabled),at=items.indexOf(document.activeElement);e.preventDefault();items[(at+(e.shiftKey?-1:1)+items.length)%items.length].focus({preventScroll:true});}
   else if(e.key==='Enter'||e.key===' '){if(!e.target.matches('button,input'))e.preventDefault();}
  });
  dialog.querySelector('[data-visual-exit="continue"]').onclick=dismiss;
  dialog.querySelector('[data-visual-exit="x"]').onclick=dismiss;
  dialog.querySelector('[data-visual-exit="discard"]').onclick=()=>{dismiss();d.close();};
  dialog.querySelector('[data-visual-exit="save"]').onclick=e=>{
   const toBank=!!dialog.querySelector('[data-visual-exit-bank]')?.checked;
   const hit=e.detail>0?{x:e.clientX,y:e.clientY,expires:performance.now()+450}:null;
   dismiss();void apply(toBank,true,hit);
  };
  d.addEventListener('close',()=>{if(dialog.isConnected){dialog.close();dialog.remove();}},{once:true});
  if(atlasCopy){const save=dialog.querySelector('[data-visual-exit="save"]');save.textContent='Применить к копии';dialog.querySelector('header>strong').textContent='Применить изменения к копии?';dialog.setAttribute('aria-label','Применить изменения к копии?');}
  document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-visual-exit="continue"]').focus({preventScroll:true});
 }
 d.qwRequestClose=exitPrompt;
 const releaseVisual=d.close.bind(d);d.close=(...args)=>{if(bankDialog)bankDialog.qwVisualExitAt=performance.now();return releaseVisual(...args);};
 closeEditor.onclick=exitPrompt;
 cancelEditor.onclick=exitPrompt;

 if(onCancel)d.addEventListener('close',()=>{if(!visualCommitted)onCancel();});
 const stage=d.querySelector('#qw-visual-stage'),props=d.querySelector('#qw-visual-properties'),hint=d.querySelector('#qw-visual-state');
 function openLabelEquation(field){
  if(!field?.matches('[data-new-caption],#qw-object-label,[data-vertex-field=label],[data-edge-index],[data-point-field=label],[data-graph-field=xlabel],[data-graph-field=ylabel]'))return;
  const original=field.value;
  const tokens=[...original.matchAll(/\\\((.+?)\\\)/g)];
  const token=tokens.find(m=>m.index<=field.selectionStart&&field.selectionStart<=m.index+m[0].length)
   ||(tokens.length===1?tokens[0]:null);
  const axis=field.matches('[data-graph-field=xlabel],[data-graph-field=ylabel]');
  const unit=axis?original.search(/,\s+(?=\S)/):-1;
  const start=token?.index??0,end=token?start+token[0].length:unit>0?unit:original.length;
  const initial=token?.[1]??original.slice(start,end);
  const replacement=value=>original.slice(0,start)+'\\('+value+'\\)'+original.slice(end);
  qwEquationEditor(initial,value=>{
   if(!field.isConnected||value===initial&&token)return;
   field.value=replacement(value);
   field.dispatchEvent(new Event('change',{bubbles:true}));
  },false,()=>field.focus(),value=>{
   if((value!==initial||!token)&&field.maxLength>=0&&replacement(value).length>field.maxLength)
    throw Error('Подпись допускает до '+field.maxLength+' символов вместе с разметкой');
  });
 }
 function newCaption(p){
  const svg=stage.querySelector('svg'),at=new DOMPoint(p.x,p.y).matrixTransform(svg.getScreenCTM());
  svg.insertAdjacentHTML('beforeend','<circle data-caption-pin cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#1467ba" stroke="white"/>');
  const pin=svg.lastElementChild;
  const box=qwDialog('Подпись','<input autofocus data-new-caption maxlength="80" aria-label="Текст подписи" placeholder="Введите текст или формулу"><div role="alert"></div>',
   '<button type="button" data-formula>Формула</button><button type="button" data-cancel>Отмена</button><button type="button" class="primary" data-add>Добавить</button>',false,null,'qw-caption-dialog');
  const field=box.querySelector('input'),add=box.querySelector('[data-add]');
  box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,at.x+8))+'px';
  box.style.top=Math.max(8,at.y+box.offsetHeight+12<innerHeight?at.y+8:at.y-box.offsetHeight-8)+'px';
  box.addEventListener('close',()=>{pin.remove();stage.focus({preventScroll:true});});
  box.querySelector('[data-cancel]').onclick=()=>box.close();
  box.querySelector('[data-formula]').onclick=()=>openLabelEquation(field);
  field.oninput=field.onchange=()=>{add.disabled=!field.value.trim();};
  field.oninput();field.focus();
  box.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&e.target===field&&!e.isComposing){e.preventDefault();add.click();}};
  add.onclick=()=>{
   const label=field.value.trim();if(!label)return;
   try{
    const next=qwValidateDiagram([...value,{kind:'text',x:p.x,y:p.y,x2:p.x,y2:p.y,label,...(qwScienceExpression(label)?{mathVersion:3}:{})}]);
    remember();value=next;selectOnly(value.length-1);tool='select';box.close();draw();
   }catch(error){box.querySelector('[role=alert]').textContent=error.message;}
  };
 }
 props.addEventListener('click',event=>{
  const axis=event.target.closest('[data-axis-equation]')?.dataset.axisEquation;
  if(axis)openLabelEquation(props.querySelector('[data-graph-field="'+axis+'"]'));
  if(event.target.closest('[data-open-label-equation]'))openLabelEquation(props.querySelector('#qw-object-label'));
 });
 props.addEventListener('dblclick',event=>{
  const field=event.target;
  if(!field.matches('#qw-object-label,[data-vertex-field=label],[data-edge-index],[data-point-field=label],[data-graph-field=xlabel],[data-graph-field=ylabel]'))return;
  openLabelEquation(field);
 });
 let inspectorSelection='';
 const point=e=>{const svg=stage.querySelector('svg'),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),x=qwNum(p.x,0,520,0),y=qwNum(p.y,0,320,0);if(kind!=='diagram'||tool==='select'||q3.active||tool==='rightAngleMark'||e.shiftKey)return {x,y};
  const annotation=['angle','angleArc','freeRight'].includes(tool);
  return snapGeometry||annotation?qwSnapDiagramPoint({x,y},value,geometryStep,drag?selected:-1,snapGeometry,annotation):{x,y};
 };
  const gridPoint=p=>{const b=QW_PLOT;return qwSnapGraphPoint(value,value.xmin+(p.x-b.left)/(b.right-b.left)*(value.xmax-value.xmin),value.ymin+(b.bottom-p.y)/(b.bottom-b.top)*(value.ymax-value.ymin));};
 function selectOnly(index){selected=index;labelSelected='';multi=new Set(index<0?[]:[index]);}
 function selectedIndices(){return [...multi].sort((a,b)=>a-b);}
 function objects(){return kind==='diagram'?value:[...value.points,...(value.elements||[])];}
 function objectAt(i,source=value){return kind==='diagram'?source[i]:i<source.points.length?source.points[i]:source.elements[i-source.points.length];}
 function setObject(i,o){if(kind==='diagram')value[i]=o;else if(i<value.points.length)value.points[i]=o;else value.elements[i-value.points.length]=o;}
 function labelInfo(id,source=value){
  const s=id.split(':'),index=Number(s[kind==='graph'?2:1]);let object,target,ownerIndex;
  if(kind==='graph'){object=s[1]==='p'?source.points[index]:source.elements[index];ownerIndex=s[1]==='p'?index:source.points.length+index;target=object;}
  else{object=source[index];ownerIndex=index;target=s[2]==='v'?object?.vertices?.[Number(s[3])]:object;}
  if(!object||!target)return null;const edge=kind==='diagram'&&s[2]==='e',edgeIndex=Number(s[3]);
  return {object,ownerIndex,free:object.kind==='text',get:()=>edge?object.edgeLabelPositions?.[edgeIndex]:target.labelPosition,clear:()=>{if(edge)object.edgeLabels[edgeIndex]='';else target.label='';},set:p=>{if(edge){object.edgeLabelPositions??=object.vertices.map(()=>null);object.edgeLabelPositions[edgeIndex]=p;}else target.labelPosition=p;}};
 }
 function labelNode(){return labelSelected?stage.querySelector('[data-qw-label="'+labelSelected+'"]'):null;}
 function labelBox(node){const r=node.getBoundingClientRect(),svg=stage.querySelector('svg'),v=svg.viewBox.baseVal;if(v.x===0&&v.y===0&&v.width===520&&v.height===320){const s=svg.getBoundingClientRect();return {x:(r.left-s.left)/s.width*520,y:(r.top-s.top)/s.height*320,w:r.width/s.width*520,h:r.height/s.height*320};}const m=svg.getScreenCTM().inverse(),a=new DOMPoint(r.left,r.top).matrixTransform(m),z=new DOMPoint(r.right,r.bottom).matrixTransform(m);return {x:a.x,y:a.y,w:z.x-a.x,h:z.y-a.y};}
 function labelProperties(){
  const node=labelNode(),info=labelSelected&&labelInfo(labelSelected);if(!node||!info)return '';
  const conflict=node.dataset.labelConflict==='true'?'<p class="qw-error">Проверьте положение подписи. Перетащите её или сбросьте положение.</p>':'';
  if(info.free)return '<section class="qw-inspector-section qw-label-settings"><h2>Свободная подпись</h2><p class="qw-muted">Положение фиксировано. Другие объекты не сдвигают этот текст.</p><div class="qw-primitive-settings">'+['x','y'].map(k=>'<label>'+k.toUpperCase()+'<input type="number" step="any" data-free-label="'+k+'" value="'+info.object[k]+'"></label>').join('')+'</div>'+conflict+'</section>';
  const pos=info.get(),dx=pos?.mode==='manual'?pos.dx:Number(node.dataset.labelOffsetX),dy=pos?.mode==='manual'?pos.dy:Number(node.dataset.labelOffsetY);
  return '<section class="qw-inspector-section qw-label-settings"><h2>Подпись '+qwEsc(node.textContent)+'</h2><label>Положение<select id="qw-label-mode">'+qwOptions([['auto','Автоматически'],['manual','Вручную']],pos?.mode||'auto')+'</select></label><div class="qw-primitive-settings">'+[['dx','Смещение X',dx],['dy','Смещение Y',dy]].map(([k,title,v])=>'<label>'+title+'<input type="number" step="1" min="-1040" max="1040" data-label-offset="'+k+'" value="'+Number(v.toFixed(3))+'"></label>').join('')+'</div><button type="button" id="qw-label-reset">Сбросить положение</button>'+conflict+'</section>';
 }
 function graphObjectBounds(o){const ps=qwGraphObjectPoints(value,o).map(p=>qwPlotXY(value,p));return {x:Math.min(...ps.map(p=>p.x)),x2:Math.max(...ps.map(p=>p.x)),y:Math.min(...ps.map(p=>p.y)),y2:Math.max(...ps.map(p=>p.y))};}
 function diagramPolyline(vertices){return {kind:'polyline',vertices:vertices.map(p=>({...p,label:p.label||''})),x:Math.min(...vertices.map(p=>p.x)),y:Math.min(...vertices.map(p=>p.y)),x2:Math.max(...vertices.map(p=>p.x)),y2:Math.max(...vertices.map(p=>p.y)),label:''};}
 function finishPolyline(){
  if(polyline.length<2)return;
  const next=kind==='graph'?qwValidateGraph({...value,elements:[...value.elements,{kind:'polyline',vertices:polyline,label:''}]}):qwValidateDiagram([...value,diagramPolyline(polyline)]);
  remember();value=next;polyline=[];selectOnly(objects().length-1);tool='select';draw();
 }
 function graphProperties(){
  const o=objectAt(selected),index=selected-value.points.length;
  const selectedPanel=index>=0&&o?'<section class="qw-inspector-section qw-selected-settings qo-parameter-group"><h2><small>Выбранный объект</small>'+qwEsc(Object.fromEntries(QW_VISUAL_TOOLS)[o.kind]||({function:'График функции',polyline:'Ломаная'})[o.kind]||'Элемент графика')+'</h2><div class="qw-function-settings">'+
   ['x','y','x2','y2','label'].filter(k=>k==='label'||o[k]!==undefined).map(k=>'<label>'+({x:'Начало X',y:'Начало Y',x2:'Конец X',y2:'Конец Y',label:'Подпись'}[k])+'<input data-element-field="'+k+'" type="'+(k==='label'?'text':'number')+'" step="any" value="'+qwEsc(o[k])+'"></label>').join('')+
   (o.kind==='function'?Object.entries(o.curve).map(([key,n])=>key==='trig'?'<label>Функция<select data-element-curve="trig">'+qwOptions([['sin','sin'],['cos','cos']],n)+'</select></label>':'<label>'+key+'<input type="number" step="any" data-element-curve="'+key+'" value="'+n+'"></label>').join(''):'')+
   (o.vertices?o.vertices.map((p,i)=>'<div class="qw-row">'+['x','y'].map(k=>'<label>'+k+(i+1)+'<input type="number" step="any" data-polyline-vertex="'+i+'" data-coordinate="'+k+'" value="'+p[k]+'"></label>').join('')+'</div>').join(''):'')+
   '</div></section>':'';
  const independent=value.elements.length?'<details class="qw-inspector-section" open><summary>Независимые объекты ('+value.elements.length+')</summary><div class="qw-graph-objects">'+
   value.elements.map((item,i)=>'<button type="button" data-graph-object="'+(i+value.points.length)+'" aria-pressed="'+multi.has(i+value.points.length)+'">'+(i+1)+'. '+qwEsc(({point:'Точка',line:'Отрезок',arrow:'Вектор',polyline:'Ломаная',text:'Подпись',function:item.family==='quadratic'?'Парабола':item.curve?.trig||'Функция'})[item.kind])+' '+qwEsc(item.label)+'</button>').join('')+'</div></details>':'';
  const templateColor=value.points.length||value.curveFamily!=='points'?'<details class="qw-inspector-section qw-template-color" open><summary>Цвет построения по точкам</summary>'+
   '<label>Линия шаблона<input type="color" data-legacy-paint="lineStyle" value="'+qwGraphTemplateStroke(value,'lineStyle')+'"></label>'+
   (value.curveFamily!=='points'?'<label>Функция шаблона<input type="color" data-legacy-paint="curveStyle" value="'+qwGraphTemplateStroke(value,'curveStyle')+'"></label>':'')+'</details>':'';
  return {selectedPanel,independent,templateColor};
 }
 function stylePanel(){
  if(!multi.size)return '';
  const o=objectAt(selected),graphElement=kind==='graph'&&selected>=value.points.length;
  const paint=qwEffectiveObjectPaint(o,kind==='diagram'?'diagram':graphElement?'graph-element':'graph-point');
  const defaultStroke=paint.stroke;
  return '<section class="qw-object-style"><h2>Оформление'+(multi.size>1?' · '+multi.size+' объектов':'')+'</h2>'+[['stroke','Цвет линии / контура',defaultStroke],['fill','Цвет заливки','#ffffff'],['text','Цвет подписи',kind==='graph'?(paint.stroke||defaultStroke):'#162735']].filter(([key])=>key!=='fill'||kind==='diagram'&&selectedIndices().some(i=>['rect','circle','ellipse','regularPolygon','triangle','rightTriangle','quadrilateral','block','incline','pulley','movablePulley'].includes(objectAt(i)?.kind))).map(([key,title,fallback])=>'<div class="qw-paint-row"><label>'+title+'<input type="color" data-style="'+key+'" value="'+(paint[key]&&paint[key]!=='none'?paint[key]:fallback)+'"></label><div class="qw-palette">'+['#162735','#dc2626','#16a34a','#2563eb','#9333ea','#ea580c'].map(color=>'<button type="button" data-style-key="'+key+'" data-style-color="'+color+'" style="--qw-swatch:'+color+'" aria-label="'+title+' '+color+'" title="'+title+' '+color+'"></button>').join('')+(key==='fill'?'<button type="button" data-style-key="fill" data-style-color="none" aria-label="Без заливки" title="Без заливки">'+qoWorkIcon('x')+'</button>':'')+'</div></div>').join('')+'<label>Толщина линии<input data-style="width" type="number" min="0.5" max="12" step="0.5" value="'+paint.width+'"></label></section>';
 }
 function rotationPanel(){
  if(kind==='diagram'&&multi.size>1){const roots=qs4GroupRoots(value,selectedIndices());if(roots?.length&&roots.every(i=>value[i].kind==='point'))return '<details class="qw-inspector-section"><summary>Преобразовать построение</summary><p class="qw-muted">Поворот вокруг центра свободных опор. Положительные углы — против часовой стрелки.</p><label>Поворот, °<input type="number" step="any" min="-360" max="360" value="0" data-q4-group-angle></label><label>Коэффициент масштаба<input type="number" step="any" min="0.01" max="100" value="1" data-q4-group-factor></label><button type="button" data-q4-group-apply>Применить к выделению</button></details>';}
  const o=value[selected];if(!o||o.fixed||qs3Op(o.construction)||qs2Link(o.construction)||o.angleRef||o.sideRefs||multi.size!==1||['point','ray','infiniteLine'].includes(o.kind))return '';
  return '<section class="qw-object-rotation"><label>'+(o.kind==='block'?'Поворот бруска, °':qwIsSolid(o.kind)?'Поворот на листе, °':'Поворот, °')+'<input id="qw-block-rotation" type="number" min="-180" max="180" step="1" value="'+Number((o.rotation||0).toFixed(2))+'"></label><div class="qw-row">'+[15,45,90,-90].map(n=>'<button type="button" data-rotate="'+n+'">'+(n>0?'+':'')+n+'°</button>').join('')+'</div>'+(o.kind==='block'&&value.some(p=>p.kind==='incline')?'<label>Наклонная плоскость<select id="qw-align-plane">'+value.map((p,i)=>p.kind==='incline'?'<option value="'+i+'">Плоскость '+(i+1)+'</option>':'').join('')+'</select></label><button type="button" id="qw-align-block">Выровнять брусок по плоскости</button>':'')+'</section>';
 }
 function alignmentPanel(){
  if(multi.size<2||selectedIndices().some(i=>value[i]?.fixed||qs3Op(value[i]?.construction)))return '';
  const commands=[['left','По левому краю'],['right','По правому краю'],['top','По верху'],['bottom','По низу'],['cx','По центру X'],['cy','По центру Y'],['beside','Рядом по центру']];
  if(multi.size>=3)commands.push(['dx','Распределить по X'],['dy','Распределить по Y']);
  return '<section class="qw-inspector-section"><h2>Выравнивание</h2><div class="qw-primitive-settings">'+commands.map(([op,title])=>'<button type="button" data-qo-command="command" data-arrange="'+op+'">'+title+'</button>').join('')+'</div></section>';
 }
 function arrange(op){
  const svg=stage.querySelector('svg'),m=svg.getScreenCTM().inverse();
  const boxes=selectedIndices().map(i=>{
   const node=svg.querySelector('[data-qw-object="'+i+'"]'),handles=node.querySelectorAll('[data-qw-vertex]');
   handles.forEach(h=>h.style.display='none');
   const b=node.getBoundingClientRect(),pad=(value[i].style?.width||2)/2;
   handles.forEach(h=>h.style.removeProperty('display'));
   const a=new DOMPoint(b.left,b.top).matrixTransform(m),z=new DOMPoint(b.right,b.bottom).matrixTransform(m);
   return {i,x:a.x-pad,y:a.y-pad,w:z.x-a.x+2*pad,h:z.y-a.y+2*pad,dx:0,dy:0};
  });
  if(boxes.length<2)return;
  for(const [axis,size,start,end] of [['x','w','left','right'],['y','h','top','bottom']]){
   const min=Math.min(...boxes.map(b=>b[axis])),max=Math.max(...boxes.map(b=>b[axis]+b[size]));
   const total=boxes.reduce((s,b)=>s+b[size],0),pack=op==='beside'&&axis==='x';
   const gap=pack?14:(max-min-total)/(boxes.length-1);
   let cursor=pack?(min+max-total-gap*(boxes.length-1))/2:min;
   for(const b of boxes.sort((a,b)=>a[axis]-b[axis])){
    let pos=b[axis];
    if(op===start)pos=min;
    if(op===end)pos=max-b[size];
    if(op==='c'+axis||op==='beside'&&axis==='y')pos=(min+max-b[size])/2;
    if(pack||op==='d'+axis){pos=cursor;cursor+=b[size]+gap;}
    b['d'+axis]=pos-b[axis];
   }
  }
  try{
   const next=structuredClone(value);
   for(const b of boxes)next[b.i]=qwTranslateObject(value[b.i],b.dx,b.dy);
   // Shift the whole selection together if an outer frame reaches the canvas.
   for(const [axis,limit] of [['x',520],['y',320]]){
    const coords=boxes.flatMap(({i})=>[next[i][axis],next[i][axis+'2'],...(next[i].vertices||[]).map(p=>p[axis])]);
    const lo=Math.min(...coords),hi=Math.max(...coords);
    if(hi-lo>limit+1e-7)throw Error('Для размещения не хватает места на холсте');
    const delta=lo<0?-lo:hi>limit?limit-hi:0;
    if(delta)for(const {i} of boxes)next[i]=qwTranslateObject(next[i],axis==='x'?delta:0,axis==='y'?delta:0);
   }
   const validated=qwValidateDiagram(next);remember();value=validated;draw();
  }catch(error){hint.textContent=error.message;}
 }
 function diagramProperties(){
  const o=multi.size===1?value[selected]:null;
  const lab=value.some(x=>x.physicsRecipe&&QW_TIME04[x.physicsRecipe.key]);
  const presets=(lab?qwScientificPanel(value)+qc3Panel(value,selected):qc3Panel(value,selected)+qwScientificPanel(value))+'<section class="qw-inspector-section qw-diagram-presets"><label>Готовые физические схемы<select id="qw-diagram-preset">'+qwOptions([['none','Выбрать схему'],['surface','Брусок на опоре'],['incline','Брусок на наклонной плоскости'],['pulley','Система с неподвижным блоком'],['movable','Система с подвижным блоком'],['spring','Брусок и пружина']],'none')+'</select></label></section>';
  let parameters='';
  if(qwIsSolid(o?.kind))parameters=qs3SolidInspector(o)+qwSolidSettings(o);
  else if(o?.kind==='regularPolygon'){
   parameters='<label>Количество сторон<select data-polygon-sides>'+qwOptions(Array.from({length:10},(_,i)=>[String(i+3),String(i+3)]),o.sides)+'</select></label>'+
    '<div class="qw-primitive-settings">'+['x','y','x2','y2'].map((key,i)=>'<label>'+['Граница X1','Граница Y1','Граница X2','Граница Y2'][i]+'<input data-diagram-field="'+key+'" type="number" min="0" max="'+(key[0]==='x'?520:320)+'" step="any" value="'+o[key]+'"></label>').join('')+'</div>'+
    '<p class="qw-muted">Все стороны равны. Изменяйте размеры, положение и количество сторон.</p>';
  }else if(o?.kind==='ellipse'){
   parameters='<div class="qw-primitive-settings">'+['x','y','x2','y2'].map((key,i)=>'<label>'+['Граница X1','Граница Y1','Граница X2','Граница Y2'][i]+'<input data-diagram-field="'+key+'" type="number" min="0" max="'+(key[0]==='x'?520:320)+'" step="any" value="'+o[key]+'"></label>').join('')+'</div>';
  }else if(o?.construction&&(qs3Op(o.construction)||qs2Link(o.construction)||['midpoint','angleBisector','perpendicularBisector'].includes(o.construction.kind))){
   parameters='<p class="qw-muted">Зависимое построение: геометрия пересчитывается при изменении исходной фигуры. Настройте подпись и оформление здесь.</p>';
  }else if(o&&(QW_MECHANICS.includes(o.kind)||QW_ELECTRICS.includes(o.kind)||QW_CONSTRUCTION_SYMBOLS.includes(o.kind))){
   const coords=o.kind==='rightAngleMark'&&(o.angleRef||o.sideRefs)?'':'<div class="qw-primitive-settings">'+['x','y','x2','y2'].map(k=>
    '<label>'+k.toUpperCase()+'<input data-diagram-field="'+k+'" type="number" min="0" max="'+(k[0]==='x'?520:320)+'" step="any" value="'+o[k]+'"></label>').join('')+'</div>';
   const options=o.kind==='rightAngleMark'&&(o.angleRef||o.sideRefs)?'<label>Размер маркера<input type="number" min="6" max="60" step="1" data-angle-mark-size value="'+(o.size||12)+'"></label>'+(o.angleValid?'<p class="qw-muted">Маркер связан с углом 90° и следует за его вершинами.</p>':'<p class="qw-error" role="status">Маркер скрыт на рисунке. Проверьте пересечение сторон и угол 90°.</p>'):o.kind==='torque'?'<label>Направление<select data-physics-field="direction">'+qwOptions([['cw','По часовой'],['ccw','Против часовой']],o.direction||'cw')+'</select></label>':
    o.kind==='weightSet'?'<label>Количество грузов<input data-physics-field="count" type="number" min="2" max="6" step="1" value="'+(o.count||2)+'"></label>':
    o.kind==='dynamometer'?'<label>Показание, Н<input data-physics-field="reading" type="number" min="0" max="100" step="any" value="'+(o.reading||0)+'"></label>':
    o.kind==='wireOrth'?'<label>X изгиба<input data-physics-field="bend" type="number" min="0" max="520" step="1" value="'+(o.bend??(o.x+o.x2)/2)+'"></label>'+
     (o.links&&Object.keys(o.links).length?'<button type="button" id="qw-unlink-wire">Отключить привязки</button>':''):'';
   parameters=o.kind==='rightAngleMark'&&!o.angleRef&&!o.sideRefs?
    '<label>Размер маркера<input type="number" min="6" max="60" data-angle-mark-size value="'+Math.abs(o.x2-o.x)+'"></label><p class="qw-muted">Свободный маркер. Перетащите угол для размера, круг для поворота.</p>':coords+options;
  }else if(o?.kind==='angle'){
   const coords=o.vertices?'':'<div class="qw-primitive-settings">'+['x','y','x2','y2'].map((key,i)=>'<label>'+['Вершина X','Вершина Y','Вторая сторона X','Вторая сторона Y'][i]+'<input data-diagram-field="'+key+'" type="number" min="0" max="'+(key[0]==='x'?520:320)+'" step="any" value="'+o[key]+'"></label>').join('')+'</div>';
   parameters=coords+'<div class="qw-primitive-settings"><label>Радиус дуги<input type="number" min="8" max="80" step="1" data-angle-field="radius" value="'+(o.radius||25)+'"></label><label>Сектор<select data-angle-field="sector">'+qwOptions([['minor','Малый'],['reflex','Большой'] ],o.reflex?'reflex':'minor')+'</select></label></div>'+
    (o.vertices?(o.arcOnly?'<p class="qw-muted">Маркеры на дуге меняют направления сторон и радиус. Точные координаты и поворот — ниже.</p>':'<p class="qw-muted">Точки на холсте: первая сторона, вершина, вторая сторона. Их можно перетаскивать.</p>'):'<p class="qw-muted">Старая схема угла. Для редактирования по трём точкам постройте новый угол.</p>');
  }else if(o?.kind==='arc'){
   const values={cx:(o.x+o.x2)/2,cy:(o.y+o.y2)/2,radius:(o.x2-o.x)/2,startAngle:o.startAngle,endAngle:o.endAngle};
   const labels={cx:'Центр X',cy:'Центр Y',radius:'Радиус',startAngle:'Начало, °',endAngle:'Конец, °'};
   parameters='<div class="qw-primitive-settings">'+Object.entries(values).map(([key,n])=>'<label>'+labels[key]+'<input type="number" step="any" data-arc-field="'+key+'" value="'+Number(n.toFixed(3))+'"></label>').join('')+'</div><p class="qw-muted">Углы от оси X, положительные — против часовой стрелки. Протяните от центра, чтобы задать радиус.</p>';
  }else if(linear(o)){
   parameters='<div class="qw-primitive-settings">'+['x','y','x2','y2'].map((key,i)=>'<label>'+['Начало X','Начало Y','Конец X','Конец Y'][i]+'<input type="number" step="any" data-diagram-field="'+key+'" value="'+o[key]+'"'+(o.construction&&['x2','y2'].includes(key)?' readonly aria-readonly="true"':'')+'></label>').join('')+'</div>'+
    (o.kind==='dimension'?'<label>Отступ подписи<input type="number" step="1" data-diagram-field="labelOffset" value="'+(o.labelOffset??18)+'"></label>':'')+
    '<label>Отметки равных отрезков<select data-diagram-field="ticks">'+qwOptions([[0,'Без засечек'],[1,'Одна'],[2,'Две'],[3,'Три']],o.ticks||0)+'</select></label>'+
    (o.construction&&['parallel','perpendicular'].includes(o.construction.kind)?'<p class="qw-muted">Связь: '+(o.construction.kind==='parallel'?'параллельно':'перпендикулярно')+' опорной линии. X/Y задают точку; направление вычисляется автоматически.</p>':'');
  }
  if(o?.kind==='text')parameters+='<label>Размер подписи<input type="number" min="8" max="72" data-diagram-field="labelSize" value="'+(o.labelSize||19)+'"></label>';
  const selectedPanel=o?'<section class="qw-inspector-section qw-selected-settings qo-parameter-group"><h2><small>Выбранный объект</small>'+qwEsc(Object.fromEntries(QW_VISUAL_TOOLS)[o.kind]||o.kind)+'</h2><div class="qo-field-action qo-field-action--inline"><label class="qo-field"><span>Подпись объекта</span><input id="qw-object-label" title="Двойной щелчок открывает редактор формул" maxlength="80" value="'+qwEsc(o.label)+'"></label><button type="button" data-open-label-equation aria-label="Редактор формулы для подписи объекта" title="Редактор формулы для подписи объекта"><span aria-hidden="true">ƒx</span></button></div>'+parameters+'</section>':'';
  const vertexPanel=o?.vertices&&!['triangle3','polygonN','angle3'].includes(o.construction?.kind)?'<details class="qw-inspector-section" '+(o.arcOnly?'':'open')+'><summary>'+(o.kind==='angle'?'Точки угла':'Вершины и обозначения')+'</summary><div class="qw-vertex-list">'+o.vertices.map((p,i)=>'<div>'+(o.kind==='angle'?'':'<label>Вершина '+(i+1)+'<input data-vertex-index="'+i+'" data-vertex-field="label" maxlength="20" value="'+qwEsc(p.label)+'"></label>')+'<label>'+(o.kind==='angle'?['Начало стороны','Вершина','Конец стороны'][i]:'X')+'<input data-vertex-index="'+i+'" data-vertex-field="x" type="number" min="0" max="520" step="any" value="'+p.x+'"></label><label>'+(o.kind==='angle'?'Y':'Y')+'<input data-vertex-index="'+i+'" data-vertex-field="y" type="number" min="0" max="320" step="any" value="'+p.y+'"></label></div>').join('')+'</div>'+
   (['triangle','rightTriangle','quadrilateral'].includes(o.kind)?'<div class="qw-edge-list">'+o.vertices.map((p,i)=>'<label>Сторона '+qwEsc(p.label||String(i+1))+'–'+qwEsc(o.vertices[(i+1)%o.vertices.length].label||String((i+1)%o.vertices.length+1))+'<input data-edge-index="'+i+'" maxlength="40" placeholder="Длина / обозначение" value="'+qwEsc(o.edgeLabels?.[i]||'')+'"></label>').join('')+'</div>':'')+'</details>':'';
  let constructions='';
  if(o&&['triangle','rightTriangle'].includes(o.kind)){
   const vm=qwGeometryVertices(o),{lengths,angles}=qs2TriangleMetrics(vm),fmt=n=>Number(n.toFixed(2)).toLocaleString('ru-RU'),nm=vm.map((p,i)=>qwEsc(p.label||['A','B','C'][i]));
   const ms=qs4ScaleOf(value)||o.measurement||{unit:'усл. ед.',pxPerUnit:1};
   const measures=nm.map((n,i)=>n+nm[(i+1)%3]+' = '+fmt(lengths[i]/ms.pxPerUnit)).join(' · ')+' '+qwEsc(ms.unit)+'<br>'+nm.map((n,i)=>'∠'+n+' = '+(Math.min(...lengths)<.001?'нет':fmt(angles[i])+'°')).join(' · ');
   constructions='<section class="qw-inspector-section qw-constructions"><h2>Связанные построения</h2><label>Из вершины<select id="qw-construction-vertex">'+qwOptions(vm.map((p,i)=>[String(i),p.label||'Вершина '+(i+1)]),'0')+'</select></label><div class="qw-primitive-settings"><button type="button" data-qo-command="command" data-construction="median">Провести медиану</button><button type="button" data-qo-command="command" data-construction="altitude">Провести высоту</button></div><label>Ещё построения<select id="qw-triangle-relation">'+qwOptions(Object.entries(QS2_NAMES).filter(([k])=>Object.hasOwn(QS2_TRIANGLE_KINDS,k)&&!['median','altitude'].includes(k)),'circumcircle')+'</select></label><button type="button" data-qo-command="command" data-construction="choice">Добавить построение</button><small>Построения следуют за вершинами. Длины и углы:</small><output data-triangle-measures>'+measures+'</output></section>';
  }
  if(o&&[...QS2_LINEAR,'circle'].includes(o.kind)){
   const choices=value.flatMap((v,i)=>i!==selected&&[...QS2_LINEAR,'circle'].includes(v.kind)?[[String(i),(i+1)+'. '+(v.label||QS2_NAMES[v.construction?.kind]||Object.fromEntries(QW_VISUAL_TOOLS)[v.kind]||v.kind)]]:[]);
   if(choices.length)constructions+='<details class="qw-inspector-section"><summary>Точка пересечения</summary><label>Второй объект<select id="qw-cross-other">'+qwOptions(choices,choices[0][0])+'</select></label><label>Решение<select id="qw-cross-branch"><option value="0">Первое</option><option value="1">Второе (окружности)</option></select></label><button type="button" data-qo-command="command" data-construction="intersection">Отметить пересечение</button><small>Учитываются границы отрезков и направления лучей. Окружность должна быть круглой.</small></details>';
  }
  if(o?.kind==='circle'){
   const pts=value.flatMap((v,i)=>v.kind==='point'?[[String(i),(i+1)+'. '+(v.label||'Точка')]]:[]);
   constructions+='<details class="qw-inspector-section"><summary>Центр и касательная</summary><button type="button" data-qo-command="command" data-construction="circleCenter">Отметить центр</button>'+(pts.length?'<label>Точка на окружности<select id="qw-tangent-point">'+qwOptions(pts,pts[0][0])+'</select></label><button type="button" data-qo-command="command" data-construction="tangentAt">Провести касательную</button>':'<small>Для касательной постройте точку на окружности, например пересечение с прямой.</small>')+'</details>';
  }
  const layers=multi.size?'<section class="qw-inspector-section qw-row"><button type="button" data-layer="front">На передний план</button><button type="button" data-layer="back">На задний план</button></section>':'';
  const list='<details class="qw-inspector-section qw-objects-section" '+(objectListOpen?'open':'')+'><summary>Объекты ('+value.length+')</summary><div class="qw-object-list">'+value.map((item,i)=>'<button type="button" aria-pressed="'+multi.has(i)+'" data-object-select="'+i+'">'+(i+1)+'. '+qwEsc(Object.fromEntries(QW_VISUAL_TOOLS)[item.kind]||item.kind)+' '+qwEsc(item.label)+'</button>').join('')+'</div>'+(value.length?'':'<p class="qw-muted">Нарисуйте фигуру или выберите готовую схему.</p>')+'</details>';
  if(qwIsSolid(o?.kind))return selectedPanel+rotationPanel()+stylePanel()+layers+list+presets;
  if(lab&&!o&&!multi.size)return presets+list;
  return labelProperties()+selectedPanel+constructions+stylePanel()+rotationPanel()+vertexPanel+layers+presets+list;
 }
 function solidHandles(b){
  // Use the nearest free strip outside the ink, even against a canvas edge.
  const horizontal=b.y>=27||b.y2<=293;
  const x=horizontal?qwNum((b.x+b.x2)/2,39,481,260):b.x2<=493?b.x2+15:b.x-15;
  const y=horizontal?(b.y>=27?b.y-15:b.y2+15):qwNum((b.y+b.y2)/2,39,281,160);
  const at=i=>'translate('+(x+(horizontal?26*i:0))+' '+(y+(horizontal?0:26*i))+')';
  const arrow=(key,i,color,title,path,cursor)=>'<g data-view-handle="'+key+'" transform="'+at(i)+'" stroke="'+color+'" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="cursor:'+cursor+'" aria-label="'+title+'"><title>'+title+'</title><circle r="10" fill="white"/><path d="'+path+'" fill="none" pointer-events="none"/></g>';
  const right=b.x2<506,bottom=b.y2<306;
  const rx=right?b.x2+8:b.x-8,ry=bottom?b.y2+8:b.y-8;
  return '<g data-qw-editor-only><rect x="'+(b.x-2)+'" y="'+(b.y-2)+'" width="'+(b.x2-b.x+4)+'" height="'+(b.y2-b.y+4)+'" fill="none" stroke="#8baac5" stroke-width=".7" stroke-dasharray="2 3" pointer-events="none"/>'+
   arrow('azimuth',-1,'#007957','Азимут · тяните по горизонтали','M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3','ew-resize')+
   '<g transform="'+at(0)+'" style="cursor:grab"><circle data-rotation-handle r="10" fill="white" stroke="#136bb1" stroke-width="1.5"><title>Поворот на листе · Shift — шаг 90°</title></circle><path d="M5 1a5 5 0 1 1-1-4M4 -7v5H0" stroke="#136bb1" stroke-width="1.5" fill="none" pointer-events="none"/></g>'+
   arrow('elevation',1,'#974d09','Подъём · тяните по вертикали','M0 -6V6M-3 -3L0 -6L3 -3M-3 3L0 6L3 3','ns-resize')+
   '<rect data-solid-resize x="'+(rx-5)+'" y="'+(ry-5)+'" data-sx="'+(right?1:-1)+'" data-sy="'+(bottom?1:-1)+'" width="10" height="10" rx="2" fill="white" stroke="#136bb1" style="cursor:'+(right===bottom?'nwse':'nesw')+'-resize"><title>Изменить размер</title></rect></g>';
 }
 function decorateSelection(){
  if(selected<0)multi.clear();else if(!multi.has(selected))multi=new Set([selected]);
  const svg=stage.querySelector('svg');
  for(const i of multi){const selector=kind==='diagram'?'[data-qw-object="'+i+'"]':i<value.points.length?'[data-qw-point="'+i+'"]':'[data-qw-element="'+(i-value.points.length)+'"]';svg.querySelector(selector)?.classList.add('qw-visual-selected');}
  if(drag?.marquee){
   const a=drag.start,b=drag.end||a;svg.insertAdjacentHTML('beforeend','<rect data-qw-marquee x="'+Math.min(a.x,b.x)+'" y="'+Math.min(a.y,b.y)+'" width="'+Math.abs(a.x-b.x)+'" height="'+Math.abs(a.y-b.y)+'" fill="#1686ed18" stroke="#136bb1" stroke-dasharray="5 3" pointer-events="none"/>');
  }else if(kind==='diagram'&&!labelSelected&&multi.size===1&&value[selected]&&tool==='select'){
   const o=value[selected],c=qwObjectCenter(o),b=qwObjectBounds(o),p={x:c.x,y:b.y-22};
   // A solved node has no independent rotate/resize degree of freedom. Its source points remain draggable.
   if(qs3Op(o.construction)||qs2Link(o.construction)||['point','junction'].includes(o.kind)||o.fixed)return;
   const compactArc=o.kind==='angle'&&o.arcOnly,screenScale=Math.hypot(svg.getScreenCTM().a,svg.getScreenCTM().b)||1;
   if(compactArc){
    const group=svg.querySelector('[data-qw-object="'+selected+'"]'),g=qwAngleGeometry(o);group?.classList.add('qw-compact-arc-selection');
    const markers=[{x:g.vertex.x+g.radius*Math.cos(g.start),y:g.vertex.y+g.radius*Math.sin(g.start)},g.vertex,{x:g.vertex.x+g.radius*Math.cos(g.start+g.delta),y:g.vertex.y+g.radius*Math.sin(g.start+g.delta)}];
    group?.querySelectorAll('[data-qw-vertex]').forEach((hit,i)=>{const at=markers[i];if(!at)return;hit.setAttribute('cx',at.x);hit.setAttribute('cy',at.y);hit.setAttribute('r',10/screenScale);hit.setAttribute('fill','transparent');hit.setAttribute('stroke','none');hit.style.pointerEvents='all';const visible=hit.cloneNode(false);visible.removeAttribute('data-qw-vertex');visible.setAttribute('r',3.3/screenScale);visible.setAttribute('fill','white');visible.setAttribute('stroke','#136bb1');visible.setAttribute('stroke-width',1/screenScale);visible.style.pointerEvents='none';hit.after(visible);});
   }
   if(o.kind==='angle'||o.kind==='rightAngleMark'&&o.angleValid!==false){
    let h={x:o.x2,y:o.y2};
    if(o.kind==='angle'){
     const g=qwAngleGeometry(o),mid=g.start+g.delta/2;
     h={x:g.vertex.x+g.radius*Math.cos(mid),y:g.vertex.y+g.radius*Math.sin(mid)};
    }else if(o.markerPoints)h=o.markerPoints[1];
    h=qwRotatePoint(h,c,o.rotation||0);
    if(compactArc){
     const hit=9/screenScale,visual=3/screenScale;
     svg.insertAdjacentHTML('beforeend','<g data-qw-editor-only><rect data-angle-resize x="'+(h.x-hit)+'" y="'+(h.y-hit)+'" width="'+(hit*2)+'" height="'+(hit*2)+'" fill="transparent" style="cursor:nwse-resize"><title>Изменить радиус</title></rect><rect x="'+(h.x-visual)+'" y="'+(h.y-visual)+'" width="'+(visual*2)+'" height="'+(visual*2)+'" fill="white" stroke="#136bb1" stroke-width="'+(1/screenScale)+'" pointer-events="none"/></g>');
    }else svg.insertAdjacentHTML('beforeend','<rect data-qw-editor-only data-angle-resize x="'+(h.x-5)+'" y="'+(h.y-5)+'" width="10" height="10" fill="white" stroke="#136bb1" stroke-width="2" style="cursor:nwse-resize"><title>Изменить размер</title></rect>');
   }
   if(o.angleRef||o.sideRefs||compactArc)return; // rotation remains in the compact numeric panel
   if(qwIsSolid(o.kind)){
    svg.insertAdjacentHTML('beforeend',solidHandles(b));
   }else svg.insertAdjacentHTML('beforeend','<g data-qw-editor-only><line x1="'+c.x+'" y1="'+c.y+'" x2="'+p.x+'" y2="'+p.y+'" stroke="#136bb1" stroke-dasharray="3 3" pointer-events="none"/><circle data-rotation-handle cx="'+p.x+'" cy="'+p.y+'" r="7" fill="white" stroke="#136bb1" stroke-width="2" style="cursor:grab" aria-label="Повернуть объект"><title>Повернуть · Shift — шаг 90°</title></circle></g>');
  }
  if(labelNode()){const r=labelBox(labelNode());svg.insertAdjacentHTML('beforeend','<rect data-qw-editor-only x="'+(r.x-2)+'" y="'+(r.y-2)+'" width="'+(r.w+4)+'" height="'+(r.h+4)+'" fill="none" stroke="#136bb1" stroke-width="1" stroke-dasharray="3 2" pointer-events="none"/>');}
 }
 function applyStyle(key,next,indices=selectedIndices()){
  const style=qwValidateStyle({[key]:next});if(!indices.length)return;
  remember();for(const i of indices){const o=objectAt(i);if(o&&(key!=='fill'||['rect','circle','ellipse','regularPolygon','triangle','rightTriangle','quadrilateral','block','incline','pulley','movablePulley'].includes(o.kind)))o.style={...o.style,...style};}draw();
 }
 // The empty corner of a free square is the vertex placed by the teacher.
 function keepMarkerVertex(o,change){
  const vertex=qwRotatePoint(o,qwObjectCenter(o),o.rotation||0);
  change();
  const moved=qwRotatePoint(o,qwObjectCenter(o),o.rotation||0);
  o.x+=vertex.x-moved.x;o.x2+=vertex.x-moved.x;
  o.y+=vertex.y-moved.y;o.y2+=vertex.y-moved.y;
 }
 function setRotation(o,angle){
  const apply=()=>{o.rotation=((angle+180)%360+360)%360-180;};
  if(o.kind==='rightAngleMark'&&!o.angleRef&&!o.sideRefs)keepMarkerVertex(o,apply);
  else apply();
 }
 function dragRotation(snap){
  const axis=drag.axis,raw=drag.rawAngle;
  if(snap){
   // A narrow dead band prevents flutter on the bisector between two axes.
   const nearest=Math.round((raw+axis)/90)*90;
   if(drag.snapped===null||Math.abs(((raw+axis-drag.snapped+540)%360+360)%360-180)>48)drag.snapped=nearest;
  }else drag.snapped=null;
  const angle=snap?drag.snapped-axis:raw;
  setRotation(value[selected],angle);
 }
 function rotateSelected(angle){if(selected<0||value[selected]?.fixed||qs3Op(value[selected]?.construction))return;remember();setRotation(value[selected],angle);draw();}
 function remember(){history.push(structuredClone(value));history=history.slice(-30);future=[];}
 function copySelection(){
  if(!multi.size)return;
  const originals=selectedIndices().map(i=>objectAt(i));
  if(kind==='diagram'&&value.length+originals.length>60){hint.textContent='Максимум 60 фигур';return;}
  if(kind==='graph'&&value.elements.length+originals.length>60){hint.textContent='Максимум 60 объектов';return;}
  const copies=originals.map(o=>kind==='diagram'?qwTranslateObject(o,16,16):
   qwTranslateGraphObject(o,(value.xmax-value.xmin)*.03,(value.ymax-value.ymin)*.03));
  const idMap=new Map();
  for(let i=0;i<copies.length;i++)if(kind==='diagram'&&originals[i].id){
   idMap.set(originals[i].id,qwId());copies[i].id=idMap.get(originals[i].id);
  }
  if(kind==='diagram')for(const c of copies){
   if(qwIsSolid(c.kind)){
    const center=qwObjectCenter(c);
    Object.assign(c,qwSolidFrame(center.x,center.y,c.x2-c.x));
   }
   if(c.construction?.third&&idMap.has(c.construction.third))c.construction.third=idMap.get(c.construction.third);
   if(c.construction?.extra)c.construction.extra=c.construction.extra.map(id=>idMap.get(id)||id);
   if(c.construction?.other&&idMap.has(c.construction.other))c.construction.other=idMap.get(c.construction.other);
   if(c.construction?.reference&&idMap.has(c.construction.reference))c.construction.reference=idMap.get(c.construction.reference);
   if(c.kind==='rightAngleMark'&&c.angleRef&&idMap.has(c.angleRef))c.angleRef=idMap.get(c.angleRef);
   if(c.sideRefs)c.sideRefs=c.sideRefs.map(ref=>({...ref,id:idMap.get(ref.id)||ref.id}));
   if(c.links)for(const p of Object.values(c.links))if(idMap.has(p.id))p.id=idMap.get(p.id);
  }
  const next=structuredClone(value);
  if(kind==='diagram')next.push(...copies);
  else{
   selectedIndices().forEach((index,j)=>{
    if(index<value.points.length)next.points.push(copies[j]);
    else next.elements.push(copies[j]);
   });
  }
  try{const validated=kind==='diagram'?qwValidateDiagram(next):qwValidateGraph(next);
   remember();value=validated;selected=objects().length-1;multi=new Set(copies.map((_,i)=>selected-copies.length+1+i));draw();
  }catch(e){hint.textContent=e.message;hint.className='qw-error';}
 }
 function resizeMarker(o,size){
  if(!Number.isFinite(size)||size<6||size>60)throw Error('Размер маркера: 6–60');
  if(o.angleRef||o.sideRefs){o.size=size;return;}
  const dx=Math.sign(o.x2-o.x)||1,dy=Math.sign(o.y2-o.y)||1;
  keepMarkerVertex(o,()=>{o.x2=o.x+dx*size;o.y2=o.y+dy*size;});
 }
 function angleDraft(){
  if(kind!=='diagram'||tool==='rightAngleMark'||!anglePoints.length)return [];
  const [first,vertex]=anglePoints;
  if(anglePoints.length===1){
   if(!angleHover)return [];
   if(tool!=='angleArc')return [{kind:'dashed',x:first.x,y:first.y,x2:angleHover.x,y2:angleHover.y,label:''}];
   const v=angleHover,dx=first.x-v.x,dy=first.y-v.y;if(Math.hypot(dx,dy)<.01)return [];
   const end={x:v.x-dy,y:v.y+dx};
   return [{kind:'angle',arcOnly:true,x:v.x,y:v.y,x2:end.x,y2:end.y,vertices:[first,v,end],radius:25,reflex:false,label:''}];
  }
  const dx=vertex.x-first.x,dy=vertex.y-first.y,defaultEnd={x:vertex.x+dy,y:vertex.y-dx},end=angleHover||defaultEnd;
  return [{kind:'angle',arcOnly:tool==='angleArc',x:vertex.x,y:vertex.y,x2:end.x,y2:end.y,vertices:[first,vertex,end],radius:25,reflex:false,label:''}];
 }
  function draw(full=true){if(kind==='diagram'){if(value.length){const style=qs4ArtGet(value)||emptyArt;if(style)qs4ArtSet(value,style);emptyArt='';}value=qwResolveDiagram(value);}artSelect.value=qs4ArtGet(value)||emptyArt;if(labelSelected&&labelInfo(labelSelected)?.ownerIndex!==selected)labelSelected='';const scroll=props.scrollTop;stage.innerHTML=kind==='graph'?qwGraphSVG(drag?.creating||polyline.length?{...value,elements:[...value.elements,...(drag?.creating?[drag.draft]:[]),...(polyline.length?[{kind:'polyline',vertices:polyline,label:''}]:[])]}:value,true):qwDiagramSVG([...value,...(drag?.creating?[drag.draft]:[]),...(angleDraft()),...(polyline.length>1?[diagramPolyline(polyline)]:[])],true,showGrid?geometryStep:false);qwRefreshLiveGraphText(stage);decorateSelection();if(selected>=0){const el=stage.querySelector('[data-qw-'+(kind==='graph'?'point':'object')+'="'+selected+'"]');if(el)el.classList.add('qw-visual-selected');}hint.className='';hint.textContent=kind==='graph'?value.points.length+' / 40 точек · '+value.elements.length+' / 60 объектов'+(polyline.length?' · Ломаная: '+polyline.length+' вершин':''):value.length+' / 60 фигур'+(polyline.length?' · Ломаная: '+polyline.length+' вершин':'');if(tool==='angle'||tool==='angleArc')hint.textContent+=' · '+(['Укажите первую точку стороны.','Укажите вершину.','Укажите вторую точку стороны.'][anglePoints.length]||'Укажите первую точку стороны.');if(tool==='rightAngleMark')hint.textContent+=anglePoints.length?' · Нажмите вторую сторону со стороны маркера. Esc — отмена.':' · Нажмите вершину угла или по очереди две стороны в нужном секторе.';if(kind==='diagram'&&tool==='text')hint.textContent+=' · Нажмите на холст и введите подпись или формулу.';if(tool==='freeRight')hint.textContent+=' · Нажмите в вершине. Размер и поворот меняются на холсте.';if(['angle','angleArc','freeRight'].includes(tool))hint.textContent+=' · Привязка к фигурам работает без сетки. Shift — без привязки.';if(['parallel','perpendicular'].includes(tool))hint.textContent+=' · '+(constructionReference<0?'Выберите опорную линию, затем точку.':'Укажите точку для построения.');if(tool==='equalMarks')hint.textContent+=' · Нажмите отрезок: одна, две или три засечки.';if(['midpoint','perpendicularBisector'].includes(tool))hint.textContent+=' · Нажмите исходный отрезок.';if(tool==='angleBisector')hint.textContent+=' · Нажмите исходный угол.';const invalidMarkers=kind==='diagram'?value.filter(o=>o.kind==='rightAngleMark'&&(o.angleRef||o.sideRefs)&&!o.angleValid).length:0;if(invalidMarkers){hint.className='qw-error';hint.textContent+=' · '+invalidMarkers+' маркер(а) отключены: проверьте пересечение сторон и угол 90°.';}d.querySelector('#qw-visual-undo').disabled=!history.length;d.querySelector('#qw-visual-redo').disabled=!future.length;d.querySelector('#qw-visual-delete').disabled=selected<0;d.querySelector('#qw-visual-copy').disabled=selected<0;d.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));d.querySelector('#qw-finish-polyline').disabled=polyline.length<2;if(kind==='graph'){d.querySelector('#qw-coordinate-mode').value=value.coordinateMode||'custom';d.querySelector('#qw-coordinate-hint').textContent=({first:'X и Y начинаются с нуля. Изменить границы можно справа.',positiveX:'X ≥ 0, а Y имеет положительные и отрицательные значения.',math:'Обе оси проходят через нуль, деления подписаны возле осей.',custom:'Свободные числовые диапазоны задаются справа.'})[value.coordinateMode]||'Свободные числовые диапазоны задаются справа.';}
  const conflicts=stage.querySelectorAll('[data-label-conflict="true"]').length;if(conflicts){hint.className='qw-error';hint.textContent+=' · Проверьте расположение подписей: '+conflicts+'.';}
  if(kind==='diagram'&&value.some(o=>o.geometryValid===false)){hint.className='qw-error';hint.textContent+=' · Неопределённые построения скрыты. Проверьте вершины и пересечения.';}
  if(kind==='diagram'){
   const guide=d.querySelector('#qw-q3-guide'),picker=d.querySelector('#qw-q3-tool'),actions=d.querySelector('#qw-q3-actions');
   guide.textContent=q3.hint()||'Опорные точки, окружности и линии остаются связанными при перемещении.';picker.value=q3.op;actions.hidden=!q3.active;
   d.querySelector('#qw-q3-finish').hidden=q3.op!=='polygonN';d.querySelector('#qw-q3-finish').disabled=q3.count<3;
   d.querySelectorAll('[data-q3-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.q3Tool===q3.op)));
   const circ=value[selected];if(!q3.active&&tool==='select'&&multi.size===1&&circ?.construction?.kind==='circleRadius'&&!circ.fixed&&circ.geometryValid!==false){const svg=stage.querySelector('svg'),radius=circ.construction.radius,cx=(circ.x+circ.x2)/2,cy=(circ.y+circ.y2)/2;
    const ang=[0,Math.PI,Math.PI/2,-Math.PI/2].find(a=>{const x=cx+Math.cos(a)*radius,y=cy+Math.sin(a)*radius;return x>=6&&x<=514&&y>=6&&y<=314;});
    if(ang!==undefined){const x=cx+Math.cos(ang)*radius,y=cy+Math.sin(ang)*radius;svg.insertAdjacentHTML('beforeend','<g data-qw-editor-only><circle data-q3-radius-handle cx="'+x+'" cy="'+y+'" r="5" fill="#fff" stroke="#126d85" stroke-width="1.5" style="cursor:ew-resize"><title>Изменить радиус · перетащите</title></circle></g>');}
   }
   if(q3.active){hint.textContent=guide.textContent;const svg=stage.querySelector('svg');for(const m of q3.markers)svg.insertAdjacentHTML('beforeend','<circle data-q3-pick cx="'+m.x+'" cy="'+m.y+'" r="4" fill="white" stroke="#126d85" stroke-width="1.5" pointer-events="none"/>');}
  }
  time04?.sync();
  if(!labelSelected)props.querySelector('.qw-label-settings')?.remove();
  if(!full)return;
  const selectedKey=selectedIndices().join(',');
  const folds=selectedKey===inspectorSelection?Array.from(props.querySelectorAll('details[data-sci-disclosure]'),el=>[el.dataset.sciDisclosure,el.open]):[];
  const focusedSolid=props.contains(document.activeElement)?document.activeElement.dataset.solid:null;
  if(kind==='graph'){
   qgBindPanel(d,value,study=>{remember();if(study)value.study=study;else delete value.study;draw();});
   const range=['xmin','xmax','ymin','ymax'].map((k,i)=>'<label>'+['X от','X до','Y от','Y до'][i]+'<input data-graph-field="'+k+'" type="number" step="any" value="'+qwEsc(value[k])+'"></label>').join('');
   const toggles=[['snapToGrid','Привязка'],['grid','Сетка'],['connected','Соединять точки'],['smooth','Сглаживание']].map(([k,title])=>'<label class="qo-choice qw-check"><input data-graph-field="'+k+'" type="checkbox" '+(value[k]?'checked':'')+'><span>'+title+'</span></label>').join('');
   const curve=value.curveFamily==='quadratic'?['a','b','c'].map(k=>'<label>Коэффициент '+k+'<input data-curve-param="'+k+'" type="number" step="any" value="'+qwEsc(value.curve[k])+'"></label>').join(''):
    value.curveFamily==='trigonometric'?'<label>Функция<select id="qw-curve-trig">'+qwOptions([['sin','sin'],['cos','cos']],value.curve.trig)+'</select></label>'+['amplitude','frequency','phase','offset'].map((k,i)=>'<label>'+['Амплитуда','Частота','Фаза','Смещение'][i]+'<input data-curve-param="'+k+'" type="number" step="any" value="'+qwEsc(value.curve[k])+'"></label>').join(''):'';
   const points=value.points.map((p,i)=>'<div data-point-row="'+i+'"><b>'+(i+1)+'</b>'+['x','y','label'].map(k=>'<input aria-label="'+k+' точки '+(i+1)+'" data-point-index="'+i+'" data-point-field="'+k+'" type="'+(k==='label'?'text':'number')+'" '+(k==='label'?'maxlength="30"':'step="any"')+' value="'+qwEsc(p[k])+'">').join('')+'<button type="button" data-point-up="'+i+'" '+(!i?'disabled':'')+' title="Раньше в ломаной" aria-label="Переместить точку '+(i+1)+' раньше">'+qwVisualIcon('up')+'</button><button type="button" data-point-delete="'+i+'" aria-label="Удалить точку '+(i+1)+'" title="Удалить точку '+(i+1)+'">'+qwVisualIcon('trash')+'</button></div>').join('');
   const extra=graphProperties();
   props.innerHTML=labelProperties()+extra.selectedPanel+stylePanel()+
    '<section class="qw-inspector-section"><h2>Оси и масштаб</h2><div class="qw-graph-range">'+range+'</div><div class="qw-grid-quick"><label>Шаг делений<input data-graph-field="step" type="number" min="0.001" step="any" value="'+qwEsc(value.step)+'"></label></div></section>'+
    '<section class="qw-inspector-section"><h2>Сетка и линии</h2><div class="qw-graph-flags">'+toggles+'</div></section>'+
    '<details class="qw-inspector-section" open><summary>Подписи осей</summary><div class="qw-axis-titles">'+['xlabel','ylabel'].map((k,i)=>'<label>'+['Подпись X','Подпись Y'][i]+'<input data-graph-field="' + k + '" type="text" maxlength="120" value="'+qwEsc(value[k])+'"><button type="button" title="Формула в подписи оси" data-axis-equation="'+k+'">ƒx</button></label>').join('')+'</div></details>'+
    (curve?'<details class="qw-inspector-section" open><summary>Параметры функции</summary><div class="qw-function-settings">'+curve+'</div></details>':'')+
    (value.points.length?'<details class="qw-inspector-section" open><summary>Точки шаблона ('+value.points.length+')</summary><div class="qw-point-list">'+points+'</div></details>':'')+extra.templateColor+extra.independent;
  }
  else props.innerHTML=alignmentPanel()+(multi.size===1?qs3Inspector(value,selected):'')+diagramProperties();
  if(kind==='graph')d.querySelector('#qw-graph-mode').innerHTML='<label>Тип графика<select id="qw-curve-family">'+qwOptions([['points','По точкам'],['quadratic','Парабола'],['trigonometric','Тригонометрия']],value.curveFamily)+'</select></label>';
  if(kind==='diagram'&&value[selected]?.fixed)props.querySelectorAll('[data-q3-param],[data-diagram-field],[data-vertex-field="x"],[data-vertex-field="y"],[data-rotate],[data-solid],[data-arc-field],[data-angle-field]').forEach(x=>x.disabled=true);
  if(props.querySelector('.qw-selected-settings'))props.append(artBox);else props.prepend(artBox);
  const objectList=props.querySelector('.qw-objects-section');
  if(objectList)objectList.addEventListener('toggle',()=>{objectListOpen=objectList.open;saveDiagramPreference();});
  for(const [key,open] of folds){const el=props.querySelector('details[data-sci-disclosure="'+key+'"]');if(el)el.open=open;}
  if(focusedSolid&&selectedKey===inspectorSelection)props.querySelector('[data-solid="'+focusedSolid+'"]')?.focus({preventScroll:true});
  props.scrollTop=selectedKey===inspectorSelection?scroll:0;inspectorSelection=selectedKey;d.qoScienceObserve?.(value);
 }
 function showRangeWarning(){
  const outside=value.elements.filter(o=>o.kind!=='function'&&qwGraphObjectPoints(value,o).some(p=>p.x<value.xmin||p.x>value.xmax||p.y<value.ymin||p.y>value.ymax)).length;
  if(outside){hint.className='qw-error';hint.textContent=outside+' объектов выходят за диапазон. Координаты сохранены; расширьте диапазон, чтобы увидеть их целиком.';}
 }
 function showPanel(panel){
  d.dataset.panel=panel;
  d.querySelectorAll('[data-visual-panel]').forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.visualPanel===panel)));
 }
 d.querySelectorAll('[data-visual-panel]').forEach(b=>b.onclick=()=>showPanel(d.dataset.panel===b.dataset.visualPanel?'':b.dataset.visualPanel));
 // Capture at the document level: property forms are rebuilt after editing and may
 // lose focus, but Ctrl+Z must still undo the active visual editor transaction.
 const qwUndoHotkey=e=>{
  if(!d.isConnected||!d.open){document.removeEventListener('keydown',qwUndoHotkey,true);return;}
  // A dialog in front of this workspace owns its keyboard events.
  const activeModal=e.target?.closest?.('dialog:modal');if(activeModal&&!activeModal.contains(d))return;
  if(!(e.ctrlKey||e.metaKey)||e.shiftKey||!(e.code==='KeyZ'||e.key.toLowerCase()==='z')||e.defaultPrevented)return;
  const editable=e.target instanceof Element&&e.target.closest('textarea,[contenteditable="true"],input:not([type="checkbox"]):not([type="radio"]):not([type="color"])');
  if(editable&&(editable.isContentEditable||editable.value!==editable.defaultValue))return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  d.querySelector('#qw-visual-undo').click();
 };
 document.addEventListener('keydown',qwUndoHotkey,true);
 d.addEventListener('close',()=>document.removeEventListener('keydown',qwUndoHotkey,true),{once:true});
 d.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.target.closest?.('dialog')!==d)return;
  // The host escape handler is a bubble listener: consume only the active inner
  // layer in capture, before it can interpret a drawer dismissal as leaving Office.
  const panel=d.dataset.panel,drawer=panel&&matchMedia('(max-width:1000px)').matches;
  const consume=()=>{e.preventDefault();e.stopImmediatePropagation();};
  if(drawer){consume();showPanel('');d.querySelector('[data-visual-panel="'+panel+'"]')?.focus({preventScroll:true});return;}
  if(q3.active&&q3.count){consume();q3Start('');return;}
  if(polyline.length||anglePoints.length||drag){consume();cancelDrag();polyline=[];anglePoints=[];angleHover=null;selectOnly(-1);draw();return;}
  consume();d.qwRequestClose();
 },true);
 props.addEventListener('focusin',e=>{if(kind==='graph'&&e.target.dataset.pointIndex!==undefined){selectOnly(Number(e.target.dataset.pointIndex));draw(false);}});
 function q3Start(k){cancelDrag();polyline=[];anglePoints=[];angleHover=null;tool=k?'q3':'select';q3.start(k,value);if(k&&matchMedia('(max-width:1000px)').matches)showPanel('');draw();stage.focus({preventScroll:true});}
 function q3Accept(p,tol=7,i=-1,finish=false){if(!q3.matches(value)){q3Start('');hint.textContent='Чертёж изменён. Выберите инструмент и повторите построение.';return;}try{const result=q3.pick(p,tol,i,finish);if(result&&!result.pending){remember();value=result.model;tool='select';selectOnly(result.index);}draw();}catch(error){hint.className='qw-error';hint.textContent=error.message;}}

 stage.onpointerdown=e=>{
  if(e.button!==0||drag)return;e.preventDefault();stage.focus();
  const p=point(e),before=structuredClone(value),previous=selected,scale=Math.hypot(stage.querySelector('svg').getScreenCTM().a,stage.querySelector('svg').getScreenCTM().b);
  const prior=new Set(multi),coordinate=kind==='graph'?gridPoint(p):p;
  if(kind==='diagram'&&tool==='select'&&e.target.closest('[data-q3-radius-handle]')&&value[selected]?.construction?.kind==='circleRadius'&&!value[selected].fixed){const o=value[selected];drag={before,previous,selection:prior,q3Radius:selected,cx:(o.x+o.x2)/2,cy:(o.y+o.y2)/2};stage.setPointerCapture(e.pointerId);return;}
  if(kind==='diagram'&&q3.active){q3Accept(p,Math.max(3,8/scale));return;}
  if(kind==='diagram'&&tool==='select'&&!e.shiftKey&&!e.target.closest('[data-qw-label],[data-rotation-handle],[data-view-handle],[data-solid-resize]')){
   let index=-1,dist=Math.max(2,7/scale);
   for(let j=0;j<value.length;j++){const v=value[j];if(v.kind!=='point'||v.geometryValid===false)continue;const r=Math.hypot(p.x-v.x,p.y-v.y);if(r<=dist){index=j;dist=r;}}
   if(index>=0&&!(multi.size>1&&multi.has(index))){const v=value[index];selectOnly(index);const movable=!v.fixed&&(!v.construction||['onCircle','onLine'].includes(v.construction.kind));
    if(movable){drag={before,previous,selection:prior,start:p,q3point:index};stage.setPointerCapture(e.pointerId);}draw();return;}
  }
  // A dependent line (or circle) can lie on top of A, B or C in paint order.
  // Prioritize an already selected triangle's actual vertex grip in screen space.
  if(kind==='diagram'&&tool==='select'&&multi.size===1&&['triangle','rightTriangle'].includes(value[selected]?.kind)){
   const handles=stage.querySelectorAll('[data-qw-object="'+selected+'"] [data-qw-vertex]');
   let closest=null,dist=Infinity;
   for(const grip of handles){const b=grip.getBoundingClientRect(),dd=Math.hypot(e.clientX-b.x-b.width/2,e.clientY-b.y-b.height/2);if(b.width&&dd<dist&&dd<=Math.max(4,b.width/2+1)){closest=grip;dist=dd;}}
   if(closest&&!value[selected].fixed&&!qs3Op(value[selected].construction)){drag={before,previous,selection:prior,start:coordinate,screen:{x:e.clientX,y:e.clientY},pixels:0,indices:[selected],vertexIndex:Number(closest.dataset.qwVertex)};stage.setPointerCapture(e.pointerId);draw(false);return;}
  }
  const caption=tool==='select'?e.target.closest('[data-qw-label]'):null;
  if(caption){const info=labelInfo(caption.dataset.qwLabel);if(info){const box=labelBox(caption),initial={dx:Number(caption.dataset.labelOffsetX),dy:Number(caption.dataset.labelOffsetY)};selectOnly(info.ownerIndex);labelSelected=caption.dataset.qwLabel;drag={label:labelSelected,free:info.free,before,previous,selection:prior,start:p,box,initial,screen:{x:e.clientX,y:e.clientY},pixels:0};stage.setPointerCapture(e.pointerId);draw();return;}}
  let creating=false,draft=null;
  if(kind==='graph'){
   if(tool!=='select'&&(p.x<QW_PLOT.left||p.x>QW_PLOT.right||p.y<QW_PLOT.top||p.y>QW_PLOT.bottom))return;
   const hit=qwHitGraph(value,p,5/scale);
   if(tool==='select'||(['point','legacyPoint'].includes(tool)&&hit>=0&&(hit<value.points.length||objectAt(hit)?.kind==='point'))){
    if(hit<0){if(!e.shiftKey)selectOnly(-1);drag={marquee:true,before,previous,selection:prior,start:p,prior:e.shiftKey?prior:new Set()};stage.setPointerCapture(e.pointerId);draw();return;}
    if(e.shiftKey){if(multi.has(hit))multi.delete(hit);else multi.add(hit);selected=[...multi].at(-1)??-1;draw();return;}
    if(!multi.has(hit))selectOnly(hit);else selected=hit;
   }else if(tool==='legacyPoint'){
    if(value.points.length>=40)return;remember();value.points.push({...coordinate,label:''});selectOnly(value.points.length-1);draw();return;
   }else if(tool==='point'){
    if(value.elements.length>=60)return;remember();value.elements.push({kind:'point',...coordinate,label:''});selectOnly(objects().length-1);draw();return;
   }else if(tool==='polyline'){
    if(value.elements.length>=60)return;if(polyline.length<40){if(!polyline.length||Math.hypot(polyline.at(-1).x-coordinate.x,polyline.at(-1).y-coordinate.y)>1e-9)polyline.push(coordinate);}draw(false);return;
   }else if(['text','quadratic','sin','cos'].includes(tool)){
    if(value.elements.length>=60)return;
    let o={kind:'text',...coordinate,label:''};
    if(tool==='text'){o.label=prompt('Подпись','')||'';if(!o.label)return;}
    else {const family=tool==='quadratic'?'quadratic':'trigonometric',curve={...qwGraphDefault().curve,trig:tool==='cos'?'cos':'sin'};o={kind:'function',family,curve,label:''};}
    remember();value.elements.push(o);selectOnly(objects().length-1);draw();return;
   }else{
    if(value.elements.length>=60)return;creating=true;draft={kind:tool,...coordinate,x2:coordinate.x,y2:coordinate.y,label:''};
   }
  }else if(['midpoint','angleBisector','perpendicularBisector'].includes(tool)){
   const hit=qwHitDiagram(value,p,5/scale),ref=value[hit];
   const compatible=tool==='angleBisector'?ref?.kind==='angle':
    ref&&['line','dashed','arrow','dimension','doubleArrow'].includes(ref.kind);
   if(!compatible){hint.className='qw-error';hint.textContent=tool==='angleBisector'?'Нажмите существующий угол.':'Нажмите конечный отрезок.';return;}
   if(value.length>=60){hint.className='qw-error';hint.textContent='Максимум 60 фигур';return;}
   try{
    const next=structuredClone(value);next[hit].id??=qwId();const source=next[hit];
    const nextKind=tool==='midpoint'?'point':tool==='angleBisector'?'ray':'infiniteLine';
    next.push({kind:nextKind,id:qwId(),x:source.x,y:source.y,x2:source.x+1,y2:source.y+1,label:'',
     construction:{kind:tool,reference:source.id}});
    const result=qwValidateDiagram(next);remember();value=result;selectOnly(value.length-1);tool='select';draw();
   }catch(error){hint.className='qw-error';hint.textContent=error.message;}
   return;
  }else if(['parallel','perpendicular','equalMarks'].includes(tool)){
   const hit=qwHitDiagram(value,p,5/scale);
   if(tool==='equalMarks'){if(hit>=0&&linear(value[hit])){remember();value[hit].ticks=(value[hit].ticks||0)%3+1;selectOnly(hit);draw();}return;}
   if(constructionReference<0){if(hit>=0&&linear(value[hit])){constructionReference=hit;selectOnly(hit);draw();}return;}
   if(value.length>=60)return;remember();const base=value[constructionReference];base.id??=qwId();
   value=qwValidateDiagram([...value,{kind:'infiniteLine',id:qwId(),x:p.x,y:p.y,x2:p.x+1,y2:p.y+1,label:'',construction:{kind:tool,reference:base.id}}]);selectOnly(value.length-1);tool='select';constructionReference=-1;draw();return;
  }else if(tool==='angle'||tool==='angleArc'){
   if(value.length>=60){hint.className='qw-error';hint.textContent='Максимум 60 фигур';return;}
   if(anglePoints.length===0){anglePoints=[p];angleHover=null;draw(false);return;}
   if(anglePoints.length===1){
    if(Math.hypot(p.x-anglePoints[0].x,p.y-anglePoints[0].y)<.01){hint.className='qw-error';hint.textContent='Выберите другую точку для вершины угла.';return;}
    anglePoints.push(p);angleHover=null;draw(false);return;
   }
   const vertices=[...anglePoints,p],candidate={kind:'angle',...(tool==='angleArc'?{arcOnly:true}:{}),id:qwId(),x:p.x,y:p.y,x2:p.x,y2:p.y,vertices,radius:25,reflex:false,label:''};
   const [start,vertex,end]=vertices;
   if(Math.hypot(end.x-vertex.x,end.y-vertex.y)<.01||qwAngleMeasure(candidate)<.1){hint.className='qw-error';hint.textContent='Стороны угла должны иметь разное направление. Укажите другую третью точку.';angleHover=p;draw(false);return;}
   candidate.x=Math.min(...vertices.map(q=>q.x));candidate.y=Math.min(...vertices.map(q=>q.y));candidate.x2=Math.max(...vertices.map(q=>q.x));candidate.y2=Math.max(...vertices.map(q=>q.y));
   try{const next=qwValidateDiagram([...value,candidate]);remember();value=next;anglePoints=[];angleHover=null;selectOnly(value.length-1);tool='select';draw();}
   catch(error){hint.className='qw-error';hint.textContent=error.message;angleHover=p;draw(false);}
   return;
  }else if(tool==='rightAngleMark'||tool==='freeRight'){
   const next=structuredClone(value),marker={kind:'rightAngleMark',id:qwId(),x:p.x,y:p.y,x2:p.x+(p.x>508?-12:12),y2:p.y+(p.y>308?-12:12),label:''};
   try{
    if(tool==='rightAngleMark'){
     const angle=!anglePoints.length&&next.find(o=>{
      if(o.kind!=='angle'||o.arcOnly||!o.vertices)return false;
      const v=qwRotatePoint(o.vertices[1],qwObjectCenter(o),o.rotation||0);
      return Math.hypot(v.x-p.x,v.y-p.y)<=Math.max(7,12/scale);
     });
     marker.size=12;
     if(angle)marker.angleRef=angle.id??=qwId();
     else{
      let hit=null,best=Math.max(6,10/scale);
      next.forEach((o,index)=>qwAnnotationSides(o).forEach((side,edge)=>{
       const q=qwSideProjection(side,p),distance=Math.hypot(q.x-p.x,q.y-p.y);
       if(distance<=best){best=distance;hit={index,edge,side,p};}
      }));
      if(anglePoints.length&&anglePoints[0].snapshot!==JSON.stringify(value))anglePoints=[];
      if(!hit)throw Error('Нажмите на сторону угла или выберите свободный маркер.');
      if(!anglePoints.length){anglePoints=[{...hit,snapshot:JSON.stringify(value)}];selectOnly(hit.index);draw();return;}
      const first=anglePoints[0],v=qwSideIntersection(first.side,hit.side);
      if(!v)throw Error('Стороны должны пересекаться. Выберите другую сторону или нажмите Esc.');
      marker.sideRefs=[first,hit].map(({index,edge,side,p})=>({
       id:next[index].id??=qwId(),edge,sign:(p.x-v.x)*side.dx+(p.y-v.y)*side.dy>=0?1:-1
      }));
     }
    }
    const validated=qwValidateDiagram([...next,marker]);
    if(validated.at(-1).angleValid===false)throw Error('Для маркера выберите угол 90°. Исходная геометрия не изменена.');
    remember();value=validated;anglePoints=[];selectOnly(value.length-1);tool='select';draw();
   }catch(error){hint.className='qw-error';hint.textContent=error.message;}
   return;
  }else if(tool==='polyline'){
   if(value.length>=60)return;if(polyline.length<40&&(!polyline.length||Math.hypot(polyline.at(-1).x-p.x,polyline.at(-1).y-p.y)>.01))polyline.push(p);draw(false);return;
  }else if(tool==='select'){
   const view=e.target.closest('[data-view-handle]'),resize=e.target.closest('[data-solid-resize]');
   if(view){
    drag={before,previous,selection:prior,view:view.dataset.viewHandle,x:e.clientX,y:e.clientY};
    stage.setPointerCapture(e.pointerId);return;
   }
   if(resize){
    drag={before,previous,selection:prior,solidResize:true,start:p,sx:+resize.dataset.sx,sy:+resize.dataset.sy};stage.setPointerCapture(e.pointerId);return;
   }
   if(e.target.closest('[data-angle-resize]')){
    drag={before,previous,selection:prior,angleResize:true};stage.setPointerCapture(e.pointerId);return;
   }
   if(e.target.closest('[data-rotation-handle]')&&selected>=0){
    if(value[selected]?.fixed||qs3Op(value[selected]?.construction)){hint.textContent='Измените опоры построения, а не его поворот.';return;}
    const o=value[selected],c=o.kind==='rightAngleMark'?qwRotatePoint(o,qwObjectCenter(o),o.rotation||0):qwObjectCenter(o);
    const axial=['line','arrow','doubleArrow','dashed','ground','rope','spring','dimension','forceVector','velocityVector','accelerationVector','opticalAxis'].includes(o.kind);
    const axis=axial?Math.atan2(o.y2-o.y,o.x2-o.x)*180/Math.PI:0;
    drag={before,previous,selection:prior,rotating:true,axis,snapped:null,rawAngle:o.rotation||0,startAngle:Math.atan2(p.y-c.y,p.x-c.x),center:c,angle:value[selected].rotation||0};stage.setPointerCapture(e.pointerId);return;
   }
   const text=e.target.closest('text,[data-qw-vertex]')?.closest('[data-qw-object]'),hit=text?Number(text.dataset.qwObject):qwHitDiagram(value,p,5/scale);
   if(hit<0){if(!e.shiftKey)selectOnly(-1);drag={marquee:true,before,previous,selection:prior,start:p,prior:e.shiftKey?prior:new Set()};stage.setPointerCapture(e.pointerId);draw();return;}
   if(e.shiftKey){if(multi.has(hit))multi.delete(hit);else multi.add(hit);selected=[...multi].at(-1)??-1;draw();return;}
   if(!multi.has(hit))selectOnly(hit);else selected=hit;
  }else{
   if(value.length>=60)return;if(tool==='text'){newCaption(p);return;}
   if(['point','junction'].includes(tool)){
    remember();value.push({kind:tool,x:p.x,y:p.y,x2:p.x,y2:p.y,label:'',...(tool==='junction'?{id:qwId()}: {})});
    selectOnly(value.length-1);draw();return;
   }
   creating=true;draft={kind:tool,x:p.x,y:p.y,x2:p.x,y2:p.y,label:'',...(qwIsSolid(tool)?{solid:qwSolidDefaults(tool)}:tool==='arc'?{startAngle:0,endAngle:90}:tool==='regularPolygon'?{sides:6}:{})};
  }
  let handle=kind==='diagram'&&multi.size===1&&tool==='select'?e.target.closest('[data-qw-vertex]'):null;
  if(handle&&Number(handle.closest('[data-qw-object]').dataset.qwObject)!==selected)handle=null;
  drag={creating,draft,before,previous,selection:prior,start:coordinate,screen:{x:e.clientX,y:e.clientY},pixels:0,indices:selectedIndices(),vertexIndex:handle?Number(handle.dataset.qwVertex):-1};
  stage.setPointerCapture(e.pointerId);draw(false);
 };
 stage.onpointermove=e=>{
  if(!drag){if(kind==='diagram'&&(tool==='angle'||tool==='angleArc')&&anglePoints.length){angleHover=point(e);draw(false);}return;}const p=point(e),coordinate=kind==='graph'?gridPoint(p):p;
  if(kind==='diagram'&&drag.creating&&drag.draft?.kind==='rope'&&snapGeometry&&!e.shiftKey){
   if(Math.abs(coordinate.x-drag.start.x)<=7)coordinate.x=drag.start.x;
   if(Math.abs(coordinate.y-drag.start.y)<=7)coordinate.y=drag.start.y;
  }
  if(drag.q3Radius!==undefined){const o=value[drag.q3Radius];o.construction={...o.construction,radius:qwNum(Math.hypot(p.x-drag.cx,p.y-drag.cy),1,2000,1)};const f=props.querySelector('[data-q3-param="radius"]');if(f)f.value=String(Number(o.construction.radius.toFixed(3)));draw(false);return;}
  if(drag.q3point!==undefined){const i=drag.q3point,original=drag.before[i];if(!original.fixed){try{const at={x:Math.min(520,Math.max(0,original.x+p.x-drag.start.x)),y:Math.min(320,Math.max(0,original.y+p.y-drag.start.y))};value[i]=qs3DragPoint(original,at,value);draw(false);}catch(error){hint.textContent=error.message;}}return;}
  if(drag.angleResize){
   const o=drag.before[selected],local=qwRotatePoint(p,qwObjectCenter(o),-(o.rotation||0));
   if(o.kind==='angle'){
    const v=qwAngleGeometry(o).vertex;
    value[selected].radius=Math.round(qwNum(Math.hypot(local.x-v.x,local.y-v.y),8,80,25));
   }else{
    const [a,c,b]=o.markerPoints||[],v=c?{x:a.x+b.x-c.x,y:a.y+b.y-c.y}:o;
    resizeMarker(value[selected],Math.round(qwNum(Math.hypot(local.x-v.x,local.y-v.y)/Math.SQRT2,6,60,12)));
   }
   draw(false);return;
  }
  if(drag.label){
   let dx=p.x-drag.start.x,dy=p.y-drag.start.y;const bounds=kind==='graph'?{x:84,y:48,x2:449,y2:260}:{x:3,y:3,x2:517,y2:317};
   dx=qwNum(dx,bounds.x-drag.box.x,bounds.x2-drag.box.x-drag.box.w,0);dy=qwNum(dy,bounds.y-drag.box.y,bounds.y2-drag.box.y-drag.box.h,0);
   const info=labelInfo(drag.label);if(info){if(info.free){const original=labelInfo(drag.label,drag.before);setObject(info.ownerIndex,kind==='graph'?qwTranslateGraphObject(original.object,dx/(QW_PLOT.right-QW_PLOT.left)*(value.xmax-value.xmin),-dy/(QW_PLOT.bottom-QW_PLOT.top)*(value.ymax-value.ymin)):qwTranslateObject(original.object,dx,dy));}else info.set({mode:'manual',dx:Number((drag.initial.dx+dx).toFixed(3)),dy:Number((drag.initial.dy+dy).toFixed(3))});}
   draw(false);return;
  }
  if(drag.view){
   const key=drag.view,initial=drag.before[selected].solid[key];
   const delta=key==='azimuth'?e.clientX-drag.x:drag.y-e.clientY;
   const raw=initial+delta*.5;
   const angle=key==='azimuth'?(raw>180||raw< -180?((raw+180)%360+360)%360-180:raw):Math.max(-90,Math.min(90,raw));
   value[selected].solid[key]=angle;
   props.querySelector('[data-solid="'+key+'"]').value=String(+angle.toFixed(5));
   draw(false);return;
  }
  if(drag.solidResize){
   const o=drag.before[selected],c=qwObjectCenter(o);
   const size=o.x2-o.x+drag.sx*(p.x-drag.start.x)+drag.sy*(p.y-drag.start.y);
   Object.assign(value[selected],qwSolidFrame(c.x,c.y,size));draw(false);return;
  }
  if(drag.marquee){drag.end=p;draw(false);return;}
  if(drag.rotating){const angle=Math.atan2(p.y-drag.center.y,p.x-drag.center.x);drag.rawAngle=drag.angle+(angle-drag.startAngle)*180/Math.PI;dragRotation(e.shiftKey);draw(false);return;}
  drag.pixels=Math.hypot(e.clientX-drag.screen.x,e.clientY-drag.screen.y);
  if(drag.creating){
   if(kind==='diagram'&&qwIsSolid(drag.draft.kind)){
    const a=drag.start,size=Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y));
    Object.assign(drag.draft,qwSolidFrame((p.x+a.x)/2,(p.y+a.y)/2,size));
   }else if(kind==='diagram'&&drag.draft.kind==='circle'){Object.assign(drag.draft,qs4DragCircle(drag.start,coordinate));
   }else if(kind==='diagram'&&drag.draft.kind==='arc'){
    const c=drag.start,r=Math.min(Math.hypot(p.x-c.x,p.y-c.y),c.x,520-c.x,c.y,320-c.y);
    Object.assign(drag.draft,{x:c.x-r,y:c.y-r,x2:c.x+r,y2:c.y+r});
   }else{drag.draft.x2=coordinate.x;drag.draft.y2=coordinate.y;}
  }
  else if(kind==='graph'){
   let dx=coordinate.x-drag.start.x,dy=coordinate.y-drag.start.y;
   const legacy=drag.indices.filter(i=>i<value.points.length).map(i=>drag.before.points[i]);
   if(legacy.length){dx=qwNum(dx,value.xmin-Math.min(...legacy.map(p=>p.x)),value.xmax-Math.max(...legacy.map(p=>p.x)),0);dy=qwNum(dy,value.ymin-Math.min(...legacy.map(p=>p.y)),value.ymax-Math.max(...legacy.map(p=>p.y)),0);}
   for(const i of drag.indices)setObject(i,qwTranslateGraphObject(objectAt(i,drag.before),dx,dy));
  }else{
   if(drag.indices.some(i=>value[i]?.fixed)){hint.textContent='Объект зафиксирован. Снимите фиксацию в свойствах.';return;}
   if(drag.indices.some(i=>qs3Op(value[i]?.construction)||qs2Link(value[i]?.construction)||['midpoint','angleBisector','perpendicularBisector'].includes(value[i]?.construction?.kind))){
    const roots=drag.indices.length>1&&qs4GroupRoots(drag.before,drag.indices);
    if(!roots?.length){hint.textContent='Для переноса выделите построение вместе со всеми опорами.';return;}
    const bs=drag.indices.map(i=>{const o=drag.before[i];return ['ray','infiniteLine'].includes(o.kind)?{x:o.x,y:o.y,x2:o.x,y2:o.y}:qwObjectBounds(o);});
    let dx=p.x-drag.start.x,dy=p.y-drag.start.y;if(snapGeometry&&!e.shiftKey){dx=Math.round(dx/geometryStep)*geometryStep;dy=Math.round(dy/geometryStep)*geometryStep;}
    dx=qwNum(dx,-Math.min(...bs.map(v=>v.x)),520-Math.max(...bs.map(v=>v.x2)),0);dy=qwNum(dy,-Math.min(...bs.map(v=>v.y)),320-Math.max(...bs.map(v=>v.y2)),0);
    for(const i of roots)value[i]=qwTranslateObject(drag.before[i],dx,dy);draw(false);return;
   }
   const o=value[selected];
   if(drag.vertexIndex>=0&&o.vertices?.[drag.vertexIndex]){
    const initial=drag.before[selected];
    if(initial.rotation){o.vertices=initial.vertices.map(v=>qwRotatePoint(v,qwObjectCenter(initial),initial.rotation));o.rotation=0;}
    const location=!e.shiftKey&&(snapGeometry||o.kind==='angle')?qwSnapDiagramPoint(p,value,geometryStep,selected,snapGeometry,o.kind==='angle'):p;
    let at=qwRotatePoint(location,qwObjectCenter(o),-(o.rotation||0));
    if(o.kind==='angle'&&o.arcOnly&&drag.vertexIndex!==1){
     const v=o.vertices[1],original=initial.vertices.map(q=>qwRotatePoint(q,qwObjectCenter(initial),initial.rotation||0)),distance=Math.hypot(original[drag.vertexIndex].x-original[1].x,original[drag.vertexIndex].y-original[1].y),dx=at.x-v.x,dy=at.y-v.y,len=Math.hypot(dx,dy);
     if(len>.01){const ux=dx/len,uy=dy/len,bound=Math.min(ux>0?(520-v.x)/ux:ux<0?-v.x/ux:Infinity,uy>0?(320-v.y)/uy:uy<0?-v.y/uy:Infinity),r=Math.min(distance,bound);at={x:v.x+ux*r,y:v.y+uy*r};}
     else at=o.vertices[drag.vertexIndex];
    }
    o.vertices[drag.vertexIndex].x=qwNum(at.x,0,520,0);o.vertices[drag.vertexIndex].y=qwNum(at.y,0,320,0);
    const v=o.vertices;o.x=Math.min(...v.map(q=>q.x));o.y=Math.min(...v.map(q=>q.y));o.x2=Math.max(...v.map(q=>q.x));o.y2=Math.max(...v.map(q=>q.y));
   }else{
    // Extended geometry is clipped to the stage for selection, but movement is
    // bounded by its stored anchor: clipping endpoints must not pin the line.
    const bounds=drag.indices.map(i=>{const o=drag.before[i];return ['ray','infiniteLine'].includes(o.kind)?{x:o.x,y:o.y,x2:o.x,y2:o.y}:o.kind==='arc'||qwIsSolid(o.kind)?{x:o.x,y:o.y,x2:o.x2,y2:o.y2}:qwObjectBounds(o);});let dx=p.x-drag.start.x,dy=p.y-drag.start.y;
    if(snapGeometry&&!e.shiftKey){dx=Math.round(dx/geometryStep)*geometryStep;dy=Math.round(dy/geometryStep)*geometryStep;}
    dx=qwNum(dx,-Math.min(...bounds.map(b=>b.x)),520-Math.max(...bounds.map(b=>b.x2)),0);dy=qwNum(dy,-Math.min(...bounds.map(b=>b.y)),320-Math.max(...bounds.map(b=>b.y2)),0);
    for(const i of drag.indices)value[i]=qwTranslateObject(drag.before[i],dx,dy);
   }
  }
  draw(false);
 };
 const rotationModifier=e=>{if(e.key==='Shift'&&drag?.rotating){dragRotation(e.type==='keydown');draw(false);}};
 d.addEventListener('keydown',rotationModifier);d.addEventListener('keyup',rotationModifier);
 stage.onpointerup=()=>{
  if(!drag)return;const pending=drag;drag=null;
  if(pending.marquee){
   const a=pending.start,b=pending.end||a,r={x:Math.min(a.x,b.x),x2:Math.max(a.x,b.x),y:Math.min(a.y,b.y),y2:Math.max(a.y,b.y)};
   multi=new Set(pending.prior);objects().forEach((o,i)=>{const b=kind==='graph'?graphObjectBounds(o):qwObjectBounds(o);if(b.x>=r.x&&b.x2<=r.x2&&b.y>=r.y&&b.y2<=r.y2)multi.add(i);});selected=[...multi].at(-1)??-1;
  }
  if(pending.creating&&(kind==='graph'?pending.pixels>=4&&Math.hypot(pending.draft.x2-pending.draft.x,pending.draft.y2-pending.draft.y)>1e-9:qwValidDrag(pending.draft,pending.pixels))){
   const o=pending.draft;
   if(kind==='diagram'){
    if(qwIsSolid(o.kind)){tool='select';if(!value.length&&!canvasFrame.value)canvasFrame.value='ink';}
    if(['triangle','rightTriangle','quadrilateral'].includes(o.kind))o.vertices=qwGeometryVertices(o);
    if(QW_ELECTRICS.includes(o.kind)){
     o.id=qwId();
     if(['capacitor','inductor'].includes(o.kind)&&Math.abs(o.x2-o.x)<8){
      const cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2,span=Math.abs(o.y2-o.y)/2;
      o.x=Math.max(0,cx-span);o.x2=Math.min(520,cx+span);o.y=Math.max(0,cy-20);o.y2=Math.min(320,cy+20);o.rotation=90;
     }else if(o.kind!=='wireOrth'&&Math.abs(o.y2-o.y)<22){
      const cy=(o.y+o.y2)/2;o.y=Math.max(0,cy-24);o.y2=Math.min(320,cy+24);
     }
     if(o.kind==='wireOrth'){
      const start=qwNearestDiagramPort(value,{x:o.x,y:o.y},19),
       end=qwNearestDiagramPort(value,{x:o.x2,y:o.y2},19);
      if(start||end)o.links={...(start?{start:{id:start.id,port:start.port}}:{}),
       ...(end?{end:{id:end.id,port:end.port}}:{})};
     }
    }
    if(['convergingLens','divergingLens','mirror','focusMark','rightAngleMark','coordinateAxes'].includes(o.kind)){
     // Straight drags still produce a visible two-dimensional symbol.
     const size=o.kind==='focusMark'?6:12;
     if(Math.abs(o.x2-o.x)<4){const cx=(o.x+o.x2)/2;o.x=Math.max(0,cx-size);o.x2=Math.min(520,cx+size);}
     if(Math.abs(o.y2-o.y)<4){const cy=(o.y+o.y2)/2;o.y=Math.max(0,cy-size);o.y2=Math.min(320,cy+size);}
     if(o.kind==='focusMark')o.label='F';
    }
    if(o.kind==='forceVector')o.label='F';
    if(o.kind==='velocityVector')o.label='v';
    if(o.kind==='accelerationVector')o.label='a';
    if(o.kind==='torque'){o.label='M';o.direction='cw';}
    if(o.kind==='weightSet')o.count=2;
    if(o.kind==='dynamometer')o.reading=0;
    value.push(o);
   }else value.elements.push(o);
   selectOnly(objects().length-1);
  }
  if(JSON.stringify(value)!==JSON.stringify(pending.before)){
   try{value=kind==='graph'?qwValidateGraph(value):qwValidateDiagram(value);history.push(pending.before);history=history.slice(-30);future=[];}
   catch(error){value=pending.before;selectOnly(-1);draw();hint.textContent=error.message;return;}
  }
  draw();
 };
 function cancelDrag(){if(!drag)return;value=drag.before;selected=drag.previous;multi=drag.selection||new Set();drag=null;draw();}
 stage.onpointercancel=cancelDrag;stage.onlostpointercapture=cancelDrag;
 d.addEventListener('cancel',e=>{if(polyline.length||anglePoints.length||drag||multi.size){e.preventDefault();cancelDrag();polyline=[];anglePoints=[];angleHover=null;selectOnly(-1);draw();}});
 function remove(){if(selected<0)return;const caption=labelSelected&&labelInfo(labelSelected);if(caption&&!caption.free){remember();caption.clear();labelSelected='';draw();return;}remember();if(kind==='graph'){const count=value.points.length;value.points=value.points.filter((_,i)=>!multi.has(i));value.elements=value.elements.filter((_,i)=>!multi.has(i+count));}else{const removed=new Set(value.filter((_,i)=>multi.has(i)).map(o=>o.id).filter(Boolean));let changed=true;while(changed){changed=false;for(const o of value)if(o.id&&!removed.has(o.id)&&(qs2Link(o.construction)||qs3Op(o.construction))&&qs3Refs(o.construction).some(id=>removed.has(id))){removed.add(o.id);changed=true;}}value=qwResolveDiagram(value).filter((o,i)=>!multi.has(i)&&!removed.has(o.id)&&!(o.kind==='rightAngleMark'&&(removed.has(o.angleRef)||o.sideRefs?.some(ref=>removed.has(ref.id))))).map(o=>{const copy={...o};
   if(copy.construction&&removed.has(copy.construction.reference))delete copy.construction;
   if(copy.kind==='wireOrth'&&copy.links){
    copy.links={...copy.links};
    for(const [end,link] of Object.entries(copy.links))if(removed.has(link.id))delete copy.links[end];
    if(!Object.keys(copy.links).length)delete copy.links;
   }
   return copy;});}selectOnly(-1);draw();}
 stage.onkeydown=e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();multi=new Set(objects().map((_,i)=>i));selected=objects().length-1;draw();}
  else if(e.key==='Escape'&&(polyline.length||anglePoints.length||drag||multi.size)){e.preventDefault();cancelDrag();polyline=[];anglePoints=[];angleHover=null;selectOnly(-1);draw();}
  else if(e.key==='Enter'&&polyline.length){e.preventDefault();finishPolyline();}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();d.querySelector(e.shiftKey?'#qw-visual-redo':'#qw-visual-undo').click();}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();d.querySelector('#qw-visual-redo').click();}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();copySelection();}
 };
 d.querySelector('#qw-visual-undo').onclick=()=>{
  if(q3.active){q3.clear();tool='select';}cancelDrag();polyline=[];anglePoints=[];angleHover=null;if(history.length){
   future.push(structuredClone(value));value=history.pop();selectOnly(-1);draw();
  }
 };
 d.querySelector('#qw-visual-redo').onclick=()=>{
  if(q3.active){q3.clear();tool='select';}cancelDrag();polyline=[];anglePoints=[];angleHover=null;if(future.length){
   history.push(structuredClone(value));value=future.pop();selectOnly(-1);draw();
  }
 };
 // Live edits belong only to the active lab. Changing a recipe in the menu alone
 // never replaces a drawing. A slider gesture creates one undo transaction.
 let labGesture=null;
 const time04Merge=(key,p,source)=>{
  const raw=source.find(o=>o.physicsRecipe?.key===key)?.physicsRecipe,defaults=raw?new Map(qwScientificConstruction(key,raw.parameters).map(o=>[o.id,o])):new Map(),current=new Map(source.map(o=>[o.id,o])),prefix='lab3-'+key+'-';
  const next=qwScientificConstruction(key,p);for(const o of next){const old=current.get(o.id),standard=defaults.get(o.id);if(!old)continue;
   for(const prop of ['labelPosition','scienceArt','canvasFrame','fixed','labelSize','style'])if(old[prop]!==undefined)o[prop]=old[prop];
   if(standard&&old.label!==standard.label)o.label=old.label;
   if(standard&&old.kind==='text'&&o.kind==='text'){const dx=old.x-standard.x,dy=old.y-standard.y;o.x+=dx;o.x2+=dx;o.y+=dy;o.y2+=dy;}
  }return qwValidateDiagram([...next,...source.filter(o=>!o.id?.startsWith(prefix))]);};
 const time04=kind==='diagram'?qt04Transport(d,{value:()=>value,frame:time04Merge,preview:next=>{stage.innerHTML=qwDiagramSVG(next,true,showGrid?geometryStep:false);},accept:next=>{
  const different=JSON.stringify(next)!==JSON.stringify(value);if(different){remember();value=next;}selectOnly(-1);draw();
 }}):null;
 const labValues=()=>Object.fromEntries([...d.querySelectorAll('#qw-science-fields [data-lab-value]')].map(e=>[e.dataset.labKey,Number(e.value)]));
 d.addEventListener('focusout',e=>{if(e.target.dataset.labKey)labGesture=null;});
 d.addEventListener('change',e=>{if(e.target.dataset.labKey)labGesture=null;});
 d.addEventListener('input',e=>{
  const t=e.target,k=t.dataset.labKey;if(!k||kind!=='diagram'||t.value===''||!t.checkValidity())return;
  const peers=d.querySelectorAll('[data-lab-key="'+k+'"]');for(const el of peers)if(el!==t)el.value=t.value;
  const key=d.querySelector('#qw-science-kind')?.value,old=value.find(o=>o.physicsRecipe?.v===2)?.physicsRecipe;
  if(!old||old.key!==key)return;
  try{
   const next=qwScientificConstruction(key,labValues());const prefix='lab3-'+key+'-';
   const oldMap=new Map(value.map(o=>[o.id,o]));for(const o of next){const prev=oldMap.get(o.id);if(prev?.labelPosition)o.labelPosition=prev.labelPosition;if(o.kind==='text'&&prev?.labelSize)o.labelSize=prev.labelSize;}
   const merged=Object.hasOwn(QW_TIME04,key)?time04Merge(key,labValues(),value):qwValidateDiagram([...next,...value.filter(o=>!o.id?.startsWith(prefix))]);
   if(labGesture!==t)remember();labGesture=t;value=merged;selected=-1;labelSelected='';multi.clear();draw(false);const panel=d.querySelector('[data-qc3-panel]');if(panel)panel.outerHTML=qc3Panel(value,selected);
  }catch(err){hint.textContent=err.message;}
 });
 d.querySelector('#qw-visual-copy').onclick=copySelection;
 d.querySelector('#qw-visual-delete').onclick=remove;
 d.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.arrange){arrange(t.dataset.arrange);return;}if(kind==='diagram'&&(t.dataset.q3Tool||t.id==='qw-q3-cancel'||t.id==='qw-q3-finish'||t.dataset.q3Jump!==undefined)){
   if(t.dataset.q3Jump!==undefined){q3.clear();tool='select';selectOnly(Number(t.dataset.q3Jump));draw();}
   else if(t.id==='qw-q3-finish')q3Accept({x:0,y:0},7,-1,true);else q3Start(t.dataset.q3Tool||'');return;
  }if(q3.active&&t.dataset.objectSelect!==undefined){const j=Number(t.dataset.objectSelect),v=value[j];q3Accept({x:v.x,y:v.y},7,j);return;}
  if(t.dataset.tool){q3.clear();polyline=[];anglePoints=[];angleHover=null;tool=t.dataset.tool;constructionReference=kind==='diagram'&&['parallel','perpendicular'].includes(tool)&&linear(value[selected])?selected:-1;for(const b of d.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b===t));if(matchMedia('(max-width:1000px)').matches)showPanel('');draw();}
  if(kind==='diagram'&&t.hasAttribute('data-qc3-switch')){const o=value[selected];if(o&&['switchOpen','switchClosed'].includes(o.kind)){const next=structuredClone(value);next[selected].kind=o.kind==='switchOpen'?'switchClosed':'switchOpen';const valid=qwValidateDiagram(next);remember();value=valid;draw();}return;}
  if(kind==='diagram'&&t.id==='qw-science-apply'){
   const field=d.querySelector('#qw-science-number'),key=d.querySelector('#qw-science-kind').value;
   if(field?!field.reportValidity():[...d.querySelectorAll('[data-lab-value]')].some(el=>el.value===''||!el.reportValidity()))return;
   try{const next=qwScientificConstruction(key,field?field.valueAsNumber:labValues());
    if(value.length&&!confirm('Заменить текущую схему новым построением? Действие можно отменить.'))return;
    remember();value=next;selected=-1;labelSelected='';multi.clear();tool='select';drag=null;polyline=[];anglePoints=[];angleHover=null;constructionReference=-1;
    draw();for(const b of d.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool==='select'));
   }catch(error){hint.textContent=error.message;}return;
  }
  if(t.id==='qw-label-reset'&&labelSelected){const info=labelInfo(labelSelected);if(info&&!info.free){remember();info.set({mode:'auto',dx:0,dy:0});draw();}return;}
  if(t.id==='qw-finish-polyline'){finishPolyline();return;}
  if(t.dataset.graphObject!==undefined){const i=Number(t.dataset.graphObject);if(e.shiftKey){if(multi.has(i))multi.delete(i);else multi.add(i);selected=[...multi].at(-1)??-1;}else selectOnly(i);tool='select';draw();if(!e.shiftKey)props.scrollTop=0;return;}
  if(t.dataset.styleColor){applyStyle(t.dataset.styleKey,t.dataset.styleColor);return;}
  if(t.dataset.rotate){rotateSelected((value[selected]?.rotation||0)+Number(t.dataset.rotate));return;}
  if(t.id==='qw-unlink-wire'&&kind==='diagram'&&value[selected]?.kind==='wireOrth'){
   remember();delete value[selected].links;draw();return;
  }
  if(t.id==='qw-equal-axis-range'&&kind==='graph'){try{const next=qwValidateGraph({...value,...qwEqualAxisRange(value)});remember();value=next;draw();showRangeWarning();}catch(e){hint.textContent=e.message;hint.className='qw-error';}return;}
  if(t.hasAttribute('data-q4-group-apply')){try{const next=qs4Similarity(value,selectedIndices(),props.querySelector('[data-q4-group-angle]').valueAsNumber,props.querySelector('[data-q4-group-factor]').valueAsNumber,qwValidateDiagram);remember();value=next;draw();}catch(e){hint.textContent=e.message;hint.className='qw-error';}return;}
  if(t.hasAttribute('data-q4-apply-scale')){try{const cfg=qs3MeasureConfig({unit:props.querySelector('[data-q4-unit]').value,pxPerUnit:props.querySelector('[data-q4-scale]').valueAsNumber}),next=structuredClone(value);for(const n of next){n.diagramScale={...cfg};if(n.measurement)n.measurement={...cfg};}const valid=qwValidateDiagram(next);remember();value=valid;draw();}catch(e){hint.textContent=e.message;hint.className='qw-error';}return;}
  if(t.id==='qw-align-block'){const plane=value[Number(d.querySelector('#qw-align-plane').value)];rotateSelected(qwInclineAngle(plane));return;}
  if(t.dataset.layer&&multi.size){labelSelected='';remember();const picked=value.filter((_,i)=>multi.has(i)),rest=value.filter((_,i)=>!multi.has(i));value=t.dataset.layer==='front'?[...rest,...picked]:[...picked,...rest];multi=new Set(picked.map((_,i)=>t.dataset.layer==='front'?rest.length+i:i));selected=[...multi].at(-1);draw();return;}
  if(t.dataset.construction){
   try{
    if(value.length>=60)throw Error('Максимум 60 фигур');
    const index=Number(d.querySelector('#qw-construction-vertex')?.value||0);
    const next=structuredClone(value),ref=next[selected],op=t.dataset.construction==='choice'?d.querySelector('#qw-triangle-relation').value:t.dataset.construction;
    if(!ref)throw Error('Выберите исходную фигуру');
    ref.id??=qwId();
    let other=null,branch=0;
    if(op==='intersection'){other=next[Number(d.querySelector('#qw-cross-other').value)];if(!other||ref===other)throw Error('Выберите второй объект');other.id??=qwId();branch=Number(d.querySelector('#qw-cross-branch').value);}
    if(op==='tangentAt'){other=next[Number(d.querySelector('#qw-tangent-point').value)];if(other?.kind!=='point')throw Error('Выберите точку на окружности');other.id??=qwId();}
    const node=qs2NewNode(op,ref.id,qwId(),index,other?.id,branch);if(op==='circleCenter')node.label='O';
    // Keep source selected: a teacher can add several relations in succession.
    if(op==='intersection'){const used=new Set(next.map(v=>v.label).filter(Boolean));node.label='P';for(let j=1;used.has(node.label);j++)node.label='P'+j;}
    const valid=qwValidateDiagram([...next,node]);if(valid.at(-1).geometryValid===false)throw Error('В текущем положении такое построение не определено на листе');
    remember();value=valid;tool='select';draw();
    d.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool==='select')));
   }catch(error){hint.textContent=error.message;hint.className='qw-error';}
   return;
  }if(t.id==='qw-add-point'&&kind==='graph'&&value.points.length<40){remember();value.points.push({...qwSnapGraphPoint(value,(value.xmin+value.xmax)/2,(value.ymin+value.ymax)/2),label:''});selected=value.points.length-1;draw();}if(t.dataset.pointDelete!==undefined){selectOnly(Number(t.dataset.pointDelete));remove();}if(t.dataset.pointUp!==undefined){const i=Number(t.dataset.pointUp);if(i>0){remember();[value.points[i-1],value.points[i]]=[value.points[i],value.points[i-1]];draw();}}if(t.dataset.objectSelect!==undefined){const i=Number(t.dataset.objectSelect);if(e.shiftKey){if(multi.has(i))multi.delete(i);else multi.add(i);selected=[...multi].at(-1)??-1;}else selectOnly(i);tool='select';draw();}});
 for(const event of ['pointerdown','focusin'])d.addEventListener(event,e=>{if(e.target.dataset.style)e.target._qwTargets=selectedIndices();});
 d.addEventListener('change',e=>{const t=e.target;
  if(exitDialog?.open&&pendingField?.field===t)return;
  const before=structuredClone(value),hist=[...history],redoBefore=[...future];
  const tracked=pendingField?.field===t;
  if(tracked){fieldError='';pendingField.dirty=false;}
  try{if(t.id==='qw-q3-tool'){q3Start(t.value);return;}
   if(t.hasAttribute('data-q4-mark')||t.hasAttribute('data-q4-free-radius')){const next=structuredClone(value),o=next[selected];if(!o)return;
    if(t.hasAttribute('data-q4-mark')){const k=t.dataset.q4Mark;if(!['angleMarks','parallelMarks'].includes(k))return;if(+t.value)o[k]=+t.value;else delete o[k];}
    else{if(o.fixed||o.construction||o.kind!=='circle'||!qs2SourceShape(o))throw Error('Радиус этой фигуры не редактируется');const c={x:(o.x+o.x2)/2,y:(o.y+o.y2)/2},r=t.valueAsNumber*(qs4ScaleOf(next)||o.measurement||{pxPerUnit:1}).pxPerUnit;if(!Number.isFinite(r)||r<1||r>Math.min(c.x,c.y,520-c.x,320-c.y))throw Error('Окружность должна помещаться на листе');Object.assign(o,qs2Circle(c,r));}
    const valid=qwValidateDiagram(next);remember();value=valid;draw();return;}
   if(t.matches('[data-q3-fixed],[data-q3-measure],[data-q3-scale],[data-q3-unit],[data-q3-param],[data-q3-relink]')){
    const next=structuredClone(value),o=next[selected];if(!o)return;
    if(t.hasAttribute('data-q3-relink')){if(!o.construction)throw Error('Нет зависимости');const slot=Number(t.dataset.q3Relink),j=Number(t.value);if(!next[j]||j===selected)throw Error('Неверная опора');const id=next[j].id??=qwId();if(slot<3)o.construction[['reference','other','third'][slot]]=id;else o.construction.extra[slot-3]=id;}
    else if(t.hasAttribute('data-q3-fixed')){if(t.checked)o.fixed=true;else delete o.fixed;}
    else if(t.hasAttribute('data-q3-measure')){if(t.checked)o.measurement={...(qs4ScaleOf(next)||{unit:'ед.',pxPerUnit:1})};else delete o.measurement;}
    else if(t.dataset.q3Param){if(!o.construction||o.fixed)throw Error('Сначала снимите фиксацию.');o.construction[t.dataset.q3Param]=t.valueAsNumber*(t.dataset.q3Param==='distance'?(qs4ScaleOf(next)||o.measurement||{pxPerUnit:1}).pxPerUnit:1);}
    else if(t.hasAttribute('data-q3-scale'))o.measurement.pxPerUnit=t.valueAsNumber;
    else o.measurement.unit=t.value.trim();
    if(qs4ScaleOf(next)&&(t.hasAttribute('data-q3-scale')||t.hasAttribute('data-q3-unit'))){const cfg=qs3MeasureConfig(o.measurement);for(const n of next){n.diagramScale={...cfg};if(n.measurement)n.measurement={...cfg};}}
    const validated=qwValidateDiagram(next);remember();value=validated;draw();return;
   }
   if(t.id==='qw-show-grid-geometry'){showGrid=t.checked;saveDiagramPreference();draw(false);return;}if(t.id==='qw-snap-geometry'){snapGeometry=t.checked;saveDiagramPreference();draw(false);return;}if(t.id==='qw-grid-step-geometry'){geometryStep=Number(t.value);saveDiagramPreference();draw(false);return;}
   if(t.id==='qw-label-mode'||t.dataset.labelOffset||t.dataset.freeLabel){
    const info=labelInfo(labelSelected),node=labelNode();if(!info||!node)return;
    if(t.dataset.freeLabel){const n=Number(t.value);if(!Number.isFinite(n))throw Error('Проверьте координату');remember();const delta=n-info.object[t.dataset.freeLabel];setObject(info.ownerIndex,kind==='graph'?qwTranslateGraphObject(info.object,t.dataset.freeLabel==='x'?delta:0,t.dataset.freeLabel==='y'?delta:0):qwTranslateObject(info.object,t.dataset.freeLabel==='x'?delta:0,t.dataset.freeLabel==='y'?delta:0));}
    else{
     const stored=info.get();
     const pos=stored?.mode==='manual'?{...stored}:{dx:Number(node.dataset.labelOffsetX),dy:Number(node.dataset.labelOffsetY)};
     pos.mode=t.id==='qw-label-mode'?t.value:'manual';
     if(t.dataset.labelOffset)pos[t.dataset.labelOffset]=Number(t.value);
     const valid=qwLabelPosition(pos);remember();info.set(valid);
    }
    draw();return;
   }
   if(t.id==='qw-coordinate-mode'){
    const range=qwCoordinatePreset(t.value);const next=qwValidateGraph({...value,...(range||{}),coordinateMode:t.value});remember();value=next;draw();showRangeWarning();return;
   }
   if(t.dataset.elementField||t.dataset.elementCurve||t.dataset.polylineVertex!==undefined){
    const next=structuredClone(value),o=next.elements[selected-next.points.length];if(!o)return;
    if(t.dataset.elementField){const k=t.dataset.elementField;o[k]=k==='label'?t.value:Number(t.value);}
    else if(t.dataset.elementCurve){const k=t.dataset.elementCurve;o.curve[k]=k==='trig'?t.value:Number(t.value);}
    else o.vertices[Number(t.dataset.polylineVertex)][t.dataset.coordinate]=Number(t.value);
    const validated=qwValidateGraph(next);remember();value=validated;t.defaultValue=t.value;draw();return;
   }
   if(t.dataset.spatialPoint!==undefined){
    const next=structuredClone(value),o=next[selected],s=o?.solid?.sectionPoints?.[Number(t.dataset.spatialPoint)],k=t.dataset.pointField;if(!s)return;
    if(k==='ref')s.ref=t.value;else if(k==='u'||k==='v')s[k]=t.valueAsNumber;
    const validated=qwValidateDiagram(next);remember();value=validated;draw();return;
   }
   if(t.dataset.solid!==undefined){
    const next=structuredClone(value),o=next[selected],key=t.dataset.solid;
    if(!o?.solid)return;
    if(key==='size'){
     if(!Number.isFinite(t.valueAsNumber)||!t.checkValidity())throw Error('Размер от 8 до 320');
     const c=qwObjectCenter(o);Object.assign(o,qwSolidFrame(c.x,c.y,t.valueAsNumber));
     }else if(key==='sectionMode'){if(t.value==='points')o.solid.sectionPoints=qs4DefaultPoints(o.kind,qwSolidMesh(o.kind,o.solid));else delete o.solid.sectionPoints;}
    else if(key==='projection')o.solid.projection=t.value;
    else if(['diagonal','measureLine','compareLine'].includes(key)){if(t.value)o.solid[key]=t.value;else{delete o.solid[key];if(key==='measureLine')delete o.solid.compareLine;}}
    else {
     o.solid[key]=['hidden','section','vertexNames','axis'].includes(key)?t.checked:t.valueAsNumber;
     if(key==='n'){
      if(!Number.isInteger(o.solid.n)||o.solid.n<3||o.solid.n>12)throw Error('Число сторон основания: 3–12');
      if(o.solid.sectionPoints)o.solid.sectionPoints=qs4DefaultPoints(o.kind,qwSolidMesh(o.kind,o.solid));
      delete o.solid.diagonal;delete o.solid.measureLine;delete o.solid.compareLine;
     }
    }
    const validated=qwValidateDiagram(next);remember();value=validated;draw();return;
   }
   if(t.dataset.physicsField!==undefined){
    const next=structuredClone(value),o=next[selected];if(!o)return;
    const key=t.dataset.physicsField;o[key]=key==='direction'?t.value:Number(t.value);
    const validated=qwValidateDiagram(next);remember();value=validated;t.defaultValue=t.value;draw();return;
   }
   if(t.dataset.angleField!==undefined||t.dataset.angleMarkSize!==undefined){
    const next=structuredClone(value),o=next[selected];if(!o)return;
    if(t.dataset.angleField==='radius')o.radius=Number(t.value);
    else if(t.dataset.angleField==='sector')o.reflex=t.value==='reflex';
    else resizeMarker(o,Number(t.value));
    const validated=qwValidateDiagram(next);remember();value=validated;draw();return;
   }
   if(t.dataset.arcField!==undefined||t.dataset.diagramField!==undefined||t.dataset.polygonSides!==undefined){
    const next=structuredClone(value),o=next[selected];if(!o)return;
    if(t.dataset.polygonSides!==undefined){
     if(Number(t.value)!==o.sides&&value.some(m=>m.sideRefs?.some(r=>r.id===o.id)))
      throw Error('Сначала удалите связанный маркер прямого угла. При изменении числа сторон его рёбра заменятся.');
     o.sides=Number(t.value);
    }
    else if(t.dataset.arcField){
     const fields={cx:(o.x+o.x2)/2,cy:(o.y+o.y2)/2,radius:(o.x2-o.x)/2,startAngle:o.startAngle,endAngle:o.endAngle};fields[t.dataset.arcField]=Number(t.value);
     Object.assign(o,{x:fields.cx-fields.radius,y:fields.cy-fields.radius,x2:fields.cx+fields.radius,y2:fields.cy+fields.radius,startAngle:fields.startAngle,endAngle:fields.endAngle});
    }else o[t.dataset.diagramField]=Number(t.value);
    const validated=qwValidateDiagram(next);remember();value=validated;t.defaultValue=t.value;draw();return;
   }
   if(t.dataset.legacyPaint){const style=qwValidateStyle({stroke:t.value});remember();value[t.dataset.legacyPaint]={...value[t.dataset.legacyPaint],...style};draw(false);return;}
   if(kind==='diagram'&&t.hasAttribute('data-qc3-number')){const o=value[selected];if(!o||!t.reportValidity()||t.value==='')return;const next=structuredClone(value);next[selected].electricValue=t.valueAsNumber;const valid=qwValidateDiagram(next);remember();value=valid;draw();return;}
   if(kind==='diagram'&&t.id==='qw-science-kind'){d.querySelector('#qw-science-fields').innerHTML=qwScientificFields(t.value);return;}
   if(t.id==='qw-diagram-preset'&&t.value!=='none'){
    remember();value=qwPhysicsPreset(t.value);selected=-1;tool='select';draw();
    d.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool==='select')));return;
   }
   if(t.dataset.style){applyStyle(t.dataset.style,t.type==='number'?Number(t.value):t.value,t._qwTargets||selectedIndices());return;}
   if(t.id==='qw-block-rotation'&&value[selected]){
    const next=structuredClone(value);setRotation(next[selected],Number(t.value));
    const validated=qwValidateDiagram(next);remember();value=validated;draw();return;
   }if(t.dataset.graphField){const next=structuredClone(value),k=t.dataset.graphField;if(['xlabel','ylabel'].includes(k)&&qwScienceExpression(t.value))next[k+'Math']=3;next[k]=t.type==='checkbox'?t.checked:t.type==='number'?Number(t.value):t.value;if(['xmin','xmax','ymin','ymax'].includes(k))next.coordinateMode='custom';const validated=qwValidateGraph(next);remember();value=validated;draw(false);showRangeWarning();}if(t.dataset.pointField){const next=structuredClone(value),k=t.dataset.pointField;if(k==='label'&&qwScienceExpression(t.value))next.points[Number(t.dataset.pointIndex)].mathVersion=3;next.points[Number(t.dataset.pointIndex)][k]=k==='label'?t.value:Number(t.value);const validated=qwValidateGraph(next);remember();value=validated;draw(false);}if(t.id==='qw-object-label'&&value[selected]){remember();if(qwScienceExpression(t.value))value[selected].mathVersion=3;value[selected].label=t.value;draw(false);}
   if(t.dataset.edgeIndex!==undefined&&value[selected]?.vertices){
    const next=structuredClone(value),index=Number(t.dataset.edgeIndex);
    if(!next[selected].edgeLabels)next[selected].edgeLabels=next[selected].vertices.map(()=>'');
    next[selected].edgeLabels[index]=t.value.slice(0,40);
    if(qwScienceExpression(t.value))next[selected].mathVersion=3;
    const validated=qwValidateDiagram(next);remember();value=validated;draw();
   }
   if(t.dataset.vertexIndex!==undefined&&value[selected]?.vertices){
    const next=structuredClone(value),vertex=next[selected].vertices[Number(t.dataset.vertexIndex)],
     key=t.dataset.vertexField;
    if(!vertex||!['label','x','y'].includes(key))throw Error('Неизвестный параметр вершины');
    vertex[key]=key==='label'?t.value:Number(t.value);
    if(key==='label'&&qwScienceExpression(t.value))next[selected].mathVersion=3;
    const v=next[selected].vertices;next[selected].x=Math.min(...v.map(p=>p.x));next[selected].y=Math.min(...v.map(p=>p.y));next[selected].x2=Math.max(...v.map(p=>p.x));next[selected].y2=Math.max(...v.map(p=>p.y));
    const validated=qwValidateDiagram(next);remember();value=validated;draw();
   }
   if(t.id==='qw-curve-family'){
    const next=structuredClone(value);next.curveFamily=t.value;
    const validated=qwValidateGraph(next);remember();value=validated;draw();
   }
   if(t.dataset.curveParam||t.id==='qw-curve-trig'){
    const next=structuredClone(value);
    if(t.dataset.curveParam)next.curve[t.dataset.curveParam]=Number(t.value);
    else next.curve.trig=t.value;
    const validated=qwValidateGraph(next);remember();value=validated;draw(false);
   }if(t.id==='qw-graph-preset'&&t.value!=='custom'){
    remember();value=qwGraphDefault();
    const ps={v:[[0,0],[2,6],[6,6],[9,0]],x:[[0,2],[4,8],[9,8]],a:[[0,4],[5,4],[5,0],[9,0]],p:[[1,9],[2,5],[4,2.5],[9,1]],i:[[0,0],[3,3],[8,8]]};
    if(ps[t.value]){
     value.points=ps[t.value].map(([x,y])=>({x,y,label:''}));
     value.xlabel={v:'t, с',x:'t, с',a:'t, с',p:'V, л',i:'U, В'}[t.value];
     value.ylabel={v:'v, м/с',x:'x, м',a:'a, м/с²',p:'p, кПа',i:'I, А'}[t.value];
     value.smooth=t.value==='p';
    }else if(t.value==='parabola'){
     Object.assign(value,{xmin:-5,xmax:5,ymin:-2,ymax:10,xlabel:'x',ylabel:'y',curveFamily:'quadratic'});
     value.curve={...value.curve,a:0.4,b:0,c:0};
    }else if(t.value==='sin'||t.value==='cos'){
     Object.assign(value,{xmin:-6,xmax:6,ymin:-4,ymax:4,xlabel:'x',ylabel:'y',step:1,curveFamily:'trigonometric'});
     value.curve={...value.curve,trig:t.value,amplitude:3,frequency:1,phase:0,offset:0};
    }
    value.coordinateMode=value.xmin<0&&value.ymin<0?'math':value.xmin===0&&value.ymin<0?'positiveX':'first';
    selected=-1;draw();
   }if(t instanceof HTMLInputElement)t.defaultValue=t.value;}catch(error){
   value=before;history=hist;future=redoBefore;
   if(tracked){pendingField.dirty=true;fieldError=error.message;hint.textContent=error.message;hint.className='qw-error';}
   else{draw();hint.textContent=error.message;hint.className='qw-error';}
  }finally{if(tracked&&!fieldError&&pendingField?.field===t){pendingField.baseline=t.value;pendingField.dirty=false;}}});
 // A second click while the first Save-and-exit closes the child must not
 // land on the newly exposed writing surface. Consume only a tiny hit zone,
 // only for the remainder of this specific activation's double-click interval.
 function guardReturnHit(hit){
  if(!hit||performance.now()>=hit.expires)return;
  const owner=d.closest('dialog:modal')||document.body,shield=document.createElement('span');
  shield.setAttribute('aria-hidden','true');shield.className='qw-visual-return-hit';
  const z=owner.currentCSSZoom||1,r=12;
  shield.style.cssText='position:fixed;left:'+((hit.x-r)/z)+'px;top:'+((hit.y-r)/z)+'px;width:'+(2*r/z)+'px;height:'+(2*r/z)+'px;z-index:2147483647;pointer-events:auto;background:transparent;touch-action:none';
  const swallow=e=>{e.preventDefault();e.stopImmediatePropagation();};
  let timer=setTimeout(()=>shield.remove(),Math.max(1,hit.expires-performance.now()));
  shield.addEventListener('pointerdown',e=>{swallow(e);clearTimeout(timer);shield.setPointerCapture?.(e.pointerId);timer=setTimeout(()=>shield.remove(),500);});
  shield.addEventListener('pointerup',e=>{swallow(e);clearTimeout(timer);timer=setTimeout(()=>shield.remove(),0);});
  shield.addEventListener('click',swallow);shield.addEventListener('dblclick',swallow);
  shield.addEventListener('pointercancel',()=>{clearTimeout(timer);shield.remove();});
  owner.append(shield);
 }
 async function apply(toBank,fromExit=false,hit=null){
  if(saving||!d.isConnected||!d.open)return;
  time04?.settle();
  if((q3.active&&q3.count)||polyline.length||anglePoints.length||drag){hint.textContent='Завершите построение или отмените незавершённый шаг клавишей Escape.';hint.className='qw-error';return;}
  try{
   if(pendingField?.dirty&&pendingField.field.isConnected){
    const field=pendingField.field;
    if(!field.checkValidity())throw Error('Исправьте значение активного поля.');
    field.dispatchEvent(new Event('change',{bubbles:true}));
    if(fieldError){field.focus({preventScroll:true});throw Error(fieldError);}
   }
   if(document.activeElement?.closest?.('.qw-visual-dialog')===d)document.activeElement.blur();
   if(d.querySelector('[data-qg-panel]')?.qgCommit?.()===false){hint.textContent='Исправьте выражение функции перед сохранением.';hint.className='qw-error';return;}
   let validated=kind==='graph'?qwValidateGraph(value):qwValidateDiagram(value);
   if(canvasFrame&&validated.length){for(const o of validated)delete o.canvasFrame;if(canvasFrame.value)validated[0].canvasFrame=canvasFrame.value;}
   validated=qs4ArtCommit(JSON.parse(initialVisual),validated,kind==='graph'?qwValidateGraph:qwValidateDiagram);
   if(kind==='diagram'&&!validated.length&&!JSON.parse(initialVisual).length)throw Error('Добавьте объект схемы перед применением или выйдите без сохранения.');
   saving=true;hint.className='';hint.textContent='Сохранение…';d.setAttribute('aria-busy','true');
   // Keep the footer/status visible while the receiving editor accepts the copy.
   const controls=[...d.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
   controls.forEach(el=>el.disabled=true);d.querySelector('.qw-dialog-body').inert=true;
   let after;
   try{
    if(correction)await correction.save(validated,toBank);
    else if(onCommit){after=await onCommit(kind,validated,{fromExit});if(after===false)throw Error('Родительский редактор не принял изменение. Повторите попытку.');}
    else qwChange(()=>{q[kind]=validated;q.figure=kind;});
   }finally{controls.forEach(el=>el.disabled=false);d.querySelector('.qw-dialog-body').inert=false;d.removeAttribute('aria-busy');}
   visualCommitted=true;guardReturnHit(hit);d.close();
   if(correction)correction.back();else if(typeof after==='function')after();
  }catch(e){hint.textContent=e.message||String(e);hint.className='qw-error';}
  finally{saving=false;if(d.isConnected&&d.open&&!d.contains(document.activeElement))stage.focus({preventScroll:true});}
 }

 const applyButton=d.querySelector('[data-qw-action="visual-apply"]');
 applyButton.onclick=()=>apply(false);
 const bankButton=d.querySelector('[data-qw-action="visual-bank"]');
 if(bankButton)bankButton.onclick=()=>apply(true);
 d.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();e.stopPropagation();e.target.blur();applyButton.click();}});
 if(correction){const info=labelInfo(correction.label);if(info){selectOnly(info.ownerIndex);labelSelected=correction.label;}}
 draw();stage.focus({preventScroll:true});
}
function qwNew(){if((qwDoc.tasks.length||qwCorrupt)&&!confirm('Создать новую работу? Для резервной копии сохраните QWORK.'))return;qwRemember();if(qwDoc.tasks.length)qwRecentWork=structuredClone(qwDoc);qwCorrupt='';qwDoc=qwProject();qwDoc.layout='booklet';qwDoc.printSettings=qwPrintSettings({profile:'exam'});qwSelected='';qwPersist();qwRender();}
function qwAction(action,button){
 if(action==='return-bank'){route('bank');return;}
 const q=qwCurrent();
 if(!qwCanNavigate())return;
 if(action==='new'){qwNew();return;}if(action==='open'){document.getElementById('qw-file')?.click();return;}if(action==='save'){qwSaveFile();return;}if(action==='settings'){qwSettings();return;}if(action==='preview'){qwPreview();return;}if(action==='answers'){qwPreview('answers');return;}if(action==='pdf'||action==='pdf-text'){qwPrintTextPDF();return;}if(action==='pdf-student'||action==='pdf-teacher'){if(action==='pdf-teacher')qwPreview('answers');else qwPrintTextPDF();return;}
 if(action==='left'||action==='right'||action==='close-panels'){qwLeft=action==='left'?!qwLeft:false;qwRight=action==='right'?!qwRight:false;qwRender();return;}
 if(action==='quick-add'||action==='add'||action==='part'){const name=action==='part'?prompt('Название части','Часть '+(new Set(qwDoc.tasks.map(q=>q.part)).size+1)):null;if(action==='part'&&name===null)return;qwChange(()=>{const t=qwQuickTask(button?.dataset.type||'short');t.part=name||q?.part||'Часть 1';if(['math','geometry','algebra'].includes(qwDoc.subject)&&t.figure==='graph')Object.assign(t.graph,qwCoordinatePreset('math'),{coordinateMode:'math',xlabel:'x',ylabel:'y'});let at=qwDoc.tasks.length;if(action!=='part'&&q){at=qwDoc.tasks.map(t=>t.part).lastIndexOf(q.part)+1;}qwDoc.tasks.splice(at,0,t);qwSelected=t.id;qwLeft=false;});const surface=document.querySelector('#qw-task-editor [data-bank-live=prompt]');if(surface)qwFocusCondition(surface);return;}
 if(action==='recent'&&qwRecentWork){qwChange(()=>{qwDoc=structuredClone(qwRecentWork);qwSelected='';});return;}
 if(action==='select'){qwSelected=button.dataset.id;qwLeft=false;qwRender();return;}
 if(action==='undo'||action==='redo'){const from=action==='undo'?qwUndo:qwRedo,to=action==='undo'?qwRedo:qwUndo;while(from.length&&from.at(-1)===JSON.stringify(qwDoc))from.pop();if(from.length){to.push(JSON.stringify(qwDoc));qwDoc=qwValidate(JSON.parse(from.pop()));qwPersist();qwRender();}return;}
 if(action==='example'){if(qwDoc.tasks.length&&!confirm('Заменить текущую работу примером? Сохраните QWORK для резервной копии.'))return;qwChange(()=>{qwDoc=qwExample(qwDoc.subject);qwSelected=qwDoc.tasks[0].id;});return;}
 if(action==='recovery'){download('QuantumOffice-work-recovery.json',qwCorrupt||JSON.stringify(qwDoc),'application/json');return;}
 if(action==='bank'){qwBank();return;}if(action==='from-diag'){
  const source=typeof qdWorkingDoc==='function'?qdWorkingDoc():null;
  const entries=source?.sections.flatMap(s=>s.questions.map(q=>({question:q,id:q.id,subject:source.subject,grade:source.grade,topic:s.title,section:s.title})))||[];
  if(!entries.length){status('В открытой диагностике нет вопросов для копирования',true);return;}
  void qwDiagnosticTransfer(entries,'work',button);return;
 }
 if(!q)return;
 if(action==='up'||action==='down'){qwChange(()=>qwMove(qwDoc,q.id,action==='up'?-1:1));return;}
 if(action==='duplicate'){qwChange(()=>{const copy=qwDuplicate(qwDoc,q.id);if(copy)qwSelected=copy.id;});return;}
 if(action==='delete'){if(!confirm('Удалить задание '+(qwDoc.tasks.indexOf(q)+1)+'?'))return;qwChange(()=>{qwDoc.tasks=qwDoc.tasks.filter(t=>t.id!==q.id);qwSelected='';});return;}
 if(action==='bank-save'){qwBankSave();return;}
}
let qwDragging='',qwDropTarget=null,qwDragPanel=null,qwDragY=0,qwDragFrame=0;
function qwScrollDrag(){if(!qwDragging||!qwDragPanel?.isConnected)return;const b=qwDragPanel.getBoundingClientRect(),direction=qwDragY<b.top+40?-1:qwDragY>b.bottom-40?1:0;if(direction)qwDragPanel.scrollTop+=direction*14;qwDragFrame=requestAnimationFrame(qwScrollDrag);}
function qwClearDrop(){document.querySelectorAll('.qw-drop-before,.qw-drop-after').forEach(e=>e.classList.remove('qw-drop-before','qw-drop-after'));qwDropTarget=null;}
if(typeof document!=='undefined'){
 document.addEventListener('dragstart',e=>{const h=e.target.closest('[data-drag-id]');if(!qwActive()||!h)return;qwDragging=h.dataset.dragId;qwDragPanel=h.closest('.qw-left');qwDragY=e.clientY;cancelAnimationFrame(qwDragFrame);qwDragFrame=requestAnimationFrame(qwScrollDrag);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-qwork-task',qwDragging);});
 document.addEventListener('dragover',e=>{if(!qwActive()||!qwDragging)return;qwDragY=e.clientY;if(e.target.closest('.qw-left'))e.preventDefault();const target=e.target.closest('[data-task-row],[data-task-part]');if(!target)return;e.preventDefault();e.dataTransfer.dropEffect='move';qwClearDrop();const row=target.dataset.taskRow,b=target.getBoundingClientRect(),after=row!==undefined&&e.clientY>b.top+b.height/2,gap=row!==undefined?Number(row)+(after?1:0):Number(target.dataset.taskGap),part=row!==undefined?qwDoc.tasks[Number(row)].part:target.dataset.taskPart;qwDropTarget={gap,part};target.classList.add(after?'qw-drop-after':'qw-drop-before');const panel=target.closest('.qw-left'),r=panel.getBoundingClientRect();if(e.clientY<r.top+45)panel.scrollTop-=15;if(e.clientY>r.bottom-45)panel.scrollTop+=15;});
 document.addEventListener('drop',e=>{if(!qwActive()||!qwDragging||!qwDropTarget)return;e.preventDefault();const id=qwDragging,target=qwDropTarget;qwDragging='';cancelAnimationFrame(qwDragFrame);qwClearDrop();if(e.dataTransfer.getData('application/x-qwork-task')!==id)return;const next=structuredClone(qwDoc);if(qwReorder(next,id,target.gap,target.part))qwChange(()=>{qwDoc=next;qwSelected=id;});});
 document.addEventListener('dragend',()=>{qwDragging='';cancelAnimationFrame(qwDragFrame);qwClearDrop();});
 document.addEventListener('click',e=>{if(!qwActive()||e.target.closest('#qw-dialog,#qw-publication-result,#qw-personal-publish-dialog'))return;const b=e.target.closest('[data-qw-action],[data-action^="work-"]');if(!b)return;e.preventDefault();e.stopPropagation();qwAction(b.dataset.qwAction||b.dataset.action.slice(5),b);},true);
 document.addEventListener('focusin',e=>{if(qwActive()&&e.target.matches('#qo-work-root textarea,#qo-work-root input[data-qw-field]'))qwRemember();});
 document.addEventListener('input',e=>{if(!qwActive())return;const t=e.target,k=t.dataset.qwField,q=qwCurrent();if(!q||!['prompt','answer','criteria','comment','part','title'].includes(k))return;q[k]=qwText(t.value,k==='part'||k==='title'?120:16000);qwPersist();qwPreviewSelected();});
 document.addEventListener('change',async e=>{if(!qwActive())return;const t=e.target;
  if(t.id==='qw-file'){const file=t.files?.[0];t.value='';if(!file)return;try{if(file.size>QW_LIMITS.bytes)throw Error('Файл больше 18 МБ');const next=qwValidate(JSON.parse(await file.text()));for(const image of new Set(next.tasks.flatMap(q=>[q.image,...(q.illustrations||[]).filter(f=>f.kind==='image').flatMap(f=>[f.data,f.illustration?.original])]).filter(Boolean)))await qwImage(image);if((qwDoc.tasks.length||qwCorrupt)&&!confirm('Открыть работу вместо текущей? Сохраните текущую в QWORK.'))return;const links=await qwCheckWorkBankLinks(next);qwRemember();qwDoc=next;qwRecentWork=structuredClone(next);qwCorrupt='';qwSelected='';qwPersist();qwRender();status('Работа открыта'+(links.rebound?' · Уточнены номера банка: '+links.rebound:'')+(links.external?' · Внешние ссылки без локального подтверждения: '+links.external:''));}catch(e){status('Не удалось открыть QWORK: '+e.message,true);}return;}

  const k=t.dataset.qwField,q=qwCurrent();if(!q||!k||['prompt','answer','criteria','comment','part','title'].includes(k))return;if(k==='choices'){try{const choices=t.value.split(/\n/).map(s=>s.trim()).filter(Boolean);qwValidate({...qwDoc,tasks:qwDoc.tasks.map(a=>a===q?{...q,choices}:a)});qwRemember();q.choices=choices;t.defaultValue=t.value;qwPersist();qwPreviewSelected();}catch(error){status(error.message,true);}return;}qwRemember();if(t.type==='checkbox')q[k]=t.checked;else if(t.type==='number'){const ranges={points:[0,100],boxes:[1,30],solutionHeight:[24,500],figureWidth:[120,470]};const [min,max]=ranges[k]||[0,100];q[k]=qwNum(t.value,min,max,min);t.value=q[k];}else q[k]=t.value;
  if(k==='type'){if(q.type==='choice')q.choices??=qwTask('choice').choices;if(['extended','combined'].includes(q.type))q.solutionVisible=true;if(q.type==='graph')q.figure='graph';if(q.type==='diagram')q.figure='diagram';}
  qwPersist();if(t.tagName==='SELECT'||t.type==='checkbox')qwRender();else qwPreviewSelected();
 });
 window.addEventListener('keydown',e=>{if(page==='bank'&&(e.ctrlKey||e.metaKey)&&(e.code==='KeyS'||e.key.toLowerCase()==='s')&&!document.querySelector('dialog[open]:not(.qw-bank-inline)')){e.preventDefault();e.stopImmediatePropagation();(document.querySelector('[data-qw-action="bank-edit-save"]')||document.querySelector('[data-qw-action="bank-export"]'))?.click();return;}if(!qwActive()||e.target.closest?.('#qw-task-editor'))return;if((e.ctrlKey||e.metaKey)&&!document.querySelector('dialog[open]')&&(e.code==='KeyZ'||e.key.toLowerCase()==='z')&&!e.target.closest('textarea,input,[contenteditable="true"]')){e.preventDefault();e.stopImmediatePropagation();qwAction(e.shiftKey?'redo':'undo');return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();qwSaveFile();}if(e.key==='Escape'&&!document.querySelector('dialog[open]')){qwLeft=qwRight=false;qwRender();}},true);
}

function qwFooter(active){
 const spans=document.querySelectorAll('.qo-document-workspace>.qo-editor-foot>span');
 spans.forEach((e,i)=>{if(active){if(e.dataset.qwOriginal===undefined)e.dataset.qwOriginal=e.textContent;e.textContent=i===0?'A4 · PDF':i===1?qwDoc.tasks.length+' заданий · '+qwDoc.tasks.reduce((s,q)=>s+q.points,0)+' баллов':'QWORK / PDF';}else if(e.dataset.qwOriginal!==undefined){e.textContent=e.dataset.qwOriginal;delete e.dataset.qwOriginal;}});
}
