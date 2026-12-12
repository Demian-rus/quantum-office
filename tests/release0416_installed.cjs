// Runs only in the temporary standard Windows account created for this acceptance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright-core');
const [stage,port,dir]=process.argv.slice(2);
assert.match(os.userInfo().username,/^QoQA[0-9a-f]{8}$/i);
assert.equal(path.dirname(dir).toLowerCase(),os.homedir().toLowerCase());
const old=['seed','baseline','rollback'].includes(stage);
const file=name=>path.join(dir,name+'.json');
const write=(k,x)=>fs.writeFileSync(file(k),JSON.stringify(x));
const read=k=>JSON.parse(fs.readFileSync(file(k),'utf8'));
async function main(){
 const endpoint='http://127.0.0.1:'+port;
 let ready=false;
 for(let i=0;i<100;i++){
  try{const res=await fetch(endpoint+'/json/list',{signal:AbortSignal.timeout(1500)});
   if((await res.json()).some(x=>/^https?:\/\/tauri\.localhost\//.test(x.url))){ready=true;break;}
  }catch{}
  await new Promise(r=>setTimeout(r,500));
 }
 assert.ok(ready,'WebView2 CDP endpoint did not become ready');
 const b=await chromium.connectOverCDP(endpoint);
 try{
  const p=b.contexts().flatMap(c=>c.pages()).find(x=>/^https?:\/\/tauri\.localhost\//.test(x.url()));
  assert.ok(p);p.setDefaultTimeout(15000);p.on('dialog',d=>d.accept());
  await p.waitForFunction(()=>typeof qwBankOpen==='function'&&window.qoDraftStorage?.flush);
  assert.equal(await p.evaluate(()=>QO_RELEASE_VERSION),old?'0.4.15':'0.4.16');
  assert.equal(await p.evaluate(async()=>(await qwBankOpen()).constructor.name),'SQLiteBankRepository');
  const snapshot=()=>p.evaluate(async()=>{
   await qoDraftStorage.flush();
   const repo=await qwBankOpen(),bank=await repo._captureBackupSnapshot();
   const studio=await Promise.all((await materialStore('list')).map(x=>materialStore('get',{id:x.id})));
   const drafts=await __TAURI__.core.invoke('draft_load');
   return {bank,studio,directory:await materialStore('directory'),drafts:Object.fromEntries(Object.entries(drafts).map(([k,v])=>[k,v.value]))};
  });
  const compare=(actual,expected)=>{
   assert.deepEqual(actual.bank,expected.bank,'Bank incl. IDs, permanent numbers, collections and Ink');
   assert.deepEqual(actual.studio,expected.studio,'Studio documents');
   assert.deepEqual(actual.directory,expected.directory,'Studio directory');
   for(const [k,v] of Object.entries(expected.drafts)){
    if(k==='quantum-office.education-session.v1')assert.deepEqual(JSON.parse(actual.drafts[k]),JSON.parse(v),k);
    else assert.deepEqual(actual.drafts[k],v,k);
   }
  };
  if(stage==='seed'){
   await p.evaluate(async()=>{
    const r=await qwBankOpen();if((await r.getStatistics()).count)throw Error('Nonempty test bank');
    const q={...qwTask(),prompt:'Тележка прошла 12 м за 4 секунды. Найдите скорость.',answer:'3 м/с'};
    const a=await r.createTask({id:'upgrade-motion',subject:'physics',topic:'Механика',task:q});
    const second=await r.createTask({id:'upgrade-two',subject:'physics',task:{...qwTask(),prompt:'Назовите единицу энергии.',answer:'Дж'}});
    if(second.bankNumber!==a.bankNumber+1)throw Error('Number sequence');
    await r.saveOrganization(await r.organization(),{favorites:[a.id],recent:[second.id,a.id],collections:[{id:'motion',name:'Движение',ids:[second.id,a.id]}]});
    const doc=materialNew('lecture');doc.title='Контрольная лекция';doc.blocks[0].items[0].source='Контрольный текст. Работа и энергия.';
    await materialStore('put',{id:doc.id,revision:0,doc});
    const work=qwProject();work.tasks=[q];work.title='Контрольный черновик';
    const writer={...qoNewWriter(),name:'Тестовый документ',html:'<p>Проверка сохранности</p>'};
    const slides=qoNewSlides();slides.name='Контрольная презентация';
    for(const [k,v] of Object.entries({'quantum-office.work-builder.v1':JSON.stringify(work),'quantum-office-writer-v1':JSON.stringify(writer),
      'quantum-office-slides-v1':JSON.stringify(slides),'quantum-office-theme-v1':'dark','quantum-office-accent-v1':'violet'}))qoDraftStorage.setItem(k,v);
    await qoDraftStorage.flush();
   });
   write('baseline',await snapshot());return;
  }
  if(stage==='baseline'||stage==='rollback'){compare(await snapshot(),read('baseline'));return;}
  if(stage==='upgrade'){
   compare(await snapshot(),read('baseline'));
   const tab=k=>p.locator('.global-bar [data-target="'+k+'"]').first();
   for(const name of ['sheet','writer','slides','photo','diagnostics','work','studio','bank']){
    await tab(name).click();await p.waitForFunction(k=>page===k,name);
    if(name==='writer')assert.match(await p.locator('#qo-writer-page').innerText(),/Проверка сохранности/);
    if(name==='slides')await p.locator('.qo-slide-stage').first().waitFor();
    if(name==='studio')await p.getByText('Контрольная лекция',{exact:true}).first().waitFor();
   }
   await p.locator('[data-bank-view="upgrade-motion"]').click();
   await p.locator('[data-bank-ink="upgrade-motion"]').click();
   const ed=p.frameLocator('.qw-ink-dialog iframe'),paper=ed.frameLocator('#publication'),layer=paper.locator('.ink-layer').first();
   await layer.waitFor();const bounds=await layer.boundingBox();
   await p.mouse.move(bounds.x+bounds.width*.25,bounds.y+bounds.width*.32);await p.mouse.down();
   await p.mouse.move(bounds.x+bounds.width*.35,bounds.y+bounds.width*.37,{steps:10});await p.mouse.up();
   await ed.locator('#save').click();await ed.getByText('Сохранена редакция 1',{exact:true}).waitFor();await ed.locator('#back').click();
   await p.evaluate(async()=>{const r=await qwBankOpen(),a=await r.readInk('upgrade-motion');if(a.ink.ink.pages[0].strokes.length!==1)throw Error('Stroke lost');});
   const archive=await p.evaluate(async()=>await (await qwBankOpen()).createVerifiedBackup());
   write('bank-backup',archive);
   const output=await snapshot();write('updated',output);return;
  }
  if(stage==='restart'||stage==='restored'){
   compare(await snapshot(),read('updated'));
   await p.evaluate(()=>route('bank'));
   await p.locator('[data-bank-view="upgrade-motion"]').click();await p.locator('[data-bank-ink="upgrade-motion"]').click();
   const ed=p.frameLocator('.qw-ink-dialog iframe');
   await ed.frameLocator('#publication').locator('[data-stroke]').first().waitFor();await ed.locator('#back').click();
   if(stage==='restart'){
    await p.evaluate(async archive=>{
     const r=await qwBankOpen(),entry=await r.getTask('upgrade-motion');
     await r.deleteTask(entry.id,entry.revision);const plan=await r.inspectRestore(archive);
     await r.restoreVerifiedBackup({token:plan.token,mode:'replace'});
    },read('bank-backup'));
    assert.deepEqual((await snapshot()).bank,read('updated').bank,'Restored QWBANK');
   }
   return;
  }
  throw Error('Unknown acceptance stage');
 }finally{await b.close();}
}
main().then(()=>console.log('PASS '+stage)).catch(e=>{console.error(e.message);process.exitCode=1;});
