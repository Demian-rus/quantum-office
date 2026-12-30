/* DI05 live contract. Defaults to the real standalone built by 'npm run check'.
   Local, fresh contexts; no document/profile/OS writes outside explicit evidence directory.
   'motion-only' is a partial development run, not the complete release gate. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const file=path.resolve(process.argv[2]||'Quantum-Office.html'),evidence=process.argv[3]&&path.resolve(process.argv[3]),motionOnly=process.argv.includes('--motion-only'),base=process.argv.includes('--baseline'),img=evidence&&!process.argv.includes('--no-images');
const report={file:path.basename(file),sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),mode:base?'baseline':motionOnly?'motion-only':'full',states:[],mutations:[],errors:[]};
function inspectButtons(container){
 // For an unregistered component a made-up class/id alone is not proof of styling.
 // Match the declared local hook in actual CSSOM, not a global button reset.
 const doc=container.ownerDocument,localSelectors=[];const collect=rules=>{for(const r of rules){if(r.selectorText&&r.style&&/background|border|padding|color|font|width|height|outline/.test(r.style.cssText))localSelectors.push(r.selectorText);else if(r.cssRules)collect(r.cssRules);}};
 const knownHook=e=>{if(!localSelectors.length){for(const sheet of doc.styleSheets){try{collect(sheet.cssRules);}catch{}}}
 const keys=[...e.classList].map(c=>'.'+CSS.escape(c));if(e.id)keys.push('#'+CSS.escape(e.id));if(!keys.length)return false;
 return localSelectors.some(s=>keys.some(k=>s.includes(k))&&(()=>{try{return e.matches(s)}catch{return false}})());};
 return [...container.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0&&e.checkVisibility({checkVisibilityCSS:true})).map(e=>{
 const name=(e.ariaLabel||e.textContent||e.title||'').trim()||e.title||'';const b=e.getBoundingClientRect(),cs=getComputedStyle(e),issues=[];
 if(!name&&!((e.getAttribute('aria-labelledby')||'').split(/\s+/).some(id=>doc.getElementById(id)?.textContent.trim())))issues.push('NO_NAME');if(e.hasAttribute('data-qo-command')&&!['launch','primary','command','danger','mode','tool'].includes(e.dataset.qoCommand))issues.push('UNKNOWN_ROLE');
 if(!e.hasAttribute('data-qo-command')&&!e.hasAttribute('role')&&!e.hasAttribute('aria-expanded')&&!e.hasAttribute('aria-pressed')&&cs.appearance==='auto'&&!knownHook(e))issues.push('RAW_CONTROL');
 if(b.height<12||b.width<12)issues.push('TINY_HIT');
 return {name,action:e.dataset.action||e.id||e.dataset.q5Lesson||'',role:e.dataset.qoCommand||e.getAttribute('role'),rect:[b.width,b.height],fg:cs.color,bg:cs.backgroundColor,issues};});
}
function catalogue(el){
 if(!el||!el.open)return ['CATALOG_NOT_OPEN'];const rows=[...el.querySelectorAll('[data-q5-lesson]')];
 if(rows.length!==3||!['motion','roots','battery'].every(k=>rows.some(r=>r.dataset.q5Lesson===k)))return ['CATALOG_EXAMPLES_MISSING'];
 const ok=(r,sel)=>{const x=r.querySelector(sel);return x&&x.getBoundingClientRect().width>0&&x.checkVisibility({checkVisibilityCSS:true});};
 return rows.flatMap(r=>['.qo-sample-art svg','.qo-sample-subject','.qo-sample-title','.qo-sample-brief','.qo-sample-launch'].filter(s=>!ok(r,s)).map(s=>r.dataset.q5Lesson+': '+s+' absent'));
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 if(evidence)fs.mkdirSync(evidence,{recursive:true});
 const explicit=process.env.QO_CHROME_BIN||['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(f=>fs.existsSync(f));
 const browser=await chromium.launch({executablePath:explicit,headless:true});report.browser=browser.version();const url=pathToFileURL(file).href;
 try{
 const ctx=await browser.newContext({offline:true,viewport:{width:1366,height:768},deviceScaleFactor:1}),p=await ctx.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>report.errors.push(e.message));await p.goto(url);
 const b=p.locator('.dc-editors [data-action=template-create][data-template=writer-blank]'),next=b.locator('xpath=following-sibling::button[1]');
 await b.scrollIntoViewIfNeeded();await p.mouse.move(1,1);await p.evaluate(()=>document.fonts.ready);
 const rowBox=await b.boundingBox(),adj=await next.boundingBox();
 const clip={x:Math.floor(Math.max(0,rowBox.x-3)),y:Math.floor(Math.max(0,rowBox.y-5)),width:Math.ceil(rowBox.width+9),height:Math.ceil(rowBox.height+13)};
 const pic=async(name)=>{if(img)await p.screenshot({path:path.join(evidence,name+'.png'),clip,scale:'css'});};
 const inspect=async()=>b.evaluate(el=>{const part=el.querySelector('.dc-row-caption'),bs=el.getBoundingClientRect(),cs=part.getBoundingClientRect();return {outer:[bs.x,bs.y,bs.width,bs.height],inner:[cs.x,cs.y,cs.width,cs.height],offset:parseFloat(getComputedStyle(part).top)||0,transition:getComputedStyle(part).transitionDuration,hot:el.hasAttribute('data-qo-mouse-hot'),focus:el.matches(':focus-visible')};});
 await pic('01-rest');const rest=await inspect();await b.evaluate(el=>{window.__di05frames=[];const part=el.querySelector('.dc-row-caption');const record=()=>{const r=el.getBoundingClientRect();window.__di05frames.push({t:performance.now(),y:part.getBoundingClientRect().y,outer:r.y,hot:el.hasAttribute('data-qo-mouse-hot'),active:el.matches(':active')});};el.addEventListener('pointerover',()=>{let start=performance.now();const tick=()=>{record();if(performance.now()-start<550)requestAnimationFrame(tick);};tick()},{once:true});return true;});
 await b.hover();const a=await inspect();await pic('02-moving');await wait(190);await pic('03-held');const h=await inspect();report.motion={rest,start:a,settled:h,frames:await p.evaluate(()=>window.__di05frames)};
 if(base){A.equal(h.offset,0);A.equal(h.inner[1],rest.inner[1]);report.result='BASELINE_NO_LIFT';return;}
 A.ok(h.offset<=-1&&h.offset>=-2,'surface has perceptible measured lift');A.deepEqual(h.outer,rest.outer,'hit geometry unchanged');A.deepEqual(await next.boundingBox(),adj,'neighbour unchanged');A.ok(report.motion.frames.some(f=>f.y<rest.inner[1]-.02&&f.y>h.inner[1]+.02),'real RAF intermediate frame');
 await p.mouse.down();await wait(104);const pressed=await inspect();A.ok(Math.abs(pressed.offset)<.02);A.equal(pressed.transition,'0.085s');await pic('04-pressed');
 await p.mouse.move(1,1);await p.mouse.up();await wait(170);await pic('05-return');const end=await inspect();A.deepEqual(end.outer,rest.outer);A.deepEqual(end.inner,rest.inner);report.motion.pressed=pressed;report.motion.return=end;
 let edgeHits=[];for(const y of [rowBox.y+.4,rowBox.y+rowBox.height-.4]){for(const t of [.06,.2,.4,.6,.8,.93]){const x=rowBox.x+t*rowBox.width;await p.mouse.move(x,y);edgeHits.push(await b.evaluate((b,{x,y})=>b.contains(document.elementFromPoint(x,y)),{x,y}));}}
 A.ok(edgeHits.every(Boolean));report.motion.edgeHits=edgeHits.length;const sweep=[];for(const btn of await p.locator('.dc-editors .dc-editor-row').all()){const r=await btn.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);sweep.push(await btn.evaluate(async(el)=>{await new Promise(r=>requestAnimationFrame(r));const z=el.getBoundingClientRect(),at=document.elementFromPoint(z.x+z.width/2,z.y+z.height/2);return {label:(el.innerText||el.title).trim(),hit:el.contains(at),actual:at?.className,hot:el.hasAttribute('data-qo-mouse-hot'),count:document.querySelectorAll('[data-qo-mouse-hot]').length};}));}report.motion.sweep=sweep;A.ok(sweep.every(s=>s.hit&&s.hot&&s.count===1),JSON.stringify(sweep));report.motion.rapidRowSwitches=sweep.length;await b.focus();await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');A.ok(await b.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle!=='none'));
 const buttons=await p.locator('.dc-editors').evaluate(inspectButtons);A.deepEqual(buttons.flatMap(x=>x.issues),[]);report.states.push({name:'Creative / editor launches',controls:buttons});
 await p.emulateMedia({reducedMotion:'reduce'});await p.mouse.move(0,0);await b.hover();await wait(170);
 const noMove=async()=>{const s=await inspect();return s.offset===0&&s.inner[1]===rest.inner[1]&&!s.hot;};
 A.ok(await noMove());const bad=await p.addStyleTag({content:'@media(prefers-reduced-motion:reduce){.dc-row-caption{position:relative!important;top:-3px!important;transition:top 160ms!important}}'});await wait(180);A.equal(await noMove(),false);await bad.evaluate(e=>e.remove());await wait(180);A.ok(await noMove());report.mutations.push('reduced motion: unchanged -> forced -3 px detected -> back to zero');
 await p.emulateMedia({reducedMotion:'no-preference'});await p.mouse.move(0,0);await b.hover();await wait(170);await b.dispatchEvent('pointerover',{pointerType:'pen'});A.equal((await inspect()).offset,0);A.equal((await inspect()).transition,'0s');report.motion.pen='Synthetic PointerEvent disables lift (not physical pen)';
 await p.mouse.move(0,0);await b.hover();await p.mouse.down();await p.mouse.up();await p.locator('[data-qo-office=writer]').waitFor();report.motion.pressDuringHover='actual new Writer document opened';
 await ctx.close();
 const touch=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:1024,height:768},offline:true}),tp=await touch.newPage();await tp.goto(url);const tt=tp.locator('.dc-editors [data-template=writer-blank]');await tt.dispatchEvent('pointerover',{pointerType:'touch'});A.equal(await tt.getAttribute('data-qo-mouse-hot'),null);report.motion.coarse=await tp.evaluate(()=>matchMedia('(pointer:coarse)').matches);A.ok(report.motion.coarse);await touch.close();
 if(motionOnly){report.result='MOTION_PASS';return;}
 const ext=await browser.newContext({offline:true,viewport:{width:1366,height:768}}),q=await ext.newPage();q.setDefaultTimeout(8000);await q.goto(url);
 for(const [key,picker,fixture] of [['writer','#qo-writer-file','period.qdoc'],['sheet','#file-picker','group.qbook'],['slides','#qo-slide-import-picker','period.qslides'],['photo','','']]){
 await q.locator('.global-bar [data-target='+key+']').click();if(picker)await q.locator(picker).setInputFiles(path.resolve(__dirname,'../content/author-kit/examples',fixture));
 if(key==='photo'&&await q.locator('.ps04-home').count()){
  const nav=q.locator('.ps04-nav .ps04-nav-item:visible');A.equal(await nav.count(),4);
  for(const view of ['all','projects','templates','stars']){
   const item=q.locator('.ps04-nav [data-ps-act="view-'+view+'"]');await item.click();A.equal(await item.getAttribute('aria-pressed'),'true');
   const c=q.locator('main.ps04-home:visible');const controls=await c.evaluate(inspectButtons);A.ok(controls.length>4);A.deepEqual(controls.flatMap(x=>x.issues),[],'named newly styled components: photo / '+view);const shot='photo-'+view+'-start.png';if(img)await c.screenshot({path:path.join(evidence,shot),scale:'css'});report.states.push({name:'photo / '+view,controls,detail:img?shot:null});
  }
  await q.locator('.ps04-nav [data-ps-act="view-all"]').click();
  await q.locator('[data-ps-template=kitchen]:visible').first().click();await require('./ps04-preview-fixture.cjs').ps04AcceptTemplatePreview(q);
  const c=q.locator('.qs-studio:visible').first();const controls=await c.evaluate(inspectButtons);A.ok(controls.length>4);A.deepEqual(controls.flatMap(x=>x.issues),[],'named newly styled components: photo / editor');const shot='photo-editor.png';if(img)await c.screenshot({path:path.join(evidence,shot),scale:'css'});report.states.push({name:'photo / editor',controls,detail:img?shot:null});continue;
 }
 const tabs=q.locator('.qo-office-toolbar .qo-work-tab:visible,.ribbon-tabs [role=tab]:visible');const n=await tabs.count();A.ok(n>1);for(let i=0;i<n;i++){const t=tabs.nth(i),title=(await t.innerText()).trim();await t.click();const c=q.locator('.qo-work-panel.active:visible,.sheet-page .ribbon-controls:visible').first();const controls=await c.evaluate(inspectButtons);const shot=key+'-'+(i+1)+'-ribbon.png';if(img)await c.screenshot({path:path.join(evidence,shot),scale:'css'});report.states.push({name:key+' / '+title,controls,detail:img?shot:null});A.ok(controls.length||await c.locator('input,select').count());A.deepEqual(controls.flatMap(x=>x.issues),[],'named newly styled components: '+key+' / '+title);}
 }
 await q.locator('.global-bar [data-target=sheet]').click();await q.locator('.ribbon-tabs [role=tab]:visible').first().click();await q.locator('#font-picker-trigger').click();const popup=q.locator('.font-menu:visible');await popup.waitFor();const before=await popup.evaluate(inspectButtons);
 const inject=await popup.evaluateHandle(el=>{const b=document.createElement('button');b.textContent='Synthetic test command';el.append(b);return b;});
 let violations=(await popup.evaluate(inspectButtons)).filter(x=>x.name==='Synthetic test command').flatMap(x=>x.issues);A.ok(violations.includes('RAW_CONTROL'));await inject.evaluate(el=>{el.className='unregistered-di05-control';el.id='unregistered-di05-hook';});A.ok((await popup.evaluate(inspectButtons)).find(x=>x.name==='Synthetic test command').issues.includes('RAW_CONTROL'),'unknown class/id is not component styling');await inject.evaluate(el=>{el.type='button';el.dataset.qoCommand='command';});violations=(await popup.evaluate(inspectButtons)).filter(x=>x.name==='Synthetic test command').flatMap(x=>x.issues);A.deepEqual(violations,[]);await inject.evaluate(el=>el.remove());report.mutations.push('real nested Sheets menu: raw dynamically created button rejected; same action with shared command passes');report.states.push({name:'Sheets / expanded font menu',controls:before});
 await q.locator('.global-bar [data-target=studio]').click();const shelf=q.locator('.ms-directory .ms-teaching-examples');await shelf.waitFor();if(await shelf.getAttribute('open')===null)await shelf.locator('summary').click();
 const s=await shelf.evaluate(catalogue);A.deepEqual(s,[],'preview shelf BEFORE lesson creation');const beforeItems=await q.locator('[data-material-id]').count();
 await shelf.evaluate(el=>{const row=el.querySelector('[data-q5-lesson]');const comment=document.createComment('temporary guard sentinel');row.replaceWith(comment);window.__restoreDI05=()=>{comment.replaceWith(row);delete window.__restoreDI05;};return true;});
 A.ok((await shelf.evaluate(catalogue)).includes('CATALOG_EXAMPLES_MISSING'));await q.evaluate(()=>window.__restoreDI05());A.deepEqual(await shelf.evaluate(catalogue),[]);A.equal(await q.locator('[data-material-id]').count(),beforeItems);report.mutations.push('catalogue before creation: removed sample detected; restored exact same DOM and no material created');report.states.push({name:'Studio / expanded sample chooser (before any lesson)',controls:await shelf.evaluate(inspectButtons)});
 // Same component is included inside an actual Ink editor; never on the published sheet.
 const ms=k=>q.locator('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill('DI05 synthetic motion');await ms('create').click();const frame=q.frameLocator('.ms-ink-frame'),pen=frame.locator('#pen');for(const id of ['ink01-favorite-0','ink01-favorite-1','ink01-favorite-2','eraser'])await frame.locator('#'+id).waitFor({state:'visible'});const fast=frame.locator('#ink01-favorite-0');await fast.hover();await wait(190);const penMove=await fast.evaluate(el=>({offset:parseFloat(getComputedStyle(el.querySelector('[data-qo-moving-ink]')).top),role:el.dataset.qoMotionReady,rect:el.getBoundingClientRect().toJSON()}));A.equal(penMove.role,'glyph');A.equal(penMove.offset,-1);for(const id of ['pen','pencil','brush','nib','marker','flat'])await frame.locator('#'+id).waitFor({state:'visible'});await pen.waitFor({state:'visible'});await pen.hover();await wait(190);const commandMove=await pen.evaluate(el=>({offset:parseFloat(getComputedStyle(el.querySelector('[data-qo-moving-ink]')).top),role:el.dataset.qoMotionReady}));A.equal(commandMove.role,'glyph');A.equal(commandMove.offset,-1);report.states.push({name:'Studio / Ink / fast pen glyph and direct ordinary pen glyph',...penMove,commandMove});A.equal(await frame.frameLocator('#publication').locator('[data-qo-motion-ready]').count(),0);
 await ext.close();report.result='PASS';
 }finally{await browser.close();}
}
main().catch(e=>{report.errors.push(String(e.stack||e));report.result='FAIL';process.exitCode=1;}).finally(()=>{if(evidence){fs.mkdirSync(evidence,{recursive:true});fs.writeFileSync(path.join(evidence,'contract.json'),JSON.stringify(report,null,2));}console.log(JSON.stringify({result:report.result,states:report.states.length,mutations:report.mutations,errors:report.errors}));});