
let sr01DemoBusy=false;
const sr01DemoWait=async f=>{for(let i=0;i<200;i++){const value=f();if(value)return value;await new Promise(r=>setTimeout(r,40));}throw Error('Интерфейс не готов');};
async function sr01DemoRun(key){
 if(sr01DemoBusy||page!=='home')return;
 sr01DemoBusy=true;
 try{
  if(key==='ink'){
   route('studio');await sr01DemoWait(()=>materialSession.ready&&!materialSession.busy&&materialRoot());
   const previous=localStorage.getItem('sr01-ink-id');
   await materialAction(async()=>{
    if(previous&&await materialStore('get',{id:previous}))await materialOpen(previous);
    else{const doc=materialNew('handwriting');doc.title='SR01 · Мой последний штрих';await materialAdd(doc);localStorage.setItem('sr01-ink-id',doc.id);}
    materialSession.screen='editor';
   });
  }else if(key==='backup'){
   await importFile(new File([sr01DemoData.backup],'SR01-учебная-копия.qbackup',{type:'application/json'}));
  }else if(key==='diag'){
   route('diagnostics');await sr01DemoWait(()=>document.getElementById('qo-diag-file'));
   if(qoWriter.diagnostic?.title!=='Период маятника'){
    const input=document.getElementById('qo-diag-file'),dt=new DataTransfer();
    dt.items.add(new File([sr01DemoData.diag],'SR01-маятник.qdiag',{type:'application/json'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }else if(key==='sheets'){
   const existing=workspace.books.find(b=>b.name==='SR01 · Точность измерений');
   if(existing)openBook(existing.id);
   else await importFile(new File([sr01DemoData.book],'SR01-точность.qbook',{type:'application/json'}));
   if(page==='sheet')setSelection('C2');
  }
 }catch(e){status(String(e.message||e),true);}
 finally{sr01DemoBusy=false;}
}
const sr01DemoPanel=document.createElement('section');
sr01DemoPanel.id='sr01-demo-panel';
sr01DemoPanel.setAttribute('aria-label','Проверки SR01');
sr01DemoPanel.innerHTML='<header><small>QUANTUM OFFICE / SR01</small><h2>Проверка надёжности</h2><p>Автономный браузерный стенд. Все примеры и записи изолированы от рабочего Office. Проверяйте реальные команды; Windows и физическое перо здесь не испытываются.</p></header><div class="sr01-demo-grid"></div><footer><button type="button" class="sr01-demo-download">Скачать учебную QBACKUP</button><button type="button" class="sr01-demo-hide">Свернуть</button></footer>';
const sr01Routes=[
 ['ink','01','Последний штрих','Напиши несколько штрихов. Вернись в каталог или перезагрузи, затем открой материал и проверь запись.','Открыть рукопись'],
 ['backup','02','Восстановление','Открой синтетический архив. Проверь состав, решение о восстановлении редакторов и извлечении банка.','Восстановить пример'],
 ['diag','03','Судьба вопроса','Сохрани вопрос в личных вопросах, перенеси копию в работу и создай постоянное задание.','Открыть диагностику'],
 ['sheets','04','Точность таблиц','Выдели C2: 8,1 / 4 = 2,025. Проверь сумму и среднее и другие числовые ячейки.','Открыть таблицу']
];
for(const [key,n,title,desc,action] of sr01Routes){
 const card=document.createElement('article');const num=document.createElement('small');num.textContent=n;
 const h=document.createElement('h3');h.textContent=title;const p=document.createElement('p');p.textContent=desc;
 const btn=document.createElement('button');btn.type='button';btn.dataset.sr01Route=key;btn.textContent=action;btn.onclick=()=>void sr01DemoRun(key);
 card.append(num,h,p,btn);sr01DemoPanel.querySelector('.sr01-demo-grid').append(card);
}
sr01DemoPanel.querySelector('.sr01-demo-download').onclick=()=>download('SR01-учебная-копия.qbackup',sr01DemoData.backup,'application/json');
sr01DemoPanel.querySelector('.sr01-demo-hide').onclick=()=>{const closed=sr01DemoPanel.classList.toggle('sr01-collapsed');sr01DemoPanel.querySelector('.sr01-demo-hide').textContent=closed?'Развернуть':'Свернуть';};
const sr01Styles=document.createElement('style');sr01Styles.textContent='#sr01-demo-panel{position:relative;margin:12px clamp(12px,2.6vw,46px) 20px;padding:18px;border:1px solid var(--qo-border-strong);border-top:3px solid var(--qo-accent);background:var(--qo-surface);color:var(--qo-text);font-family:var(--qo-font-ui,Segoe UI,sans-serif);max-width:1600px;box-sizing:border-box}#sr01-demo-panel header small,#sr01-demo-panel article small{font-size:11px;font-weight:700;letter-spacing:.08em;color:var(--qo-accent)}#sr01-demo-panel h2{margin:4px 0;font-size:23px}#sr01-demo-panel h3{margin:3px 0;font-size:16px}#sr01-demo-panel p{margin:6px 0;color:var(--qo-muted);font-size:13px;line-height:1.45}#sr01-demo-panel .sr01-demo-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-top:12px}#sr01-demo-panel article{border-top:1px solid var(--qo-border);padding-top:10px;display:flex;flex-direction:column;align-items:flex-start}#sr01-demo-panel article p{flex:1}#sr01-demo-panel button{cursor:pointer;min-height:32px;border:1px solid var(--qo-border-strong);border-radius:4px;background:var(--qo-surface);color:var(--qo-text);padding:5px 10px;font:inherit;font-size:12px}#sr01-demo-panel article button{background:var(--qo-accent-fill,var(--qo-accent));color:var(--qo-on-accent,#fff);border-color:transparent;font-weight:600}#sr01-demo-panel footer{display:flex;justify-content:space-between;gap:8px;margin-top:12px}#sr01-demo-panel.sr01-collapsed .sr01-demo-grid,#sr01-demo-panel.sr01-collapsed header p,#sr01-demo-panel.sr01-collapsed .sr01-demo-download{display:none}#sr01-demo-panel[hidden]{display:none}@media(max-width:1100px){#sr01-demo-panel .sr01-demo-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:640px){#sr01-demo-panel .sr01-demo-grid{grid-template-columns:1fr}}';
document.head.append(sr01Styles);
let sr01DemoRAF=0;
function sr01DemoMount(){
 sr01DemoRAF=0;
 if(page!=='home'){sr01DemoPanel.remove();return;}
 const main=document.querySelector('.d06-home')||document.querySelector('main');
 if(main&&!sr01DemoPanel.isConnected)main.prepend(sr01DemoPanel);
 if(!sr01DemoPanel.isConnected&&document.getElementById('app'))document.getElementById('app').append(sr01DemoPanel);
}
const sr01Observer=new MutationObserver(()=>{if(!sr01DemoRAF)sr01DemoRAF=requestAnimationFrame(sr01DemoMount);});
sr01Observer.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});sr01DemoMount();
document.documentElement.dataset.qoDemoReady='true';
