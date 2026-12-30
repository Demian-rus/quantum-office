const qaField=require('./di05-appearance-field.cjs');
/* Isolated host+iframe matrix: no live profile, server, or model rewrite. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
(async()=>{
 const html=process.env.QO_TEST_HTML,out=process.env.QO_PHYSICS_OUT;assert(html&&out);await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),checks=[],errors=[];try{
 for(const width of [1280,1366])for(const scale of [100,130]){
 const c=await b.newContext({offline:true,viewport:{width,height:768}}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve(html)).href);
 if(scale===130){await p.locator('[data-action=theme-toggle]').click();await (await qaField(p.locator('#qa-choice'))).selectOption('dark');await (await qaField(p.locator('#qa-density'))).selectOption('comfortable');await (await qaField(p.locator('#qa-scale'))).selectOption('130');await p.getByRole('button',{name:'Закрыть настройки оформления'}).click();}
 await p.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Синтетический опыт';await qwBankRepository.createTask({id:'synth',subject:'physics',task:t});});
 await p.locator('.global-bar [data-target="bank"]').click();await p.locator('[data-bank-view=synth]').click();await p.locator('[data-bank-ink=synth]').click();const host=p.locator('[data-bank-ink-mount] iframe').first();await host.waitFor();const fr=await(await host.elementHandle()).contentFrame();await fr.locator('#ink-bank-science[data-ready="true"]').waitFor();await fr.evaluate(()=>dispatchEvent(new CustomEvent('qo-ink-guide-start',{detail:{scenario:'physics'}})));
 const d=p.locator('dialog.qw-visual-diagram[open]'),seek=d.locator('[data-time04-seek]'),button=a=>d.locator('[data-time04-action="'+a+'"]'),focus=d.locator('[data-qt04-focus]');await seek.waitFor();
 const rects=await d.evaluate(d=>{const box=s=>{const r=d.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};return ['[data-time04-clock]','[data-time04-seek]','#qw-visual-undo'].map(box);});
 const intersect=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
 const collisionPx=[intersect(rects[0],rects[2]),intersect(rects[1],rects[2])];assert.deepEqual(collisionPx,[0,0],JSON.stringify({width,scale,rects}));const raw=d.locator('#qw-visual-stage svg'),initial=await raw.innerHTML(),phase=Number(await seek.inputValue());
 await focus.click();assert(await d.locator('.qt04-presentation').isVisible());assert.equal(await raw.innerHTML(),initial);
 const readingsVisible=await d.locator('.qt04-readings').evaluate(el=>{const r=el.getBoundingClientRect(),a=el.closest('.qt04-presentation').getBoundingClientRect();return r.top>=a.top&&r.bottom<=a.bottom+.5;});assert(readingsVisible,'numeric readings behind toolbar: '+width+'/'+scale);
 const offscreen=await d.locator('.qt04-transport').evaluate(el=>{const a=el.getBoundingClientRect();return [a.left<-.5,a.right>innerWidth+.5,a.bottom>innerHeight+.5];});assert(!offscreen.some(Boolean),JSON.stringify({width,scale,offscreen}));
 await button('step').click();assert.notEqual(Number(await seek.inputValue()),phase);await focus.click();await d.locator('#qw-visual-undo').click();assert(Math.abs(Number(await seek.inputValue())-phase)<.00001);await d.locator('#qw-visual-redo').click();assert.notEqual(Number(await seek.inputValue()),phase);
 if(width===1366&&scale===130){await focus.click();await p.screenshot({path:path.join(out,'after-nested-dark130.png')});await focus.click();}
 await d.locator('[data-qw-action=visual-apply]').click();await d.waitFor({state:'hidden'});checks.push({width,scale,theme:scale===130?'dark':'light',collisionPx,rects,readingsVisible,stepUndoRedoApply:true});await c.close();console.log(width,scale,'OK');}
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'nested-checks.json'),JSON.stringify({html,sha256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),checks,errors},null,2));
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
