const assert=require('node:assert/strict');
const path=require('node:path');
const {inflateSync}=require('node:zlib');

// Called from the bank acceptance suite with a separate, disposable browser profile.
module.exports=async function ergonomics(browser,url,output){
  const ctx=await browser.newContext({viewport:{width:1360,height:950}});
  try{
    await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await ctx.addInitScript(()=>{window.print=()=>{window.top.__printed=document.documentElement.outerHTML;};});
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
    const f=p.frameLocator('#publication'),layer=f.locator('.ink-layer').first(),objects=f.locator('[data-stroke]');
    const open=async()=>{await p.locator('[data-id=motion] button').click();await p.click('#open-ink');await layer.waitFor();};
    const count=async n=>assert.equal(await objects.count(),n);
    const xy=async(x,y)=>{const r=await layer.boundingBox();return [r.x+x*r.width/210,r.y+y*r.width/210];};
    async function drag(x,y,u,v,{shift=false,cancel=false,preview=false}={}){
      await p.mouse.move(...await xy(x,y));if(shift)await p.keyboard.down('Shift');
      await p.mouse.down();await p.mouse.move(...await xy(u,v),{steps:4});
      if(preview)assert.ok(await f.locator('.ink-selection [data-ink-shape]').count());
      if(cancel)await p.keyboard.press('Escape');
      await p.mouse.up();if(shift)await p.keyboard.up('Shift');
    }
    const cdp=await ctx.newCDPSession(p);
    async function russian(code,key,shift=false){
      // Dispatch through Chromium input routing to the actually focused frame.
      for(const type of ['rawKeyDown','keyUp'])await cdp.send('Input.dispatchKeyEvent',{type,code,key,modifiers:shift?10:2,
        windowsVirtualKeyCode:code==='KeyY'?89:90});
    }
    async function goPage(index){await p.locator('#ink-pages-overview').click();await p.locator('#ink01-page-'+index).click();}
    await p.goto(url);await open();await drag(12,18,24,22);await count(1);
    await p.keyboard.press('Control+z');await count(0);
    await p.keyboard.press('Control+Shift+z');await count(1);
    await russian('KeyZ','я');await count(0);await russian('KeyY','н');await count(1);
    await p.click('#marker');await p.locator('#presets button').last().click();
    await russian('KeyZ','я');await count(0);await russian('KeyZ','Я',true);await count(1);
    await p.getByRole('button',{name:'Зелёный',exact:true}).click();
    await p.click('#pen');assert.equal(await p.inputValue('#width'),'0.6');
    assert.equal(await p.inputValue('#color'),'#000000');
    await p.click('#marker');assert.equal(await p.inputValue('#width'),'8');
    assert.equal(await p.inputValue('#color'),'#19805e');
    await p.click('#marker');await p.focus('#width');await p.keyboard.press('Control+a');await p.keyboard.type('6.5');
    await p.keyboard.press('Control+z');await count(1);assert.notEqual(await p.inputValue('#width'),'6.5','Native input undo');
    await p.locator('#width').fill('6.5');await p.keyboard.press('Tab');
    // The catalog activates the shape tool. The actual geometry properties retain
    // legacy shape editing controls; choosing one cancels the catalog's armed modern entry.
    async function legacyShape(kind){
      if(!await p.locator('#shape-option').isVisible()){await p.click('#shape');const cat=p.locator('#ink01-catalog[open]');if(await cat.isVisible()){await cat.locator('input[type=search]').fill('');await cat.locator('[data-ink01-category="2d"]').click();await cat.locator('[data-ink01-entry="2d:line"]').click();}}
      const option=p.locator('#shape-option');const details=option.locator('details').first();if(await details.count()&&!await details.evaluate(e=>e.open))await details.locator(':scope > summary').click();
      await p.locator('#shape-kind [data-kind="'+kind+'"]').click();
    }
    const kinds=['line','arrow','doubleArrow','rectangle','ellipse','triangle','rightTriangle'];
    for(const [i,kind] of kinds.entries()){
      await legacyShape(kind);
      await p.locator('#color').fill('#ff00ff');
      if(kind==='triangle'){
        await p.check('#filled');await p.locator('#fill').fill('#efca83');
      }
      const x=45+(i%3)*42, y=38+Math.floor(i/3)*26,w=18,h=12;
      await drag(x,y,x+w,y+h,{shift:['rectangle','ellipse'].includes(kind),preview:true});
      const id=await objects.last().getAttribute('data-stroke');const shape=f.locator('[data-stroke="'+id+'"] [data-ink-shape]');
      await shape.waitFor();const before=await shape.getAttribute('d');
      assert.equal(await shape.getAttribute('fill'),kind==='triangle'?'#efca83':'none');
      if(['rectangle','ellipse'].includes(kind)){
        const bounds=await shape.evaluate(e=>{const b=e.getBBox();return [b.width,b.height];});
        assert.ok(Math.abs(bounds[0]-bounds[1])<.01);
      }
      await p.click('#select');
      const cx=x+w/2,cy=y+(i<3?h/2:8);
      await drag(cx,cy,cx+3,cy+4);assert.notEqual(await shape.getAttribute('d'),before,kind+' moved');
      const moved=await shape.getAttribute('d');
      const handle=f.locator('[data-handle="1"]');
      const pt=await handle.evaluate(e=>[Number(e.getAttribute('cx')),Number(e.getAttribute('cy'))]);
      await drag(...pt,pt[0]+3,pt[1]+2);assert.notEqual(await shape.getAttribute('d'),moved,kind+' resized');
      await p.keyboard.press('Delete');assert.equal(await shape.count(),0);
      await p.keyboard.press('Control+z');await shape.waitFor();
      await count(i+2);
    }
    await legacyShape('rightTriangle');await drag(120,115,143,125,{cancel:true,preview:true});await count(8);
    await p.click('#pen');await drag(60,124,80,130,{cancel:true});await count(8);
    await p.click('#eraser');await drag(8,18,28,21);await count(7);
    await p.click('#undo');await count(8);await p.keyboard.press('Control+y');await count(7);
    await russian('KeyZ','я');await count(8);
    await p.click('#add');await goPage(0);await p.keyboard.press('Control+z');
    assert.equal(await f.locator('.ink-layer').count(),1);await p.keyboard.press('Control+y');assert.equal(await f.locator('.ink-layer').count(),2);
    await goPage(1);await goPage(0);await p.click('#save');
    await p.locator('#message[role=status]').filter({hasText:'Сохранена редакция 1'}).waitFor();await p.click('#back');await p.reload();await open();await count(8);
    await p.click('#marker');assert.equal(await p.inputValue('#width'),'6.5');await p.click('#dismiss');
    const selected=await f.locator('[data-ink-shape]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.inkShape,n.getAttribute('d')]));
    assert.equal(selected.length,kinds.length);
    await p.click('#select');await drag(57,48,59,50);await p.keyboard.press('Delete');
    await count(7);await p.keyboard.press('Control+z');await count(8);await p.keyboard.press('Control+z');
    assert.deepEqual(await f.locator('[data-ink-shape]').evaluateAll(ns=>ns.map(n=>[n.dataset.inkShape,n.getAttribute('d')])),selected);
    const portable=await p.evaluate(async()=>{
      const db=await InkLabStore.open();
      try{
        const packed=await InkTransfer.create(db,'QWBANK');
        const record=packed.attachments.find(r=>r.taskId==='motion');await InkContract.verify(record);
        return [record.ink.version,record.ink.pages[0].strokes.map(s=>s.kind||s.geom?.type||s.shape||s.tool)];
      }finally{db.close();}
    });
    assert.deepEqual(portable,[3,['pen',...kinds]],'current version 3 shape appearance preserves all seven geometry kinds');
    const grip=await p.locator('#grip').boundingBox();
    await p.mouse.move(grip.x+12,grip.y+7);await p.mouse.down();await p.mouse.move(grip.x+40,grip.y+72);await p.mouse.up();
    assert.ok((await p.locator('#grip').boundingBox()).y>grip.y+30);
    await p.click('#collapse');assert.equal(await p.locator('#tool-list').isVisible(),false);await p.click('#collapse');
    for(const width of [1440,840,480]){
      await p.setViewportSize({width,height:800});
      for(const zoom of ['0.75','1.5','fit']){
        await p.selectOption('#zoom',zoom);const rail=await p.locator('#dock').boundingBox(),paper=await layer.boundingBox();
        assert.ok(rail.x+rail.width<=paper.x+1,'Panel stays in margin at '+width+'/'+zoom);
        if(zoom==='fit')assert.ok(paper.x+paper.width<=width+1,'Fit width');
      }
    }
    async function full(){if(!await p.locator('#full').isVisible())await p.locator('#ink01-extra > summary').click();await p.locator('#full').click();}
    await goPage(1);await full();await p.waitForFunction(()=>!!document.fullscreenElement);
    await full();await p.waitForFunction(()=>!document.fullscreenElement);await p.setViewportSize({width:1360,height:950});await p.click('#back');
    await p.locator('[data-id=energy] input').uncheck();
    async function print(role){
      await p.click('#'+role);await p.locator('#print').waitFor();
      await p.evaluate(()=>{delete window.__printed;});await p.click('#print');await p.waitForFunction(()=>!!window.__printed);
      const html=await p.evaluate(()=>window.__printed);
      const tab=await ctx.newPage();await tab.setContent(html);await tab.evaluate(()=>document.fonts.ready);
      const paths=await tab.locator('[data-ink-shape]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.inkShape,n.getAttribute('d')]));
      const pdf=await tab.pdf({path:path.join(output,'shapes-'+role+'.pdf'),printBackground:true,preferCSSPageSize:true});
      await tab.close();await p.click('#back');
      const raw=pdf.toString('latin1');
      const streams=[...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].flatMap(match=>{
        try{return [inflateSync(Buffer.from(match[1],'latin1')).toString('latin1')];}catch{return [];}
      }).join('\n');
      return {paths,streams,raw,html};
    }
    const student=await print('student'),teacher=await print('teacher');
    assert.deepEqual(student.paths,[]);assert.doesNotMatch(student.html,/ink-layer|ink-strokes/);
    // Keep every added sheet without appending an automatic answer.
    const preview=await ctx.newPage();await preview.setContent(teacher.html);
    assert.deepEqual(await preview.locator('main>.qw-print-page').evaluateAll(s=>s.map(p=>!!p.querySelector('.qw-answer-caption'))),[false,false]);
    await preview.close();
    assert.deepEqual(teacher.paths,selected);assert.doesNotMatch(teacher.raw,/\/Subtype \/Image\b/);
    assert.match(teacher.streams,/1 0 1 RG/);assert.doesNotMatch(student.streams,/1 0 1 RG/);
    assert.deepEqual(errors,[]);
    console.log('PASS trusted EN/RU shortcuts, text undo, 7 edited shapes, shared history, sidebar, reopen and vector PDF');
  }finally{await ctx.close();}
};
