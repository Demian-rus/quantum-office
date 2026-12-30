/* PS02 standalone variant: identical ordinary bundle plus isolated storage and first route. */
import fs from 'node:fs/promises';
const [baseFile,outFile]=process.argv.slice(2);
if(!baseFile||!outFile)throw Error('Usage: build-photo-studio02-demo.mjs normal.html output.html');
let html=await fs.readFile(baseFile,'utf8');
const prefix='qo-photo-studio02-demo-v1:';
const scope=String.raw`
const QO_PS_DEMO=true;
const qoDemoPrefix='qo-photo-studio02-demo-v1:';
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
 .replace('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-photo-studio02-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);if(!first)throw Error('Normal bundle missing inline Ink');
const inkScoped=isolate(JSON.parse(first[1])).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Normal classic script not found');
let bundle=isolate(html.slice(start+8,end));const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const launch=String.raw`
let ps02DemoStateBusy=false;
async function ps02DemoScenario(number,{seed=false}={}){
 if(ps02DemoStateBusy)return;ps02DemoStateBusy=true;
 try{
  route('photo');qoPsEnterEditor();
  if(seed){psOpenPage(psTemplatePage('kitchen'),{mode:'new-project',name:'Физика на кухне'});qoPhotoHistory=[];qoPhotoRedo=[];}
  const compact=innerWidth<=1100;qoPhotoLeftOpen=!compact||number>=3;qoPhotoRightOpen=!compact||number===2;qoPhotoTool='select';
  qoPhotoSidebar=number===4?'text':number===2?'photos':'elements';
  const picture=qoPhotoStrokes.find(o=>o.tool==='image');
  qoPhotoSetSelection(number!==1&&picture?[picture.id]:[]);
  if(number===2&&typeof qoPhotoOpenSections!=='undefined')qoPhotoOpenSections.add('basic');
  if(typeof ps02SetDock==='function')ps02SetDock('properties',{focus:false,open:!compact||number===2});
  render();
  if(typeof ps02LeftOpen==='function'&&(!compact||number>=3))ps02LeftOpen(number===4?'text':number===2?'photos':'elements',number===4?'pairs':undefined);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(number===1)qoPhotoFit(true);else qoPhotoZoomTo(.35);
 }finally{ps02DemoStateBusy=false;}
}
function ps02DemoMenu(){
 if(page!=='photo'||!document.getElementById('qo-photo-canvas'))return;
 const host=document.querySelector('.ps-tools-row')||document.querySelector('.qs-studio');
 if(!host||host.querySelector('#ps02-demo-menu'))return;
 const wrap=document.createElement('label');wrap.id='ps02-demo-menu';wrap.style.cssText='display:flex;align-items:center;gap:6px;max-width:180px;flex-shrink:0;font:inherit';
 const select=document.createElement('select');select.setAttribute('aria-label','Сценарии PS02');
 for(const [id,title] of [['','Сценарии PS02'],['1','1 · Вписанный макет'],['2','2 · Фото и свет'],['3','3 · Элементы'],['4','4 · Текст и пары']]){const o=document.createElement('option');o.value=id;o.textContent=title;select.append(o);}
 select.value='';select.addEventListener('change',()=>{if(select.value)void ps02DemoScenario(Number(select.value)).catch(e=>status(e.message,true));});wrap.append(select);host.append(wrap);
}
(async()=>{
 route('photo');
 const first=localStorage.getItem('ps02-demo-kitchen-seeded')!=='1';
 if(first){await ps02DemoScenario(1,{seed:true});localStorage.setItem('ps02-demo-kitchen-seeded','1');}
 else {qoPsEnterEditor();qoPhotoSidebar='elements';render();}
 const observer=new MutationObserver(ps02DemoMenu);observer.observe(document.getElementById('app'),{childList:true,subtree:true});ps02DemoMenu();
 document.documentElement.dataset.qoDemoReady='true';
})().catch(error=>status(error.message,true));
`;
html=html.slice(0,start)+'<script>'+(scope+bundle+launch).replace(/<\/script/gi,'<\\/script')+html.slice(end);
html=html.replace(/<title>[^<]+<\/title>/,'<title>Quantum Office · PHOTO STUDIO 02 DEMO</title>');
await fs.writeFile(outFile,html,'utf8');console.log('PS02 DEMO',Buffer.byteLength(html), 'bytes, isolated');
