/* Reuse the accepted SW04 demonstration archive, add a purely synthetic UI fixture
 * to exercise image arrangement. No actual user files, models or normal app data changed.
 * Usage: node demos/global-ui01/prepare-demo.cjs normal.html sw04-backup.json sw04-gallery.json out */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const [file,backupFile,galleryFile,output]=process.argv.slice(2);if(!file||!backupFile||!galleryFile||!output)throw Error('Required HTML, SW04 backup, SW04 gallery manifest, out');
(async()=>{
 const archive=JSON.parse(await fs.readFile(backupFile,'utf8')),gallery=JSON.parse(await fs.readFile(galleryFile,'utf8'));assert.equal(archive.records.length,44);assert.equal(gallery.filter(x=>x.ready).length,40);
 const out=path.resolve(output);await fs.mkdir(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 try {
 const ctx=await b.newContext({offline:true,viewport:{width:1440,height:950}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(pathToFileURL(path.resolve(file)).href);
 const proof=await p.evaluate(async archive=>{
  const bank=await qwBankOpen(),checked=await bank.inspectRestore(archive);if(checked.count!==44)throw Error('Invalid SW04 demo archive');await bank.restoreVerifiedBackup({token:checked.token,mode:'empty'});
  const before=await bank.createVerifiedBackup();const t=qwTask('extended');
  Object.assign(t,{id:'ui01-photo-layout-task',prompt:'Сравните рисунки. Это синтетическое задание для проверки расположения двух иллюстраций, подписей, выравнивания и нумерации. Не является новым учебным материалом.',answer:'Демонстрационная проверка интерфейса.',topic:'Визуальная приёмка интерфейса',grade:'8,9',tags:['DEMO','UI Quality']});
  const image=(id,label,v)=>{const c=document.createElement('canvas');c.width=480;c.height=280;const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,480,280);cx.strokeStyle='#233e49';cx.lineWidth=3;cx.beginPath();cx.moveTo(60,30);cx.lineTo(60,237);cx.lineTo(440,237);cx.stroke();cx.strokeStyle='#176c60';cx.lineWidth=5;cx.beginPath();cx.moveTo(60,237);cx.lineTo(400,237-v);cx.stroke();cx.fillStyle='#253a47';cx.font='24px sans-serif';cx.fillText(label,78,37);cx.font='18px sans-serif';cx.fillText('t, с',395,262);cx.fillText('v, м/с',10,20);return {id,kind:'image',part:'prompt',layout:'row',width:48,align:'center',caption:'Рисунок '+label+' — длинная подпись для проверки выравнивания',numbered:true,data:c.toDataURL('image/png')};};
  t.illustrations=[image('ui01-pic-one','I',125),image('ui01-pic-two','II',200)];
  await bank.createTask({id:'ui01-photo-layout',subject:'physics',topic:t.topic,grade:'8,9',origin:'original',year:'2026',difficulty:'basic',task:t});
  const after=await bank.createVerifiedBackup();const oldRecord=before.records.every(r=>JSON.stringify(after.records.find(x=>x.id===r.id))===JSON.stringify(r));const oldInk=JSON.stringify(before.meta.ink)===JSON.stringify(after.meta.ink);
  const oldVectors=JSON.stringify(before.versions??[])===JSON.stringify(after.versions??[]);const verified=await verifyBankBackupV3(after);
  return{archive:after,bankfile:await bank.exportBank(),checked:verified.count,oldRecord,oldInk,oldVectors};
 },archive);
 assert.equal(proof.checked,45);assert.equal(proof.oldRecord,true);assert.equal(proof.oldInk,true);assert.equal(proof.oldVectors,true);assert.deepEqual(errors,[]);
 gallery.push({id:'ui01-photo-layout',number:45,title:'Приёмка: расположение двух картинок',section:'Интерфейс',subject:'physics',grade:'8,9',topic:'Визуальная приёмка интерфейса',prompt:'Два синтетических рисунка для проверки размещения и подписи.',guide:'Открой параметры изображения и переключай расположение/нумерацию.',ready:false,scenario:'arrangement'});
 await fs.writeFile(path.join(out,'GlobalUI01-Demonstration-backup.json'),JSON.stringify(proof.archive,null,2));await fs.writeFile(path.join(out,'GlobalUI01-Demonstration.qwbank'),JSON.stringify(proof.bankfile,null,2));await fs.writeFile(path.join(out,'gallery-manifest.json'),JSON.stringify(gallery,null,2));await fs.writeFile(path.join(out,'preservation-proof.json'),JSON.stringify({count:45,ready:40,originalRecordsIdentical:true,originalInkIdentical:true,errors},null,2));console.log('Verified imported 44 unchanged accepted demo entries + single UI fixture; 40 editable models.');
 await ctx.close();
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
