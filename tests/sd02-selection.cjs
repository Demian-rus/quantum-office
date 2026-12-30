// Genuine pointer/keyboard operations on an ordinary Studio HTML build.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const input=path.resolve(process.argv[2]||'Quantum-Office.html'),out=path.resolve(process.argv[3]||'../sd02-A-evidence');
 fs.mkdirSync(out,{recursive:true});
 const edge=process.env.QO_EDGE||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
 const browser=await chromium.launch({executablePath:edge,headless:true}),ctx=await browser.newContext({offline:true,viewport:{width:1366,height:768}}),p=await ctx.newPage();
 const result={input,engine:browser.version(),checks:[],errors:[],network:[]};
 p.on('pageerror',e=>result.errors.push(e.message));p.on('request',r=>{/^https?:/.test(r.url())&&result.network.push(r.url())});
 const check=(name,fn)=>Promise.resolve().then(fn).then(()=>result.checks.push({name,pass:true}),e=>{result.checks.push({name,pass:false,error:e.message});console.error(name,e.message);throw e;});
 const wait=()=>p.waitForTimeout(100);
 const info=()=>p.evaluate(()=>{
  const s=document.querySelector('[data-ms=body]').sd02Selection;return {count:s.count,pieces:s.parts()?.map(x=>({id:x.id,start:x.start,end:x.end,text:x.range.toString()})),highlight:CSS.highlights.get('sd02-selection')?.size||0,selection:getSelection().toString()};
 });
 const read=()=>p.evaluate(()=>JSON.stringify(materialSession.doc));
 const key=k=>p.keyboard.press(k);
 const ctrl=async fn=>{await p.keyboard.down('Control');try{await fn();}finally{await p.keyboard.up('Control');}await wait();};
 const coord=async(field,word,occ=0,from=0,to=word.length)=>{
  const loc=p.locator('[data-ms-text]').nth(field);await loc.scrollIntoViewIfNeeded();
  return await loc.evaluate((el,{word,occ,from,to})=>{
   const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let found=0;
   for(let node=w.nextNode();node;node=w.nextNode()){
    if(node.parentElement.closest('[data-qw-live-atom]'))continue;
    let pos=-1;while((pos=node.data.indexOf(word,pos+1))>=0){
     if(found++!==occ)continue;
     const r=document.createRange(),b=(n)=>{r.setStart(node,pos+n);r.collapse(true);const box=r.getBoundingClientRect();return [box.x,box.y+box.height/2];};
     return {a:b(from),z:b(to)};
    }
   }throw Error('phrase absent: '+word);
  },{word,occ,from,to});
 };
 const drag=async(field,word,occ=0,from=0,to=word.length,reverse=false,adding=false)=>{
  const {a,z}=await coord(field,word,occ,from,to);
  const run=async()=>{await p.mouse.move(...(reverse?z:a));await p.mouse.down();await p.mouse.move(...(reverse?a:z),{steps:12});await p.mouse.up();};
  if(adding)await ctrl(run);else{await run();await wait();}
 };
 try{
  await p.goto(pathToFileURL(input).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
  const doc=await p.evaluate(()=>{
   const d=materialNew('lecture');d.title='SD02 selection test';
   d.blocks[0].title='Первый раздел';
   d.blocks[0].items=[{...materialText(),source:'Сила трения. Нормальная реакция. Ускорение. Сила трения. Температура. Плотность. Энергия. Импульс. Композиция: е́ и 👍🏽.'},
    {...materialText(),kind:'quote',source:'Ускорение и нормальная реакция. Повтор: ускорение. \\(E=mc^2\\).'}];
   d.blocks.push({...materialBlock(),title:'Второй раздел',items:[
    {...materialText(),source:'Сила трения. Нормальная реакция. Ускорение. Сила трения. Потенциал. Заряд.'},
    {...materialText(),kind:'note',source:'Личная заметка. Сила трения. Не скрытая сейчас.'},
    ...Array.from({length:20},(_,i)=>({...materialText(),source:'Маркер '+String(i).padStart(2,'0')+' для проверки списка.'}))]});
   return d;
  });
  await p.locator('#material-file').setInputFiles({name:'sd02-a.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await p.locator('[data-ms-text]').first().waitFor();await p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty);
  const original=await read();
  await check('ordinary native drag first phrase',async()=>{
   await drag(0,'Сила трения');const s=await info();assert.equal(s.count,1);assert.deepEqual(s.pieces.map(x=>x.text),['Сила трения']);assert.equal(s.selection,'Сила трения');
  });
  await check('Ctrl adds second phrase across another object',async()=>{
   await drag(1,'нормальная реакция',0,0,'нормальная реакция'.length,true,true);const s=await info();assert.equal(s.count,2);assert.deepEqual(s.pieces.map(x=>x.text),['Сила трения','нормальная реакция']);assert.equal(s.highlight,2);
  });
  await check('release Ctrl and scroll then add third in next section',async()=>{
   await drag(2,'Ускорение',0,0,'Ускорение'.length,false,true);const s=await info();assert.equal(s.count,3);assert.deepEqual(s.pieces.map(x=>x.text),['Сила трения','нормальная реакция','Ускорение']);assert.equal(s.highlight,3);
   await p.screenshot({path:path.join(out,'three.png')});
  });
  await check('repeat identical Ctrl drag is not duplicate',async()=>{
   await drag(2,'Ускорение',0,0,'Ускорение'.length,true,true);assert.equal((await info()).count,3);
  });
  await check('Ctrl click removes only chosen fragment',async()=>{
   const q=await coord(1,'нормальная реакция',0,5,6);
   await ctrl(async()=>p.mouse.click(...q.a));const s=await info();assert.equal(s.count,2);assert.deepEqual(s.pieces.map(x=>x.text),['Сила трения','Ускорение']);
  });
  await check('Ctrl drag overlapping fragment coalesces',async()=>{
   await drag(0,'Сила трения.',0,4,'Сила трения.'.length,false,true);
   const s=await info();assert.equal(s.count,2);assert.deepEqual(s.pieces.map(x=>x.text),['Сила трения.','Ускорение']);
  });
  await check('Ctrl empty page does not alter set or document',async()=>{
   const b=await p.locator('[data-ms-text]').nth(0).boundingBox(),body=await p.locator('[data-ms=body]').boundingBox();
   let xy=await p.evaluate(({b,body})=>{for(let y=Math.max(b.y-10,body.y);y<Math.min(b.y+5,body.y+body.height);y++)for(let x=body.x+1;x<body.x+8;x++){const e=document.elementFromPoint(x,y);if(e&&e.closest('[data-ms=body]')&&!e.closest('[data-ms-text],button,summary,input,[data-block=title]'))return [x,y];}return null;},{b,body});
   if(!xy){const box=await p.locator('[data-ms=body]').boundingBox();xy=[Math.floor(box.x+2),Math.floor(box.y+2)];}
   await ctrl(async()=>p.mouse.click(...xy));assert.equal((await info()).count,2);assert.equal(await read(),original);
  });
  await check('multi Delete/Backspace/text/cut/paste cannot mutate material',async()=>{
   for(const k of ['Delete','Backspace','X','Enter','Control+x','Control+v'])await key(k);
   assert.equal(await read(),original);assert.equal((await info()).count,2);
  });
  await check('multi copy preserves document ordering and exact selected text',async()=>{
   await key('Control+c');await p.evaluate(()=>{const t=document.createElement('textarea');t.id='sd02-a-clipboard';document.body.append(t);t.focus();});
   await key('Control+v');const copied=await p.locator('#sd02-a-clipboard').evaluate(t=>{const v=t.value;t.remove();return v;});
   assert.equal(copied,'Сила трения.\n\nУскорение');assert.equal(await read(),original);
  });
  await check('multi copy preserves selected trailing spaces exactly',async()=>{
   await drag(0,'Сила трения. ');await drag(2,'Ускорение. ',0,0,'Ускорение. '.length,false,true);
   assert.deepEqual((await info()).pieces.map(x=>x.text),['Сила трения. ','Ускорение. ']);
   await key('Control+c');await p.evaluate(()=>{const t=document.createElement('textarea');t.id='sd02-a-whitespace';document.body.append(t);t.focus();});
   await key('Control+v');const copied=await p.locator('#sd02-a-whitespace').evaluate(t=>{const v=t.value;t.remove();return v;});
   assert.equal(copied,'Сила трения. \n\nУскорение. ');assert.equal(await read(),original);
  });
  await check('Ctrl drag on formula atom alone does not add a text range',async()=>{
   await drag(0,'Энергия');const atom=p.locator('[data-qw-live-atom]').first();await atom.scrollIntoViewIfNeeded();const box=await atom.boundingBox();
   await ctrl(async()=>{await p.mouse.move(box.x+box.width*.25,box.y+box.height*.5);await p.mouse.down();await p.mouse.move(box.x+box.width*.75,box.y+box.height*.5,{steps:10});await p.mouse.up();});
   assert.equal((await info()).count,1);assert.deepEqual((await info()).pieces.map(x=>x.text),['Энергия']);assert.equal(await read(),original);
  });
  await check('plain title Ctrl and metadata fields retain native editing semantics',async()=>{
   await drag(0,'Энергия');await drag(2,'Заряд',0,0,5,false,true);
   const title=p.locator('[data-block=title]').first();await title.scrollIntoViewIfNeeded();await ctrl(async()=>title.click());assert.equal((await info()).count,0);
   await key('Control+a');assert.equal(await p.evaluate(()=>getSelection().toString()),'Первый раздел');
   await key('Control+b');assert.equal(await read(),original);
   await drag(0,'Температура');await drag(2,'Потенциал',0,0,9,false,true);await p.locator('[data-ms=title]').click();await key('Control+a');
   assert.equal((await info()).count,0);assert.equal(await p.locator('[data-ms=title]').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),'SD02 selection test');assert.equal(await read(),original);
  });
  await check('window focus roundtrip retains collected set',async()=>{
   await drag(0,'Энергия');await drag(2,'Заряд',0,0,5,false,true);const before=await info();
   await p.evaluate(()=>{window.sd02TestBlurs=0;window.addEventListener('blur',()=>window.sd02TestBlurs++);});
   const other=await p.context().newPage();await other.bringToFront();await p.waitForTimeout(100);await p.bringToFront();await other.close();
   result.blurEvents=await p.evaluate(()=>window.sd02TestBlurs);assert.equal((await info()).count,before.count);assert.deepEqual((await info()).pieces,before.pieces);assert.equal(await read(),original);
  });
  await check('cancel pending Ctrl gesture on synthetic window blur event',async()=>{
   await drag(0,'Энергия');await drag(2,'Заряд',0,0,5,false,true);const before=await info();
   const q=await coord(0,'Плотность');await p.keyboard.down('Control');await p.mouse.move(...q.a);await p.mouse.down();await p.mouse.move(...q.z,{steps:10});
   await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.mouse.up();await p.keyboard.up('Control');await wait();
   assert.deepEqual((await info()).pieces,before.pieces);assert.equal((await info()).count,before.count);assert.equal(await read(),original);
  });
  await check('normal mouse selection replaces set, Escape clears without closing editor',async()=>{
   await drag(0,'Температура');assert.equal((await info()).count,1);await key('Escape');assert.equal((await info()).count,0);assert.ok(await p.locator('[data-ms=body]').isVisible());
  });
  await check('F04: one Escape after closing left panel clears selection, not editor',async()=>{
   const left=p.locator('[data-ms=left]'),right=p.locator('[data-ms=right]');
   if(await left.getAttribute('aria-expanded')!=='true')await left.click();
   if(await right.getAttribute('aria-expanded')!=='true')await right.click();
   await drag(1,'нормальная реакция');assert.equal((await info()).count,1);
   await left.click();assert.equal((await info()).count,1);assert.ok(await p.locator('[data-ms=body]').isVisible());
   await p.screenshot({path:path.join(out,'F04-left-closed.png')});
   await key('Escape');assert.ok(await p.locator('[data-ms=body]').isVisible());assert.equal((await info()).count,0);
   await p.screenshot({path:path.join(out,'F04-cleared.png')});
  });
  await check('stale hidden note rejects entire command and re-show restores exact set',async()=>{
   await drag(3,'Сила трения');await drag(2,'Заряд',0,0,5,false,true);const before=await info(),seq=await p.evaluate(()=>materialSession.editSeq);
   const notes=p.locator('[data-ms=show-notes]');await notes.uncheck();await wait();
   assert.equal((await info()).count,2);assert.equal((await info()).pieces,undefined);
   if(!await p.locator('[data-ms=bold]').isVisible())await p.locator('.di-studio-type').click();
   await p.locator('[data-ms=bold]').click();await wait();assert.equal(await read(),original);assert.equal(await p.evaluate(()=>materialSession.editSeq),seq);
   await notes.check();await wait();assert.deepEqual((await info()).pieces,before.pieces);
  });
  await check('twenty Ctrl-selected fragments remain discrete in document order',async()=>{
   for(let i=0;i<20;i++)await drag(i+4,'Маркер '+String(i).padStart(2,'0'),0,0,9,i%2===1,i!==0);
   const s=await info();assert.equal(s.count,20);assert.equal(s.pieces.length,20);assert.deepEqual(s.pieces.map(x=>x.text),Array.from({length:20},(_,i)=>'Маркер '+String(i).padStart(2,'0')));
   assert.equal(await read(),original);await p.screenshot({path:path.join(out,'twenty.png')});
  });
  await check('Ctrl removal down to one permits ordinary text replacement',async()=>{
   await drag(0,'Энергия');await drag(0,'Импульс',0,0,7,false,true);const q=await coord(0,'Импульс',0,2,3);
   await ctrl(async()=>p.mouse.click(...q.a));assert.equal((await info()).count,1);
   await p.keyboard.type('X');await p.waitForTimeout(120);assert.ok((await p.locator('[data-ms-text]').first().innerText()).includes('X. Импульс.'));assert.equal((await info()).count,0);
   await key('Control+z');await wait();assert.ok((await p.locator('[data-ms-text]').first().innerText()).includes('Энергия. Импульс.'));
  });
  await check('actual composite Cyrillic and emoji selection stays intact and separated',async()=>{
   await drag(0,'е́');await drag(0,'👍🏽',0,0,'👍🏽'.length,true,true);assert.deepEqual((await info()).pieces.map(x=>x.text),['е́','👍🏽']);
   const witness=await p.evaluate(()=>{const e=document.querySelector('[data-ms-text]'),before=sd02TextMap(e).witness;const c=e.cloneNode(true),w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT),n=w.nextNode();if(n.length>2){const tail=n.splitText(2),span=document.createElement('span');tail.replaceWith(span);span.append(tail);}return [before,sd02TextMap(c).witness];});
   assert.equal(witness[0],witness[1]);
  });
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.network,[]);
 }finally{fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));await browser.close();}
 console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
