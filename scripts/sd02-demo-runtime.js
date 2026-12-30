/* SD02 demo only: five real editable Studio documents, no fixture in ordinary/native. */
if(qoNativeDesktop||qoDemoPrefix!=='qo-sd02-demo-v1:')throw Error('Incorrect SD02 demo namespace');
const sd02Text=(source,kind='text')=>({...materialText(),source,kind});
function sd02DemoDocuments(){
 const lecture=qoDesign05TeachingMaterial('motion'),mini=qoDesign05TeachingMaterial('roots'),script=qoDesign05TeachingMaterial('battery');
 lecture.title='Наклонная плоскость: силы и ускорение';
 lecture.subject='Физика';lecture.topic='Динамика';
 const note=(title,source)=>({...materialBlock(),title,items:[sd02Text(source)]});
 const g=lecture.blocks[0].items.find(o=>o.kind==='graph');
 g.model=qwValidateGraph({...qwGraphDefault(),xmin:0,xmax:5,ymin:0,ymax:15,step:1,xlabel:'t, с',ylabel:'vₓ, м/с',points:[{x:0,y:0},{x:1,y:2.78},{x:2,y:5.56},{x:3,y:8.34},{x:4,y:11.12},{x:5,y:13.9}],lineStyle:{stroke:'#116c60',width:3}});
 g.caption='Скорость бруска при скольжении вниз: θ = 30°, μ = 0,25. Наклон прямой равен ускорению.';
 const line=(kind,x,y,x2,y2,label='')=>({kind,x,y,x2,y2,label});
 const fig={id:materialId(),kind:'diagram',width:58,align:'center',caption:'Схема наклона: силы тяжести, реакции опоры и трения на бруске.',model:qwValidateDiagram([line('line',80,270,440,270),line('line',80,270,440,62),line('line',440,62,440,270),line('line',232,182,268,161),line('line',268,161,247,125),line('line',247,125,211,146),line('line',211,146,232,182),line('arrow',240,154,240,240,'mg'),line('arrow',240,154,201,87,'N'),line('arrow',240,154,314,111,'Fтр'),line('text',112,250,150,266,'30°')])};
 lecture.blocks=[
  {...materialBlock(),title:'Модель наклонной плоскости',items:[sd02Text('На брусок действует сила трения вдоль плоскости, а нормальная реакция направлена перпендикулярно ей. Угол наклона 30°, коэффициент трения скольжения 0,25.')]},
  {...materialBlock(),title:'Проекции сил',items:[sd02Text('Уравнение второго закона Ньютона вдоль плоскости определяет ускорение бруска. Ось x направим вниз по наклону. В этом направлении проекция силы тяжести положительна, а проекция силы трения отрицательна.'),sd02Text('$$\nN=mg\\cos\\theta\n$$'),sd02Text('$$\nma_x=mg\\sin\\theta-\\mu N\n$$'),fig,g,sd02Text('Меняется ли ускорение, если увеличить массу бруска?','quote')]},
  {...materialBlock(),title:'Найдём ускорение',items:[sd02Text('Подставим реакцию опоры. При неизменных угле и коэффициенте трения скольжения ускорение не зависит от массы.'),sd02Text('$$\na_x=g(\\sin\\theta-\\mu\\cos\\theta)\\approx2{,}78\\ \\text{м/с}^2\n$$'),sd02Text('Личная заметка: сначала обсудить выбор направления оси, затем перейти к числам.','note')]},
  {...materialBlock(),title:'Перемещение',items:[sd02Text('Из покоя за 5 с брусок переместится на 34,75 м, если длина плоскости это позволяет.'),sd02Text('$$\ns=\\frac{a_xt^2}{2}\n$$')]},
  ...[
   ['Система отсчёта','Свяжем систему отсчёта с неподвижной плоскостью. В этой модели сила трения, нормальная реакция и ускорение рассматриваются относительно неё.'],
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
 post.blocks=[{...materialBlock(),title:'Скорость — не пройденный путь',items:[sd02Text('На двух графиках движение начинается одинаково. Но площади под графиками различны: сравните пройденный путь.'),graph([[0,0],[2,4],[4,4],[6,4]],'А. После разгона скорость постоянна. Путь — площадь под графиком.','sd02-row'),graph([[0,0],[2,4],[4,6],[6,8]],'Б. Скорость продолжает расти. При том же времени путь больше.','sd02-row'),sd02Text('Для преподавателя: предложить вычислить обе площади до показа ответа.','note')]}];
 const handwriting=materialNew('handwriting','portrait');
 Object.assign(handwriting,{title:'Координаты и геометрия',subject:'Математика',topic:'График и стереометрия',grade:'9–11',tags:['Рукопись','Геометрия','Практикум']});
 const ink=handwriting.blocks[0].items[0],sheet=ink.model.pages[0];
 sheet.grid=true;
 const stroke=(id,points,color='#163d57',widthMm=.6)=>({id,tool:'pen',profile:'adaptive-pen-v1',color,widthMm,captureScale:3.78,points});
 sheet.strokes=[stroke('sd02-ink-x',[[25,100],[180,100]]),stroke('sd02-ink-y',[[50,130],[50,22]]),stroke('sd02-ink-x-tip',[[174,97],[180,100],[174,103]]),stroke('sd02-ink-y-tip',[[47,28],[50,22],[53,28]]),stroke('sd02-ink-plot',[[50,100],[74,87],[98,74],[122,61],[146,48],[170,35]],'#116c60',.9)];
 ink.model.pages.push({id:'sd02-ink-sheet-2',grid:true,strokes:[]});
 const docs=[lecture,mini,script,post,handwriting];
 return docs.map((doc,i)=>{doc.id='sd02-material-'+doc.type;doc.createdAt=doc.updatedAt=new Date(Date.UTC(2026,11,30,8,0,5-i)).toISOString();return materialValidate(doc);});
}
// A single atomic ownership marker prevents repeated seeding or resurrection of deleted samples.
// Existing records are never overwritten, even during concurrent first visits.
async function sd02Seed(){
 const rows=sd02DemoDocuments(),db=await materialIDB();
 return await new Promise((resolve,reject)=>{
  const tx=db.transaction(['organization','documents','catalog'],'readwrite');
  const meta=tx.objectStore('organization'),docs=tx.objectStore('documents'),catalog=tx.objectStore('catalog');
  const key='sd02:seed:1',req=meta.get(key),seeded=[];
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
function sd02Hint(){
 const launcher=document.createElement('button');launcher.type='button';launcher.id='sd02-demo-help';launcher.dataset.qoCommand='command';launcher.textContent='SD02 · Подсказка';launcher.hidden=true;launcher.setAttribute('aria-haspopup','dialog');
 const dialog=document.createElement('dialog');dialog.id='sd02-demo-guide';dialog.setAttribute('aria-labelledby','sd02-guide-title');
 dialog.innerHTML='<header><div><small>QUANTUM OFFICE / SD02 DEMO</small><h2 id="sd02-guide-title">Быстрое оформление</h2></div><button type="button" aria-label="Закрыть подсказку">Закрыть</button></header><ol><li>В первом разделе выдели мышью «сила трения».</li><li>Удерживая Ctrl, добавь «нормальная реакция» и во втором разделе «ускорение». Отпусти Ctrl.</li><li>Примени цвет, Ж и шрифт на панели. Ctrl+Z отменяет последнее действие для всех фраз.</li></ol><p>Ctrl+щелчок по выбранной фразе исключает её. Правки сохраняются только в DEMO; реальные данные Office не затронуты.</p>';
 dialog.querySelector('button').onclick=()=>dialog.close();
 launcher.onclick=()=>dialog.showModal();
 dialog.onclose=()=>launcher.focus();
 const style=document.createElement('style');style.textContent='#sd02-demo-help{position:fixed;right:12px;bottom:12px;z-index:90;min-height:32px;padding:6px 12px;border:1px solid var(--qo-accent,#116c60);background:var(--qo-surface,#fff);color:var(--qo-accent,#116c60);box-shadow:0 2px 6px #0001;border-radius:4px} #sd02-demo-help[hidden]{display:none} #sd02-demo-guide{width:min(560px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:20px;border:1px solid var(--qo-border,#bccdd0);border-radius:8px;color:var(--qo-text,#26363d);background:var(--qo-surface,#fff);line-height:1.55;font-family:var(--qo-font-ui,system-ui)} #sd02-demo-guide::backdrop{background:#16282a88} #sd02-demo-guide header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px} #sd02-demo-guide header h2{margin:4px 0 0;font-size:22px} #sd02-demo-guide small{font-size:11px;letter-spacing:.08em} #sd02-demo-guide li{padding:5px 0} #sd02-demo-guide button{min-height:32px;padding:4px 10px}';
 document.head.append(style);document.body.append(launcher,dialog);
 const update=()=>{launcher.hidden=page!=='studio'||(materialSession.screen!=='catalog'&&materialSession.doc?.type!=='lecture');};
 new MutationObserver(update).observe(app,{childList:true,subtree:true});update();
}
(async()=>{
 try{const seeded=await sd02Seed();sd02Hint();route('studio');document.documentElement.dataset.qoSd02DemoReady='true';if(seeded.includes('sd02-material-lecture')){let n=0;const timer=setInterval(()=>{const row=materialRoot()?.querySelector('[data-material-id=sd02-material-lecture]');if(row&&materialSession.ready&&!materialSession.busy){clearInterval(timer);row.click();}else if(++n>200)clearInterval(timer);},50);}}
 catch(error){status('Демонстрационный каталог не подготовлен: '+(error.message||error),true);document.documentElement.dataset.qoSd02DemoReady='error';}
})();
