/* Synthetic disposable HTTP origin. Run: node tests/science-ink-layout-export.cjs [standalone.html] [evidenceDir]. */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const baseline=process.env.QX_EXPECT_RED==='1',html=await fs.readFile(process.argv[2]||'Quantum-Office.html'),evidence=process.argv[3];
 if(evidence)await fs.mkdir(evidence,{recursive:true});
 const server=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});r.end(html)});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;try{
 browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:1380,height:950},acceptDownloads:true}),p=await ctx.newPage();p.on('pageerror',e=>console.error('pageerror',e.message));
 await p.goto(process.env.QX_FILE_ORIGIN==='1'?require('node:url').pathToFileURL(path.resolve(process.argv[2]||'Quantum-Office.html')).href:'http://127.0.0.1:'+server.address().port);
 await p.evaluate(async()=>{
  const t=qwTask('graph');t.prompt='На круговой шкале находятся пять ячеек. Числа трёх обычных ячеек равны полусумме соседних. В двух отмеченных ячейках заданы отклонения от полусуммы. Найдите разность чисел в отмеченных ячейках и объясните влияние общего сдвига шкалы.';
  t.graph={...t.graph,points:[{x:0,y:0},{x:2,y:4}]};
  const row={task:{id:'sci-gutter',born:'2026-01-01',number:1498,generation:'g',task:t},bank:'science-synthetic',ink:null,resources:[]};
  window.__sciRow=row;await qwOpenInk({id:'sci-gutter',draftSession:()=>row});
 });
 const edit=p.frameLocator('dialog.qw-ink-dialog iframe'),sheet=edit.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();await layer.waitFor({timeout:15000});
 const editor=p.frames().find(f=>f.parentFrame()===p.mainFrame());
 const stats=await sheet.locator('.qw-print-page').first().evaluate(s=>{const d=s.ownerDocument,b=n=>{const r=d.createRange();r.selectNodeContents(n);return r.getClientRects()[0]},l=s.querySelector('.qw-task-number'),t=s.querySelector('.qw-task-text'),w=d.createTreeWalker(t,NodeFilter.SHOW_TEXT);while(w.nextNode()&&!w.currentNode.textContent.trim()){};return{label:l.textContent,gap:b(w.currentNode).left-b(l).right,page:s.dataset.inkSheetProfile,formula:!!s.querySelector('math,svg'),lines:t.getBoundingClientRect().height};});
 console.log(JSON.stringify(stats));if(evidence){await layer.locator('..').screenshot({path:path.join(evidence,(baseline?'RED':'GREEN')+'-sheet.png')});await fs.writeFile(path.join(evidence,(baseline?'RED':'GREEN')+'-metrics.json'),JSON.stringify(stats,null,2));}
 if(baseline){
  assert.ok(stats.gap<6,'reference already has a readable >=6px gap');
  if(evidence){const ed=p.frames().find(f=>f.parentFrame()===p.mainFrame());const fixture=await ed.evaluate(async()=>{
    const row=parent.__sciRow,source=InkContract.condition(row.task.task),proof=await InkPublisher.prepared(source,null,3);
    const model={version:1,pages:[{id:'p0',grid:true,strokes:[{id:'s0',tool:'pen',profile:'adaptive-pen-v1',color:'#2050ab',widthMm:.8,captureScale:1,points:[[15,105],[48,117],[75,111]]}]}]};
    return InkContract.attachment({bankId:row.bank,taskId:row.task.id,born:row.task.born,generation:'g'},1,source,proof.layout,model);
   });await fs.writeFile(path.join(evidence,'legacy-synthetic-profile3.json'),JSON.stringify(fixture));}
  return;
 }
 assert.equal(stats.label,'1498.');assert.ok(stats.gap>=6,'number needs a real gap');assert.equal(stats.page,'4');
 const rich=await editor.evaluate(async()=>{
  const results=[];for(const number of [2,1498,1234567]){
   const src=InkContract.condition(parent.__sciRow.task.task);
   src.prompt='Параметр задан формулой \\(\\frac{a+b}{c}=x^2\\). '+('Датчики и измерения. '.repeat(32))+'\n\n| Первая колонка | Вторая колонка |\n| --- | --- |\n| Датчик | 25 |\n\n'+('W'.repeat(150));
   src.figure='image';src.position='below';const bitmap=document.createElement('canvas');bitmap.width=180;bitmap.height=70;const cx=bitmap.getContext('2d');cx.fillStyle='#199683';cx.fillRect(0,0,180,70);src.image=bitmap.toDataURL();
   const proof=await InkPublisher.prepared(src,null,4,number),d=document.querySelector('#measure').contentDocument;
   for(const zoom of [.5,1,2]){d.body.style.zoom=zoom;const page=d.querySelector('.qw-print-page'),l=page.querySelector('.qw-task-number'),t=page.querySelector('.qw-task-text'),fld=page.querySelector('.qw-task-flow'),rng=d.createRange();rng.selectNodeContents(l);const end=rng.getBoundingClientRect().right,w=d.createTreeWalker(t,NodeFilter.SHOW_TEXT);while(w.nextNode()&&!w.currentNode.textContent.trim()){};rng.selectNodeContents(w.currentNode);const r=rng.getClientRects()[0],pageRect=page.getBoundingClientRect(),overflow=[...t.querySelectorAll('math,img,table,p')].filter(el=>el.getBoundingClientRect().right>pageRect.right+1).length;
    results.push({number,zoom,gap:(r.left-end)/zoom,left:Math.round((r.left-fld.getBoundingClientRect().left)/zoom),table:d.querySelectorAll('table').length,math:d.querySelectorAll('math').length,image:d.querySelectorAll('.qw-print-page img').length,pages:proof.sheets.length,overflow});}
  }return results;
 });assert.equal(rich.length,9);for(const r of rich){assert.ok(r.gap>6&&r.overflow===0&&r.table&&r.math&&r.image,JSON.stringify(r));}console.log('rich layouts',rich.length);if(evidence)await fs.writeFile(path.join(evidence,'rich-layouts.json'),JSON.stringify(rich,null,2));
 const bb=await layer.boundingBox();await p.mouse.move(bb.x+120,bb.y+400);await p.mouse.down();await p.mouse.move(bb.x+240,bb.y+420,{steps:8});await p.mouse.up();
 await edit.locator('#add').click();await edit.locator('#page').selectOption('0');
 async function download(format,range,component,grid,f){
  await edit.locator('#ink-science-export').click();await edit.locator('#ise-format').selectOption(format);await edit.locator('#ise-range').selectOption(range);await edit.locator('#ise-layer').selectOption(component);await edit.locator('#ise-grid').setChecked(grid);await edit.locator('#ise-page').selectOption('0');
  await edit.locator('#ise-save:not([disabled])').waitFor({timeout:20000}).catch(async e=>{console.error('preview',await edit.locator('#ise-status').textContent());throw e});
  const proof=await edit.locator('#ise-preview').evaluate(c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let colored=0,upper=0;for(let i=0;i<data.length;i+=4)if(Math.min(data[i],data[i+1],data[i+2])<180){colored++;if(i/4/c.width<c.height*.33)upper++;}return{colored,upper}});console.log('preview',f,proof);
  const event=p.waitForEvent('download',{timeout:35000});await edit.locator('#ise-save').click();const dl=await event.catch(async e=>{console.error('export',await edit.locator('#ise-status').textContent());throw e});if(evidence)await dl.saveAs(path.join(evidence,f));return proof;
 }
 const full=await download('png','current','full',false,'condition-and-handwriting.png');
 const solution=await download('pdf','all','solution',true,'solution-two-pages.pdf');
 assert.ok(full.upper>solution.upper+100,'condition is visible only in full');
 await download('pdf','all','full',true,'full-two-pages.pdf');
 await download('png','all','solution',false,'solution-two-pages-png.zip');
 if(evidence){
  const frames=await Promise.all(['full-two-pages.pdf','solution-two-pages.pdf','solution-two-pages-png.zip'].map(async name=>(await fs.readFile(path.join(evidence,name))).toString('base64')));
  const parsed=await p.evaluate(async bytes=>{
    const pdfs=await Promise.all(bytes.slice(0,2).map(b=>PDFLib.PDFDocument.load(b)));const zip=await JSZip.loadAsync(bytes[2],{base64:true});
    const names=Object.keys(zip.files);const sizes=[];for(const name of names){const b=await zip.file(name).async('uint8array'),view=new DataView(b.buffer,b.byteOffset,b.byteLength);sizes.push([view.getUint32(16),view.getUint32(20)]);}
    return{pdf:pdfs.map(doc=>[doc.getPageCount(),Math.round(doc.getPage(0).getWidth()),Math.round(doc.getPage(0).getHeight())]),png:sizes};
  },frames);assert.deepEqual(parsed,{pdf:[[2,595,842],[2,595,842]],png:[[2480,3508],[2480,3508]]});console.log('readback',JSON.stringify(parsed));
  const filename=path.join(evidence,'legacy-synthetic-profile3.json');
  const persisted=await fs.readFile(filename,'utf8').then(JSON.parse).catch(()=>null);
  if(persisted){
   p.on('dialog',d=>d.accept());await edit.locator('#back').click();
   await p.evaluate(async record=>{window.__sciRow.ink=record;await qwOpenInk({id:'sci-gutter',draftSession:()=>window.__sciRow});},persisted);
   await layer.waitFor();const proof=await layer.evaluate(el=>{const d=el.ownerDocument,s=el.parentElement,l=s.querySelector('.qw-task-number'),t=s.querySelector('.qw-task-text'),base=s.getBoundingClientRect(),r=d.createRange();r.selectNodeContents(l);const end=r.getBoundingClientRect().right,w=d.createTreeWalker(t,NodeFilter.SHOW_TEXT);while(w.nextNode()&&!w.currentNode.textContent.trim()){};r.selectNodeContents(w.currentNode);const first=r.getClientRects()[0];return {profile:s.dataset.inkSheetProfile,gap:first.left-end,textLeftMm:(first.left-base.left)*210/base.width,ink:el.querySelector('[stroke="#2050ab"]')?.outerHTML||null};});
   assert.equal(proof.profile,'3');assert.ok(proof.gap>6);assert.ok(proof.ink);assert.ok(Math.abs(proof.textLeftMm-persisted.layout[0].boxes.find(b=>b[0]==='div')[1])<.03,'condition x still matches the old witness');const after=await p.evaluate(()=>window.__sciRow.ink);assert.deepEqual(after,persisted,'legacy attachment is unchanged byte-for-byte');
   console.log('legacy',proof.profile,proof.gap,proof.textLeftMm);await layer.locator('..').screenshot({path:path.join(evidence,'GREEN-old-profile-sheet.png')});
   await fs.writeFile(path.join(evidence,'legacy-checked.json'),JSON.stringify(proof,null,2));
  }
 }
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
