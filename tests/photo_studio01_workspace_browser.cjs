'use strict';
/* Synthetic isolated browser contexts; never attach to the user's profile. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
(async()=>{
 const entry=path.resolve(process.argv[2]||'Quantum-Office.html'),dir=process.argv[3]||fs.mkdtempSync(path.join(os.tmpdir(),'qx-photo-ui-')),file=pathToFileURL(entry).href;
 fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),tests=[],errors=[];
 try{
 for(const [physical,height,zoom] of [[1366,768,1],[2047,746,1],[1024,768,1],[1366,768,1.25],[1024,768,1.5]]){
 const cw=Math.floor(physical/zoom),context=await b.newContext({viewport:{width:cw,height:Math.floor(height/zoom)},deviceScaleFactor:zoom}),p=await context.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e.message)));
 try{
 await p.goto(file);await p.locator('[data-action=route][data-target=photo]').first().click();await p.locator('.ps-home .ps-card-open').first().waitFor();
 const h=await p.evaluate(()=>{const home=document.querySelector('.ps04-home'),box=s=>home.querySelector(s).getBoundingClientRect(),cmd=box('.ps04-commands'),head=box('.ps04-head'),tile=box('.ps-card-open');return {w:innerWidth,toolbar:head.height,ribbon:cmd.height,firstCard:tile.top,gutter:cmd.top-head.bottom,bodyOverflow:document.documentElement.scrollWidth>innerWidth+1,clippedActions:[...home.querySelectorAll('.ps04-commands button')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length};});
 assert.ok(h.ribbon<=44+1,'gallery commands too tall '+JSON.stringify(h));assert.ok(h.gutter>=0&&h.gutter<=20,'gallery gutter '+JSON.stringify(h));assert.ok(h.firstCard<Math.floor(height/zoom)-30,'art should be visible without scrolling');assert.equal(h.bodyOverflow,false);assert.equal(h.clippedActions,0);
 const home=p.locator('[data-ps-act=view-all]'),projects=p.locator('[data-ps-act=view-projects]').first();await home.focus();await p.keyboard.press('Tab');assert.equal(await projects.evaluate(el=>document.activeElement===el),true);await p.keyboard.press('Enter');assert.equal(await projects.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.ps04-projects').isVisible(),true);assert.equal(await home.getAttribute('aria-pressed'),'false');await p.keyboard.press('Shift+Tab');await p.keyboard.press('Enter');assert.equal(await home.getAttribute('aria-pressed'),'true');
 const search=p.locator('.ps-home [data-ps-query]');await search.fill('неизвестный-макет-000');assert.equal(await p.locator('.ps-home article.ps-card:not([hidden])').count(),0);await search.fill('');assert.ok(await p.locator('.ps-home article.ps-card:not([hidden])').count()>=1);
 if(physical===1366&&zoom===1)await p.screenshot({path:path.join(dir,'gallery-1366.png')});
 await p.locator('.ps-home [data-ps-template=calculator]').click();await p.locator('dialog [value=copy]').click();await p.locator('#qo-photo-canvas').waitFor();
 const editor=p.locator('.qs-studio'),fit=editor.locator('[data-action=photo-fit]');await fit.click();
 const art=await p.evaluate(()=>{const e=document.querySelector('#qo-photo-canvas'),s=document.querySelector('#qs-stage'),r=e.getBoundingClientRect(),t=s.getBoundingClientRect(),sel=document.querySelector('.qs-studio .qo-work-tab.active'),name=document.querySelector('.ps-top-name strong,.ps02-doc-name strong,.ps02-name strong,[data-ps02-docname]');return {logical:[e.width,e.height],frame:[r.width,r.height],stage:[t.width,t.height],name:name?.textContent,tab:sel?.textContent,overflow:document.documentElement.scrollWidth>innerWidth+1,unnamed:[...document.querySelectorAll('.qs-studio [data-ps-act]')].filter(b=>!(b.getAttribute('aria-label')||b.title||b.textContent.trim())).length}});
 const hit=await p.evaluate(()=>{const add=document.querySelector('[data-ps-act=add]'),pages=document.querySelector('.ps-pages').getBoundingClientRect(),footer=document.querySelector('.qs-bottom .qs-zoom').getBoundingClientRect(),r=add.getBoundingClientRect(),status=document.querySelector('[data-ps-draft-status],[data-ps-draft]'),sr=status.getBoundingClientRect();return {pagesRight:pages.right,zoomLeft:footer.left,addReceivesPointer:add.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),statusVisible:sr.width>0&&sr.height>0&&!!status.textContent.trim()}});
 assert.ok(hit.pagesRight<=hit.zoomLeft+1,'Page strip overlaps the zoom controls: '+JSON.stringify(hit));assert.ok(hit.addReceivesPointer,'The visible page-add control is covered: '+JSON.stringify(hit));assert.ok(hit.statusVisible,'Draft save status hidden: '+JSON.stringify(hit));
 assert.deepEqual(art.logical,[1280,720]);assert.ok(art.frame.every(x=>x>20));assert.ok(art.stage.every(x=>x>40));assert.ok(art.name);assert.equal(art.overflow,false);assert.equal(art.unnamed,0);
 if(physical===1024&&zoom===1.5)await p.screenshot({path:path.join(dir,'editor-1024-150.png')});tests.push({physical,zoom,h,hit,art});
 }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);console.log('Photo workspace UI PASS '+tests.length+' cases');
 }finally{fs.writeFileSync(path.join(dir,'workspace-ui.json'),JSON.stringify({entry:path.basename(entry),sha256:createHash('sha256').update(fs.readFileSync(entry)).digest('hex'),tests,errors},null,2));await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
