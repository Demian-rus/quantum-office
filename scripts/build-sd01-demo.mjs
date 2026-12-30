/* SD01 demo-only derivative of the accepted offline isolation contract. */
import fs from 'node:fs/promises';
import path from 'node:path';
const [baseFile,outFile]=process.argv.slice(2);
if(!baseFile||!outFile||path.resolve(baseFile)===path.resolve(outFile))throw Error('Usage: build-sd01-demo.mjs ordinary.html demo.html (distinct paths)');
let html=await fs.readFile(baseFile,'utf8');
if(html.slice(0,html.indexOf('</head>')).includes('<meta name="quantum-office-native"')||html.slice(0,html.indexOf('</head>')).includes('<meta name="quantum-office-sd01-demo"'))throw Error('Ordinary browser bundle required');
const prior=await fs.readFile(new URL('./build-photo-studio04-demo.mjs',import.meta.url),'utf8');
const m=prior.match(/const scope=String.raw\x60([\s\S]*?)\x60;\r?\nconst isolate=([\s\S]*?);\r?\nconst first=/);
if(!m)throw Error('Missing established isolation template');
const scope=m[1].replace('const QO_PS_DEMO=true;', "if(globalThis.__TAURI__||globalThis.__TAURI_INTERNALS__||document.querySelector('meta[name=quantum-office-native]'))throw Error('SD01 DEMO runs only in a browser');")
.replaceAll('qo-photo-studio04-demo-v1','qo-sd01-demo-v1') +
'\nconst qoDemoRawSession=globalThis.sessionStorage;\nconst qoDemoSession=Object.freeze({getItem:k=>qoDemoRawSession.getItem(qoDemoPrefix+String(k)),setItem:(k,v)=>qoDemoRawSession.setItem(qoDemoPrefix+String(k),String(v)),removeItem:k=>qoDemoRawSession.removeItem(qoDemoPrefix+String(k)),get length(){return Array.from({length:qoDemoRawSession.length},(_,i)=>qoDemoRawSession.key(i)).filter(k=>k?.startsWith(qoDemoPrefix)).length;},key:i=>Array.from({length:qoDemoRawSession.length},(_,j)=>qoDemoRawSession.key(j)).filter(k=>k?.startsWith(qoDemoPrefix))[i]?.slice(qoDemoPrefix.length)??null,clear:()=>Array.from({length:qoDemoRawSession.length},(_,i)=>qoDemoRawSession.key(i)).filter(k=>k?.startsWith(qoDemoPrefix)).forEach(k=>qoDemoRawSession.removeItem(k))});\nconst sessionStorage=qoDemoSession;\n';
const isolate=code=>code.replaceAll('globalThis.localStorage','qoDemoStorage').replaceAll('window.localStorage','qoDemoStorage')
.replaceAll('globalThis.indexedDB','qoDemoIDB').replaceAll('window.indexedDB','qoDemoIDB')
.replaceAll('globalThis.sessionStorage','qoDemoSession').replaceAll('window.sessionStorage','qoDemoSession')
.replaceAll('globalThis.navigator?.locks','qoDemoLocks').replace(/(?<![\w.])navigator\.locks\b/g,'qoDemoLocks')
.replace("try{return globalThis[name]??null;}catch{return null;}","try{return name==='indexedDB'?qoDemoIDB:name==='localStorage'?qoDemoStorage:name==='sessionStorage'?qoDemoSession:globalThis[name]??null;}catch{return null;}")
.replaceAll('return await navigator.storage.getDirectory();',"return await (await navigator.storage.getDirectory()).getDirectoryHandle('qo-sd01-demo-v1',{create:true});");
const first=html.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!first)throw Error('Normal bundle missing inline Ink');
const inkScoped=isolate(JSON.parse(first[1])).replace('</head>',()=>'<script>'+scope+'</script></head>');
const start=html.indexOf('<script>const QO_INK_EDITOR_HTML='),end=html.lastIndexOf('</script></body>');
if(start<0||end<0)throw Error('Missing ordinary script');
let bundle=isolate(html.slice(start+8,end));
const encoded=bundle.match(/const QO_INK_EDITOR_HTML=(.*?);\n/);
if(!encoded)throw Error('Missing isolated Ink');
bundle=bundle.replace(encoded[0],()=> 'const QO_INK_EDITOR_HTML='+JSON.stringify(inkScoped)+';\n');
const boot=await fs.readFile(new URL('./sd01-demo-runtime.js',import.meta.url),'utf8');
const safe=x=>x.replace(/<\/script/gi,'<\\/script');
html=html.slice(0,start)+'<script>'+safe(scope+'\n'+bundle+'\n'+boot)+html.slice(end);
html=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-sd01-demo" content="true"><meta name="quantum-office-build"').replace(/<title>[^<]+<\/title>/,'<title>Quantum Office · SD01 DEMO</title>');
await fs.writeFile(outFile,html,'utf8');
console.log('SD01 DEMO',Buffer.byteLength(html),'bytes; synthetic only');

