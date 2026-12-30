'use strict';
/* Same headless ordinary C07 / INK02 fixture, browser storage in disposable profiles only. */
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const fixture=require('./ink01-fixture.cjs'),{studioOpen,stored}=require('./ink01-qa-compat.cjs');
const [file,out,mode='candidate']=process.argv.slice(2);
const pref='quantum-ink.tools.v2.favorite-pens';
const frames=async(p)=>{await p.waitForTimeout(70)};
async function run(){
 await fs.mkdir(out,{recursive:true});
 const options={executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,offline:true,viewport:{width:2048,height:746}};
 const report={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),mode,failures:[],rows:[],errors:[]};
 const check=(name,fn)=>{try{fn()}catch(e){report.failures.push({name,error:e.message});console.log('FAIL',name,e.message)}};
 const profile=async(ui)=>ui.ink.locator('body').evaluate((body,key)=>{const d=body.ownerDocument,w=d.defaultView,x=id=>d.getElementById(id);return {title:x('option-title').textContent,color:x('color').value,width:Number(x('width').value),opacity:(100-Number(x('opacity').value))/100,stable:Number(x('pro-stabilization').value),pressure:x('pro-pressure').value,angle:Number(x('pro-angle').value),tip:x('ink02-pen-tip')?.value||'',slot:[0,1,2].find(i=>x('ink01-favorite-'+i).getAttribute('aria-pressed')==='true')??-1,stored:JSON.parse(w.localStorage.getItem(key)||'null'),sample:x('sample').innerHTML};},pref);
 const profileFields=({color,width,opacity,stable,pressure,angle,tip})=>({color,width,opacity,stable,pressure,angle,tip});
 const q=(ui,id)=>ui.ink.locator('#'+id),click=(ui,id)=>q(ui,id).click(),set=(ui,id,v)=>q(ui,id).evaluate((o,v)=>{o.value=v;o.dispatchEvent(new Event('change',{bubbles:true}));},v),choose=async(ui,i)=>{await click(ui,'ink01-favorite-'+i)},open=async(ui,i)=>{await choose(ui,i);if(!await q(ui,'options').isVisible())await choose(ui,i)};
 async function draw(ui,y){
  const layer=ui.sheet.locator('.ink-layer').last();return layer.evaluate((svg,y)=>{const v=svg.ownerDocument.defaultView;for(const [i,[x,h]] of [[24,y],[30,y+1],[36,y-1],[43,y]].entries()){const p=new v.DOMPoint(x,h).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new v.PointerEvent(i===0?'pointerdown':i===3?'pointerup':'pointermove',{pointerType:'pen',pointerId:17,isPrimary:true,pressure:i===0?.3:.8,bubbles:true,cancelable:true,button:0,buttons:i===3?0:1,clientX:p.x,clientY:p.y}));}return svg.querySelector('.ink-strokes').lastElementChild?.outerHTML||'';},y);
 }
 for(const studio of [false,true]){
  const row={studio},s=studio?'studio':'bank';const profileDir=await fs.mkdtemp(P.join(P.resolve(out),s+'-disposable-profile-'));let c=await chromium.launchPersistentContext(profileDir,options),p=c.pages()[0];const observe=()=>{p.setDefaultTimeout(8500);p.on('pageerror',e=>report.errors.push(e.message));};observe();report.rows.push(row);
  try{
   await p.goto(pathToFileURL(P.resolve(file)).href);let ui;const title='INK02 synthetic pens';
   if(studio){ui=await studioOpen(p,title);row.docId=await p.evaluate(()=>document.querySelector('.ms-ink-frame').studioInk.owner.id);}else{await fixture.seedBank(p);await p.reload();ui=await fixture.openBank(p);await fixture.setZoom(ui.ink);}
   await open(ui,0);await set(ui,'opacity',40);await set(ui,'width',.81);await set(ui,'pro-stabilization',3);await set(ui,'pro-pressure','soft');await q(ui,'color').evaluate(o=>{o.value='#243b8d';o.dispatchEvent(new Event('input',{bubbles:true}));});
   const a=await profile(ui);row.first=a;
   row.colorGeometry=await ui.ink.locator('#colors button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height,b.ownerDocument.defaultView.getComputedStyle(b).borderRadius]}));
   check(s+' circular swatches',()=>A.ok(row.colorGeometry.every(([w,h,r])=>Math.abs(w-h)<.5&&r==='50%'),JSON.stringify(row.colorGeometry)));
   await p.screenshot({path:P.join(out,s+'-first.png')});await choose(ui,1);const b0=await profile(ui);row.secondInitial=b0;
   check(s+' second must not inherit 40% transparency/pressure/level',()=>{A.equal(b0.opacity,1);A.equal(b0.stable,0);A.equal(b0.pressure,'flat')});
   await set(ui,'opacity',15);await set(ui,'width',1.22);await set(ui,'pro-stabilization',1);await set(ui,'pro-pressure','firm');const b1=await profile(ui);
   await choose(ui,2);const c0=await profile(ui);check(s+' third own defaults',()=>A.equal(c0.opacity,1));
   await set(ui,'opacity',25);await set(ui,'width',.95);await set(ui,'pro-stabilization',2);await set(ui,'pro-pressure','normal');const c1=await profile(ui);
   row.profiles=[profileFields(a),profileFields(b1),profileFields(c1)];
   await choose(ui,0);row.return1=await profile(ui);check(s+' return full parameter set',()=>A.deepEqual(profileFields(row.return1),profileFields(a)));check(s+' own title',()=>A.equal(row.return1.title,'Ручка 1'));
   await click(ui,'eraser');await choose(ui,0);row.afterEraser=await profile(ui);check(s+' eraser return',()=>A.deepEqual(profileFields(row.afterEraser),profileFields(a)));
   // Use actual new page and place a cube via the public catalog, then write again.
   await click(ui,'add');await ui.sheet.locator('.ink-layer').nth(1).waitFor();await choose(ui,0);
   row.rendered=[];for(let i=0;i<3;i++){await choose(ui,i);row.rendered.push(await draw(ui,40+i*18));}
   await click(ui,'shape');await ui.ink.locator('#ink01-catalog[open]').waitFor();await ui.ink.locator('[data-ink01-category="3d"]').click();
   await ui.ink.locator('[data-ink01-auto="3d:solidCube"]').click();await frames(p);row.afterInsert=await profile(ui);
   check(s+' auto-insertion returned slot 3',()=>A.equal(row.afterInsert.slot,2));
   await click(ui,'select');
   const target=await ui.sheet.locator('.ink-layer').last().evaluate(svg=>[...svg.querySelectorAll('g[data-stroke]')].find(o=>o.querySelector('[data-ink-solid="solidCube"]'))?.dataset.stroke||'');
   if(!target)throw Error('Missing inserted cube');
   await q(ui,'ink-stack').locator('summary').click();await q(ui,'ink-stack-list').selectOption(target);
   const host=ui.ink.locator('[data-ink-solid-properties="solidCube"]');
   await host.waitFor();const preset=ui.ink.locator('[data-ink-solid-view="front"]');
   if(await preset.count())await preset.click();else {const az=host.locator('[data-ink-solid="azimuth"]'),el=host.locator('[data-ink-solid="elevation"]');for(const input of [az,el])await input.evaluate(o=>{o.value='0';o.dispatchEvent(new Event('change',{bubbles:true}));});}
   await frames(p);
   await q(ui,'options').evaluate(o=>o.scrollTop=0);row.cube=await host.evaluate(h=>({rect:h.getBoundingClientRect().toJSON(),panel:h.ownerDocument.getElementById('properties').getBoundingClientRect().toJSON(),header:h.ownerDocument.querySelector('.property-head').getBoundingClientRect().toJSON(),front:[...h.querySelectorAll('[data-ink-solid=azimuth],[data-ink-solid=elevation]')].map(e=>Number(e.value)),controls:[...h.querySelectorAll('select,input[type=checkbox]')].map(i=>{const r=i.getBoundingClientRect(),t=i.parentElement.querySelector('span')?.getBoundingClientRect();return {field:i.dataset.inkSolid,width:r.width,text:i.type==='checkbox'?i.parentElement.textContent:i.selectedOptions[0]?.textContent,gap:i.type==='checkbox'&&t?t.left-r.right:null,viewWidth:i.clientWidth,scrollWidth:i.scrollWidth};})}));
   await p.screenshot({path:P.join(out,s+'-cube-front.png')});check(s+' correct front',()=>A.deepEqual(row.cube.front,[0,0]));
   check(s+' checkboxes near labels',()=>A.ok(row.cube.controls.filter(o=>o.gap!==null).every(x=>x.gap>=6&&x.gap<=8),JSON.stringify(row.cube.controls)));
   const full=host.locator('[data-ink-solid-full]');await full.scrollIntoViewIfNeeded();await p.screenshot({path:P.join(out,s+'-cube-bottom.png')});row.bottom=await full.evaluate(e=>{const r=e.getBoundingClientRect(),o=e.ownerDocument.getElementById('options').getBoundingClientRect();return {visible:r.top>=o.top-.5&&r.bottom<=o.bottom+.5,header:e.ownerDocument.querySelector('.property-head').getBoundingClientRect().toJSON(),panel:e.ownerDocument.getElementById('properties').getBoundingClientRect().toJSON()};});check(s+' full editor action reachable',()=>A.ok(row.bottom.visible));check(s+' pinned header',()=>A.deepEqual(row.bottom.header,row.cube.header));
   if(mode!=='baseline'){check(s+' selected full-width projection',()=>A.ok(row.cube.controls.find(x=>x.field==='projection').width>=row.cube.panel.width-55));await full.click();const editor=p.locator('dialog.qw-visual-dialog').last();await editor.waitFor();await p.keyboard.press('Escape');await editor.waitFor({state:'detached'});row.fullEditorCancel=true;}
   if(await ui.ink.locator('[data-ink-solid-view="volume"]').count()){await ui.ink.locator('[data-ink-solid-view="volume"]').click();row.volume=await host.evaluate(h=>[...h.querySelectorAll('[data-ink-solid=azimuth],[data-ink-solid=elevation]')].map(e=>Number(e.value)));check(s+' volume',()=>A.ok(row.volume.every(n=>n!==0)));}
   else report.failures.push({name:s+' volume preset',error:'missing'});
   await choose(ui,0);
   if(await q(ui,'ink02-pen-tip').count()){
    await set(ui,'ink02-pen-tip','brush');await set(ui,'pro-pressure','soft');await choose(ui,1);await set(ui,'ink02-pen-tip','nib');await set(ui,'pro-angle',24);await choose(ui,2);await set(ui,'ink02-pen-tip','marker');
    row.tips=[];for(let i=0;i<3;i++){await choose(ui,i);row.tips.push(await profile(ui));row.rendered.push(await draw(ui,105+i*19));}
    check(s+' different tips',()=>A.deepEqual(row.tips.map(x=>x.tip),['brush','nib','marker']));
    check(s+' angle remains independent',()=>A.equal(row.tips[1].angle,24));
    await choose(ui,1);await click(ui,'ink02-pen-reset');row.reset=await profile(ui);check(s+' one profile reset only',()=>{A.equal(row.reset.tip,'pen');A.equal(row.reset.color,'#225da7');A.equal(row.reset.opacity,1);A.deepEqual(row.reset.stored[0],row.tips[0].stored[0]);A.deepEqual(row.reset.stored[2],row.tips[2].stored[2]);});
    await choose(ui,2);if(!studio){const cap=await p.evaluate(async()=>{const r=await QuantumOfficeInkHost.captureRecovery();return r.record.ink;});row.liveModel=cap;}else row.liveModel=await p.evaluate(()=>structuredClone(document.querySelector('.ms-ink-frame').studioInk.item.model));
    const page=row.liveModel.pages.at(-1),written=page.strokes.filter(x=>x.tool!=='shape');
    check(s+' actual saved six stroke types',()=>A.deepEqual(written.map(x=>x.tool),['inkPen','inkPen','inkPen','brush','nib','marker']));
    check(s+' actual stroke style',()=>{for(const [i,x] of written.entries()){const f=i<3?row.profiles[i]:profileFields(row.tips[i-3]);A.equal(x.color,f.color);A.equal(x.widthMm,f.width);A.equal(x.opacity,f.opacity);if(i===4)A.equal(x.angle,f.angle);}});
    row.liveStrokeStyle=written.map(x=>({tool:x.tool,color:x.color,widthMm:x.widthMm,opacity:x.opacity,profile:x.profile,angle:x.angle}));
   }else report.failures.push({name:s+' per-slot tip/reset',error:'missing'});
   if(studio){await click(ui,'back');await p.locator('.ms-ink-frame').waitFor({state:'detached'});}
   else {await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('[data-bank-ink-mount]').waitFor({state:'detached'});const saved=await stored(p);row.saved=saved.ink.ink;}
   await c.close();c=await chromium.launchPersistentContext(profileDir,options);p=c.pages()[0];observe();await p.goto(pathToFileURL(P.resolve(file)).href);
   if(studio){await p.locator('.global-bar [data-target="studio"]').click();const active=p.locator('.ms-ink-frame');if(!await active.count())await p.locator('[data-material-id]').filter({hasText:title}).first().click();
    ui={ink:p.frameLocator('.ms-ink-frame'),sheet:p.frameLocator('.ms-ink-frame').frameLocator('#publication')};await ui.sheet.locator('.ink-layer').first().waitFor();const reopenedId=await p.evaluate(()=>document.querySelector('.ms-ink-frame').studioInk.owner.id);check(s+' restored correct document',()=>A.equal(reopenedId,row.docId));row.saved=await p.evaluate(()=>structuredClone(document.querySelector('.ms-ink-frame').studioInk.item.model));}
   else {ui=await fixture.openBank(p);row.saved=(await stored(p)).ink.ink;}
   if(row.liveModel)check(s+' previous strokes unchanged on cold browser launch',()=>A.deepEqual(row.saved,row.liveModel));
   row.coldInitial=await profile(ui);if(mode!=='baseline')check(s+' cold remembers last active hand',()=>A.equal(row.coldInitial.slot,2));
   await open(ui,2);row.cold=await profile(ui);if(row.tips){
    check(s+' cold profile',()=>A.deepEqual(profileFields(row.cold),profileFields(row.tips[2])));
    check(s+' full normalized profile keys',()=>A.ok(row.cold.stored.every(v=>['tool','color','widthMm','opacity','stabilization','pressureCurve','angle'].every(k=>Object.hasOwn(v,k)))));
    const old=row.cold.stored;await q(ui,'ink01-fav-editor').locator('summary').click();await q(ui,'ink01-fav-slot').selectOption('1');await click(ui,'ink01-fav-save');row.copy=await profile(ui);check(s+' explicit transfer copies only target',()=>{A.deepEqual(row.copy.stored[1],old[2]);A.deepEqual(row.copy.stored[0],old[0]);A.deepEqual(row.copy.stored[2],old[2]);});
   }
  }catch(e){row.error=e.stack;report.failures.push({name:s+' workflow',error:e.message});await p.screenshot({path:P.join(out,s+'-failure.png')}).catch(()=>{});}
  finally{await c.close().catch(()=>{});const root=P.resolve(out),target=P.resolve(profileDir);if(P.dirname(target)===root&&P.basename(target).startsWith(s+'-disposable-profile-'))await fs.rm(target,{recursive:true,force:true});}
 }
 await fs.writeFile(P.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({sha:report.sha,failures:report.failures,errors:report.errors}));
 if(mode!=='baseline'&&(report.failures.length||report.errors.length))process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1;});
