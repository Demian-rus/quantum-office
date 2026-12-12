const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const zoom of [.5,.75,1,1.5,2,3,4]){
   const p=await browser.newPage({viewport:{width:1250,height:740},deviceScaleFactor:1.25});
   await p.goto(require("node:url").pathToFileURL(path.resolve("demos/ink/index.html")).href);
   await p.setContent('<style>*{margin:0}svg{display:block;width:210mm;height:297mm}</style><svg viewBox="0 0 210 297"></svg>');
   for(const f of ['board-geometry','ink','shapes','shape-surface','surface'])await p.addScriptTag({path:path.resolve('src/core/ink/'+f+'.js')});
   await p.evaluate(z=>{
    document.body.style.zoom=z;
    const book=window.book=new QuantumInk.Notebook(),page=book.model.pages[0];
    const strokes=Array.from({length:400},(_,i)=>{
     const x=9+i%20*2,y=10+Math.floor(i/20)*1.6;
     const points=i%4===0?[[x,y]]:i%4===1?[[x,y],[x+1.5,y]]:[[x,y],[x+.3,y+.65],[x+.7,y-.25],[x+1.4,y+.3]];
     return {id:'word-'+i,tool:'pen',color:'#101010',profile:'adaptive-pen-v1',widthMm:.3,captureScale:3.78,points};
    });
    strokes.push({...strokes[1],id:'fraction',widthMm:.7,points:[[3,22],[55,22]]});
    book.editPage(page.id,p=>({...p,strokes}));book.past=[];
    window.binding=QuantumInkSurface.bindSurface(document.querySelector('svg'),{notebook:book,pageId:page.id,settings:()=>({tool:'select'}),onCommit(){},onFocus(){}});
   },zoom);
   const screen=(x,y)=>p.evaluate(([x,y])=>{const a=new DOMPoint(x,y).matrixTransform(document.querySelector('svg').getScreenCTM());return [a.x,a.y];},[x,y]);
   async function drag(x,y,u,v){await p.mouse.move(...await screen(x,y));await p.mouse.down();await p.mouse.move(...await screen(u,v),{steps:5});await p.mouse.up();}
   await p.mouse.move(...await screen(7,7));await p.mouse.down();
   if(zoom>=.75){await p.mouse.wheel(0,60);await p.waitForFunction(()=>scrollY>0);}
   await p.mouse.move(...await screen(50,45),{steps:5});await p.mouse.up();const count=await p.evaluate(()=>binding.selection.items().length);
   console.log('zoom',zoom,'selected',count,'/ 401');
   assert.equal(count,401);
   const before=await p.evaluate(()=>book.model.pages[0].strokes.map(s=>s.points[0]));
   await drag(28,27,30,29);
   const after=await p.evaluate(()=>book.model.pages[0].strokes.map(s=>s.points[0]));
   for(let i=0;i<401;i++){assert.ok(Math.abs((after[i][0]-before[i][0])-2)<.3);assert.ok(Math.abs((after[i][1]-before[i][1])-2)<.3);}
   assert.equal(await p.evaluate(()=>book.past.length),1);
   await p.evaluate(()=>book.undo());assert.deepEqual(await p.evaluate(()=>book.model.pages[0].strokes.map(s=>s.points[0])),before);
   await p.evaluate(()=>book.redo());assert.deepEqual(await p.evaluate(()=>book.model.pages[0].strokes.map(s=>s.points[0])),after);await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
