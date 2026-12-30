import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import '../src/vendor/jszip.min.js';
export async function qoPrepareStandalone(root,commit,out){
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Use a full Git commit SHA');
 const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
 const html=readFileSync(join(root,'dist/index.html')),copy=readFileSync(join(root,'Quantum-Office.html')),zip=readFileSync(join(root,'Quantum-Office.zip'));
 if(!copy.equals(html))throw Error('Build outputs differ: dist/index.html and Quantum-Office.html');
 const embedded=html.subarray(0,2048).toString().match(/<meta name="quantum-office-version" content="([^"]+)">/)?.[1];
 if(embedded!==version)throw Error('Standalone version differs from package.json');
 const archive=await globalThis.JSZip.loadAsync(zip,{checkCRC32:true}),entry=archive.file('Quantum-Office.html');
 if(!entry||Object.keys(archive.files).length!==1||!(await entry.async('nodebuffer')).equals(html))throw Error('ZIP does not contain precisely the verified HTML');
 const files=Object.fromEntries([['Quantum-Office.html',html],['Quantum-Office.zip',zip]].map(([k,b])=>[k,{bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}]));
 const manifest={schema:1,sourceCommit:commit,version,files};mkdirSync(out,{recursive:true});for(const name of Object.keys(files))copyFileSync(join(root,name),join(out,name));
 writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');writeFileSync(join(out,'SHA256SUMS'),Object.entries(files).map(([k,v])=>v.sha256+'  '+k).join('\n')+'\n');return manifest;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const root=resolve(import.meta.dirname,'..');const actual=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 if(process.env.GITHUB_SHA&&actual!==process.env.GITHUB_SHA)throw Error('The checkout does not match the requested Actions SHA');
 const dirty=execFileSync('git',['status','--porcelain','--','src','src-tauri','demos','scripts','brand/qx/masters/qx-primary.svg','docs/licenses','docs/components.html','package.json','index.html'],{cwd:root,encoding:'utf8'}).trim();
 if(dirty)throw Error('Build inputs are not the clean checkout of '+actual);
 execFileSync(process.execPath,[join(root,'scripts/build.mjs')],{cwd:root,stdio:'inherit'});
 const m=await qoPrepareStandalone(root,actual,resolve(root,'dist-offline'));console.log('Verified Quantum Office '+m.version+' @ '+m.sourceCommit+': '+m.files['Quantum-Office.html'].sha256);
}
