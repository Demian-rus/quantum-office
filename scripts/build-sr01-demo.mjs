/* SR01 real, offline acceptance demo. The ordinary application remains untouched. */
import fs from 'node:fs/promises';
const [baseFile,backupFile,outFile,stage]=process.argv.slice(2);
if(stage!==undefined&&stage!=='SR01.1')throw Error('Unknown DEMO stage');
if(!baseFile||!backupFile||!outFile)throw Error('Usage: build-sr01-demo.mjs ordinary.html synthetic.qbackup output.html');
let html=await fs.readFile(baseFile,'utf8');
const backup=await fs.readFile(backupFile,'utf8');
const parsed=JSON.parse(backup);
if(parsed.format!=='quantum-office-backup-v3'||!parsed.bank||!parsed.office)throw Error('Expected verified synthetic QBACKUP v3');
const book=JSON.parse(await fs.readFile(new URL('../content/author-kit/examples/group.qbook',import.meta.url),'utf8'));
book.book.name='SR01 · Точность измерений';
book.book.id='sr01-precision-example';
book.book.sheets[0].name='Измерения';
book.book.sheets[0].cells={
 A1:{value:'Повторов',style:{}},B1:{value:'Общее время, с',style:{}},C1:{value:'Среднее, с',style:{}},
 A2:{value:'4',style:{}},B2:{value:'8.1',style:{}},C2:{value:'=B2/A2',style:{}},
 A4:{value:'2.125',style:{}},B4:{value:'=13/4',style:{}},C4:{value:'8.1',style:{}},
 A6:{value:'Выделите C2: сумма и среднее = 2,025',style:{}}
};
const diag=await fs.readFile(new URL('../content/author-kit/examples/pendulum.qdiag',import.meta.url),'utf8');
const prior=await fs.readFile(new URL('./build-photo-studio04-demo.mjs',import.meta.url),'utf8');
const m=prior.match(/const scope=String.raw\x60([\s\S]*?)\x60;\r?\nconst isolate=([\s\S]*?);\r?\nconst first=/);
if(!m)throw Error('Missing established isolation template');
const scope=m[1].replace('const QO_PS_DEMO=true;', "if(globalThis.__TAURI__||globalThis.__TAURI_INTERNALS__||document.querySelector('meta[name=quantum-office-native]'))throw Error('SR01 DEMO runs only in a normal browser');")
.replaceAll('qo-photo-studio04-demo-v1','qo-sr01-demo-v1') +
'\nconst qoDemoRawSession=globalThis.sessionStorage;\nconst qoDemoSession=Object.freeze({getItem:k=>qoDemoRawSession.getItem(qoDemoPrefix+String(k)),setItem:(k,v)=>qoDemoRawSession.setItem(qoDemoPrefix+String(k),String(v)),removeItem:k=>qoDemoRawSession.removeItem(qoDemoPrefix+String(k)),get length(){return Array.from({length:qoDemoRawSession.length},(_,i)=>qoDemoRawSession.key(i)).filter(k=>k?.startsWith(qoDemoPrefix)).length;},key:i=>Array.from({length:qoDemoRawSession.length},(_,j)=>qoDemoRawSession.key(j)).filter(k=>k?.startsWith(qoDemoPrefix))[i]?.slice(qoDemoPrefix.length)??null,clear:()=>Array.from({length:qoDemoRawSession.length},(_,i)=>qoDemoRawSession.key(i)).filter(k=>k?.startsWith(qoDemoPrefix)).forEach(k=>qoDemoRawSession.removeItem(k))});\nconst sessionStorage=qoDemoSession;\n';
const isolate=code=>code.replaceAll('globalThis.localStorage','qoDemoStorage').replaceAll('window.localStorage','qoDemoStorage')
.replaceAll('globalThis.indexedDB','qoDemoIDB').replaceAll('window.indexedDB','qoDemoIDB')
.replaceAll('globalThis.sessionStorage','qoDemoSession').replaceAll('window.sessionStorage','qoDemoSession')
.replaceAll('globalThis.navigator?.locks','qoDemoLocks').replace(/(?<![\w.])navigator\.locks\b/g,'qoDemoLocks')
.replace("try{return globalThis[name]??null;}catch{return null;}","try{return name==='indexedDB'?qoDemoIDB:name==='localStorage'?qoDemoStorage:name==='sessionStorage'?qoDemoSession:globalThis[name]??null;}catch{return null;}")
.replaceAll('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-sr01-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!first)throw Error('Normal bundle missing inline Ink');
const inkScoped=isolate(JSON.parse(first[1])).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Missing ordinary script');
let bundle=isolate(html.slice(start+8,end));
const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!encoded)throw Error('Missing isolated Ink');
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const fixtures='const sr01DemoData='+JSON.stringify({backup,book:JSON.stringify(book),diag})+';\n';
const boot=await fs.readFile(new URL('./sr01-demo-runtime.js',import.meta.url),'utf8');
const safe=x=>x.replace(/<\/script/gi,'<\\/script');
html=html.slice(0,start)+'<script>'+safe(scope+'\n'+bundle+'\n'+fixtures+boot)+html.slice(end);
html=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-sr01-demo" content="true"><meta name="quantum-office-build"').replace(/<title>[^<]+<\/title>/,'<title>Quantum Office · SR01 DEMO</title>');
if(stage==='SR01.1')html=html.replaceAll('qo-sr01-demo-v1','qo-sr011-demo-v1').replaceAll('Quantum Office · SR01 DEMO','Quantum Office · SR01.1 DEMO').replaceAll('QUANTUM OFFICE / SR01','QUANTUM OFFICE / SR01.1').replace('quantum-office-sr01-demo','quantum-office-sr011-demo');
await fs.writeFile(outFile,html,'utf8');
console.log('SR01 DEMO',Buffer.byteLength(html),'bytes; synthetic only');
