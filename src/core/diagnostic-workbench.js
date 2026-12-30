/* TASK142: authoring outline, optional properties inspector and fast assessment.
   UI preferences are separate from QDIAG. All mutations use the existing model. */
const QD_DESK_KEY='quantum-office.diagnostic-workbench.v1';
let qdDesk={question:'',section:'',panels:true,properties:typeof innerWidth==='undefined'||innerWidth>=1200,navigation:false,inspector:false};
try{const stored=JSON.parse(localStorage.getItem(QD_DESK_KEY)||'{}');qdDesk.question=typeof stored.question==='string'&&/^[\w-]{1,60}$/.test(stored.question)?stored.question:'';qdDesk.section=typeof stored.section==='string'&&/^[\w-]{1,60}$/.test(stored.section)?stored.section:'';qdDesk.panels=stored.panels!==false;if(typeof stored.properties==='boolean')qdDesk.properties=stored.properties&&(typeof innerWidth==='undefined'||innerWidth>=1200);}catch(_){/* default layout, document untouched */}
const qdDeskHintRevealed=new Set(),qdDeskBoundRoots=new WeakSet();
function qdDeskRemember(){try{localStorage.setItem(QD_DESK_KEY,JSON.stringify(qdDesk));}catch(_){}}
function qdDeskTools(){
 return '<button data-qo-command="mode" type="button" data-qd-action="panels" aria-pressed="'+qdDesk.panels+'" title="Показать или скрыть вспомогательные панели">'+(qdDesk.panels?'Скрыть панели':'Показать панели')+'</button>'+
 '<button data-qo-command="command" class="qd-inline-add" type="button" data-qd-action="quick-question" title="Добавить вопрос · Ctrl+Enter">+ Вопрос</button>';
}
/* QD02. Authoring selection is separate from the pupil's run, bulk selection,
 * serialised QDIAG and template signatures. IDs survive reorder and editing. */
const qdPrecision={view:'focus',level:qdDesk.section&&!qdDesk.question?'section':'question',section:qdDesk.section,query:'',settings:false,roster:false,quick:false};
// Explicit replacement of a QDIAG can reuse every ID of the previous draft.
 // Clear only UI context, not the new model, grades, pupils or saved run.
function qdResetAuthorDesk(){
 qdDesk.question='';qdDesk.section='';qdDesk.navigation=false;qdDesk.inspector=false;
 Object.assign(qdPrecision,{section:'',level:'question',query:'',roster:false});
 qdCollapsedSections.clear();qdCardExpanded.clear();qdDeskRemember();
}
const qdPrecisionWords=value=>String(value??'').toLocaleLowerCase('ru-RU').replaceAll('ё','е').trim().split(/\s+/).filter(Boolean);
function qdPrecisionMatch(text,needle){const hay=qdPrecisionWords(text).join(' ');return qdPrecisionWords(needle).every(word=>hay.includes(word));}
function qdPrecisionPlan(d,state,questionId){
 const sections=d.sections;
 const owner=sections.find(s=>s.questions.some(q=>q.id===questionId));
 const explicit=state.level==='section'&&sections.find(s=>s.id===state.section),section=explicit||owner||sections.find(s=>s.id===state.section)||sections.find(s=>s.questions.length)||sections[0]||null;
 const question=explicit?null:section?.questions.find(q=>q.id===questionId)||section?.questions[0]||null;
 return {section,question,focus:state.view==='focus',items:sections.flatMap(s=>s.questions),number:section?sections.indexOf(section)+1:0};
}
function qdPrecisionChoose(sid,qid=''){
 qdPrecision.section=sid||'';qdPrecision.level=qid?'question':'section';qdDesk.question=qid;qdDesk.section=qdPrecision.section;qdDeskRemember();
 if(qid)qdCardExpanded.add(qid);
}
function qdPreparePrecision(d){
 const p=qdPrecisionPlan(d,qdPrecision,qdDesk.question);qdPrecision.section=p.section?.id||'';qdDesk.question=p.question?.id||'';qdPrecision.level=p.question?'question':'section';
 return p;
}
function qdPrecisionHeader(plan){
 if(!plan?.section)return '';
 const {section:s,question:q,items,number,focus}=plan,ix=q?items.findIndex(other=>other.id===q.id):-1;
 const type={question:'Вопрос',practice:'Практика',single:'Один ответ',multiple:'Несколько ответов',numeric:'Числовой ответ'};
 return '<header class="qd-precision-header"><div><p class="qd-object-path">Раздел '+number+' · '+qdEsc(s.title||'Без названия')+'</p>'+
 '<h2>'+(!focus?'Все карточки':q?'Задание '+(ix+1):'Раздел '+number)+'</h2><p class="qd-object-meta">'+(!focus?'Порядок, выбор и массовые операции':q?qdEsc(type[q.type]||'Вопрос')+' · '+items.length+' в диагностике':s.questions.length+' заданий в разделе')+'</p></div>'+
 '<div class="qd-object-controls">'+(focus&&q?[-1,1].map(step=>'<button type="button" data-qd-action="precision-step" data-step="'+step+'" '+(!items[ix+step]?'disabled':'')+' title="'+(step<0?'Предыдущее задание':'Следующее задание')+'" aria-label="'+(step<0?'Предыдущее задание':'Следующее задание')+'">'+qoWorkIcon(step<0?'chevron-left':'chevron-right',16)+'</button>').join(''):'')+
 '<button type="button" data-qd-action="precision-view" aria-pressed="'+(!focus)+'" title="Переключить между одним объектом и списком всех карточек">'+(focus?'Все карточки':'Один объект')+'</button></div></header>';
}
function qdPrecisionSectionIndex(section){
 return '<div class="qd-section-index"><h3>Задания раздела</h3>'+(section.questions.length?section.questions.map((q,i)=>'<button type="button" data-qd-action="editor-select" data-qid="'+qdEsc(q.id)+'"><b>'+String(i+1).padStart(2,'0')+'</b><span>'+qdEsc(q.prompt||'Без формулировки')+'</span>'+qoWorkIcon('chevron-right',16)+'</button>').join(''):'<p>В этом разделе пока нет заданий. Добавьте первое ниже.</p>')+'</div>';
}
function qdPrecisionTreeFilter(root,needle){
 const list=root.querySelector('.qd-desk-outline');if(!list)return;
 let count=0;
 for(const group of list.querySelectorAll('.qd-outline-section')){
  const topic=group.querySelector('.qd-side-topic'),section=topic?.textContent||'';
  let hits=0;
  for(const node of group.querySelectorAll('.qd-outline-question')){
   const match=qdPrecisionMatch(section+' '+node.textContent,needle);
   node.hidden=!match||(!needle&&qdCollapsedSections.has(topic?.dataset.sid));if(match)hits++;
  }
  group.hidden=!!needle&&!hits&&!qdPrecisionMatch(section,needle);count+=hits;
 }
 const status=list.querySelector('.qd-search-status');if(status)status.textContent=needle?(count?'Найдено заданий: '+count:'Совпадений в заданиях нет'):'';
}
function qdPrecisionAction(action,button,d){
 if(qdMode!=='builder')return false;
 if(action==='precision-view'){
  qdPrecision.view=qdPrecision.view==='focus'?'list':'focus';if(qdPrecision.view==='focus'){qdSearch='';qdFilterKind='all';}
  qdRefresh();document.querySelector('[data-qd-action="precision-view"]')?.focus();return true;
 }
 if(action==='precision-step'){
  const p=qdPreparePrecision(d),ix=p.items.findIndex(q=>q.id===qdDesk.question),next=p.items[ix+Number(button.dataset.step)];if(next)qdDeskSelect(next.id);return true;
 }
 if(action==='precision-clear'){
  qdPrecision.query='';const input=document.getElementById('qd-outline-search');if(input){input.value='';qdPrecisionTreeFilter(document.getElementById('qo-diag-root'),'');input.focus();}return true;
 }
 if(action==='sidebar-topic'){
  const s=d.sections.find(s=>s.id===button.dataset.sid);if(!s)return false;
  qdPrecisionChoose(s.id);qdDesk.navigation=false;qdDesk.inspector=false;qdCollapsedSections.delete(s.id);
  if(qdPrecision.view==='focus'){qdRefresh();document.querySelector('.qd-editor-section [data-qd-field="section"]')?.focus({preventScroll:true});return true;}
 }
 if(action==='sidebar-issue'||action==='audit-jump'){
  const s=d.sections.find(s=>s.questions.some(q=>q.id===button.dataset.qid));if(s)qdPrecisionChoose(s.id,button.dataset.qid);
 }
 if(action==='compact-mode')qdPrecision.view='list';
 return false;
}
function qdDeskOutline(d){
 let num=0;
 return '<details class="qd-side-panel qd-topic-navigator qd-desk-outline" open><summary>Структура диагностики <span class="di02-question-count">'+qdQuestionList(d).length+' '+([11,12,13,14].includes(qdQuestionList(d).length%100)?'заданий':({1:'задание',2:'задания',3:'задания',4:'задания'}[qdQuestionList(d).length%10]||'заданий'))+'</span></summary>'+
 '<div class="qd-outline-body"><button data-qo-command="command" type="button" class="qd-drawer-close" data-qd-action="close-panel">Закрыть</button><div class="qd-tree-search"><input type="search" id="qd-outline-search" placeholder="Найти раздел или задание" aria-label="Поиск по структуре диагностики" maxlength="150" value="'+qdEsc(qdPrecision.query)+'"><button data-qo-command="command" type="button" data-qd-action="precision-clear" aria-label="Очистить поиск" title="Очистить поиск">'+qoWorkIcon('x',16)+'</button></div><output class="qd-search-status" aria-live="polite"></output><div class="qd-outline-add"><button data-qo-command="command" type="button" data-qd-action="add-section">+ Раздел</button><button data-qo-command="command" type="button" data-qd-action="quick-question">+ Вопрос</button></div>'+
 '<div class="qd-outline-actions"><button data-qd-action="toggle-all-sections" type="button">'+(qdCollapsedSections.size?'Развернуть разделы':'Свернуть разделы')+'</button></div>'+d.sections.map((s,si)=>'<div class="qd-outline-section"><button type="button" class="qd-side-topic" data-qd-action="sidebar-topic" data-sid="'+qdEsc(s.id)+'" aria-current="'+(qdPrecision.level==='section'&&s.id===qdPrecision.section)+'"><span>'+String(si+1).padStart(2,'0')+'</span><span>'+qdEsc(s.title||'Без названия')+'</span> <small>'+s.questions.length+'</small></button>'+s.questions.map(q=>
 '<button type="button" class="qd-outline-question" data-qd-action="editor-select" data-qid="'+qdEsc(q.id)+'" aria-current="'+(q.id===qdDesk.question)+'" title="'+qdEsc(q.prompt||'Новый вопрос')+'"><span>'+ ++num+'</span><span>'+qdEsc(q.prompt||'Новый вопрос')+'</span></button>').join('')+'</div>').join('')+(!d.sections.length?'<p class="qd-side-empty">Пока нет разделов</p>':'')+'</div></details>';
}
function qdDeskInspector(d){
 const p=qdPrecisionPlan(d,qdPrecision,qdDesk.question);if(p.focus&&!p.question&&p.section){const s=p.section;return '<aside class="qd-side-panel qd-side-insights qd-question-inspector" aria-label="Свойства раздела"><button data-qo-command="command" type="button" class="qd-drawer-close" data-qd-action="close-panel">Закрыть</button><p class="qd-object-path">Инспектор</p><h2>Раздел '+p.number+'</h2><p class="qd-inspector-name">'+qdEsc(s.title)+'</p><p>'+s.questions.length+' заданий · '+s.questions.reduce((n,q)=>n+Number(q.points||0),0)+' баллов</p><button data-qo-command="command" type="button" data-qd-action="add-question" data-sid="'+qdEsc(s.id)+'">Добавить задание</button><details class="qd-inspector-overview"><summary>Проверка всей диагностики</summary><div class="qd-overview-slot">'+qdSidebarInsights(d,'builder').replace('qd-side-insights','qd-overview-content')+'</div></details></aside>';}
 const q=qdQuestionList(d).find(q=>q.id===qdDesk.question);
 return '<aside class="qd-side-panel qd-side-insights qd-question-inspector" aria-label="Свойства выбранного вопроса"><button data-qo-command="command" type="button" class="qd-drawer-close" data-qd-action="close-panel">Закрыть</button><p class="qd-object-path">Инспектор</p><h2>Свойства задания</h2>'+
 (q?'<p class="qd-inspector-name">'+qdEsc(q.prompt||'Без формулировки')+'</p><p class="qd-current-question">'+'№ '+(qdQuestionList(d).findIndex(x=>x.id===q.id)+1)+'</p><button type="button" class="qd-inspector-toggle" data-qd-action="properties" aria-expanded="'+qdDesk.properties+'">'+(qdDesk.properties?'Параметры в карточке':'Параметры в панели')+'</button>':'<p class="qd-side-empty">Нет выбранного вопроса</p>')+
 '<div id="qd-question-properties" '+(qdDesk.properties&&q?'':'hidden')+'></div><details class="qd-inspector-overview" '+(!q?'open':'')+'><summary>Обзор и проверка</summary><div class="qd-overview-slot">'+qdSidebarInsights(d,'builder').replace('qd-side-insights','qd-overview-content')+'</div></details>'+
 '<details class="qd-keyboard-help"><summary>Горячие клавиши</summary><p>Ctrl+S — сохранить шаблон<br>Ctrl+Enter — новый вопрос<br>Ctrl+D — копия выбранного<br>Alt+↑ / ↓ — переместить вопрос<br>Shift+F10 — меню вопроса</p></details></aside>';
}
function qdDeskRefreshInspector(){
 const root=document.getElementById('qo-diag-root');if(!root)return;
 const overview=root.querySelector('.qd-overview-slot');
 if(overview)overview.innerHTML=qdSidebarInsights(qdWorkingDoc(),'builder').replace('qd-side-insights','qd-overview-content');
 const doc=qdWorkingDoc(),all=qdQuestionList(doc),byId=new Map(all.map(q=>[q.id,q]));const q=byId.get(qdDesk.question);
 const section=doc.sections.find(s=>s.id===qdPrecision.section),caption=root.querySelector('.qd-inspector-name'),captionText=q?(q.prompt||'Без формулировки'):section?.title;if(caption&&captionText!==undefined&&caption.textContent!==captionText)caption.textContent=captionText;
 const bySection=new Map(doc.sections.map(s=>[s.id,s]));for(const b of root.querySelectorAll('.qd-side-topic')){const name=bySection.get(b.dataset.sid)?.title||'Без названия',value=b.children[1];if(value&&value.textContent!==name)value.textContent=name;}
 const path=root.querySelector('.qd-precision-header .qd-object-path');if(path&&section){const title='Раздел '+(doc.sections.indexOf(section)+1)+' · '+(section.title||'Без названия');if(path.textContent!==title)path.textContent=title;}const label=root.querySelector('.qd-current-question');if(label&&q)label.textContent='№ '+(all.findIndex(x=>x.id===q.id)+1);
 for(const button of root.querySelectorAll('.qd-outline-question')){
  const q=byId.get(button.dataset.qid);
  if(q){const text=q.prompt||'Новый вопрос';if(button.title!==text){button.lastElementChild.textContent=text;button.title=text;}}
 }
 if(qdPrecision.query)qdPrecisionTreeFilter(root,qdPrecision.query);
}

function qdComposeFocusedQuestion(card){
 if(!card||card.querySelector('.qd-focus-spread')||card.classList.contains('is-compact'))return;
 const prompt=card.querySelector('.qd-prompt-field'),answer=card.querySelector('.qd-answer-field'),tools=card.querySelector('.qd-rich-actions');
 if(!prompt||!answer||!tools)return;
 const spread=document.createElement('div');spread.className='qd-focus-spread';prompt.before(spread);
 for(const [kind,label] of [['prompt',prompt],['answer',answer]]){
  const column=document.createElement('section');column.className='qd-focus-side';column.setAttribute('aria-label',kind==='prompt'?'Условие ученика':'Эталон преподавателя');spread.append(column);column.append(label);
  const media=card.querySelector('[data-qd-media-slot="'+kind+'"]');if(media)column.append(media);
  const command=tools.querySelector('[data-kind="'+kind+'"]');if(command){const actions=document.createElement('div');actions.className='qd-rich-actions';column.append(actions);actions.append(command);}
 }
 if(!tools.children.length)tools.remove();
}

function qdDeskDecorate(){
 const root=document.getElementById('qo-diag-root');if(!root)return;
 qdFrameDecorate(root);if(qdMode==='builder')qdPrecisionTreeFilter(root,qdPrecision.query);
 root.classList.toggle('qd-desk-builder',qdMode==='builder');root.classList.toggle('qd-desk-wide',!qdDesk.panels);root.classList.toggle('qd-properties-open',qdDesk.properties&&!!qdDesk.question);
 if(!qdDeskBoundRoots.has(root)){
  root.addEventListener('input',event=>{if(event.target.id==='qd-outline-search'){qdPrecision.query=event.target.value.slice(0,150);qdPrecisionTreeFilter(root,qdPrecision.query);}});
  root.addEventListener('keydown',event=>{if(event.target.id!=='qd-outline-search'||event.isComposing)return;if(event.key==='Enter'){const match=[...root.querySelectorAll('.qd-outline-question')].find(el=>!el.hidden&&!el.closest('.qd-outline-section').hidden);if(match){event.preventDefault();match.click();}}else if(event.key==='Escape'&&qdPrecision.query){event.preventDefault();event.stopPropagation();qdPrecisionAction('precision-clear',null,qdDoc());}});
  root.addEventListener('contextmenu',event=>{if(qdMode!=='builder')return;const card=event.target.closest('.qd-edit-card');const section=event.target.closest('.qd-section-head');if(!card&&!section)return;event.preventDefault();qdDeskMenu(card?.dataset.qid||'',section?.closest('[data-section]')?.dataset.section||'',event.clientX,event.clientY);});
  qdDeskBoundRoots.add(root);
 }
 if(qdMode!=='builder')return;
 const frame=root.querySelector('.qd-workbench'),toolbar=root.querySelector('.qd-top');
 if(qdDesk.panels&&frame&&toolbar&&!frame.dataset.qwPanelKind&&frame.querySelector('.qd-topic-navigator')&&frame.querySelector('.qd-side-insights')&&typeof qwInstallPanels==='function')qwInstallPanels(frame,'diagnostics',toolbar,{left:['.qd-topic-navigator','Разделы'],right:['.qd-side-insights','Свойства']});
 const card=[...root.querySelectorAll('.qd-edit-card')].find(el=>el.dataset.qid===qdDesk.question);
 const properties=root.querySelector('#qd-question-properties');
 if(card&&qdPrecision.view==='focus')qdComposeFocusedQuestion(card);
 if(card){card.classList.add('qd-current-card');card.setAttribute('aria-label','Выбранный вопрос');}
 if(!card||!properties||!qdDesk.properties)return;
 const type=card.querySelector('[data-qd-field="type"]');
 if(type){const label=document.createElement('label');label.textContent='Тип задания';label.append(type);properties.append(label);}
 for(const selector of ['.qd-settings','.qd-numeric-editor','[data-qd-field="criteria"]','[data-qd-field="hint"]']){
  const element=card.querySelector(selector);if(element)properties.append(element.matches('textarea')?element.closest('label'):element);
 }
}
function qdDeskSelect(id){
 const d=qdWorkingDoc(),section=d.sections.find(s=>s.questions.some(q=>q.id===id));if(!section)return;
 qdPrecision.view='focus';qdPrecisionChoose(section.id,id);qdDesk.properties=innerWidth>=1200;qdDesk.panels=true;qdDesk.navigation=false;qdDesk.inspector=false;qdCollapsedSections.delete(section.id);qdDeskRemember();qdRefresh();qdJumpToEdit(id);
}

/* Read-only presentation is not an exam-security boundary. It reads question
 * content only. Browsing in this window never marks a response or advances the
 * teacher's session/selected participant. No whole-document HTML cloning. */
function qdProjectionPage(q,index,total){
 const choices=['single','multiple'].includes(q.type)?qdChoices(q.choices).map(c=>c.text).filter(x=>x.trim()):[];
 const media=typeof qdMediaSafe==='function'?qdMediaSafe(q.promptMedia):null;
 return '<div class="qd-project-folio"><span>'+qdEsc(q.section||'Задание')+'</span><span>ВОПРОС '+(index+1)+' / '+total+'</span></div>'+
 '<h2>Задание '+(index+1)+'</h2>'+qdStudyContent(q.prompt||'Условие пока не заполнено',q.promptRich)+
 (media?'<figure><img data-qd-project-img alt="'+qdEsc(media.caption||'Иллюстрация к условию')+'"><figcaption>'+qdEsc(media.caption||'')+'</figcaption></figure>':'')+
 (choices.length?'<ol class="qd-project-options">'+choices.map(t=>'<li>'+qdEsc(t)+'</li>').join('')+'</ol>':'');
}
function qdPresentQuestion(doc,opener){
 const items=qdQuestionList(doc);if(!items.length||document.querySelector('[data-qd-project]'))return;
 const initial=qdCurrentIndex(doc,items);let i=Math.max(0,initial);
 const dlg=document.createElement('dialog');dlg.className='qd-project-dialog';dlg.dataset.qdProject='';dlg.setAttribute('aria-label','Показ задания ученику');
 dlg.innerHTML='<header><strong>Условие для ученика</strong><span class="qd-project-screen-controls"><span data-proj-screen-status role="status"></span><button data-qo-command="mode" type="button" data-proj="full" aria-pressed="false">На весь экран</button><button data-qo-command="command" type="button" data-proj="close" autofocus>Вернуться к проведению</button></span></header><article tabindex="0" aria-label="Текущее условие"></article><footer><button data-qo-command="command" type="button" data-proj="prev">Назад</button><output aria-live="polite"></output><button data-qo-command="command" type="button" data-proj="next">Далее</button></footer>';
 const el=k=>dlg.querySelector(k),article=el('article');
 function show(){
  const q=items[i];article.innerHTML=qdProjectionPage(q,i,items.length);article.scrollTop=0;el('output').textContent=(i+1)+' / '+items.length;
  el('[data-proj=prev]').disabled=!i;el('[data-proj=next]').disabled=i===items.length-1;
  const img=article.querySelector('[data-qd-project-img]');if(img){const unavailable=()=>{if(img.isConnected){const note=document.createElement('p');note.textContent='Изображение недоступно в этом файле.';img.replaceWith(note);}};img.onerror=unavailable;Promise.resolve(qdMediaUrl(q.promptMedia.id)).then(url=>{if(img.isConnected){if(url)img.src=url;else unavailable();}},unavailable);}
 }
 // A modal dialog itself cannot enter the Fullscreen API. Fullscreen the document
 // after our opaque allowlisted projection is already topmost. Never exit a
 // fullscreen session established by another module or by the teacher.
 const screenRoot=document.documentElement, full=el('[data-proj=full]'), feedback=el('[data-proj-screen-status]');
 let ownFullscreen=false,fullPending=false,closed=false;
 function syncFull(){
  if(!document.fullscreenElement&&!fullPending)ownFullscreen=false;
  if(!full)return;
  full.hidden=!screenRoot?.requestFullscreen||document.fullscreenEnabled===false;
  full.disabled=fullPending||Boolean(document.fullscreenElement&&!ownFullscreen);
  full.setAttribute('aria-pressed',String(Boolean(document.fullscreenElement)));
  full.textContent=document.fullscreenElement?'В окне':'На весь экран';
 }
 async function toggleFull(){
  if(fullPending||closed||!screenRoot?.requestFullscreen)return;
  fullPending=true;if(feedback)feedback.textContent='';syncFull();
  try{
   if(document.fullscreenElement){if(ownFullscreen)await document.exitFullscreen();}
   else {await screenRoot.requestFullscreen();ownFullscreen=document.fullscreenElement===screenRoot;
    if(closed&&ownFullscreen){await document.exitFullscreen();ownFullscreen=false;}}
  }catch{if(feedback&&!closed)feedback.textContent='Полный экран недоступен. Показ продолжается в окне.';}
  finally{fullPending=false;if(!closed)syncFull();}
 }
 const step=n=>{const target=i+n;if(target<0||target>=items.length)return;i=target;show();};
 dlg.onclick=e=>{const key=e.target.closest('[data-proj]')?.dataset.proj;if(key==='close')dlg.close();else if(key==='full')void toggleFull();else if(key==='next')step(1);else if(key==='prev')step(-1);};
 dlg.onkeydown=e=>{e.stopPropagation();if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}};
 dlg.onclose=()=>{closed=true;document.removeEventListener?.('fullscreenchange',syncFull);if(ownFullscreen&&document.fullscreenElement===screenRoot)Promise.resolve(document.exitFullscreen()).catch(()=>{});dlg.remove();if(opener?.isConnected)opener.focus({preventScroll:true});};
 document.body.append(dlg);show();dlg.showModal();document.addEventListener?.('fullscreenchange',syncFull);syncFull();
}

function qdDeskAction(action,button,d){
 if(action==='student-project'&&qdMode==='run'){qdPresentQuestion(d,button);return true;}
 if(qdPrecisionAction(action,button,d))return true;
 if(action==='sidebar-topic'||action==='sidebar-question'){qdDesk.navigation=false;qdDesk.inspector=false;}
 if(action==='navigation'||action==='inspector'||action==='close-panel'){
  if(action==='navigation'){qdDesk.panels=true;qdDesk.navigation=!qdDesk.navigation;qdDesk.inspector=false;if(innerWidth<1200)qdDesk.properties=false;}
  else if(action==='inspector'){qdDesk.navigation=false;qdDesk.panels=true;if(qdMode==='builder'){if(!qdQuestionList(d).some(q=>q.id===qdDesk.question))qdDesk.question=qdQuestionList(d)[0]?.id||'';if(qdPrecision.level==='section'){qdDesk.inspector=!qdDesk.inspector;qdDesk.properties=false;}else qdDesk.properties=!qdDesk.properties;}else qdDesk.inspector=!qdDesk.inspector;}
  else{qdDesk.navigation=false;qdDesk.inspector=false;if(innerWidth<1200)qdDesk.properties=false;}
  qdDeskRemember();qdRefresh();return true;
 }
 if(action==='library-recovery'){download('QuantumOffice-templates-recovery.json',localStorage.getItem(QD_LIBRARY_KEY)||'[]','application/json');return true;}
 if(action==='editor-select'){qdDeskSelect(button.dataset.qid);return true;}
 if(action==='properties'||action==='panels'){
  if(action==='properties')qdDesk.properties=!qdDesk.properties;else qdDesk.panels=!qdDesk.panels;
  qdDeskRemember();qdRefresh();return true;
 }
 if(action==='quick-question'){
  const root=qdWorkingDoc();if(qdQuestionList(root).length>=QD_LIMITS.questions){status('Максимум 240 вопросов',true);return true;}
  let section=root.sections.find(s=>s.id===qdPrecision.section)||root.sections.find(s=>s.questions.some(q=>q.id===qdDesk.question))||root.sections[0];
  if(!section){section={id:qdNewId(),title:'Раздел 1',questions:[]};root.sections.push(section);}
  const q={id:qdNewId(),type:'question',prompt:'',answer:'',hint:'',criteria:'',points:2,partialCredit:50};section.questions.push(q);qdStore();qdDeskSelect(q.id);return true;
 }
 if(action==='hint'){
  const id=button.dataset.qid;if(qdDeskHintRevealed.has(id))qdDeskHintRevealed.delete(id);else qdDeskHintRevealed.add(id);
  qdRefresh();return true;
 }
 if(action==='mode'||action==='reset'||action==='run-start'){qdDeskHintRevealed.clear();qdDesk.navigation=false;qdDesk.inspector=false;}
 if(action==='library-clear-filters'){
  qdLibraryQuery='';qdLibrarySubject='all';qdLibraryGrade='all';qdLibraryPurpose='all';qdLibrarySource='all';qdRefresh();return true;
 }
 return false;
}
function qdDeskHintHTML(q){
 const open=qdDeskHintRevealed.has(q.id);
 return '<div class="qd-pupil-hint"><button type="button" data-qd-action="hint" data-qid="'+qdEsc(q.id)+'" aria-expanded="'+open+'">'+(open?'Скрыть подсказку':'Подсказка ученику')+'</button>'+(open?'<p>'+qdEsc(q.hint).replace(/\n/g,'<br>')+'</p>':'')+'</div>';
}
function qdDeskRefreshScores(){
 const root=document.getElementById('qo-diag-root');if(!root||qdMode!=='run')return;
 const template=document.createElement('template');template.innerHTML=qdRun();
 // Keep every actionable element in place: blur/change can run between
 // pointerdown and click on Save, Next or the comment field.
 for(const selector of ['.qd-guided-status','.qd-guided-finish>span','.qd-results .qd-metrics','.qd-results .qd-progress','.qd-results .qd-percent','.qd-results .qd-topic-results']){
  const old=root.querySelector(selector),next=template.content.querySelector(selector);if(old&&next)old.replaceWith(next);
 }
 const d=qdDoc();
 for(const button of root.querySelectorAll('.qd-topic-navigator [data-sid]')){
  const section=d.sections.find(s=>s.id===button.dataset.sid);if(!section)continue;const result=qdScores(section.questions,d.session.marks,d.session.scores);
  const meta=button.querySelector('.qd-side-topic-meta');if(meta)meta.textContent=section.questions.length+' заданий · '+result.rated+' оценено';
  const bar=button.querySelector('.qd-side-mini-bar i');if(bar)bar.style.width=(result.total?Math.round(result.rated/result.total*100):0)+'%';
 }
 const queues=qdReviewQueues(d);
 const counters=root.querySelectorAll('.qd-review-sidebar .qd-side-stat strong');
 if(counters[0])counters[0].textContent=queues.pending.length;if(counters[1])counters[1].textContent=queues.review.length;
 const summary=root.querySelector('.qd-question-map>summary span'),stats=qdScores(qdQuestionList(),qdDoc().session.marks,qdDoc().session.scores);
 if(summary)summary.textContent=stats.rated+' из '+stats.total+' проверено';
 for(const button of root.querySelectorAll('.qd-map-number')){
  const q=qdQuestionList()[Number(button.dataset.index)],state=q&&qdDoc().session.marks[q.id];
  for(const mark of QD_STATES)button.classList.toggle('rated-'+mark,state===mark);
 }
 for(const card of root.querySelectorAll('.qd-run-card')){
  const state=qdDoc().session.marks[card.dataset.qid];
  for(const mark of QD_STATES)card.classList.toggle('qd-mark-'+mark,state===mark);
  let label=card.querySelector('.qd-card-assessed');if(!label&&state){label=document.createElement('p');label.className='qd-card-assessed';label.setAttribute('role','status');card.append(label);}if(label)label.textContent=state?({yes:'Знает',partial:'Частично',no:'Не знает'}[state])+(Number.isFinite(qdDoc().session.scores?.[card.dataset.qid])?' · '+qdDoc().session.scores[card.dataset.qid]+' б.':''):'';
  for(const b of card.querySelectorAll('[data-mark]')){b.classList.toggle('selected',b.dataset.mark===state);b.setAttribute('aria-pressed',String(b.dataset.mark===state));}
 }
 for(const button of root.querySelectorAll('[data-qd-action="save-result"]'))button.disabled=!qdScores(qdQuestionList(),qdDoc().session.marks,qdDoc().session.scores).rated;
}
function qdDeskMenu(qid,sid,x,y){
 document.getElementById('qd-context-menu')?.remove();
 const root=document.getElementById('qo-diag-root'),menu=document.createElement('div');menu.id='qd-context-menu';menu.className='qd-context-menu';menu.setAttribute('role','menu');
 const items=qid?[['editor-select','Параметры'],['duplicate-question','Дублировать'],['question-up','Переместить выше'],['question-down','Переместить ниже'],['delete-question','Удалить вопрос']]:[['duplicate-section','Дублировать раздел'],['section-up','Раздел выше'],['section-down','Раздел ниже'],['delete-section','Удалить раздел']];
 const section=qdWorkingDoc().sections.find(s=>s.questions.some(q=>q.id===qid));
 menu.innerHTML=items.map(([action,label])=>'<button type="button" role="menuitem" data-qo-command="'+(action.startsWith('delete-')?'danger':'command')+'" data-qd-action="'+action+'" data-qid="'+qdEsc(qid)+'" data-sid="'+qdEsc(sid||section?.id||'')+'">'+label+'</button>').join('');
 menu.style.left=Math.max(8,Math.min(x,innerWidth-226))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-220))+'px';root.append(menu);menu.firstElementChild.focus();
 menu.addEventListener('click',()=>queueMicrotask(()=>menu.remove()));
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.remove();return;}if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const buttons=[...menu.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);buttons[(index+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length].focus();}});
}
if(typeof window!=='undefined'){
 window.addEventListener('pointerdown',e=>{if(!e.target.closest('#qd-context-menu'))document.getElementById('qd-context-menu')?.remove();for(const menu of document.querySelectorAll('.qd-library-menu[open]'))if(!menu.contains(e.target))menu.open=false;});
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return;
  if(typeof page==='undefined'||page!=='diagnostics'||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){document.getElementById('qd-context-menu')?.remove();for(const menu of document.querySelectorAll('.qd-library-menu[open]'))menu.open=false;if(innerWidth<1200&&(qdDesk.navigation||qdDesk.inspector||qdDesk.properties)){qdDesk.navigation=false;qdDesk.inspector=false;qdDesk.properties=false;qdDeskRemember();qdRefresh();document.querySelector('.qd-mobile-panels button')?.focus();}return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&qdMode==='builder'){
   e.preventDefault();document.querySelector('[data-qd-action="builder-quick-save"]')?.click();return;
  }
  if(qdMode!=='builder')return;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();qdDeskAction('quick-question',null,qdWorkingDoc());return;}
  const q=qdQuestionList(qdWorkingDoc()).find(q=>q.id===qdDesk.question);if(!q)return;
  if(e.shiftKey&&e.key==='F10'){e.preventDefault();const card=[...document.querySelectorAll('.qd-edit-card')].find(el=>el.dataset.qid===q.id),r=card?.getBoundingClientRect();qdDeskMenu(q.id,'',r?.x||20,r?.y||180);return;}
  if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();qdShiftQuestion(qdWorkingDoc(),q.id,e.key==='ArrowUp'?-1:1);qdStore();qdRefresh();return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&!e.target.closest('input,textarea,[contenteditable]')){e.preventDefault();if(qdDuplicateQuestion(qdWorkingDoc(),q.id)){qdStore();qdRefresh();}}
 });
}

function qdDeskLibraryWarning(){
 try{const raw=localStorage.getItem(QD_LIBRARY_KEY);if(!raw)return '';const data=JSON.parse(raw);if(Array.isArray(data)&&data.every(x=>qdLibrarySafe(x)))return '';}catch(_){}
 return '<div class="qd-data-warning" role="alert"><strong>Не удалось прочитать всю личную библиотеку.</strong><p>Исходные данные не перезаписываются. Скачайте их перед восстановлением.</p><button type="button" data-qd-action="library-recovery">Скачать исходные данные</button></div>';
}

// TASK143: a stable frame. UI scroll positions are not part of the document.
const qdFrameScrolls=new Map();
function qdFrameCapture(){
 const root=document.getElementById('qo-diag-root');if(!root?.dataset.mode)return;
 qdFrameScrolls.set(root.dataset.mode,['.qd-workbench-main','.qd-topic-navigator','.qd-side-insights'].map(s=>root.querySelector(s)?.scrollTop||0));
}
function qdFrameRestore(){
 const root=document.getElementById('qo-diag-root'),values=qdFrameScrolls.get(qdMode)||[];
 ['.qd-workbench-main','.qd-topic-navigator','.qd-side-insights'].forEach((s,i)=>{const el=root?.querySelector(s);if(el)el.scrollTop=values[i]||0;});
}
function qdFrameDecorate(root){
 root.classList.toggle('qd-navigation-open',!!qdDesk.navigation);root.classList.toggle('qd-inspector-open',!!qdDesk.inspector);
 const toolbar=root.querySelector('.qd-builder-actionbar');if(toolbar)root.querySelector('.qd-top').append(toolbar);
 if(qdMode==='library'){
  const filters=root.querySelector('#qd-library-filters-slot'),save=root.querySelector('#qd-library-save-slot');
  const source=root.querySelector('#qd-library-source')?.closest('label');if(source)filters.append(source);
  const panel=root.querySelector('.qd-library-filter');if(panel)filters.append(panel);
  const form=root.querySelector('.qd-library-save');if(form)save.append(form);
 }
 if(qdDesk.navigation){const nav=root.querySelector('.qd-desk-outline');if(nav)nav.open=true;}
}
