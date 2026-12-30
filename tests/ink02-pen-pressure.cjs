/* INK02 supplemental pressure and migration check.
   Uses identical ordinary and external native-ink assets through synthetic
   publisher transport, never an installed app or user profile.
   node tests/ink02-pen-pressure.cjs <html> <legacy-dir> <out> [dist-native] */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{prepare,verifyEntry}=require('./ink01-qa-final.cjs'),{launch,studioOpen,sha}=require('./ink01-qa-compat.cjs'),fixture=require('./ink01-fixture.cjs');
const [file,base,out,native]=process.argv.slice(2);
const pref='quantum-ink.tools.v2.favorite-pens';
async function run(b,external,studio,r){
 const a=await prepare(b,external),p=a.p,title='Pressure migration fixture',q=(ui,id)=>ui.ink.locator('#'+id),set=async(ui,id,value)=>q(ui,id).evaluate((o,v)=>{o.value=v;o.dispatchEvent(new Event('change',{bubbles:true}));},value);
 try{
  // C07's actual partial slots: first has explicit alpha, second lacks alpha
  // and stabilisation, third custom nib has only one setting. Migration must
  // be local to each slot and preserve the original supplied values.
  const legacy=[{tool:'pen',color:'#113355',widthMm:.78,opacity:.6,stabilization:2},{tool:'pen',color:'#225da7',widthMm:.65},{tool:'nib',angle:23}];
  await p.evaluate(({pref,legacy})=>localStorage.setItem(pref,JSON.stringify(legacy)),{pref,legacy});
  let ui;if(studio)ui=await studioOpen(p,title);else{await fixture.seedBank(p);await p.reload();ui=await fixture.openBank(p);}
  r.entry=await verifyEntry(ui,external);
  const slots=()=>ui.ink.locator('body').evaluate((d,k)=>JSON.parse(d.ownerDocument.defaultView.localStorage.getItem(k)),pref);
  r.migrated=await slots();
  A.equal(r.migrated[0].opacity,.6);A.equal(r.migrated[0].stabilization,2);A.equal(r.migrated[1].opacity,1);A.equal(r.migrated[1].stabilization,0);A.equal(r.migrated[1].pressureCurve,'flat');A.equal(r.migrated[2].angle,23);A.equal(r.migrated[2].widthMm,2.4);
  await q(ui,'add').click();await ui.sheet.locator('.ink-layer').nth(1).waitFor();
  const layer=ui.sheet.locator('.ink-layer').last();
  const synth=async(y,mouse=false)=>layer.evaluate((svg,{y,mouse})=>{
   const v=svg.ownerDocument.defaultView,group=svg.querySelector('.ink-strokes'),before=group.children.length;
   for(let i=0;i<8;i++){const xy=new v.DOMPoint(28+i*1.25,y+Math.sin(i)*.45).matrixTransform(svg.getScreenCTM()),kind=i===0?'pointerdown':i===7?'pointerup':'pointermove';svg.dispatchEvent(new v.PointerEvent(kind,{bubbles:true,cancelable:true,isPrimary:true,pointerType:mouse?'mouse':'pen',pointerId:56,button:0,buttons:kind==='pointerup'?0:1,pressure:i===0?.25:.81,clientX:xy.x,clientY:xy.y}));}
   return group.children.length-before;
  },{y,mouse});
  r.samples=[];
  for(const [i,curve,stable] of [[0,'soft',3],[1,'firm',0],[2,'flat',1]]){
   await q(ui,'ink01-favorite-'+i).click();if(!await q(ui,'options').isVisible())await q(ui,'ink01-favorite-'+i).click();
   await set(ui,'ink02-pen-tip','pen');await set(ui,'opacity',0);await set(ui,'pro-stabilization',stable);await set(ui,'pro-pressure',curve);
   if(i===0)await q(ui,'ink01-pen-only').check();
   A.equal(await q(ui,'ink01-pen-only').isChecked(),true);
   A.equal(await synth(30+i*14),1);A.equal(await synth(30+i*14,true),0);
   r.samples.push(await q(ui,'sample').evaluate(e=>e.innerHTML));
  }
  const model=studio?await p.evaluate(()=>structuredClone(document.querySelector('.ms-ink-frame').studioInk.item.model)):await p.evaluate(async()=>(await QuantumOfficeInkHost.captureRecovery()).record.ink);
  const [soft,firm,flat]=model.pages.at(-1).strokes;r.strokes=[soft,firm,flat].map(s=>({tool:s.tool,color:s.color,widthMm:s.widthMm,profile:s.profile,pressure:s.pressure}));
  A.equal(soft.profile,'formula-pen-v1');A.equal(firm.profile,'pressure-pen-v1');A.equal(flat.profile,'adaptive-pen-v1');A.ok(Math.abs(soft.pressure[0]-.5)<.00001);A.ok(soft.pressure.some(n=>n>.89&&n<.91));A.ok(Math.abs(firm.pressure[0]-.0625)<.00001);A.ok(firm.pressure.some(n=>n>.65&&n<.66));A.equal(flat.pressure,undefined);
  A.ok(r.samples[0].includes('fill-rule="nonzero"')&&r.samples[1].includes('fill-rule="nonzero"')&&r.samples[2].includes('stroke-width'));
  await p.screenshot({path:P.join(out,(external?'external':'ordinary')+'-'+(studio?'studio':'bank')+'-pressure.png')});
  r.assetHits=[...new Set(a.assetHits||[])];if(external)A.ok(r.assetHits.includes('ink.js')&&r.assetHits.includes('ink.css'));A.deepEqual(a.errors,[]);r.pass=true;
 }catch(e){r.error=e.stack;r.errors=a.errors;process.exitCode=1;console.error(external,studio,e.message);}
 finally{await a.c.close();}
}
(async()=>{await fs.mkdir(out,{recursive:true});const b=await launch(),report={sha:sha(await fs.readFile(file)),rows:[]};try{for(const external of native?[false,true]:[false])for(const studio of [false,true]){const r={external,studio};report.rows.push(r);await run(b,external,studio,r);console.log(external,studio,r.pass?'PASS':'RED');await fs.writeFile(P.join(out,'pressure.json'),JSON.stringify(report,null,2));}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
