/* Inspect REAL elements and composite each layer; hidden/deleted/wrong actions and future
   clusters fail independently. No profile/DB access outside Playwright's temporary context.
   node tests/di03-component-buttons.cjs <normal-Office.html> <evidence> [--expect-red]
   Sibling di03-home route tests operate the commands and verify their actual results. */
'use strict';
const fs=require('node:fs/promises'),p=require('node:path'),A=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const file=process.argv[2]&&p.resolve(process.argv[2]),out=process.argv[3]&&p.resolve(process.argv[3]);
const red=process.argv.includes('--expect-red'),edge=process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ids=[['template-create/schedule','example','templates/sheet'],['template-create/writer-blank','launcher-writer-open','templates/writer'],['template-create/slides-blank','template-create/slides-lesson','templates/slides'],['launcher-photo-layer','launcher-photo-open']];
const settle=page=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
function inspect(expected){
 const root=document.querySelector('.dc-editors');if(!root)return {errors:['NO_LAUNCHER']};
 const errors=[],cols=[...root.querySelectorAll('.launcher-editor')],rr=x=>Math.round(x*100)/100;
 const canvas=document.createElement('canvas'),cx=canvas.getContext('2d',{willReadFrequently:true});canvas.width=canvas.height=1;
 const rgba=color=>{cx.clearRect(0,0,1,1);cx.fillStyle='rgba(0,0,0,0)';cx.fillStyle=color;cx.fillRect(0,0,1,1);return Array.from(cx.getImageData(0,0,1,1).data);};
 const over=(top,bottom)=>top.slice(0,3).map((v,i)=>v*top[3]/255+bottom[i]*(1-top[3]/255));
 const effective=(el)=>{const a=[];for(let n=el;n;n=n.parentElement)a.unshift(n);return a.reduce((c,n)=>over(rgba(getComputedStyle(n).backgroundColor),c),[255,255,255]);};
 const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),contrast=(fg,bg)=>{const a=lum(fg),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
 const query='button,a[href],summary,[role="button"],label[for],input[type="button"],input[type="submit"]',vis=b=>!!b&&b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&b.getBoundingClientRect().width>0;
 function probe(b,group){
   const cs=getComputedStyle(b),r=b.getBoundingClientRect(),par=effective(b.parentElement),bg=over(rgba(cs.backgroundColor),par),w=group.getBoundingClientRect().width;
   const borders=['Top','Right','Bottom','Left'].map(k=>({style:cs['border'+k+'Style'],width:parseFloat(cs['border'+k+'Width']),color:cs['border'+k+'Color']}));
   const edge=borders.every(e=>e.width>=.5&&!['none','hidden'].includes(e.style)&&rgba(e.color)[3]>30&&contrast(over(rgba(e.color),bg),bg)>1.03);
   const itemId=[b.dataset.action,b.dataset.template||b.dataset.kind].filter(Boolean).join('/');
   return {itemId,label:(b.getAttribute('aria-label')||b.innerText||b.title||'').trim(),visible:vis(b),tag:b.localName,role:b.dataset.qoCommand,
    rect:[r.x,r.y,r.width,r.height].map(rr),hostWidth:rr(w),widthFraction:w?rr(r.width/w):0,fg:cs.color,ownFill:cs.backgroundColor,compositedParentRGB:par.map(Math.round),compositedFillRGB:bg.map(Math.round),
    allVisibleEdges:edge,border:borders,contrast:rr(contrast(over(rgba(cs.color),bg),bg)),shadow:cs.boxShadow,paintedBox:vis(b)&&w>0&&r.width/w>=.84&&rgba(cs.backgroundColor)[3]>244&&contrast(bg,par)>1.025&&edge,
    icon:!!b.querySelector('svg')&&vis(b.querySelector('svg')),disabled:b.matches(':disabled,[aria-disabled="true"]'),weight:cs.fontWeight,outline:[cs.outlineStyle,cs.outlineWidth,cs.outlineColor]};
 }
 if(cols.length!==4)errors.push('COLUMNS');
 const rows=cols.map((c,i)=>{const buttons=[...c.querySelectorAll(query)].filter(b=>b.hasAttribute('data-action')&&!b.classList.contains('launcher-tile')&&!b.closest('summary'));
 const data=buttons.map(b=>probe(b,c));const sorted=a=>[...a].sort().join(';');
 if(sorted(data.map(b=>b.itemId))!==sorted(expected[i]||[])||data.some(b=>!b.visible||!b.label||b.disabled))errors.push('ACTIONS_'+i);
 const rects=data.map(b=>b.rect);return {data,gaps:rects.slice(1).map((r,k)=>rr(r[1]-rects[k][1]-rects[k][3]))};});
 const all=rows.flatMap(r=>r.data),boxes=all.filter(b=>b.paintedBox).length;
 if(all.length!==11)errors.push('COUNT');if(boxes>0)errors.push('LAUNCHER_BOXES');
 if(all.some(b=>b.visible&&b.contrast<4.5))errors.push('TEXT_CONTRAST');
 const clusters=[];const known=[...document.querySelectorAll('[data-qo-command-group],.d06-open,.d06-templates,.d06-projects,.d06-backup,.d06-doc-actions,.dc-utils,.dc-education,.dc-editors .launcher-editor')];
 // Include unannotated, newly introduced sibling groups in work areas, not just opt-in components. An unmarked group must not evade the regression.
 const inferred=[...document.querySelectorAll('.dc-editors,.dc-education,.dc-support,.dc-utils,.dc-library')].flatMap(root=>[...root.querySelectorAll(query)].map(b=>b.parentElement)).filter(g=>g&&[...g.children].filter(b=>b.matches(query)&&vis(b)).length>=3);
 const groups=[...new Set([...known,...inferred])];
 for(const g of groups){const q=[...g.querySelectorAll(query)].filter(b=>vis(b)&&(!b.closest('[data-qo-command-group]')||b.closest('[data-qo-command-group]')===g));const candidates=q.map(b=>probe(b,g)).filter(b=>b.paintedBox);if(candidates.length>=3)clusters.push({group:g.dataset.qoCommandGroup||g.className,labels:candidates.map(r=>r.label)});}
 if(clusters.length)errors.push('GROUP_BOXES');return {errors,boxes,rows,clusters,cssViewport:[innerWidth,innerHeight],spread:[root.clientWidth,root.getBoundingClientRect().width].map(rr)};
}
async function run(){
 A.ok(file&&out,'usage: html evidence_dir [--expect-red]');await fs.mkdir(out,{recursive:true});
 const source=await fs.readFile(file),report={file:p.basename(file),sha:createHash('sha256').update(source).digest('hex'),mode:red?'EXPECTED_RED':'GREEN',tests:[],mutations:{},browser:'',result:'FAIL'};
 const browser=await chromium.launch({executablePath:edge,headless:true});
 try {
 report.browser=browser.version();const ctx=await browser.newContext({offline:true,viewport:{width:1736,height:885},deviceScaleFactor:1});
 try {const page=await ctx.newPage();await page.goto(pathToFileURL(file).href);await page.locator('.dc-editors .launcher-editor').first().waitFor();
 for(const [w,h] of [[1736,885],[2047,746],[1366,768]]){
 await page.setViewportSize({width:w,height:h});for(const s of await page.locator('.dc-editors details > summary').all()){if(await s.isVisible() && !await s.evaluate(e=>e.parentElement.open))await s.click();}
 await page.mouse.move(0,0);await settle(page);const result=await page.evaluate(inspect,ids);report.tests.push(result);
 A.deepEqual(result.errors,red?['LAUNCHER_BOXES','GROUP_BOXES']:[]);A.equal(result.boxes,red?11:0);
 if(w===1736){const b=await page.locator('.dc-editors').boundingBox();await page.screenshot({path:p.join(out,'launcher-detail-1to1.png'),clip:{x:Math.floor(b.x),y:Math.floor(b.y),width:Math.ceil(b.width),height:Math.ceil(b.height)},scale:'css'});}
 }
 if(!red){
 const button=page.locator('.dc-editors [data-action="launcher-writer-open"]'),which=()=>page.evaluate(inspect,ids).then(r=>r.rows[1].data.find(x=>x.itemId==='launcher-writer-open'));
 await button.scrollIntoViewIfNeeded();const rest=await which();await button.hover();await settle(page);const hot=await which();await page.mouse.down();await settle(page);const pressed=await which();
 await page.mouse.move(0,0);await page.mouse.up();await button.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');await settle(page);const focus=await which();
 A.ok(await button.evaluate(b=>b===document.activeElement&&b.matches(':focus-visible')),'actual keyboard focus');
 report.states={rest,hot,pressed,focus};A.notEqual(hot.ownFill,rest.ownFill,'hover distinct');A.notEqual(pressed.ownFill,hot.ownFill,'press distinct');A.notEqual(focus.outline[0],'none');A.ok(parseFloat(focus.outline[1])>=2);
 for(const state of [hot,pressed,focus]){A.deepEqual(state.rect,rest.rect,'no geometry jitter');A.equal(state.weight,rest.weight,'no weight jump');A.ok(state.contrast>=4.5,'legible active text');}
 for(const [kind,error] of [['hidden','ACTIONS_1'],['wrong-route','ACTIONS_1'],['paint','LAUNCHER_BOXES'],['new-cluster','GROUP_BOXES']]){
 await page.evaluate(k=>{const el=document.querySelector('.dc-editors [data-action="launcher-writer-open"]');window.di03Undo=()=>{};
 if(k==='hidden'){const v=el.hidden;el.hidden=true;window.di03Undo=()=>{el.hidden=v};}
 else if(k==='wrong-route'){const v=el.dataset.action;el.dataset.action='launcher-photo-open';window.di03Undo=()=>{el.dataset.action=v};}
 else{const panel=k==='new-cluster'?document.createElement('section'):el.parentElement;let buttons=[el];if(k==='new-cluster'){panel.className='unknown-future-group';panel.style.cssText='position:fixed;inset:30px auto auto 30px;width:200px;background:#d9dddd;z-index:2000';buttons=['A','B','C'].map(t=>{const b=document.createElement('button');b.textContent=t;panel.append(b);return b});document.querySelector('.dc-library').append(panel);}
 const save=buttons.map(b=>b.getAttribute('style'));for(const b of buttons)b.style.cssText+=';display:block!important;width:100%!important;background:#fff!important;border:1px solid #87909a!important;';
 window.di03Undo=()=>{if(k==='new-cluster')panel.remove();else buttons.forEach((b,i)=>{save[i]==null?b.removeAttribute('style'):b.setAttribute('style',save[i])})};}
 },kind);
 const got=await page.evaluate(inspect,ids);report.mutations[kind]=got.errors;A.ok(got.errors.includes(error),'mutation '+kind+' should fail '+error);
 await page.evaluate(()=>{window.di03Undo();delete window.di03Undo});}
 }
 report.result=report.mode;
 }finally{await ctx.close();}
 }catch(err){report.error=err.message;throw err;}
 finally{await browser.close();await fs.writeFile(p.join(out,'components-measurements.json'),JSON.stringify(report,null,2));console.log(report.result,report.sha,report.tests.map(r=>r.boxes),report.error||'');}
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={inspect,ids};
