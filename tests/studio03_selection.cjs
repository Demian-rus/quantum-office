const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const baseline=process.argv.includes('--baseline'),tag=baseline?'before':'after';
 const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'qo-selection');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch(),ctx=await browser.newContext({offline:true,viewport:{width:1440,height:940},
  ...(process.env.QO_VIDEO?{recordVideo:{dir:out,size:{width:1152,height:752}}}:{})});
 const p=await ctx.newPage(),video=p.video(),errors=[];
 p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
  const doc=await p.evaluate(()=>{
   const d=materialNew('lecture');d.title='Движение тел и энергия';
   d.blocks[0].title='Работа силы';
   d.blocks[0].items=[{...materialText(),source:'Первая строка для проверки.\n\nСила меняет скорость тела.\n\nПоследняя строка абзаца.'},
    {...materialText(),source:'Соседний блок с **формулой** \\(E=mc^2\\).'},
    {id:materialId(),kind:'graph',model:qwGraphDefault(),width:30,caption:'Скорость'}];
   d.blocks.push({...materialBlock(),title:'Следующий раздел',items:Array.from({length:24},()=>({...materialText(),source:'Пример движения.'}))});
   return d;
  });
  await p.locator('#material-file').setInputFiles({name:'selection.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const el=p.locator('[data-ms-text]').first(),other=p.locator('[data-ms-text]').nth(1),key=k=>p.keyboard.press(k);
  const control=k=>p.locator('[data-ms="'+k+'"]');
  await el.waitFor();await other.locator('[data-qw-live-atom]').waitFor();
  const point=async(i,n)=>el.evaluate((e,[i,n])=>{
   const t=e.children[i].firstChild,r=document.createRange();r.setStart(t,n);r.collapse(true);
   const b=r.getBoundingClientRect();return [b.x,b.y+b.height/2];
  },[i,n]);
  const state=()=>el.evaluate(e=>{
   const s=getSelection(),mark=qwLiveBookmark(e);
   return {text:s.toString(),mark,anchor:s.anchorOffset,focus:s.focusOffset,active:materialSession.active===e.dataset.msText,
    saved:JSON.stringify(materialSession.bookmark)===JSON.stringify(mark),section:document.querySelector('[data-outline-id][aria-current]')?.dataset.outlineId===e.closest('[data-section]').dataset.section};
  });
  const trace=[];
  async function gesture(name,from,to,via,hold){
   if((await state()).text)await key('ArrowRight');
   await p.mouse.move(...from);await p.mouse.down();if(via)await p.mouse.move(...via,{steps:10});
   await p.mouse.move(...to,{steps:name==='autosave'?3:14});if(hold)await hold();
   const before=await state();await p.mouse.up();const after=await state();
   trace.push({name,before,after});fs.writeFileSync(path.join(out,tag+'.json'),JSON.stringify(trace,null,2));
   if(name==='right')await p.screenshot({path:path.join(out,tag+'.png')});
   if(!baseline){
    assert.ok(before.text&&before.mark,name);assert.deepEqual(after,{...before,saved:true,active:true,section:true},name);
   }
   await p.waitForTimeout(100);
   return after;
  }
  const b=await el.boundingBox(),c=await other.boundingBox(),mid=await point(1,5),right=[b.x+b.width+4,mid[1]],left=[b.x-4,mid[1]];
  await gesture('right',mid,right);await gesture('left',await point(1,12),left);
  await gesture('down',await point(0,7),[mid[0],b.y+b.height+4]);
  await gesture('up',await point(2,12),[mid[0],b.y-4]);
  await gesture('margin',mid,[b.x-23,b.y+b.height+9]);
  await gesture('neighbor',mid,[c.x+50,c.y+10]);
  await gesture('return',mid,await point(1,18),right);
  console.log(trace.map(t=>[t.name,t.before.text.length,t.after.text.length,t.after.saved]));
  if(baseline)return;
  assert.deepEqual(trace.slice(0,2).map(t=>[t.after.anchor,t.after.focus]),[[5,26],[12,0]]);
  assert.equal(trace[1].after.text,'Сила меняет ');
  // Verify exact replacement, deletion and clipboard using native keyboard events.
  const text=()=>el.innerText(),original=await text(),undo=()=>control('undo').click(),redo=()=>control('redo').click();
  const selected=await gesture('replace',mid,right);
  assert.equal(selected.text.trim(),'меняет скорость тела.');
  await p.keyboard.type('X');assert.equal(await text(),original.replace(selected.text,'X'));
  await undo();assert.equal(await text(),original);await redo();assert.equal(await text(),original.replace(selected.text,'X'));await undo();
  for(const k of ['Delete','Backspace']){
   await gesture(k,mid,right);await key(k);assert.equal(await text(),original.replace(' '+selected.text,'\u00a0'));await undo();
  }
  await p.mouse.dblclick(...await point(1,8));assert.equal((await state()).text.trim(),'меняет');
  await key('Control+c');await key('ArrowRight');await key('Control+v');assert.match(await text(),/меняет\s*меняет/);await undo();
  await p.mouse.click(...await point(1,5));await key('Shift+ArrowRight');assert.equal((await state()).text,'м');
  await key('Control+x');assert.equal(await text(),original.replace('меняет','еняет'));await key('Control+v');assert.equal(await text(),original);
  await key('Control+a');assert.equal((await state()).text.replace(/\s+/g,' '),original.replace(/\s+/g,' '));
  await other.click();assert.equal(await other.evaluate(e=>document.activeElement===e),true);
  await p.locator('.ms-graph-object figure').click();await control('object-properties').waitFor();
  await el.click();await el.scrollIntoViewIfNeeded();
  await p.evaluate(()=>document.querySelector('.ms-scroll').scrollTop=0);
  // A real edit schedules autosave. Hold the mouse until the revision advances.
  await other.click();await key('End');const revision=await p.evaluate(()=>materialSession.revision);
  await p.keyboard.type('!');
  const caret=await other.evaluate(e=>qwLiveBookmark(e));
  await p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty);
  assert.deepEqual(await other.evaluate(e=>qwLiveBookmark(e)),caret);
  await p.keyboard.type('?');
  const saved=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty);
  await gesture('autosave',await point(1,5),right,null,async()=>{
   assert.ok(await p.evaluate(()=>materialSession.dirty||!!materialSession.pending),'save still scheduled while dragging');
   await saved();
  });
  assert.ok(await p.evaluate(()=>materialSession.revision)>revision);
  // SD02 displays the active range's controls in the contextual formatting bar.
  const quick=k=>p.locator('[data-sd02-action="'+k+'"]');
  for(const k of ['bold','italic','underline','font','size','color']){
   if(!(await p.locator('.sd02-qf-toolbar').isVisible()))await p.keyboard.press('Alt+F10');
   if(['bold','italic','underline'].includes(k))await quick({bold:'weight',italic:'slant',underline:'decoration'}[k]).click();
   if(k==='font'){await quick('font').click();await p.locator('[data-sd02-search]').fill('Arial');await p.locator('[data-sd02-font=arial]').click();}
   if(k==='size'){await p.locator('[data-sd02-size]').fill('18');await p.locator('[data-sd02-size]').press('Enter');}
   if(k==='color'){await quick('palette').click();await p.locator('[data-sd02-hex]').fill('#234567');await p.locator('[data-sd02-hex]').press('Enter');}
   await saved();assert.equal((await state()).text,selected.text,k);
  }
  const styles=await el.evaluate(e=>{
   const s=getComputedStyle(getSelection().getRangeAt(0).startContainer.parentElement);
   return [s.fontWeight,s.fontStyle,s.textDecorationLine,s.fontFamily.split(',')[0],s.fontSize,s.color,e.children[1].firstChild.parentElement.tagName];
  });
  assert.deepEqual(styles.slice(0,6),['700','italic','underline','Arial','24px','rgb(35, 69, 103)']);
  assert.equal(await text(),original);
  await gesture('scroll',await point(0,5),await point(2,7),null,async()=>{await p.mouse.wheel(0,820);await p.waitForTimeout(180);});
  await other.click();await key('Control+a');
  assert.ok(await other.evaluate(e=>qwLiveRange(e)?.intersectsNode(e.querySelector('[data-qw-live-atom]'))));
  await key('ArrowRight');await saved();const final=await p.evaluate(()=>materialSession.doc);
  assert.match(final.blocks[0].items[1].source,/E=mc\^2/);
  await control('to-catalog').click();await p.reload();await p.locator('[data-material-id="'+doc.id+'"]').click();await el.waitFor();
  assert.deepEqual(await p.evaluate(()=>materialSession.doc),final);assert.deepEqual(errors,[]);
  console.log('PASS',out);
 }finally{await ctx.close();if(video)await video.saveAs(path.join(out,tag+'.webm'));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
