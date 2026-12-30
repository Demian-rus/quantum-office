import {spawnSync} from 'node:child_process';
import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..');
if(!process.argv[2])throw Error('Provide output directory outside the worktree');
const out=resolve(process.argv[2]);
const directions=process.argv.slice(3).length?process.argv.slice(3):['creative','professional','editorial'];
for(const direction of directions){
 if(!['creative','professional','editorial'].includes(direction))throw Error('Invalid direction');
 const env={...process.env,QO_HOME_DIRECTION:direction,QO_ART_DIRECTION:''};
 const r=spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,env,stdio:'inherit'});if(r.status!==0)throw Error(`Build failed: ${direction}`);
 const dir=resolve(out,direction);mkdirSync(dir,{recursive:true});
 const files={};for(const name of ['Quantum-Office.html','Quantum-Office.zip']){
  const dest=resolve(dir,name);copyFileSync(resolve(root,name),dest);const content=readFileSync(dest);files[name]={size:content.length,sha256:createHash('sha256').update(content).digest('hex')};
 }
 const html=readFileSync(resolve(dir,'Quantum-Office.html'),'utf8');if(!html.includes(`data-qo-home-direction="${direction}"`)||html.includes('data-qo-art-direction='+'"'+direction+'"'))throw Error('Home direction not isolated');
 writeFileSync(resolve(dir,'manifest.json'),JSON.stringify({version:'0.4.19',homeDirection:direction,files},null,2)+'\n');
 console.log(direction,files['Quantum-Office.html'].sha256);
}