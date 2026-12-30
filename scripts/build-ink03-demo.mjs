/* INK 03 standalone reviewer: ordinary bundle with isolated synthetic Bank only. */
import fs from 'node:fs/promises';
const [baseFile,archiveFile,outFile]=process.argv.slice(2);
if(!baseFile||!archiveFile||!outFile)throw Error('Usage: build-ink03-demo.mjs ordinary.html synthetic-backup.json output.html');
let html=await fs.readFile(baseFile,'utf8');
const archive=JSON.parse(await fs.readFile(archiveFile,'utf8'));
if(archive.count!==1||archive.records.length!==1||archive.records[0].id!=='ink01-synthetic-01498'||archive.records[0].bankNumber!==1498)throw Error('Expected only the synthetic #1498 fixture');
// Reuse the established scoped storage implementation; never use the installed application's DB.
const prior=await fs.readFile(new URL('./build-photo-studio04-demo.mjs',import.meta.url),'utf8');
const m=prior.match(/const scope=String.raw\x60([\s\S]*?)\x60;\r?\nconst isolate=([\s\S]*?);\r?\nconst first=/);if(!m)throw Error('No verified isolation template');
const scope=m[1].replace('const QO_PS_DEMO=true;','').replaceAll('qo-photo-studio04-demo-v1','qo-ink03-demo-v1');
const isolate=code=>code.replaceAll('globalThis.localStorage','qoDemoStorage').replaceAll('window.localStorage','qoDemoStorage').replaceAll('globalThis.indexedDB','qoDemoIDB').replaceAll('window.indexedDB','qoDemoIDB').replaceAll('globalThis.navigator?.locks','qoDemoLocks').replace(/(?<![\w.])navigator\.locks\b/g,'qoDemoLocks').replace("try{return globalThis[name]??null;}catch{return null;}","try{return name==='indexedDB'?qoDemoIDB:name==='localStorage'?qoDemoStorage:globalThis[name]??null;}catch{return null;}").replace('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-ink03-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!first)throw Error('Missing Ink bundle');
const inkScoped=isolate(JSON.parse(first[1])).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Missing ordinary bundle');
let bundle=isolate(html.slice(start+8,end));const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);if(!encoded)throw Error('Missing isolated Ink bundle');
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const launch=JSON.stringify(archive);
const boot=String.raw`
(async()=>{
 if(qoNativeDesktop)throw Error('DEMO is not an installed Office workspace');
 await qwBankRepository.open();
 if(!qwBankRepository._db().name.startsWith(qoDemoPrefix))throw Error('Storage isolation not established');
 if(!await qwBankRepository.getTask('ink01-synthetic-01498')){
  if((await qwBankRepository.getStatistics()).count)throw Error('Demo refuses to replace existing records');
  const verified=await qwBankRepository.inspectRestore(QO_INK03_DEMO_ARCHIVE);
  if(verified.count!==1)throw Error('Unexpected fixture count');
  await qwBankRepository.restoreVerifiedBackup({token:verified.token,mode:'empty'});
 }
 route('bank');
 await qwBankEdit('ink01-synthetic-01498',null,{},null,'comment');
 let f=null;
 for(let i=0;i<200;i++){
  const fr=document.querySelector('[data-bank-ink-mount] iframe,.qw-ink-dialog iframe');
  if(fr?.contentDocument?.querySelector('#publication')?.contentDocument?.querySelector('.ink-layer')){f=fr;break;}
  await new Promise(r=>setTimeout(r,40));
 }
 if(!f)throw Error('Ink did not open');
 const d=f.contentDocument,w=f.contentWindow,z=d.querySelector('#zoom');
 if(z){
  let o=[...z.options].find(x=>x.value==='1.47');
  if(!o){o=z.querySelector('[data-custom]')||new w.Option('147%','1.47');o.dataset.custom='';o.textContent='147%';o.value='1.47';if(!o.isConnected)z.add(o);}
  z.value='1.47';z.dispatchEvent(new w.Event('change',{bubbles:true}));
 }
 (d.querySelector('#ink01-favorite-0')||d.querySelector('#pen'))?.click();
 document.documentElement.dataset.qoDemoReady='true';
})().catch(error=>{document.documentElement.dataset.qoDemoReady='error';console.error(error);status(error.message,true);});
`;
const safe=x=>x.replace(/<\/script/gi,'<\\/script');
html=html.slice(0,start)+'<script>'+safe(scope+'\n'+bundle+'\nconst QO_INK03_DEMO_ARCHIVE='+launch+';\n'+boot)+html.slice(end);
html=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-ink03-demo" content="true"><meta name="quantum-office-build"').replace(/<title>[^<]+<\/title>/,'<title>Quantum Office - INK 03 DEMO</title>');
await fs.writeFile(outFile,html,'utf8');
console.log('INK03 DEMO',Buffer.byteLength(html),'bytes; synthetic only');
