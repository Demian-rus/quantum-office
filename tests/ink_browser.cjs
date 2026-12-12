/* Real pointer events on the isolated file:// demo. No installed app or saved profile. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {inflateSync}=require('node:zlib');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const output=process.env.QO_TEST_OUTPUT_DIR||await fs.mkdtemp(path.join(os.tmpdir(),'qo-ink-'));
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch(process.argv.includes('--edge')?{channel:'msedge'}:{});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:1250,height:1000}});
    p.setDefaultTimeout(5000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve(__dirname,'../demos/ink/index.html')).href);
    const sheet=p.locator('.sheet').first();
    const strokes=sheet.locator('[data-stroke]');
    const point=(x,y)=>sheet.evaluate((el,[x,y])=>{
      const result=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());
      return [result.x,result.y];
    },[x,y]);
    async function move(x,y) {await p.mouse.move(...await point(x,y));}
    async function line(x1,y1,x2,y2,modifier) {
      await move(x1,y1);if(modifier)await p.keyboard.down(modifier);
      await p.mouse.down();await move(x2,y2);await p.mouse.up();
      if(modifier)await p.keyboard.up(modifier);
    }
    await sheet.waitFor();
    await p.locator('#grid').uncheck();
    await p.locator('#zoom').selectOption('1.5');
    await move(24,118);await p.mouse.down();await p.keyboard.down('Shift');
    await move(66,122);
    const preview=sheet.locator('.ink-preview path');
    await preview.waitFor({state:'attached'});
    const nums=d=>d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const close=(a,b,tolerance=.35)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
    const locked=nums(await preview.getAttribute('d'));
    close(locked[0],24);close(locked[1],118);close(locked[2],66);close(locked[3],locked[1],.001);
    await p.mouse.up();await p.keyboard.up('Shift');
    assert.deepEqual(nums(await strokes.first().locator('path').getAttribute('d')),locked);
    await p.locator('#zoom').selectOption('0.85');
    await line(35,114,42,128,'Alt');
    assert.equal(await strokes.count(),2);
    const diagonal=nums(await strokes.last().locator('path').getAttribute('d'));
    for (const [i,n] of [35,114,42,128].entries()) close(diagonal[i],n);
    await p.locator('[data-tool=marker]').click();
    await line(25,118,65,118,'Alt');
    await line(45,109,45,128,'Alt');
    assert.equal(await strokes.last().locator('path').getAttribute('opacity'),'0.5');
    await p.locator('[data-tool=pen]').click();
    await p.locator('#custom-color').fill('#a2377b');
    await p.locator('#width').focus();await p.keyboard.press('End');
    const cdp=await p.context().newCDPSession(p);
    for (const [type,x,y,buttons] of [['mousePressed',78,119,1],['mouseMoved',80,122,1],['mouseMoved',83,117,1],['mouseReleased',85,121,0]]) {
      const [cx,cy]=await point(x,y);
      await cdp.send('Input.dispatchMouseEvent',{type,pointerType:'pen',x:cx,y:cy,button:'left',buttons,force:.65});
    }
    const pen=strokes.last().locator('path');
    assert.equal(await pen.getAttribute('stroke'),'#a2377b');
    assert.equal(await pen.getAttribute('stroke-width'),'4');assert.match(await pen.getAttribute('d'),/C/);
    const initial=await strokes.evaluateAll(nodes=>nodes.map(n=>n.outerHTML));
    assert.equal(initial.length,5);
    await p.locator('[data-tool=eraser]').click();
    await line(37,111,39,127);
    assert.ok(await strokes.count()<4);await p.locator('#undo').click();
    assert.deepEqual(await strokes.evaluateAll(nodes=>nodes.map(n=>n.outerHTML)),initial);
    await p.locator('#redo').click();assert.ok(await strokes.count()<4);
    await p.locator('#undo').click();
    await move(30,118);await p.mouse.down();await move(60,118);await p.keyboard.press('Escape');await p.mouse.up();
    assert.deepEqual(await strokes.evaluateAll(nodes=>nodes.map(n=>n.outerHTML)),initial);
    await p.locator('#file summary').click();await p.locator('#snapshot').click();
    await p.locator('#add').click();assert.equal(await p.locator('.sheet').count(),2);
    await p.locator('#grid').check();await p.locator('#file summary').click();await p.locator('#restore').click();
    assert.equal(await p.locator('.sheet').count(),1);
    assert.deepEqual(await strokes.evaluateAll(nodes=>nodes.map(n=>n.outerHTML)),initial);
    await p.locator('#undo').click();assert.equal(await p.locator('.sheet').count(),2);
    await p.locator('#page').selectOption({index:0});
    await p.locator('#file summary').click();
    const download=p.waitForEvent('download');await p.locator('#svg-export').click();
    const svgFile=path.join(output,'ink.svg');await (await download).saveAs(svgFile);
    const svg=await fs.readFile(svgFile,'utf8');
    assert.match(svg,/width="210mm"/);assert.match(svg,/mix-blend-mode:multiply/);assert.match(svg,/Брусок начинает скользить/);
    await p.locator('#zoom').selectOption('1');
    await p.locator('[data-tool=pen]').click();
    await p.screenshot({path:path.join(output,'editor.png')});
    await p.setViewportSize({width:1250,height:1450});
    await sheet.evaluate(el=>el.scrollIntoView({block:'start'}));
    await sheet.screenshot({path:path.join(output,'screen-sheet.png')});
    await p.evaluate(()=>{window.print=()=>{document.body.dataset.printRequested='yes';};});
    await p.locator('#pdf').click();assert.equal(await p.locator('body').getAttribute('data-print-requested'),'yes');
    const pdf=await p.pdf({path:path.join(output,'ink.pdf'),preferCSSPageSize:true,printBackground:true});
    const raw=pdf.toString('latin1');
    assert.equal((raw.match(/\/Type \/Page\b/g)||[]).length,2);
    const boxes=[...raw.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
    assert.equal(boxes.length,2);
    for (const match of boxes) {
      close(Number(match[1]),210*72/25.4,0.6);close(Number(match[2]),297*72/25.4,0.6);
    }
    assert.match(raw,/\/BM \/Multiply/);
    assert.doesNotMatch(raw,/\/Subtype \/Image\b/,'vector pages must survive printing without flattening');
    const streams=[...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].flatMap(m=>{
      try{return [inflateSync(Buffer.from(m[1],'latin1')).toString('latin1')];}catch{return [];}
    });
    assert.ok(streams.some(s=>/\d c\s/.test(s)), 'PDF contains Bézier curves');
    if (process.argv.includes('--compare-pdf')) {
      const prefix=path.join(output,'printed');
      execFileSync('pdftoppm',['-f','1','-l','1','-singlefile','-r','96','-png',path.join(output,'ink.pdf'),prefix],{stdio:'pipe'});
      const images=await Promise.all(['screen-sheet.png','printed.png'].map(file=>fs.readFile(path.join(output,file),'base64')));
      const samples=await p.evaluate(async sources=>Promise.all(sources.map(async src=>{
        const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();
        const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
        const probes=[[30,119],[45,119],[80,121],[30,115]].map(([x,y])=>
          Array.from(ctx.getImageData(Math.round(x*96/25.4),Math.round(y*96/25.4),1,1).data).slice(0,3));
        // Bounding box of the purple pen after device-space smoothing.
        const pixels=ctx.getImageData(0,0,img.width,img.height).data;
        const bounds=[img.width,img.height,0,0];
        for(let i=0;i<pixels.length;i+=4) {
          if(Math.abs(pixels[i]-162)>4||Math.abs(pixels[i+1]-55)>4||Math.abs(pixels[i+2]-123)>4)continue;
          const x=i/4%img.width,y=Math.floor(i/4/img.width);
          bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);
          bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
        }
        return {probes,bounds};
      })),images);
      const [screen,print]=samples;
      for(const [i,rgb] of screen.probes.entries()) for(const [c,v] of rgb.entries())close(v,print.probes[i][c],5);
      assert.ok(print.probes[0][2]>print.probes[1][2]+40,'crossing two marker strokes darkens the page');
      assert.deepEqual(print.probes[2],[162,55,123]);
      assert.deepEqual(print.probes[3],[255,255,255]);
      assert.ok(print.bounds[0]<print.bounds[2]);
      screen.bounds.forEach((v,i)=>close(v,print.bounds[i],3));
      console.log('PASS rasterized PDF vs screen: physical bounds, pen and single/crossed marker colors');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS mouse, pen, zoom, shapes, eraser, cancellation, history, snapshot, A4 SVG and two-page vector PDF. '+output);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
