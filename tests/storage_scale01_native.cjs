/* Actual WebView2 raw IPC; disposable runner only. No live bank access. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{execFileSync}=require('node:child_process');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||process.env.QO_STORAGE_SCALE_TEST!=='1')throw Error('Disposable native experiment only');
 const {browser,page}=await require('./task1664_cdp.cjs').connectNative('storage-scale01');
 const rss=()=>{try{return Number(execFileSync('powershell.exe',['-NoProfile','-Command','(Get-Process quantum-office,msedgewebview2 -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum'],{encoding:'utf8'}).trim())||0;}catch{return null;}};
 const samples=[];let interval;try{
  const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
  let phase='baseline';interval=setInterval(()=>samples.push({phase,rss:rss()}),750);samples.push({phase,rss:rss()});
  const result=await page.evaluate(async()=>{
   const invoke=globalThis.__TAURI__.core.invoke,call=(operation,payload={})=>invoke('scale_transport',{operation,payload}),chunk=256*1024;
   const assert=(test,msg)=>{if(!test)throw Error(msg);};
   const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
   async function digest(blob){return hex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));}
   function frame(token,offset,bytes){const out=new Uint8Array(24+bytes.byteLength);out.set(token.replaceAll('-','').match(/../g).map(x=>parseInt(x,16)));new DataView(out.buffer).setBigUint64(16,BigInt(offset),true);out.set(new Uint8Array(bytes),24);return out;}
   async function stage(blob,sha256,signal,progress){
    const t=await call('begin',{sha256,size:blob.size});if(t.existing)return {existing:true,bytes:0};
    try{for(let offset=0;offset<blob.size;offset+=chunk){
     signal?.throwIfAborted();const bytes=await blob.slice(offset,offset+chunk).arrayBuffer(),packet=frame(t.token,offset,bytes);
     const ack=await invoke('scale_chunk',packet);assert(ack===offset+bytes.byteLength,'Raw IPC ACK mismatch');progress?.(ack);
    }signal?.throwIfAborted();await call('finish',{token:t.token});return {existing:false,bytes:blob.size};
    }catch(error){await call('cancel',{token:t.token});throw error;}
   }
   await call('reset');const fixtures=[],timings={};let start=performance.now(),wireBytes=0;
   // Same shape and deterministic noise pattern as the existing 4K stress test.
   for(let j=0;j<3;j++){
    const c=document.createElement('canvas');c.width=3840;c.height=2160;
    const x=c.getContext('2d'),noise=x.createImageData(3840,720);let seed=1234567+j*1723;
    for(let i=0;i<noise.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[i]=seed>>>24;noise.data[i+1]=(seed>>>16)&255;noise.data[i+2]=(seed>>>8)&255;noise.data[i+3]=255;}
    x.fillStyle=['#ffffff','#dbeafe','#fef3c7'][j];x.fillRect(0,0,c.width,c.height);x.putImageData(noise,0,j*720);x.fillStyle='#111111';x.font='80px sans-serif';x.fillText('4K '+j,100,1800);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));c.width=c.height=1;
    assert(blob.size>4500000,'fixture too compressible');fixtures.push({blob,sha256:await digest(blob)});
   }
   timings.stageImagesAndHashMs=performance.now()-start;
   start=performance.now();for(const f of fixtures){const r=await stage(f.blob,f.sha256);wireBytes+=r.bytes+24*Math.ceil(r.bytes/chunk);}
   timings.uploadMs=performance.now()-start;
   const hashes=fixtures.map(f=>f.sha256),payload={id:'synthetic-draft',expected:null,manifest:{version:1,strokes:1},hashes};
   start=performance.now();const token=await call('commit',payload);timings.firstCommitMs=performance.now()-start;
   const first=await call('stats');assert(first.resources===3&&first.staged===0,'atomic commit');
   // A stroke edit sends only the manifest and references, no resource bytes.
   start=performance.now();const next={...payload,expected:token,manifest:{version:1,strokes:2}};
   const nextToken=await call('commit',next);timings.strokeCommitMs=performance.now()-start;
   const second=await call('stats');assert(second.receivedBytes===first.receivedBytes&&second.insertedBytes===first.insertedBytes&&second.revisions===2,'immutable resource reuse');
   for(const f of fixtures)assert((await call('begin',{sha256:f.sha256,size:f.blob.size})).existing,'dedup probe');
   try{await call('commit',next);throw Error('stale CAS accepted');}catch(e){assert(String(e).includes('SCALE_CONFLICT'),'CAS');}
   start=performance.now();let readBytes=0;
   for(const f of fixtures)for(let offset=0;offset<f.blob.size;offset+=chunk){
    const expected=new Uint8Array(await f.blob.slice(offset,offset+chunk).arrayBuffer());
    const raw=await invoke('scale_read_chunk',{sha256:f.sha256,offset,size:expected.length});
    assert(raw instanceof ArrayBuffer||ArrayBuffer.isView(raw),'Raw IPC response required');
    const actual=raw instanceof ArrayBuffer?new Uint8Array(raw):new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength);
    assert(actual.length===expected.length&&actual.every((v,i)=>v===expected[i]),'byte round-trip mismatch');readBytes+=actual.length;
   }
   timings.readAndCompareMs=performance.now()-start;
   const other=new Blob([new Uint8Array(chunk*2+1).fill(87)]),otherHash=await digest(other),controller=new AbortController();
   try{await stage(other,otherHash,controller.signal,()=>controller.abort());throw Error('abort accepted');}catch(e){assert(e.name==='AbortError','abort');}
   assert((await call('stats')).staged===0,'cancellation cleanup');
   const wrong=await call('begin',{sha256:'f'.repeat(64),size:3});await invoke('scale_chunk',frame(wrong.token,0,new Uint8Array([1,2,3]).buffer));
   try{await call('finish',{token:wrong.token});throw Error('corruption accepted');}catch(e){assert(String(e).includes('SCALE_CHECKSUM'),'checksum');}
   assert((await call('head',{id:payload.id})).token===nextToken,'last ACK remains');
   assert((await call('stats')).staged===0,'checksum cleanup');
   const final=await call('stats');await call('reset');
   return {rawIpc:true,resources:fixtures.map(f=>({sha256:f.sha256,bytes:f.blob.size})),wireBytes,readBytes,first,second,final,timings,strokeManifestBytes:new TextEncoder().encode(JSON.stringify(next)).length,cas:true,cancel:true,corruption:true};
  });
  phase='complete';samples.push({phase,rss:rss()});const m=await cdp.send('Performance.getMetrics');
  result.memory={samples,peakRssBytes:Math.max(...samples.map(s=>s.rss||0)),baselineRssBytes:samples[0].rss,jsHeapBytes:m.metrics.find(m=>m.name==='JSHeapUsedSize')?.value};
  await fs.mkdir('evidence/storage-scale01',{recursive:true});await fs.writeFile('evidence/storage-scale01/native-transport.json',JSON.stringify(result,null,2));
  console.log('PASS STORAGE-SCALE-01 real raw WebView2 IPC',JSON.stringify({...result,memory:{peakRssBytes:result.memory.peakRssBytes,baselineRssBytes:result.memory.baselineRssBytes}}));
 }finally{clearInterval(interval);await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
