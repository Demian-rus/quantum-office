/* Actual WebView2 + material IPC, hosted Windows only. No installer. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Disposable hosted runner only');
 const phase=process.argv[2],{browser,page:p}=await require('./task1664_cdp.cjs').connectNative('illustrations-'+phase),out='evidence/illustration-library-native';
 await fs.mkdir(out,{recursive:true});
 try{
  await p.waitForFunction(()=>typeof qoIllustrationMount==='function'&&qoNativeDesktop);p.on('dialog',d=>d.accept());
  const read=()=>p.evaluate(async()=>{const docs=await materialStore('snapshot',{scope:'illustrations'});return {docs,studio:await materialStore('snapshot',{scope:'studio'}),bank:(await (await qwBankOpen()).getStatistics()).count};});
  const ready='#qo-illustration-library[data-il-ready=true]';
  if(!await p.locator('#qo-illustration-library').count())await p.locator('.modules [data-target=illustrations]').click();
  await p.locator(ready).waitFor();await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor({state:'detached'});
  if(phase==='create'){
   assert.deepEqual(await read(),{docs:[],studio:[],bank:0});
   await p.locator('[data-il-action=diagram]').click();await p.locator('[data-tool=rect]').click();
   const b=await p.locator('#qw-visual-stage svg').boundingBox();assert.ok(b);
   await p.mouse.move(b.x+b.width*.25,b.y+b.height*.25);await p.mouse.down();await p.mouse.move(b.x+b.width*.6,b.y+b.height*.6,{steps:5});await p.mouse.up();
   assert.equal(await p.locator('#qw-visual-stage [data-qw-object]').count(),1);
   await p.locator('[data-qw-action=visual-apply]').click();await p.locator('[data-il-title]').fill('Нативная схема');await p.locator('[data-il-save]').click();await p.locator('.qo-il-metadata').waitFor({state:'detached'});
   await p.locator('.qo-il-card').waitFor();await p.locator('.qo-il-preview img').waitFor();
   const saved=await read();assert.equal(saved.docs.length,1);assert.equal(saved.docs[0].blocks[0].items[0].model[0].kind,'rect');
   await p.locator('[data-il-card=favorite]').click();await p.locator('[data-il-card=favorite][aria-pressed=true]').waitFor();
   const after=await read();assert.equal(after.docs[0].library.favorite,true);
   const archive=await p.evaluate(async()=>{const raw=await materialMakeArchive(null,'illustrations');return {raw,checked:await qoIllustrationArchive(new File([raw],'native.qmcatalog'))};});
   assert.deepEqual(archive.checked,after.docs);await fs.writeFile(out+'/native.qmcatalog',archive.raw);
   await fs.writeFile(out+'/before.json',JSON.stringify(after));await p.screenshot({path:out+'/catalogue.png'});
  }else{
   const expected=JSON.parse(await fs.readFile(out+'/before.json','utf8'));assert.deepEqual(await read(),expected);
   await p.locator('[data-il-card=preview]').dblclick();await p.locator('#qw-visual-stage [data-qw-object]').waitFor();await p.locator('[data-qw-action=visual-cancel]').click();
   await p.locator('[data-il-card=menu]').click();await p.locator('[data-il-card=delete]').click();await p.locator('.qo-il-card').waitFor({state:'detached'});
   const after=await read();assert.equal(after.docs[0].library.deleted,true);assert.deepEqual(after.docs[0].blocks,expected.docs[0].blocks);assert.equal(after.bank,0);
   await fs.writeFile(out+'/result.json',JSON.stringify({status:'PASS',native:true,restart:true,modelPreserved:true,archiveVerified:true},null,2));
  }
  console.log('PASS actual WebView2 illustration '+phase);
 }finally{await browser.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
