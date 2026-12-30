/* Replay actual isolated Office as delivered, no system/user input or user data.
   CPU event->SVG mutation timing excludes pen digitizer, compositor and display. */
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [file,out,mode='candidate']=process.argv.slice(2),current=mode!=='baseline';
(async()=>{
 fs.mkdirSync(out,{recursive:true});const report={file,sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),mode,errors:[]};
 const browser=await chromium.launch({headless:true,...(process.env.QO_CHROME?{executablePath:process.env.QO_CHROME}:{}),args:['--disable-background-networking','--no-default-browser-check','--no-first-run']});
 try{
 const ctx=await browser.newContext({viewport:{width:2048,height:832},offline:true,deviceScaleFactor:1.25}),p=await ctx.newPage();p.on('pageerror',e=>report.errors.push(e.message));await p.goto(pathToFileURL(path.resolve(file)).href);
 await p.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Только синтетическая страница для проверки ввода';await qwBankRepository.createTask({id:'ink01-contact',subject:'physics',task:t});await qwOpenInk({id:'ink01-contact'});});
 const frame=p.frameLocator('.qw-ink-dialog iframe'),ink=frame.frameLocator('#publication'),layer=ink.locator('.ink-layer').first(),el=id=>frame.locator('#'+id);
 await layer.waitFor();await el('pen').click();
 const value=(id,v)=>el(id).evaluate((o,v)=>{o.value=v;o.dispatchEvent(new Event('change',{bubbles:true}));},v);
 await el('zoom').evaluate(o=>{if(!Array.from(o.options).some(x=>x.value==='1.47'))o.add(new Option('147%','1.47'));o.value='1.47';o.dispatchEvent(new Event('change',{bubbles:true}));});
 await value('pro-stabilization',current?'3':'0');
 const synth=async(name,args={})=>layer.evaluate(async(svg,{name,args})=>{
  const doc=svg.ownerDocument,v=doc.defaultView,group=svg.querySelector('.ink-strokes'),preview=svg.querySelector('.ink-preview');
  const paint=()=>new Promise(r=>v.requestAnimationFrame(r)),n=()=>group.children.length;
  function fire(type,x,y,id=41,kind='pen',extra={}){
    const c=new v.DOMPoint(x,y).matrixTransform(svg.getScreenCTM()),e=new v.PointerEvent(type,{bubbles:true,cancelable:true,pointerType:kind,pointerId:id,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:.55,clientX:c.x,clientY:c.y,...extra});svg.dispatchEvent(e);
  }
  function line(x,y,id=41,kind='pen',opt={}){
    fire('pointerdown',x,y,id,kind,opt);fire('pointermove',x+5,y,id,kind,{...opt,pressure:.8});fire('pointerup',x+7,y,id,kind,{...opt,buttons:0});
  }
  if(name==='fill'){for(let i=0;i<120;i++)line(24+(i%12)*13,40+Math.floor(i/12)*7);return n();}
  if(name==='bench'){
    const a=[],frames=[];let prev=0;fire('pointerdown',28,150);await paint();
    for(let i=1;i<=88;i++){
      const before=v.performance.now();
      const elapsed=new Promise((res,rej)=>{const timeout=v.setTimeout(()=>{ob.disconnect();rej(Error('no preview mutation'));},2500);const ob=new v.MutationObserver(()=>{ob.disconnect();v.clearTimeout(timeout);res(v.performance.now()-before);});ob.observe(preview,{childList:true,subtree:true,attributes:true});});
      fire('pointermove',28+i*.38,150+Math.sin(i*.07)*.9);a.push(await elapsed);const t=v.performance.now();if(prev)frames.push(t-prev);prev=t;
    }
    fire('pointercancel',61,150);const q=(xs,f)=>xs.slice().sort((x,y)=>x-y)[Math.floor((xs.length-1)*f)];
    return {samples:a.length,median:q(a,.5),p95:q(a,.95),longFrames:frames.filter(x=>x>34).length,cssScale:svg.getScreenCTM().a,dpr:v.devicePixelRatio};
  }
  if(name==='touch'){
    const sc=doc.scrollingElement;sc.scrollTop=220;const start=n(),y=sc.scrollTop;
    fire('pointerdown',80,160,20,'touch');fire('pointermove',80,150,20,'touch');fire('pointerup',80,150,20,'touch');
    const pan=sc.scrollTop!==y,zoom0=Number(doc.body.style.zoom),center=sc.scrollTop;
    fire('pointerdown',75,160,20,'touch');fire('pointerdown',105,160,21,'touch',{isPrimary:false});fire('pointermove',113,160,21,'touch',{isPrimary:false});fire('pointerup',113,160,21,'touch',{isPrimary:false});fire('pointerup',75,160,20,'touch');
    const zoom1=Number(doc.body.style.zoom);line(30,170,39,'mouse');const ignored=n()===start;
    fire('pointerdown',30,170,41);fire('pointermove',36,170,41);fire('pointerdown',90,110,49,'touch');fire('pointermove',96,110,49,'touch');fire('pointerup',96,110,49,'touch');fire('pointerup',43,170,41);
    return {zoom0,zoom1,pan,ignored,palm:n()===start+1,scrolled:sc.scrollTop-center};
  }
  if(name==='hardware'){let before=n();fire('pointerdown',35,170,51,'pen',{button:5,buttons:32});fire('pointerup',35,170,51,'pen',{button:5,buttons:0});return before-n();}
  if(name==='pressure'){const before=n();line(45,180,51,'pen');line(45,188,55,'mouse');line(45,196,56,'touch');return {added:n()-before,pen:group.children[before].innerHTML,mouse:group.children[before+1].innerHTML};}
  if(name==='glyph'){
    const coords=args.points;for(let i=0;i<coords.length;i++){const [x,y]=coords[i];fire(i===0?'pointerdown':i===coords.length-1?'pointerup':'pointermove',x,y);}
    return Array.from(group.children,g=>g.dataset.stroke);
  }
  if(name==='pixels'){
    const xml='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="90 200 40 30"><rect x="90" y="200" width="40" height="30" fill="white"/>'+group.outerHTML+'</svg>';
    const img=new v.Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);await img.decode();
    const c=doc.createElement('canvas');c.width=600;c.height=450;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
    const px=(x,y)=>Array.from(g.getImageData(Math.round((x-90)*15),Math.round((y-200)*15),1,1).data).slice(0,3);
    return {text:px(111,212),highlight:px(102,212),self:px(106,212),blank:px(126,224)};
  }
  if(name==='noise'){
    const kinds=['uniform','two-tone','mixed','broadband'],results={},scale=svg.getScreenCTM().a;
    const event=(type,i,x,y)=>{
      const xy=new v.DOMPoint(x,y).matrixTransform(svg.getScreenCTM()),e=new v.PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:96,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:.55,clientX:xy.x,clientY:xy.y});
      Object.defineProperty(e,'timeStamp',{value:i*8});return e;
    };
    async function replay(kind,batch){
      const samples=[];let seed=317;const Y=251+kinds.indexOf(kind)*7;
      for(let j=0;j<=200;j++){
        seed=j?(seed*48271)%2147483647:seed;
        const u=seed/2147483647-.5,noise=kind==='uniform'?u*.4:kind==='two-tone'?.19*Math.sin(j*1.6)+.06*Math.sin(j*.65):kind==='mixed'?Math.sin(j*2.7)*.10+.17*u:Math.sin(j*1.3)*.06+Math.cos(j*.24)*.09+.1*u;
        samples.push([10+.35*j,Y+(j&&j<200?noise:0)]);
      }
      svg.dispatchEvent(event('pointerdown',0,...samples[0]));
      for(let i=1;i<samples.length;i+=batch){
        const pack=samples.slice(i,i+batch).map((q,j)=>event('pointermove',i+j,...q)),e=pack.pop();
        Object.defineProperty(e,'getCoalescedEvents',{value:()=>pack});svg.dispatchEvent(e);if(i%25<batch)await paint();
      }
      svg.dispatchEvent(event('pointerup',200,...samples.at(-1)));
      const el=group.lastElementChild.firstElementChild,L=el.getTotalLength(),samplesN=Math.ceil(L/.055);
      let sum=0;for(let i=0;i<samplesN;i++){const xy=el.getPointAtLength(L*(i+.5)/samplesN);sum+=(xy.y-Y)**2;}
      return {rms:Math.sqrt(sum/samplesN),d:el.getAttribute('d')};
    }
    for(const k of kinds){const r=await replay(k,4);results[k]=r.rms;}
    const same=(await replay('mixed',1)).d===(await replay('mixed',11)).d;
    return {results,identicalPackets:same,scale};
  }
  if(name==='mapping'){
    const sc=doc.scrollingElement;sc.scrollTop=660;await paint();const base=n();line(124.5,179.75,91);
    const el=group.lastElementChild.firstElementChild,start=el.getPointAtLength(0),end=el.getPointAtLength(el.getTotalLength());
    return {startError:Math.hypot(start.x-124.5,start.y-179.75),endError:Math.hypot(end.x-131.5,end.y-179.75),width:+el.getAttribute('stroke-width'),count:n()-base,scroll:sc.scrollTop,dpr:v.devicePixelRatio};
  }
  if(name==='missing'){
    const first=n();for(const [type,x] of [['pointerdown',28],['pointermove',33],['pointerup',42]]){
     const rc=new v.DOMPoint(x,235).matrixTransform(svg.getScreenCTM()),e=new v.PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:91,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:rc.x,clientY:rc.y});
     Object.defineProperty(e,'pressure',{value:undefined});svg.dispatchEvent(e);
    }return n()===first+1;
  }
  if(name==='cancellation'){
    let b=n();fire('pointerdown',20,105,75);fire('pointermove',27,105,75);
    fire('pointerout',28,105,75,'pen',{relatedTarget:null});fire('pointerup',28,105,75);
    const out=n()===b;
    fire('pointerdown',30,106,77);fire('pointermove',36,106,77);v.dispatchEvent(new v.Event('pagehide'));fire('pointerup',39,106,77);
    const hide=n()===b;
    line(140,167,78);const k=group.lastElementChild.firstElementChild,local=k.tagName==='path'?k.getPointAtLength(0):{x:Number(k.getAttribute('cx')),y:Number(k.getAttribute('cy'))};
    return {out,hide,distinct:n()===b+1&&Math.abs(local.x-140)<.1};
  }
 },{name,args});
 report.benchEmpty=await synth('bench');assert.equal(await synth('fill'),120);
 report.benchFilled=await synth('bench');
 report.cancellation=await synth('cancellation');assert(Object.values(report.cancellation).every(Boolean));
 if(current){
   const only=el('ink01-pen-only');await only.evaluate(o=>{o.checked=true;o.dispatchEvent(new Event('change',{bubbles:true}));});
   report.touch=await synth('touch');assert(report.touch.pan&&report.touch.zoom1>report.touch.zoom0&&report.touch.ignored&&report.touch.palm,'Touch navigation or palm rejection');
   report.hardwareErased=await synth('hardware');assert.equal(report.hardwareErased,1);
   await only.evaluate(o=>{o.checked=false;o.dispatchEvent(new Event('change',{bubbles:true}));});await value('pro-pressure','normal');
   const pre=await synth('pressure');assert.equal(pre.added,3);assert.ok(pre.pen.includes('fill-rule="nonzero"')&&!pre.mouse.includes('fill-rule="nonzero"'));
   report.pressure=await el('ink01-pen-proof').evaluate(svg=>{const doc=svg.ownerDocument,v=doc.defaultView,group=svg.querySelector('.ink-strokes'),b=group.children.length;for(const [ev,x] of [['pointerdown',30],['pointermove',45],['pointerup',60]]){const p=new v.DOMPoint(x,18).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new v.PointerEvent(ev,{bubbles:true,cancelable:true,pointerId:22,pointerType:'pen',button:0,buttons:ev==='pointerup'?0:1,isPrimary:true,pressure:ev==='pointermove'?.7:.4,clientX:p.x,clientY:p.y}));}const painted=group.children.length===b+1;doc.getElementById('ink01-proof-clear').click();return {proofPainted:painted,proofCleared:group.children.length===0};});
   assert(report.pressure.proofPainted&&report.pressure.proofCleared,'proof pad not functional');
   await el('save').click();await el('message').filter({hasText:'Сохранена редакция'}).waitFor();
   const model=await p.evaluate(async()=>(await qwBankRepository.readInk('ink01-contact')).ink.ink);const [pen,mouse,touch]=model.pages[0].strokes.slice(-3);report.pressure.saved={min:Math.min(...pen.pressure),max:Math.max(...pen.pressure),mouseConstant:!mouse.pressure,touchConstant:!touch.pressure};assert(report.pressure.saved.max>report.pressure.saved.min&&report.pressure.saved.mouseConstant&&report.pressure.saved.touchConstant);
 }
 await el('pen').click();
 await value('width','0.9');
 if(current){await value('pro-pressure','flat');}
 await synth('glyph',{points:[[103,207],[114,207],[108,217]]});
 // y=212 is the midpoint of the handwritten diagonal in '7', on its black centre.
 const pre=await synth('pixels');
 await el('marker').click();await synth('glyph',{points:[[96,212],[106,212],[121,212],[104,212],[119,212]]});const post=await synth('pixels');
 report.marker={pre,post};assert(Math.max(...pre.text)<50&&Math.max(...post.text)<65,'marker covered handwritten numeral');assert(post.highlight[2]>45&&post.highlight[2]<245&&post.blank.every(x=>x===255),'marker opacity');assert(Math.abs(post.highlight[2]-post.self[2])<5,'one stroke builds opacity at self-overlap');
 if(current){
   await el('pen').click();await value('pro-pressure','normal');assert(await synth('missing'));
   await el('save').click();await el('message').filter({hasText:'Сохранена редакция'}).waitFor();
   const s=await p.evaluate(async()=>(await qwBankRepository.readInk('ink01-contact')).ink.ink.pages[0].strokes.at(-1));assert(s.pressure&&s.pressure.every(q=>q===.65));report.absentPressure=s.pressure;
   // Split the just-written pressure stroke, then undo once. No unrelated object changes.
   await el('eraser').click();await value('pro-erase-mode','pressure');
   await value('width','6');const ids=await synth('glyph',{points:[[34,231],[34,235],[34,239]]});
   await el('save').click();await el('message').filter({hasText:'Сохранена редакция'}).waitFor();
   const cut=await p.evaluate(async()=>(await qwBankRepository.readInk('ink01-contact')).ink.ink.pages[0].strokes);
   assert(cut.some(st=>st.id===s.id&&st.points.at(-1)[0]<34)&&cut.some(st=>st.id!==s.id&&st.points[0][0]>34&&st.points[0][1]===s.points[0][1]&&st.pressure?.length===st.points.length),'partial pressure split');
   await el('undo').click();await el('save').click();await el('message').filter({hasText:'Сохранена редакция'}).waitFor();
   const restored=await p.evaluate(async()=>(await qwBankRepository.readInk('ink01-contact')).ink.ink.pages[0].strokes.at(-1));assert.deepEqual(restored,s);report.partialUndo=true;
   await el('pen').click();await value('pro-pressure','flat');await value('width','0.9');
   const toggleFull=async()=>{if(!await el('full').isVisible())await el('full').locator('xpath=ancestor::details[1]/summary').click();await el('full').click();};
   await toggleFull();report.fullscreen=await el('full').evaluate(e=>Boolean(e.ownerDocument.fullscreenElement));
   assert(report.fullscreen,'physical browser fullscreen API');report.mapping=await synth('mapping');assert(report.mapping.startError<.001&&report.mapping.endError<.001&&report.mapping.width===.9&&report.mapping.count===1&&report.mapping.scroll>0);
   await toggleFull();
 }
 await el('pen').click();if(current)await value('pro-pressure','flat');await value('pro-stabilization',current?'3':'0');
 // Use exactly the same document-to-screen scale for every noise comparison.
 await el('zoom').evaluate(o=>{if(!Array.from(o.options).some(x=>x.value==='1.47'))o.add(new Option('147%','1.47'));o.value='1.47';o.dispatchEvent(new Event('change',{bubbles:true}));});
 report.irregular=await synth('noise');assert(report.irregular.identicalPackets,'batching modified the same handwriting');
 assert.deepEqual(report.errors,[]);report.pass=true;
 }catch(e){report.error=e.stack;process.exitCode=1;}finally{fs.writeFileSync(path.join(out,'interaction-report.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report));}
})().catch(e=>{console.error(e);process.exitCode=1;});
