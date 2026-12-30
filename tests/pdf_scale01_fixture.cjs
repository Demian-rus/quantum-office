/* Distinct synthetic tasks, actual bank writes and individual publisher layout witnesses. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const text=fs.readFileSync(require.resolve('./product_quality01b.cjs'),'utf8');
const start=text.indexOf('const glyphs='),end=text.indexOf('\nasync function run',start);
const glyphs=Function(text.slice(start,end)+';return glyphs')();
async function seed(p,n){
 const teacherTasks=n*4/5;
 await p.evaluate(async ({n,teacherTasks})=>{
  const r=qwBankRepository;await r.open();if((await r.getStatistics()).count)throw Error('Fresh synthetic bank required');
  globalThis.scaleRepo=r;globalThis.scaleSpecs=[];
  for(let i=0;i<n;i++){
   const k=i%5,j=i+1,v=2*(2+i%19),m=2+i%7,a=1+i%9,b=2+i%8,code='QX'+String(j).padStart(6,'0');
   const t=qwTask(['graph','diagram','short','short','short'][k]);t.id='pdf-condition-'+j;
   t.answer='DO_NOT_PRINT_ANSWER_'+code;t.comment='DO_NOT_PRINT_TEXT_SOLUTION_'+code;t.criteria='DO_NOT_PRINT_CRITERIA_'+code;t.solutionVisible=false;t.answerVisible=false;
   let lines;
   if(k===0){
    t.prompt=code+' — по графику скорости найдите путь за первые 6 с. Используйте формулу \\(s=vt\\).';
    t.graph={...t.graph,xmin:0,xmax:6,ymin:0,ymax:v+4,step:2,xlabel:'t, с',ylabel:'v, м/с',points:[{x:0,y:0},{x:4,y:v},{x:6,y:v}]};
    lines=['S1=4·'+v+'/2='+2*v,'S2=2·'+v+'='+2*v,'S='+4*v+' m'];
   }else if(k===1){
    const f=m*a+4;
    t.prompt=code+' — масса тела '+m+' кг. Сила тяги '+f+' Н, сила трения 4 Н. Найдите ускорение \\(a=F/m\\).';
    t.diagram=[{kind:'rect',x:210,y:115,x2:310,y2:195,label:''},{kind:'line',x:80,y:195,x2:440,y2:195,label:''},{kind:'arrow',x:310,y:155,x2:435,y2:155,label:f+' Н'},{kind:'arrow',x:210,y:155,x2:90,y2:155,label:'4 Н'}];
    lines=['F='+f+'-4='+m*a+' N','a='+m*a+'/'+m,'a='+a+' m/s²'];
   }else if(k===2){
    t.prompt=code+' — решите квадратное уравнение \\(x^2-'+(a+b)+'x+'+a*b+'=0\\). Найдите оба корня.';
    lines=['D='+((a+b)**2)+'-'+4*a*b+'='+((a-b)**2),'x1='+a,'x2='+b];
   }else if(k===3){
    t.prompt=code+' — по таблице измерений найдите скорость равномерного движения.\n\n| Время, с | Путь, м |\n| --- | --- |\n| 2 | '+2*v+' |\n| 4 | '+4*v+' |\n| 6 | '+6*v+' |\n\nИспользуйте \\(v=\\frac{s}{t}\\).';
    lines=['S='+6*v+' m',''+6*v+'/6='+v,'S='+v+'·6'];
   }else{
    t.prompt=code+' — на рисунке две отметки шкалы. Начало '+a+' см, конец '+(a+v)+' см. Найдите длину отрезка.';
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=96;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,192,96);ctx.strokeStyle='#17395c';ctx.lineWidth=2;ctx.strokeRect(12,30,168,30);
    for(let x=12;x<=180;x+=12){ctx.beginPath();ctx.moveTo(x,30);ctx.lineTo(x,42+(x%24?0:6));ctx.stroke();}
    ctx.fillStyle='#a54321';ctx.fillRect(24,16,130,6);ctx.font='14px sans-serif';ctx.fillText(String(a),20,75);ctx.fillText(String(a+v),145,75);
    t.figure='image';t.image=canvas.toDataURL('image/png');t.position='below';
    lines=['S='+ (a+v)+'-'+a,'S='+v+' cm'];
   }
   const row=await r.createTask({id:'pdf-scale-'+j,subject:k===2?'math':'physics',topic:['Графики','Динамика','Уравнения','Измерения','Шкалы'][k],task:t});
   scaleSpecs.push({id:row.id,code,lines,multi:i<teacherTasks&&i%4===0});
  }
 },{n,teacherTasks});
 await p.evaluate(()=>qwOpenInk({id:scaleSpecs[0].id}));
 const editor=p.frameLocator('dialog.qw-ink-dialog iframe');await editor.frameLocator('#publication').locator('.ink-layer').first().waitFor({timeout:120000});
 let totalInkPages=0,strokes=0;
 if(n===100){
  const proof=await editor.locator('html').evaluate(async()=>{
   const source=InkContract.condition({...parent.QuantumOfficeInkHost.office.qwTask('short'),prompt:'Историческое условие. Найдите скорость.'});
   const target=document.querySelector('#measure');let loads=0;const listener=()=>loads++;target.addEventListener('load',listener);
   try{const results=[];for(const profile of [1,2,3]){
    const old=await InkPublisher.prepared(source,null,profile);loads=0;
    const reopened=await InkPublisher.prepared(source,old.layout);results.push({profile,reopened:reopened.profile,loads,same:JSON.stringify(old.layout)===JSON.stringify(reopened.layout)});
    const bad=structuredClone(old.layout);bad[0].boxes[0][1]+=1;loads=0;let refused=false;try{await InkPublisher.prepared(source,bad);}catch(e){refused=e.code==='INK_LAYOUT_CHANGED';}results.push({profile,refused,loads});
   }return results;}finally{target.removeEventListener('load',listener);}
  });
  for(let i=0;i<proof.length;i+=2){assert.deepEqual(proof[i],{profile:i/2+1,reopened:i/2+1,loads:1,same:true});assert.deepEqual(proof[i+1],{profile:i/2+1,refused:true,loads:1});}
  console.log('PASS three historical profiles: exact witness, one render, changed geometry refused',JSON.stringify(proof));
 }
 for(let start=0;start<teacherTasks;start+=20){
  const res=await editor.locator('html').evaluate(async(el,{start,end,glyphs})=>{
   const w=el.ownerDocument.defaultView,parent=w.parent,r=parent.scaleRepo;let pages=0,strokes=0;
   for(const spec of parent.scaleSpecs.slice(start,end)){
    const row=await r.readInk(spec.id),source=InkContract.condition(row.task.task),proof=await InkPublisher.prepared(source,null,3);
    if(proof.layout.length!==1)throw Error('Fixture condition not one page: '+spec.id);
    const model={version:3,pages:[{id:crypto.randomUUID(),grid:false,strokes:[]}]};
    if(spec.multi)model.pages.push({id:crypto.randomUUID(),grid:false,strokes:[]});
    const addLine=(page,line,y)=>{
     let x=20;for(let char of line){if(char===' '){x+=4;continue;}const raised=char==='²';if(raised)char='2';const shapes=glyphs[char];if(!shapes)throw Error('Missing fixture glyph '+char);
      const width=raised?2.5:4.2,height=raised?3.5:6.5;
      for(const path of shapes)page.strokes.push({id:crypto.randomUUID(),tool:'pen',profile:'adaptive-pen-v1',color:'#17395c',widthMm:.34,captureScale:1,points:path.map(([u,v])=>[x+u*width,y+v*height-(raised?2:0)])});
      x+=width+1.5;
     }
    };
    const bottom=Math.max(8,...proof.layout[0].boxes.map(b=>b[2]+b[4])),y=Math.max(92,bottom+12);
    if(y+40>278)throw Error('Fixture layout too tall: '+spec.id);
    const first=model.pages[0];spec.lines.forEach((line,i)=>{const page=spec.multi&&i===spec.lines.length-1?model.pages[1]:first;addLine(page,line,page===first?y+i*12:30);});
    const identity={bankId:row.bank,taskId:row.task.id,born:row.task.born,generation:row.task.generation};
    const attachment=await InkContract.attachment(identity,1,source,proof.layout,model);
    await r.saveInk(attachment,row.task.revision,null,[]);
    pages+=model.pages.length;strokes+=model.pages.reduce((s,p)=>s+p.strokes.length,0);
   }return {pages,strokes};
  },{start,end:Math.min(start+20,teacherTasks),glyphs});
  totalInkPages+=res.pages;strokes+=res.strokes;
 }
 await p.evaluate(()=>QuantumOfficeInkHost.close());assert.equal(totalInkPages,n);
 return {tasks:n,teacherTasks,inkPages:totalInkPages,strokes};
}
async function setWork(p,count){
 return p.evaluate(async count=>{
  const r=qwBankRepository;await r.open();const tasks=[];
  for(let j=1;j<=count;j++){const row=await r.getTask('pdf-scale-'+j);if(!row)throw Error('Missing fixture '+j);tasks.push({...row.task,pageBreak:j>1,source:qwBankSource(row)});}
  qwDoc=qwValidate({...qwProject(),title:'PDF Scale — синтетический сборник',subject:'physics',layout:'booklet',printSettings:{numbering:'auto',orientation:'portrait',showTitle:false,showMeta:false,showVariant:false,showPageNumbers:true,partHeadings:false},tasks});
  return {digest:await InkContract.digest(qwDoc),tasks:qwDoc.tasks.length,bytes:new TextEncoder().encode(JSON.stringify(qwDoc)).length};
 },count);
}
module.exports={seed,setWork};
