/* Independent visual acceptance of the REAL offline build. Fresh non-persistent Chromium context only. */
'use strict';
const qaField=require('./di05-appearance-field.cjs');

const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),sha=b=>createHash('sha256').update(b).digest('hex');
const isVisible=el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return b.width>0&&b.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&!el.closest('[hidden]');};
function matrix(themes,mode){const sizes=[[2047,746],[1920,1080],[1366,768]];
 const rows=sizes.flatMap(([width,height])=>themes.map(theme=>({width,height,theme,scale:1})));
 if(mode==='smoke')return rows.slice(0,1);
 if(mode==='sample')return sizes.map(([width,height],i)=>({width,height,theme:themes[i%themes.length],scale:1}));
 return rows.concat(themes.includes('custom')?['classic','mineral','precision','titanium','system'].map(theme=>({width:2047,height:746,theme,scale:1})):[]).concat([{width:2047,height:746,theme:'dark',scale:1.25},{width:1366,height:768,theme:themes.at(-1),scale:1.5}]);
}
const norm=s=>String(s||'').trim().replace(/\s+/g,' ').slice(0,160);
function inventory(){
 const vis=e=>{
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  if(!r.width||!r.height||s.display==='none'||s.visibility==='hidden'||e.closest('[hidden]'))return false;
  // Chromium may return non-empty geometry for unpainted descendants of a closed details.
  // Its first direct summary stays accessible, including controls nested in the summary.
  for(let d=e.closest('details:not([open])');d;d=d.parentElement?.closest('details:not([open])')){
   const summary=Array.from(d.children).find(c=>c.tagName==='SUMMARY');
   if(!summary?.contains(e))return false;
  }
  return true;
 };
 const cap=s=>(s||'').trim().replace(/\s+/g,' ').slice(0,140);
 const buttons=[...document.querySelectorAll('button,[role=button],input[type=button],input[type=submit],summary')].filter(vis).map(e=>{
  const r=e.getBoundingClientRect(),i=e.querySelector('svg'),icon=i?.dataset.qoIcon||'',data=Object.entries(e.dataset).filter(([k])=>k==='action'||k==='target'||k==='tab'||k==='editor'||k==='mode'||k==='ms'||k==='ilAction'||k==='qwAction'||k==='qdAction'||k==='tool'||k==='panel').map(([k,v])=>k+'='+v).join(';');
  const label=cap(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>document.getElementById(id)?.textContent||'').join(' ')||e.innerText||e.title||e.value||i?.querySelector('title')?.textContent);
  const ir=i?.getBoundingClientRect();return {identity:e.id||data||cap(e.className),label,icon,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),clippedIcon:!!(ir&&(ir.width<4||ir.height<4||ir.right>r.right+2||ir.bottom>r.bottom+2||ir.left<r.left-2||ir.top<r.top-2)),onScreen:r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 });
 return {title:document.title,theme:document.documentElement.dataset.qoTheme||'',viewport:[innerWidth,innerHeight],documentWidth:document.documentElement.scrollWidth,buttons,missing:buttons.filter(x=>x.icon==='missing-icon'),unnamed:buttons.filter(x=>!x.label),clipped:buttons.filter(x=>x.clippedIcon&&x.onScreen)};
}
const routes={home:'.office-launcher',writer:'#qo-writer-page',sheet:'#grid-scroll',slides:'.qo-slide-stage',photo:'#qo-photo-canvas',diagnostics:'[data-workspace="diagnostics"]',work:'#qo-work-workspace',bank:'#qw-bank-search, [data-workspace="bank"]',illustrations:'#qo-illustration-library',studio:'#material-studio'};
function sceneId(c){return c.width+'x'+c.height+'-'+c.theme+'-'+Math.round(c.scale*100);}
async function verifyRulers(page,snap){
 const toggle=page.locator('[data-action=photo-rulers]'),stage=page.locator('.ps02-viewport');
 const initial=await toggle.getAttribute('aria-pressed');
 assert.ok(initial==='true'||initial==='false','ruler action publishes a boolean state');
 const verify=async on=>{
  assert.equal(await toggle.getAttribute('aria-pressed'),String(on),'button state');
  assert.equal(await stage.getAttribute('data-rulers'),String(on),'canvas state');
  for(const axis of ['x','y']){
   const strip=stage.locator('[data-qs-ruler='+axis+']');
   assert.equal(await strip.count(),1,axis+' ruler exists');
   const ticks=strip.locator('i'),major=strip.locator('i.major');
   if(on){
    await major.first().waitFor({state:'visible'});
    const values=await major.locator('b').allTextContents();
    assert.ok(values.includes('0')&&values.some(s=>Number(s)>0),axis+' visible calibrated major ticks');
   }else assert.equal(await ticks.count(),0,axis+' disabled ruler has no ticks');
  }
 };
 const on=initial==='true';
 await verify(on);await snap(on?'studio-rulers':'studio-rulers-off');
 await toggle.click();await verify(!on);await snap(on?'studio-rulers-off':'studio-rulers');
 await toggle.click();await verify(on); // restore the actual initial state
}
async function run(){
 const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
 const html=path.resolve(process.env.QD4_HTML||path.join(root,'dist','index.html')),bytes=fs.readFileSync(html);
 assert.ok(bytes.includes(Buffer.from('quantum-office-version'))&&!bytes.includes(Buffer.from('id="qd3-catalog"')),'Expected a production offline build, not a design prototype');
 const phase=process.env.QD4_PHASE||'baseline',candidate=phase==='candidate',out=path.resolve(process.env.QD4_OUT||fs.mkdtempSync(path.join(os.tmpdir(),'qo-design04-visual-')));
 fs.mkdirSync(out,{recursive:true});assert.ok(!fs.existsSync(path.join(out,'manifest.json')),'Use a fresh output directory to avoid mixing evidence');
 const themes=(process.env.QD4_THEMES||(candidate?'light,dark,custom':'light,dark')).split(','),configs=matrix(themes,process.env.QD4_MODE||'full');
 const browser=await chromium.launch({headless:true,...(process.env.QD4_BROWSER?{executablePath:process.env.QD4_BROWSER}:{}),...(process.env.QD4_CHANNEL?{channel:process.env.QD4_CHANNEL}:{})});
 const manifest={schema:1,phase,artifact:path.basename(html),sha256:sha(bytes),engine:browser.version(),platform:process.platform,runStarted:new Date().toISOString(),scaleMethod:'CSS viewport / scale and deviceScaleFactor; not an OS display settings change',configs,shots:[],failures:[],findings:[],skipped:[]};
 const inv=new Map(),fixtureDir=path.join(root,'content','author-kit','examples'),tests=path.join(root,'tests','fixtures'),url=pathToFileURL(html).href;
 try{for(const cfg of configs){
  const key=sceneId(cfg),dir=path.join(out,key);fs.mkdirSync(dir,{recursive:true});
  // No persistent userDataDir; no other sites; setInputFiles only repo's synthetic examples or in-memory bytes.
  const ctx=await browser.newContext({viewport:{width:Math.floor(cfg.width/cfg.scale),height:Math.floor(cfg.height/cfg.scale)},deviceScaleFactor:cfg.scale,colorScheme:cfg.theme==='dark'?'dark':'light',offline:true,serviceWorkers:'block',acceptDownloads:false,locale:'ru-RU',reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(4500);p.on('pageerror',err=>manifest.failures.push({key,scene:'runtime',error:err.message}));
  p.on('dialog',d=>d.type()==='beforeunload'?d.dismiss():d.accept()); // isolated synthetic files only
  const notes=[],l=s=>p.locator(s),click=async s=>l(s).filter({visible:true}).first().click(),report=(scene,error)=>manifest.failures.push({key,scene,error:String(error.message||error).split('\n').slice(0,3).join(' ')}),wait=async()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
  const go=async k=>{await click('.global-bar .modules [data-target="'+k+'"]');await l(routes[k]).filter({visible:true}).first().waitFor();await wait();};
  const snap=async(name,extra={})=>{
   await wait();const shot=await p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled',timeout:12000});
   const data=await p.evaluate(inventory);for(const b of data.buttons){const k=[b.identity,b.label,b.icon].join('|');if(!inv.has(k))inv.set(k,{identity:b.identity,label:b.label,icon:b.icon,seen:[]});const v=inv.get(k);if(!v.seen.includes(name))v.seen.push(name);}
   for(const f of p.frames().slice(1)){try{const sub=await f.evaluate(inventory);for(const b of sub.buttons){const k=['frame',b.identity,b.label,b.icon].join('|');if(!inv.has(k))inv.set(k,{frame:true,identity:b.identity,label:b.label,icon:b.icon,seen:[name]});}}catch{}}
   const compact={key,name,png:key+'/'+name+'.png',bytes:shot.length,sha256:sha(shot),theme:data.theme,viewport:data.viewport,documentWidth:data.documentWidth,controls:data.buttons.length,...extra};manifest.shots.push(compact);
   if(data.documentWidth>data.viewport[0]+2)manifest.findings.push({key,name,type:'horizontal-overflow',extent:data.documentWidth-data.viewport[0]});
   for(const [type,rows] of [['missing',data.missing],['unnamed',data.unnamed],['clipped',data.clipped]])for(const b of rows)manifest.findings.push({key,name,type,control:b});
  };
  const flow=async(label,fn)=>{try{await fn()}catch(err){report(label,err);try{const b=await p.screenshot({path:path.join(dir,'FAIL-'+label+'.png'),timeout:4000});manifest.failures.at(-1).evidence='FAIL-'+label+'.png';}catch{};await p.reload({waitUntil:'domcontentloaded'}).catch(()=>{})}};
  try{await p.goto(url);await l('header.qo-unified-shell').waitFor();
   await flow('appearance',async()=>{await click('.qo-theme-toggle');await snap('appearance-menu');const choice=l('#qa-choice'),old=l('[data-appearance-theme="'+cfg.theme+'"]');
    if(await choice.isVisible()){
      if(cfg.theme==='custom'){await choice.selectOption('mineral');await (await qaField(l('#qa-role'))).selectOption('accent');await (await qaField(l('#qa-color'))).fill('rgb(24, 104, 86)');await (await qaField(l('#qa-color'))).press('Tab');
       await (await qaField(l('#qa-name'))).fill('Лабораторная зелень');await click('[data-qa=new]');const value=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--qo-accent').trim().toLowerCase());assert.ok(value.includes('186856')||/24\s*,\s*104\s*,\s*86/.test(value),'live RGB color maps to the requested token');
       await snap('appearance-custom');await click('[data-qa=close]');await p.reload();assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--qo-accent').trim().toLowerCase()),value,'saved effective token survives reload');
      }else{await choice.selectOption(cfg.theme);assert.equal(await choice.inputValue(),cfg.theme);await snap('appearance-selected');await click('[data-qa=close]');}
    }else if(cfg.theme==='light'||cfg.theme==='dark'){if(await old.isVisible())await old.click();else {await p.keyboard.press('Escape');if(await p.evaluate(()=>document.documentElement.dataset.qoTheme)!==cfg.theme)throw Error('Missing theme switch: '+cfg.theme)}assert.equal(await p.evaluate(()=>document.documentElement.dataset.qoTheme),cfg.theme);}
    else throw Error('Quantum Appearance unavailable in candidate: '+cfg.theme);
   });
   await flow('home',async()=>{await go('home');await snap('home-empty');await click('[data-action="templates"][data-kind="writer"]');await l('.templates-page').waitFor();await snap('templates');});
   await flow('writer',async()=>{await go('writer');await snap('writer-empty');await l('#qo-writer-file').setInputFiles(path.join(fixtureDir,'period.qdoc'));await p.waitForFunction(()=>document.querySelector('#qo-writer-page')?.innerText.trim().length>0);
    await l('#qo-writer-title').fill('Лабораторный практикум по физике: '+ 'исследование колебаний и периода маятника '.repeat(2));await l('#qo-writer-title').press('Tab');await snap('writer-complex');await click('[data-action="writer-map-toggle"]');await snap('writer-structure');await click('[data-action="workspace-tab"][data-editor="writer"][data-tab="insert"]');await click('#qo-writer-formula');await l('.qw-equation-editor').waitFor();await snap('equation-editor');await p.keyboard.press('Escape');});
   await flow('sheets',async()=>{await go('sheet');await snap('sheets-empty');await l('#file-picker').setInputFiles(path.join(fixtureDir,'group.qbook'));await p.waitForFunction(()=>document.querySelectorAll('.sheet-tab').length>0);await snap('sheets-workbook');await click('[data-action="sheet-more"]');await l('#qo-sheet-context').waitFor();await snap('sheet-menu');await p.keyboard.press('Escape');await click('[data-hub-action="toggle"]');await l('#qo-hub-sheet-panel').waitFor();await snap('students');});
   await flow('slides',async()=>{await go('slides');await snap('slides-empty');await l('#qo-slide-import-picker').setInputFiles(path.join(fixtureDir,'period.qslides'));await p.waitForFunction(()=>document.querySelector('#qo-slides-title')?.value==='Период колебаний');await click('.qo-slide-rail-heading [data-action="slides-add"]');await p.waitForFunction(()=>document.querySelectorAll('.qo-slide-thumb').length>=2);await click('.qo-slide-thumb[data-index="0"]');await snap('slides-complex');await click('#qx-present-current');await l('#qo-slides-overlay:modal').waitFor();await p.keyboard.press('ArrowRight');await snap('presentation');await p.keyboard.press('Escape');assert.equal(await l('#qo-slides-overlay').isVisible(),false);});
   await flow('studio',async()=>{await go('photo');await snap('studio-empty');await l('#qo-photo-file').setInputFiles(path.join(fixtureDir,'vector-projections.qstudio'));await p.waitForFunction(()=>document.querySelector('.qs-document-size')?.innerText.match(/[1-9]\d* сл/));await click('[data-action="photo-panel"][data-panel="layers"]');await snap('studio-layers');if(candidate){await click('[data-action=photo-fit]');await verifyRulers(p,snap);}});
   await flow('photo',async()=>{await go('photo');const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=240;c.height=150;const g=c.getContext('2d');g.fillStyle='#D3DCD6';g.fillRect(0,0,240,150);g.fillStyle='#A45F42';g.beginPath();g.arc(88,77,46,0,Math.PI*2);g.fill();g.fillStyle='#267464';g.fillRect(120,50,66,74);return c.toDataURL('image/png').split(',')[1]});await l('#qs-image-file').setInputFiles({name:'Два цветовых образца.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await p.waitForFunction(()=>!!document.querySelector('.qs-photo-properties'));if(!await l('.qs-photo-properties').isVisible())await click('[data-action="photo-toggle-right"]');const compare=l('.qs-photo-properties [data-action="photo-compare"]');await compare.click();assert.equal(await compare.getAttribute('aria-pressed'),'true');await compare.click();await snap('photo-inspector');});
   await flow('diagnostics',async()=>{await go('diagnostics');await snap('diagnostics-empty');await l('#qo-diag-file').setInputFiles(path.join(fixtureDir,'pendulum.qdiag'));await click('[data-qd-action="mode"][data-mode="builder"]');await p.waitForFunction(()=>document.querySelectorAll('.qd-outline-question').length>0);await snap('diagnostics-constructor');await click('[data-qd-action="mode"][data-mode="run"]');await snap('diagnostics-run');const mark=l('[data-qd-action=mark]:not(:disabled)').filter({visible:true}).first();if(await mark.count()){await mark.click();await snap('diagnostics-marked');}const student=l('[data-qd-action="student-project"]').filter({visible:true}).first();if(candidate&&await student.count()){await student.click();await l('.qd-project-dialog').waitFor();await snap('student-project');await p.keyboard.press('Escape');}await click('[data-qd-action="mode"][data-mode="library"]');await snap('diagnostics-library');});
   await flow('work',async()=>{await go('work');await snap('work-empty');await l('#qw-file').setInputFiles(path.join(tests,'QuantumOffice_EGE2018_32.qwork'));await p.waitForFunction(()=>typeof qwDoc==='object'&&qwDoc.tasks.length===32);await snap('work-32-tasks');});
   await flow('bank',async()=>{await go('bank');await snap('task-bank');});
   await flow('illustrations',async()=>{await go('illustrations');await l('#qo-illustration-library[data-il-ready=true]').waitFor();await snap('illustration-library');if(cfg.width===2047&&cfg.scale===1){const {seedIllustrationLibrary02}=require('./fixtures/illustration_library02_fixture.cjs');const rows=await p.evaluate(seedIllustrationLibrary02);assert.equal(rows.length,264);await click('[data-il-action=refresh]');await p.waitForFunction(()=>document.querySelectorAll('#qo-illustration-library .qo-il-card').length>=1);const pick=l('#qo-illustration-library input[data-il-select]').first();await pick.check();assert.equal(await pick.isChecked(),true);await snap('illustration-catalog-populated');if(candidate){await l('[data-il-tray]').waitFor();await snap('illustration-selected');}}});
   await flow('materials',async()=>{await go('studio');await snap('materials-empty');const ms=k=>l('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('lecture');await ms('new-title').fill('Учебная лекция: маятник и энергия');await snap('create-material-dialog');await ms('create').click();await l('[data-ms-text]').first().fill('Период малых колебаний определяется длиной нити и ускорением свободного падения.');await snap('material-lecture');});
   await flow('ink',async()=>{await go('studio');const ms=k=>l('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill('Рукописные заметки к практикуму');await ms('create').click();const ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();await layer.waitFor();const r=await layer.boundingBox();assert.ok(r&&r.width>0&&r.height>0,'visible paper');const x0=Math.max(0,r.x)+60,y0=Math.max(0,r.y)+70;await p.mouse.move(x0,y0);await p.mouse.down();await p.mouse.move(x0+35,y0+15,{steps:5});await p.mouse.up();await snap('ink-handwriting');if(candidate){await ink.locator('#add').click();await ink.locator('#ink-pages-overview').click();await ink.locator('#ink-pages-panel[open] .ink-page-cards button').first().waitFor();await snap('ink-pages');await p.keyboard.press('Escape');}});
  }finally{await ctx.close();}
  console.log(key,manifest.shots.filter(x=>x.key===key).length+' shots',manifest.failures.filter(x=>x.key===key).length+' failures');}
 }finally{await browser.close();manifest.finished=new Date().toISOString();fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));fs.writeFileSync(path.join(out,'controls.json'),JSON.stringify([...inv.values()],null,2));}
 console.log(out,manifest.shots.length+' actual screenshots',manifest.failures.length+' failed flows',manifest.findings.length+' candidates requiring visual review');if(manifest.failures.length)process.exitCode=1;return manifest;
}
module.exports={matrix,inventory,sceneId,verifyRulers};if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
