const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks');await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true,colorScheme:'light',acceptDownloads:true}),errors=[];
  p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await p.locator('.global-bar [data-target=studio]').click();
  const ms=k=>p.locator('[data-ms="'+k+'"]'),insert=async k=>{await ms('insert-kind').selectOption(k);await ms('insert').click();};
  const load=async d=>{await p.locator('#material-file').setInputFiles({name:d.type+'.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(t=>materialSession.doc?.title===t,d.title);};
  const [lecture,mini]=await p.evaluate(()=>{
   const lec=materialNew('lecture');lec.title='Фотоэффект';lec.tags=['Квантовая физика','Фотоны'];
   const section=(title,source)=>({...materialBlock(),title,items:[{...materialText(),source}]});
   lec.blocks=[section('Энергия одного фотона','Свет передаёт энергию веществу отдельными квантами. При внешнем фотоэффекте электрон покидает поверхность металла. На выход из металла требуется работа выхода A; оставшаяся энергия переходит в кинетическую энергию электрона.\n\n$$\nh\\nu=A+\\frac{mv_{max}^{2}}{2}\n$$\n\nПри заданной частоте максимальная кинетическая энергия определяется энергией одного фотона. Если увеличить интенсивность выше порога, возрастёт число фотоэлектронов, пока их сбор не ограничен установкой.'),
    section('Красная граница и график','При пороговой частоте кинетическая энергия стремится к нулю. Для поверхности с работой выхода 2,07 эВ пороговая частота приблизительно равна 5,0·10¹⁴ Гц. Ниже неё однофотонная эмиссия с этой поверхности невозможна.\n\n$$\n\\nu_{0}=\\frac{A}{h}\n$$\n\nНа графике частота выражена в единицах 10¹⁴ Гц, энергия — в электронвольтах. Наклон прямой соответствует постоянной Планка при учёте масштаба осей.'),
    section('Что измеряет опыт','Свет падает на фотокатод. Электроны движутся в вакууме в сторону коллектора. Тормозящее напряжение измеряют при обратной полярности: при достаточном напряжении даже самые быстрые электроны перестают достигать коллектора.\n\n$$\neU_{stop}=E_{max}\n$$\n\nНапример, при частоте 7,0·10¹⁴ Гц энергия фотона около 2,90 эВ. После вычитания работы выхода получается 0,83 эВ. Модуль задерживающего напряжения — около 0,83 В.')];
   const g=qwGraphDefault();Object.assign(g,{xmax:10,ymax:2,step:1,xlabel:'ν, 10¹⁴ Гц',ylabel:'E, эВ',smooth:false,points:[{x:5,y:0,label:''},{x:7,y:.83,label:''},{x:9,y:1.65,label:''}]});
   lec.blocks[1].items.push({id:materialId(),kind:'graph',model:qwValidateGraph(g)});
   const primitive=(kind,x,y,x2,y2,label='')=>({kind,x,y,x2,y2,label,id:materialId()});
   lec.blocks[2].items.push({id:materialId(),kind:'diagram',model:qwValidateDiagram([
    primitive('line',140,130,140,245),primitive('line',385,130,385,245),primitive('arrow',70,55,140,148),
    primitive('arrow',157,188,350,188),primitive('text',65,45,65,45,'свет'),primitive('text',100,275,100,275,'фотокатод'),
    primitive('text',339,275,339,275,'коллектор'),primitive('text',218,168,218,168,'электрон')
   ])});
   const short=materialNew('mini');short.title='Откуда берётся формула кинетической энергии';
   short.blocks=[section('Работа при разгоне','Когда постоянная результирующая сила действует вдоль движения, её работа равна произведению силы на перемещение. По второму закону Ньютона сила равна произведению массы на ускорение.\n\n$$\nW=Fs=mas\n$$'),
    section('Исключаем ускорение','Для прямолинейного равноускоренного движения связываем скорости и пройденный путь. Подставляя это равенство в выражение работы, получаем разность двух величин, зависящих только от массы и скорости.\n\n$$\nv^{2}-v_{0}^{2}=2as\n$$\n\n$$\nW=\\frac{mv^{2}}{2}-\\frac{mv_{0}^{2}}{2}\n$$\n\nЭту величину называют кинетической энергией. При удвоении скорости одного и того же тела она увеличивается в четыре раза. Для тела массой 2 кг при разгоне от 1 до 3 м/с изменение энергии равно 8 Дж.')];
   return [lec,short];
  });
  await load(mini);assert.ok(await p.locator('[data-ms=body] math').count()>=3);
  await fs.writeFile(path.join(out,'mini.qmaterial'),JSON.stringify(mini,null,2));
  await load(lecture);
  const body=ms('body'),graph=body.locator('.ms-graph-object'),diagram=body.locator('.ms-diagram-object');
  await body.locator('math').first().waitFor();await p.screenshot({path:path.join(out,'lecture.png')});
  const prior=await p.evaluate(()=>JSON.stringify(qwDoc));
  await graph.locator('figure').click();const props=ms('object-properties');await props.locator('[data-science=edit]').click();
  const field=p.locator('[data-graph-field=xmax]');await field.fill('11');await field.dispatchEvent('change');
  assert.equal(await p.locator('#material-studio #qw-visual-stage svg').count(),1);
  const actions=p.locator('.qw-visual-actions');
  assert.ok(await actions.evaluate(el=>[...el.children].every(b=>b.getBoundingClientRect().right<=el.getBoundingClientRect().right+1&&b.scrollWidth<=b.clientWidth+1)));
  await p.screenshot({path:path.join(out,'science.png')});await p.locator('[data-qw-action=visual-apply]').click();
  const savedGraph=await p.evaluate(()=>materialSession.doc.blocks[1].items[1]);assert.equal(savedGraph.model.xmax,11);
  await diagram.locator('figure').click();await props.locator('[data-science=edit]').click();await p.locator('[data-object-select="4"]').click();
  await p.locator('#qw-object-label').fill('падающий свет');await p.locator('#qw-object-label').dispatchEvent('change');
  await p.locator('[data-qw-action=visual-apply]').click();
  assert.deepEqual(await p.evaluate(()=>materialSession.doc.blocks[1].items[1]),savedGraph);
  assert.equal(await p.evaluate(()=>JSON.stringify(qwDoc)),prior);
  for(const [obj,format,name] of [[graph,'svg','photoeffect.svg'],[diagram,'png','opaque.png'],[diagram,'transparent','photoeffect.png']]){
   await obj.locator('figure').click();await props.locator('select').selectOption(format);const event=p.waitForEvent('download');await props.locator('[data-science=export]').click();await(await event).saveAs(path.join(out,name));
  }
  const svg=await fs.readFile(path.join(out,'photoeffect.svg'),'utf8');assert.match(svg,/<svg/);assert.doesNotMatch(svg,/data-qw-(?:element|object)=/);
  const opaque=await fs.readFile(path.join(out,'opaque.png'));
  assert.deepEqual(await p.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas'),g=c.getContext('2d');g.drawImage(img,0,0);return [...g.getImageData(0,0,1,1).data];},opaque.toString('base64')),[255,255,255,255]);
  const png=await fs.readFile(path.join(out,'photoeffect.png'));assert.equal(png.readUInt32BE(16),1040);
  assert.deepEqual(await p.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas'),g=c.getContext('2d');g.drawImage(img,0,0);return [...g.getImageData(0,0,1,1).data];},png.toString('base64')),[0,0,0,0]);
  await p.evaluate(()=>materialFlush());const final=await p.evaluate(()=>structuredClone(materialSession.doc));
  await fs.writeFile(path.join(out,'lecture.qmaterial'),JSON.stringify(final,null,2));
  await p.reload();await p.locator('.global-bar [data-target=studio]').click();await p.locator('.ms-graph-object').waitFor();
  assert.deepEqual(await p.evaluate(()=>materialSession.doc),final);
  await ms('new').click();await ms('create').click();await p.locator('[data-ms-text]').first().fill('Проверка инструментов.');
  const el=p.locator('[data-ms-text]').first();await el.focus();await el.press('Control+End');await insert('formula');
  await p.locator('[data-eq-code] summary').click();await p.locator('[data-eq-code] textarea').fill('E=mc^{2}');await p.locator('[data-eq-apply]').click();await el.locator('math').waitFor();
  await el.locator('[data-qw-live-atom]').dblclick();await p.locator('[data-eq-code] summary').click();await p.locator('[data-eq-code] textarea').fill('W=Fs');await p.locator('[data-eq-apply]').click();
  await insert('table');await el.locator('td').first().fill('Масса');await insert('callout');await el.locator('[data-qw-callout]').waitFor();
  await insert('graph');await p.locator('[data-qw-action=visual-apply]').click();
  await p.waitForFunction(()=>document.activeElement?.closest('.ms-graph-object + .ms-gap + .ms-text-object'));
  await p.keyboard.insertText('После графика.');await insert('diagram');await p.locator('#qw-diagram-preset').selectOption('movable');await p.locator('[data-qw-action=visual-apply]').click();
  await p.waitForFunction(()=>document.activeElement?.closest('.ms-diagram-object + .ms-gap + .ms-text-object'));
  await p.keyboard.insertText('После схемы.');assert.match(await body.innerText(),/После схемы/);
  assert.equal(await body.locator('.ms-scientific').count(),2);assert.deepEqual(errors,[]);
  console.log('PASS lecture and mini, shared graph and diagram editors, independent models, QWORK unchanged, SVG, transparent PNG, reopen, formula editing, table and definition');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
