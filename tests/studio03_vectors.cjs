const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'qo-science-input');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await page.goto(url);await page.locator('.global-bar [data-target=studio]').click();await page.locator('[data-ms=list]').waitFor();
  const doc=await page.evaluate(()=>{
   const d=materialNew('script');d.title='Угол и сетка';d.blocks=[{...materialBlock(),title:'Геометрия',items:[
    {id:materialId(),kind:'diagram',model:qwValidateDiagram([]),caption:'Рабочая схема',width:58,align:'center'}
   ]}];return materialValidate(d);
  });
  await page.locator('#material-file').setInputFiles({name:'geometry.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const figure=page.locator('.ms-diagram-object figure');await figure.waitFor();await figure.dblclick();
  const stage=page.locator('#qw-visual-stage svg');await stage.waitFor();
  const clickAt=async(x,y)=>{const p=await stage.evaluate((svg,pt)=>{const q=new DOMPoint(pt.x,pt.y).matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};},{x,y});await page.mouse.click(p.x,p.y);};
  const loc=s=>page.locator(s),click=s=>loc(s).click(),key=k=>page.keyboard.press(k);
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const field=loc('[data-new-caption]'),count=()=>stage.locator('[data-qw-object]').count();
  async function begin(x,y){
   await click('[data-tool=text]');await clickAt(x,y);await field.waitFor();
   assert.ok(await field.evaluate(e=>document.activeElement===e));
  }
  async function add(x,y,t,k){
   await begin(x,y);
   if(k){
    await click('#qw-caption-dialog [data-formula]');
    await click('[data-eq-tool='+k+']');await page.keyboard.insertText(t);
    if(k==='frac'){await key('Tab');await page.keyboard.insertText('t');}
    await click('[data-eq-apply]');
   }else await field.fill(t);
   await click('#qw-caption-dialog [data-add]');await field.waitFor({state:'detached'});
  }
  const type=v=>page.keyboard.insertText(v),apply=()=>click('[data-eq-apply]');
  const names=['v','a','F','g','r','p','E','B','u','ω','AB'];
  for(const [i,t] of names.entries())await add(60+i%6*70,60+Math.floor(i/6)*80,t,'vec');
  await begin(420,140);await click('#qw-caption-dialog [data-formula]');
  await click('[data-eq-tool=sub]');await click('[data-eq-tool=vec]');await type('F');
  await loc('[data-node=sub] > .qw-eq-slot').last().locator('input').click();
  await click('[data-eq-tool=upright]');await type('тр');await apply();await click('#qw-caption-dialog [data-add]');
  await click('[data-tool=arrow]');const xy=async(x,y)=>stage.evaluate((s,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());return [q.x,q.y];},[x,y]);
  await page.mouse.move(...await xy(100,240));await page.mouse.down();await page.mouse.move(...await xy(380,240),{steps:8});await page.mouse.up();
  await click('[data-open-label-equation]');await type('m');await click('[data-eq-tool=vec]');await type('g');
  const end=loc('[data-eq-build] > .qw-eq-slot > input').last();await end.click();
  await loc('[data-eq-symbol]').last().selectOption('cos');await type('α');await apply();
  await click('[data-open-label-equation]');assert.equal(await loc('[data-node=vec] input').inputValue(),'g');await apply();
  await click('[data-qw-action=visual-apply]');await page.evaluate(()=>materialFlush());await page.reload();await figure.waitFor();
  const math=figure.locator('[data-qw-science-math]');
  assert.equal(await math.count(),13);
  const {QW_STIX_GLYPHS}=await import('../src/core/ink/stix-glyphs.js');
  const expected=['im','ig','c','o','s','iα'].map(key=>QW_STIX_GLYPHS[key][3]);
  const widths=await math.evaluateAll((nodes,expected)=>nodes.map((n,i)=>{
   // The new labels are outlines. Measure their transformed ink in the arrow's coordinate system.
   if(n.dataset.qwFont!=='3'||n.querySelector('text'))throw Error('missing STIX outlines '+i);
   const path=n.querySelector('[data-qw-math-rule]').getBBox();
   const chars=[...n.querySelectorAll('path:not([data-qw-math-rule])')],letters=i===12?[chars[1]]:i===11?[chars[0]]:chars;
   const boxes=letters.map(t=>{
    const b=t.getBBox(),m=n.getCTM().inverse().multiply(t.getCTM());
    const p=new DOMPoint(b.x,b.y).matrixTransform(m),q=new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m);
    return {x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),width:Math.abs(q.x-p.x),height:Math.abs(q.y-p.y)};
   });
   const left=Math.min(...boxes.map(b=>b.x)),right=Math.max(...boxes.map(b=>b.x+b.width));
   if(Math.abs(path.x+path.width/2-(left+right)/2)>2||path.y>=Math.min(...boxes.map(b=>b.y+b.height/2)))throw Error('arrow placement '+i);
   if(i===12&&(chars.length!==expected.length||chars.some((t,j)=>t.getAttribute('d')!==expected[j])))throw Error('function style');
   return path.width;
  }),expected);
  assert.ok(widths[10]>widths[0]*1.5);
  assert.match(await math.last().getAttribute('data-qw-science-math'),/m\\vec\{g\}\\mathrm\{cos\}α/);
  for(const fmt of ['svg','png']){
   const dl=page.waitForEvent('download');await page.evaluate(fmt=>materialScienceExport(materialSession.doc.blocks[0].items[0],fmt),fmt);
   await (await dl).saveAs(path.join(out,'vectors.'+fmt));
  }
  assert.deepEqual(errors,[]);console.log('PASS vectors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
