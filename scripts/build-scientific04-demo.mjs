/* Separate, offline demo artifact and visual gallery. Uses SW02's tested isolation,
 * with a NEW namespace and only verified SW04 archive+gallery data. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
const [baseFile,archiveFile,galleryFile,outFile]=process.argv.slice(2);
if(!baseFile||!archiveFile||!galleryFile||!outFile)throw Error('Usage: build-scientific04-demo.mjs normal.html backup.json gallery-manifest.json output.html');
let html=await fs.readFile(resolve(baseFile),'utf8');
const archive=JSON.parse(await fs.readFile(resolve(archiveFile),'utf8')),gallery=JSON.parse(await fs.readFile(resolve(galleryFile),'utf8')),count=gallery.length,ready=gallery.filter(x=>x.ready).length;
if(!Array.isArray(archive.records)||archive.records.length!==count||archive.records.filter(r=>r.inkGeneration).length!==ready||ready<18||count<20)throw Error('Expected verified SW04 demo archive with real solutions and blank pages');
const prefix='qo-scientific04-demo-v1:';
const scope=String.raw`
const qoDemoPrefix='qo-scientific04-demo-v1:';
const qoDemoRawStorage=globalThis.localStorage;
const qoDemoKeys=()=>Array.from({length:qoDemoRawStorage.length},(_,i)=>qoDemoRawStorage.key(i)).filter(k=>k?.startsWith(qoDemoPrefix));
const qoDemoStorage=Object.freeze({
 getItem:k=>qoDemoRawStorage.getItem(qoDemoPrefix+String(k)),
 setItem:(k,v)=>qoDemoRawStorage.setItem(qoDemoPrefix+String(k),String(v)),
 removeItem:k=>qoDemoRawStorage.removeItem(qoDemoPrefix+String(k)),
 clear:()=>qoDemoKeys().forEach(k=>qoDemoRawStorage.removeItem(k)),
 key:i=>qoDemoKeys()[i]?.slice(qoDemoPrefix.length)??null,
 get length(){return qoDemoKeys().length;}
});
const qoDemoRawIDB=globalThis.indexedDB;
const qoDemoIDB=Object.freeze({
 open:(name,...args)=>qoDemoRawIDB.open(qoDemoPrefix+name,...args),
 deleteDatabase:name=>qoDemoRawIDB.deleteDatabase(qoDemoPrefix+name),
 cmp:(a,b)=>qoDemoRawIDB.cmp(a,b),
 databases:async()=> (await qoDemoRawIDB.databases()).filter(db=>db.name?.startsWith(qoDemoPrefix)).map(db=>({...db,name:db.name.slice(qoDemoPrefix.length)}))
});
const qoDemoLocks=globalThis.navigator.locks?Object.freeze({
 request:(name,...args)=>globalThis.navigator.locks.request(qoDemoPrefix+name,...args),
 query:async()=>({held:[],pending:[]})
}):undefined;
const localStorage=qoDemoStorage,indexedDB=qoDemoIDB;
`;
const isolate=code=>code.replaceAll('globalThis.localStorage','qoDemoStorage').replaceAll('window.localStorage','qoDemoStorage')
 .replaceAll('globalThis.indexedDB','qoDemoIDB').replaceAll('window.indexedDB','qoDemoIDB')
 .replaceAll('globalThis.navigator?.locks','qoDemoLocks').replace(/(?<![\w.])navigator\.locks\b/g,'qoDemoLocks')
 .replace("try{return globalThis[name]??null;}catch{return null;}","try{return name==='indexedDB'?qoDemoIDB:name==='localStorage'?qoDemoStorage:globalThis[name]??null;}catch{return null;}")
 .replace('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-scientific04-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!first)throw Error('Normal bundle missing inline Ink');
const ink=JSON.parse(first[1]),inkScoped=isolate(ink).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Normal classic script not found');
let bundle=isolate(html.slice(start+8,end));const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const launch=String.raw`
(async()=>{
 const items=QO_DEMO_GALLERY,expected=items.length,examples=items.filter(x=>x.ready).length;
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a;};
 const styles=el('style');styles.textContent='#qo-demo-gallery{width:min(1080px,94vw);max-height:88vh;overflow:auto;background:#f8fbf9;color:#183a36;border:1px solid #8aaca6;border-radius:14px;padding:22px;box-shadow:0 12px 70px #16343444}#qo-demo-gallery::backdrop{background:#15323188}#qo-demo-gallery h2{color:#174c42;font-size:26px;margin:0 0 5px}#qo-demo-gallery .demo-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;position:sticky;top:0;background:#f8fbf9;z-index:2;padding:8px 0 12px}#qo-demo-gallery .demo-guide{background:#e8f4ec;border:1px solid #9dbeb0;border-radius:10px;padding:15px;margin-bottom:16px}#qo-demo-gallery .demo-guide ol{margin:8px 0 10px 24px;line-height:1.55}#qo-demo-gallery .demo-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:13px}#qo-demo-gallery .demo-card{background:white;border:1px solid #c5d6ce;border-radius:9px;padding:12px;display:grid;gap:7px;align-content:space-between}#qo-demo-gallery .demo-card img{width:100%;height:130px;object-fit:contain;background:#fff;border-bottom:1px solid #edf2ef}#qo-demo-gallery .demo-card strong{font-size:15px}#qo-demo-gallery .demo-card p{font-size:12px;margin:0;line-height:1.4;color:#415c53}#qo-demo-gallery button,#qo-demo-launcher button{font:600 14px system-ui;border-radius:7px;padding:9px 12px;cursor:pointer}#qo-demo-gallery .demo-primary,#qo-demo-launcher .demo-primary{background:#176c60;color:white;border:1px solid #176c60}#qo-demo-gallery .demo-secondary,#qo-demo-launcher .demo-secondary{background:#fff;color:#24574e;border:1px solid #aac0b6}#qo-demo-gallery button:focus-visible,#qo-demo-launcher button:focus-visible{outline:2px solid #297b66;outline-offset:3px}';
 styles.textContent+='#qo-demo-try{width:min(1080px,94vw);max-height:88vh;overflow:auto;background:#f8fbf9;color:#183a36;border:1px solid #8aaca6;border-radius:14px;padding:22px;box-shadow:0 12px 70px #16343444}#qo-demo-try::backdrop{background:#15323188}#qo-demo-try h2{color:#174c42;font-size:30px;margin:6px 0}#qo-demo-try .demo-head{position:sticky;top:0;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;background:#f8fbf9;z-index:2;padding:8px 0 14px}#qo-demo-try .demo-try-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}#qo-demo-try .demo-try-card{display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid #c5d6ce;padding:12px;border-radius:12px;min-height:194px}#qo-demo-try small{color:#477c69;font-size:11px;font-weight:700;letter-spacing:.07em}#qo-demo-try .demo-try-card strong{font-size:18px;line-height:1.2;color:#123e34}#qo-demo-try p{font-size:14px;margin:0;line-height:1.4}#qo-demo-try .demo-expected{font-size:12px;color:#24574e;background:#edf6f1;border-left:3px solid #27806b;padding:7px 8px}#qo-demo-try img{width:100%;height:100px;object-fit:contain}#qo-demo-try button{font:600 14px system-ui;border-radius:7px;padding:10px 12px;cursor:pointer}#qo-demo-try .demo-primary{background:#176c60;color:white;border:1px solid #176c60;margin-top:auto}#qo-demo-try .demo-secondary{background:#fff;color:#24574e;border:1px solid #aac0b6}'; document.head.append(styles);
 const host=el('aside');host.id='qo-demo-launcher';host.setAttribute('aria-label','Изолированный демонстрационный банк');
 host.style.cssText='position:fixed;right:24px;bottom:22px;z-index:7000;display:grid;gap:7px;max-width:min(360px,calc(100vw - 48px));padding:15px 18px;border:1px solid #93b3ae;background:#f3faf7;color:#193e37;box-shadow:0 12px 35px #0f292a33;border-radius:12px;font:14px/1.35 system-ui';
 const label=el('strong','SCIENTIFIC WORKSPACE 04 · SCIENTIFIC STUDIO');const msg=el('span','Проверяем демонстрационные материалы…');msg.setAttribute('role','status');
 const button=el('button','Демонстрационный банк: '+expected+' задания','demo-primary');button.type='button';button.id='qo-demo-open-bank';button.disabled=true;button.onclick=()=>route('bank');
 const gal=el('button','Галерея и интерактивное руководство','demo-secondary');gal.type='button';gal.id='qo-demo-open-gallery';gal.disabled=true;
 const tryBtn=el('button','Попробовать новые возможности','demo-primary');tryBtn.type='button';tryBtn.id='qo-demo-open-try';tryBtn.disabled=true;
 host.append(label,msg,tryBtn,button,gal);document.body.append(host);
 const dialog=el('dialog');dialog.id='qo-demo-gallery';dialog.setAttribute('aria-labelledby','qo-demo-gallery-title');
 const head=el('div',null,'demo-head'),titles=el('div'),h2=el('h2','Научная студия');h2.id='qo-demo-gallery-title';titles.append(h2,el('p',examples+' редактируемых моделей · '+(expected-examples)+' чистых листа'));const close=el('button','Закрыть','demo-secondary');close.onclick=()=>dialog.close();head.append(titles,close);
 const guide=el('section',null,'demo-guide');guide.append(el('strong','Построение с чистого листа: вписанный треугольник'));
 const steps=el('ol');for(const text of ['Открой чистый лист «Геометрия с нуля».','Научные инструменты → Геометрия и физика → Связанные построения.','Выбери «Окружность»: укажи центр и точку на ободе.','Выбери «Треугольник» и трижды щёлкни на ободе окружности. Три точки будут связаны с окружностью.','В режиме выбора перемести вершину; для изменения размера выдели окружность, измени радиус в «Геометрия и связи».','Примени, сохрани решение, затем открой объект снова для редактирования.'])steps.append(el('li',text));guide.append(steps);
 async function open(id,scenario=null){if(dialog.open)dialog.close();if(tryDialog.open)tryDialog.close();route('bank');await qwBankEdit(id,null,{},null,'comment');if(!scenario)return;for(let i=0;i<120;i++){const f=document.querySelector('[data-bank-ink-mount] iframe')||document.querySelector('.qw-ink-dialog iframe');if(f?.contentDocument?.querySelector('#ink-bank-science[data-ready="true"]')){f.contentWindow.dispatchEvent(new f.contentWindow.CustomEvent('qo-ink-guide-start',{detail:{scenario}}));return;}if(page!=='bank')return;await new Promise(r=>setTimeout(r,85));}status('Решение открыто. Запусти обучение через научные инструменты.',true);}
 const blank=items.find(x=>!x.ready&&x.topic==='Геометрия с нуля');if(blank){const bb=el('button','Практика: пустой лист','demo-primary');bb.id='qo-demo-practice';bb.onclick=()=>open(blank.id).catch(e=>status(e.message,true));guide.append(bb);}
 const filter=el('select');filter.id='qo-demo-gallery-filter';filter.setAttribute('aria-label','Раздел научной галереи');for(const name of ['Все',...new Set(items.map(x=>x.section))]){const opt=el('option',name);opt.value=name;filter.append(opt);}
 const grid=el('section',null,'demo-grid');function render(){grid.replaceChildren();for(const item of items.filter(x=>filter.value==='Все'||x.section===filter.value)){const card=el('article',null,'demo-card');if(item.preview){const pic=el('img');pic.src=item.preview;pic.alt=item.title;card.append(pic);}card.append(el('small','№ '+item.number+' · '+item.section),el('strong',item.title),el('p',item.guide||item.prompt));const pick=el('button',item.ready?'Открыть редактируемое решение':'Открыть пустой лист','demo-primary');pick.dataset.demoTask=item.id;pick.onclick=()=>open(item.id).catch(e=>status(e.message,true));card.append(pick);grid.append(card);}}
 filter.onchange=render;render();dialog.append(head,guide,filter,grid);document.body.append(dialog);gal.onclick=()=>dialog.showModal();
 const tryDialog=el('dialog');tryDialog.id='qo-demo-try';tryDialog.setAttribute('aria-labelledby','qo-demo-try-title');
 const trHead=el('div',null,'demo-head'),trTitles=el('div'),trTitle=el('h2','Попробовать новые возможности');trTitle.id='qo-demo-try-title';trTitles.append(el('small','SCIENTIFIC STUDIO / ЛИЧНАЯ ПРИЁМКА'),trTitle,el('p','Пять коротких действий. Каждый маршрут открывает реальное решение и ведёт к инструменту.'));const trClose=el('button','Закрыть','demo-secondary');trClose.onclick=()=>tryDialog.close();trHead.append(trTitles,trClose);
 const trGrid=el('section',null,'demo-try-grid');
 const routes=[
  ['geometry','01','Окружность и вписанный треугольник','Создай окружность, щёлкни три точки на ободе и замкни треугольник. Перемести радиус и вершину.','Все три вершины остаются на окружности.'],
  ['library','02','Научный атлас и собственная копия','Выбери готовую иллюстрацию из атласа, вставь её, затем отредактируй цвет, подпись, параметр или стиль.','Копия редактируется; исходный образец не меняется.'],
  ['physics','03','Управление физической симуляцией','Запусти свободное падение, поставь паузу в произвольный момент и перемести ползунок времени. Посмотри число и векторы.','Положение, скорость и график вычисляются для выбранного момента.'],
  ['stereo','04','Создание пространственного сечения','Открой стартовый куб, включи сечение, выбери плоскость по трём точкам. Измени точки/плоскость и поверни камеру.','Граница сечения реально пересчитывается.'],
  ['export','05','Собственный лист решения','Добавь штрих или научный объект, сохрани, затем открой экспорт PNG/PDF.','Получен настоящий файл; модель решения остаётся редактируемой.']
 ];
 for(const [key,num,title,instructions,result] of routes){
  const item=items.find(x=>x.scenario===key);if(!item)throw Error('Missing scenario '+key);
  const card=el('article',null,'demo-try-card');const badge=el('small','СЦЕНАРИЙ '+num+' · № '+item.number);card.append(badge,el('strong',title),el('p',instructions),el('div','Ожидаемый результат: '+result,'demo-expected'));
  const launch=el('button','Начать сценарий','demo-primary');launch.id='qo-demo-try-'+key;launch.dataset.scenario=key;launch.onclick=()=>open(item.id,key).catch(e=>status(e.message,true));card.append(launch);trGrid.append(card);
 }
 tryDialog.append(trHead,trGrid);document.body.append(tryDialog);tryBtn.onclick=()=>tryDialog.showModal();

 let raf=0;const visibility=()=>{host.hidden=page!=='home';host.style.display=host.hidden?'none':'grid';};new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(visibility);}).observe(document.querySelector('#app'),{childList:true,subtree:true});visibility();
 try{
  if(qoNativeDesktop)throw Error('Демо нельзя открывать из установленной программы');
  await qwBankRepository.open();const db=qwBankRepository._db();if(!db.name.startsWith(qoDemoPrefix))throw Error('Изоляция демонстрационной базы не подтверждена');
  const marker=await qwBankRepository._meta('scientific04-demo-seeded'),stats=await qwBankRepository.getStatistics();
  if(!marker&&!stats.count){const checked=await qwBankRepository.inspectRestore(QO_DEMO_ARCHIVE);if(checked.count!==expected)throw Error('Повреждён демонстрационный архив');try{await qwBankRepository.restoreVerifiedBackup({token:checked.token,mode:'empty'});}catch(e){if(!(await qwBankRepository.getStatistics()).count)throw e;}}
  if(!marker)await bankTransaction(db,'meta','readwrite',(tx,set)=>{tx.objectStore('meta').put({key:'scientific04-demo-seeded',value:true});set(true);});
  const count=(await qwBankRepository.getStatistics()).count;msg.textContent='Изолированная база: '+expected+' заданий, '+examples+' редактируемых моделей. Реальный банк не используется.';button.textContent='Демонстрационный банк: '+count+' заданий';button.disabled=gal.disabled=tryBtn.disabled=false;if(page==='home'&&!localStorage.getItem('scientific04-start-seen')){localStorage.setItem('scientific04-start-seen','1');tryDialog.showModal();}document.documentElement.dataset.qoDemoReady='true';if(page==='bank')await qwBank();
 }catch(e){msg.textContent='Демонстрационный банк не открыт: '+e.message;document.documentElement.dataset.qoDemoReady='error';console.error(e);}
})();
`;
const safe=js=>js.replace(/<\/script/gi,'<\\/script');
html=html.slice(0,start)+'<script>'+safe(scope+'\n'+bundle+'\nconst QO_DEMO_ARCHIVE='+JSON.stringify(archive)+';\nconst QO_DEMO_GALLERY='+JSON.stringify(gallery)+';\n'+launch)+html.slice(end);
html=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-scientific-demo" content="true"><meta name="quantum-office-build"').replace(/<title>[^<]*<\/title>/,'<title>Quantum Office 0.4.19 · SCIENTIFIC WORKSPACE 04 — SCIENTIFIC STUDIO</title>');
await fs.writeFile(resolve(outFile),html);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const sections=['Все',...new Set(gallery.map(x=>x.section))];const cards=gallery.map(r=>'<article data-section="'+esc(r.section)+'">'+(r.preview?'<img src="'+esc(r.preview)+'" alt="'+esc(r.title)+'">':'<div class="blank">Чистый лист</div>')+'<small>№ '+r.number+' · '+esc(r.section)+'</small><h2>'+esc(r.title)+'</h2><p>'+esc(r.prompt)+'</p><details><summary>Как проверить</summary><p>'+esc(r.guide)+'</p><p>Открой задание № '+r.number+' в автономной DEMO-сборке.</p></details></article>').join('');
const standalone='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dynamic Science — учебная галерея</title><style>*{box-sizing:border-box}body{font:15px/1.45 system-ui;color:#183b38;background:#f0f7f4;margin:0}header{background:#163b34;color:#fff;padding:32px max(24px,calc((100vw - 1220px)/2))}h1{font-size:clamp(28px,5vw,46px);margin:0}header p{max-width:760px}main{max-width:1220px;margin:auto;padding:20px}nav{display:flex;gap:6px;flex-wrap:wrap;margin:15px 0}button{border:1px solid #86a79c;background:#fff;color:#24584c;padding:8px 12px;border-radius:7px;cursor:pointer;font:600 14px system-ui}button[aria-pressed=true]{color:white;background:#176c60}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:14px}article{display:flex;flex-direction:column;background:#fff;border:1px solid #cbd9ce;border-radius:12px;padding:14px}article[hidden]{display:none}img,.blank{width:100%;height:175px;object-fit:contain;border-bottom:1px solid #e8eee8;margin-bottom:8px}.blank{display:grid;place-items:center;background:repeating-linear-gradient(90deg,#fff,#fff 19px,#e6efeb 20px),repeating-linear-gradient(0deg,#fff,#fff 19px,#e6efeb 20px);color:#52806f}h2{font-size:18px;margin:5px 0}small{color:#4d786b}details{margin-top:auto;color:#164f42;padding-top:10px}summary{cursor:pointer;font-weight:600}p{margin:4px 0 10px}</style><header><small>QUANTUM OFFICE / SCIENTIFIC WORKSPACE 04</small><h1>Научная студия</h1><p>'+ready+' редактируемых моделей и '+(count-ready)+' практических листа. Все изображения получены из собственных научных моделей Quantum Office, не сгенерированы извне. В самих решениях DEMO можно менять параметры, перетаскивать точки и сохранять результат.</p></header><main><nav aria-label="Разделы">'+sections.map((s,i)=>'<button data-section="'+esc(s)+'" aria-pressed="'+(i===0)+'">'+esc(s)+'</button>').join('')+'</nav><div class="grid">'+cards+'</div></main><script>for(const b of document.querySelectorAll("nav button"))b.onclick=()=>{for(const t of document.querySelectorAll("nav button"))t.setAttribute("aria-pressed",String(t===b));for(const a of document.querySelectorAll("article"))a.hidden=b.dataset.section!=="Все"&&a.dataset.section!==b.dataset.section};</script></html>';
await fs.writeFile(join(dirname(resolve(outFile)),'Scientific04-Visual-Gallery.html'),standalone);
console.log('DEMO HTML',Buffer.byteLength(html),'bytes; gallery models',ready,'blank',count-ready,'namespace',prefix);
