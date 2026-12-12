// Local compatibility check. Uses only synthetic data and isolated Chromium storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=require('../package.json').version;
const baselines={
 '0.4.11':['0.4.10','9b84510a6d844d01deba3242f99117de4d307b35'],
 '0.4.12':['0.4.11','f6040382f956054acfbbeaa7be27d6162dc17c12'],
 '0.4.13':['0.4.12','b78a1287a1d635f528deccbd88b4a15d2fe1797d'],
 '0.4.14':['0.4.13','dd67dec6c9b41b907b83134f96c6cb439c816336'],
 '0.4.15':['0.4.14','d0e567a76c224df5c59efc1496106f518bcc01a7'],
 '0.4.16':['0.4.15','06e4a716fe8bb7defe4b5bb9a7e9683dd7510480']
};
const [previous,base]=baselines[target];
const root=path.resolve(__dirname,'..'),out=path.join(root,target==='0.4.16'?'dist':'evidence','release-'+target.replaceAll('.',''));
fs.mkdirSync(out,{recursive:true});
const dir=fs.mkdtempSync(path.join(out,'fixture-'));
const old=file=>execFileSync('git',['show',base+':'+file],{cwd:root,maxBuffer:16000000});
const current=file=>fs.readFileSync(path.join(root,file));
const write=(file,bytes)=>fs.writeFileSync(path.join(dir,file),bytes);
async function run(){
 write('old.html',old('Quantum-Office.html'));
 for(const [name,read] of [['old',old],['new',current]]){
  fs.mkdirSync(path.join(dir,name));
  for(const file of ['bank.rs','materials.rs','drafts.rs','schema.sql'])write(name+'/'+file,read('src-tauri/src/'+file));
 }
 const deps=current('src-tauri/Cargo.toml').toString().split('[dependencies]')[1].split(/\r?\n/).filter(s=>!s.startsWith('tauri ')&&!s.startsWith('rfd '));
 write('Cargo.toml','[package]\nname="qo-upgrade-check"\nversion="0.0.0"\nedition="2021"\n[[bin]]\nname="qo-upgrade-check"\npath="main.rs"\n[dependencies]\n'+deps.join('\n'));
 write('Cargo.lock',current('src-tauri/Cargo.lock'));
 write('main.rs',current('tests/release0411_sqlite.rs'));
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({offline:true});
  await page.goto(pathToFileURL(path.join(dir,'old.html')).href);
  const legacy=await page.evaluate(previous=>{
   if(QO_RELEASE_VERSION!==previous)throw Error('Wrong baseline');
   const c=document.createElement('canvas');c.width=c.height=20;c.getContext('2d').fillRect(2,2,10,10);
   const image=c.toDataURL(),model=qwValidateDiagram([{kind:'divergingLens',x:80,y:40,x2:120,y2:240,label:''}]);
   const work=qwProject(),task=qwTask('diagram');
   Object.assign(task,{prompt:'Определите тип линзы',answer:'Рассеивающая',comment:'По направлению стрелок',criteria:'1',tags:['Оптика','Линзы'],olympiad:true,diagram:model,image});
   if(previous!=='0.4.10')task.illustrations=[{id:'sample-image',kind:'image',part:'solution',layout:'below',align:'center',width:40,caption:'Оптическая схема',numbered:true,data:image}];
   work.tasks=[task];
   const doc=materialNew('script');doc.blocks[0].items.push({id:materialId(),kind:'image',data:image,width:40,align:'center',caption:'Образец'},{id:materialId(),kind:'diagram',model});
   if(['0.4.12','0.4.13','0.4.14','0.4.15'].includes(previous)){
    task.prompt+=' при \\(f=\\frac{1}{D}\\)';
    task.comment+=' \\(\\vec{v}_{x}=\\sqrt{a^{2}}\\)';
    doc.blocks[0].items.unshift({...materialText(),source:task.comment});
   }
   if(['0.4.13','0.4.14','0.4.15'].includes(previous)){
    const graph=qwGraphDefault();
    graph.points=[{x:1,y:2,label:'A',labelPosition:{mode:'manual',dx:7,dy:-19}},{x:3,y:6,label:'B'}];
    task.illustrations.push({id:'sample-graph',kind:'graph',part:'prompt',layout:'below',align:'center',
     width:60,caption:'Зависимость пути от времени',numbered:true,model:graph});
    doc.blocks[0].items.push({id:materialId(),kind:'graph',model:graph});
   }
   return {work:qwValidate(work),doc:materialValidate(doc)};
  },previous);
  if(['0.4.13','0.4.14','0.4.15','0.4.16'].includes(target)){
   const pack=await page.evaluate(async task=>{
    const r=await qwBankOpen();await r.createTask({id:'old-optics',subject:'physics',task});
    return r.exportBank();
   },legacy.work.tasks[0]);
   for(const [ext,value] of Object.entries({qwork:legacy.work,qmaterial:legacy.doc,qwbank:pack}))
    write('legacy.'+ext,JSON.stringify(value));
  }
  await page.goto(pathToFileURL(path.join(root,'Quantum-Office.html')).href);
  if(['0.4.13','0.4.14','0.4.15','0.4.16'].includes(target)){
   page.setDefaultTimeout(6000);page.on('dialog',d=>d.accept());
   const open=async(routeName,id,ext)=>{
    await page.evaluate(k=>route(k),routeName);
    await page.locator('#'+id).setInputFiles(path.join(dir,'legacy.'+ext));
   };
   await open('work','qw-file','qwork');
   await page.waitForFunction(id=>qwDoc.id===id,legacy.work.id);
   assert.deepEqual(await page.evaluate(()=>qwDoc.tasks),legacy.work.tasks);
   await open('studio','material-file','qmaterial');
   await page.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,legacy.doc.id);
   assert.deepEqual(await page.evaluate(()=>materialSession.doc.blocks),legacy.doc.blocks);
   await open('bank','qw-bank-import-file','qwbank');
   await page.waitForFunction(()=>document.querySelector('#qw-bank-count')?.textContent.includes('1 /'));
   const entry=await page.evaluate(async()=>(await qwBankRepository.exportBank()).items[0]);
   assert.equal(entry.task.prompt,legacy.work.tasks[0].prompt);
   assert.equal(entry.task.comment,legacy.work.tasks[0].comment);
   assert.deepEqual(entry.task.diagram,legacy.work.tasks[0].diagram);
   console.log('PASS '+previous+' QWORK, QMATERIAL, QWBANK file inputs, formulas and lens');
  }
  const science=await page.evaluate(target=>{
   if(QO_RELEASE_VERSION!==target)throw Error('Wrong target');
   const model=qwValidateDiagram(Object.keys(QW_SOLIDS).map((kind,i)=>{
    const x=i%4*128+8,y=Math.floor(i/4)*104+8;
    return {kind,x,y,x2:x+96,y2:y+96,label:'',rotation:15,solid:{...qwSolidDefaults(kind),elevation:-25}};
   }));
   const task=qwTask('diagram');task.prompt='Назовите тела';task.diagram=model;
   if(['0.4.13','0.4.14','0.4.15','0.4.16'].includes(target))task.comment='\\(\\sum_{i=1}^{n}\\sqrt[3]{\\frac{x_{i}^{2}}{y}}\\)';
   return {task,item:{id:materialId(),kind:'diagram',model}};
  },target);
  assert.equal(science.item.model.length,12);
  write('seed.json',JSON.stringify({previous,...legacy,...science}));
  if(process.argv.includes('--browser-only')){
   console.log('PASS browser imports '+previous+' -> '+target+'. Native SQLite upgrade was not run.');
   return;
  }
  execFileSync('cargo',['+1.93.1','run','--offline','--target','x86_64-pc-windows-msvc','--target-dir',path.join(root,'src-tauri','target')],{cwd:dir,stdio:'inherit'});
  const result=JSON.parse(fs.readFileSync(path.join(dir,'readback.json')));
  const check=await page.evaluate(({old,task,doc,draft})=>{
   const project=qwValidate(JSON.parse(draft));project.tasks=[old,task];
   const tasks=qwValidate(project).tasks,items=materialValidate(doc).blocks[0].items;
   if(!qwDiagramSVG(tasks[1].diagram).includes('stroke-dasharray'))throw Error('Missing hidden edges');
   if(tasks[1].comment.includes('sum_')){
    const el=document.createElement('div');el.innerHTML=qwPrintFieldHTML(tasks[1].comment);
    for(const node of ['math','mroot','mfrac','msubsup'])if(!el.querySelector(node))throw Error('Missing '+node);
    if(!qwDiagramSVG(tasks[0].diagram).includes('<svg'))throw Error('Missing lens');
    console.log('MathML readback OK');
   }
   return {legacy:tasks[0],model:tasks[1].diagram,items};
  },result);
  assert.deepEqual(check.legacy,legacy.work.tasks[0]);
  assert.deepEqual(check.model,science.item.model);
  assert.deepEqual(check.items,[...legacy.doc.blocks[0].items,science.item]);
  console.log('PASS '+previous+' -> '+target+' readback through validators and SVG renderer');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
