const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'qo-studio-image-'));
  fs.mkdirSync(out,{recursive:true});
  const p=await browser.newPage({viewport:{width:1366,height:768},offline:true});p.setDefaultTimeout(7500);
  const errors=[];p.on('pageerror',error=>errors.push(error.message));
  await p.goto(pathToFileURL(path.resolve(process.env.QO_TEST_HTML||'Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
  const archive=p.getByRole('button',{name:/^Архив Studio/});
  await archive.press('Enter');
  assert.equal(await archive.getAttribute('aria-expanded'),'true');
  await p.getByRole('button',{name:'Восстановить из архива'}).waitFor();
  await p.keyboard.press('Tab');assert.ok(await p.locator('[data-ms=backup]:focus').count());
  await p.keyboard.press('Tab');assert.ok(await p.locator('[data-ms=restore]:focus').count());
  await p.keyboard.press('Escape');
  assert.equal(await archive.getAttribute('aria-expanded'),'false');
  assert.equal(await archive.evaluate(node=>document.activeElement===node),true);

  const info=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=1600;c.height=1000;const ctx=c.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';
   for(let x=0;x<c.width;x+=12)ctx.fillRect(x,0,6,c.height);
   ctx.font='bold 54px Arial';ctx.fillText('SYNTHETIC 8261',340,360);
   const doc=materialNew('post');doc.title='Контроль обработки';
   const image={id:materialId(),kind:'image',width:80,align:'center',caption:'Тест изображения',data:c.toDataURL()};
   doc.blocks[0].items=[image];return {doc,src:image.data,id:image.id};
  });
  await p.locator('#material-file').setInputFiles({name:'privacy.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(info.doc))});
  const figure=p.locator('.ms-image-object figure');await figure.waitFor();await archive.click();
  await figure.click();assert.equal(await archive.getAttribute('aria-expanded'),'false');
  await archive.click();const other=p.locator('.ms-bar summary:visible').first();await other.click();
  assert.equal(await archive.getAttribute('aria-expanded'),'false');assert.ok(await p.locator('.ms-bar :popover-open').count());
  await archive.click();assert.equal(await p.locator('.ms-bar :popover-open').count(),1);
  const [backup]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Скачать весь каталог'}).click()]);
  assert.equal(backup.suggestedFilename(),'Quantum-Studio.qmcatalog');
  assert.equal(await archive.getAttribute('aria-expanded'),'false');
  await figure.dblclick();
  const editor=p.locator('.ms-illustration'),stage=editor.locator('.ie-stage'),surface=editor.locator('.ie-surface');
  const bound=()=>surface.boundingBox();
  await editor.locator('[data-ie=size]').filter({hasText:'1600'}).waitFor();
  const palette=editor.locator('.ie-tools'),widePalette=await palette.boundingBox();
  assert.ok(widePalette.width>=92&&widePalette.width<=105,'SD01 accepted 104px tool rail, compact even on a desktop');
  const wideStage=await stage.boundingBox();
  await editor.locator('[data-ie=properties]').click();
  assert.ok((await stage.boundingBox()).width>wideStage.width+140);
  await editor.locator('[data-ie=properties]').click();
  await editor.locator('[data-tool=blur]').click();
  const drag=async(x,y,x2,y2)=>{
   const b=await bound();
   await p.mouse.move(b.x+b.width*x,b.y+b.height*y);await p.mouse.down();
   await p.mouse.move(b.x+b.width*x2,b.y+b.height*y2,{steps:5});await p.mouse.up();
  };
  await drag(.15,.16,.68,.65);
  const strength=editor.locator('[data-layer-prop=size]');
  assert.ok(Number(await strength.inputValue())>=50,'large image receives a useful default');
  assert.equal(await strength.getAttribute('max'),'500');
  const variance=async()=>editor.locator('canvas').evaluate(canvas=>{
   const range=(x,y,w,h)=>{const pixels=canvas.getContext('2d').getImageData(x,y,w,h).data;let min=255,max=0;
    for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]!==255)throw Error('opaque source left a transparent seam');min=Math.min(min,pixels[i]);max=Math.max(max,pixels[i]);}return max-min;};
   return {outside:range(24,175,96,10),center:range(300,190,500,40),atTop:range(300,161,500,4)};
  });
  const result=await variance();
  assert.equal(result.outside,255);assert.ok(result.center<36&&result.atTop<36,JSON.stringify(result));
  await editor.locator('[data-ie=undo]').click();assert.equal((await variance()).center,255);
  await editor.locator('[data-ie=redo]').click();assert.deepEqual(await variance(),result);
  await editor.locator('[data-tool=cover]').click();
  await drag(.44,.30,.62,.48);
  const sample=await editor.locator('canvas').evaluate(canvas=>[...canvas.getContext('2d').getImageData(790,370,1,1).data]);
  assert.deepEqual(sample,[37,49,59,255],'solid cover must fully replace the underlying pixel');
  await editor.locator('.ie-export summary').click();
  const [img]=await Promise.all([p.waitForEvent('download'),editor.locator('[data-save=png]').click()]);
  const pngPath=path.join(out,'redacted-synthetic.png');await img.saveAs(pngPath);
  const baked=fs.readFileSync(pngPath).toString('base64');
  const pngPixel=await p.evaluate(async base64=>{
   const img=new Image();img.src='data:image/png;base64,'+base64;await img.decode();
   const c=document.createElement('canvas');c.width=1;c.height=1;
   const ctx=c.getContext('2d');ctx.drawImage(img,790,370,1,1,0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];
  },baked);
  assert.deepEqual(pngPixel,sample);
  await p.screenshot({path:path.join(out,'image-desktop.png')});
  await editor.locator('[data-ie=apply]').click();await editor.waitFor({state:'detached'});
  await p.evaluate(()=>materialFlush());
  await p.locator('[data-ms=to-catalog]').click();await p.locator('[data-material-id="'+info.doc.id+'"]').click();await figure.waitFor();
  assert.equal(await p.evaluate(()=>materialSession.doc.blocks[0].items[0].data),'data:image/png;base64,'+baked,'download and saved composited image match after reopening');
  for(const [w,h] of [[800,650],[480,650]]){
   await p.setViewportSize({width:w,height:h});
   // The image editor shares the same entry point as the figure's context menu.
   await p.evaluate(id=>{void materialEditImage(materialObjectLocation(id).item);},info.id);
   await editor.locator('[data-ie=size]').filter({hasText:'1600'}).waitFor();
   const geometry=await editor.evaluate(d=>{
    const rect=n=>d.querySelector(n).getBoundingClientRect();
    const tools=rect('.ie-tools'),stage=rect('.ie-stage'),header=rect('header'),apply=rect('[data-ie=apply]');
    return {stage:stage.width,rail:tools.width,inside:apply.right<=header.right&&stage.right<=innerWidth,stageHeight:stage.height};
   });
   assert.ok(geometry.inside&&geometry.rail<=105&&geometry.stage>w*.55&&geometry.stageHeight>290,JSON.stringify(geometry));
   await editor.locator('[data-tool=blur]').click();
   await p.screenshot({path:path.join(out,'image-'+w+'.png')});
   await editor.locator('[data-ie=cancel]').click();await editor.waitFor({state:'detached'});
  }
  await p.setViewportSize({width:1366,height:768});
  const demo=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=960;c.height=560;
   const g=c.getContext('2d');g.fillStyle='#f6fafc';g.fillRect(15,15,930,530);
   g.fillStyle='#153352';g.font='bold 34px Arial';g.fillText('Учебная карточка',66,90);
   g.font='24px Arial';g.fillText('Вымышленные данные',66,132);
   for(const [i,label,value] of [[0,'Размытие','Ученик 8261'],[1,'Пикселизация','Тестов И. И.'],[2,'Закрашивание','test@example.org']]){
    const y=230+i*100;g.fillText(label,66,y);g.font='bold 32px Arial';g.fillText(value,400,y);g.font='24px Arial';
   }
   const doc=materialNew('post'),original=c.toDataURL(),layers=Array.from({length:37},(_,i)=>({
    id:'tick'+i,tool:'line',points:[[66+21*i,490],[66+21*i,505]],color:'#42788a',size:3,opacity:1
   }));
   // An older small pixel size and an area extending across transparent pixels.
   layers.push({id:'old',tool:'rect',effect:'pixel',points:[[-5,0],[24,40]],color:'#25313b',size:12,opacity:1});
   doc.blocks[0].items=[{id:materialId(),kind:'image',width:80,align:'center',caption:'Пример',data:original,
    illustration:{version:1,original,crop:illustrationFullCrop(),layers}}];return doc;
  });
  await p.locator('#material-file').setInputFiles({name:'layers.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(demo))});
  await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,demo.id);
  await figure.dblclick();await editor.locator('[data-layer-id=old]').click();assert.equal(await strength.inputValue(),'12');
  assert.ok(await palette.locator('button').evaluateAll(bs=>bs.every(b=>b.title&&b.title===b.getAttribute('aria-label')&&b.querySelector('svg'))));
  const tool=k=>editor.locator('[data-tool='+k+']').click(),action=k=>editor.locator('[data-ie='+k+']').click();
  const box=(y,h)=>drag(.38,y/560,.82,(y+h)/560);
  await tool('blur');await box(182,80);await strength.fill('500');await strength.press('Tab');
  assert.equal(await strength.inputValue(),'500');await box(510,15);
  assert.equal(await strength.inputValue(),'500');await action('undo');
  await tool('pixel');await box(256,104);await strength.fill('26');await strength.press('Tab');
  await tool('cover');await box(355,102);
  await editor.locator('[data-layer-id]').nth(2).click();
  const list=editor.locator('.ie-layers>div');
  assert.equal(await list.locator('[data-layer-id]').count(),41);
  for(const theme of ['light','dark'])for(const [width,height] of [[1366,768],[1920,1080],[2560,1440]]){
   await p.setViewportSize({width,height});await p.evaluate(t=>{qoAppearanceController.choose(t);},theme);
   await action('tools');assert.ok(await palette.isHidden());await action('tools');
   const before=await bound();await action('zoom-in');assert.ok((await bound()).width>before.width);await action('zoom-out');
   await editor.locator('.ie-layers summary').click();assert.ok(await list.isHidden());await editor.locator('.ie-layers summary').click();
   await expectVisible(strength);
   const y=(await strength.boundingBox()).y;
   assert.ok(await list.evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollTop>0;}));
   assert.equal((await strength.boundingBox()).y,y);await list.evaluate(e=>e.scrollTop=0);
   if(theme==='dark'&&width===1366)await p.screenshot({path:path.join(out,'layers.png')});
  }
  async function expectVisible(field){const b=await field.boundingBox();assert.ok(b&&b.y>0&&b.y+b.height<p.viewportSize().height);}
  for(const kind of ['png','jpeg']){
   await editor.locator('.ie-export summary').click();
   const [file]=await Promise.all([p.waitForEvent('download'),editor.locator('[data-save='+kind+']').click()]);
   const dest=path.join(out,'effects.'+kind);await file.saveAs(dest);
   const pixels=await p.evaluate(async url=>{
    const i=new Image();i.src=url;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
    const g=c.getContext('2d');g.drawImage(i,0,0);return [[500,400],[900,0],[2,2],[400,260]].map(([x,y])=>[...g.getImageData(x,y,1,1).data]);
   },'data:image/'+kind+';base64,'+fs.readFileSync(dest).toString('base64'));
   assert.ok(pixels[0].every((v,i)=>Math.abs(v-[37,49,59,255][i])<=2));
   if(kind==='png'){assert.equal(pixels[1][3],0);assert.equal(pixels[2][3],0);assert.equal(pixels[3][3],255);}
  }
  await action('apply');await editor.waitFor({state:'detached'});await p.evaluate(()=>materialFlush());await p.reload();
  await p.locator('.global-bar [data-target=studio]').click();
  if(!await figure.isVisible())await p.locator('[data-material-id="'+demo.id+'"]').click();
  await figure.dblclick();await editor.locator('[data-layer-id]').nth(2).click();assert.equal(await strength.inputValue(),'500');
  assert.ok(await p.evaluate(()=>{
   const m=structuredClone(materialSession.doc);m.blocks[0].items[0].illustration.layers.at(-3).size=501;
   try{materialValidate(m);return false;}catch{return true;}
  }));
  await action('cancel');
  assert.deepEqual(errors,[]);
  console.log('PASS archive button and download; compact layout; blur bounds, undo/redo, cover, PNG and reopen. '+out);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
