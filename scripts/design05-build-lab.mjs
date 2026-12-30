import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..');
if(!process.argv[2])throw Error('Usage: node scripts/design05-build-lab.mjs OUTPUT_DIRECTORY [variant...]');
const out=resolve(process.argv[2]);
const directions=process.argv.slice(3).length?process.argv.slice(3):['precision','editorial','professional'];
for(const direction of directions){
 if(!['precision','editorial','professional'].includes(direction))throw Error('Invalid direction '+direction);
 const dir=join(out,direction);mkdirSync(dir,{recursive:true});
 execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root,env:{...process.env,QO_ART_DIRECTION:direction},stdio:'inherit'});
 const files={};for(const file of ['Quantum-Office.html','Quantum-Office.zip']){
  const data=readFileSync(join(root,file));copyFileSync(join(root,file),join(dir,file));files[file]={bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
 }
 const html=readFileSync(join(dir,'Quantum-Office.html'),'utf8');
 if(!html.includes(`data-qo-art-direction="${direction}"`)||!html.includes('function design05HomeMarkup')||!html.includes('function design05PhotoInspectorMarkup')||!html.includes('function qoDesign05TeachingShelf'))throw Error('Missing DESIGN05 entry points');
 writeFileSync(join(dir,'manifest.json'),JSON.stringify({direction,files},null,2)+'\n');
}
