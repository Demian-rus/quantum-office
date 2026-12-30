/* Build a separate, isolated demonstration HTML from the tested normal artifact.
 * No demo archive or storage shim enters a normal/native build. */
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
const [baseFile,archiveFile,outFile]=process.argv.slice(2);
if(!baseFile||!archiveFile||!outFile)throw Error('Usage: build-scientific02-demo.mjs normal.html demo.qbackup output.html');
let html=await fs.readFile(resolve(baseFile),'utf8');const archive=JSON.parse(await fs.readFile(resolve(archiveFile),'utf8'));
if(archive.records?.length!==24||archive.records.filter(r=>r.inkGeneration).length!==12)throw Error('Expected verified synthetic demo of 24 tasks and 12 solutions');
const prefix='qo-scientific02-demo-v1:';
const scope=String.raw`
// Separate names for every storage primitive, not merely a different bank file.
const qoDemoPrefix='qo-scientific02-demo-v1:';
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
 .replace('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-scientific02-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!first)throw Error('Normal bundle missing inline Ink');
const ink=JSON.parse(first[1]);const inkScoped=isolate(ink).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Normal classic script not found');
let bundle=html.slice(start+8,end);bundle=bundle.replace(first[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
bundle=isolate(bundle); // The inserted scope inside the encoded iframe must retain raw references.
const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const launch=String.raw`
(async()=>{
 const host=document.createElement('aside');host.id='qo-demo-launcher';host.setAttribute('aria-label','Изолированный демонстрационный банк');
 host.style.cssText='position:fixed;right:24px;bottom:22px;z-index:7000;display:grid;gap:7px;max-width:min(360px,calc(100vw - 48px));padding:15px 18px;border:1px solid #93b3ae;background:#f3faf7;color:#193e37;box-shadow:0 12px 35px #0f292a33;border-radius:12px;font:14px/1.35 system-ui';
 const label=document.createElement('strong');label.textContent='SCIENTIFIC WORKSPACE 02 · ДЕМО';
 const msg=document.createElement('span');msg.setAttribute('role','status');msg.textContent='Проверяем демонстрационные материалы…';
 const button=document.createElement('button');button.id='qo-demo-open-bank';button.type='button';button.textContent='Демонстрационный банк: 24 задания';button.disabled=true;
 button.style.cssText='background:#176c60;color:white;border:0;border-radius:7px;padding:10px 12px;font:600 14px system-ui;cursor:pointer';button.onclick=()=>route('bank');
 host.append(label,msg,button);document.body.append(host);
 let raf=0;const visibility=()=>{host.hidden=page!=='home';host.style.display=host.hidden?'none':'grid';};new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(visibility);}).observe(document.querySelector('#app'),{childList:true,subtree:true});visibility();
 try{
  if(qoNativeDesktop)throw Error('Демо нельзя открывать из установленной программы');
  await qwBankRepository.open();
  const db=qwBankRepository._db();if(!db.name.startsWith(qoDemoPrefix))throw Error('Изоляция демонстрационной базы не подтверждена');
  const marker=await qwBankRepository._meta('scientific02-demo-seeded'),stats=await qwBankRepository.getStatistics();
  if(!marker&&!stats.count){
   const checked=await qwBankRepository.inspectRestore(QO_DEMO_ARCHIVE);
   if(checked.count!==24)throw Error('Повреждён демонстрационный архив');
   try{await qwBankRepository.restoreVerifiedBackup({token:checked.token,mode:'empty'});}catch(e){if(!(await qwBankRepository.getStatistics()).count)throw e;}
  }
  if(!marker)await bankTransaction(db,'meta','readwrite',(tx,set)=>{tx.objectStore('meta').put({key:'scientific02-demo-seeded',value:true});set(true);});
  const count=(await qwBankRepository.getStatistics()).count;msg.textContent='Отдельная база; исходно 24 задания и 12 редактируемых решений. Реальный банк не используется.';button.textContent='Демонстрационный банк: '+count+' заданий';button.disabled=false;
  document.documentElement.dataset.qoDemoReady='true';if(page==='bank')await qwBank();
 }catch(e){msg.textContent='Демонстрационный банк не открыт: '+e.message;document.documentElement.dataset.qoDemoReady='error';console.error(e);}
})();
`;
const safe=js=>js.replace(/<\/script/gi,'<\\/script');
html=html.slice(0,start)+ '<script>'+safe(scope+'\n'+bundle+'\nconst QO_DEMO_ARCHIVE='+JSON.stringify(archive)+';\n'+launch)+html.slice(end);
html=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-scientific-demo" content="true"><meta name="quantum-office-build"').replace(/<title>[^<]*<\/title>/,'<title>Quantum Office 0.4.19 · SCIENTIFIC WORKSPACE 02 — Демонстрация</title>');
await fs.writeFile(resolve(outFile),html);console.log('Demo HTML',Buffer.byteLength(html),'bytes; isolated namespace',prefix);
