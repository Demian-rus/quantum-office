/* Independent mixed-document geometry gate on actual candidate. Same args as ink01-qa-final.cjs. */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict');
const {prepare,verifyEntry,pointer}=require('./ink01-qa-final.cjs'),{launch,stored,studioOpen,sha,digest}=require('./ink01-qa-compat.cjs');
const {restoreBank,openBank,id}=require('./ink01-fixture.cjs');
const [file,base,out,native]=process.argv.slice(2);
const probe=async(p,studio)=>studio?p.evaluate(()=>structuredClone(document.querySelector('.ms-ink-frame').studioInk.item.model)):p.evaluate(async()=>{let r=await QuantumOfficeInkHost.captureRecovery();return r?.record?.ink;});
const isClick=async(l)=>l.isVisible().catch(()=>false);
async function entry(ui,kind,word){await ui.ink.locator('[data-ink01-insert]').first().click();const dlg=ui.ink.locator('#ink01-catalog[open]');await dlg.locator('input[type=search]').fill(word);await dlg.locator('[data-ink01-entry="'+kind+'"]').click();}
async function byId(ui,action){await ui.ink.locator('#'+action).click();}
async function property(ui,l){if(await isClick(l))return;if(await ui.ink.locator('#dismiss').getAttribute('aria-expanded')==='false')await ui.ink.locator('#dismiss').click();await l.waitFor({timeout:2500});}
async function setProperty(l,text){await l.fill(text);await l.press('Tab');}
async function run(b,external,studio,r){
 const a=await prepare(b,external),p=a.p,title='Geometry QA isolated',sub=external?'external':'ordinary',which=studio?'studio':'bank';
 let stage='open';try{let ui;if(studio)ui=await studioOpen(p,title);else{await restoreBank(p,JSON.parse(await fs.readFile(P.join(base,'legacy-v3.json'),'utf8')));await p.reload();ui=await openBank(p);}
 r.entry=await verifyEntry(ui,external);const model=()=>probe(p,studio),prior=await model(),pre=prior.pages[0].strokes.length;
 stage='choose pentagon and draw';await entry(ui,'2d:regular','пятиугольник');await pointer(ui,[[28,178],[51,201]]);
 let m=await model();A.equal(m.pages[0].strokes.length,pre+1);let polygon=m.pages[0].strokes[pre];A.equal(polygon.geom.type,'regular');A.equal(polygon.geom.sides,5);
 stage='select and label polygon';await byId(ui,'select');const p0=polygon.points[0],p1=polygon.points[1];const top=[(p0[0]+p1[0])/2,p0[1]];
 await pointer(ui,[top]);const labels=ui.ink.locator('[data-ink01-geom=labels]');await property(ui,labels);
 await setProperty(labels,'0, 1, 2, 3, 4');await setProperty(ui.ink.locator('[data-ink01-geom=marked]'),'0, 2');m=await model();polygon=m.pages[0].strokes[pre];A.deepEqual(polygon.geom.labels,['0','1','2','3','4']);A.deepEqual(polygon.geom.marked,[0,2]);r.pentagon={id:polygon.id,labels:polygon.geom.labels,marked:polygon.geom.marked};
 stage='cube placement';await entry(ui,'3d:solidCube','куб');await pointer(ui,[[74,177],[104,207]]);m=await model();A.equal(m.pages[0].strokes.length,pre+2);let cube=m.pages[0].strokes[pre+1];A.equal(cube.solidKind,'solidCube');
 stage='select cube / quick properties';await byId(ui,'select');
 // Selecting by rubber-band is independent of the particular projected edges.
 const region=ui.ink.locator('#pro-region');if(await isClick(region))await region.selectOption('rectangle').catch(()=>{});
 const range={x1:Math.min(...cube.points.map(q=>q[0]))-2,y1:Math.min(...cube.points.map(q=>q[1]))-2,x2:Math.max(...cube.points.map(q=>q[0]))+2,y2:Math.max(...cube.points.map(q=>q[1]))+2};
 await pointer(ui,[[range.x1,range.y1],[range.x2,range.y2]]);const angle=ui.ink.locator('[data-ink-solid=azimuth]');await property(ui,angle);
 await setProperty(angle,'58');let edited=(await model()).pages[0].strokes[pre+1];A.equal(edited.solid.azimuth,58);A.deepEqual(edited.points,cube.points,'3D view rotation changed object position');
 stage='undo and redo projection';await byId(ui,'undo');A.equal((await model()).pages[0].strokes[pre+1].solid.azimuth,cube.solid.azimuth);await byId(ui,'redo');A.equal((await model()).pages[0].strokes[pre+1].solid.azimuth,58);
 stage='handwriting and saving';await byId(ui,'pen');await pointer(ui,[[120,192],[126,194],[131,190],[136,192]]);const wanted=await model();A.equal(wanted.pages[0].strokes.length,pre+3);A.deepEqual(wanted.pages[0].strokes.slice(0,pre),prior.pages[0].strokes);A.deepEqual(wanted.pages[0].strokes[pre],polygon);r.cube={id:cube.id,initial:cube.solid.azimuth,updated:58,shapeKind:cube.solidKind};r.changedModel=digest(wanted);
 if(studio){await byId(ui,'back');await p.locator('.ms-ink-frame').waitFor({state:'detached'});await p.reload();await p.locator('.global-bar [data-target="studio"]').click();await p.locator('[data-material-id]').filter({hasText:title}).first().click();await ui.layer.waitFor();}
 else{await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('[data-bank-ink-mount]').waitFor({state:'detached'});await p.reload();ui=await openBank(p);}
 stage='cold reopen geometry';A.deepEqual(await model(),wanted);await byId(ui,'select');await pointer(ui,[top]);await property(ui,labels);await setProperty(labels,'A, B, C, D, E');A.deepEqual((await model()).pages[0].strokes[pre].geom.labels,['A','B','C','D','E']);r.editableAfterReopen=true;if(!studio){stage='independent actual PNG/PDF export';
 const prefix=which+'-'+sub,selected=prefix+'-selected.png',unselected=prefix+'-unselected.png',pdf=prefix+'-mix.pdf';
 const {UIExport}=require('./ink01-qa-compat.cjs');await UIExport(p,ui.ink,out,{name:selected});await byId(ui,'pen');
 await UIExport(p,ui.ink,out,{name:unselected});await UIExport(p,ui.ink,out,{format:'pdf',range:'current',name:pdf});
 const {execFileSync}=require('node:child_process');r.export=JSON.parse(execFileSync(process.env.QO_QA_PYTHON||'python',[P.join(__dirname,'ink01-qa-mixed-export.py'),P.join(base,'legacy-v3-export.png'),P.join(out,selected),P.join(out,unselected),P.join(out,pdf),P.join(base,'legacy-v3-export.pdf')],{encoding:'utf8'}));
 }A.deepEqual(a.errors,[]);r.pass=true;
 }catch(e){r.error=stage+': '+e.stack;console.error(sub,which,r.error.split('\n').slice(0,4).join('\n'));r.pageErrors=a.errors;await p.screenshot({path:P.join(out,sub+'-'+which+'-geometry-red.png')}).catch(()=>{});process.exitCode=1;}finally{await a.c.close();}}
(async()=>{await fs.mkdir(out,{recursive:true});const b=await launch(),report={sha:sha(await fs.readFile(file)),rows:[]};try{for(const external of (native?(process.env.QO_QA_MODES==='external'?[true]:[false,true]):[false]))for(const studio of [false,true]){const r={external,studio};report.rows.push(r);await run(b,external,studio,r);console.log(external,studio,r.pass?'PASS':'RED');await fs.writeFile(P.join(out,'geometry-qa.json'),JSON.stringify(report,null,2));}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
