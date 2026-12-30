const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
(async()=>{
  const server=spawn(process.execPath,['demos/ink-bank/serve.mjs','0'],{stdio:['ignore','pipe','inherit']});
  let browser;
  try{
    const url=await new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(String(d).match(/http:\/\/[^\s]+/)[0]));server.once('error',fail);});
    const output=process.env.QO_TEST_OUTPUT_DIR||await fs.mkdtemp(path.join(os.tmpdir(),'ink-c-'));await fs.mkdir(output,{recursive:true});
    browser=await chromium.launch();
    const context=await browser.newContext({viewport:{width:1360,height:1000}}),p=await context.newPage();
    await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await context.addInitScript(()=>{window.print=()=>{window.top.__printed=document.documentElement.outerHTML;};});
    p.setDefaultTimeout(7000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);const frame=p.frameLocator('#publication'),layer=frame.locator('.ink-layer').first();
    const edit=async()=>{await p.locator('[data-id=motion] button').click();await p.click('#open-ink');};
    const save=async rev=>{await p.click('#save');await p.locator('#message[role=status]').filter({hasText:new RegExp('^Сохранена редакция '+rev+'$')}).waitFor();};
    const draw=async(x,y)=>{const box=await layer.boundingBox();const px=box.width/210;
      await p.mouse.move(box.x+x*px,box.y+y*px);await p.mouse.down();await p.mouse.move(box.x+(x+12)*px,box.y+(y+5)*px,{steps:5});await p.mouse.up();};
    await edit();await layer.waitFor();await draw(12,13);await save(1);
    await p.click('#back');await p.reload();await edit();await layer.waitFor();
    assert.equal(await frame.locator('[data-stroke]').count(),1);await draw(35,90);await p.click('#add');
    await p.locator('#ink01-paper > summary').click();await p.locator('#grid').uncheck();await p.locator('#ink01-paper > summary').click();assert.equal(await frame.locator('.lab-grid').first().isVisible(),false);
    await frame.locator('.ink-layer').last().click({position:{x:80,y:60}});await save(2);
    await p.click('#back');await p.locator('#library').waitFor({state:'visible'});assert.equal(await p.locator('#message').textContent(),'','Closing Ink must complete without an error');await p.click('#student');await p.locator('#print').waitFor();
    assert.equal(await frame.locator('.ink-layer,[data-stroke],.qw-answer-caption').count(),0);
    const inspect=async name=>{
      await p.evaluate(()=>{delete window.__printed;});await p.click('#print');await p.waitForFunction(()=>!!window.__printed);
      const html=await p.evaluate(()=>window.__printed);const tab=await context.newPage();await tab.setContent(html);
      await tab.evaluate(()=>document.fonts.ready);const pdf=await tab.pdf({preferCSSPageSize:true,printBackground:true,path:path.join(output,name+'.pdf')});await tab.close();
      return {pages:(pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,html};
    };
    const student=await inspect('student');
    assert.doesNotMatch(student.html,/Текстовое решение 1|2 м\/с|ink-strokes/);
    const numbers=await frame.locator('.qw-task-number').allTextContents();
    assert.equal(numbers.length,2);
    await p.click('#back');let warnings=0;p.on('dialog',async d=>{warnings++;await d.accept();});
    await p.click('#teacher');await p.locator('#print').waitFor();
    assert.equal(warnings,1);assert.deepEqual(await frame.locator('.qw-task-number').allTextContents(),numbers);
    assert.equal(await frame.locator('main>.qw-print-page').count(),3);
    assert.equal(await frame.locator('.lab-grid').count(),0);
    assert.doesNotMatch(await frame.locator('body').innerText(),/2 м\/с|Текстовое решение 1/);
    assert.equal(await frame.locator('.qw-answer-caption,.qw-booklet-answer').count(),0);
    assert.ok(await frame.locator('table').count());assert.ok(await frame.locator('math').count());
    assert.ok(await frame.locator('figure svg').count());
    const teacher=await inspect('teacher');assert.equal(teacher.pages,3);
    // Current pen uses the theme-independent dark ink #172631, not pre-INK01 black.
    const storedInk=await p.evaluate(async()=>{const db=await InkLabStore.open();const row=await InkLabStore.read(db,'motion');db.close();return row.ink.ink.pages.map(p=>p.strokes.map(s=>({tool:s.tool,color:s.color,points:s.points.length,width:s.widthMm})));});
    assert.deepEqual(storedInk.map(p=>p.map(s=>s.points>1)),[[true,true],[false]]);
    assert.ok(storedInk.flat().every(s=>s.tool==='pen'&&s.color==='#172631'&&s.width>0));
    assert.equal(await frame.locator('.ink-layer path:is([stroke="#172631"],[fill="#172631"])').count(),2);
    assert.equal(await frame.locator('.ink-layer circle[fill="#172631"]').count(),1);
    await p.click('#back');await p.locator('#print-grid').check();await p.click('#teacher');await p.locator('#print').waitFor();
    assert.ok(await frame.locator('.lab-grid').count()>=3);await p.click('#back');
    await edit();await layer.waitFor();
    const fit=await p.evaluate(async()=>{
      const db=await InkLabStore.open(), row=await InkLabStore.read(db,'motion');db.close();
      const lastDot={...row.ink.ink.pages[0].strokes[0],points:[[190,290]]};
      row.ink.ink.pages=row.ink.ink.pages.slice(0,1);row.ink.ink.pages[0].strokes=[lastDot];
      const doc=await InkPublisher.teacher([row],false,'booklet');
      const results=[doc.querySelector('main').children.length,!doc.querySelector('.qw-answer-caption')&&!!doc.querySelector('.ink-layer circle')];
      for(const fill of [null,'#000000']){
        row.ink.ink.pages[0].strokes=[{id:'box',tool:'shape',shape:'rectangle',points:[[0,0],[210,297]],widthMm:1,color:'#000000',fill}];
        const d=await InkPublisher.teacher([row],false,'booklet');results.push(d.querySelector('main').children.length);
      }
      return results;
    });
    assert.deepEqual(fit,[1,true,1,1],'Ink alone never allocates a page for automatic answers');
    await p.click('#back');
    const multipage=await p.evaluate(async()=>{
      const w=document.querySelector('#office').contentWindow,t=w.qwTask('diagram');
      t.prompt=Array.from({length:85},(_,i)=>'Абзац '+(i+1)+'. Найдите длину отрезка по рисунку.').join('\n\n');
      t.diagram=[{kind:'rect',x:10,y:15,x2:110,y2:115,label:'A'}];
      const canvas=document.createElement('canvas');canvas.width=32;canvas.height=10;
      t.illustrations=[{id:'image1',kind:'image',part:'prompt',caption:'Рисунок к условию',width:40,align:'left',layout:'below',numbered:true,afterBlock:0,data:canvas.toDataURL()}];
      const source=InkContract.condition(t),first=await InkPublisher.prepared(source),copy=await InkPublisher.prepared(source,first.layout);
      const html=copy.sheets.map(s=>s.outerHTML).join('');
      return [copy.sheets.length,html.includes('data:image/png'),html.includes('data-figure-kind="diagram"'),html.includes('Абзац 85')];
    });
    assert.ok(multipage[0]>1);assert.deepEqual(multipage.slice(1),[true,true,true]);
    const legacyExchange=await p.evaluate(async()=>{
      const w=document.querySelector('#office').contentWindow;
      const make=()=>w.eval("new BankRepository({dbName:'ink-exchange-'+crypto.randomUUID(),normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}})");
      const source=make(),dest=make();
      try{
        await source.open();await dest.open();
        const t=w.qwTask('short');t.prompt='Первое условие';
        const row=await source.createTask({id:'collision',subject:'physics',task:t});
        await dest.createTask({id:'collision',subject:'physics',task:{...t,prompt:'Другое условие'}});
        const data=await source.exportBank(),imported=await dest.importBank(data);
        const snapshot=await dest._captureBackupSnapshot();
        const fresh=snapshot.records.find(r=>r.task.prompt===t.prompt);
        return imported.imported===1&&fresh.id!==row.id&&fresh.bankNumber!==row.bankNumber;
      }finally{await source.close();await dest.close();}
    });
    assert.ok(legacyExchange,'legacy exchange remaps a collision');
    const transfers=await p.evaluate(async()=>{
      const db=await InkLabStore.open(),results=[];
      const w=document.querySelector('#office').contentWindow;
      for(const kind of ['QWORK','QWBANK','QBACKUP']){
        const packed=await InkTransfer.create(db,kind),target=await InkLabStore.open('-'+crypto.randomUUID());
        let rejected=false;
        try{
          if(kind==='QWORK')w.qwValidate(packed);
          else if(kind==='QWBANK')await w.verifyBankBackupV3(packed);
          else await w.decodeOfficeBackupWithBank(JSON.stringify(packed));
        }catch{rejected=true;}
        const broken=structuredClone(packed);broken.attachments[0].revision++;
        try{await InkTransfer.restore(target,broken);throw Error('Повреждение принято');}
        catch(e){if(!String(e).includes('Повреждён пакет'))throw e;}
        if((await InkLabStore.snapshot(target)).tasks.length)throw Error('Частичный импорт');
        await InkTransfer.restore(target,packed);
        const row=await InkLabStore.read(target,'motion');
        results.push([kind,rejected,row.task.number,row.task.task.comment,row.ink.sha256===packed.attachments[0].sha256]);
        target.close();
      }
      return results;
    });
    for(const [kind,rejected,number,comment,equal] of transfers)assert.deepEqual([rejected,number,comment,equal],[true,101,'Текстовое решение 1',true],kind);
    const storage=await p.evaluate(async()=>{
      const db=await InkLabStore.open(),id='motion',read=()=>InkLabStore.read(db,id);
      const {task,ink}=await read(),ident=InkLabStore.identity(ink.bankId,task);
      const next=await InkContract.attachment(ident,3,ink.source,ink.layout,ink.ink);
      const race=await Promise.allSettled([InkLabStore.save(db,next,1),InkLabStore.save(db,next,1)]);
      const tx=db.transaction('tasks','readwrite');task.task.comment='Изменён только текст';task.revision++;
      tx.objectStore('tasks').put(task);await new Promise(ok=>tx.oncomplete=ok);
      const after=await read(),unchanged=after.ink.sha256===next.sha256&&after.ink.sourceHash===await InkContract.digest(InkContract.condition(after.task.task));
      const change=db.transaction('tasks','readwrite');task.task.prompt+=' Новое условие.';task.revision++;
      change.objectStore('tasks').put(task);await new Promise(ok=>change.oncomplete=ok);
      return {race:race.filter(x=>x.status==='fulfilled').length,unchanged};
    });
    assert.deepEqual(storage,{race:1,unchanged:true});await edit();await p.locator('#message[role=status]').filter({hasText:/Условие изменилось/}).waitFor();
    assert.doesNotMatch(await frame.locator('body').innerText(),/Новое условие/);await p.click('#back');
    await p.click('#teacher');await p.locator('#message[role=status]').filter({hasText:/Изменилось условие задания/}).waitFor();
    assert.equal(await p.locator('#print').isVisible(),false);
    await require('./ink_lifecycle.cjs')(p);
    await require('./ink_ergonomics.cjs')(browser,url,output);
    assert.deepEqual(errors,[]);console.log('PASS publish, CAS, old writer, stale condition, reopen. Student pages '+student.pages+', teacher pages '+teacher.pages+'. '+output);
  }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
