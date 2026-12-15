// Diagnostic HTML changes only the two global page caps, never production sources in Git.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const files=[
 ['src/core/work-layout.js','if(physical.length>100)throw Error','if(physical.length>10000)throw Error'],
 ['demos/ink-bank/publisher.js','if(++outputCount>100)throw Error','if(++outputCount>10000)throw Error']
];
const original=files.map(([p])=>readFileSync(p,'utf8'));
try{
 for(let i=0;i<files.length;i++){const [p,a,b]=files[i];if(original[i].split(a).length!==2)throw Error('Unexpected limit '+p);writeFileSync(p,original[i].replace(a,b));}
 execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit',env:{...process.env,QO_STORAGE_INTEGRATION_BUILD:'1'}});
 copyFileSync('Quantum-Office-Storage-Integration.html','pdf-scale-diagnostic.html');
}finally{for(let i=0;i<files.length;i++)writeFileSync(files[i][0],original[i]);}
execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit',env:{...process.env,QO_STORAGE_INTEGRATION_BUILD:'1'}});
