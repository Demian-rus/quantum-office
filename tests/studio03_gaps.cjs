const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const out='evidence/studio-03';fs.mkdirSync(out,{recursive:true});
 const source=JSON.parse(fs.readFileSync('evidence/studio-02/lecture.qmaterial'));
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({viewport:{width:1440,height:940},colorScheme:'light',offline:true});
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
  await p.evaluate(async source=>{
   const d=materialNew('script');d.title='Наблюдаем движение';d.blocks[0].title='Измерение скорости';
   const items=source.blocks.flatMap(b=>b.items);
   const get=k=>materialCopyItem(items.find(x=>x.kind===k));
   const text=source=>({...materialText(),source});
   d.blocks[0].items=[text('Отметим положение тела.'),text('Сравним два измерения.'),{...text('Скорость зависит от выбора системы отсчёта.'),kind:'quote'},text('Выберите горизонтальную ось.'),{...text('Покажите шкалу крупным планом.'),kind:'note'},get('image'),get('image'),text('\\(v=s/t\\)'),text('\\(s=vt\\)'),get('graph'),get('graph')];
   d.blocks.push({...materialBlock(),title:'Обсуждение'});await materialAdd(d);materialSession.screen='editor';materialDraw();
  },source);
  const checks=[[0,'text'],[1,'quote'],[3,'note'],[5,'images'],[7,'formulas'],[9,'graphs'],[10,'sections']];
  for(const zoom of [75,100,150]){
   await p.evaluate(z=>{const field=materialControl('editor-zoom');field.value=z;field.dispatchEvent(new Event('change'));},zoom);
   for(const [index,name] of checks){
    const gap=p.locator('.ms-gap').nth(index);await gap.scrollIntoViewIfNeeded();
    const measure=()=>gap.evaluate(n=>{
     const rect=e=>e.getBoundingClientRect(),r=rect(n),b=rect(n.firstElementChild),svg=rect(n.querySelector('svg'));
     const prev=rect(n.previousElementSibling),next=n.nextElementSibling||n.parentElement.nextElementSibling;
     return {top:r.top,scroll:n.closest('.ms-scroll').scrollTop,inside:b.top>=prev.bottom-.5&&b.bottom<=rect(next).top+.5,
      center:Math.abs((b.top+b.bottom-r.top-r.bottom)/2),icon:Math.abs((svg.top+svg.bottom-b.top-b.bottom)/2)+Math.abs((svg.left+svg.right-b.left-b.right)/2)};
    });
    const before=await measure();await gap.locator('summary').hover();const after=await measure();
    assert.ok(after.inside&&after.center<1&&after.icon<1,JSON.stringify({name,zoom,after}));
    assert.equal(before.top,after.top);assert.equal(before.scroll,after.scroll);
    if(zoom===100&&['note','images','graphs'].includes(name))await p.screenshot({path:path.join(out,'insert-'+name+'.png')});
   }
  }
  console.log('21 insertion boundaries passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
