const assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
(async()=>{
 const server=spawn(process.execPath,['demos/ink-bank/serve.mjs','0'],{stdio:['ignore','pipe','inherit']});
 let browser;
 try{
  const url=await new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(String(d).match(/http:\/\/[^\s]+/)[0]));server.once('error',fail);});
  browser=await chromium.launch();
  const ctx=await browser.newContext({viewport:{width:1360,height:950}});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const f=p.frameLocator('#publication'),layer=f.locator('.ink-layer').first(),objects=f.locator('[data-stroke]');
  const frame=p.locator('#publication'),count=async n=>assert.equal(await objects.count(),n);
  const xy=async(x,y)=>{const a=await layer.boundingBox();return [a.x+x*a.width/210,a.y+y*a.height/297];};
  async function drag(x,y,u,v){await p.mouse.move(...await xy(x,y));await p.mouse.down();await p.mouse.move(...await xy(u,v),{steps:6});await p.mouse.up();}
  async function selectAll(){await p.click('#select');await p.keyboard.press('Control+a');assert.equal(await p.locator('#selection-count').textContent(),'Выбрано: 1');}
  await p.goto(url);await p.locator('[data-id=motion] button').click();await p.click('#open-ink');await layer.waitFor();
  await drag(30,40,45,46);await count(1);
  // Focus the SVG via a real pointer gesture. Backspace and Delete share history.
  await p.click('#select');await drag(25,35,50,51);await p.keyboard.press('Backspace');await count(0);
  await p.keyboard.press('Control+z');await objects.first().waitFor();await count(1);
  await p.keyboard.press('Control+y');await count(0);
  await p.keyboard.press('Control+z');await objects.first().waitFor();await count(1);
  // Focus a floating-panel text input: native Backspace must not remove strokes.
  await selectAll();const width=p.locator('#width');await width.focus();
  await p.keyboard.press('End');await p.keyboard.press('Backspace');await count(1);
  await width.fill('0.6');
  // Focus a non-text control on the same panel.
  await p.locator('#grip').focus();await p.keyboard.press('Backspace');await count(0);
  await p.keyboard.press('Control+z');await objects.first().waitFor();await count(1);
  await selectAll();await p.keyboard.press('Delete');await count(0);
  await p.keyboard.press('Control+z');await objects.first().waitFor();await count(1);
  // Validate the full editor's scale controls and the wheel anchor away from scroll limits.
  for(const z of ['0.5','0.75','1','1.25','1.5','1.75','2','2.5','3','4']){
   await p.selectOption('#zoom',z);
   const css=await layer.evaluate(e=>Number(e.ownerDocument.body.style.zoom));
   assert.ok(Math.abs(css-Number(z))<.001,'scale '+z);
  }
  await p.selectOption('#zoom','2');
  await layer.evaluate(e=>e.ownerDocument.scrollingElement.scrollTo(200,300));
  const outer=await frame.boundingBox(),cursor=[outer.x+outer.width*.5,outer.y+outer.height*.45];
  const logical=()=>layer.evaluate((e,pt)=>{const m=e.getScreenCTM().inverse(),q=new DOMPoint(...pt).matrixTransform(m);return [q.x,q.y];},[cursor[0]-outer.x,cursor[1]-outer.y]);
  const before=await logical();await p.mouse.move(...cursor);await p.keyboard.down('Control');await p.mouse.wheel(0,-100);await p.keyboard.up('Control');
  await p.waitForFunction(()=>Number(document.querySelector('#zoom').value)>2);
  const after=await logical();assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])<1,'wheel cursor anchor '+JSON.stringify([before,after]));
  await p.selectOption('#zoom','fit');await p.setViewportSize({width:480,height:800});
  await p.waitForFunction(()=>{const f=document.querySelector('#publication'),doc=f.contentDocument,paper=doc.querySelector('.qw-print-page');return paper&&paper.getBoundingClientRect().width<=doc.documentElement.clientWidth+1;});
  await count(1);assert.deepEqual(errors,[]);console.log('PASS Backspace sheet/panel, native text editing, Undo/Redo, Delete, 10 zoom presets, wheel anchor, narrow fit');
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
