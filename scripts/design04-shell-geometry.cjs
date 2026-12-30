/* Actual offline entry, fresh private Edge/Chromium context; no personal browser sessions. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
const file=path.resolve(process.argv[2]||'dist/index.html');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{})});try{
 for(const [width,height] of [[1366,768],[1920,1080],[2047,746]]){
  const ctx=await browser.newContext({viewport:{width,height}});try{
   const p=await ctx.newPage();await p.goto(pathToFileURL(file).href);const nav=p.locator('.qo-unified-shell .modules');await nav.waitFor();await p.evaluate(()=>document.fonts.ready);
   const beyond=await nav.evaluate(n=>{const box=n.getBoundingClientRect();return [...n.querySelectorAll('button[data-action="route"]')].filter(b=>{const r=b.getBoundingClientRect();return r.left<box.left-1||r.right>box.right+1;}).map(b=>b.dataset.target);});
   await p.locator('.qo-layout-toggle').click();await p.locator('[data-layout-nav]').selectOption('vertical');await p.keyboard.press('Escape');
   const broken=await nav.evaluate(n=>{
    const out=[];for(const label of n.querySelectorAll('button.module>span')){
     const node=label.firstChild;if(!node||node.nodeType!==3)continue;
     for(const m of node.textContent.matchAll(/\S+/gu)){const r=document.createRange();r.setStart(node,m.index);r.setEnd(node,m.index+m[0].length);
      const rc=[...r.getClientRects()];if(new Set(rc.map(b=>Math.round(b.top))).size>1||rc.some(b=>b.right>label.closest('button').getBoundingClientRect().right+1))out.push(m[0]);
     }
    }return out;
   });console.log(JSON.stringify({width,height,offscreen:beyond,splitOrOverflow:broken}));assert.deepEqual(beyond,[],width+'px hidden horizontal routes');assert.deepEqual(broken,[],width+'px split vertical words');
  }finally{await ctx.close();}
 }
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
