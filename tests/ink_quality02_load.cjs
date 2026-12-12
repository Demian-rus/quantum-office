/* 3 distinct full-size 4K PNGs; browser process RSS and serialized native adapter payload. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch();
 let interval;const samples=[];
 const rss=()=>{try{return execFileSync('ps',['-eo','pid,ppid,rss,args'],{encoding:'utf8'}).split('\n').filter(l=>/\/(?:chrome|headless_shell|chrome-headless-shell)(?: |$)/.test(l)).reduce((n,l)=>n+Number(l.trim().split(/\s+/)[2]||0),0)*1024;}catch{return null;}};
 try{
  const p=await browser.newPage({viewport:{width:1450,height:1000}});await p.goto('http://127.0.0.1:'+server.address().port);
  const cdp=await p.context().newCDPSession(p);await cdp.send('Performance.enable');
  let phase='baseline';interval=setInterval(()=>samples.push({phase,rss:rss()}),500);
  const snap=async label=>{const m=await cdp.send('Performance.getMetrics');samples.push({phase:label,rss:rss(),jsHeap:m.metrics.find(m=>m.name==='JSHeapUsedSize')?.value});};
  await snap('baseline');
  const result=await p.evaluate(async()=>{
   await qwBankRepository.open();const t=qwTask('short');t.prompt='4K synthetic benchmark';const row=await qwBankRepository.createTask({id:'load4k',subject:'physics',task:t});
   const timings={},now=()=>performance.now();let start=now();
   const entries=[];
   for(let j=0;j<3;j++){
    const c=document.createElement('canvas');c.width=3840;c.height=2160;
    const x=c.getContext('2d'),noise=x.createImageData(3840,540);let seed=1234567+j*1723;
    for(let i=0;i<noise.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise.data[i]=seed>>>24;noise.data[i+1]=seed>>>16;noise.data[i+2]=seed>>>8;noise.data[i+3]=255;}
    x.fillStyle=['#ffffff','#dbeafe','#fef3c7'][j];x.fillRect(0,0,c.width,c.height);x.putImageData(noise,0,j*540);x.fillStyle='#111111';x.font='80px sans-serif';x.fillText('4K '+j,100,1800);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));const e=await inkStageRasterResource(blob);
    if(e.ref.width!==3840||e.ref.height!==2160)throw Error('4K size changed');entries.push(e);c.width=c.height=1;
   }
   timings.stageMs=now()-start;
   const source=InkContract.condition(t),layout=[{markup:'',boxes:[],lines:[],cssHash:'a'.repeat(64)}];
   const session=await qwBankRepository.readInk(row.id);
   const objects=entries.map((e,i)=>({id:'image-'+i,tool:'image',resource:e.ref,x:10,y:15+i*70,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}));
   const model={version:3,pages:[{id:'p',grid:true,strokes:objects}]};
   // Use actual publisher layout from the host rather than a synthetic attachment.
   await qwOpenInk({id:row.id});const frame=document.querySelector('.qw-ink-dialog iframe');
   await new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(frame.contentDocument?.querySelector('#publication')?.contentDocument?.querySelector('.ink-layer')){clearInterval(timer);resolve();}else if(++n>300){clearInterval(timer);reject(Error('Ink open timeout'));}},50);});
   const proof=await frame.contentWindow.InkPublisher.prepared(source);
   const record=await InkContract.attachment({bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation},1,source,proof.layout,model);
   QuantumOfficeInkHost.close();
   start=now();await qwBankRepository.saveInk(record,session.task.revision,null,entries);timings.saveMs=now()-start;
   start=now();const loaded=await qwBankRepository.readInk(row.id);timings.readMs=now()-start;
   if(loaded.resources.length!==3||loaded.ink.sha256!==record.sha256)throw Error('read mismatch');
   // Exercise the real SQLite adapter up to the Tauri invoke boundary. Transport
   // is deliberately simulated by serialization, not claimed as WebView2 IPC.
   const old=globalThis.__TAURI__;let wireBytes=0,wireMs=0;
   globalThis.__TAURI__={core:{invoke:async(command,args)=>{
    if(args.operation==='open')return {storage:'SQLite'};
    if(command!=='bank_command'||args.operation!=='ink_save')throw Error('unexpected IPC');
    const begin=now(),serialized=JSON.stringify(args),decoded=JSON.parse(serialized);
    wireBytes=new TextEncoder().encode(serialized).length;wireMs=now()-begin;
    if(decoded.payload.resources.length!==3||decoded.payload.sha256!==record.sha256)throw Error('IPC payload mismatch');
    return 2;
   }}};
   try{const native=new SQLiteBankRepository();start=now();await native.saveInk(record,session.task.revision,null,entries);timings.adapterMs=now()-start;}finally{globalThis.__TAURI__=old;}
   start=now();const archive=await qwBankRepository.createVerifiedBackup();timings.backupMs=now()-start;
   const target=new BankRepository({dbName:'load4k-restore',normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   start=now();const plan=await target.inspectRestore(archive);await target.restoreVerifiedBackup({token:plan.token,mode:'empty'});timings.restoreMs=now()-start;
   const restored=await target.readInk(row.id);if(restored.ink.sha256!==record.sha256||restored.resources.length!==3)throw Error('restore mismatch');await target.close();
   return {resources:entries.map(e=>({width:e.ref.width,height:e.ref.height,bytes:e.ref.size,sha256:e.ref.sha256})),timings,wireBytes,wireMs,archiveBytes:archive.manifest.bytes};
  });
  phase='complete';await snap('complete');
  result.memory={samples,peakBrowserRssBytes:Math.max(...samples.map(s=>s.rss||0)),baselineRssBytes:samples[0].rss};
  assert.equal(result.resources.length,3);assert.ok(result.resources.every(r=>r.bytes>4_500_000));
  await fs.mkdir('evidence/ink-quality02',{recursive:true});await fs.writeFile('evidence/ink-quality02/load.json',JSON.stringify(result,null,2));console.log('PASS 4K browser and serialized adapter payload',JSON.stringify({...result,memory:{peakBrowserRssBytes:result.memory.peakBrowserRssBytes,baselineRssBytes:result.memory.baselineRssBytes}}));
 }finally{clearInterval(interval);await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
