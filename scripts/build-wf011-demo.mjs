/* WF01.1 extension. Reuse the accepted WF01 offline bundle and its isolation logic
 * rather than running a second divergent copy of the native/browser build. */
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [base,backup,out]=process.argv.slice(2);
if(!base||!backup||!out)throw Error('Usage: build-wf011-demo.mjs ordinary.html synthetic.qbackup output.html');
if(path.resolve(base)===path.resolve(out))throw Error('Do not overwrite ordinary');
const temp=await fs.mkdtemp(path.join(path.dirname(path.resolve(out)),'.wf011-build-'));
const intermediate=path.join(temp,'isolated.html');
try{
 execFileSync(process.execPath,[fileURLToPath(new URL('./build-wf01-demo.mjs',import.meta.url)),base,backup,intermediate],{stdio:'pipe'});
 let html=(await fs.readFile(intermediate,'utf8')).replaceAll('qo-wf01-demo-v1','qo-wf011-demo-v1');
 const needle='</script></body>',end=html.lastIndexOf(needle);
 if(end<0||!html.includes("const qoDemoPrefix='qo-wf011-demo-v1:'"))throw Error('Unrecognized isolated document');
 const runtime=(await fs.readFile(new URL('./wf011-demo-runtime.js',import.meta.url),'utf8')).replace(/<\/script/gi,'<\\/script');
 html=html.slice(0,end)+'\n'+runtime+'\n'+html.slice(end);
 html=html.replace('name="quantum-office-wf01-demo"','name="quantum-office-wf011-demo"').replace('<title>Quantum Office · WF01 DEMO</title>','<title>Quantum Office · WF01.1 DEMO</title>');
 await fs.writeFile(out,html,'utf8');
 console.log('WF01.1 DEMO:',Buffer.byteLength(html),'bytes; offline, isolated');
}finally{await fs.rm(intermediate,{force:true});await fs.rmdir(temp);}
