// Local compatibility check. Uses only synthetic data and isolated Chromium storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const base='9b84510a6d844d01deba3242f99117de4d307b35';
const root=path.resolve(__dirname,'..'),out=path.join(root,'evidence','release-0411');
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
  const legacy=await page.evaluate(()=>{
   if(QO_RELEASE_VERSION!=='0.4.10')throw Error('Wrong baseline');
   const c=document.createElement('canvas');c.width=c.height=20;c.getContext('2d').fillRect(2,2,10,10);
   const image=c.toDataURL(),model=qwValidateDiagram([{kind:'divergingLens',x:80,y:40,x2:120,y2:240,label:''}]);
   const work=qwProject(),task=qwTask('diagram');
   Object.assign(task,{prompt:'Определите тип линзы',answer:'Рассеивающая',comment:'По направлению стрелок',criteria:'1',tags:['Оптика','Линзы'],olympiad:true,diagram:model,image});
   work.tasks=[task];
   const doc=materialNew('script');doc.blocks[0].items.push({id:materialId(),kind:'image',data:image,width:40,align:'center',caption:'Образец'},{id:materialId(),kind:'diagram',model});
   return {work:qwValidate(work),doc:materialValidate(doc)};
  });
  await page.goto(pathToFileURL(path.join(root,'Quantum-Office.html')).href);
  const science=await page.evaluate(()=>{
   if(QO_RELEASE_VERSION!=='0.4.11')throw Error('Wrong target');
   const model=qwValidateDiagram(Object.keys(QW_SOLIDS).map((kind,i)=>{
    const x=i%3*160+10,y=Math.floor(i/3)*150+10;
    return {kind,x,y,x2:x+130,y2:y+130,label:'',rotation:15,solid:{...qwSolidDefaults(kind),elevation:-25}};
   }));
   const task=qwTask('diagram');task.prompt='Назовите тела';task.diagram=model;
   return {task,item:{id:materialId(),kind:'diagram',model}};
  });
  assert.equal(science.item.model.length,6);
  write('seed.json',JSON.stringify({...legacy,...science}));
  execFileSync('cargo',['+1.93.1','run','--offline','--target','x86_64-pc-windows-msvc','--target-dir',path.join(root,'src-tauri','target')],{cwd:dir,stdio:'inherit'});
  const result=JSON.parse(fs.readFileSync(path.join(dir,'readback.json')));
  const check=await page.evaluate(({old,task,doc,draft})=>{
   const project=qwValidate(JSON.parse(draft));project.tasks=[old,task];
   const tasks=qwValidate(project).tasks,items=materialValidate(doc).blocks[0].items;
   if(!qwDiagramSVG(tasks[1].diagram).includes('stroke-dasharray'))throw Error('Missing hidden edges');
   return {legacy:tasks[0],model:tasks[1].diagram,items};
  },result);
  assert.deepEqual(check.legacy,legacy.work.tasks[0]);
  assert.deepEqual(check.model,science.item.model);
  assert.deepEqual(check.items,[...legacy.doc.blocks[0].items,science.item]);
  console.log('PASS readback through 0.4.11 validators and SVG renderer');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
