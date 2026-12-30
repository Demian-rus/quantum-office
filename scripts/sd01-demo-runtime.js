/* SD01 demo only: five real editable Studio documents, no fixture in ordinary/native. */
if(qoNativeDesktop||qoDemoPrefix!=='qo-sd01-demo-v1:')throw Error('Incorrect SD01 demo namespace');
const sd01Text=(source,kind='text')=>({...materialText(),source,kind});
function sd01DemoDocuments(){
 const lecture=qoDesign05TeachingMaterial('motion'),mini=qoDesign05TeachingMaterial('roots'),script=qoDesign05TeachingMaterial('battery');
 lecture.title='Равноускоренное движение тела по наклонной плоскости с учётом силы трения';
 lecture.subject='Физика';lecture.topic='Динамика';
 const note=(title,source)=>({...materialBlock(),title,items:[sd01Text(source)]});
 const g=lecture.blocks[0].items.find(o=>o.kind==='graph');
 g.model=qwValidateGraph({...qwGraphDefault(),xmin:0,xmax:5,ymin:0,ymax:15,step:1,xlabel:'t, с',ylabel:'vₓ, м/с',points:[{x:0,y:0},{x:1,y:2.78},{x:2,y:5.56},{x:3,y:8.34},{x:4,y:11.12},{x:5,y:13.9}],lineStyle:{stroke:'#116c60',width:3}});
 g.caption='Скорость бруска при скольжении вниз: θ = 30°, μ = 0,25. Наклон прямой равен ускорению.';
 lecture.blocks=[
  {...materialBlock(),title:'Модель наклонной плоскости',items:[sd01Text('Брусок начинает скользить вниз по неподвижной плоскости с углом 30°. Коэффициент трения скольжения равен 0,25. Ось x направим вдоль плоскости вниз. Сопротивлением воздуха пренебрежём.'),g,sd01Text('Меняется ли ускорение, если увеличить массу бруска?','quote')]},
  {...materialBlock(),title:'Проекции сил',items:[sd01Text('Вдоль плоскости действует проекция силы тяжести mg sin θ, против движения — сила трения скольжения μN. Реакция опоры перпендикулярна поверхности.'),sd01Text('$$\nN=mg\\cos\\theta\n$$'),sd01Text('$$\nma_x=mg\\sin\\theta-\\mu N\n$$')]},
  {...materialBlock(),title:'Найдём ускорение',items:[sd01Text('Подставим реакцию опоры. При неизменных угле и коэффициенте трения скольжения ускорение не зависит от массы.'),sd01Text('$$\na_x=g(\\sin\\theta-\\mu\\cos\\theta)\\approx2{,}78\\ \\text{м/с}^2\n$$'),sd01Text('Личная заметка: сначала обсудить выбор направления оси, затем перейти к числам.','note')]},
  {...materialBlock(),title:'Перемещение',items:[sd01Text('Из покоя за 5 с брусок переместится на 34,75 м, если длина плоскости это позволяет.'),sd01Text('$$\ns=\\frac{a_xt^2}{2}\n$$')]},
  ...[
   ['Система отсчёта','Свяжем систему отсчёта с неподвижной плоскостью. Для этой модели считаем её инерциальной.'],
   ['Ускорение и скорость','Положительная проекция скорости означает движение вдоль выбранной оси. Положительное ускорение увеличивает эту проекцию.'],
   ['Проверка размерности','Синус, косинус и коэффициент трения безразмерны; итоговая размерность ускорения — м/с².'],
   ['Предельный случай: нет трения','При μ = 0 ускорение равно g sin θ. Сравните с исходным значением.'],
   ['Предельный случай: вертикальная плоскость','При θ → 90° реакция опоры стремится к нулю, а проекция тяжести — к mg.'],
   ['Угол и направление','При перевороте оси x знаки проекций меняются, но физическое движение остаётся прежним.'],
   ['Роль массы','При фиксированном μ силы тяжести и трения пропорциональны m; масса сокращается в уравнении движения.'],
   ['Статическое и кинетическое трение','Трение покоя подстраивается под внешнее воздействие до своего максимума. Коэффициент трения скольжения может отличаться.'],
   ['Порог начала движения','В модели трения покоя брусок начнёт скользить, если tan θ > μₛ. Не подставляйте μₖ вместо μₛ без оговорки.'],
   ['Равномерное скольжение','Если mg sin θ = μₖmg cos θ, проекция ускорения равна нулю при уже начавшемся движении.'],
   ['Толчок вверх','Если бруску сообщили скорость вверх по плоскости, трение направлено вниз. Для этой фазы уравнение изменяется.'],
   ['Остановка','При переходе через нулевую скорость трение скольжения не следует безусловно продолжать по старому закону. Проверьте условие покоя.'],
   ['График ускорения','При фиксированных θ и μ и одной фазе скольжения график aₓ(t) — горизонтальная прямая.'],
   ['График координаты','При ненулевом постоянном ускорении координата является квадратичной функцией времени.'],
   ['Площадь под графиком','Интеграл проекции скорости по времени равен проекции перемещения. Это не обязательно путь при изменении направления.'],
   ['Опыт: два угла','Измерьте время прохождения одинакового участка на наклонной плоскости с двумя различными углами. Обсудите погрешность.'],
   ['Опыт: две массы','Используйте грузы одинаковой формы и поверхности контакта. Сравните ускорения, а не только время.'],
   ['Энергетическая проверка','Изменение потенциальной энергии распределяется между кинетической энергией и работой силы трения.'],
   ['Мощность потерь','При кинетическом трении тепловая мощность в модели равна модулю силы трения, умноженному на скорость.'],
   ['Граница модели','Коэффициент трения зависит от материалов и состояния поверхностей; постоянный μ — модель для выбранного диапазона.'],
   ['Сопоставление с измерениями','Постройте v(t) из опытных данных, оцените наклон прямой и сравните с расчётом.'],
   ['Типичная ошибка','Угол между силой тяжести и нормалью не совпадает с углом между тяжестью и положительной осью x. Сначала нарисуйте проекции.'],
   ['Задача на обратную величину','По известным θ и измеренному aₓ найдите μₖ. Проверьте, что результат неотрицателен.'],
   ['Задача с конечной длиной','Длина наклонной плоскости ограничена. Оцените время до её конца и не продолжайте формулу после смены условий.'],
   ['Проверка предсказания','Измените μ в модели и объясните изменение наклона графика скорости.'],
   ['Вывод','Равноускоренное движение возникает при постоянной результирующей силе. Сначала проверяйте условия применимости модели.']
  ].map(([title,source])=>note(title,source))
 ];
 lecture.tags=['Физика','Механика','Кинематика','Динамика','Трение','Графики','Проекции','Практикум','ЕГЭ','Модель','Скорость','Ускорение'];
 mini.title='Когда уравнение имеет два корня?';
 script.title='Что скрывает батарейка?';
 const post=materialNew('post');
 Object.assign(post,{title:'Как читать график движения',subject:'Физика',topic:'Кинематика',grade:'8–10',tags:['Графики','Физмат','Путь']});
 const graph=(pairs,caption,group)=>({id:materialId(),kind:'graph',width:48,align:'center',caption,model:qwValidateGraph({...qwGraphDefault(),xmin:0,xmax:6,ymin:0,ymax:8,xlabel:'t, с',ylabel:'v, м/с',points:pairs.map(([x,y])=>({x,y})),lineStyle:{stroke:'#116c60',width:3}}),layoutGroup:{id:group,mode:'row'}});
 post.blocks=[{...materialBlock(),title:'Скорость — не пройденный путь',items:[sd01Text('На двух графиках движение начинается одинаково. Но площади под графиками различны: сравните пройденный путь.'),graph([[0,0],[2,4],[4,4],[6,4]],'А. После разгона скорость постоянна. Путь — площадь под графиком.','sd01-row'),graph([[0,0],[2,4],[4,6],[6,8]],'Б. Скорость продолжает расти. При том же времени путь больше.','sd01-row'),sd01Text('Для преподавателя: предложить вычислить обе площади до показа ответа.','note')]}];
 const handwriting=materialNew('handwriting','portrait');
 Object.assign(handwriting,{title:'Координаты и геометрия',subject:'Математика',topic:'График и стереометрия',grade:'9–11',tags:['Рукопись','Геометрия','Практикум']});
 const ink=handwriting.blocks[0].items[0],sheet=ink.model.pages[0];
 sheet.grid=true;
 const stroke=(id,points,color='#163d57',widthMm=.6)=>({id,tool:'pen',profile:'adaptive-pen-v1',color,widthMm,captureScale:3.78,points});
 sheet.strokes=[stroke('sd01-ink-x',[[25,100],[180,100]]),stroke('sd01-ink-y',[[50,130],[50,22]]),stroke('sd01-ink-x-tip',[[174,97],[180,100],[174,103]]),stroke('sd01-ink-y-tip',[[47,28],[50,22],[53,28]]),stroke('sd01-ink-plot',[[50,100],[74,87],[98,74],[122,61],[146,48],[170,35]],'#116c60',.9)];
 ink.model.pages.push({id:'sd01-ink-sheet-2',grid:true,strokes:[]});
 const docs=[lecture,mini,script,post,handwriting];
 return docs.map((doc,i)=>{doc.id='sd01-material-'+doc.type;doc.createdAt=doc.updatedAt=new Date(Date.UTC(2026,11,30,8,0,5-i)).toISOString();return materialValidate(doc);});
}
// A single atomic ownership marker prevents repeated seeding or resurrection of deleted samples.
// Existing records are never overwritten, even during concurrent first visits.
async function sd01Seed(){
 const rows=sd01DemoDocuments(),db=await materialIDB();
 return await new Promise((resolve,reject)=>{
  const tx=db.transaction(['organization','documents','catalog'],'readwrite');
  const meta=tx.objectStore('organization'),docs=tx.objectStore('documents'),catalog=tx.objectStore('catalog');
  const key='sd01:seed:1',req=meta.get(key),seeded=[];
  tx.oncomplete=()=>resolve(seeded);
  tx.onabort=()=>reject(tx.error||Error('Демонстрационные материалы не записаны.'));
  req.onsuccess=()=>{
   if(req.result)return;
   for(const doc of rows){
    const read=docs.get(doc.id);
    read.onsuccess=()=>{if(read.result)return;docs.put({doc,revision:1},doc.id);catalog.put(materialMeta(doc),doc.id);seeded.push(doc.id);};
   }
   meta.put({version:1},key);
  };
 });
}
function sd01Hint(){
 const launcher=document.createElement('button');launcher.type='button';launcher.id='sd01-demo-help';launcher.dataset.qoCommand='command';launcher.textContent='SD01 · 3 маршрута';launcher.hidden=true;launcher.setAttribute('aria-haspopup','dialog');
 const dialog=document.createElement('dialog');dialog.id='sd01-demo-guide';dialog.setAttribute('aria-labelledby','sd01-guide-title');
 dialog.innerHTML='<header><div><small>QUANTUM OFFICE / SD01 DEMO</small><h2 id="sd01-guide-title">Проверь Студию</h2></div><button type="button" aria-label="Закрыть подсказку">Закрыть</button></header><p>Все пять материалов настоящие и редактируемые; правки сохраняются только в DEMO. Обычная сборка остаётся отдельной.</p><ol><li><strong>Лекция.</strong> Открой длинную лекцию, раскрой содержание и свойства, выбери абзац, вставь формулу и рисунок; сохрани и вернись к чтению.</li><li><strong>Видеосценарий и публикация.</strong> Проверь длинную реплику, таймкоды и заметку. В публикации смени выравнивание рисунков и проверь выдачу без заметки.</li><li><strong>Рукопись.</strong> Открой второй лист, установи 147%, выбери вторую ручку, добавь штрих. Через «Научный атлас» вставь куб и диагональ AC₁.</li></ol><p>Шаблоны в каталоге создают отдельные копии.</p>';
 dialog.querySelector('button').onclick=()=>dialog.close();
 launcher.onclick=()=>dialog.showModal();
 dialog.onclose=()=>launcher.focus();
 const style=document.createElement('style');style.textContent='#sd01-demo-help{position:fixed;right:12px;bottom:12px;z-index:90;min-height:32px;padding:6px 12px;border:1px solid var(--qo-accent,#116c60);background:var(--qo-surface,#fff);color:var(--qo-accent,#116c60);box-shadow:0 2px 6px #0001;border-radius:4px} #sd01-demo-help[hidden]{display:none} #sd01-demo-guide{width:min(560px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:20px;border:1px solid var(--qo-border,#bccdd0);border-radius:8px;color:var(--qo-text,#26363d);background:var(--qo-surface,#fff);line-height:1.55;font-family:var(--qo-font-ui,system-ui)} #sd01-demo-guide::backdrop{background:#16282a88} #sd01-demo-guide header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px} #sd01-demo-guide header h2{margin:4px 0 0;font-size:22px} #sd01-demo-guide small{font-size:11px;letter-spacing:.08em} #sd01-demo-guide li{padding:5px 0} #sd01-demo-guide button{min-height:32px;padding:4px 10px}';
 document.head.append(style);document.body.append(launcher,dialog);
 const update=()=>{launcher.hidden=page!=='studio'||materialSession.screen!=='catalog'||!materialRoot()?.querySelector('.ms-directory-main');};
 new MutationObserver(update).observe(app,{childList:true,subtree:true});update();
}
(async()=>{
 try{await sd01Seed();sd01Hint();route('studio');document.documentElement.dataset.qoSd01DemoReady='true';}
 catch(error){status('Демонстрационный каталог не подготовлен: '+(error.message||error),true);document.documentElement.dataset.qoSd01DemoReady='error';}
})();

