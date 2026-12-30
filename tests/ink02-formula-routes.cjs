/* One common modal exercised from actual parent workspaces. All documents
 * deliberately synthetic. One isolated profile per workspace. */
const A=require('node:assert/strict'),fs=require('node:fs/promises'),P=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const {seedBank,openBank,id}=require('./ink01-fixture.cjs');
const [file,out,only]=process.argv.slice(2);
(async()=>{await fs.mkdir(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),browser:b.version(),routes:{}};
 const samples=['x_i','a_{n+1}','x_i^2','v_{0x}^2','(a+b)_k^{n+1}','\\sqrt{\\frac{x_i^2}{a_{n+1}}}'];
 for(const route of ['bank-ink','studio-ink','writer','task','builder','material','visual','photo']){if(only&&only!==route)continue;
  const c=await b.newContext({offline:true,viewport:{width:1540,height:900}}),p=await c.newPage(),result=r.routes[route]={errors:[],checkpoints:[]};p.on('pageerror',e=>result.errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);
  const eq=p.locator('.qw-equation-editor[open]'),L=s=>eq.locator(s),click=s=>p.locator(s).first().click(),mark=s=>{result.checkpoints.push(s);console.log(route,s);};
  const source=()=>L('textarea').inputValue(),openCode=async(value)=>{if(!await L('textarea').isVisible())await L('summary').click();await L('textarea').fill(value);await L('summary').click();};
  let open,edit,read,verifyParent,ink;
  try{
   await p.goto(pathToFileURL(P.resolve(file)).href);
   if(route==='bank-ink'||route==='studio-ink'){
    if(route==='bank-ink'){await seedBank(p);await p.reload();({ink}=await openBank(p));}
    else{await click('.global-bar [data-target="studio"]');await click('[data-ms="new"]');await p.locator('[data-ms="newtype"]').selectOption('handwriting');await p.locator('[data-ms="new-title"]').fill('INK02 · структурная формула');await click('[data-ms="create"]');ink=p.frameLocator('.ms-ink-frame');await ink.frameLocator('#publication').locator('.ink-layer').first().waitFor();}
    open=async()=>{const btn=ink.locator('#ink-equation');if(await btn.isVisible())await btn.click();else {await ink.locator('[data-ink01-insert]').first().click();await ink.locator('[data-ink01-category="formula"]').click();await ink.locator('[data-ink01-entry="formula:equation"]').click();}};
    edit=async()=>{const item=ink.frameLocator('#publication').locator('[data-ink-equation]').first();await ink.locator('#select').click();await item.click({force:true});const edit=ink.locator('#edit-equation,#ink-equation-edit,[data-ink-equation-edit],#image-equation-edit').filter({visible:true}).first();if(await edit.count())await edit.click();else await item.dblclick({force:true});};
    verifyParent=()=>ink.locator('#publication').count();
    read=async()=>route==='studio-ink'?p.evaluate(()=>JSON.stringify(materialSession.doc.blocks[0].items[0]).includes('v_{0x}^{2}')):p.evaluate(async()=>{const d=await QuantumOfficeInkHost.captureRecovery();return JSON.stringify(d).includes('v_{0x}^{2}')});
   }else if(route==='writer'){
    await p.evaluate(()=>route('writer'));const page=p.locator('#qo-writer-page');await page.fill('Сила тяжести.');await page.press('End');
    if(!await p.locator('[data-action="writer-formula"]').isVisible())await click('[data-tab="insert"]:visible');
    open=()=>click('[data-action="writer-formula"]');edit=()=>page.locator('[data-qo-equation]').first().dblclick();verifyParent=()=>page.count();read=()=>page.locator('[data-qo-equation]').first().getAttribute('data-qo-equation').then(s=>s.includes('v_{0x}^{2}'));
   }else if(route==='task'||route==='builder'){
    if(route==='task'){await seedBank(p);await p.reload();await click('.global-bar [data-target="bank"]');await click('[data-bank-edit="'+id+'"]');}
    else{await p.evaluate(()=>route('work'));await click('[data-qw-action="quick-add"][data-type=short]');}
    const parent=p.locator('[data-bank-live=prompt]').first(),select=p.locator('[data-bank-format-select=formula]').first();await parent.click();await p.keyboard.press('End');
    open=async()=>{if(!await select.isVisible())await p.getByRole('button',{name:'Ещё ▾',exact:true}).first().click();await select.selectOption('math');};
    edit=()=>parent.locator('[data-qw-live-atom][data-qw-live-value="v_{0x}^{2}"]').last().dblclick();verifyParent=()=>parent.count();read=()=>parent.innerHTML().then(t=>t.includes('v_{0x}^{2}'));
   }else if(route==='material'||route==='visual'){
    await click('.global-bar [data-target="studio"]');const doc=await p.evaluate(kind=>{
     const d=materialNew('lecture');d.title='INK02 formula test '+kind;const block=materialBlock();
     block.items=[kind==='material'?{...materialText(),source:'Формула: '}: {id:materialId(),kind:'diagram',model:qwValidateDiagram([{kind:'arrow',x:90,y:170,x2:255,y2:115,label:''}]),caption:'Сила',width:72,align:'center'}];d.blocks=[block];return materialValidate(d);
    },route);
    await p.locator('#material-file').setInputFiles({name:'formula.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
    if(route==='material'){const par=p.locator('[data-ms-text]').first();await par.focus();await par.press('Control+End');open=async()=>{await p.locator('[data-ms="insert-kind"]').selectOption('formula');await click('[data-ms="insert"]');};edit=()=>par.locator('[data-qw-live-atom]').last().dblclick();verifyParent=()=>par.count();read=()=>par.innerHTML().then(t=>t.includes('v_{0x}^{2}'));}
    else{await p.locator('.ms-diagram-object figure').dblclick();const d=p.locator('.qw-visual-dialog');const obj=d.locator('[data-object-select="0"]');if(!await obj.isVisible())await d.locator('.qw-objects-section summary').click();await obj.click();open=edit=()=>d.locator('[data-open-label-equation]').click();verifyParent=()=>d.count();read=()=>d.locator('#qw-object-label').inputValue().then(v=>v.includes('v_{0x}^{2}'));}
   }else{
    await p.evaluate(async()=>{route('photo');qoPsEnterEditor();qoPhotoCanvasW=800;qoPhotoCanvasH=600;qoPhotoBG='#ffffff';qoPhotoTransparent=false;qoPhotoStrokes=[];qoPhotoImage=null;qoPhotoImageSrc='';for(const spec of psTypeSpecs){await psTypeAddComposition(spec.key);if(qoPhotoStrokes.some(x=>x.psEquation))break;}const eq=qoPhotoStrokes.find(v=>v.psEquation);qoPhotoSetSelection([eq.id]);qoPhotoRefresh();});
    open=edit=()=>click('[data-ps-type="equation-edit"]');verifyParent=()=>p.locator('#qs-inspector').count();read=()=>p.evaluate(()=>qoPhotoStrokes.some(v=>v.psEquation?.source.includes('v_{0x}^{2}')));
   }
   await open();await eq.waitFor();
   for(const g of [0,1,7,9,0])await L('[data-eq-group="'+g+'"]').click();mark('real toolbar invocation, five categories');
   // Replace any prefilled scientific label or Photo equation through source,
   // then ensure the actual edit stops perform one native structural edit.
   await openCode('');await L('[data-eq-tool="subsup"]').click();
   let node=L('[data-node="subsup"]').first(),base=node.locator(':scope > .qw-eq-slot').nth(0).locator('input').first(),sub=node.locator(':scope > .qw-eq-slot').nth(1).locator('input').first(),sup=node.locator(':scope > .qw-eq-slot').nth(2).locator('input').first();
   A.equal(await base.evaluate(n=>n===document.activeElement),true);await base.fill('v');await p.keyboard.press('Tab');A.ok(await sub.evaluate(n=>n===document.activeElement));await sub.fill('0x');await p.keyboard.press('Tab');A.ok(await sup.evaluate(n=>n===document.activeElement));await sup.fill('2');await p.keyboard.press('Shift+Tab');A.ok(await sub.evaluate(n=>n===document.activeElement));
   A.equal(await source(),'{v}_{0x}^{2}');if(route!=='photo'&&route!=='bank-ink'&&route!=='studio-ink') A.equal(await L('[data-eq-preview] msubsup').count(),1);
   A.equal(await L('[data-eq-apply]').isEnabled(),true);await openCode('v_{0x}^{2}');await L('[data-eq-apply]').click();await eq.waitFor({state:'detached'});
   await p.waitForTimeout(300);A.ok(await verifyParent());mark('applied editable base-index-power and parent retained');
   await edit();await eq.waitFor();A.match(await source(),/v_?\{0x\}\^\{2\}|\{v\}_\{0x\}\^\{2\}/);
   if(route==='writer'){
    for(const s of samples){await openCode(s);A.equal(await source(),s);A.ok(await L('[data-eq-apply]').isEnabled(),s);A.equal(await L('[data-eq-preview] [data-eq-edit-space]').count(),0,s);}
    await openCode('a');const root=L('[data-eq-build] > .qw-eq-slot > input').first();await root.focus();await root.evaluate(n=>{n.focus();n.select()});await L('[data-eq-tool="sub"]').click();A.equal(await source(),'{a}_{}');await L('[data-eq-undo]').click();A.equal(await source(),'a');await L('[data-eq-redo]').click();A.equal(await source(),'{a}_{}');mark('six requested LaTeX round trips, selection wrapping, single undo/redo');
   }else await openCode('a_{n+1}');
   // Cancel through Escape (including dirty-discard confirmation). Actual
   // caller restores its old parent and selection; must not commit this draft.
   await p.keyboard.press('Escape');if(await eq.count())await p.keyboard.press('Escape');await eq.waitFor({state:'detached'});A.ok(await verifyParent());
   await edit();await eq.waitFor();A.match(await source(),/v_?\{0x\}\^\{2\}|\{v\}_\{0x\}\^\{2\}/);await L('[data-eq-cancel]').click();await eq.waitFor({state:'detached'});mark('cancel and reopen committed original, not discarded draft');
   A.deepEqual(result.errors,[]);result.pass=true;
  }catch(e){result.error=e.stack;await p.screenshot({path:P.join(out,route+'-fail.png')}).catch(()=>{});console.error(route,e.message);process.exitCode=1;}finally{await c.close();await fs.writeFile(P.join(out,'result.json'),JSON.stringify(r,null,2));}
 }
 await b.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
