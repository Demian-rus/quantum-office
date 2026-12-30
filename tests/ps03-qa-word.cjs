/* Offline integration: mouse/keyboard only for edits; direct reads for durable state, pixel hash and invariant assertions. */
const {fs,path,assert,source,out,hash,launch,fresh,waitPaint,goPhoto}=require('./ps01-qa-harness.cjs');
const {openStock,exportUI,visibleModel,qstudio}=require('./ps01-qa-templates.cjs');
const {at}=require('./ps01-qa-cover.cjs');
const crypto=require('node:crypto');
async function snapshot(p){return p.evaluate(async()=>{
 const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
 const proj=psCurrentProject(), canvas=document.querySelector('#qo-photo-canvas');
 const ov=document.querySelector('.ps02-type-preview');const ed=document.querySelector('.ps-inline-edit canvas,.ps-type-edit canvas,.ps-inline-box canvas');
 const vis=(ov||ed||canvas);let bytes=vis.toDataURL();const input=document.querySelector('textarea.ps-inline-input');const disk=await psDiskStore().read(proj.id);
 return {model:await digest(JSON.stringify(proj.pages)),history:qoPhotoHistory.length,redo:typeof qoPhotoRedo!=='undefined'&&Array.isArray(qoPhotoRedo)?qoPhotoRedo.length:null,disk:await digest(JSON.stringify(disk)),id:proj.id,pixels:await digest(bytes),preview:!!ov,composer:!!ed,selection:input?[input.selectionStart,input.selectionEnd]:null};});}
async function exportWithoutMovingPointer(p,file){
 // Call the very same command as the button's submit handler without moving focus/pointer off the preview.
 const dl=p.waitForEvent('download');await p.evaluate(()=>qoPsExportRun('png',{all:false,flatten:false}));await (await dl).saveAs(file);return hash(fs.readFileSync(file));
}
async function run(){
 fs.mkdirSync(out,{recursive:true});const b=await launch(),r=await fresh(b,{width:1550,height:950}),p=r.p;let report={file:source,sha:hash(fs.readFileSync(source)),engine:b.version(),steps:[]};p.setDefaultTimeout(6500);
 try{
 await goPhoto(p);if(process.env.QO_QA_FULL==='1'){await require('./ps03-qa-workflow.cjs').shapeWalk(p,out,report);await p.locator('[data-ps-template=kitchen]:visible').first().click();const choice=p.locator('dialog[open] [value=copy]:visible').first();if(await choice.isVisible())await choice.click();else await p.getByRole('button',{name:'Отдельный проект',exact:true}).click();await p.locator('#qo-photo-canvas').waitFor({state:'visible'});await p.evaluate(()=>document.fonts.ready);await waitPaint(p);}else await openStock(p,'kitchen');const orig=await visibleModel(p);
 const title=orig.strokes.find(v=>v.tool==='text'&&/кухне/i.test(v.text));assert.ok(title,'editable kitchen title; found '+orig.strokes.filter(v=>v.tool==='text').map(v=>v.text).join(' / '));report.title=title.text;
 // Open the left typography panel before entering the text editor.
 const rail=p.locator('button[data-panel=text]:visible,[data-ps02-dock=text]:visible').first();if(await rail.count())await rail.click();
 let face=p.locator('button[data-ps-type=face][data-type-value=Tektur]:visible').first();
 const tu=p.locator('select[data-ps02-tab]:visible');if(await tu.count()&&(await tu.first().locator('option[value=fonts]').count()))await tu.first().selectOption('fonts');
 const xy=await at(p,title,.25,.35);await p.mouse.dblclick(xy.x,xy.y);const input=p.locator('textarea.ps-inline-input');await input.waitFor();
 const k=(await input.inputValue()).toLocaleLowerCase('ru').indexOf('кухне');assert.ok(k>=0);await input.evaluate((e,k)=>{e.focus();e.setSelectionRange(k,k+5);e.dispatchEvent(new Event('select',{bubbles:true}));},k);
 if(!await face.count()){const trigger=p.locator('button[data-ps03-font-trigger]:visible').first();await trigger.click();face=p.locator('button[data-ps-type=face][data-type-value=Tektur]:visible').first();}
 await p.evaluate(async()=>{if(typeof psQueue!=='undefined')await psQueue;});const obs=report.observations={before:await snapshot(p)};assert.deepEqual(obs.before.selection,[k,k+5]);const committedPNG=await exportWithoutMovingPointer(p,path.join(out,'pre-hover.png'));
 await face.hover();await p.waitForTimeout(320);await waitPaint(p);obs.hover=await snapshot(p);await p.screenshot({path:path.join(out,'selected-word-hover.png')});
 for(const key of ['id','history','redo','model','disk'])assert.deepEqual(obs.hover[key],obs.before[key],'hover changed '+key);
 assert.deepEqual(obs.hover.selection,[k,k+5]);assert.notEqual(obs.hover.pixels,obs.before.pixels,'hover did not change the rendered selected word');
 const duringPNG=await exportWithoutMovingPointer(p,path.join(out,'during-hover.png'));assert.equal(duringPNG,committedPNG,'actual export while preview is active must match committed pixels');report.previewExportHash=duringPNG;assert.equal((await snapshot(p)).preview,true,'preview must remain active throughout export');report.steps.push('actual export while real selected-word hover is active matches committed PNG; no durable/history change');
 await p.mouse.move(1,1);await waitPaint(p);obs.cancel=await snapshot(p);for(const key of ['model','disk','history','redo','pixels'])assert.equal(obs.cancel[key],obs.before[key],'cancel did not restore '+key);
 await face.hover();await face.click();if(await input.count()){const save=p.locator('[data-ps-inline=save]');await save.click();}await waitPaint(p);
 const changed=(await visibleModel(p)).strokes.find(v=>v.id===title.id);assert.equal(changed.text,title.text);assert.equal(changed.font,title.font);assert.ok(changed.runs?.some(v=>v.start===k&&v.end===k+5&&v.font==='Tektur'),'only selected word has Tektur');
 assert.equal((await snapshot(p)).history,obs.before.history+1,'font applied as exactly one undo step');
 const history=async(name,key)=>{const a=p.locator('[data-action="photo-'+name+'"]:visible,[data-ps-act="'+name+'"]:visible').first();if(await a.count())await a.click();else await p.keyboard.press(key);await waitPaint(p);};
 await history('undo','Control+z');assert.deepEqual((await visibleModel(p)).strokes.find(s=>s.id===title.id),title,'single undo restores complete original title');await history('redo','Control+y');assert.deepEqual((await visibleModel(p)).strokes.find(s=>s.id===title.id),changed,'redo restores exact styled word');report.steps.push('one Undo restores complete original title; one Redo returns exact word formatting');
 const resultFile=path.join(out,'kitchen-word.qstudio');await qstudio(p,resultFile);await exportUI(p,'png',path.join(out,'word-direct.png'));
 const cold=await fresh(b,{width:1550,height:950});await goPhoto(cold.p);await cold.p.locator('#qo-photo-project-file, #qo-photo-file[accept*="qstudio" i],input[type=file][accept*=".qstudio" i]').first().setInputFiles(resultFile);await cold.p.locator('#qo-photo-canvas').waitFor({state:'visible'});await cold.p.evaluate(()=>document.fonts.ready);await waitPaint(cold.p);
 const reopened=(await visibleModel(cold.p)).strokes.find(v=>v.id===title.id);assert.deepEqual(reopened.runs,changed.runs);await exportUI(cold.p,'png',path.join(out,'word-cold.png'));
 assert.deepEqual(fs.readFileSync(path.join(out,'word-cold.png')),fs.readFileSync(path.join(out,'word-direct.png')),'direct vs clean restored PNG differ');assert.deepEqual(cold.errors,[]);assert.deepEqual(cold.network,[]);await cold.ctx.close();
 report.steps.push('selected run only, durable via QSTUDIO, exact exported PNG after clean restore');if(process.env.QO_QA_FULL==='1')await require('./ps03-qa-workflow.cjs').replaceAndTransport(b,p,out,report);report.pass=true;
 }catch(e){report.error=e.message;await p.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});process.exitCode=1;}finally{report.pageErrors=r.errors;report.externalNetwork=r.network;await b.close();fs.writeFileSync(path.join(out,'word.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({pass:!!report.pass,error:report.error,title:report.title,steps:report.steps}));}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
