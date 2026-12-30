// Make two local, standalone walkthroughs using the real offline application, not a screenshot or HTML mock.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const digest=s=>createHash('sha256').update(s).digest('hex');
export const diagnostic={format:'quantum-diagnostic',version:1,title:'Проекции вектора',subject:'physics',grade:'9',purpose:'diagnostic',description:'Цель: отличить знак проекции от её модуля.',sections:[
 {id:'sec-axes',title:'Оси и знаки',questions:[{id:'q-dir',type:'single',prompt:'Вектор направлен влево. Каков знак его проекции на ось x, направленную вправо?',choices:[{text:'Отрицательный',correct:true},{text:'Положительный',correct:false},{text:'Нулевой',correct:false}],points:1,answer:'Отрицательный.'},{id:'q-cos',type:'numeric',prompt:'Сила 10 Н образует угол 60° с положительной осью x. Найдите её проекцию на x (в Н).',answer:'Fₓ = 10·cos(60°) = 5 Н.',numericAnswer:'5',tolerance:'0.01',points:2,criteria:'1 балл за выбор оси, 1 балл за результат.',hint:'От какой полуоси отложен угол?'}]},
 {id:'sec-transfer',title:'Перенос способа',questions:[{id:'q-direction',type:'question',prompt:'Почему у вектора во второй четверти отрицательная проекция на x и положительная на y?',answer:'Конец вектора расположен слева и выше его начала.',points:2},{id:'q-route',type:'practice',prompt:'Постройте вектор с компонентами (5; 3) и покажите обе проекции.',answer:'Пять единиц вправо, три вверх.',points:3}]}],students:[],history:[],display:{mode:'focus',activeId:'q-cos'}};
const details={
 diagnostics:{name:'Конструктор диагностики',guide:['В дереве выберите «Оси и знаки» → задачу о силе 10 Н.','Измените вопрос или эталон. В инспекторе измените балл: соседние задания должны остаться прежними.','Найдите «вектор», откройте предпросмотр и вернитесь к редактированию. Сохраните отдельный QDIAG, если хотите оставить пример.']},
 studio:{name:'Научная Studio',guide:['Найдите слой вектора (5; 3). На рисунке пять единиц по x, три по y.','В группе научных инструментов введите компоненты (−180; +90) px и постройте вектор с проекциями.','В слоях проверьте построение, отмените и повторите действие. QSTUDIO сохраняет редактируемые объекты; PNG сохраняет изображение.']}};
const jsValue=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function memoryBootstrap(){
 const make=()=>{const m=new Map();return {get length(){return m.size;},key:i=>Array.from(m.keys())[i]??null,getItem:k=>m.get(String(k))??null,setItem:(k,v)=>m.set(String(k),String(v)),removeItem:k=>m.delete(String(k)),clear:()=>m.clear()};};
 // This iframe has an opaque origin: IndexedDB/owner data stay inaccessible. This map never touches disk.
 for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{configurable:true,value:make()});
}
export function activate(kind,sample){
 try{
 if(kind==='diagnostics'){
  qoWriter={...qoWriter,diagnostic:sample,diagnosticMode:'builder'};qdMode='builder';route('diagnostics');if(typeof qdDeskSelect==='function')qdDeskSelect('q-cos');
  if(qdWorkingDoc().title!==sample.title||!document.querySelector('[data-workspace="diagnostics"]'))throw Error('Не удалось открыть синтетическую диагностику');
 }else{
  route('photo');qoPhotoApplyState(validateStudioProject(sample));qoPhotoSidebar=document.querySelector('[data-panel="science"],[data-kind="components"],[data-action="photo-science"]')?'science':'layers';qoPhotoLeftOpen=true;qoPhotoRightOpen=innerWidth>1100;render();requestAnimationFrame(qoPhotoFit);
  if(!document.getElementById('qo-photo-canvas')||qoPhotoState().strokes.length!==sample.strokes.length)throw Error('Не удалось открыть иллюстрацию');
 }
 parent.postMessage({tag:'qd02-demo',state:'ready'},'*');
 }catch(e){parent.postMessage({tag:'qd02-demo',state:'failed',message:String(e.message||e)},'*');}
}
export function makeDemo(kind,html,sample){
 const info=details[kind];if(!info||!sample||!html.includes('</head>')||!html.includes('</body>')||!html.includes('quantum-office-version')||!html.includes('function route('))throw Error('Требуется полная проверенная автономная сборка Quantum Office.');
 const boot='<script>('+memoryBootstrap.toString()+')()</script>',run='<script>('+activate.toString()+')('+jsValue(kind)+','+jsValue(sample)+')</script>';
 const frame=html.replace('</head>',()=>boot+'</head>').replace(/<\/body>(?![\s\S]*<\/body>)/i,()=>run+'</body>');
 const encoded=Buffer.from(frame,'utf8').toString('base64');
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Quantum · '+info.name+'</title><style>*{box-sizing:border-box}body{margin:0;display:grid;grid-template-rows:auto minmax(0,1fr);height:100vh;height:100dvh;font:14px/1.45 system-ui,sans-serif;background:Canvas;color:CanvasText}header{padding:7px 12px;border-bottom:1px solid GrayText;display:flex;align-items:baseline;gap:6px 12px;flex-wrap:wrap}strong{font-size:14px}small{font-size:12px}details{position:relative}summary,button{cursor:pointer}details ol{position:absolute;z-index:2;min-width:min(310px,80vw);max-width:390px;padding:12px 12px 12px 32px;inset:auto auto auto 0;background:Canvas;color:CanvasText;border:1px solid GrayText}li+li{margin-top:5px}button{font:inherit;color:inherit;background:Canvas;border:1px solid GrayText;border-radius:4px;padding:2px 8px}iframe{width:100%;height:100%;border:0}button:focus-visible,summary:focus-visible{outline:2px solid Highlight}#progress{font-size:12px;margin-left:auto}</style></head><body><header><strong>Quantum · '+info.name+'</strong><small>Учебная копия: правки только в памяти вкладки.</small><details><summary>Что попробовать</summary><ol>'+info.guide.map(s=>'<li>'+s+'</li>').join('')+'</ol></details><button type="button" id="restart">Начать заново</button><span id="progress" role="status">Открываем пример…</span></header><iframe title="'+info.name+' — реальный редактор" sandbox="allow-scripts allow-downloads allow-modals"></iframe><script type="application/octet-stream" id="payload">'+encoded+'</script><script>const f=document.querySelector("iframe"),state=document.getElementById("progress"),bytes=Uint8Array.from(atob(document.getElementById("payload").textContent),c=>c.charCodeAt(0)),src=new TextDecoder().decode(bytes);function openDemo(){state.textContent="Открываем пример…";f.srcdoc=src}addEventListener("message",e=>{if(e.source!==f.contentWindow||e.data?.tag!=="qd02-demo")return;state.textContent=e.data.state==="ready"?"Пример открыт":"Не удалось открыть: "+(e.data.message||"ошибка редактора")});document.getElementById("restart").onclick=()=>{if(confirm("Сбросить изменения в этом учебном примере?"))openDemo()};openDemo();</script></body></html>';
}
export function generate(htmlPath,output,projectPath=join(root,'content/author-kit/examples/vector-projections.qstudio')){
 const html=readFileSync(htmlPath,'utf8'),studio=JSON.parse(readFileSync(projectPath,'utf8')),records={};mkdirSync(output,{recursive:true});
 for(const name of Object.keys(details)){const file='Quantum-'+(name==='studio'?'Studio':'Diagnostics')+'-demo.html',p=join(output,file);if(existsSync(p))throw Error('Укажите отдельный выходной каталог без старых демонстраций: '+p);const demo=makeDemo(name,html,name==='studio'?studio:diagnostic);writeFileSync(p,demo,{flag:'wx'});records[file]={bytes:Buffer.byteLength(demo),sha256:digest(demo)};}
 return {source:htmlPath,sourceSha256:digest(html),documents:records,evidence:'Standalone demos generated from executable HTML; not browser screenshots or Windows acceptance.'};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){const p=resolve(process.argv[2]||join(root,'dist/index.html')),out=resolve(process.argv[3]||join(root,'evidence/design02-demos'));console.log(JSON.stringify(generate(p,out,process.argv[4]&&resolve(process.argv[4])),null,2));}
