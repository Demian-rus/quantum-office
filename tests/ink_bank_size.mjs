// Run one document size per process so RSS high-water marks are independent.
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import '../src/core/ink/board-geometry.js';
import '../src/core/ink/ink.js';
import '../demos/ink-bank/contract.js';

if(!process.argv[2]){
  for(const pages of [10,50,100]){
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),String(pages)],{stdio:'inherit'});
    if(result.status!==0)process.exit(result.status??1);
  }
}else{
  const pages=Number(process.argv[2]),before=process.memoryUsage().rss,t=performance.now();
  const model={version:1,pages:[]};
  for(let page=0;page<pages;page++){
    const strokes=[];
    for(let i=0;i<40;i++){
      const points=Array.from({length:128},(_,j)=>[10+j*1.25,10+i*6+Math.round(Math.sin(j*.17+i)*2000)/1000]);
      strokes.push({id:'s'+page+'-'+i,tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:4,points});
    }
    model.pages.push({id:'p'+page,grid:false,strokes});
  }
  const record=await InkContract.attachment({bankId:'test',taskId:'motion',born:'2026-01-01'},1,{id:'motion',prompt:'test'},[{boxes:[],lines:[],cssHash:'0'.repeat(64),markup:'<section></section>'}],model);
  const bytes=Buffer.from(JSON.stringify(record)),packed=gzipSync(bytes);
  const restored=JSON.parse(bytes);await InkContract.verify(restored);
  // Render each sheet individually, as in the visual adapter. Report vector output separately.
  let vectorBytes=0;
  for(const p of restored.ink.pages)for(const stroke of p.strokes)vectorBytes+=Buffer.byteLength(QuantumInk.publishStroke(stroke));
  console.log(JSON.stringify({pages,points:pages*40*128,bytes:bytes.length,gzip:packed.length,svgBytes:vectorBytes,
    rssBaseMiB:Math.round(before/1048576),peakMiB:Math.round(process.resourceUsage().maxRSS/1024),
    ms:Math.round(performance.now()-t)}));
}
