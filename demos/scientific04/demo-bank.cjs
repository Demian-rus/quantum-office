/* Populate a separate synthetic bank with true editable Ink vector resources.
 * Usage: node demos/scientific04/demo-bank.cjs standalone.html manifest.json output-dir
 * The browser is disposable and offline; no production DB, owner data or UI takeover. */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const [file,manifestFile,output]=process.argv.slice(2);
if(!file||!manifestFile||!output)throw Error('Arguments required: HTML, manifest, output directory');
(async()=>{
 const items=JSON.parse(await fs.readFile(manifestFile,'utf8'));assert.ok(Array.isArray(items)&&items.length>=20&&items.length<=45);const rows=[];
 for(let i=0;i<items.length;i++){
  const entry=items[i],id='sci04-demo-'+String(i+1).padStart(2,'0');let model=null,kind=null;
  if(entry.file){const m=JSON.parse((await fs.readFile(path.join(path.dirname(manifestFile),entry.file),'utf8')).replace(/^\uFEFF/,''));const picture=m.blocks.flatMap(b=>b.items||[]).find(x=>['diagram','graph'].includes(x.kind)&&x.model);assert.ok(picture,'Missing true native model: '+entry.file);kind=picture.kind;model=picture.model;}
  rows.push({...entry,id,number:i+1,kind,model});
 }
 const out=path.resolve(output);await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 try {
  const ctx=await b.newContext({offline:true,viewport:{width:1440,height:950}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(pathToFileURL(path.resolve(file)).href);
  await p.evaluate(async rows=>{const bank=await qwBankOpen();for(const r of rows){
   const t=qwTask('extended');Object.assign(t,{id:'task-'+r.id,grade:r.grade,topic:r.topic,prompt:r.prompt,answer:r.answer||'',comment:r.guide||'',tags:['Scientific Studio 04','Демонстрационный банк',r.topic,r.grade+' класс'],figure:'none',solutionHeight:100,solutionStyle:'grid'});
   await bank.createTask({id:r.id,subject:r.subject,topic:r.topic,grade:r.grade,origin:'original',year:'2026',difficulty:'basic',task:t});
  }},rows);
  const first=rows.find(r=>r.model);assert.ok(first);await p.evaluate(async id=>qwOpenInk({id}),first.id);
  const frame=p.frames().find(f=>f.parentFrame()===p.mainFrame());assert.ok(frame);await frame.locator('#publication').waitFor();
  const gallery=[],ready=rows.filter(r=>r.model).length;
  for(const item of rows){
   const {model,kind,...info}=item;
   if(!model){gallery.push({...info,ready:false});continue;}
   const row=await p.evaluate(id=>qwBankRepository.readInk(id),item.id);
   // Stage via production renderer, normalize and hash both model and exact SVG witness.
   const staged=await p.evaluate(async ({model,kind})=>{const entry=await inkStageVector(kind,model),view=inkRenderVector(kind,model,true);return{entry,markup:view.markup};},{model,kind});
   const proof=await frame.evaluate(async row=>{const source=InkContract.condition(row.task.task);const q=await InkPublisher.prepared(source,null,4,row.task.number);return{source,layout:q.layout};},row);
   assert.equal(proof.layout.length,1,'Need one sheet for '+item.id);
   const maxEnd=Math.max(0,...proof.layout[0].boxes.map(b=>b[2]+b[4]),...proof.layout[0].lines.map(l=>l[1]+l[3]));
   const y=Math.ceil((maxEnd+12)/5)*5,ref=staged.entry.ref,ar=ref.width/ref.height,w=Math.min(170,Math.max(1,ar)*110,  (275-y)*ar),h=w/ar;assert.ok(y+h<287&&w>0);
   const image={id:item.id+'-vector',tool:'image',resource:ref,x:(210-w)/2,y,width:w,height:h,rotation:0,crop:{left:0,top:0,right:1,bottom:1}};
   const ink={version:3,pages:[{id:item.id+'-page1',grid:true,strokes:[image]}]};
   const record=await frame.evaluate(async ({row,proof,ink})=>InkContract.attachment({bankId:row.bank,taskId:row.task.id,born:row.task.born,generation:row.task.generation},1,proof.source,proof.layout,ink),{row,proof,ink});
   await p.evaluate(async ({row,record,entry})=>qwBankRepository.saveInk(record,row.task.revision,null,[entry]),{row,record,entry:staged.entry});
   gallery.push({...info,ready:true,kind,preview:'data:image/svg+xml;base64,'+Buffer.from(staged.markup).toString('base64'),resourceHash:ref.sha256});
   console.log('editable native '+kind,item.id,item.title,ref.sha256.slice(0,12));
  }
  const result=await p.evaluate(async()=>{const bank=await qwBankOpen(),backup=await bank.createVerifiedBackup(),bankfile=await bank.exportBank(),checked=await verifyBankBackupV3(backup);let ink=0,vectors=0;for(const r of backup.records){if(r.inkGeneration){const session=await bank.readInk(r.id);ink++;vectors+=session.resources.filter(x=>x.ref.kind==='vector').length;}}return{backup,bankfile,count:checked.count,ink,vectors};});
  assert.equal(result.count,rows.length);assert.equal(result.ink,ready);assert.equal(result.vectors,ready);assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(out,'Scientific04-Demonstration.qwbank'),JSON.stringify(result.bankfile,null,2));
  await fs.writeFile(path.join(out,'Scientific04-Demonstration-backup.json'),JSON.stringify(result.backup,null,2));
  await fs.writeFile(path.join(out,'gallery-manifest.json'),JSON.stringify(gallery,null,2));
  console.log('VERIFIED',JSON.stringify({tasks:result.count,editableSolutions:result.ink,vectorResources:result.vectors,empty:rows.length-ready}));
  await ctx.close();
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
