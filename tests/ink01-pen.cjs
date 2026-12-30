/* Actual standalone Bank -> Ink, real surface pointer path. Synthetic trajectories, no physical stylus/installed app. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const input=process.argv[2],out=process.argv[3],candidate=process.argv[4]!=='baseline';if(!input||!out)throw Error('Usage: ink01-pen.cjs HTML EVIDENCE baseline|candidate');
fs.mkdirSync(out,{recursive:true});
const sha=crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex');
const fixtures=[];
function trail(name,offset,control,{dt=8,step=.46,jitter=.14,fast=false,rate=1,coalesce=1,pointer='pen',missing=false,critical=[],straight=false}={}){
 let raw=[],length=0;
 for(let j=1;j<control.length;j++){
  const a=control[j-1],b=control[j],d=Math.hypot(b[0]-a[0],b[1]-a[1]);const N=Math.max(1,Math.ceil(d/step));
  for(let i=0;i<N;i++){const t=i/N,n=raw.length,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,noise=i&&jitter?jitter*((n%2)*2-1):0;raw.push({x:offset[0]+x+(b[1]-a[1])/d*noise,y:offset[1]+y-(b[0]-a[0])/d*noise,t:n*dt,p:missing?undefined:.42+.28*Math.sin(n*.27)});}
  length+=d;
 }
 const end=control.at(-1),n=raw.length;
 raw.push({x:offset[0]+end[0],y:offset[1]+end[1],t:n*dt,p:missing?undefined:.47});
 fixtures.push({name,raw,coalesce,pointer,reference:control.map(([x,y])=>[x+offset[0],y+offset[1]]),critical:critical.map(i=>control[i].map((x,j)=>x+offset[j])),straight});
}
trail('Точка',[25,45],[[0,0]],{jitter:0});
trail('Короткий минус',[45,45],[[0,0],[.19,0]],{jitter:0,step:.12});
trail('Кратка й',[58,45],[[0,0],[.7,1.3],[1.7,1.7],[2.5,0]],{critical:[1,2],step:.2,jitter:.03});
trail('1',[78,42],[[0,1.5],[1.8,0],[1.8,7]],{critical:[1],step:.4,jitter:.06});
trail('2',[96,42],[[0,1],[1.2,0],[3.1,.2],[3.5,2],[0,6.6],[3.8,6.6]],{critical:[4],step:.32,jitter:.07});
trail('8',[119,43],[[2.2,0],[0,1],[.5,2.4],[2.9,3.8],[3.6,5.4],[1.7,6.4],[0,5.3],[.6,3.8],[3,2],[3.6,.6],[2.2,0]],{step:.27,jitter:.06});
trail('Дробь',[25,68],[[0,0],[22,0]],{straight:true,dt:18,step:.22,jitter:.17});
trail('Корень',[60,65],[[0,4],[1.1,2.8],[2.9,7],[5.3,0],[14,0]],{critical:[1,2,3],step:.28,jitter:.06,coalesce:4});
trail('Индекс',[86,70],[[0,1],[1,0],[1,3]],{critical:[1],step:.18,jitter:.03,missing:true,pointer:'mouse'});
trail('Интеграл',[103,64],[[4,0],[2.4,.4],[2,2],[1.6,10],[.8,12],[0,11.8]],{step:.3,jitter:.1});
trail('Вектор',[128,68],[[0,0],[15,0],[11.3,-2],[15,0],[11.3,2]],{critical:[1,2,3],step:.35,jitter:.06,coalesce:3});
trail('Угол',[165,66],[[0,7],[0,0],[13,7]],{critical:[1],dt:5,step:1.9,jitter:.04,coalesce:4});
trail('Мелкая скоропись',[25,93],[[0,2],[1,0],[2,4],[4,0],[5,4],[7,1],[8,3],[9,0],[10,4],[12,1]],{step:.22,jitter:.08,coalesce:4});
const loops=Array.from({length:61},(_,i)=>[i*.29,2.5*Math.sin(i/60*4*Math.PI)]);
trail('Быстрые петли',[57,95],loops,{step:.8,jitter:.03,dt:2,coalesce:5});
trail('Медленная диагональ',[84,90],[[0,0],[28,22]],{straight:true,dt:18,step:.24,jitter:.18,coalesce:5});
trail('Длинная прямая',[25,130],[[0,0],[145,0]],{straight:true,dt:16,step:.29,jitter:.2,coalesce:8});
trail('Быстрая прямая',[25,146],[[0,0],[145,0]],{straight:true,dt:2,step:4,jitter:.06});
fs.writeFileSync(path.join(out,'trajectories.json'),JSON.stringify(fixtures,null,2));
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.QO_CHROME?{executablePath:process.env.QO_CHROME}:{}),args:['--disable-background-networking','--no-default-browser-check','--no-first-run']});
 const ctx=await b.newContext({viewport:{width:2048,height:832},offline:true,acceptDownloads:true}),p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));const report={sha,candidate,browser:b.version(),viewport:[2048,832],samples:[],errors};try{
 await p.goto(pathToFileURL(path.resolve(input)).href);
 await p.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Изолированное испытание: рукопись Ink 01. Точек и движений коснулись одинаковые синтетические записи.';await qwBankRepository.createTask({id:'ink01-pen-proof',subject:'physics',task:t});await qwOpenInk({id:'ink01-pen-proof'});});
 const ink=p.frameLocator('.qw-ink-dialog iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first(),id=n=>ink.locator('#'+n);
 await layer.waitFor();await id('pen').click();
 await id('width').fill('0.4');await id('width').press('Tab');
 await id('zoom').evaluate(e=>{if(!Array.from(e.options).some(o=>o.value==='1.47'))e.add(new Option('147%','1.47'));e.value='1.47';e.dispatchEvent(new Event('change',{bubbles:true}));});
 await id('pro-stabilization').selectOption(candidate?'3':'0');
 const play=async(fixture,opts={})=>layer.evaluate(async(svg,{fixture,opts})=>{
  const doc=svg.ownerDocument,v=doc.defaultView,perf=v.performance,preview=svg.querySelector('.ink-preview'),ink=svg.querySelector('.ink-strokes');
  const clone=structuredClone(fixture);const m=svg.getScreenCTM();const pointer=opts.pointer||clone.pointer,id=opts.id||71,coalesce=opts.batch||clone.coalesce,now=()=>perf.now();let pts=clone.raw;
  if(opts.dy)pts=pts.map(q=>({...q,y:q.y+opts.dy}));
  const asEvent=(type,q,pointerId=id,extra={})=>{
   const xy=new v.DOMPoint(q.x,q.y).matrixTransform(svg.getScreenCTM());
   const e=new v.PointerEvent(type,{bubbles:true,cancelable:true,pointerId,pointerType:pointer,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:q.p??.5,clientX:xy.x,clientY:xy.y,...extra});
   Object.defineProperty(e,'timeStamp',{value:q.t});if(q.p==null&&pointer==='pen')Object.defineProperty(e,'pressure',{value:undefined});
   return e;
  };
  const emit=(type,q,packet=[])=>{const e=asEvent(type,q);if(packet.length)Object.defineProperty(e,'getCoalescedEvents',{value:()=>packet.map(q=>asEvent('pointermove',q))});return svg.dispatchEvent(e);};
  const lat=[],frames=[],event=pts[0];const before=ink.children.length;let sent=0,previewCount=0,domStable=true,lastNode=null,maxTipError=0;
  const frame=()=>new Promise(r=>v.requestAnimationFrame(t=>r(t)));
  emit('pointerdown',event);await frame();let lastFrame=now();
  for(let i=1;i<pts.length;i+=coalesce){
   const q=pts.slice(i,i+coalesce);const t=now();emit('pointermove',q.at(-1),q.slice(0,-1));sent++;
   if(opts.measure){
    await frame();const f=now();lat.push(f-t);frames.push(f-lastFrame);lastFrame=f;
    if(preview.firstElementChild){const n=preview.firstElementChild,tip=n.localName==='path'?n.getPointAtLength(n.getTotalLength()):{x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))};maxTipError=Math.max(maxTipError,Math.hypot(tip.x-q.at(-1).x,tip.y-q.at(-1).y));previewCount++;if(lastNode&&preview.firstElementChild!==lastNode)domStable=false;lastNode=preview.firstElementChild;}
   }else if(sent%8===0)await frame();
  }
  await frame();
  const pre=preview.innerHTML;
  emit('pointerup',pts.at(-1));
  const child=ink.lastElementChild,n=child?.firstElementChild,after=child?.innerHTML;
  const points=[];if(n?.tagName==='path'&&n.getTotalLength){
   const L=n.getTotalLength(),samples=Math.max(2,Math.ceil(L/.08));for(let i=0;i<=samples;i++){const q=n.getPointAtLength(L*i/samples);points.push([q.x,q.y]);}
  }else if(n?.tagName==='circle')points.push([Number(n.getAttribute('cx')),Number(n.getAttribute('cy'))]);
  return {count:ink.children.length-before,initial:{x:event.x,y:event.y},last:pts.at(-1),scale:m.a,visual:points,pre,after,lat,frames,previewCount,domStable,sent,maxTipError,exited:preview.childElementCount===0};
 },{fixture,opts});
 for(const f of fixtures){const r=await play(f,{measure:true});assert.equal(r.count,1,f.name);assert(r.exited);report.samples.push({name:f.name,...r});}
 await id('save').click();await id('message').filter({hasText:'Сохранена редакция'}).waitFor();
 const saved=await p.evaluate(async()=>JSON.stringify((await qwBankRepository.readInk('ink01-pen-proof')).ink.ink));fs.writeFileSync(path.join(out,'saved.json'),saved);
 const model=JSON.parse(saved);assert.equal(model.pages[0].strokes.length,fixtures.length);
 report.modelVersion=model.version;
 const D=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const segmentDistance=(p,a,b)=>{if(!b)return D(p,a);const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return D(p,[a[0]+t*dx,a[1]+t*dy]);};
 const q=(a,v)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*v))]||0;
 const metrics=[];
 fixtures.forEach((f,i)=>{
  const s=model.pages[0].strokes[i],r=report.samples[i],visual=r.visual,dist=p=>Math.min(...f.reference.slice(1).map((b,j)=>segmentDistance(p,f.reference[j],b))),rms=f.straight?Math.sqrt(visual.reduce((sum,p)=>sum+dist(p)**2,0)/(visual.length||1)):null;
  const start=[f.raw[0].x,f.raw[0].y],end=[f.raw.at(-1).x,f.raw.at(-1).y];
  metrics.push({name:f.name,raw:f.raw.length,stored:s.points.length,profile:s.profile,endError:D(s.points.at(-1),end),beginError:D(s.points[0],start),visualEndError:D(visual.at(-1),end),visualBeginError:D(visual[0],start),rms,vertices:f.critical.map(p=>Math.min(...visual.map(x=>D(x,p)))),liveCommitEqual:r.pre===r.after,previewLatency:{median:q(r.lat,.5),p95:q(r.lat,.95),longFrames:r.frames.filter(v=>v>34).length}});
 });
 report.metrics=metrics;
 assert(metrics.every(m=>m.endError<1e-6&&m.beginError<1e-6),'trajectory endpoints lost');
 assert(metrics.every(m=>m.visualBeginError<.006&&m.visualEndError<.006),'visual ends displaced');
 assert.equal(metrics[0].stored,1);assert.ok(metrics[1].stored>=2);
 if(candidate){assert(report.samples.every(r=>r.maxTipError<.006),'live endpoint drift');assert(metrics.every(m=>m.profile==='formula-pen-v1'));assert(metrics.every(m=>m.liveCommitEqual),'preview/commit mismatch');assert(metrics.every(m=>m.vertices.every(d=>d<.30)),'corner displacement');}
 await layer.screenshot({path:path.join(out,'trajectory-sheet.png'),timeout:45000});
 // Large child iframes crop off-screen page content on a full element capture.
 // Scroll each actual portion into view then clip the top-level viewport 1:1.
 const boxes=[[23,63,50,73],[57,62,78,75],[55,43,65,49],[56,91,76,99],[65,127,99,133],[84,89,99,102]];
 for(let j=0;j<boxes.length;j++){
  const q=boxes[j];
  await layer.evaluate(async(svg,box)=>{
   const d=svg.ownerDocument,v=d.defaultView,target=new v.DOMPoint((box[0]+box[2])/2,(box[1]+box[3])/2).matrixTransform(svg.getScreenCTM());
   d.scrollingElement.scrollBy({top:target.y-v.innerHeight*.55,behavior:'instant'});await new Promise(r=>v.requestAnimationFrame(()=>v.requestAnimationFrame(r)));
  },q);
  const rect=await layer.boundingBox(),k=rect.width/210,l=rect.height/297;
  const clip={x:Math.round(rect.x+k*q[0]),y:Math.round(rect.y+l*q[1]),width:Math.round(k*(q[2]-q[0])),height:Math.round(l*(q[3]-q[1]))};
  await p.screenshot({path:path.join(out,'fragment-'+j+'.png'),clip});
 }

 // Test cancellation and alternate contact; the owner hardware is not accessed.
 const original=model.pages[0].strokes.length,contact=await layer.evaluate(async(svg)=>{
  const win=svg.ownerDocument.defaultView,ink=svg.querySelector('.ink-strokes'),preview=svg.querySelector('.ink-preview');
  function fire(type,x,y,id=79,kind='pen',other={}){const p=new win.DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return svg.dispatchEvent(new win.PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,pointerType:kind,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:.55,clientX:p.x,clientY:p.y,...other}));}
  const before=ink.children.length,frames=()=>new Promise(r=>win.requestAnimationFrame(r));
  fire('pointerdown',40,160);fire('pointermove',60,160);await frames();const active=preview.children.length;fire('pointercancel',60,160);await frames();const cancel=ink.children.length===before&&!preview.children.length;
  fire('pointerdown',40,172);fire('pointermove',55,172);fire('lostpointercapture',55,172);await frames();const lost=ink.children.length===before&&!preview.children.length;
  fire('pointerdown',40,184);fire('pointermove',60,184);win.dispatchEvent(new Event('blur'));await frames();const blur=ink.children.length===before&&!preview.children.length;
  fire('pointerdown',40,194);fire('pointermove',50,194);fire('pointerdown',66,194,88,'touch');fire('pointermove',75,194,88,'touch');fire('pointerup',75,194,88,'touch');fire('pointermove',58,194);fire('pointerup',58,194);
  const palm=ink.children.length===before+1;return {active,cancel,lost,blur,palm};
 });assert(contact.active&&contact.cancel&&contact.lost&&contact.blur&&contact.palm);report.contact=contact;
 await id('undo').click();assert.equal(await layer.locator('.ink-strokes>[data-stroke]').count(),original);
 await id('save').click();await id('message').filter({hasText:'Сохранена редакция'}).waitFor();
 await id('back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});
 await p.reload();await p.evaluate(async()=>{await qwBankRepository.open();await qwOpenInk({id:'ink01-pen-proof'});});await layer.waitFor();
 const again=await p.evaluate(async()=>JSON.stringify((await qwBankRepository.readInk('ink01-pen-proof')).ink.ink));assert.equal(again,saved,'cold reopen mismatch');
 report.reopen=true;assert.deepEqual(errors,[]);report.pass=true;console.log(JSON.stringify({pass:true,sha,metrics:metrics.map(m=>({name:m.name,rms:m.rms,vertex:m.vertices,lat:m.previewLatency.p95}))}));
 }catch(e){report.error=e.stack;console.error(e);await p.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});process.exitCode=1;}finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
