/* Actual IDB repositories, OPFS staging, real Ink witness and native exchange. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1450,height:1000}});await page.goto('http://127.0.0.1:'+server.address().port);
  const root=process.env.QO_ZIP_EXCHANGE_ROOT,consume=process.argv.includes('--consume');
  if(consume){
   assert.ok(root);await page.evaluate(()=>{const input=document.createElement('input');input.type='file';input.id='exchange-file';document.body.append(input);});
   await page.locator('#exchange-file').setInputFiles(path.join(root,'native.qbank.zip'));
   const expected=JSON.parse(await fs.readFile(path.join(root,'expected.json'),'utf8'));
   const r=await page.evaluate(async expected=>{
    const repo=new BankRepository({dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});await repo.open();
    const file=document.querySelector('#exchange-file').files[0],inspect=await repo.verifyZip64(file),restored=await repo.restoreZip64(file,inspect);
    const task=await repo.getTask('archive'),ink=await repo.readInk('archive'),draft=await repo.readInkRecovery('archive');
    if(!restored.verified||inspect.manifest.schema!==4||task.task.prompt!=='Synthetic ZIP archive'||ink.ink.revision!==2||ink.resources.length!==2||!draft||draft.inkDraft.record.revision!==3)throw Error('native to browser mismatch');
    const prior=(await bzGet(repo,'meta',bankInkKey(task.inkGeneration,1))).value,inline=await repo.readInkRecovery('inline-draft');
    if(bankStableJSON(task.task)!==bankStableJSON(expected.task)||bankStableJSON(ink.ink)!==bankStableJSON(expected.ink)||bankStableJSON(prior)!==bankStableJSON(expected.prior)||inline?.token!==expected.inline.token||inline.inkDraft.record.sha256!==expected.inline.hash||bankStableJSON(inline.inkDraft.resources)!==bankStableJSON(expected.inline.resources))throw Error('historical task, editable original, history or inline draft changed');
    const doc=qwValidate({...qwProject(),tasks:[{...structuredClone(task.task),source:expected.link}]});
    if(bankStableJSON(doc.tasks[0].source)!==bankStableJSON(expected.link)||task.bankNumber!==expected.link.number||task.createdAt!==expected.link.createdAt||task.id!==expected.link.id)throw Error('QWORK bank link changed');
    await repo.close();return {restored:true,profile:inspect.manifest.schema,history:inspect.history,drafts:inspect.drafts,resources:ink.resources.map(e=>e.ref.sha256),editableOriginal:true,inline:true,historyExact:true,qworkLink:true};
   },expected);
   console.log('PASS native ZIP64 -> IndexedDB',JSON.stringify(r));return;
  }
  // Existing real workspace repository, isolated synthetic name. Save the
  // first witness using the current publisher/editor, not a mock witness.
  await page.evaluate(async()=>{
   const r=qwBankRepository;await r.close();r.dbName='qo-scale-compact-'+crypto.randomUUID();r.experimentalCompactRecovery=true;r.indexedInkCatalogue=true;r.legacyStorage={getItem(){return null;}};await r.open();
   const task=qwTask('graph');task.prompt='Synthetic ZIP archive';
   const canvas=document.createElement('canvas');canvas.width=80;canvas.height=40;const c=canvas.getContext('2d');c.fillStyle='#336699';c.fillRect(0,0,80,40);c.fillStyle='#fff';c.fillRect(4,8,30,10);
   const original=canvas.toDataURL('image/png'),processed=document.createElement('canvas');processed.width=40;processed.height=40;processed.getContext('2d').drawImage(canvas,0,0,40,40,0,0,40,40);
   task.illustrations=[
    {id:'condition-image',kind:'image',part:'prompt',layout:'below',align:'center',width:45,caption:'Synthetic',numbered:false,data:processed.toDataURL('image/png'),illustration:{version:1,original,crop:{x:0,y:0,w:.5,h:1},layers:[]}},
    {id:'condition-graph',kind:'graph',part:'prompt',layout:'row',align:'center',width:45,caption:'Graph',numbered:false,model:qwGraphDefault()},
    {id:'solution-diagram',kind:'diagram',part:'solution',layout:'row',align:'center',width:45,caption:'Diagram',numbered:false,model:[{kind:'arrow',x:60,y:120,x2:370,y2:120,label:'v'}]}
   ];
   await r.createTask({id:'archive',subject:'physics',task});await qwOpenInk({id:'archive'});
  });
  const frame=page.frameLocator('dialog.qw-ink-dialog iframe');await frame.frameLocator('#publication').locator('.ink-layer').first().waitFor();
  await frame.locator('#save').click();await frame.getByText('Сохранена редакция 1',{exact:true}).waitFor();await page.evaluate(()=>QuantumOfficeInkHost.close());
  const result=await page.evaluate(async()=>{
   const source=qwBankRepository,target=new BankRepository({dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   await target.open();const row=await source.getTask('archive'),session=await source.readInk(row.id);
   const v=await inkStageVector('graph',row.task.graph),canvas=document.createElement('canvas');canvas.width=100;canvas.height=50;const c=canvas.getContext('2d');c.fillStyle='#aa4433';c.fillRect(0,0,100,50);
   const raster=await inkStageRasterResource(await new Promise(r=>canvas.toBlob(r,'image/png')));
   const resources=[v,raster],model={version:3,pages:[{id:session.ink.ink.pages[0].id,grid:true,strokes:resources.map((e,i)=>({id:'img-'+i,tool:'image',resource:e.ref,x:10,y:15+i*60,width:90,height:90*e.ref.height/e.ref.width,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}))}]};
   const identity={bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation};
   const a=await InkContract.attachment(identity,2,InkContract.condition(session.task.task),session.ink.layout,model);
   await source.saveInk(a,row.revision,session.ink.sha256,resources);
   const current=await source.getTask(row.id),draft=await InkContract.attachment(identity,3,a.source,a.layout,a.ink);
   const token=await source.writeInkRecovery(row.id,{version:1,candidate:current,baseRevision:current.revision,baseHash:await bankRecoveryBase(current),baseBank:session.bank,updatedAt:new Date().toISOString(),inkDraft:{record:draft,resources,previousHash:a.sha256}},null);
   // A historic inline envelope retains its original bytes and resources.
   // Use the real previous writer's envelope constructor, not a mock.
   const inlineRecord=await InkContract.attachment({bankId:identity.bankId,taskId:'inline-draft',born:identity.born,generation:'inline-generation'},1,a.source,a.layout,a.ink);
   const inlineData={version:1,candidate:{...current,id:'inline-draft'},baseRevision:0,baseHash:null,baseBank:null,updatedAt:new Date().toISOString(),inkDraft:{record:inlineRecord,resources,previousHash:null}};
   const inline=await bankRecoveryEnvelope('inline-draft',inlineData);
   await bankTransaction(source._db(),'meta','readwrite',(tx)=>{const m=tx.objectStore('meta');m.put({key:bankRecoveryKey('inline-draft'),value:inline});m.put({key:bankRecoveryInfoKey('inline-draft'),value:inline.info});});
   const expected={task:current.task,ink:a,prior:session.ink,inline:{token:inline.token,hash:inlineRecord.sha256,resources},link:{kind:'bank',id:current.id,number:current.bankNumber,createdAt:current.createdAt}};
   globalThis.exchangeExpected=expected;
   // Old SHA-256 backup format v3, all four schema variants. Historic
   // attachments remain byte-for-byte, and legacy backups do not claim drafts.
   const meta={sequence:current.bankNumber,legacyMigration:null,legacyBackup:null};
   const simple={...current,task:qwBankNormalize({...current,task:qwTask('short')}).task};simple.task.prompt='Synthetic old backup';delete simple.inkGeneration;delete simple.inkRevision;simple.type=simple.task.type;
   const decorated={...current};delete decorated.inkGeneration;delete decorated.inkRevision;
   const oldPin={...current,inkRevision:1};
   const backups=[
    await createBankBackupV3({records:[simple],meta}),
    await createBankBackupV3({records:[decorated],meta}),
    await createBankBackupV3({records:[oldPin],meta:{...meta,ink:{bankId:identity.bankId,versions:[session.ink]}}}),
    await source.createVerifiedBackup()
   ];
   for(let i=0;i<backups.length;i++){
    const copy=backups[i];if(copy.schema!==i+1)throw Error('wrong legacy schema '+copy.schema);
    const repo=new BankRepository({dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
    await repo.open();const plan=await repo.inspectRestore(copy);await repo.restoreVerifiedBackup({token:plan.token,mode:'empty'});
    const restored=await repo.getTask(current.id);if(bankStableJSON(restored.task)!==bankStableJSON(copy.records[0].task)||restored.bankNumber!==copy.records[0].bankNumber)throw Error('legacy content '+copy.schema);
    if(i>=2){const loaded=await repo.readInk(current.id);if(loaded.ink.sha256!==copy.meta.ink.versions.at(-1).sha256)throw Error('legacy attachment '+copy.schema);}
    await repo.close();
   }
   for(const version of [1,2,4]){
    const repo=new BankRepository({dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
    await repo.open();const items=[version===4?decorated:simple],file={format:'quantum-work-bank',version,items,...(version===1?{}:{schema:1,count:1,checksum:bankHash(JSON.stringify(items))})};
    const imported=await repo.importBank(file);if(imported.imported!==1||bankStableJSON((await repo.getTask(current.id)).task)!==bankStableJSON(items[0].task))throw Error('legacy import '+version);await repo.close();
   }
   globalThis.exchangeBackups=backups;
   console.log('PASS QWBANK v1/v2/v4 import and backup v3 schema 1/2/3/4 browser');
   const add=async(repo,id)=>{const task=qwTask('short');task.prompt='Synthetic ZIP '+id;return repo.createTask({id,subject:'physics',task});};
   await add(target,'live');const archive=await source.exportZip64();
   try{
    const inspection=await target.verifyZip64(archive.file);
    if(inspection.manifest.tasks!==1||inspection.history!==2||inspection.drafts!==2)throw Error('wrong manifest');
    await add(target,'conflict');
    if(await target.restoreZip64(archive.file,inspection).then(()=>true,()=>false))throw Error('stale restore accepted');
    if((await target.getStatistics()).count!==2)throw Error('lost live tasks');
    const fresh=await target.verifyZip64(archive.file),r=await target.restoreZip64(archive.file,fresh);
    if(!r.verified||!(await target.getTask('archive'))||await target.getTask('live'))throw Error('restore mismatch');
    await target.close();await target.open();
    const loaded=await target.readInk(row.id),recovery=await target.readInkRecovery(row.id);
    if(loaded.ink.sha256!==a.sha256||recovery.token!==token||recovery.inkDraft.record.sha256!==draft.sha256)throw Error('Ink restore mismatch');
    const old=(await bzGet(target,'meta',bankInkKey(a.generation,1))).value,inlineRestored=await target.readInkRecovery('inline-draft');
    if(bankStableJSON((await target.getTask(row.id)).task)!==bankStableJSON(expected.task)||bankStableJSON(old)!==bankStableJSON(expected.prior)||inlineRestored?.token!==inline.token||bankStableJSON(inlineRestored.inkDraft.resources)!==bankStableJSON(resources))throw Error('historic data changed');
    const protections=await target.listProtectiveSnapshots();if(protections.length!==1||protections[0].tasks!==2)throw Error('missing protective generation');
    const preserved=await target.exportProtectiveSnapshot(protections[0].name);try{if(preserved.manifest.tasks!==2)throw Error('protective export mismatch');}finally{await preserved.dispose();}
    const damaged=archive.file.slice(0,archive.file.size-1);
    if(await target.verifyZip64(damaged).then(()=>true,()=>false))throw Error('truncated archive accepted');
    // Rewrite a SMALL fixture with a semantically invalid Ink image and
    // valid attachment, table and manifest hashes. CRC comes from zip.js.
    const z=bzZip(),parsed=await bzOpen(archive.file),metaName='tables/meta.jsonl';
    let invalid,expectedSemanticError;
    try{
     const manifest=structuredClone(archive.manifest),raw=await bzBytes(parsed.entries.get(metaName),8*1024*1024),lines=new TextDecoder().decode(raw).trimEnd().split('\n').map(JSON.parse);
     const record=lines.find(x=>x[0]===bankInkKey(a.generation,2));if(!record)throw Error('missing test pin');
     const model=JSON.parse(record[1]);model.ink.pages[0].strokes[0].width=1;
     delete model.sha256;model.sha256=await InkContract.digest(model);
     const {sha256,...body}=model;
     if(await InkContract.digest(body)!==sha256||await InkContract.digest(body.source)!==body.sourceHash)throw Error('negative fixture digest mismatch');
     expectedSemanticError=await InkContract.verify(model).then(()=>null,e=>e.message);
     if(expectedSemanticError!=='Некорректное изображение Ink')throw Error('wrong direct model rejection: '+expectedSemanticError);
     record[1]=bzJSON(model);
     const modified=new TextEncoder().encode(lines.map(bzJSON).join('\n')+'\n'),desc=manifest.tables.find(x=>x.name===metaName);
     manifest.payloadBytes+=modified.length-desc.bytes;desc.bytes=modified.length;desc.sha256=await bankAssetSHA(modified);
     const writer=new z.ZipWriter(new z.BlobWriter('application/zip'),{level:0,zip64:true,supportZip64SplitFile:false,useWebWorkers:false,bufferedWrite:false});
     for(const [name,entry] of parsed.entries){
      const bytes=name===metaName?modified:name==='manifest.json'?new TextEncoder().encode(bzJSON(manifest)):await bzBytes(entry,32*1024*1024);
      await writer.add(name,new z.BlobReader(new Blob([bytes])),{level:0,zip64:true,useWebWorkers:false});
     }
     invalid=await writer.close(undefined,{zip64:true,supportZip64SplitFile:false});
     await bzDirectory(invalid); // The negative fixture must have valid ZIP structure.
    }finally{await parsed.reader.close();}
    const bad=await target.verifyZip64(invalid).then(()=>null,e=>e.message);
    if(bad!==expectedSemanticError)throw Error('archive must reject at the same image model validation, got: '+bad);
    if((await target.readInk(row.id)).ink.sha256!==a.sha256)throw Error('semantic reject modified bank');
    console.log('PASS browser ZIP64 rejects rehashed semantic corruption');
    // Small exchange fixture only. Production export never returns all bytes.
    globalThis.exchangeFile=archive.file;globalThis.exchangeDispose=archive.dispose;
    return {bytes:archive.bytes,profile:archive.manifest.schema,restored:true,status:r.status,history:inspection.history,drafts:inspection.drafts,semanticRejection:bad,legacyImports:[1,2,4],legacyBackupSchemas:[1,2,3,4],resources:loaded.resources.map(e=>e.ref.sha256)};
   }catch(e){await archive.dispose();throw e;}finally{await target.close();}
  });
  assert.equal(result.restored,true);console.log('PASS browser ZIP64 OPFS roundtrip',JSON.stringify(result));
  if(root){await fs.mkdir(root,{recursive:true});const bytes=await page.evaluate(async()=>Array.from(new Uint8Array(await exchangeFile.arrayBuffer())));await fs.writeFile(path.join(root,'browser.qbank.zip'),Buffer.from(bytes));const fixtures=await page.evaluate(()=>({expected:exchangeExpected,backups:exchangeBackups}));await fs.writeFile(path.join(root,'expected.json'),JSON.stringify(fixtures.expected));for(const backup of fixtures.backups)await fs.writeFile(path.join(root,'backup-schema-'+backup.schema+'.json'),JSON.stringify(backup));}
  await page.evaluate(()=>exchangeDispose());
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
