'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const [file,out,expected='inspect']=process.argv.slice(2);
(async()=>{await fs.mkdir(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={file,errors:[]};
try{const ctx=await b.newContext({viewport:{width:1366,height:850},offline:true}),p=await ctx.newPage();p.on('pageerror',e=>r.errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);await p.goto(pathToFileURL(P.resolve(file)).href);await p.locator('.global-bar [data-target="studio"]').click();const ms=k=>p.locator('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('mini');await ms('new-title').fill('Измерение геометрии');await ms('new-title').press('Enter');const gap=ms('body').locator('.ms-gap').first();await gap.locator('summary').click();await gap.locator('[data-insert-here=diagram]').click();
const d=p.locator('dialog.qw-visual-diagram'),stage=d.locator('#qw-visual-stage svg').first();
const tool=async(k)=>{const a=d.locator('[data-tool="'+k+'"]').first();await a.evaluate(el=>{for(let node=el;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;});await a.click();};
const at=async(x,y)=>stage.evaluate((s,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());return [q.x,q.y];},[x,y]);const pull=async(a,z)=>{await p.mouse.move(...await at(...a));await p.mouse.down();await p.mouse.move(...await at(...z),{steps:10});await p.mouse.up();};
if(await d.locator('#qw-snap-geometry').isChecked())await d.locator('#qw-snap-geometry').uncheck();
await tool('circle');await pull([60,60],[200,132]);await tool('ellipse');await pull([280,60],[420,132]);
r.shapes=await stage.locator('ellipse').evaluateAll(els=>els.map(e=>({rx:e.rx.baseVal.value,ry:e.ry.baseVal.value})));await stage.screenshot({path:P.join(out,'05-free-circle-vs-ellipse.png')});
if(expected==='green'){A.equal(r.shapes.length,2);A.ok(Math.abs(r.shapes[0].rx-r.shapes[0].ry)<1e-8);A.ok(r.shapes[1].rx/r.shapes[1].ry>1.5);}
await d.locator('[data-qw-action=visual-apply]').click();await d.waitFor({state:'hidden'});r.model=await p.evaluate(()=>structuredClone(materialSession.doc.blocks.flatMap(b=>b.items).find(o=>o.kind==='diagram').model));A.deepEqual(r.errors,[]);await ctx.close();
}finally{await b.close();await fs.writeFile(P.join(out,'freehand-measurements.json'),JSON.stringify(r,null,2));console.log(JSON.stringify({shapes:r.shapes,errors:r.errors}));}})().catch(e=>{console.error(e);process.exitCode=1;});
