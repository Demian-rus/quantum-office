/* PS04 standalone variant: identical ordinary bundle plus isolated storage and first route. */
import fs from 'node:fs/promises';
const [baseFile,outFile]=process.argv.slice(2);
if(!baseFile||!outFile)throw Error('Usage: build-photo-studio04-demo.mjs normal.html output.html');
let html=await fs.readFile(baseFile,'utf8');
const prefix='qo-photo-studio04-demo-v1:';
const scope=String.raw`
const QO_PS_DEMO=true;
const qoDemoPrefix='qo-photo-studio04-demo-v1:';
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
 .replace('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-photo-studio04-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);if(!first)throw Error('Normal bundle missing inline Ink');
const inkScoped=isolate(JSON.parse(first[1])).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Normal classic script not found');
let bundle=isolate(html.slice(start+8,end));const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const launch=String.raw`

let ps04DemoBusy=false;
async function ps04DemoScenario(number,{seed=false}={}){
 if(ps04DemoBusy)return;ps04DemoBusy=true;
 try{
  route('photo');
  if(seed){qoPsEnterEditor();psOpenPage(psTemplatePage('kitchen'),{mode:'new-project',name:'Физика на кухне'});qoPhotoHistory=[];qoPhotoRedo=[];render();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}
  if(number===0){psGalleryOpen=true;render();return;}
  if(number===1){psGalleryOpen=true;render();document.querySelector('[data-ps03-format="2"]')?.click();return;}
  qoPsEnterEditor();qoPhotoTool='select';
  if(number===3&&!qoPhotoStrokes.some(o=>o.tool==='text'&&/физика\s+на\s+кухне/i.test(o.text||''))){
   psGalleryOpen=true;render();await qoPsUseTemplate('kitchen');
   if(psGalleryOpen)return;
  }
  const compact=innerWidth<=1100;
  qoPhotoLeftOpen=true;qoPhotoRightOpen=!compact;
  qoPhotoSidebar=number===2?'elements':'text';
  if(number===3){
   const heading=qoPhotoStrokes.find(o=>o.tool==='text'&&/физика\s+на\s+кухне/i.test(o.text||''))||qoPhotoStrokes.filter(o=>o.tool==='text').sort((a,b)=>(b.size||0)-(a.size||0))[0];
   if(heading)qoPhotoSetSelection([heading.id]);
  }
  render();
  if(typeof ps02LeftOpen==='function')ps02LeftOpen(number===2?'elements':'text',number===2?undefined:'fonts');
  if(number===2)document.querySelector('[data-ps03-cat=fig]')?.click();
  if(!compact&&typeof ps02SetDock==='function')ps02SetDock('properties',{focus:false,open:true});
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));qoPhotoFit(true);
 }finally{ps04DemoBusy=false;}
}
function ps04DemoMenu(){
 if(page!=='photo')return;
 const host=document.querySelector('.ps-tools-row')||document.querySelector('.ps04-commands')||document.querySelector('.qo-office-toolbar')||document.querySelector('.ps04-home header')||document.querySelector('.qs-studio');
 if(!host||host.querySelector('#ps04-demo-menu'))return;
 const wrap=document.createElement('label');wrap.id='ps04-demo-menu';wrap.style.cssText='display:flex;align-items:center;gap:6px;max-width:180px;flex-shrink:0;font:inherit';
 const select=document.createElement('select');select.setAttribute('aria-label','Сценарии PS04');
 for(const [id,title] of [['','Сценарии PS04'],['0','Старт Фото'],['1','История 1080 × 1920'],['2','Элементы и фигуры'],['3','Текст и шрифты']]){const o=document.createElement('option');o.value=id;o.textContent=title;select.append(o);}
 select.value='';select.addEventListener('change',()=>{if(select.value!=='')void ps04DemoScenario(Number(select.value)).catch(e=>status(e.message,true));});wrap.append(select);host.append(wrap);
}
(async()=>{
 route('photo');const first=localStorage.getItem('ps04-demo-kitchen-seeded')!=='1';
 await ps04DemoScenario(0,{seed:first});
 if(first)localStorage.setItem('ps04-demo-kitchen-seeded','1');
 const observer=new MutationObserver(ps04DemoMenu);observer.observe(document.getElementById('app'),{childList:true,subtree:true});ps04DemoMenu();
 document.documentElement.dataset.qoDemoReady='true';
})().catch(error=>status(error.message,true));
`;
html=html.slice(0,start)+'<script>'+(scope+bundle+launch).replace(/<\/script/gi,'<\\/script')+html.slice(end);
html=html.replace(/<title>[^<]+<\/title>/,'<title>Quantum Office · PHOTO STUDIO 04 DEMO</title>');
await fs.writeFile(outFile,html,'utf8');console.log('PS04 DEMO',Buffer.byteLength(html), 'bytes, isolated');
