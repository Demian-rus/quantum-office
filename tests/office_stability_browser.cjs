const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await require('playwright').chromium.launch();
 const p=await browser.newPage({offline:true,viewport:{width:1600,height:1000}});
 p.setDefaultTimeout(4500);
 const errors=[],l=s=>p.locator(s),click=s=>l(s).first().click(),action=a=>click('[data-action="'+a+'"]:visible');
 const k=p.keyboard,key=v=>k.press(v),type=v=>k.insertText(v),tab=t=>click('[data-tab='+t+']:visible');
 const ed=l('#qo-writer-page'),style=v=>l('#qo-writer-block').selectOption(v);
 let reply='4x3';
 p.on('dialog',d=>reply===null?d.dismiss():d.accept(reply));
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 async function save(keys){
  const [file]=await Promise.all([p.waitForEvent('download'),typeof keys==='string'?key(keys):keys()]);
  return {name:file.suggestedFilename(),buffer:await fs.readFile(await file.path()),mimeType:'application/json'};
 }
 async function formula(source,edit=false){
  if(edit)await ed.locator('[data-qo-equation]').first().dblclick();else await action('writer-formula');
  const dialog=l('.qw-equation-editor');
  await dialog.locator('summary').click();await dialog.locator('textarea').fill(source);
  await click('[data-eq-apply]');
  await dialog.waitFor({state:'detached'});
 }
 try{
  await p.goto(pathToFileURL(require('node:path').resolve('Quantum-Office.html')).href);
  await p.evaluate(()=>route('writer'));
  await ed.click();await key('Control+a');await type('Искусственный интеллект и будущее науки');await style('h1');await key('Enter');
  for(const [i,title] of ['Данные','Модели','Прогноз','Методы','Проверка'].entries()){
   await type(title);await style('h2');await key('Enter');
   if(i<3){await type(['Собираем наблюдения.','Обучаем модель.','Проверяем результат.'][i]);await key('Enter');}
  }
  await click('[data-command=insertUnorderedList]');
  for(const v of ['План','Выборка','Обучение','Опыт','Вывод']){await type(v);await key('Enter');}
  await key('Enter');await tab('insert');await action('writer-table');
  for(const v of ['Опыт','Теория','Замер','А','12','13','Б','21','22','В','30','31']){await type(v);await key('Tab');}
  assert.equal(await ed.locator('p:empty, p ul').count(),0);
  await formula('x^2');await type('  ');await formula('F=ma');await formula('E=mc^2',true);
  await ed.locator('[data-qo-equation]').last().focus();await key('Enter');await l('.qw-equation-editor').waitFor();await key('Escape');
  await l('.qw-equation-editor').waitFor({state:'detached'});
  await tab('home');await ed.focus();await key('Control+End');await type(' H');await click('[data-command=subscript]');await type('2');await click('[data-command=subscript]');await type('O x2');
  await key('Shift+ArrowLeft');await click('[data-command=superscript]');
  const file=await save('Control+s'),doc=JSON.parse(file.buffer);

  assert.equal(doc.version,2);assert.match(doc.html,/<sub>2<\/sub>/);assert.match(doc.html,/<sup>2<\/sup>/);
  reply='Наука';assert.equal((await save('Control+Shift+s')).name,'Наука.qdoc');
  await ed.fill('временный текст');await l('#qo-writer-file').setInputFiles(file);
  await ed.locator('math').first().waitFor();
  for(const [s,n] of Object.entries({h1:1,h2:5,li:5,tr:4,'td,th':12,math:2,'h1 table,h2 table':0}))assert.equal(await ed.locator(s).count(),n,s);
  assert.equal(await ed.locator('td').last().innerText(),'31');
  assert.equal(await ed.locator('[data-qo-equation]').first().getAttribute('data-qo-equation'),'E=mc^2');
  assert.match(await p.evaluate(()=>qoWriterHTMLDocument()),/@font-face/);
  await formula('E=mc^2+0',true);
  assert.equal(await ed.locator('[data-qo-equation]').first().getAttribute('data-qo-equation'),'E=mc^2+0');
  console.log('PASS Writer QDOC');
  // Preserve data on cancellation and malformed import. A second save uses live edits.
  let downloads=0;p.on('download',()=>downloads++);
  reply=null;await key('Control+Shift+s');await p.waitForTimeout(120);assert.equal(downloads,0);
  await ed.focus();await key('Control+End');await type(' повтор');
  assert.match(JSON.parse((await save('Control+s')).buffer).html,/повтор/);
  const old=await ed.innerHTML();
  await l('#qo-writer-file').setInputFiles({...file,buffer:Buffer.from('{"format":')});
  await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Не удалось открыть'));
  assert.equal(await ed.innerHTML(),old);
  await p.evaluate(()=>{window.print=()=>{};qoWriterPrint();status('Служебное уведомление',true);});
  await p.emulateMedia({media:'print'});
  assert.equal(await l('#toast').isVisible(),false);
  assert.equal(await ed.locator('math:visible').count(),2);
  assert.ok(await p.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].some(f=>f.family.includes('QO STIX')&&f.status==='loaded')}));
  const pdf=await p.pdf({preferCSSPageSize:true});
  assert.equal(pdf.subarray(0,4).toString(),'%PDF');
  if(process.env.QO_PRINT_SAMPLE)await fs.writeFile(process.env.QO_PRINT_SAMPLE,pdf);
  await p.emulateMedia({media:'screen'});
  const legacy=await ed.evaluate(el=>{
   el.innerHTML=qoSafeRich('<h1>Заголовок<table><tr><td>12</td></tr></table><p>Абзац</p></h1>');
   const cell=getComputedStyle(el.querySelector('td')),body=getComputedStyle(el);
   return [el.children.length,cell.fontSize===body.fontSize,cell.fontWeight===body.fontWeight,el.querySelector('p').parentNode===el];
  });
  assert.deepEqual(legacy,[3,true,true,true]);
  reply='4x3';
  await tab('insert');
  for(const [html,selector,start,end,expected] of [
   ['<p><br></p>','p',0,0,''],['<p>АБ</p>','p',0,0,'АБ'],['<p>АБ</p>','p',2,2,'АБ'],
   ['<h1>АБ</h1>','h1',2,2,'АБ'],['<h2>АБ</h2>','h2',2,2,'АБ'],
   ['<p>А</p><p>Б</p>','p',1,1,'АБ'],['<ul><li>А</li></ul>','li',1,1,'А'],
   ['<p>АБВГ</p>','p',1,3,'АГ']
  ]){
   await ed.evaluate((el,[html,selector,start,end])=>{
    el.innerHTML=html;const r=new Range(),n=el.querySelector(selector).firstChild;
    r.setStart(n,start);r.setEnd(n,end);qoWriterSetRange(r);
   },[html,selector,start,end]);
   await action('writer-table');assert.equal(await ed.locator(':scope > table tr').count(),4);
   assert.equal(await ed.locator('td,th').count(),12);assert.equal(await ed.textContent(),expected);
  }
  await ed.evaluate(el=>{el.replaceChildren(qoWriterFormula('a+b'));qoWriterCaret(el.firstChild,true)});
  await action('writer-table');assert.equal(await ed.locator('[data-qo-equation] + table').count(),1);
  await action('writer-symbols');await key('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'qo-writer-page');
  const clean=await p.evaluate(()=>qoSafeRich('<span data-qo-equation="x" onclick="bad()"><img src="bad"><script>bad()</script></span>'));
  assert.doesNotMatch(clean,/bad\(|onclick|<img/);
  await tab('home');
  await ed.fill('x');await key('Control+End');await click('[data-command=superscript]');await type('2');
  await click('[data-command=superscript]');await type(' H2');await key('Shift+ArrowLeft');await click('[data-command=subscript]');
  const scripts=JSON.parse((await save(()=>click('.global-bar [data-action=save]'))).buffer);
  assert.match(scripts.html,/<sup>2<\/sup>/);assert.match(scripts.html,/<sub>2<\/sub>/);
  console.log('PASS cancellation, corrupt QDOC, STIX print, nine table positions and symbol dialog');
  await p.evaluate(()=>route('photo'));await click('[data-panel=elements]');
  const prop=async(id,v)=>{await l('#qs-object-'+id).fill(String(v));await key('Tab')};
  const state=()=>p.evaluate(()=>qoPhotoState());
  for(let i=0;i<15;i++){
   await click('[data-action=photo-add][data-tool=ellipse]');
   const orbit=i<3,angle=(i-3)*Math.PI/6;
   await prop('w',orbit?680:34);await prop('h',orbit?210:34);
   await prop('x',orbit?210:Math.round(533+290*Math.cos(angle)));
   assert.equal(await p.evaluate(()=>document.activeElement.id),'qs-object-y');
   await prop('y',orbit?240:Math.round(329+93*Math.sin(angle)));
   if(orbit)await prop('rotation',(i-1)*60);
   else await l('#qs-object-filled').check();
   await l('#qs-object-color').fill(orbit?'#355a96':'#13a774');
  }
  await click('.qo-work-ribbon [data-action=photo-add-text]');await prop('x',1050);await prop('x',400);await prop('y',52);
  const c=await l('#qo-photo-canvas').boundingBox();
  const [x,y]=await p.evaluate(()=>{const b=qoPhotoBounds(qoPhotoObject());return [(b.x+32)*qoPhotoZoom,(b.y+24)*qoPhotoZoom]});
  await p.mouse.dblclick(c.x+x,c.y+y);await l('.qs-inline-text').fill('Строение атома');await key('Control+Enter');
  await action('photo-back');
  const baseline=await state();assert.equal(baseline.strokes.length,16);
  assert.equal(baseline.strokes[14].text,'Строение атома');
  await p.evaluate(()=>{qoPhotoSetSelection([qoPhotoStrokes.at(-1).id]);qoPhotoRefresh()});
  await key('Delete');assert.equal((await state()).strokes.length,15);
  await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,key:'я',code:'KeyZ'})));
  assert.deepEqual(await state(),baseline);await key('Control+y');assert.equal((await state()).strokes.length,15);await key('Control+z');await key('Control+Shift+z');assert.equal((await state()).strokes.length,15);await key('Control+z');assert.deepEqual(await state(),baseline);
  const project=await save('Control+s');assert.deepEqual(JSON.parse(project.buffer),baseline);
  reply='Атом';assert.equal((await save('Control+Shift+s')).name,'Атом.qstudio');
  const count=downloads;reply=null;await key('Control+Shift+s');await p.waitForTimeout(100);assert.equal(downloads,count);
  await l('#qo-photo-file').setInputFiles({...project,buffer:Buffer.from('{}')});
  await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Некорректный проект'));
  assert.deepEqual(await state(),baseline);
  assert.equal(await p.evaluate(()=>qoPhotoRedo.length),1);
  await click('[data-action=photo-add][data-tool=ellipse]');assert.equal(await p.evaluate(()=>qoPhotoRedo.length),0);
  await l('#qo-photo-file').setInputFiles(project);await p.waitForFunction(()=>qoPhotoStrokes.length===16);
  assert.deepEqual(await state(),baseline);await tab('file');
  const png=await save(()=>action('photo-export'));assert.equal(png.buffer.readUInt32BE(16),1100);assert.equal(png.buffer.readUInt32BE(20),650);
  assert.deepEqual(errors,[]);console.log('PASS QSTUDIO, PNG',png.buffer.length);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
