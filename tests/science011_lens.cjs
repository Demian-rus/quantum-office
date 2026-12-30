// Targeted acceptance for the diverging lens in the offline 0.4.10 build.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
 const out=path.resolve('evidence/science-01-1');
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1480,height:940}});
  p.setDefaultTimeout(5500);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const loc=s=>p.locator(s),stage=loc('#qw-visual-stage svg');
  const studio=()=>loc('.global-bar [data-target=studio]').click();
  const apply=()=>loc('[data-qw-action=visual-apply]').click();
  const screen=(x,y)=>stage.evaluate((svg,[x,y])=>{
   const pt=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return {x:pt.x,y:pt.y};
  },[x,y]);
  const insertLens=async()=>{
   const before=await stage.locator('[data-qw-object]').count();
   const button=loc('#qw-visual-tools [data-tool=divergingLens]');
   assert.match(await button.textContent(),/Рассеивающая линза/);await button.click();
   const a=await screen(260,80),b=await screen(260,220);
   await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:5});await p.mouse.up();
   assert.equal(await stage.locator('[data-qw-object]').count(),before+1);
   await loc('[data-object-select="'+before+'"]').click();
  };
  const setNumber=async(selector,value)=>{
   await loc(selector).fill(String(value));await loc(selector).press('Tab');
  };

  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await studio();
  const doc=await p.evaluate(()=>{
   const d=materialNew('lecture');d.title='Рассеивающая линза';
   d.blocks=[{...materialBlock(),title:'Условное обозначение',items:[{
    id:materialId(),kind:'diagram',width:68,align:'center',caption:'Наконечники направлены к центру линзы.',
    model:qwValidateDiagram([{kind:'opticalAxis',x:70,y:160,x2:450,y2:160,label:''}])
   }]}];
   return d;
  });
  await loc('#material-file').setInputFiles({name:'lens.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const figure=loc('.ms-diagram-object figure');
  await figure.dblclick();await insertLens();
  await setNumber('[data-diagram-field=y2]',240);
  await loc('[data-style-key=stroke][data-style-color="#2563eb"]').click();
  await setNumber('[data-style=width]',3);
  const lens=stage.locator('[data-qw-object="1"]');
  const tips=await lens.locator('path').evaluateAll(nodes=>nodes.map(path=>{
   const len=path.getTotalLength();return [0,.5,1].map(t=>path.getPointAtLength(len*t).y);
  }));
  assert.equal(tips.length,2);
  assert.ok(tips[0][1]>Math.max(tips[0][0],tips[0][2])&&tips[1][1]<Math.min(tips[1][0],tips[1][2]));
  const handle=stage.locator('[data-rotation-handle]'),h=await handle.boundingBox();
  const center=await screen(260,160);
  await p.mouse.move(h.x+h.width/2,h.y+h.height/2);await p.mouse.down();await p.keyboard.down('Shift');
  await p.mouse.move(center.x+100,center.y+12,{steps:6});await p.mouse.up();await p.keyboard.up('Shift');
  assert.equal(await loc('#qw-block-rotation').inputValue(),'90');
  await loc('#qw-visual-undo').click();await loc('[data-object-select="1"]').click();
  assert.equal(await loc('#qw-block-rotation').inputValue(),'0');
  await apply();await p.evaluate(()=>materialFlush());
  const saved=await p.evaluate(()=>materialSession.doc.blocks[0].items[0].model[1]);
  assert.equal(saved.kind,'divergingLens');assert.equal(saved.y2,240);
  assert.equal(saved.style.stroke,'#2563eb');assert.equal(saved.style.width,3);
  await p.reload();await studio();await loc('[data-material-id="'+doc.id+'"]').click();await figure.dblclick();
  await loc('[data-object-select="1"]').click();assert.equal(await loc('[data-style=width]').inputValue(),'3');
  await loc('#qw-visual-tools [data-tool=divergingLens]').scrollIntoViewIfNeeded();
  await loc('[data-tool=select]').evaluate(el=>el.blur());
  // Deselect the shape so the screenshot shows the inward tips without a selection halo.
  const blank=await screen(80,50);await p.mouse.click(blank.x,blank.y);
  await p.screenshot({path:path.join(out,'diverging-lens.png')});await apply();
  assert.deepEqual(await p.evaluate(()=>materialSession.doc.blocks[0].items[0].model[1]),saved);
  await figure.click();
  for(const format of ['svg','png']){
   await loc('.ms-science-actions select').selectOption(format);
   const download=p.waitForEvent('download');await loc('[data-science=export]').click();
   await (await download).saveAs(path.join(out,'lens.'+format));
  }
  const svg=fs.readFileSync(path.join(out,'lens.svg'),'utf8');
  assert.equal((svg.match(/stroke="#2563eb" stroke-width="3"/g)||[]).length,3);
  await p.evaluate(()=>{window.qwPrintPreparedFrame=frame=>{window.lensPrint=frame.contentDocument.documentElement.outerHTML;frame.remove();};});
  await loc('.ms-export summary').click();await loc('[data-ms=print]').click();await p.waitForFunction(()=>window.lensPrint);
  const paper=await browser.newPage({offline:true});await paper.setContent('<!doctype html>'+await p.evaluate(()=>window.lensPrint));
  assert.equal(await paper.locator('figure path[stroke="#2563eb"]').count(),2);
  await paper.evaluate(()=>document.fonts.ready);await paper.pdf({format:'A4',preferCSSPageSize:true,printBackground:true,path:path.join(out,'lens.pdf')});
  await paper.close();

  await p.evaluate(()=>route('work'));await loc('[data-qw-action=quick-add][data-type=diagram]').click();
  await loc('[data-bank-visual=diagram]').click();await insertLens();await apply();
  await loc('[data-bank-visual=diagram]').click();
  assert.match(await loc('[data-object-select]').last().innerText(),/Рассеивающая линза/);await apply();
  const id=await p.evaluate(async()=>{
   const task=qwTask('diagram');task.prompt='Изобразите рассеивающую линзу.';task.figure='diagram';
   return (await (await qwBankOpen()).createTask({id:'lens-smoke',subject:'physics',task})).id;
  });
  await p.evaluate(()=>route('bank'));await loc('[data-bank-view="'+id+'"]').click();await loc('[data-bank-edit="'+id+'"]').click();
  await loc('[data-bank-visual=diagram]').click();await insertLens();await apply();await loc('[data-qw-action=bank-edit-save]').click();
  await loc('[data-bank-edit="'+id+'"]').waitFor();await p.reload();
  assert.equal(await p.evaluate(async id=>(await (await qwBankOpen()).getTask(id)).task.diagram.at(-1).kind,id),'divergingLens');
  assert.deepEqual(errors,[]);
  console.log('PASS inward tips, size, colour, width, Shift rotation, undo, Studio reopen, SVG/PNG/PDF exports, constructor and bank');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
