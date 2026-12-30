/* PRODUCT-QUALITY-01B: synthetic teaching material, real bank + pinned Ink + shared publisher. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const fixtures=[
 {subject:'physics',type:'graph',prompt:'На графике показана зависимость скорости тела от времени. Найдите путь за первые 6 с.',graph:{xmin:0,xmax:6,ymin:0,ymax:8,step:2,xlabel:'t, с',ylabel:'v, м/с',points:[{x:0,y:0},{x:4,y:8},{x:6,y:8}]},lines:['S1=4·8/2=16 m','S2=2·8=16 m','S=16+16=32 m']},
 {subject:'physics',type:'diagram',prompt:'На тело массой 2 кг действуют горизонтальная сила 10 Н и противоположная сила трения 4 Н. Найдите модуль ускорения.',diagram:[{kind:'rect',x:210,y:115,x2:310,y2:195,label:''},{kind:'line',x:80,y:195,x2:440,y2:195,label:''},{kind:'arrow',x:310,y:155,x2:435,y2:155,label:'10 Н'},{kind:'arrow',x:210,y:155,x2:90,y2:155,label:'4 Н'}],lines:['F=10-4=6 N','a=F/m=6/2','a=3 m/s²']},
 {subject:'math',type:'short',prompt:'Решите квадратное уравнение \\(x^2-5x+6=0\\).',lines:['D=25-24=1','x1=(5-1)/2=2','x2=(5+1)/2=3']},
 {subject:'math',type:'diagram',prompt:'Катеты прямоугольного треугольника равны 6 см и 8 см. Найдите гипотенузу.',diagram:[{kind:'line',x:115,y:230,x2:415,y2:230,label:'8 см'},{kind:'line',x:115,y:230,x2:115,y2:5,label:'6 см'},{kind:'line',x:115,y:5,x2:415,y2:230,label:'c'},{kind:'polyline',x:115,y:210,x2:135,y2:230,label:'',points:[{x:115,y:210},{x:135,y:210},{x:135,y:230}]}],lines:['c²=6²+8²','c²=36+64=100','c=10 cm']}
];
// Original single-line glyphs, intentionally handwriting rather than raster/text answers.
// Each coordinate pair is in a unit glyph box; the actual Ink record uses millimetres.
const glyphs={
 '0':[[[.25,0],[.75,0],[1,.22],[.9,.85],[.6,1],[.18,.88],[0,.5],[.1,.15],[.25,0]]],
 '1':[[[.08,.25],[.52,0],[.52,1]],[[.14,1],[.9,1]]],
 '2':[[[.05,.2],[.22,.04],[.7,0],[.95,.2],[.84,.43],[.06,1],[.99,1]]],
 '3':[[[.04,.12],[.45,0],[.85,.1],[.9,.32],[.55,.47],[.85,.59],[.98,.8],[.72,1],[.16,.94]]],
 '4':[[[.68,0],[.04,.67],[1,.67]],[[.72,0],[.72,1]]],
 '5':[[[.98,.04],[.15,.04],[.09,.49],[.57,.43],[.9,.58],[.9,.82],[.64,1],[.13,.91]]],
 '6':[[[.84,.02],[.3,.14],[.04,.52],[.08,.84],[.45,1],[.85,.88],[.97,.65],[.78,.44],[.33,.47],[.08,.65]]],
 '7':[[[.02,.04],[.98,.04],[.35,1]]],
 '8':[[[.49,.47],[.12,.28],[.15,.1],[.48,0],[.8,.1],[.84,.28],[.49,.47],[.12,.65],[.08,.85],[.47,1],[.86,.86],[.87,.65],[.49,.47]]],
 '9':[[[.92,.48],[.55,.57],[.12,.44],[.07,.2],[.32,.02],[.72,.05],[.91,.27],[.83,.68],[.46,1]]],
 'S':[[[.93,.12],[.64,0],[.2,.08],[.06,.27],[.3,.47],[.74,.56],[.95,.76],[.78,.94],[.37,1],[.05,.86]]],
 'F':[[[.12,1],[.12,0],[.98,0]],[[.13,.45],[.8,.45]]],
 'D':[[[.1,1],[.1,0],[.52,.04],[.85,.25],[.95,.5],[.8,.79],[.5,.96],[.1,1]]],
 'N':[[[.07,1],[.07,0],[.91,1],[.91,0]]],
 'x':[[[.08,.3],[.91,1]],[[.87,.3],[.08,1]]],
 'a':[[[.8,.47],[.5,.3],[.14,.42],[.06,.75],[.25,.97],[.65,.91],[.83,.66]],[[.82,.31],[.82,1],[.98,.96]]],
 'c':[[[.9,.44],[.62,.3],[.24,.39],[.07,.65],[.19,.9],[.55,1],[.93,.85]]],
 'm':[[[.07,1],[.07,.35],[.27,.33],[.45,.53],[.45,1]],[[.45,.53],[.68,.34],[.9,.42],[.95,1]]],
 's':[[[.9,.4],[.57,.29],[.21,.35],[.13,.53],[.77,.71],[.85,.88],[.56,1],[.12,.93]]],
 '=':[[[.06,.39],[.94,.39]],[[.06,.64],[.94,.64]]],
 '+':[[[.06,.52],[.94,.52]],[[.5,.12],[.5,.91]]],
 '-':[[[.06,.52],[.94,.52]]],
 '/':[[[.12,1],[.87,0]]],
 '(': [[[.76,0],[.37,.23],[.25,.5],[.37,.77],[.76,1]]],
 ')': [[[.24,0],[.63,.23],[.75,.5],[.63,.77],[.24,1]]],
 '·':[[[.47,.5],[.53,.5]]]
};
async function run({p,ctx,out}){
 await p.evaluate(async fixtures=>{
  const old=document.querySelector('#qw-dialog[open]');if(old)old.close();
  route('work');await qwBankRepository.open();
  for(const [i,f] of fixtures.entries()){
   const t=qwTask(f.type);t.prompt=f.prompt;t.answer='НЕ ПЕЧАТАТЬ ОТВЕТ';t.comment='НЕ ПЕЧАТАТЬ ТЕКСТОВОЕ РЕШЕНИЕ';t.criteria='НЕ ПЕЧАТАТЬ КРИТЕРИИ';
   if(f.graph)t.graph={...t.graph,...f.graph};
   if(f.diagram)t.diagram=f.diagram.map(({points,...shape})=>({...shape,...(points?{kind:'line'}:{})}));
   // Right-angle mark as two real orthogonal segments.
   if(i===3)t.diagram.splice(3,1,{kind:'line',x:115,y:210,x2:135,y2:210,label:''},{kind:'line',x:135,y:210,x2:135,y2:230,label:''});
   await qwBankRepository.createTask({id:'publication-demo-'+i,subject:f.subject,topic:'Учебный пример',task:t});
  }
  await qwBank();
 },fixtures);
 await p.locator('#qw-bank-list [data-bank-entry]').first().waitFor();
 await p.screenshot({path:out+'/catalogue-final.png'});
 const menu=p.locator('.qw-bank-selection-menu');
 await menu.locator('summary').click();assert.equal(await menu.locator('[data-qw-action=bank-classify]').isVisible(),true);await menu.locator('summary').click();
 assert.equal(await menu.evaluate(e=>e.open),false);
 for(const [i,f] of fixtures.entries()){
  const id='publication-demo-'+i;
  await p.evaluate(id=>qwBankEdit(id,null,{},null,'comment'),id);
  const ink=p.frameLocator('.qw-ink-embedded iframe');await ink.frameLocator('#publication').locator('.ink-layer').first().waitFor();
  await ink.locator('body:not([inert])').waitFor();
  await p.evaluate(async ({lines,glyphs,id})=>{
   const snapshot=await QuantumOfficeInkHost.captureRecovery();if(!snapshot)throw Error('Нет исходной раскладки');
   const r=snapshot.record,model=structuredClone(r.ink);
   let page=model.pages.at(-1),bottom=Math.max(8,...r.layout.at(-1).boxes.map(b=>b[2]+b[4])),y=Math.max(65,Math.ceil((bottom+12)/5)*5);
   if(y+lines.length*12>280){page={id:crypto.randomUUID(),grid:false,strokes:[]};model.pages.push(page);y=25;}
   // On the physics force example, add a real margin stroke to prove the
   // optional running header cannot cover the author's ink.
   if(id==='publication-demo-1')page.strokes.push({id:crypto.randomUUID(),tool:'pen',profile:'adaptive-pen-v1',color:'#17395c',widthMm:.34,captureScale:1,points:[[15,3],[28,4],[40,3]]});
   for(const line of lines){
    let x=20;for(let char of line){
     if(char===' '){x+=4;continue;}
     const raised=char==='²';if(raised)char='2';
     if(!glyphs[char])throw Error('Нет символа '+char);
     const width=raised?2.5:4.2,height=raised?3.5:6.5;
     for(const points of glyphs[char])page.strokes.push({id:crypto.randomUUID(),tool:'pen',profile:'adaptive-pen-v1',color:'#17395c',widthMm:.34,captureScale:1,points:points.map(([u,v])=>[x+u*width,y+v*height-(raised?2:0)])});
     x+=width+1.5;
    }y+=12;
   }
   QuantumInk.validateModel(model);
   const identity={bankId:r.bankId,taskId:r.taskId,born:r.born,generation:r.generation};
   window.__demoPending=await InkContract.attachment(identity,r.revision,r.source,r.layout,model);
  },{lines:f.lines,glyphs,id});
  await p.locator('[data-qw-action=bank-edit-back]').click();await p.locator('#qw-bank-list').waitFor();
  await p.evaluate(async id=>{const task=await qwBankRepository.getTask(id);await qwBankRepository.saveInk(window.__demoPending,task.revision,null,[]);delete window.__demoPending;},id);
 }
 for(const [subject,title] of [['physics','Физика · движение и силы'],['math','Математика · алгебра и геометрия']]){
  await p.evaluate(async ({subject,title,ids})=>{
   const rows=await Promise.all(ids.map(id=>qwBankRepository.getTask(id)));
   qwDoc={...qwProject(),title,subject,layout:'compact',printSettings:{showTitle:true,showPageNumbers:true,theme:'academic'},tasks:rows.map(r=>({...r.task,source:qwBankSource(r)}))};
   window.__printedPair=[];window.__missing=[];window.confirm=text=>{window.__missing.push(text);return true;};
   qwPrintPreparedFrame=frame=>{window.__printedPair.push(frame.contentDocument.documentElement.outerHTML);frame.contentWindow.dispatchEvent(new Event('afterprint'));};await qwPreview();
  },{subject,title,ids:fixtures.flatMap((f,i)=>f.subject===subject?['publication-demo-'+i]:[])});
  const student=p.frameLocator('#qw-print-preview-frame'),teacher=p.frameLocator('.qw-ink-preview-mount iframe').frameLocator('#publication'),thumbs=p.frameLocator('#qw-preview-thumbs');
  await p.locator('#qw-print-preview-frame[data-ready]').waitFor();await thumbs.locator('#qw-thumb-list button').first().waitFor();
  assert.equal(await p.locator('.qw-design-group').count(),6);
  assert.equal(await p.locator('[data-design-group=illustrations]').evaluate(e=>e.open),false);
  await p.locator('[data-design-group=illustrations] summary').click();assert.equal(await p.locator('[data-print-setting=figurePosition]').isVisible(),true);
  await p.locator('[data-design-group=illustrations] summary').click();
  assert.doesNotMatch(await student.locator('body').innerText(),/НЕ ПЕЧАТАТЬ/);
  await p.locator('[data-publication-mode=teacher]').click();
  await teacher.locator('.ink-layer > [data-stroke], .ink-layer > path:not(.lab-grid), .ink-layer > circle').first().waitFor();
  await p.locator('#qw-pages[aria-busy=false]').waitFor();
  assert.equal(await teacher.locator('main>.qw-print-page').count(),2);
  assert.equal(await p.locator('[data-design-group=typography]').isVisible(),false);
  assert.equal(await p.locator('[data-print-setting=orientation]').isVisible(),false);
  assert.equal(await teacher.locator('.ink-published-header').count(),subject==='physics'?1:2);
  if(subject==='physics')assert.match(await p.locator('#qw-publication-notice').innerText(),/колонтитулы пропущены/);
  assert.equal(await teacher.locator('.ink-published-footer').count(),2);
  assert.ok(await teacher.locator('.ink-layer > path:not(.lab-grid)').count()>30);
  assert.doesNotMatch(await teacher.locator('body').innerText(),/НЕ ПЕЧАТАТЬ/);
  await p.locator('[data-publish-fit=page]').click();await p.locator('[data-preview-step="1"]').click();
  assert.equal(await p.locator('#qw-preview-page').inputValue(),'1');
  await thumbs.locator('button[data-index="0"]').click();assert.equal(await p.locator('#qw-preview-page').inputValue(),'0');
  await p.locator('[data-publication-grid]').check();await p.locator('#qw-pages[aria-busy=false]').waitFor();assert.ok(await teacher.locator('.lab-grid').count()>0);
  await p.screenshot({path:out+'/'+subject+'-teacher-preview.png'});
  await p.locator('[data-publication-mode=student]').click();await p.locator('#qw-print-preview-frame[data-ready]').waitFor();
  await p.screenshot({path:out+'/'+subject+'-student-preview.png'});
  await p.locator('[data-publication-mode=teacher]').click();await p.locator('#qw-pages[aria-busy=false]').waitFor();
  await p.locator('[data-ink-export=teacher]').check();await p.locator('[data-qw-action=preview-pdf]').click();
  await p.waitForFunction(()=>window.__printedPair.length===2);
  const outputs=await p.evaluate(()=>({html:window.__printedPair,warnings:window.__missing}));
  assert.deepEqual(outputs.warnings,[]);
  for(const [i,suffix] of ['tasks','solutions'].entries()){
   const tab=await ctx.newPage();await tab.setContent(outputs.html[i]);await tab.evaluate(()=>document.fonts.ready);
   assert.doesNotMatch(await tab.locator('body').innerText(),/НЕ ПЕЧАТАТЬ/);
   assert.equal(await tab.locator('.lab-grid').count()>0,i===1);
   const markers=await tab.locator('.qw-task-number, .qw-print-number').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().width>0).map(n=>({text:n.textContent,border:getComputedStyle(n).borderTopWidth,bg:getComputedStyle(n).backgroundColor})));
   assert.deepEqual(markers.map(n=>n.text),['1.','2.']);for(const n of markers){assert.equal(n.border,'0px');assert.equal(n.bg,'rgba(0, 0, 0, 0)');}
   await tab.pdf({path:out+'/'+subject+'-'+suffix+'.pdf',preferCSSPageSize:true,printBackground:true});
   const pages=tab.locator('main>.qw-print-page,main>.qw-print-sheet');for(let j=0;j<await pages.count();j++)await pages.nth(j).screenshot({path:out+'/'+subject+'-'+suffix+'-page-'+(j+1)+'.png'});
   await tab.close();
  }
  await p.locator('#qw-pages[aria-busy=false]').waitFor();await p.locator('#qw-dialog [data-qw-close]').click();
 }
 await fs.writeFile(out+'/publisher-demo.json',JSON.stringify({result:'PASS',subjects:['physics','math'],tasks:4,handwritten:true,grid:true},null,2));
 console.log('PASS product quality 01B: both previews, actual thumbnails, navigation, grid and four synthetic lesson PDFs');
}
module.exports={run};
