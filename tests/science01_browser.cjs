const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const out = path.resolve('evidence/science-01');
const fixture = path.resolve('evidence/studio-03/energy.qmaterial');
const app = pathToFileURL(path.resolve('Quantum-Office.html')).href;
const object = (kind,x,y,x2,y2,label='',extra={}) => ({kind,x,y,x2,y2,label,...extra});
const supports = [object('ground',65,75,220,75),object('ground',350,35,350,125),
  object('ground',65,220,240,157),object('ground',410,240,292,240,'',{rotation:32})];
const mechanics = [object('ground',70,220,450,220),object('block',160,150,260,220,'m'),
  object('rope',260,185,350,185),object('forceVector',350,185,420,185,'F')];
const circuit = [object('capacitor',95,90,220,150,'C',{id:'cap'}),object('inductor',270,90,415,150,'L',{id:'coil'}),
  object('wireOrth',220,120,270,120,'',{links:{start:{id:'cap',port:'R'},end:{id:'coil',port:'L'}}}),
  object('line',415,120,415,210),object('line',415,210,95,210),object('line',95,210,95,120)];
const optics = [object('opticalAxis',44,160,474,160),object('focusMark',164,152,176,168,'F'),
  object('focusMark',344,152,356,168,'F′'),object('convergingLens',246,60,274,260),
  object('arrow',50,105,260,105),object('arrow',260,105,440,215)];
const probeKinds = ['ground','arrow','line','resistor','rect','block'];
const near = (a,b,tolerance=.02) => assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b);
const wrap = a => ((a+180)%360+360)%360-180;

async function drag(page,from,to) {
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:6});
  await page.mouse.up();
}
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1540,height:960}});
    page.setDefaultTimeout(5500);
    page.on('dialog',d=>d.accept());
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const loc=s=>page.locator(s);
    const action=k=>loc('[data-qw-action="'+k+'"]');
    const stage=loc('#qw-visual-stage svg');
    const screen=(x,y)=>stage.evaluate((svg,p)=>{
      const s=new DOMPoint(p.x,p.y).matrixTransform(svg.getScreenCTM());return {x:s.x,y:s.y};
    },{x,y});
    const tool=k=>loc('#qw-visual-tools [data-tool="'+k+'"]').click();
    const select=async i=>{
      if(await loc('.qw-objects-section').getAttribute('open')===null)await loc('.qw-objects-section summary').click();
      await loc('[data-object-select="'+i+'"]').click();
    };
    const apply=()=>action('visual-apply').click();
    const field=async(name,value)=>{
      const input=loc('[data-diagram-field="'+name+'"]');await input.fill(String(value));await input.press('Tab');
    };
    const studio=()=>loc('.global-bar [data-target=studio]').click();
    await page.goto(app);
    await studio();
    await loc('#material-file').setInputFiles(fixture);
    await loc('.ms-diagram-object figure').first().waitFor();
    assert.deepEqual(await page.evaluate(()=>materialSession.doc),JSON.parse(fs.readFileSync(fixture)));
    const doc=await page.evaluate(({supports,mechanics,circuit,optics})=>{
      const doc=materialNew('lecture');
      doc.title='Школьные схемы';
      const figure=(model,caption)=>({id:materialId(),kind:'diagram',model:qwValidateDiagram(model),width:58,align:'center',caption});
      doc.blocks=[{...materialBlock(),title:'Механика, электричество и оптика',items:[
        figure(supports,'Опоры. Штриховка показывает сторону основания.'),
        figure(mechanics,'Брусок на горизонтальной опоре. К свободному концу нити приложена сила F.'),
        figure(circuit,'Колебательный контур. Конденсатор C разряжается через катушку L.'),
        figure(optics,'Тонкая собирающая линза. Луч, параллельный главной оси, проходит через задний фокус F′.')
      ]}];
      return doc;
    },{supports,mechanics,circuit,optics});
    const input=async(doc)=>loc('#material-file').setInputFiles({name:'school.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
    await input(doc);
    const figures=loc('.ms-diagram-object figure');
    await figures.nth(3).waitFor();
    await figures.first().click();
    for(const format of ['svg','png']){
      await loc('.ms-export-controls select').selectOption(format);
      const dl=page.waitForEvent('download');await loc('[data-science=export]').click();
      await (await dl).saveAs(path.join(out,'supports.'+format));
    }
    await figures.nth(2).dblclick();
    await select(0);await loc('#qw-visual-tools [data-tool=inductor]').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(out,'circuit-editor.png')});
    await apply();
    await figures.nth(3).dblclick();await select(3);
    await loc('#qw-visual-tools [data-tool=focusMark]').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(out,'optics-editor.png')});
    await apply();
    await page.evaluate(()=>materialFlush());
    const exported=page.waitForEvent('download');await loc('[data-ms=export]').first().click();
    await (await exported).saveAs(path.join(out,'school.qmaterial'));
    const saved=JSON.parse(fs.readFileSync(path.join(out,'school.qmaterial')));
    assert.deepEqual(saved.blocks,doc.blocks);
    await page.reload();await loc('[data-ms=to-catalog]').click();await loc('[data-material-id="'+doc.id+'"]').click();
    await figures.nth(3).waitFor();assert.deepEqual(await page.evaluate(()=>materialSession.doc),saved);
    // Capture the same prepared frame that the Studio print command hands to the browser.
    await page.evaluate(()=>{window.qwPrintPreparedFrame=frame=>{window.printPayload=frame.contentDocument.documentElement.outerHTML;frame.remove();};});
    await loc('.ms-export summary').click();await loc('[data-ms=print]').click();await page.waitForFunction(()=>window.printPayload);
    const paper=await browser.newPage({offline:true});
    await paper.setContent('<!doctype html>'+await page.evaluate(()=>window.printPayload));await paper.evaluate(()=>document.fonts.ready);
    assert.equal(await paper.locator('figure svg').count(),4);
    await paper.pdf({path:path.join(out,'school.pdf'),format:'A4',preferCSSPageSize:true,printBackground:true});
    await paper.close();
    console.log('PASS legacy Studio material, native Studio export commands, school document and reopen');
    if(process.argv.includes('--demo-only'))return;

    const probe=await page.evaluate(kinds=>{
      const doc=materialNew('lecture');
      doc.title='Проверка поворота';
      doc.blocks=[{...materialBlock(),items:[{id:materialId(),kind:'diagram',width:70,align:'center',caption:'',
        model:qwValidateDiagram(kinds.map(kind=>({kind,x:190,y:130,x2:310,y2:180,label:''})))}]}];
      return doc;
    },probeKinds);
    await input(probe);await figures.first().dblclick();await loc('#qw-snap-geometry').uncheck();
    for(const [i,kind] of probeKinds.entries()){
      await select(i);
      const handle=stage.locator('[data-rotation-handle]');
      const start=await handle.boundingBox();const center=await screen(250,155);
      const axis=i<3?Math.atan2(50,120)*180/Math.PI:0;
      const direction=[90,180,270,0,90,180][i];
      const move=async degrees=>{
        const radians=(degrees-90)*Math.PI/180;
        await page.mouse.move(center.x+100*Math.cos(radians),center.y+100*Math.sin(radians));
      };
      await page.mouse.move(start.x+start.width/2,start.y+start.height/2);await page.mouse.down();
      await move(30);await page.keyboard.down('Shift');await move(direction-axis+5);
      await page.mouse.up();await page.keyboard.up('Shift');
      const rotation=()=>loc('#qw-block-rotation').inputValue().then(Number);
      near(wrap(await rotation()+axis-direction),0);
      if(i===0)await page.screenshot({path:path.join(out,'shift-rotation.png')});
      await loc('#qw-visual-undo').click();await select(i);near(await rotation(),0);
      await loc('#qw-visual-redo').click();await select(i);near(wrap(await rotation()+axis-direction),0);
      if(kind==='ground'){
        const h=await handle.boundingBox();await page.mouse.move(h.x+h.width/2,h.y+h.height/2);await page.mouse.down();
        await move(31);await page.mouse.up();
        near(wrap(await rotation()+axis-direction),31,1);
      }
    }
    await apply();
    const rotated=await page.evaluate(()=>materialSession.doc.blocks[0].items[0].model);
    for(const item of rotated) assert.deepEqual([item.x,item.y,item.x2,item.y2],[190,130,310,180]);
    console.log('PASS cardinal orientation in six object families, one-step undo/redo, fixed centres, free rotation');

    // The Studio insertion control starts the same editor with a new object.
    const gap=loc('.ms-diagram-object + .ms-gap').last();
    await gap.locator('summary').click();await gap.locator('[data-insert-here=diagram]').click();
    await tool('mirror');await drag(page,await screen(210,80),await screen(210,190));await apply();
    await page.evaluate(()=>materialFlush());
    assert.equal(await page.evaluate(()=>materialSession.doc.blocks[0].items.at(-1).model.at(-1).kind),'mirror');

    await page.evaluate(()=>route('work'));
    await loc('[data-qw-action=quick-add][data-type=diagram]').click();
    await loc('[data-bank-live-figure] figure').click();await loc('[data-ill-action=edit]').click();
    await loc('#qw-snap-geometry').uncheck();
    const startCount=await stage.locator('[data-qw-object]').count();
    const additions=['capacitor','inductor','mirror','convergingLens','opticalAxis','focusMark','freeRight','coordinateAxes'];
    for(const [i,kind] of additions.entries()){
      await tool(kind);
      const x=45+(i%4)*120,y=50+Math.floor(i/4)*125;
      await drag(page,await screen(x,y),await screen(x+75,y+50));
      assert.equal(await stage.locator('[data-qw-object]').count(),startCount+i+1,kind);
    }
    await select(startCount+7);
    const beforeX=Number(await loc('[data-diagram-field=x]').inputValue());
    const x2=Number(await loc('[data-diagram-field=x2]').inputValue());
    await field('x2',x2+12);
    const y=Number(await loc('[data-diagram-field=y]').inputValue()),y2=Number(await loc('[data-diagram-field=y2]').inputValue());
    const grab=await screen(beforeX+10,(y+y2)/2);
    await drag(page,grab,{x:grab.x+15,y:grab.y+10});
    assert.ok(Number(await loc('[data-diagram-field=x]').inputValue())>beforeX);
    await loc('#qw-object-label').fill('O');await loc('#qw-object-label').press('Tab');
    await apply();await loc('[data-bank-live-figure] figure').last().click();await loc('[data-ill-action=edit]').click();await stage.waitFor();
    await select(startCount+7);assert.equal(await loc('#qw-object-label').inputValue(),'O');
    assert.ok(Number(await loc('[data-diagram-field=x2]').inputValue())>x2+12);
    await apply();
    console.log('PASS Studio insertion, task constructor, eight insertions, selection, movement, resize, label and reopen');

    const id=await page.evaluate(async()=>{
      const bank=await qwBankOpen(),task=qwTask('diagram');
      task.prompt='Покажите на рисунке положение бруска на опоре.';task.figure='diagram';task.diagram=qwPhysicsPreset('surface');
      return (await bank.createTask({id:'science01-legacy',subject:'physics',exam:'ege',grade:'11',task})).id;
    });
    await page.evaluate(()=>route('bank'));
    await loc('[data-bank-edit="'+id+'"]').first().click();
    await loc('[data-bank-live-figure] figure').last().click();await loc('[data-ill-action=edit]').click();await stage.waitFor();
    const oldCount=await stage.locator('[data-qw-object]').count();
    await tool('freeRight');await drag(page,await screen(200,190),await screen(222,212));await apply();
    await action('bank-edit-save').click();await loc('[data-bank-edit="'+id+'"]').waitFor();
    await page.reload();await page.evaluate(()=>route('bank'));
    const row=await page.evaluate(async id=>(await qwBankOpen()).getTask(id),id);
    assert.equal(row.task.diagram.length,oldCount+1);assert.equal(row.task.diagram.at(-1).kind,'rightAngleMark');
    assert.deepEqual(row.task.diagram.slice(0,-1),await page.evaluate(()=>qwValidateDiagram(qwPhysicsPreset('surface'))));
    assert.deepEqual(errors,[]);
    console.log('PASS legacy bank figure, insertion, retained geometry and IndexedDB reopen');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
