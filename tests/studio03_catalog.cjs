const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:900},colorScheme:'light',offline:true});
  const p=await ctx.newPage(),out='evidence/studio-03';fs.mkdirSync(out,{recursive:true});
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  const enter=async()=>{await p.goto(url);await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=folders]').waitFor();};
  await p.goto(url);
  const old=JSON.parse(fs.readFileSync('evidence/studio-02/lecture.qmaterial'));
  await p.evaluate(doc=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('quantum-office-materials',1);
   open.onupgradeneeded=()=>{open.result.createObjectStore('documents');open.result.createObjectStore('catalog');};
   open.onsuccess=()=>{const db=open.result,t=db.transaction(['documents','catalog'],'readwrite');
    t.objectStore('documents').put({doc,revision:7},doc.id);t.objectStore('catalog').put(materialMeta(doc),doc.id);
    t.oncomplete=()=>{db.close();resolve();};t.onabort=()=>reject(t.error);};
  }),old);
  await enter();const ms=k=>p.locator('[data-ms="'+k+'"]'),row=p.locator('[data-material-id]').first();
  assert.deepEqual(await p.evaluate(id=>materialStore('get',{id}),old.id),{doc:old,revision:7});
  const folderCommand=async(folder,command)=>{
   const trigger=p.getByLabel('Команды папки '+folder,{exact:true});await trigger.click();
   await trigger.locator('..').getByRole('button',{name:command,exact:true}).click();
  };
  let name='Физика';p.on('dialog',d=>d.accept(d.type()==='prompt'?name:undefined));
  const idle=()=>p.waitForFunction(()=>!materialSession.busy);
  await p.getByRole('button',{name:'Создать папку',exact:true}).click();await idle();
  name='Движение';await folderCommand('Физика','Создать подпапку');await idle();
  const leaf=p.locator('.ms-folder').filter({has:p.getByRole('button',{name:'Движение',exact:true})});
  await row.dragTo(leaf);await idle();await leaf.getByRole('button',{name:'Движение'}).click();assert.equal(await row.count(),1);
  await p.locator('[data-row-action=favorite]').click();await idle();
  await p.getByRole('button',{name:'Избранное',exact:true}).first().click();assert.equal(await row.count(),1);
  await p.screenshot({path:out+'/catalog.png'});
  await ms('search').fill(old.title.slice(0,5));await ms('filter').selectOption(old.type);await ms('sort').selectOption('created');
  await row.click();await ms('to-catalog').click();await idle();assert.equal(await ms('search').inputValue(),old.title.slice(0,5));
  assert.equal(await ms('location').innerText(),'Избранное');
  await p.locator('.ms-directory-list .ms-catalog-menu summary').click();await p.locator('[data-row-action=move]').click();
  await p.locator('[data-ms-move]').click();await idle();
  name='Механика';await folderCommand('Движение','Переименовать');await idle();
  await folderCommand('Физика','Переместить');
  assert.equal(await p.locator('#qw-dialog select option').count(),1);await p.locator('[data-ms-move]').click();await idle();
  await folderCommand('Механика','Переместить');await p.locator('#qw-dialog select').selectOption('');await p.locator('[data-ms-move]').click();await idle();
  await folderCommand('Механика','Переместить');await p.locator('#qw-dialog select').selectOption({label:'Физика'});await p.locator('[data-ms-move]').click();await idle();
  await p.getByLabel('Вложенные папки Физика').click();assert.equal(await p.getByLabel('Команды папки Механика').count(),0);
  await p.getByLabel('Вложенные папки Физика').click();
  const archive=await p.evaluate(()=>materialMakeArchive());const packet=JSON.parse(archive);
  assert.equal(packet.directory.folders.length,2);assert.equal(packet.directory.links[0].favorite,true);
  await enter();await p.getByRole('button',{name:'Избранное',exact:true}).first().click();assert.equal(await row.count(),1);
  await folderCommand('Физика','Удалить папку');await idle();
  assert.equal(await p.getByLabel('Команды папки Механика').count(),1);
  const fresh=await browser.newPage({offline:true});fresh.on('dialog',d=>d.accept());await fresh.goto(url);
  await fresh.locator('.global-bar [data-target=studio]').click();await fresh.locator('[data-ms=archive-file]').setInputFiles({name:'demo.qmcatalog',mimeType:'application/json',buffer:Buffer.from(archive)});
  await fresh.waitForFunction(()=>materialSession.rows.length===1&&!materialSession.busy);
  const snap=await fresh.evaluate(()=>materialStore('snapshot',{withDirectory:true}));
  assert.deepEqual(snap.directory.data,packet.directory);assert.deepEqual(snap.documents,[old]);
  await fresh.locator('[data-ms=archive-file]').setInputFiles(path.resolve('evidence/studio-02/catalog.qmcatalog'));
  await fresh.waitForFunction(()=>materialSession.rows.length===4&&!materialSession.busy);
  const oldArchive=JSON.parse(fs.readFileSync('evidence/studio-02/catalog.qmcatalog'));assert.equal(oldArchive.version,1);
  assert.deepEqual((await fresh.evaluate(()=>materialStore('snapshot'))).sort((a,b)=>a.id.localeCompare(b.id)),oldArchive.documents.sort((a,b)=>a.id.localeCompare(b.id)));
  await p.getByRole('button',{name:'Все материалы',exact:true}).click();
  await p.evaluate(async()=>{
   for(const [type,title] of [['script','От чего зависит период маятника?'],['mini','Движение тележки'],['post','Как читать график скорости'],['lecture','Почему работает электрическая цепь']]){
    const doc=materialNew(type);doc.title=title;await materialAdd(doc);
   }
   await materialSaveDirectory(dir=>{
    const f={id:materialId(),name:'Физика',parent:null};dir.folders.push(f,{id:materialId(),name:'Электродинамика',parent:f.id});
    dir.folders.find(f=>f.name==='Механика').parent=f.id;dir.links.at(-2).favorite=true;
    for(const l of dir.links)l.folder=f.id;
   });
   materialCatalogScreen(materialRoot());
  });
  await p.getByRole('button',{name:'Физика',exact:true}).click();
  const divider=p.getByRole('separator',{name:'Ширина панели папок'}),nav=ms('folders');
  const finalDir='evidence/studio-03-final';fs.mkdirSync(finalDir,{recursive:true});
  for(const [width,height] of [[1280,800],[2560,1080]]){
   await p.setViewportSize({width,height});const box=await divider.boundingBox();
   await p.mouse.move(box.x+6,box.y+55);await p.mouse.down();await p.mouse.move(box.x+46,box.y+55,{steps:4});await p.mouse.up();
   assert.ok(Number(await divider.getAttribute('aria-valuenow'))>264);
   await divider.press('ArrowLeft');
   assert.ok((await ms('list').boundingBox()).width>width*.55);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok((await p.locator('.ms-catalog-row').first().boundingBox()).height<=48);
   await divider.evaluate(n=>n.blur());await p.mouse.move(width-12,9);
   await p.screenshot({path:finalDir+'/catalog-'+width+'.png'});
  }
  const folder=nav.locator('.ms-folder').filter({has:p.getByRole('button',{name:'Механика',exact:true})});
  await folder.click({button:'right'});await folder.getByRole('button',{name:'Переместить',exact:true}).waitFor();await p.keyboard.press('Escape');
  const dt=await p.evaluateHandle(()=>{const dt=new DataTransfer();dt.setData('application/x-qo-material','demo');return dt;});
  await folder.dispatchEvent('dragover',{dataTransfer:dt});assert.ok(await folder.evaluate(n=>n.classList.contains('ms-drop-target')));
  await folder.dispatchEvent('dragleave');assert.ok(await folder.evaluate(n=>!n.classList.contains('ms-drop-target')));
  await p.screenshot({path:out+'/catalog.png'});
  console.log('PASS 0.4.8 upgrade, folders, drag and menu, favorite, return, reopen, exact clean restore');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
