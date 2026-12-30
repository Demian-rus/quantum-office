
/* WF01 demo only: use real application routes and formats. */
let wf01Busy=false;
const wf01Wait=async f=>{for(let i=0;i<200;i++){const value=f();if(value)return value;await new Promise(r=>setTimeout(r,40));}throw Error('Интерфейс не готов');};
async function wf01ImportInput(target,id,content,name){
 route(target);
 const input=await wf01Wait(()=>page===target&&document.getElementById(id));
 const dt=new DataTransfer();
 dt.items.add(new File([content],name,{type:'application/json'}));
 input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
}
async function wf01Run(key){
 if(wf01Busy||page!=='home')return;
 wf01Busy=true;
 try{
  if(key==='sheets'){
   const existing=workspace.books.find(b=>b.name==='WF01 · Точность измерений');
   if(existing)openBook(existing.id);
   else await importFile(new File([wf01DemoData.book],'WF01-измерения.qbook',{type:'application/json'}));
  }else if(key==='work'){
   if(qwDoc?.id!=='author-motion-practice'){
    await wf01ImportInput('work','qw-file',wf01DemoData.work,'WF01-практика.qwork');

   }else route('work');
  }else if(key==='diag'){
   if(qoWriter.diagnostic?.title!=='Период маятника')await wf01ImportInput('diagnostics','qo-diag-file',wf01DemoData.diag,'WF01-маятник.qdiag');
   else route('diagnostics');
  }else if(key==='ink'){
   route('studio');await wf01Wait(()=>page==='studio'&&materialSession.ready&&!materialSession.busy&&materialRoot());
   const previous=localStorage.getItem('wf01-demo-ink-id');
   await materialAction(async()=>{
    if(previous&&await materialStore('get',{id:previous}))await materialOpen(previous);
    else{const doc=materialNew('handwriting');doc.title='WF01 · Измерения на занятии';await materialAdd(doc);localStorage.setItem('wf01-demo-ink-id',doc.id);}
    materialSession.screen='editor';
   });
  }else if(key==='backup'){
   await importFile(new File([wf01DemoData.backup],'WF01-учебная-копия.qbackup',{type:'application/json'}));
  }else route(key);
 }catch(e){status(String(e.message||e),true);}
 finally{wf01Busy=false;}
}
const wf01Panel=document.createElement('details');
wf01Panel.id='wf01-demo-panel';
wf01Panel.open=false;
wf01Panel.setAttribute('aria-label','Что изменилось в WORKFLOW 01');
wf01Panel.innerHTML='<summary><span><small>QUANTUM OFFICE / WF01 · DEMO</small><strong>Что изменилось</strong></span><span class="wf01-demo-summary-note">7 маршрутов проверки · отдельное хранилище</span></summary><p class="wf01-demo-intro">Подготовь занятие о движении: открой таблицу, выбери диапазон, переходи к работе и рукописи через обычную навигацию. Измени объект, вернись к источнику и выпусти лист ученику. Это настоящий Office; примеры изолированы от твоих документов.</p><div class="wf01-demo-routes"></div><footer><button type="button" class="wf01-demo-download">Учебная QBACKUP ↓</button><span>Windows и физическое перо проверяются отдельно.</span></footer>';
const wf01Routes=[
 ['sheets','01','Таблица измерений','Выбери диапазон на втором листе, уйди в другой модуль и вернись. Сохрани переносимую книгу.','Открыть измерения'],
 ['work','02','Лист для ученика','Открой работу, проверь два назначения выдачи. Ключ оставь только преподавателю.','Открыть работу'],
 ['ink','03','Рукопись и Атлас','Вставь из Атласа копию модели, измени чертёж, примени или отмени. Проверь возврат.','Открыть рукопись'],
 ['illustrations','04','Банк иллюстраций','Отдельно смотри карточку и отмечай набор для вставки. Проверь поиск и возврат.','Открыть банк'],
 ['diag','05','Диагностика','Перейди в Конструктор диагностики, выбери вопрос или раздел. Вернись к нему без запуска проведения.','Открыть диагностику'],
 ['photo','06','Фото и Презентации','Выбери слой, перейди на слайд, вернись и проверь свойства исходного слоя.','Открыть Фото'],
 ['backup','07','Состав резервной копии','Проверь содержимое и отдельный шаг восстановления Банка до подтверждения.','Открыть пример архива']
];
for(const [key,n,title,desc,action] of wf01Routes){
 const row=document.createElement('article');
 const num=document.createElement('small');num.textContent=n;
 const text=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=title;p.textContent=desc;text.append(h,p);
 const btn=document.createElement('button');btn.type='button';btn.dataset.wf01Route=key;btn.textContent=action;btn.onclick=()=>void wf01Run(key);
 row.append(num,text,btn);wf01Panel.querySelector('.wf01-demo-routes').append(row);
}
wf01Panel.querySelector('.wf01-demo-download').onclick=()=>download('WF01-учебная-копия.qbackup',wf01DemoData.backup,'application/json');
const wf01Styles=document.createElement('style');wf01Styles.textContent=`#wf01-demo-panel{position:relative;grid-column:1/-1;margin:0 0 16px;padding:12px 16px;border-top:2px solid var(--qo-accent);background:var(--qo-surface);color:var(--qo-text);font-family:var(--qo-font-ui,Segoe UI,sans-serif);max-width:100%;box-sizing:border-box}#wf01-demo-panel summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none}#wf01-demo-panel summary strong{font-size:20px;display:block;margin-top:3px}#wf01-demo-panel summary small,#wf01-demo-panel article>small{font-size:10px;font-weight:700;letter-spacing:.08em;color:var(--qo-accent)}#wf01-demo-panel summary::after{content:'▾';color:var(--qo-accent)}#wf01-demo-panel:not([open]) summary::after{content:'▸'}#wf01-demo-panel .wf01-demo-summary-note,#wf01-demo-panel footer span{color:var(--qo-muted);font-size:12px}#wf01-demo-panel .wf01-demo-intro,#wf01-demo-panel article p{margin:5px 0;color:var(--qo-muted);font-size:12px;line-height:1.45}#wf01-demo-panel .wf01-demo-routes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 20px;margin-top:8px}#wf01-demo-panel article{border-top:1px solid var(--qo-border);display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:8px;padding:7px 0}#wf01-demo-panel article h3{margin:0;font-size:13px;font-weight:650}#wf01-demo-panel button{cursor:pointer;min-height:30px;border:1px solid var(--qo-border-strong);border-radius:4px;background:var(--qo-surface);color:var(--qo-text);padding:5px 9px;font:inherit;font-size:12px;text-align:center}#wf01-demo-panel button:hover{border-color:var(--qo-accent);color:var(--qo-accent)}#wf01-demo-panel footer{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}#wf01-demo-panel :focus-visible{outline:2px solid var(--qo-accent);outline-offset:3px}@media(max-width:1150px){#wf01-demo-panel .wf01-demo-routes{grid-template-columns:1fr}}@media(max-width:600px){#wf01-demo-panel summary{flex-wrap:wrap}#wf01-demo-panel article{grid-template-columns:22px minmax(0,1fr)}#wf01-demo-panel article button{grid-column:2;justify-self:start}}`;
document.head.append(wf01Styles);
let wf01Raf=0;
function wf01Mount(){
 wf01Raf=0;
 if(page!=='home'){wf01Panel.remove();return;}
 const main=document.querySelector('.d06-home')||document.querySelector('main');
 if(main&&!wf01Panel.isConnected)main.prepend(wf01Panel);
 if(!wf01Panel.isConnected&&document.getElementById('app'))document.getElementById('app').append(wf01Panel);
}
const wf01Observer=new MutationObserver(()=>{if(!wf01Raf)wf01Raf=requestAnimationFrame(wf01Mount);});
wf01Observer.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});wf01Mount();
document.documentElement.dataset.qoDemoReady='true';
