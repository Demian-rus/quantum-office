'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{const f=path.resolve(process.argv[2]),o=path.resolve(process.argv[3]),b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),rows=[],errors=[];fs.mkdirSync(o,{recursive:true});
try{for(const pref of [true,false]){
 const c=await b.newContext({viewport:{width:1600,height:900}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);
 await p.addInitScript(v=>{localStorage.setItem('quantum-office.ui-layout.v1',JSON.stringify({v:1,nav:'horizontal',work:{photo:{rulersOn:v,leftOpen:true,rightOpen:true},writer:{leftWidth:339}}}));},pref);
 try{await p.goto(pathToFileURL(f).href);await p.locator('[data-action=route][data-target=photo]').first().click();await p.locator('.ps-home [data-ps-template=kitchen]').first().click();await require('./ps04-preview-fixture.cjs').ps04AcceptTemplatePreview(p);await p.locator('#qo-photo-canvas').waitFor();
 const r=p.locator('[data-action=photo-rulers]');A.equal(await r.getAttribute('aria-pressed'),String(pref));
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
 await p.evaluate(()=>{qoPhotoZoomTo(.81);const s=document.querySelector('#qs-stage');s.scrollLeft=s.scrollWidth*.33;s.scrollTop=s.scrollHeight*.41});await settle();
 const get=()=>p.evaluate(()=>{const s=document.querySelector('#qs-stage'),a=document.querySelector('#qo-photo-canvas'),t=s.getBoundingClientRect(),r=a.getBoundingClientRect();return {w:t.width,u:(t.x+t.width/2-r.x)/r.width,v:(t.y+t.height/2-r.y)/r.height,cw:r.width,ch:r.height,x:s.scrollLeft,y:s.scrollTop,count:qoPhotoHistory.length};});
 const before=await get();const t=p.locator('[data-action=photo-toggle-right]:visible').first();await t.click();await settle();const close=await get();await t.click();await settle();const restored=await get();
 A.ok(Math.abs(close.w-before.w)>64,'real pane width changed');
 for(const q of [close,restored]){A.ok(Math.abs(q.u-before.u)*q.cw<=1,'panned centre X survives panels');A.ok(Math.abs(q.v-before.v)*q.ch<=1,'panned centre Y survives panels');A.equal(q.count,before.count);}
 await r.click();const saved=await p.evaluate(()=>({pref:qoLayoutPrefs.get('photo','rulersOn',null),other:qoLayoutPrefs.get('writer','leftWidth',null),doc:JSON.stringify(psCurrentPage())}));A.equal(saved.pref,!pref);A.equal(saved.other,339);A.ok(!/rulersOn|rulersVisible|ps02-viewport/.test(saved.doc));rows.push({pref,before,close,restored});
 }finally{await c.close();}
}A.deepEqual(errors,[]);console.log('PASS explicit preferences + reader history + panned coordinate through dock close/open x2');}finally{await b.close();fs.writeFileSync(path.join(o,'viewport-dock.json'),JSON.stringify({sha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex'),rows,errors},null,2));}})().catch(e=>{console.error(e);process.exitCode=1;});
