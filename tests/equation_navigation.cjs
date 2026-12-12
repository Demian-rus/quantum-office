const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const out=process.env.QO_TEST_OUTPUT_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'qo-equation-'));
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch(),ctx=await b.newContext({offline:true,viewport:{width:1440,height:900},
  ...(process.env.QO_VIDEO?{recordVideo:{dir:out,size:{width:1280,height:800}}}:{})});
 const p=await ctx.newPage(),video=p.video(),errors=[];p.setDefaultTimeout(5000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const l=s=>p.locator(s),click=s=>l(s).click(),key=k=>p.keyboard.press(k),type=v=>p.keyboard.insertText(v);
 const tool=k=>click('[data-eq-tool='+k+']'),build=l('[data-eq-build]'),fields=build.locator('input'),outer=build.locator(':scope > .qw-eq-slot > input');
 const code=()=>l('[data-eq-code] textarea').inputValue(),preview=()=>l('[data-eq-preview] math').innerHTML();
 const pos=()=>fields.evaluateAll(ns=>[ns.indexOf(document.activeElement),document.activeElement.selectionStart,document.activeElement.selectionEnd]);
 const wait=()=>video?p.waitForTimeout(380):Promise.resolve();
 async function steps(...actions){
  for(const a of actions){
   if(a.startsWith('#'))await tool(a.slice(1));
   else if(a.startsWith(':'))await key(a.slice(1));
   else if(a==='cos')await l('[data-eq-symbol]').last().selectOption(a);
   else await type(a);
  }
 }
 async function traverse(){
  const initial=[await code(),await preview()],lengths=await fields.evaluateAll(ns=>ns.map(n=>n.value.length));
  await fields.first().click();await key('Home');
  const stops=lengths.flatMap((n,i)=>Array.from({length:n+1},(_,j)=>[i,j,j]));
  for(const [i,s] of stops.entries()){assert.deepEqual(await pos(),s);if(i+1<stops.length)await key('ArrowRight');}
  for(const [i,s] of stops.reverse().entries()){assert.deepEqual(await pos(),s);if(i+1<stops.length)await key('ArrowLeft');}
  assert.deepEqual([await code(),await preview()],initial);
 }
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(async()=>{const r=await qwBankOpen(),task=qwTask('short');task.prompt='Вычислите.';await r.createTask({id:'fraction',subject:'physics',task});route('bank');});
  await click('[data-bank-edit=fraction]');
  const open=async()=>{await click('[data-bank-live=prompt]');await key('End');const menu=l('[data-bank-format-select=formula]');if(!await menu.isVisible())await p.getByRole('button',{name:'Ещё ▾',exact:true}).click();await menu.selectOption('math');await build.waitFor();};
  await open();await steps('#frac','a',':ArrowDown','b',':ArrowRight','#frac','c',':ArrowDown','d');
  assert.equal(await code(),'\\frac{a}{b}\\frac{c}{d}');await wait();
  await traverse();await wait();
  await outer.first().click();await type('x+');await wait();
  await fields.nth(1).click();await key('End');await key('ArrowDown');assert.deepEqual(await pos(),[2,1,1]);
  await key('ArrowUp');assert.deepEqual(await pos(),[1,1,1]);
  await steps(':ArrowDown',':ArrowRight');assert.deepEqual(await pos(),[3,0,0]);await wait();await type('+');await wait();
  await key('Backspace');await key('Control+z');await key('Control+y');await outer.nth(1).click();await type('+');
  await outer.last().click();await type('=y');await wait();
  const expected='x+\\frac{a}{b}+\\frac{c}{d}=y';assert.equal(await code(),expected);
  assert.equal(await l('[data-eq-preview] mfrac').count(),2);await click('[data-eq-apply]');
  await click('[data-qw-action=bank-edit-save]');await l('[data-bank-edit=fraction]').waitFor();
  await p.reload();await p.evaluate(()=>route('bank'));await click('[data-bank-edit=fraction]');
  await l('[data-bank-live=prompt] [data-qw-live-atom]').dblclick();assert.equal(await code(),expected);await traverse();
  await click('[data-eq-cancel]');await click('[data-qw-action=bank-edit-back]');
  await p.evaluate(()=>route('work'));await click('[data-qw-action=quick-add][data-type=short]');await open();
  await steps('#sqrt','x',':ArrowRight','#sqrt','y',':ArrowRight');await outer.first().click();await type('z');
  assert.equal(await code(),'z\\sqrt{x}\\sqrt{y}');await traverse();await click('[data-eq-apply]');
  await l('[data-bank-live=prompt] [data-qw-live-atom]').dblclick();assert.equal(await code(),'z\\sqrt{x}\\sqrt{y}');await click('[data-eq-cancel]');
  for(const [actions,expected] of [
   [['#sqrt','x',':ArrowRight','#sqrt','y'],'\\sqrt{x}\\sqrt{y}'],
   [['x','#sup','2',':ArrowRight','y','#sup','3'],'{x}^{2}{y}^{3}'],
   [['#frac','#sqrt','x',':ArrowRight',':ArrowDown','y','#sup','2'],'\\frac{\\sqrt{x}}{{y}^{2}}'],
   [['m','#vec','g',':ArrowRight','cos','α'],'m\\vec{g}\\mathrm{cos}α'],
   [['#frac','mv','#sup','2',':ArrowRight',':ArrowDown','2',':ArrowRight','+','#frac','kx','#sup','2',':ArrowRight',':ArrowDown','2'],'\\frac{m{v}^{2}}{2}+\\frac{k{x}^{2}}{2}'],
   [['x','#sup','2',':ArrowRight','y','#sup','3',':ArrowRight','='],'{x}^{2}{y}^{3}='],
   [['#vec','a',':ArrowRight','#vec','b',':ArrowRight'],'\\vec{a}\\vec{b}'],
   [['#frac','x',':ArrowDown','y',':ArrowRight','#sqrt','z'],'\\frac{x}{y}\\sqrt{z}'],
   [['#frac','#sqrt','x',':ArrowRight',':ArrowDown','y','#sup','2',':ArrowRight',':ArrowRight','+z'],'\\frac{\\sqrt{x}}{{y}^{2}}+z'],
   [['#sub','#vec','F',':ArrowRight',':ArrowRight','1',':ArrowRight','+','#sub','#vec','F',':ArrowRight',':ArrowRight','2',':ArrowRight'],'{\\vec{F}}_{1}+{\\vec{F}}_{2}'],
   [['#sqrt','#sqrt','x',':ArrowRight',':ArrowRight','+y'],'\\sqrt{\\sqrt{x}}+y']
  ]){
   await p.evaluate(()=>{qwEquationEditor('',()=>{});});await steps(...actions);assert.equal(await code(),expected);await traverse();
   if(expected==='\\vec{a}\\vec{b}'){
    await outer.first().click();await type('m');await outer.nth(1).click();await type('+');
    assert.equal(await code(),'m\\vec{a}+\\vec{b}');
   }
   await click('[data-eq-cancel]');
  }
  assert.deepEqual(errors,[]);console.log('PASS equation navigation');
 }finally{await ctx.close();if(video)await video.saveAs(path.join(out,'cursor.webm'));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
