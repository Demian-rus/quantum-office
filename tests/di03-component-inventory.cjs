/* This is a painted-control INVENTORY, not a workflow acceptance test.
   Open ordinary HTML in isolated synthetic browser contexts. Local scene handlers and command
   results are verified separately. Audit only chrome, not documents, spreadsheet cells, SVG
   geometry, or HTML in authored exercises. Exported inspectChrome works in a dialog/Ink frame. */
'use strict';
const fs=require('node:fs/promises'),p=require('node:path'),A=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
function inspectChrome(){
 const q='button,summary,a[href],label[for],label:has(input[type=file]),[role="button"],[role="tab"],[role="radio"],[role="switch"],[role="menuitem"],input[type="button"],input[type="submit"],input[type="image"]';
 const inked='[contenteditable="true"],.qw-print-page,.print-page,.qw-work-page,.qo-slide-canvas,.qs-photo-stage,svg:not(.qo-top-icon)';
 const active=e=>e.matches('[aria-current="page"],[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"]');
 const tag=e=>e.tagName==='LABEL'?'label→'+((e.control||e.querySelector('input'))?.type||'missing'):e.tagName==='A'?'link':e.tagName.toLowerCase()+(e.hasAttribute('role')?'['+e.getAttribute('role')+']':'');
 const counts={},families={},patternCounts={},roleIssues=[],sample={};
 const canvas=document.createElement('canvas'),cx=canvas.getContext('2d',{willReadFrequently:true});canvas.width=canvas.height=1;
 const rgba=s=>{cx.clearRect(0,0,1,1);cx.fillStyle='rgba(0,0,0,0)';cx.fillStyle=s;cx.fillRect(0,0,1,1);return Array.from(cx.getImageData(0,0,1,1).data);};
 const over=(t,b)=>t.slice(0,3).map((v,i)=>v*t[3]/255+b[i]*(1-t[3]/255));
 const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const bg=e=>{let chain=[];for(let n=e;n;n=n.parentElement)chain.unshift(n);return chain.reduce((c,n)=>over(rgba(getComputedStyle(n).backgroundColor),c),[255,255,255]);};
 for(const e of document.querySelectorAll(q)){
   if(e.closest(inked)||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||!e.getBoundingClientRect().width)continue;
   if(e.tagName==='LABEL'&&(e.control||e.querySelector('input'))?.type!=='file')continue;
   const pat=tag(e),r=e.dataset.qoCommand||'source component',cls=e.classList[0]||'(unclassed)',k=r+': '+pat+'.'+cls,disabled=e.matches(':disabled,[aria-disabled="true"]'),selected=active(e);
   counts[r]=(counts[r]||0)+1;patternCounts[pat]=(patternCounts[pat]||0)+1;
   let name=e.getAttribute('aria-label')||e.innerText||e.title||e.getAttribute('value')||'';
   name=name.trim().replace(/\s+/g,' ').slice(0,90);families[k]=(families[k]||0)+1;
   if(!sample[k])sample[k]={name,selected,disabled};
   if(!e.dataset.qoCommand)continue;
   const c=getComputedStyle(e),b=bg(e),f=over(rgba(c.color),b),cr=(Math.max(lum(f),lum(b))+.05)/(Math.min(lum(f),lum(b))+.05);
   const id=e.dataset.action||e.id||Object.keys(e.dataset).filter(x=>x!=='qoCommand')[0]||cls;
   if(!name||(!disabled&&cr<4.45))roleIssues.push({r,id,name,disabled,selected,contrast:Math.round(cr*100)/100,fill:b.map(Math.round),fg:c.color,ownFill:c.backgroundColor});
 }
 return {url:location.protocol,routeMark:document.querySelector('.modules [aria-current=page]')?.getAttribute('data-target')||null,renderedDialog:document.querySelector('dialog[open],[role=dialog]')?.className||null,fileInputs:[...document.querySelectorAll('input[type=file]')].map(e=>({id:e.id,visible:e.checkVisibility(),accept:e.accept,labels:[...(e.labels||[])].map(l=>(l.innerText||'').trim().slice(0,40))})),activeModal:document.querySelector(':modal')?.className||null,counts,patternCounts,families,sample,roleIssues};
}
async function run(){
 const [name,outArg]=process.argv.slice(2);A.ok(name&&outArg,'<normal.html> <evidence directory>');const file=p.resolve(name),out=p.resolve(outArg),report={scope:'Rendered landmarks/controls on empty ordinary workspace. Not nested-command acceptance; see route-specific tests.',sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),scenes:[],exceptions:[],remarks:[]};
 await fs.mkdir(out,{recursive:true});const {qaDefault,qaPalette,QA_STORE}=await import('../src/core/appearance.js');
 const edge=process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';const b=await chromium.launch({executablePath:edge,headless:true});
 try {
 for(const theme of ['classic','dark','custom']){
  const s=qaDefault();s.choice=theme;if(theme==='custom'){s.custom={...qaPalette('mineral'),accent:'#634895',secondary:'#805533',hover:'#E3DDEB',pressed:'#D8CFE2'};s.density='compact';}
  const ctx=await b.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,offline:true});try{
   await ctx.addInitScript(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:QA_STORE,state:s});const page=await ctx.newPage();await page.goto(pathToFileURL(file).href);
   await page.locator('.dc-editors').waitFor();
   for(const target of ['home','sheet','writer','slides','photo','bank','studio','illustrations','work','diagnostics']){
    const accessible=await page.evaluate(t=>{if(typeof route!=='function')return false;if(t==='diagnostics'&&!document.querySelector('[data-target="diagnostics"]'))return false;route(t);return true;},target);
    if(!accessible){report.remarks.push(theme+': '+target+' has no verified route here; use teaching suite.');continue;}
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
    const actualTheme=await page.evaluate(()=>document.documentElement.dataset.qoAppearance),actualView=await page.evaluate(()=>document.querySelector('main')?.className||document.querySelector('.modules [aria-current]')?.getAttribute('data-target')||'unknown');
    A.equal(actualTheme,theme);const row=await page.evaluate(inspectChrome);A.equal(row.routeMark,target,'actual selected module instead of a hidden/stale screen');report.scenes.push({theme,target,actualView,...row});
    if(theme==='classic' && target==='sheet'){
      // Synthetic document content makes the two non-button interaction handles and real anchor appear.
      // Do not activate external links. Only the shape/semantics and the actual reachable handles are reported.
      await page.evaluate(()=>{setCell(sheet(),'A1','Категория');setCell(sheet(),'B1','Значение');setCell(sheet(),'A2','A');setCell(sheet(),'B2','2');setCell(sheet(),'A3','B');setCell(sheet(),'B3','5');setCell(sheet(),'D5','https://example.invalid/synthetic-source');changed();setSelection('A1');createSelectedChart('line');});
      const handles=page.locator('[data-chart-resize][role="button"]');await handles.first().waitFor();
      const anchors=page.locator('a.qo-cell-link');const grid=page.locator('#grid-fill-handle');
      A.ok(await anchors.count(),'real action anchor in populated grid');A.ok(await handles.count(),'chart resize handle');
      const info=async loc=>loc.first().evaluate(e=>({tag:e.tagName,role:e.getAttribute('role'),tabIndex:e.tabIndex,label:e.getAttribute('aria-label'),visible:e.checkVisibility(),href:e.getAttribute('href'),rel:e.getAttribute('rel'),box:[e.offsetWidth,e.offsetHeight],cursor:getComputedStyle(e).cursor}));
      await page.locator('#name-box').fill('C8');await page.locator('#name-box').press('Enter');await grid.waitFor();
      report.exceptions.push({view:'Sheets: synthetic selected cell/chart',chart:await info(handles),autofill:await info(grid),link:await info(anchors),operation:'Visual/semantic inventory only; no external navigation. See stable-autofill-gesture for pointer and cancellation tests.'});
    }
   }
  }finally{await ctx.close();}
 }
 }finally{await b.close();await fs.writeFile(p.join(out,'control-inventory.json'),JSON.stringify(report,null,2));}
 if(report.scenes.some(s=>s.roleIssues.length))process.exitCode=1; console.log(report.scenes.length+' rendered screens. Role warnings: '+JSON.stringify(report.scenes.filter(s=>s.roleIssues.length).map(s=>[s.theme,s.target,s.roleIssues.length])));
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={inspectChrome};
