/* Browser DEMO only. Never linked by the ordinary or Tauri build. */
if(qoNativeDesktop||!qoDemoPrefix.startsWith('qo-wf011-demo-'))throw Error('Incorrect WF01.1 demonstration namespace');
function wf011Examples(){
 const atlas=id=>{
  const item=QO_SCI04_DOCUMENTS[id]?.blocks.flatMap(b=>b.items).find(o=>o.kind==='diagram');
  if(!item)throw Error('Нет исходной модели '+id);
  return structuredClone(item.model);
 };
 const graph=(xmax,ymax,xlabel,ylabel,pairs,color)=>({...qwGraphDefault(),xmax,ymax,xlabel,ylabel,step:2,points:pairs.map(([x,y])=>({x,y})),lineStyle:{stroke:color,width:2.5}});
 const examples=[
  ['graph','Скорость тележки','Механика · разгон и равномерное движение',['Физика','Скорость','Кинематика'],graph(10,8,'t, с','v, м/с',[[0,0],[2,2],[4,4],[6,6],[8,6]],'#155f82')],
  ['graph','Упругость пружины','Закон Гука · модуль силы упругости',['Физика','Сила','Упругость'],graph(8,12,'Δl, см','F, Н',[[0,0],[2,3],[4,6],[6,9]],'#ad5426')],
  ['diagram','Брусок на наклонной плоскости','Механика · силы и проекции',['Физика','Сила','Трение'],atlas('sw03-12-slope03')],
  ['diagram','Делитель напряжения','Электричество · идеальный вольтметр',['Физика','Цепь','Напряжение'],atlas('legacy-04-electric')],
  ['diagram','Плоское сечение куба','Стереометрия · секущая плоскость',['Геометрия','Куб','Сечение'],atlas('sw03-20-plane-section')],
  ['diagram','Средняя линия треугольника','Планиметрия · зависимые середины сторон',['Геометрия','Треугольник','Построение'],atlas('midline')]
 ];
 return examples.map(([kind,title,topic,tags,model],i)=>qoIllustrationDocument(kind,model,{title,topic,tags,createdAt:new Date(Date.UTC(2026,11,24,12,0,6-i)).toISOString()}));
}
// Use the SAME scoped IDB transaction for ownership, documents and type catalog.
// Crashes abort all three; overlapping tabs cannot both claim or reset a seed.
// A pre-existing record with an identical model ID is never claimed, even on restore.
async function wf011CatalogState(mode='init'){
 if(!['init','restore','empty'].includes(mode))throw Error('Неизвестный режим набора');
 const docs=wf011Examples(),db=await materialIDB(),key='wf011:examples:ownership:1';
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['organization','documents','catalog'],'readwrite'),meta=tx.objectStore('organization'),objects=tx.objectStore('documents'),catalog=tx.objectStore('catalog');
  const req=meta.get(key),changed=[];let problem;
  tx.oncomplete=()=>resolve(changed);tx.onabort=()=>reject(problem||tx.error||Error('Не удалось записать набор. Ничего не изменено.'));
  req.onsuccess=()=>{
   const saved=req.result;
   if(saved&&(!Array.isArray(saved.owned)||!saved.owned.every(id=>typeof id==='string'&&docs.some(d=>d.id===id)))){problem=Error('Не удалось подтвердить принадлежность примеров');tx.abort();return;}
   if(saved&&mode==='init')return;
   const owned=saved?[...saved.owned]:[];
   // All requests below are queued synchronously in this transaction.
   for(const doc of docs){
    if(saved&&!owned.includes(doc.id))continue;
    const get=objects.get(doc.id);
    get.onsuccess=()=>{
     const prev=get.result;
     if(!saved&&prev)return;
     if(!saved){owned.push(doc.id);meta.put({owned:[...owned]},key);}
     if(mode==='empty'){
      if(prev?.doc.library.deleted)return;
      if(prev){const tomb=structuredClone(prev.doc);tomb.library.deleted=true;tomb.updatedAt=new Date().toISOString();objects.put({doc:tomb,revision:prev.revision+1},doc.id);catalog.put(materialMeta(tomb),doc.id);changed.push(doc.id);}
     }else{
      if(prev&&bankStableJSON(prev.doc)===bankStableJSON(doc))return;
      objects.put({doc,revision:(prev?.revision||0)+1},doc.id);catalog.put(materialMeta(doc),doc.id);changed.push(doc.id);
     }
    };
   }
   if(!saved)meta.put({owned:[]},key);
  };
 });
}
const wf011Message=wf01Panel.querySelector('.wf01-demo-intro');
wf01Panel.setAttribute('aria-label','Что изменилось в WORKFLOW 01.1');
wf01Panel.querySelector('summary small').textContent='QUANTUM OFFICE / WF01.1 · DEMO';
wf01Panel.querySelector('.wf01-demo-summary-note').textContent='3 главные проверки · отдельное хранилище';
wf011Message.textContent='Работай с настоящими документами в отдельном пространстве DEMO. Изменения остаются здесь после перезапуска.';
const wf011RoutesBox=wf01Panel.querySelector('.wf01-demo-routes');
const wf011Ink=wf011RoutesBox.querySelector('[data-wf01-route="ink"]').closest('article');
wf011Ink.querySelector('h3').textContent='Атлас из рукописи';
wf011Ink.querySelector('p').textContent='Рядом с «Вставить» нажми «Научный атлас». В узком окне: «Вставить» → «Научный атлас». Измени куб и вставь на тот же лист.';
const wf011Il=wf011RoutesBox.querySelector('[data-wf01-route="illustrations"]').closest('article');
wf011Il.querySelector('p').textContent='Отметь «Скорость тележки» и «Упругость пружины». Посмотри брусок, затем создай задание: в нём только эти два графика. После сохранения «Копию в работу» передаст их в Конструктор.';
const wf011Tools=document.createElement('details');wf011Tools.innerHTML='<summary>Управление примерами</summary><button type="button" class="qo-control" data-wf011-seed="empty">Скрыть примеры</button> <button type="button" class="qo-control" data-wf011-seed="restore">Восстановить 6 примеров</button><p>Меняются только демонстрационные оригиналы. Твои рисунки и копии в заданиях сохраняются.</p>';
wf011Il.querySelector('article > div').append(wf011Tools);
const wf011Writer=document.createElement('article');
wf011Writer.innerHTML='<small>08</small><div><h3>Вернуться к абзацу</h3><p>Один раз создай длинный текст. Поставь курсор в абзац 79. Закрой браузер и открой этот HTML в том же профиле. Нажми «Текущий текст», не создавая пример заново.</p><details><summary>Подготовить документ</summary><button type="button" class="qo-control" data-wf011-writer-create>Создать длинный пример</button></details></div><button type="button" data-wf011-writer-open>Текущий текст</button>';
const wf011Previous=document.createElement('details');wf011Previous.innerHTML='<summary>Другие маршруты WORKFLOW 01</summary><div class="wf01-demo-routes"></div>';
const wf011OldBox=wf011Previous.querySelector('div');
for(const row of [...wf011RoutesBox.children])if(![wf011Ink,wf011Il].includes(row))wf011OldBox.append(row);
wf011RoutesBox.append(wf011Writer);wf011RoutesBox.after(wf011Previous);
const wf011Status=document.createElement('p');wf011Status.setAttribute('role','status');wf011Status.hidden=true;wf011Previous.before(wf011Status);
const wf011Tell=s=>{wf011Status.hidden=false;wf011Status.textContent=s;};
async function wf011OpenCatalog(mode){
 if(wf01Busy||page!=='home')return;
 if(mode==='restore'&&!confirm('Восстановить исходные демонстрационные рисунки? Правки самих примеров будут заменены; другие рисунки и созданные задания не изменятся.'))return;
 if(mode==='empty'&&!confirm('Скрыть только демонстрационные примеры из каталога? Правки сохранятся в скрытых записях. Остальные рисунки останутся.'))return;
 wf01Busy=true;
 try{await wf011CatalogState(mode);route('illustrations');}
 catch(e){wf011Tell('Каталог не изменён: '+e.message);}
 finally{wf01Busy=false;}
}
wf011Il.querySelector('[data-wf01-route]').onclick=()=>void wf011OpenCatalog('init');
wf011Tools.querySelectorAll('button').forEach(b=>b.onclick=()=>void wf011OpenCatalog(b.dataset.wf011Seed));
wf011Writer.querySelector('[data-wf011-writer-open]').onclick=()=>route('writer');
wf011Writer.querySelector('[data-wf011-writer-create]').onclick=()=>{
 const blank=qoNewWriter(),hasDocument=qoWriter.name!==blank.name||qoWriter.html!==blank.html||Object.keys(qoWriterDefaults()).some(k=>qoWriterLayout()[k]!==qoWriterDefaults()[k]);
 if(hasDocument&&!confirm('Создать новый демонстрационный текст вместо текущего черновика DEMO? «Отмена» сохранит его. Чтобы продолжить с закладки, нажми «Текущий текст».'))return;
 const blocks=Array.from({length:96},(_,i)=>'<p>Абзац '+String(i+1).padStart(2,'0')+'. В журнале измерений сравниваем показания двух датчиков. Повторяем измерение в тех же условиях и записываем результат.</p>');
 blank.name='Практикум · Журнал наблюдений';blank.html=blocks.join('');
 qoReplaceWriter(blank);qoWriterSelectionRange=null;qoWriterSelectedImage=null;page='writer';render();qoPersistWriter();
};
const wf011Style=document.createElement('style');wf011Style.textContent='#wf01-demo-panel .wf01-demo-routes>article{align-items:start} #wf01-demo-panel article details{margin-block:5px} #wf01-demo-panel details>summary{display:list-item;cursor:pointer;font-size:var(--qo-type-label);color:var(--qo-accent)} #wf01-demo-panel details>summary::after{content:none} #wf01-demo-panel>details{margin-top:8px}';document.head.append(wf011Style);
document.documentElement.dataset.qoWf011DemoReady='true';
