// Independent offline profiles for the accepted reader and the current author build.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();
 try{
  const open=async file=>{
   const p=await b.newPage({offline:true});
   await p.goto(pathToFileURL(path.resolve(file)).href);
   return p;
  };
  const current=await open('Quantum-Office.html');
  const bank=await current.evaluate(async()=>{
   const task=qwTask('diagram');task.prompt='Проекция';
   for(const canvasFrame of ['ink','full']){
    task.diagram=qwValidateDiagram([
     {kind:'solidTetrahedron',x:0,y:0,x2:120,y2:120,rotation:37,label:'Тетраэдр',style:{width:12},solid:qwSolidDefaults('solidTetrahedron'),canvasFrame},
     {kind:'arrow',x:130,y:80,x2:250,y2:0,label:'Направление наблюдения',style:{width:6}}
    ]);
    const host=document.createElement('div');document.body.append(host);host.innerHTML=qwDiagramSVG(task.diagram);
    const svg=host.firstElementChild,v=svg.viewBox.baseVal,t=svg.getBBox();
    if(!svg.textContent.includes('наблюдения')||v.x>t.x-6||v.y>t.y-6||v.x+v.width<t.x+t.width+6||v.y+v.height<t.y+t.height+6)
     throw Error('Ink or labels outside '+canvasFrame);
    if(canvasFrame==='full'?(v.x>0||v.y>0||v.x+v.width<520-1e-4||v.y+v.height<320-1e-4):v.width>=520)throw Error([canvasFrame,v.x,v.y,v.width,v.height]);
    host.remove();
   }
   const r=await qwBankOpen();
   await r.createTask({id:'legacy',subject:'geometry',grade:'10',topic:'Геометрия',task:{...task,diagram:[]}});
   await r.createTask({id:'sample',subject:'geometry',grade:'10',topic:'Стереометрия',task});
   return r.exportBank();
  });
  assert.equal(bank.items.length,2);
  const dir='evidence/science-022',file=dir+'/previous.html';fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(file,execFileSync('git',['show','f604038:Quantum-Office.html'],{maxBuffer:16000000}));
  const previous=await open(file);
  const result=await previous.evaluate(async data=>{
   const r=await qwBankOpen();let message='';
   try{await r.importBank(data)}catch(e){message=e.message}
   return {message,count:(await r.exportBank()).items.length};
  },bank);
  assert.match(result.message,/Неизвестная фигура/);assert.equal(result.count,0);
  console.log('PASS ink/full bounds, labels, arrow, incompatible QWBANK rejected without partial import');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
