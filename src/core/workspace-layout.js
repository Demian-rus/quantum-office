/* Interface preferences only. No documents, drafts, content or native file handles. */
const wfEditorViewKey='quantum-office-wf01-editor-view.v1';
function wfViewEntries(){try{const raw=localStorage.getItem(wfEditorViewKey);if(!raw||raw.length>131072)return [];const entries=JSON.parse(raw);return Array.isArray(entries)?entries.slice(-40):[];}catch{return [];}}
export function wfViewGet(kind,id){if(!id)return null;return wfViewEntries().find(v=>v?.kind===kind&&v.id===id)?.view||null;}
export function wfViewPut(kind,id,view){if(typeof id!=='string'||id.length>180||!id)return;try{const current=wfViewEntries(),previous=current.find(v=>v?.id===id&&v.kind===kind);if(previous&&JSON.stringify(view)===JSON.stringify(previous.view))return;const entries=current.filter(v=>v&&v!==previous).slice(-39);entries.push({kind,id,view});let raw=JSON.stringify(entries);while(raw.length>131072&&entries.length>1){entries.shift();raw=JSON.stringify(entries);}if(raw.length<=131072)localStorage.setItem(wfEditorViewKey,raw);}catch{/* Optional preference: never alter document-save status. */}}

export const QO_LAYOUT_KEY='quantum-office.ui-layout.v1';
export const QO_LAYOUT_ROUTES=Object.freeze({
 home:'Главный экран',templates:'Шаблоны',sheet:'Таблицы',writer:'Writer',slides:'Slides',
 photo:'Quantum Studio / Фото',ink:'Quantum Ink',diagnostics:'Диагностики',work:'Конструктор заданий',
 bank:'Банк заданий',illustrations:'Банк иллюстраций',studio:'Студия учебных материалов'
});
const QO_LAYOUT_WIDTHS=new Set(['leftWidth','rightWidth']);
const QO_LAYOUT_SWITCHES=new Set(['leftOpen','rightOpen','ribbonOpen','rulersOn']);
const qoLayoutHas=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
function qoLayoutValue(key,v){
 if(QO_LAYOUT_WIDTHS.has(key))return typeof v==='number'&&Number.isFinite(v)?Math.max(160,Math.min(420,Math.round(v))):undefined;
 if(QO_LAYOUT_SWITCHES.has(key))return typeof v==='boolean'?v:undefined;
}
export function qoCreateLayoutPrefs({storage=()=>globalThis.localStorage,onChange=()=>{},defaultNavigation='horizontal'}={}){
 const defaultNav=defaultNavigation==='vertical'?'vertical':'horizontal';
 let state={v:1,nav:defaultNav,work:{}};let durable=true;
 try{
  const raw=storage()?.getItem(QO_LAYOUT_KEY);
  if(raw&&raw.length<=16384){
   const data=JSON.parse(raw);
   if(data?.v===1){
    if(data.nav==='vertical'||data.nav==='horizontal')state.nav=data.nav;
    for(const route of Object.keys(QO_LAYOUT_ROUTES)){
     const local=data.work?.[route];if(!local||typeof local!=='object')continue;
     const keys={};for(const k of [...QO_LAYOUT_WIDTHS,...QO_LAYOUT_SWITCHES]){const v=qoLayoutValue(k,local[k]);if(v!==undefined)keys[k]=v;}
     if(Object.keys(keys).length)state.work[route]=keys;
    }
   }
  }
 }catch{/* malformed/private storage: defaults, no destructive cleanup */}
 const publish=(route,key)=>{
  try{const store=storage();if(!store)throw Error('Storage unavailable');store.setItem(QO_LAYOUT_KEY,JSON.stringify(state));durable=true;}catch{durable=false;}
  onChange({route,key,durable});return true;
 };
 return Object.freeze({
  get(route,key,fallback){
   if(route==='global'&&key==='navigation')return state.nav;
   if(!qoLayoutHas(QO_LAYOUT_ROUTES,route)||(!QO_LAYOUT_WIDTHS.has(key)&&!QO_LAYOUT_SWITCHES.has(key)))return fallback;
   return state.work[route]?.[key]??fallback;
  },
  set(route,key,value){
   if(route==='global'&&key==='navigation'){
    if(value!=='horizontal'&&value!=='vertical')return false;if(state.nav===value)return true;state.nav=value;
   }else{
    if(!qoLayoutHas(QO_LAYOUT_ROUTES,route))return false;
    const v=qoLayoutValue(key,value);if(v===undefined)return false;
    if(state.work[route]?.[key]===v)return true;
    (state.work[route]??={})[key]=v;
   }
   return publish(route,key);
  },
  reset(route){
   if(route==='global')state.nav=defaultNav;
   else if(qoLayoutHas(QO_LAYOUT_ROUTES,route))delete state.work[route];else return false;
   return publish(route,null);
  },
  get durable(){return durable;}
 });
}
export function qoApplyShellLayout(app,prefs,route){
 if(!app?.style)return;
 app.dataset.qoNavigation=prefs.get('global','navigation','horizontal');app.dataset.qoLayoutRoute=route;
 for(const [key,css] of [['leftWidth','--qo-layout-left'],['rightWidth','--qo-layout-right']]){
  const n=prefs.get(route,key,null);if(n===null)app.style.removeProperty(css);else app.style.setProperty(css,n+'px');
 }
}
/* Sizes are only offered for workspaces with real wide-screen columns. Native
   editor buttons remain the authority for opening/hiding individual panels. */
const QO_LAYOUT_PANELS=new Set(['writer','slides','photo','diagnostics','work','bank','illustrations','studio','ink']);
export function qoShowLayoutSettings(doc,prefs,route){
 if(!doc?.body)return;const previous=doc.getElementById('qo-layout-settings');if(previous?.open){previous.querySelector('select')?.focus();return;}
 previous?.remove();
 const invoker=doc.activeElement,dlg=doc.createElement('dialog');dlg.id='qo-layout-settings';dlg.className='qo-layout-settings';dlg.setAttribute('aria-labelledby','qo-layout-title');
 const columns=route==='bank'?[['leftWidth','Навигация'],['rightWidth','Список заданий']]:[['leftWidth','Левая панель'],['rightWidth','Правая панель']];
 const controls=QO_LAYOUT_PANELS.has(route),name=qoLayoutHas(QO_LAYOUT_ROUTES,route)?QO_LAYOUT_ROUTES[route]:'Рабочая область';
 dlg.innerHTML='<header><div><small>Рабочее пространство</small><h2 id="qo-layout-title">Компоновка</h2></div><button data-qo-command="tool" type="button" data-layout-close aria-label="Закрыть компоновку">×</button></header>'+
 '<div class="qo-layout-form"><label>Главная навигация<select data-layout-nav><option value="horizontal">Сверху</option><option value="vertical">Слева</option></select></label><p>На узком экране разделы остаются сверху, чтобы не сужать рабочую область.</p>'+
 (controls?'<fieldset><legend>'+name+' · панели</legend><p>'+(route==='studio'?'Ширина открытых боковых панелей в редакторе материала. В каталоге остаётся список папок.':route==='bank'?'В каталоге меняется ширина навигации и списка заданий. Предпросмотр занимает оставшееся место.':'Ширина применяется к открытым боковым панелям на широком экране. Кнопки открытия остаются в редакторе.')+'</p>'+columns.map(([key,title])=>'<label class="qo-layout-slider">'+title+' <input type="range" min="160" max="420" step="1" data-layout-width="'+key+'"><output></output></label>').join('')+'<button data-qo-command="command" type="button" data-layout-reset>Вернуть стандартные панели</button></fieldset>':'<p>Для этого раздела размеры боковых панелей не задаются.</p>')+
 '<div class="qo-layout-feedback" role="status" aria-live="polite"></div></div><footer><button data-qo-command="primary" type="button" data-layout-close>Готово</button></footer>';
 doc.body.append(dlg);const nav=dlg.querySelector('[data-layout-nav]'),feedback=dlg.querySelector('.qo-layout-feedback');
 const sync=()=>{nav.value=prefs.get('global','navigation','horizontal');for(const r of dlg.querySelectorAll('[data-layout-width]')){const defaultPx=r.dataset.layoutWidth==='leftWidth'?240:272,saved=prefs.get(route,r.dataset.layoutWidth,null);r.value=String(saved??defaultPx);r.nextElementSibling.textContent=saved===null?'Авто':saved+' px';}};
 const message=(ok)=>{feedback.textContent=prefs.durable?ok:'Изменено в этом окне. Сохранение настроек недоступно.';};
 nav.addEventListener('change',()=>{prefs.set('global','navigation',nav.value);message('Расположение навигации изменено.');});
 for(const r of dlg.querySelectorAll('[data-layout-width]')){
  r.addEventListener('input',()=>{
   r.nextElementSibling.textContent=r.value+' px';
   const host=doc.getElementById('app'),key=r.dataset.layoutWidth==='leftWidth'?'--qo-layout-left':'--qo-layout-right';
   if(host?.dataset.qoLayoutRoute===route)host.style.setProperty(key,r.value+'px');
  });
  r.addEventListener('change',()=>{prefs.set(route,r.dataset.layoutWidth,Number(r.value));message('Ширина панели сохранена.');});
 }
 dlg.querySelector('[data-layout-reset]')?.addEventListener('click',()=>{prefs.reset(route);sync();message('Стандартное расположение панелей восстановлено.');});
 dlg.querySelectorAll('[data-layout-close]').forEach(b=>b.addEventListener('click',()=>dlg.close()));
 dlg.addEventListener('close',()=>{const host=doc.getElementById('app');if(host)qoApplyShellLayout(host,prefs,host.dataset.qoLayoutRoute||route);dlg.remove();(invoker?.isConnected&&invoker!==doc.body?invoker:doc.querySelector('[data-action="layout-settings"]'))?.focus();},{once:true});
 sync();dlg.showModal();nav.focus();
}
export function qoFilterHomeBooks(section,value){
 if(!section)return;const q=String(value||'').trim().toLocaleLowerCase('ru');let count=0;
 for(const card of section.querySelectorAll('.file-card')){const match=!q||(card.querySelector('.file-card-name')?.textContent||'').toLocaleLowerCase('ru').includes(q);card.hidden=!match;if(match)count++;}
 const empty=section.querySelector('[data-qo-filter-empty]');if(empty)empty.hidden=!q||count>0;
 const report=section.querySelector('[data-qo-filter-count]');if(report)report.textContent=q?'Найдено: '+count:'';
}
