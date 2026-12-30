const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'quantum-office-studio03-math');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await page.goto(url);await page.locator('.global-bar [data-target=studio]').click();await page.locator('[data-ms=list]').waitFor();
  const doc=await page.evaluate(()=>{
   const d=materialNew('script');d.title='Научные обозначения в схеме';
   const item={id:materialId(),kind:'diagram',model:qwValidateDiagram([{kind:'arrow',x:90,y:170,x2:255,y2:115,label:'mgcosα'}]),caption:'Проекция силы тяжести',width:72,align:'center'};
   d.blocks=[{...materialBlock(),title:'Наклонная плоскость',items:[item]}];return materialValidate(d);
  });
  await page.locator('#material-file').setInputFiles({name:'vectors.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const examples=[String.raw`\vec{v}`,String.raw`\vec{a}`,String.raw`\vec{F}_{\text{тр}}`,String.raw`\vec{N}`,String.raw`m\vec{g}`,String.raw`m\vec{g}\cos\alpha`,String.raw`m\vec{g}\sin\alpha`,String.raw`\vec{F}_1+\vec{F}_2`,String.raw`v_{0x}`,String.raw`\omega^2`,String.raw`\Delta x`,String.raw`\varphi`,String.raw`\mu`];
  const rendered=await page.evaluate(sources=>sources.map(source=>qwRichMath(source)),examples);
  assert.ok(rendered.every(markup=>markup.includes('<math ')&&!markup.includes('qw-formula-error')),'all required scientific labels parse and render as MathML');
  assert.equal((rendered[5].match(/<mover/g)||[]).length,1,'m vec g cos alpha has a vector arrow on exactly one symbol');
  assert.equal((rendered[2].match(/<mover/g)||[]).length,1);assert.match(rendered[2],/<msub>/,'friction subscript remains grouped under its vector');
  assert.match(rendered[5],/mathvariant="normal"/,'standard math functions use upright type');
  let figure=page.locator('.ms-diagram-object figure');await figure.waitFor();await figure.dblclick();
  await page.locator('#qw-visual-stage svg').waitFor();await page.locator('.qw-objects-section>summary').click();await page.locator('#qw-visual-properties [data-object-select="0"]').click();
  await page.locator('[data-open-label-equation]').click();
  const formula=page.locator('dialog.qw-equation-editor');await formula.waitFor();
  const input=formula.locator('[data-eq-build] input').first();
  await input.evaluate(el=>{el.focus();el.setSelectionRange(1,2);});
  await formula.locator('[data-eq-tool=vec]').click();
  await formula.locator('[data-eq-build] [data-node=vec]').waitFor();
  const remainder=formula.locator('[data-eq-build] input').last();
  await remainder.evaluate(el=>{el.focus();el.setSelectionRange(0,3);});
  await formula.locator('[data-eq-symbol]').last().selectOption('cos');
  await formula.locator('[data-eq-apply]').click();
  const labelField=page.locator('#qw-object-label');await labelField.waitFor();
  const label=await labelField.inputValue(),source=label.slice(2,-2);
  assert.equal(source,String.raw`m\vec{g}\mathrm{cos}α`,'the visual editor wraps only the selected g and inserts cos as a function');
  const math=page.locator('#qw-visual-stage [data-qw-science-math]');await math.waitFor();
  assert.equal(await math.getAttribute('data-qw-science-math'),source);
  assert.equal(await math.getAttribute('data-qw-font'),'3');
  assert.equal(await math.locator('text').count(),0,'STIX label is portable');
  assert.ok(await math.locator('path').count()>5);
  assert.equal(await page.locator('#qw-visual-stage [data-qw-math-rule]').count(),1,'one vector mark belongs to g');
  await page.screenshot({path:path.join(out,'scientific-label-editor.png')});

  await page.locator('[data-open-label-equation]').click();await page.locator('dialog.qw-equation-editor [data-node=vec]').waitFor();
  await page.locator('dialog.qw-equation-editor [data-eq-cancel]').click();
  assert.equal(await page.locator('#qw-object-label').inputValue(),label,'cancelling formula edits preserves the committed label');
  await page.locator('[data-qw-action=visual-apply]').click();
  await page.locator('.ms-diagram-object figure [data-qw-science-math]').waitFor();
  figure=page.locator('.ms-diagram-object figure');await figure.click();await page.locator('[data-science=export]').waitFor();

  page.on('download',download=>{});
  await page.locator('.ms-export-controls select').selectOption('svg');
  const [svgFile]=await Promise.all([page.waitForEvent('download'),page.locator('[data-science=export]').click()]);
  const svg=fs.readFileSync(await svgFile.path(),'utf8');
  assert.match(svg,/data-qw-science-math="m\\vec\{g\}\\mathrm\{cos\}α"/);
  assert.equal((svg.match(/data-qw-math-rule/g)||[]).length,1);
  await page.locator('.ms-export-controls select').selectOption('png');
  const [pngFile]=await Promise.all([page.waitForEvent('download'),page.locator('[data-science=export]').click()]);
  const png=fs.readFileSync(await pngFile.path());assert.equal(png.readUInt32BE(),0x89504e47);assert.ok(png.length>1500);

  await page.evaluate(()=>{
   const observer=new MutationObserver(records=>records.flatMap(record=>[...record.addedNodes]).forEach(node=>{
    if(node instanceof HTMLIFrameElement&&node.classList.contains('ms-print-frame'))node.contentWindow.print=()=>{};
   }));observer.observe(document.body,{childList:true,subtree:true});
  });
  await page.locator('.ms-export summary').click();await page.locator('[data-ms=print]').click();
  const printFrame=page.locator('.ms-print-frame');await printFrame.waitFor();
  await printFrame.contentFrame().locator('figure.ms-scientific svg [data-qw-math-rule]').waitFor();
  const printHtml=await printFrame.evaluate(frame=>'<!doctype html>'+frame.contentDocument.documentElement.outerHTML);
  assert.match(printHtml,/data-qw-science-math="m\\vec\{g\}\\mathrm\{cos\}α"/);
  const pdfPage=await browser.newPage({offline:true});await pdfPage.setContent(printHtml);await pdfPage.evaluate(()=>document.fonts.ready);
  const pdfPath=path.join(out,'scientific-label.pdf');await pdfPage.pdf({path:pdfPath,format:'A4',printBackground:true});
  const pdf=fs.readFileSync(pdfPath);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert.ok(pdf.length>3000);await pdfPage.close();

  await page.evaluate(()=>materialFlush());
  const saved=await page.evaluate(()=>structuredClone(materialSession.doc));
  const [qmaterial]=await Promise.all([page.waitForEvent('download'),page.locator('[data-ms=export]').first().click()]);
  await qmaterial.saveAs(path.join(out,'scientific-label.qmaterial'));
  const roundtrip=JSON.parse(fs.readFileSync(path.join(out,'scientific-label.qmaterial'),'utf8'));
  assert.deepEqual(roundtrip,saved);assert.equal(roundtrip.blocks[0].items[0].model[0].label,label);

  await page.reload();await page.locator('.ms-diagram-object figure [data-qw-math-rule]').waitFor();
  assert.equal(await page.locator('.ms-diagram-object figure [data-qw-science-math]').getAttribute('data-qw-science-math'),source);
  assert.deepEqual(errors,[]);
  console.log('PASS visual formula editing, selected-symbol vector mark, cancel/reopen, SVG/PNG export, QMATERIAL and reload');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
