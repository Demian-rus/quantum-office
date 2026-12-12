const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'quantum-office-studio03');fs.mkdirSync(out,{recursive:true});
  const p=await browser.newPage({viewport:{width:1496,height:920},offline:true,colorScheme:'light'});p.setDefaultTimeout(7500);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.stack||e.message);});
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await p.goto(url);await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
  const doc=await p.evaluate(()=>{
   const d=materialNew('script');d.title='Куда переходит энергия? Три измерения';d.tags=['Физика','Энергия'];
   const text=(source,kind='text')=>({...materialText(),kind,source});
   const part=(title,time,items)=>({...materialBlock(),title,time,items});
   const diagram=(objects,caption)=>({id:materialId(),kind:'diagram',model:qwValidateDiagram(objects),caption,width:58,align:'center'});
   const line=(kind,x,y,x2,y2,label='')=>({kind,x,y,x2,y2,label});
   const circuit=[line('cell',140,72,230,128),line('line',230,100,365,100),line('line',365,100,365,220),line('resistor',170,192,305,248,'R'),line('line',305,220,365,220),line('line',140,220,170,220),line('line',140,100,140,220)];
   const g={...qwGraphDefault(),xmax:4,ymax:4,points:[{x:0,y:4,label:''},{x:4,y:0,label:''}]};
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=90;const c=canvas.getContext('2d');c.fillStyle='#f6f7f2';c.fillRect(0,0,640,90);
   c.font='18px Arial';for(const [i,x] of [24,276,456,564,600].entries()){c.fillStyle='#275743';c.beginPath();c.arc(x,32,8,0,2*Math.PI);c.fill();c.fillText(i+' с',x-11,71);}
   d.blocks=[part('Торможение тележки','00:00–01:20',[
    text('Тележка массой 0,50 кг тормозит равномерно от 4 м/с до остановки за 4 с. Площадь под графиком скорости равна пути. Для треугольника получаем 8 м.'),
    {id:materialId(),kind:'graph',model:qwValidateGraph(g),width:58,align:'center',caption:'Скорость тележки при постоянном ускорении −1 м/с².'},
    {id:materialId(),kind:'image',width:80,align:'center',caption:'Положения тележки через равные интервалы времени.',data:canvas.toDataURL()},
    text('На каком участке за одну секунду пройден больший путь?','quote'),
    text('Покажите расстояния между соседними отметками и выдержите паузу.','note')]),
    part('Работа силы','01:20–02:10',[text('Изменение кинетической энергии равно работе равнодействующей. При торможении сила направлена против движения. В другой установке тот же запас энергии можно передать пружине.'),
    text('$$\n\\Delta E_k=\\frac{m v_2^2}{2}-\\frac{m v_1^2}{2}\n$$'),
    diagram(qwPhysicsPreset('spring'),'Брусок и пружина. Без трения кинетическая энергия переходит в потенциальную.'),
    text('| Величина | Значение |\n| --- | --- |\n| Начальная энергия | 4 Дж |\n| Работа при остановке | −4 Дж |')]),
    part('Энергия в электрической цепи','02:10–03:10',[text('Подключим резистор 9 Ом к идеальному источнику 3 В. Мощность равна 1 Вт. За 4 с в резисторе выделится такое же количество энергии, какое потеряла тележка.'),
     diagram(circuit,'Замкнутая цепь с источником и резистором.'),text('$$\nQ=\\frac{U^2}{R}t\n$$')])];
   return materialValidate(d);
  });
  const input=p.locator('#material-file');await input.setInputFiles({name:'energy.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const graph=p.locator('.ms-graph-object figure'),diagram=p.locator('.ms-diagram-object figure').last();
  await graph.dblclick();await p.locator('#qw-visual-stage svg').waitFor();
  await p.screenshot({path:out+'/graph-editor.png'});await p.locator('[data-qw-action=visual-apply]').click();
  await diagram.dblclick();await p.locator('#qw-visual-stage svg').waitFor();
  await p.screenshot({path:out+'/diagram-editor.png'});await p.locator('[data-qw-action=visual-apply]').click();
  await graph.scrollIntoViewIfNeeded();await graph.click();await p.locator('[data-science=width]').waitFor();
  const alignmentBounds=await p.locator('.ms-property-field-align').evaluate(field=>{const group=field.querySelector('.ms-segmented');return {field:field.getBoundingClientRect().toJSON(),group:group.getBoundingClientRect().toJSON(),buttons:[...group.querySelectorAll('button')].map(button=>button.getBoundingClientRect().toJSON())};});
  assert.ok(alignmentBounds.group.left>=alignmentBounds.field.left&&alignmentBounds.group.right<=alignmentBounds.field.right,'alignment group must remain within its property field');
  assert.ok(alignmentBounds.buttons.every(button=>button.left>=alignmentBounds.group.left&&button.right<=alignmentBounds.group.right),'alignment buttons must remain within their group');
  const beforeInspector=await p.evaluate(()=>{const fig=document.querySelector('.ms-graph-object figure'),scroll=document.querySelector('.ms-scroll');return {top:fig.getBoundingClientRect().top,scrollTop:scroll.scrollTop,section:document.querySelector('.ms-catalog [aria-current=location]')?.dataset.outlineId||''};});
  await p.screenshot({path:out+'/studio-inspector.png'});
  for(const [width,height,theme] of [[1366,768,'light'],[1920,1080,'dark'],[2560,1440,'light']]){
   await p.setViewportSize({width,height});await p.evaluate(theme=>document.documentElement.setAttribute('data-qo-theme',theme),theme);await graph.scrollIntoViewIfNeeded();
   const bounds=await p.locator('.ms-property-field-align').evaluate(field=>{const group=field.querySelector('.ms-segmented');return {field:field.getBoundingClientRect().toJSON(),group:group.getBoundingClientRect().toJSON(),buttons:[...group.querySelectorAll('button')].map(button=>button.getBoundingClientRect().toJSON())};});
   assert.ok(bounds.group.left>=bounds.field.left&&bounds.group.right<=bounds.field.right,'alignment field fits at '+width+'×'+height);
   assert.ok(bounds.buttons.every(button=>button.left>=bounds.group.left&&button.right<=bounds.group.right),'alignment buttons fit at '+width+'×'+height);
   await p.screenshot({path:path.join(out,'studio-inspector-'+width+'-'+theme+'.png')});
  }
  await p.setViewportSize({width:1496,height:920});await p.evaluate(()=>document.documentElement.setAttribute('data-qo-theme','light'));await graph.scrollIntoViewIfNeeded();
  await p.locator('.ms-close-properties').click();
  await p.waitForFunction(()=>!document.querySelector('.material-studio').classList.contains('ms-right'));
  const afterClose=await p.evaluate(()=>{const fig=document.querySelector('.ms-graph-object figure'),scroll=document.querySelector('.ms-scroll');return {top:fig.getBoundingClientRect().top,scrollTop:scroll.scrollTop};});
  assert.ok(Math.abs(afterClose.top-beforeInspector.top)<32,'closing the inspector should retain the selected figure in view');
  await graph.click();await p.locator('[data-science=width]').waitFor();
  const afterReopen=await p.evaluate(()=>({scrollTop:document.querySelector('.ms-scroll').scrollTop}));assert.ok(Math.abs(afterReopen.scrollTop-afterClose.scrollTop)<3,'reopening the inspector should retain document scroll');
  await p.locator('[data-science=width]').fill('63');await p.locator('[data-science=width]').press('Tab');
  await p.locator('.ms-segmented [data-align=left]').click();
  for(const format of ['svg','png']){
   await p.locator('.ms-export-controls select').selectOption(format);
   const [file]=await Promise.all([p.waitForEvent('download'),p.locator('[data-science=export]').click()]);
   const bytes=fs.readFileSync(await file.path());
   if(format==='svg')assert.match(bytes.toString(),/<svg[^>]+viewBox/);else assert.equal(bytes.readUInt32BE(),0x89504e47);
  }
  const cap=doc.blocks[0].items[1].caption+' Измерения через 1 с.';
  await p.locator('[data-science=caption]').fill(cap);await p.locator('[data-science=caption]').press('Tab');assert.equal(await graph.locator('figcaption').innerText(),cap);
  const handle=graph.locator('[data-corner=se]');await handle.scrollIntoViewIfNeeded();const box=await handle.boundingBox();await p.mouse.move(box.x+6,box.y+6);await p.mouse.down();await p.mouse.move(box.x-34,box.y-18,{steps:5});await p.mouse.up();
  const gap=p.locator('.ms-diagram-object + .ms-gap').last();await gap.locator('summary').click();await gap.locator('[data-insert-here=geometry]').click();
  await p.locator('[data-qw-action=visual-apply]').click();
  const geometry=p.locator('.ms-diagram-object').last();await geometry.locator('figure').click();
  await p.locator('[data-science=caption]').fill('Прямоугольный треугольник повторяет форму области под графиком скорости.');await p.locator('[data-science=caption]').press('Tab');
  await p.evaluate(()=>materialFlush());const final=await p.evaluate(()=>structuredClone(materialSession.doc));
  const item=final.blocks[0].items[1];assert.deepEqual(item.model,doc.blocks[0].items[1].model);assert.notEqual(item.width,63);assert.equal(item.align,'left');
  assert.equal(final.blocks[2].items[2].drawing,'geometry');
  const download=p.waitForEvent('download');await p.locator('[data-ms=export]').first().click();await (await download).saveAs(out+'/energy.qmaterial');
  assert.deepEqual(JSON.parse(fs.readFileSync(out+'/energy.qmaterial')),final);
  const archive=await p.evaluate(()=>materialMakeArchive());
  await p.reload();await graph.waitFor();
  assert.deepEqual(await p.evaluate(()=>materialSession.doc),final);
  const q=await browser.newPage({offline:true});q.on('dialog',d=>d.accept());await q.goto(url);await q.locator('.global-bar [data-target=studio]').click();await q.locator('[data-ms=archive-file]').setInputFiles({name:'energy.qmcatalog',mimeType:'application/json',buffer:Buffer.from(archive)});
  await q.waitForFunction(()=>materialSession.rows.length===1&&!materialSession.busy);
  assert.deepEqual(await q.evaluate(id=>materialStore('get',{id}).then(r=>r.doc),doc.id),final);assert.deepEqual(errors,[]);
  console.log('PASS shared editors, geometry insertion, figure layout, resize, QMATERIAL, reopen and QMCATALOG');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
