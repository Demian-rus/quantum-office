// Actual isolated Studio gestures, commands, history and persistence. Coordinates
// are derived from DOM text ranges; selection/commands are mouse/keyboard events.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const target=path.resolve(process.argv[2]||'Quantum-Office.html'),out=path.resolve(process.argv[3]||'evidence/sd02-format');
fs.mkdirSync(out,{recursive:true});const profile=fs.mkdtempSync(path.join(out,'synthetic-profile-'));
const opts={headless:true,offline:true,viewport:{width:1440,height:900},acceptDownloads:true,...(process.env.QO_TEST_BROWSER?{executablePath:process.env.QO_TEST_BROWSER}:{channel:'msedge'})};
const report={sha256:createHash('sha256').update(fs.readFileSync(target)).digest('hex'),checks:[],errors:[],requests:[]};
const saveReport=()=>fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
function log(name,value){report.checks.push({name,pass:true,value});saveReport();console.log(name,JSON.stringify(value));}
let ctx,p;
const ctl=k=>p.locator('[data-ms="'+k+'"]'),q=k=>p.locator('[data-sd02-action="'+k+'"]');
const ack=()=>p.waitForFunction(()=>!materialSession.dirty&&!materialSession.pending&&materialSaveLabel()==='Сохранено в библиотеке');
const selection=()=>p.evaluate(()=>{const s=document.querySelector('[data-ms=body]').sd02Selection;return {count:s.count,parts:s.parts()?.map(x=>({id:x.id,start:x.start,end:x.end,text:x.range.toString()})),appearance:document.querySelector('[data-ms=body]').sd02Appearance()};});
const state=()=>p.evaluate(()=>({doc:structuredClone(materialSession.doc),seq:materialSession.editSeq,ack:materialSession.ackSeq,rev:materialSession.revision,undo:materialSession.undo.length,redo:materialSession.redo.length,label:materialSaveLabel(),hosts:[...document.querySelectorAll('[data-ms-text]')].map(el=>{
 const m=sd02TextMap(el),styles=[];
 for(const u of m.units){if(u.type==='text'){const style={...qwReadAppearance(u.node.parentElement,el),computedWeight:getComputedStyle(u.node.parentElement).fontWeight};for(let n=u.start;n<u.end;n++)styles[n]=style;}else styles[u.start]={atom:u.type,value:u.node.dataset.qwLiveValue||null};}
 return {id:el.dataset.msText,witness:m.witness,styles};
})}));
const words=[['t0','сила трения',0],['t0','нормальная реакция',0],['t1','ускорение',0]];
const phrasePoint=async(id,phrase,n=0)=>{
 const el=p.locator('[data-ms-text="'+id+'"]');await el.scrollIntoViewIfNeeded();
 return el.evaluate((host,{phrase,n})=>{const m=sd02TextMap(host),full=m.units.map(u=>u.type==='text'?u.node.data:u.type==='br'?'\n':'\ufffc').join('');let at=-1;for(let i=0;i<=n;i++)at=full.indexOf(phrase,at+1);if(at<0)throw Error('phrase absent '+phrase);
  const r=sd02Range(host,at,at+phrase.length),a=r.cloneRange(),b=r.cloneRange();a.collapse(true);b.collapse(false);
  const pos=x=>{const r=x.getBoundingClientRect();return [r.x+.2,r.y+r.height/2]};return {a:pos(a),b:pos(b),start:at,end:at+phrase.length};
 },{phrase,n});
};
async function drag(id,phrase,n=0,ctrl=false,reverse=false){
 if(ctrl)await p.keyboard.down('Control');const pt=await phrasePoint(id,phrase,n),[a,b]=reverse?[pt.b,pt.a]:[pt.a,pt.b];
 await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:14});await p.mouse.up();if(ctrl)await p.keyboard.up('Control');await p.waitForTimeout(70);return {id,start:pt.start,end:pt.end,text:phrase};
}
function verifyStyles(before,after,parts,changed){
 assert.deepEqual(after.hosts.map(x=>[x.id,x.witness]),before.hosts.map(x=>[x.id,x.witness]),'exact text and atoms');
 const selected=(id,n)=>parts.some(x=>x.id===id&&x.start<=n&&n<x.end);
 for(const a of after.hosts){const b=before.hosts.find(x=>x.id===a.id);assert.equal(a.styles.length,b.styles.length);
  for(const [n,style] of a.styles.entries()){
   if(!selected(a.id,n)||b.styles[n]?.atom)assert.deepEqual(style,b.styles[n],`nonselection ${a.id}:${n}`);
   else for(const [key,value] of Object.entries(b.styles[n])){
    const expected=Object.hasOwn(changed,key)?changed[key]:value;assert.deepEqual(style[key],expected,`${a.id}:${n}:${key}`);
   }
  }
 }
}
const start=async()=>{ctx=await chromium.launchPersistentContext(profile,opts);p=ctx.pages()[0];p.setDefaultTimeout(7500);p.on('pageerror',e=>report.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url())});p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(target).href);};
const studio=async()=>{if(!await p.locator('[data-ms=list]').count()){await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();}};
const importDoc=async(doc)=>{await p.locator('#material-file').setInputFiles({name:'sd02-fixture.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.locator('[data-ms-text]').first().waitFor();};
const clickQ=async key=>{await q(key).click();await p.waitForTimeout(110);};
const save=async(name)=>{const wait=p.waitForEvent('download');await ctl('export').click();const d=await wait;const file=path.join(out,name);await d.saveAs(file);return JSON.parse(fs.readFileSync(file,'utf8'));};
const printData=async()=>p.evaluate(()=>{const d=materialSession.doc;return {clean:materialExportText(d),full:materialExportText(d,{notes:true}),markdown:materialExportText(d,{markdown:true}),voice:materialExportText(d,{voice:true}),html:materialPrintHTML(d,false)};});
(async()=>{try{await start();await studio();const doc=await p.evaluate(()=>{
 const d=materialNew('lecture');d.title='SD02 · Сила трения';d.blocks=[{id:'s0',title:'Первый раздел',items:[
 {id:'t0',kind:'text',source:'Здесь сила трения и **нормальная реакция** действуют. И снова сила трения.\n\nНезависимый абзац '+String.raw`\(F=ma\)`+'. Сохранить форму.'},
 {id:'draw0',kind:'graph',model:qwGraphDefault(),width:25,caption:'Наглядный график'},
 {id:'q0',kind:'quote',source:'++Цитата++ с экспериментом.'},
 {id:'n0',kind:'note',source:'SD02-PRIVATE-MARK личная заметка.'}]},
 {id:'s1',title:'Второй раздел',items:[{id:'t1',kind:'text',source:'Здесь ускорение и снова ускорение. Сочетание символов: е\u0301 🚀, повторное ускорение.'},{id:'r1',kind:'text',source:'Остальной текст и ++__подчёркнутое слово__++.'}]}];return d;
 });await importDoc(doc);await ack();let initial=await state();const noChange=()=>state().then(s=>[s.seq,s.rev,s.undo,s.doc.updatedAt]);
 const pieces=[];pieces.push(await drag(...words[0]));pieces.push(await drag(...words[1],true));pieces.push(await drag(...words[2],true));
 const set=await selection();assert.equal(set.count,3);assert.deepEqual(set.parts.map(({id,start,end,text})=>({id,start,end,text})),pieces);assert.equal(set.appearance.weight,undefined,'mixed bold');
 assert.deepEqual(await noChange(),[initial.seq,initial.rev,initial.undo,initial.doc.updatedAt]);log('three real Ctrl gestures, mixed bold, no selection mutation',set);
 await p.screenshot({path:path.join(out,'three-selected.png')});
 await clickQ('palette');await p.locator('[data-sd02-hex]').fill('#A12649');await p.locator('[data-sd02-hex]').press('Enter');await ack();
 let color=await state();verifyStyles(initial,color,pieces,{color:'#a12649'});assert.equal(color.undo,initial.undo+1);assert.equal(color.seq,initial.seq+1);assert.equal((await selection()).count,3);log('one transaction color, exact unselected style preservation',color.doc.blocks.map(x=>x.items.map(i=>i.source||i.kind)));
 await clickQ('weight');await ack();let bold=await state();verifyStyles(color,bold,pieces,{weight:'bold',computedWeight:'700'});assert.equal(bold.undo,color.undo+1);assert.equal(bold.seq,color.seq+1);log('mixed bold -> all bold, one Undo entry',bold.seq);
 await clickQ('font');await p.locator('[data-sd02-search]').fill('Arial');await p.locator('[data-sd02-font=arial]').click();await ack();let font=await state();verifyStyles(bold,font,pieces,{font:'arial'});assert.equal(font.undo,bold.undo+1);assert.equal(font.seq,bold.seq+1);assert.deepEqual(font.doc.blocks[0].items.filter(i=>i.kind!=='text'),initial.doc.blocks[0].items.filter(i=>i.kind!=='text'));log('font all three, exact graph/quote/private note untouched',font.seq);
 await p.screenshot({path:path.join(out,'three-formatted.png')});
 await ctl('undo').click();await ack();let undone=await state();assert.deepEqual(undone.doc.blocks,bold.doc.blocks);assert.equal((await selection()).count,3);log('single Undo font only, color and bold retained',undone.seq);
 await ctl('redo').click();await ack();assert.deepEqual((await state()).doc.blocks,font.doc.blocks);log('Redo restores all three exact',font.doc.blocks[0].items[0].source);
 // No-op applying current color should not create a dirty flag, history or date.
 const unchanged=await noChange();await clickQ('repeat-color');await p.waitForTimeout(320);assert.deepEqual(await noChange(),unchanged);log('repeat same color does not create history',unchanged);
 // User-visible selected-state and actual keyboard command route.
 await p.keyboard.press('Escape');if((await selection()).count)await p.keyboard.press('Escape');
 assert.equal((await selection()).count,0);await drag('r1','подчёркнутое',0);let preToggle=await state();const one=(await selection()).parts;
 await p.keyboard.press('Control+u');await ack();let toggled=await state();verifyStyles(preToggle,toggled,one,{underline:false,decoration:'none'});log('nested Markdown underline removed only from selected substring',toggled.doc.blocks[1].items[1].source);
 await clickQ('clear');await ack();const cleared=await state();const r=cleared.hosts.find(x=>x.id==='r1');assert.equal(r.styles[one[0].start].weight,'normal');assert.equal(r.styles[one[0].start].underline,false);assert.equal(r.styles[one[0].end+1].underline,true);log('clear inline formatting, adjacent nested style preserved',cleared.doc.blocks[1].items[1].source);
 // Forced delayed and failed material store. Real UI edits, repository boundary only.
 await drag('t1','ускорение',1);await drag('t0','сила трения',1,true,true);const two=(await selection()).parts;
 await p.evaluate(()=>{const old=materialStore;globalThis.sd02Gate={mode:'delay',release:null,old};materialStore=async(op,args)=>{if(op==='put'){if(sd02Gate.mode==='delay')await new Promise(r=>sd02Gate.release=r);if(sd02Gate.mode==='fail')throw Error('SD02 synthetic write failure');}return old(op,args);};});
 await clickQ('slant');await p.waitForFunction(()=>sd02Gate.release!==null);assert.equal((await state()).label,'Запись в библиотеку…');const draft=await state();assert.equal((await selection()).count,2);await p.evaluate(()=>{sd02Gate.mode='fail';sd02Gate.release()});await p.waitForFunction(()=>materialSession.error&&!materialSession.pending);const failed=await state();assert.deepEqual(failed.doc.blocks,draft.doc.blocks);assert.match(failed.label,/Ошибка/);log('delayed/failing write retains complete transaction and selection',failed.label);
 await p.evaluate(()=>sd02Gate.mode='pass');await p.getByRole('button',{name:'Повторить запись'}).click();await ack();assert.deepEqual((await state()).doc.blocks,draft.doc.blocks);assert.equal((await selection()).count,2);log('user retry commits exact full draft',draft.seq);
 const exported=await save('formatted.qmaterial');const final=await state();assert.deepEqual(exported.blocks,final.doc.blocks);assert.ok(!JSON.stringify(exported).includes('sd02Selection'));
 const privacy=await printData();assert.ok(!privacy.clean.includes('SD02-PRIVATE-MARK')&&!privacy.markdown.includes('SD02-PRIVATE-MARK')&&!privacy.voice.includes('SD02-PRIVATE-MARK')&&!privacy.html.includes('SD02-PRIVATE-MARK'));assert.ok(privacy.full.includes('SD02-PRIVATE-MARK'));assert.match(privacy.html,/font-family|color:#a12649/);log('portable file / clean/full publication precision', {bytes:fs.statSync(path.join(out,'formatted.qmaterial')).size});
 const id=final.doc.id;await ctx.close();ctx=null;await start();await p.waitForTimeout(600);if(!await p.locator('[data-ms-text="t0"]').count()){if(!await p.locator('[data-ms=list]').count()){await p.locator('.global-bar [data-target=studio]').click();await p.waitForFunction(()=>document.querySelector('[data-ms=list],[data-ms-text="t0"]'));}if(!await p.locator('[data-ms-text="t0"]').count())await p.locator('[data-material-id="'+id+'"]').click();}await p.locator('[data-ms-text="t0"]').waitFor();await ack();assert.deepEqual((await state()).doc.blocks,final.doc.blocks);assert.equal((await selection()).count,0);log('cold Edge process roundtrip, selection not stored',id);
 // Actual source import of the archived revision while current revision diverges.
 await drag('t0','сила трения',0);await clickQ('slant');await ack();await p.locator('#material-file').setInputFiles(path.join(out,'formatted.qmaterial'));await p.waitForFunction(old=>materialSession.doc.id!==old,id);await ack();const copied=await state();assert.notEqual(copied.doc.id,id);const normalize=items=>items.flatMap(b=>b.items.map(({id,...i})=>i));assert.deepEqual(normalize(copied.doc.blocks),normalize(final.doc.blocks));log('reimport creates independent copy and preserves source/objects',copied.doc.id);
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.requests,[]);report.pass=true;
 }catch(error){report.pass=false;report.failure=String(error.stack||error);try{report.lastSelection=await selection();report.lastState=await state();await p.screenshot({path:path.join(out,'failure.png')});}catch{};throw error;}finally{saveReport();if(ctx)await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});