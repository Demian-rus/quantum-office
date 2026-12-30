/* Reuse the read-only, real-browser scientific regression assertions from their owning stages.
   node tests/di02-science-regression.cjs <normal.html> <output> 1366x768|2047x746 [physics|atlas|graph|ink|stereo]
   The adapter changes only launch, initial viewport and evidence parameters, never expectations or actions. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const [file,out,v,kind]=process.argv.slice(2),[width,height]=v.split('x').map(Number),fixture={
 physics:'global-ui01-physics.cjs',atlas:'global-ui01-atlas.cjs',ink:'scientific01_ink_packaged.cjs',
 graph:'scientific03_graph_browser.cjs',export:'science-ink-layout-export.cjs',stereo:'scientific04_stereo_browser.cjs'}[kind];
assert(fixture&&[1366,2047].includes(width));const source=path.join(__dirname,fixture);
process.env.QX_FILE_ORIGIN='1';process.env.QO_TEST_HTML=path.resolve(file);process.env.QO_PHYSICS_OUT=path.resolve(out);
const edge=process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';process.env.QO_TEST_CHROMIUM=edge;process.env.QO_BROWSER=edge;
fs.mkdirSync(out,{recursive:true});process.argv=[process.execPath,source,path.resolve(file),path.resolve(out)];
const original=fs.readFileSync(source,'utf8'),re=/viewport:\{width:\d+,height:\d+\}/g;assert.equal((original.match(re)||[]).length,1,'unexpected viewport declaration: '+fixture);
let runner=original.replace(re,'viewport:{width:'+width+',height:'+height+'}').replace('chromium.launch()','chromium.launch({headless:true,executablePath:process.env.QO_BROWSER})');
if(kind==='physics')runner=runner.replace('p.setViewportSize({width:1366,height:768})','p.setViewportSize({width:'+width+',height:'+height+'})');
if(kind==='physics')runner=runner.replace("const photo=['flight04','interference04','rc04'].includes(key)","const photo=true"); // Capture every tested model, not just the original three examples.
if(kind==='ink'){
 const shot=name=>"await page.screenshot({path:require('node:path').join("+JSON.stringify(path.resolve(out))+",'"+name+".png')});";
 for(const [after,name] of [["await ink.locator('#pro-stabilization').selectOption('2');",'01-empty-pen'],["await draw([[44,150],[54,150]]);",'02-two-strokes'],["assert.equal((await ink.locator('#selection-count').textContent()).trim(),'Выбрано: 1');",'03-lasso'],["await draw([[86,69],[86,100]]);",'04-eraser'],["assert.equal(await persisted(),saved);",'05-cold-reopen']]){
 if(!runner.includes(after))throw Error('Missing capture point: '+name);runner=runner.replace(after,after+shot(name));}
}
if(kind==='export'){/* All assets are served by the supplied local artifact. */ runner=runner.replace('browser.newContext({viewport:', 'browser.newContext({offline:true,viewport:');}
if(kind==='graph'){
 // The quick Graph entry now opens its formula controls. Open if closed, never close the target.
 runner=runner.replaceAll("await pnl.locator('> summary').click();","if(!await pnl.evaluate(el=>el.open))await pnl.locator('> summary').click();");
}
const mod=new Module(source,module);mod.filename=source;mod.paths=Module._nodeModulePaths(__dirname);mod._compile(runner,source);
