const qaField=require('./di05-appearance-field.cjs');
/* DI03: real offline controls, not synthetic DOM; passing 'before' records rather than imposing new contracts on DI02. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [file,out,stage='after',single]=process.argv.slice(2),red=stage==='before',sha=require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const report={sha,stage,errors:[],runs:[]},examples=path.resolve(__dirname,'../content/author-kit/examples');
const configs=single==='quick'?[[1366,768,'light']]:[[1366,768,'light'],[2047,746,'dark'],[1024,768,'light']];
async function inspect(el){
 return el.evaluate(b=>{
 const cs=getComputedStyle(b),r=b.getBoundingClientRect(),t=b.querySelector('span:last-child'),tr=t?.getBoundingClientRect(),z=t?getComputedStyle(t):null;
 const parse=s=>{const n=s.match(/[\d.]+/g)?.map(Number)||[];return [n[0]||0,n[1]||0,n[2]||0,n.length>=4?n[3]:1]};
 let rgba=[255,255,255,1],p=b,stack=[];while(p){stack.unshift(getComputedStyle(p).backgroundColor);p=p.parentElement}
 for(const s of stack){const c=parse(s),a=c[3];rgba=rgba.map((v,i)=>i===3?1:(1-a)*v+a*c[i]);}
 const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),l=lum(rgba),ink=lum(parse(cs.color));
 return {role:b.dataset.qoCommand,bg:cs.backgroundColor,fg:cs.color,hit:[r.width,r.height],focus:cs.outlineStyle+' '+cs.outlineWidth,label:!!(t&&z.display!=='none'&&z.visibility!=='hidden'&&tr.width>1&&tr.height>1&&tr.width<=r.width+1),border:cs.borderStyle,contrast:+((Math.max(l,ink)+.05)/(Math.min(l,ink)+.05)).toFixed(2),name:(b.getAttribute('aria-label')||b.getAttribute('title')||b.textContent).trim()};
 });
}
(async()=>{fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
try{for(const [width,height,theme] of configs){
 const ctx=await browser.newContext({viewport:{width,height},offline:true,acceptDownloads:true}),pg=await ctx.newPage(),l=s=>pg.locator(s),A=(k,scope='')=>l(scope+' [data-action="'+k+'"]:visible').first(),route=k=>l('.global-bar [data-target="'+k+'"]').click(),entry={width,height,theme,evidence:[]};report.runs.push(entry);pg.setDefaultTimeout(4500);pg.on('pageerror',e=>report.errors.push(e.message));
 const data=(name,detail)=>entry.evidence.push({name,detail});
 const shot=async(name,sel)=>{await pg.mouse.move(width-2,height-2);const base=path.join(out,width+'-'+theme+'-'+name);await pg.screenshot({path:base+'.png'});const b=await l(sel).first().boundingBox();if(b){const x=Math.max(0,Math.floor(b.x)),y=Math.max(0,Math.floor(b.y)),w=Math.min(Math.ceil(b.width),width-x),h=Math.min(Math.ceil(b.height),height-y);if(w>0&&h>0)await pg.screenshot({path:base+'-detail.png',clip:{x,y,width:w,height:h}});}};
 try{
 await pg.goto(pathToFileURL(path.resolve(file)).href);await pg.evaluate(t=>qoAppearanceController.choose(t),theme);
 const nav=l('.global-bar nav [data-target=home]');await nav.focus();await pg.keyboard.press('ArrowRight');assert.equal(await pg.evaluate(()=>document.activeElement.dataset.target),'sheet');await pg.keyboard.press('Enter');assert.equal(await l('.global-bar [data-target=sheet]').getAttribute('aria-current'),'page');data('shell.arrow-enter',{destination:'sheet'});
 await route('writer');await l('#qo-writer-file').setInputFiles(path.join(examples,'period.qdoc'));const p=l('#qo-writer-page p').first();await p.click();await pg.keyboard.press('Home');await pg.keyboard.press('Control+Shift+ArrowRight');const bold=l('.qo-office-toolbar [data-command=bold]').first();await bold.click();await pg.waitForFunction(()=>document.querySelector('#qo-writer-page b,#qo-writer-page strong'));const pressed=await bold.getAttribute('aria-pressed');if(!red)assert.equal(pressed,'true','writer bold aria state');data('writer.live-formatting',{pressed});
 for(const [kind,id,tag,primary,second,expected] of [
 ['writer','#qo-writer-tab-file','#qo-writer-panel-file','writer-export-qdoc','writer-export-docx',8],
 ['sheet','#qo-sheet-tab-file','#qo-sheet-tabpanel','save','xlsx',8],
 ['slides','#qo-slides-tab-file','#qo-slides-panel-file','slides-export','slides-import',2],
 ['photo','[data-editor=photo][data-tab=file]','[data-editor-panel=photo][data-panel-tab=file]','photo-export-project','photo-load',4]
 ]){
 if(kind!=='writer')await route(kind);
 if(kind==='sheet'){await l('#file-picker').setInputFiles(path.join(examples,'group.qbook'));await pg.waitForFunction(()=>book()?.name==='Учебная группа');}
 if(kind==='slides'){await l('#qo-slide-import-picker').setInputFiles(path.join(examples,'period.qslides'));await pg.waitForFunction(()=>qoSlides.name==='Период колебаний');}
 if(kind==='photo'){
 const d=await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=128;c.height=64;const x=c.getContext('2d');x.fillStyle='#135042';x.fillRect(0,0,128,64);x.fillStyle='#edb46c';x.fillRect(0,32,128,32);return c.toDataURL();});
 const [pick]=await Promise.all([pg.waitForEvent('filechooser'),A('photo-insert-image').click()]);await pick.setFiles({name:'Два цвета.png',mimeType:'image/png',buffer:Buffer.from(d.split(',')[1],'base64')});await pg.waitForFunction(()=>qoPhotoStrokes.length>0);}
 await l(id).click();await pg.mouse.move(width-2,height-2);const a=A(primary,tag),b=A(second,tag),x=await inspect(a),y=await inspect(b);
 const labels=await l(tag+' .qo-office-named-command:visible').count();data(kind+'.rest',{primary:x,secondary:y,labels});
 if(!red){assert.equal(labels,expected,kind+' labels');assert.equal(x.role,'primary');assert.equal(y.role,'command');assert.ok(x.label&&y.label,kind+' labels on screen');assert.ok(y.bg==='rgba(0, 0, 0, 0)',kind+' secondary is not a blank control');assert.notEqual(x.bg,y.bg,kind+' primary visible');assert.ok(x.contrast>=4.5&&y.contrast>=4.5,kind+' contrast '+[x.contrast,y.contrast]);}
 await b.hover();const hov=await inspect(b);await pg.mouse.down();const down=await inspect(b);await pg.mouse.move(width-2,height-2);await pg.mouse.up();if(!red){assert.notDeepEqual(hov.bg,y.bg,kind+' hover');assert.notDeepEqual(down.bg,hov.bg,kind+' press');assert.deepEqual(y.hit,hov.hit,kind+' size stable');}
 data(kind+'.file-panel',{labels,primary:x,secondary:y,hover:hov.bg,down:down.bg});await shot(kind+'-files',tag);
 if(kind==='writer'){const prior=await l('#qo-writer-page').innerHTML();const d=pg.waitForEvent('dialog');const click=A('writer-new',tag).click();const modal=await d;const m=modal.message();await modal.dismiss();await click;assert.equal(await l('#qo-writer-page').innerHTML(),prior);data('writer.replace-cancel',{kept:true,prompt:m});}}
 await route('writer');const trigger=A('theme-toggle');await trigger.focus();await pg.keyboard.press('Enter');const dialog=l('#qo-appearance-menu:visible');await dialog.waitFor();
 await (await qaField(l('#qa-role'))).selectOption('accent');const color=l('#qa-color'),old=await color.inputValue();await color.fill('not-a-color');assert.equal(await color.getAttribute('aria-invalid'),'true');assert.match(await l('#qa-status').innerText(),/Неверный цвет/);const prompt=pg.waitForEvent('dialog');const click=l('[data-qa=reset]').click();await (await prompt).dismiss();await click;assert.equal(await color.inputValue(),'not-a-color');await color.fill('#316775');assert.notEqual(await color.getAttribute('aria-invalid'),'true');
 await (await qaField(l('#qa-name'))).fill('Рабочий минерал');await l('[data-qa=new]').click();assert.match(await l('#qa-saved option:checked').innerText(),/Рабочий минерал/);const ro={};for(const k of ['new','copy','export','delete','reset'])ro[k]=(await inspect(l('[data-qa="'+k+'"]')));data('appearance.invalid-apply-save',{previous:old,roles:ro});if(!red){assert.equal(ro.new.role,'primary');assert.equal(ro.delete.role,'danger');assert.equal(ro.copy.bg,'rgba(0, 0, 0, 0)');}
 await l('[data-qa=close]').focus();await pg.keyboard.press('Shift+Tab');await pg.keyboard.press('Tab');const focus=await inspect(l('[data-qa=close]'));assert.ok(await l('[data-qa=close]').evaluate(e=>e===document.activeElement));await shot('appearance-custom','#qo-appearance-menu');await pg.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});data('appearance.focus',{outline:focus.focus,restored:await trigger.evaluate(e=>e===document.activeElement)});
 // A real, restricted numeric cell leaves a pending bad edit: the browser's
 // beforeunload confirmation must cancel closing, then permit a valid commit.
 await route('sheet');
 const safe=JSON.parse(fs.readFileSync(path.join(examples,'group.qbook'),'utf8'));
 safe.book.sheets[0].validations=[{id:'sample-rule',kind:'number',from:'C2',to:'C2',min:0,max:10}];
 await l('#file-picker').setInputFiles({name:'Контроль диапазона.qbook',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(safe))});await pg.waitForFunction(()=>sheet()?.validations?.[0]?.id==='sample-rule');
 await l('.grid-cell[data-ref=C2]').first().dblclick();const edit=l('input.cell-editor');await edit.fill('99');const closePrompt=pg.waitForEvent('dialog',{timeout:4500});await pg.close({runBeforeUnload:true});const guard=await closePrompt;assert.equal(guard.type(),'beforeunload');await guard.dismiss();assert.equal(pg.isClosed(),false);assert.equal(await edit.inputValue(),'99');await edit.fill('8');await edit.press('Enter');assert.equal((await l('.grid-cell[data-ref=C2]').first().innerText()).trim(),'8');data('shell.window-close-cancel-correct',{dialog:'beforeunload',preservedInput:'99',committed:'8'});
 }catch(e){entry.fail=e.stack;console.error(String(e));await pg.screenshot({path:path.join(out,width+'-FAIL.png')});}
 await ctx.close();}}
 finally{await browser.close();fs.writeFileSync(path.join(out,'editor-command-report.json'),JSON.stringify(report,null,2));}console.log(JSON.stringify(report.runs.map(r=>[r.width,r.evidence.length,r.fail?.slice(0,230)||'PASS'])));if(report.errors.length||report.runs.some(r=>r.fail))process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});