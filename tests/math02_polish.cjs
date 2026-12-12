const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch(),out='evidence/math-02';
 try{
  fs.mkdirSync(out,{recursive:true});
  const p=await b.newPage({offline:true,colorScheme:'light',viewport:{width:1440,height:960}});
  p.setDefaultTimeout(4000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(()=>qwEquationEditor("F_{A}=\\frac{\\rho ga^{3}}{\\sqrt{\\frac{x}{y}}}",()=>{}));
  const dialog=p.locator('.qw-equation-editor'),l=s=>dialog.locator(s);
  const field=l('[data-node=frac] [data-node=frac] input').last();
  const box=()=>dialog.boundingBox(),initial=await box();
  for(const k of ['frac','sqrt','root','vec','cases'])assert.equal(await l('[data-eq-tool='+k+'] svg').count(),1);
  assert.equal(await l('.qw-eq-tools :is(button,select):not([title])').count(),0);
  const undo=await l('[data-eq-undo]').boundingBox(),redo=await l('[data-eq-redo]').boundingBox();
  assert.ok(redo.x-undo.x-undo.width<10&&redo.y===undo.y);
  const equal=async()=>{
   const a=await l('[data-eq-build]').boundingBox(),c=await l('[data-eq-preview]').boundingBox();
   assert.equal(a.height,c.height);
  };
  await equal();await field.fill('');assert.deepEqual(await box(),initial);
  await field.fill('y');assert.deepEqual(await box(),initial);
  assert.ok(await field.evaluate(e=>document.activeElement===e&&getComputedStyle(e).outlineStyle==='solid'&&getComputedStyle(e).caretColor!=='transparent'));
  assert.ok(await l('[data-eq-build]').evaluate(e=>e.scrollHeight<=e.clientHeight&&e.scrollWidth<=e.clientWidth));
  await dialog.screenshot({path:out+'/polished.png'});
  await p.setViewportSize({width:430,height:760});await equal();
  assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await l('[data-eq-cancel]').click();
  await p.evaluate(()=>qwEquationEditor('\\frac{'+('a+'.repeat(80))+'b}{\\sqrt[3]{\\frac{x}{y}}}',()=>{}));
  await equal();
  for(const s of ['[data-eq-build]','[data-eq-preview]']){
   assert.ok(await l(s).evaluate(e=>{
    e.scrollLeft=0;const left=e.firstElementChild.getBoundingClientRect().left>=e.getBoundingClientRect().left;
    e.scrollLeft=e.scrollWidth;return left&&e.firstElementChild.getBoundingClientRect().right<=e.getBoundingClientRect().right+1;
   }));
  }
  const degree=l('[data-node=root]>.qw-eq-slot').last(),radicand=l('[data-node=root]>.qw-eq-slot').first();
  assert.ok((await degree.boundingBox()).x+(await degree.boundingBox()).width<=(await radicand.boundingBox()).x);
  await l('[data-eq-cancel]').click();
  await p.evaluate(()=>qwEquationEditor('\\begin{cases}'+Array(8).fill('\\frac{a}{b}').join('\\\\')+'\\end{cases}',()=>{}));
  await equal();
  for(const s of ['[data-eq-build]','[data-eq-preview]']){
   assert.ok(await l(s).evaluate(e=>{
    e.scrollTop=0;const first=e.firstElementChild.getBoundingClientRect().top>=e.getBoundingClientRect().top-1;
    e.scrollTop=e.scrollHeight;return first&&e.firstElementChild.getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom+1;
   }));
  }
  assert.deepEqual(errors,[]);console.log('PASS icon hints, undo/redo, focus, stable equal panes, nested and wide formulas at 1440 and 430 px');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
