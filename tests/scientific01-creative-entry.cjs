/* Run after a default production build: node tests/scientific01-creative-entry.cjs [path/to/Quantum-Office.html].
 * Does not touch the installed Office, its documents, or any persistent browser profile. */
'use strict';
const qaField=require('./di05-appearance-field.cjs');

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const portable=path.resolve(process.argv[2]||'Quantum-Office.html'),base=path.dirname(portable);
 for(const entry of [portable,path.join(base,'dist/index.html'),path.join(base,'dist-native/index.html')]){
  const tag=fs.readFileSync(entry,'utf8').match(/<html\b[^>]*>/i)?.[0]||'';
  assert.match(tag,/\bdata-qo-home-direction="creative"/,entry+': default Creative');
  assert.doesNotMatch(tag,/\bdata-qo-art-direction=/,entry+': no design experiment');
 }
 const browser=await chromium.launch({headless:true,...(process.env.QO_CHROME_BIN?{executablePath:process.env.QO_CHROME_BIN}:{})});
 try{
  const ctx=await browser.newContext({viewport:{width:1366,height:768},colorScheme:'light'}),p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  const home=p.locator('main.d06-home'),appearance=p.locator('.qo-theme-toggle');
  await p.goto(pathToFileURL(portable).href);await home.waitFor();
  assert.equal(await home.count(),1);
  // A real custom theme must survive a cold page load and remain in effect on the new home.
  await appearance.click();await (await qaField(p.locator('#qa-choice'))).selectOption('mineral');
  await (await qaField(p.locator('#qa-role'))).selectOption('accent');await (await qaField(p.locator('#qa-color'))).fill('rgb(41, 90, 130)');
  await (await qaField(p.locator('#qa-name'))).fill('Scientific workspace');await p.locator('[data-qa=new]').click();
  await (await qaField(p.locator('#qa-density'))).selectOption('comfortable');await (await qaField(p.locator('#qa-scale'))).selectOption('115');
  const custom=await p.locator('#qa-choice').inputValue();assert.notEqual(custom,'mineral');
  await p.keyboard.press('Escape');await p.reload();await home.waitFor();
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--qo-accent').trim().toUpperCase()),'#295A82');
  await appearance.click();assert.equal(await p.locator('#qa-choice').inputValue(),custom);
  assert.equal(await p.locator('#qa-density').inputValue(),'comfortable');assert.equal(await p.locator('#qa-scale').inputValue(),'115');
  await p.keyboard.press('Escape');assert.deepEqual(errors,[]);await ctx.close();
  console.log('PASS: default Creative in offline/browser/native entries; real offline launch; custom Appearance accent, density and 115% type scale persist on reload.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
