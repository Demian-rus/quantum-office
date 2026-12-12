// Exercise the packaged frontend against native storage without launching the installed application.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'qo-ux-sqlite-'));
 const target=path.join(root,'src-tauri/target'),arch='x86_64-pc-windows-msvc';
 const output=path.join(root,'evidence/product-ux-01');
 const exe=path.join(target,arch,'debug','qo-ux-storage.exe');
 const native=path.join(root,'src-tauri'),files=['bank.rs','drafts.rs','schema.sql'];
 let browser;
 try{
  for(const name of files)fs.copyFileSync(path.join(native,'src',name),path.join(temp,name));
  fs.copyFileSync(path.join(__dirname,'product_ux01_sqlite.rs'),path.join(temp,'main.rs'));
  fs.copyFileSync(path.join(native,'Cargo.lock'),path.join(temp,'Cargo.lock'));
  const dependencies=fs.readFileSync(path.join(native,'Cargo.toml'),'utf8').split('[dependencies]')[1]
   .split(/\r?\n/).filter(line=>!line.startsWith('tauri ')&&!line.startsWith('rfd '));
  fs.writeFileSync(path.join(temp,'Cargo.toml'),'[package]\nname="qo-ux-storage"\nversion="0.0.0"\nedition="2021"\n[[bin]]\nname="qo-ux-storage"\npath="main.rs"\n[dependencies]\n'+dependencies.join('\n'));
  execFileSync('cargo',['+1.93.1','build','--offline','--target',arch,'--target-dir',target],{cwd:temp,stdio:'inherit'});
  const invoke=({command,args})=>JSON.parse(execFileSync(exe,[],{input:JSON.stringify({command,args}),cwd:temp,encoding:'utf8',maxBuffer:24_000_000}));
  let page;
  async function launch(){
   browser=await chromium.launch();
   page=await browser.newPage({offline:true,colorScheme:'light'});page.setDefaultTimeout(10000);
   await page.exposeFunction('fixtureInvoke',invoke);
   await page.addInitScript(()=>{window.__TAURI__={core:{invoke:(command,args)=>window.fixtureInvoke({command,args})},event:{listen:async()=>()=>{}}};});
   await page.goto(pathToFileURL(path.join(root,'dist-native/index.html')).href);
   await page.locator('#qo-about-version').waitFor();
   assert.equal(await page.evaluate(()=>qwBankRepository.constructor.name),'SQLiteBankRepository');
  }
  const action=k=>page.locator('[data-qw-action="'+k+'"]:visible').click();
  const ready=()=>page.locator('#qw-dialog #qw-print-preview-frame[data-ready]').waitFor();
  await launch();
  await page.evaluate(async()=>{
   const r=await qwBankOpen();
   for(const id of ['first','second'])await r.createTask({id,subject:'physics',task:{...qwTask('short'),prompt:id}});
   const result=await r.listTasks({},{descending:true,limit:1});
   if(result.items[0]?.id!=='second')throw Error('SQLite reverse order');
   for(const id of ['first','second']){
    const row=await r.getTask(id);await r.deleteTask(id,row.revision);
   }
  });
  const before=await page.evaluate(async()=>{
   const r=await qwBankOpen(),task=qwTask('short');task.prompt='Найдите скорость.';task.comment='Первое решение';task.tags=['опыт'];
   task.illustrations=[{id:'motion',kind:'graph',part:'prompt',caption:'Движение',width:48,align:'center',layout:'below',numbered:true,
    model:{...qwGraphDefault(),points:[{x:2,y:3,label:'A',labelPosition:{mode:'manual',dx:0,dy:0}},{x:7,y:6,label:''}]}}];
   await r.createTask({id:'native-ux',task,subject:'physics',topic:'Движение',grade:'11',exam:'ege',examYears:[2026]});
   const org=await r.organization();await r.saveOrganization(org,{...org,favorites:['native-ux'],collections:[{id:'physics',name:'Физика',ids:['native-ux']}]});
   return r.getTask('native-ux');
  });
  await page.click('.global-bar [data-target=bank]');await page.locator('[data-bank-select]').check();
  await action('bank-assemble');await ready();await page.click('#qw-label-warnings summary');
  await page.locator('#qw-label-warnings section button').first().click();await page.click('#qw-label-reset');
  await page.evaluate(async()=>{const r=await qwBankOpen(),entry=await r.getTask('native-ux');
   entry.task.comment='Новое решение';await r.updateTask(entry.id,entry,entry.revision);});
  await page.evaluate(async()=>{
   await qoDraftStorage.flush();
   const core=window.__TAURI__.core,invoke=core.invoke;
   core.invoke=async(command,args)=>{
    if(command==='draft_write'){core.invoke=invoke;throw Error('Тестовый отказ записи');}
    return invoke(command,args);
   };
  });
  await action('visual-bank');await page.getByText(/SQLite не подтвердила запись черновика/).waitFor();
  assert.equal(await page.evaluate(()=>qwDoc.tasks[0].illustrations[0].model.points[0].labelPosition.mode),'manual');
  await page.evaluate(()=>qoDraftStorage.flush());
  assert.equal((await page.evaluate(()=>qwBankRepository.getTask('native-ux'))).revision,before.revision+1);
  await action('visual-bank');
  await page.waitForFunction(()=>document.querySelector('#qw-dialog #qw-print-preview-frame[data-ready]')||document.querySelector('#qw-visual-state.qw-error')?.textContent.includes('в банке'));
  assert.equal(await page.locator('.qw-visual-dialog:visible').count(),0,await page.locator('#qw-visual-state').allTextContents());
  await ready();assert.equal(await page.locator('#qw-label-warnings section').count(),0);
  await page.evaluate(async()=>{globalThis.qoFlushForClose();await qoDraftStorage.flush();});
  await browser.close();await launch();
  await ready();assert.equal(await page.evaluate(()=>page),'work');
  const after=await page.evaluate(async()=>{const r=await qwBankOpen();return {record:await r.getTask('native-ux'),work:qwDoc,organization:await r.organization()};});
  const expected=structuredClone(before.task);expected.comment='Новое решение';
  expected.illustrations[0].model.points[0].labelPosition={mode:'auto',dx:0,dy:0};
  assert.deepEqual(after.record.task,expected);assert.deepEqual(after.work.tasks[0].illustrations,expected.illustrations);
  assert.equal(after.work.tasks[0].comment,'Первое решение');
  for(const key of ['id','bankNumber','grade','exam','examYears','createdAt','topic'])assert.deepEqual(after.record[key],before[key]);
  assert.ok(after.organization.favorites.includes(before.id)&&after.organization.collections[0].ids.includes(before.id));
  assert.equal(invoke({command:'check'}),'ok');
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'sqlite.json'),JSON.stringify({engine:'Chromium + dist-native + Rust SQLite',id:before.id,bankNumber:before.bankNumber,
   revisionBefore:before.revision,revisionAfter:after.record.revision,model:expected.illustrations[0].model.points[0].labelPosition,integrity:'ok',restart:true},null,2));
  console.log('PASS native frontend, additional illustration, confirmed SQLite draft and bank, restart, metadata and integrity');
 }finally{
  await browser?.close();
  if(path.dirname(temp)===os.tmpdir()&&path.basename(temp).startsWith('qo-ux-sqlite-'))fs.rmSync(temp,{recursive:true,force:true});
 }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
