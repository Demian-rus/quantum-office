// Real Chromium, isolated browser context with synthetic pages; no physical pen or live user bank.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  // Exercise actual bank palette markup, settings source, SVG binding and Notebook.
  // Synthetic route avoids opening or updating the user's IndexedDB or native bank.
  const html=read('demos/ink-bank/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'').replace(/\bsrc="\/Quantum-Office.html"/g,'');
  await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:html}));
  async function mount(){
   await page.goto('http://localhost/sci-ink');
   for(const name of ['board-geometry','image-model','image-view','image-geometry','appearance','ink','shapes','shape-surface','surface'])await page.addScriptTag({content:read('src/core/ink/'+name+'.js').replace(/^export /gm,'')});
   for(const name of ['professional','tools'])await page.addScriptTag({content:read('demos/ink-bank/'+name+'.js')});
   await page.evaluate(()=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.id='synthetic';svg.setAttribute('viewBox','0 0 210 297');svg.style.cssText='position:fixed;left:8px;top:8px;width:420px;height:594px';document.body.append(svg);
    const book=new QuantumInk.Notebook(),pg=book.model.pages[0].id;
    let surface;const ui=createInkTools(()=>{},action=>{if(action==='duplicate')surface.selection.duplicate()});
    const sync=()=>ui.selection(surface.selection.items());surface=QuantumInkSurface.bindSurface(svg,{notebook:book,pageId:pg,settings:ui.settings,onCommit:sync,onFocus:()=>{}});
    Object.assign(window,{book,surface,ui,svg,pg});
   });
  }
  await mount();
  const metrics=await page.evaluate(()=>{
   const gesture=(strength,tool='pen')=>{
    const seed={x:11,y:30,pressure:.23},g=new QuantumInk.Gesture(tool,'#225da7',.6,2,seed);g.stabilization=strength;
    const raw=[seed];for(let i=1;i<=80;i++){const p={x:11+i*.5,y:30+(i%2?.6:-.6),pressure:i%2?.34:.88};raw.push(p);g.move(p);}
    const end={x:52,y:30,pressure:.1};g.move(end,{terminal:true});return {stroke:g.finish(),raw};
   };
   const a=gesture(0).stroke,b=gesture(2).stroke,ab=gesture(2,'brush').stroke;
   const jitter=s=>s.points.slice(4,-2).reduce((sum,p,i)=>sum+Math.abs(p[1]-s.points[i+3][1]),0);
   const maxErr=Math.max(...a.points.map((p,i)=>2*Math.hypot(p[0]-b.points[i][0],p[1]-b.points[i][1])));
   return {old:jitter(a),smooth:jitter(b),maxErr,start:b.points[0],end:b.points.at(-1),pressure:ab.pressure.slice(1,5),sameFormat:a.profile===b.profile&&!('stabilization'in b),count:b.points.length};
  });
  assert(metrics.smooth<.55*metrics.old);assert(metrics.maxErr<=2.300001);assert.deepEqual(metrics.start,[11,30]);assert.deepEqual(metrics.end,[52,30]);assert.deepEqual(metrics.pressure,[.34,.88,.34,.88]);assert(metrics.sameFormat);
  const out=await page.evaluate(()=>{
   const st=document.querySelector('#pro-stabilization'),region=document.querySelector('#pro-region');
   const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change'))};set(st,'2');
   const fire=(type,x,y,{shift=false}={})=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:32,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:.75,clientX:p.x,clientY:p.y,shiftKey:shift}));};
   const draw=(pts,opt)=>{fire('pointerdown',...pts[0],opt);for(const xy of pts.slice(1))fire('pointermove',...xy,opt);fire('pointerup',...pts.at(-1),opt);};
   for(const xy of [[30,30],[80,30],[80,80]])draw([xy,[xy[0]+2,xy[1]]]);
   const original=book.serialize(),ids=book.model.pages[0].strokes.map(s=>s.id);
   ui.activate('select');set(region,'lasso');
   const shape=[[15,15],[100,15],[100,95],[60,95],[60,55],[90,55],[90,22],[52,22],[52,50],[15,50]];
   draw(shape);const picked=surface.selection.items().map(s=>s.id);
   fire('pointerdown',110,120);fire('pointermove',118,128);fire('pointercancel',118,128);
   const cancel=surface.selection.items().map(s=>s.id);
   document.getElementById('duplicate').click();const copied=book.serialize();
   book.undo();const undo=book.serialize()===original;book.redo();const redo=book.serialize()===copied;
   // Clear stale DOM after direct history calls in this small harness.
   return {ids,picked,cancel,undo,redo,count:book.model.pages[0].strokes.length,version:book.model.version,mode:ui.settings().region};
  });
  assert.deepEqual(out.picked,[out.ids[0],out.ids[2]]);assert.deepEqual(out.cancel,out.picked);assert.equal(out.count,5);assert(out.undo&&out.redo);assert.equal(out.version,1);assert.equal(out.mode,'lasso');
  await mount();
  const carved=await page.evaluate(async()=>{
    ui.activate('brush');const source=(ps,t)=>{const a=new QuantumInk.Gesture('brush','#225da7',1,2,{x:ps[0][0],y:ps[0][1],pressure:.2});for(const [x,y] of ps.slice(1))a.move({x,y,pressure:.8});return {...a.finish(),id:t,groupId:'g'};};
    const two=source([[20,80],[150,80]],'long'),below=source([[10,100],[150,100]],'under');
    const off=source([[10,130],[30,130]],'safe');
    // Two-point long chords have no sampled input at the would-be cut.
    const expectedInside=QuantumInk.clipHandwriting(two,{x:90,y:70},{x:90,y:90},3);
    const noTouch=QuantumInk.clipHandwriting(off,{x:90,y:70},{x:90,y:90},3)===null;
    const one=new QuantumInk.Gesture('pen','#225da7',.3,1,{x:12,y:14}).finish();
    const dot=QuantumInk.clipHandwriting(one,{x:12,y:12},{x:12,y:18},1).length===0;
    book.editPage(pg,old=>({...old,strokes:[two,below,off]}),3);surface.destroy();
    svg.replaceChildren();let bound;bound=QuantumInkSurface.bindSurface(svg,{notebook:book,pageId:pg,settings:ui.settings,onCommit:()=>ui.selection(bound.selection.items()),onFocus:()=>{}});
    ui.activate('eraser');const er=document.querySelector('#pro-erase-mode');er.value='partial';er.dispatchEvent(new Event('change'));
    function fire(type,x,y){const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:45,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:.64,clientX:p.x,clientY:p.y}));}
    const original=book.serialize(),paint=svg.querySelector('.ink-strokes').innerHTML;
    fire('pointerdown',90,70);fire('pointermove',90,110);await new Promise(r=>requestAnimationFrame(r));const preview=svg.querySelector('.ink-strokes').innerHTML!==paint;
    fire('pointercancel',90,110);const cancel=book.serialize()===original&&svg.querySelector('.ink-strokes').innerHTML===paint;
    const before=book.past.length;fire('pointerdown',90,70);fire('pointermove',90,110);fire('pointerup',90,110);
    const parts=book.model.pages[0].strokes,nodes=Array.from(svg.querySelector('.ink-strokes').children,n=>n.dataset.stroke);
    const consistent=parts.every((s,i)=>s.id===nodes[i]&&s.groupId==='g'&&s.points.length===s.pressure.length);
    const exactCommit=book.past.length===before+1,serial=book.serialize(),valid=QuantumInk.restoreModel(serial).pages[0].strokes.length;
    book.undo();const undo=book.serialize()===original;book.redo();const redo=book.serialize()===serial;
    return {preview,cancel,exactCommit,valid,consistent,undo,redo,noTouch,dot,last:parts.at(-1).id,old:parts[0].id,points:expectedInside.map(s=>s.points),unchanged:parts.at(-1)===off};
  });
  assert.deepEqual(carved.points,[[[20,80],[86.5,80]],[[93.5,80],[150,80]]]);assert.equal(carved.valid,5);assert.equal(carved.old,'long');assert.equal(carved.last,'safe');for(const field of ['preview','cancel','exactCommit','consistent','undo','redo','noTouch','dot','unchanged'])assert.equal(carved[field],true,field);
  await mount();assert.equal(await page.evaluate(()=>ui.settings().stabilization),2);assert.equal(await page.evaluate(()=>{ui.activate('select');return ui.settings().region}), 'lasso');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({profile:'synthetic browser ink controls; not a physical stylus',metrics,lassoChecked:true,cancelRestored:true,undoRedoExact:true,reloadPreferences:true,partialEraser:carved,errors},null,2));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
