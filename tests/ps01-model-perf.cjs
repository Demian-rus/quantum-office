/* Identical 100-layer workload on DI05/v1 versus Photo Studio/v2. No live user data. */
const {fs,path,assert,source,out,hash,launch,fresh,waitPaint,goPhoto,procMetrics}=require('./ps01-qa-harness.cjs');
const os=require('node:os'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto'),mode=process.env.QO_PS_PERF_V2==='1';
async function memory(browser,p){
 const s=await p.context().newCDPSession(p);await s.send('HeapProfiler.collectGarbage');await s.detach();
 const js=await procMetrics(p),cdp=await browser.newBrowserCDPSession();const m=await cdp.send('SystemInfo.getProcessInfo');await cdp.detach();
 let privateMiB=null;if(process.platform==='win32'){const ids=[...new Set(m.processInfo.map(x=>Number(x.id)).filter(i=>Number.isSafeInteger(i)&&i>0))];
   const bytes=Number(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue |Measure-Object -Property PrivateMemorySize64 -Sum).Sum'],{encoding:'utf8',windowsHide:true}).trim());if(bytes>0)privateMiB=Math.round(bytes/1048576);}
 return {jsHeapMiB:+(js.JSHeapUsedSize/1048576).toFixed(2),browserPrivateMiB:privateMiB,dom:js.Nodes};
}
async function run(){
 fs.mkdirSync(out,{recursive:true});const b=await launch(),runs=[];try{
  for(let k=0;k<3;k++){
   const {ctx,p,errors,network}=await fresh(b);await goPhoto(p);
   const idle=await memory(b,p);
   const result=await p.evaluate(async version2=>{
    const pix=document.createElement('canvas');pix.width=160;pix.height=120;const g=pix.getContext('2d'),grad=g.createLinearGradient(0,0,160,120);grad.addColorStop(0,'#00675b');grad.addColorStop(.55,'#ffb869');grad.addColorStop(1,'#24365c');g.fillStyle=grad;g.fillRect(0,0,160,120);g.fillStyle='#efe5ba';g.beginPath();g.arc(60,40,22,0,Math.PI*2);g.fill();const src=pix.toDataURL();
    const tools=['rect','ellipse','line','brush','text','image','triangle'],strokes=Array.from({length:100},(_,i)=>{
     const x=18+100*(i%10),y=18+54*Math.floor(i/10),tool=tools[i%tools.length],o={id:'layer-'+i,tool,color:i%2?'#116655':'#cc6944',size:3,points:[[x,y],[x+42,y+28]]};
     if(tool==='brush')o.points=Array.from({length:20},(_,j)=>[x+j*2,y+14+9*Math.sin(j/3)]);if(tool==='text')Object.assign(o,{text:'Ёж № '+i,size:15,points:[[x,y]]});if(tool==='image')Object.assign(o,{src,w:55,h:34,points:[[x,y]]});return o;});
    const v1={version:1,name:'100 mixed',width:1080,height:640,bg:'#fafafa',imageSrc:'',strokes},packed=version2?psPackProject(psCreateDocument(v1,v1.name)):v1;
    const source=new File([JSON.stringify(packed)],'mixed.qstudio',{type:'application/json'}),paint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),drain=()=>version2?psQueue:Promise.resolve();
    const start=performance.now();await qoPhotoFileLoad(source);await drain();await paint();const openMs=performance.now()-start;
    const x0=qoPhotoStrokes[0].points[0][0];qoPhotoSetSelection(['layer-0']);const samples=[];for(let i=0;i<15;i++){
     const a=performance.now();qoPhotoSnapshot();qoPhotoMove(qoPhotoStrokes[0],1,0);qoPhotoRefresh();const sync=performance.now();const both=await Promise.all([paint().then(()=>performance.now()-a),drain().then(()=>performance.now()-a)]);samples.push({sync:sync-a,paint:both[0],saved:both[1]});
    }
    const before=qoPhotoStrokes[0].points[0][0];qoPhotoStep(false);const after=qoPhotoStrokes[0].points[0][0];qoPhotoStep(true);await drain();await paint();return {size:source.size,openMs,sourceOriginals:version2?Object.keys(packed.resources).length:strokes.filter(o=>o.tool==='image').length,layers:qoPhotoStrokes.length,tools:[...new Set(qoPhotoStrokes.map(o=>o.tool))],samples,undoOK:x0+15===before&&after===before-1&&qoPhotoStrokes[0].points[0][0]===before,saved:qoPhotoDraftSaved};
   },mode);const loaded=await memory(b,p);assert.equal(result.layers,100);assert.equal(result.tools.length,7);assert(result.undoOK);assert(result.saved);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);runs.push({idle,loaded,...result});await ctx.close();
  }
  const n=type=>runs.flatMap(r=>r.samples.map(x=>x[type])).sort((a,b)=>a-b),med=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)],quant=(a,q)=>+a[Math.floor((a.length-1)*q)].toFixed(1),quick={medianOpenMs:quant(runs.map(r=>r.openMs).sort((a,b)=>a-b),.5),syncMedian:quant(n('sync'),.5),syncP95:quant(n('sync'),.95),paintMedian:quant(n('paint'),.5),paintP95:quant(n('paint'),.95),commitMedian:quant(n('saved'),.5),commitP95:quant(n('saved'),.95),heapIdle:med(runs.map(r=>r.idle.jsHeapMiB)),heapEdited:med(runs.map(r=>r.loaded.jsHeapMiB)),privateIdle:med(runs.map(r=>r.idle.browserPrivateMiB)),privateEdited:med(runs.map(r=>r.loaded.browserPrivateMiB))};
  const data={label:mode?'photo-v2':'DI05-v1',sha256:hash(fs.readFileSync(source)),browser:b.version(),hardware:os.cpus()[0].model,logicalThreads:os.cpus().length,ramGiB:Math.round(os.totalmem()/1073741824),method:'3 clean Chromium contexts, 15 normal model edits each, workload 100 mixed layers and one repeated synthetic raster; complete snapshot+move+refresh path, including real persist. Paint = two rAF; JS heap after GC; private memory uses only this isolated browser process tree, not owner browsers. No simultaneous-run timing guarantee. Headless measurements, not hardware-pen latency.',quick,runs};fs.writeFileSync(path.join(out,'model-perf100.json'),JSON.stringify(data,null,2));console.log(JSON.stringify({version:data.label,sha:data.sha256,quick}));
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});