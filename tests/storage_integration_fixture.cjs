const assert=require('node:assert/strict');
async function snapshot(p){
 return p.evaluate(async()=>{
  const r=qwBankRepository;await r.open();const task=await r.getTask('migration-a'),other=await r.getTask('migration-b'),ink=await r.readInk('migration-a'),draft=await r.readInkRecovery('migration-a'),org=await r.organization(),archive=await r.createVerifiedBackup();
  return {task,other,ink:ink.ink,resources:ink.resources.map(e=>e.ref),draft:{token:draft.token,record:draft.inkDraft.record,resources:draft.inkDraft.resources.map(e=>e.ref),candidate:draft.candidate},org,sequence:archive.meta.sequence,history:archive.meta.ink.versions,records:archive.records};
 });
}
async function seed(p){
 await p.evaluate(async()=>{
  const r=qwBankRepository;await r.open();
  if((await r.getStatistics()).count!==0||r.compactRecovery||r.experimentalCompactRecovery)throw Error('Old empty production schema required');
  const t=qwTask('graph');t.prompt='Миграция: график скорости и формула \\(s=vt\\).';t.answer='12 м';t.tags=['Механика','Графики'];t.graph={...t.graph,points:[{x:0,y:0},{x:2,y:4}]};
  const canvas=document.createElement('canvas');canvas.width=80;canvas.height=40;const ctx=canvas.getContext('2d');ctx.fillStyle='#336699';ctx.fillRect(0,0,80,40);ctx.fillStyle='#fff';ctx.fillRect(5,5,20,10);
  t.illustrations=[{id:'condition-image',kind:'image',part:'prompt',layout:'below',align:'center',width:45,caption:'Synthetic',numbered:false,data:canvas.toDataURL('image/png'),illustration:{version:1,original:canvas.toDataURL('image/png'),crop:{x:0,y:0,w:1,h:1},layers:[]}}];
  await r.createTask({id:'migration-a',subject:'physics',topic:'Механика',subtopic:'Скорость',exam:'ege',examYears:[2026],task:t});
  const b=qwTask('short');b.prompt='Второе синтетическое задание';await r.createTask({id:'migration-b',subject:'math',topic:'Алгебра',task:b});
  await r.saveOrganization(await r.organization(),{favorites:['migration-a'],recent:['migration-b'],collections:[{id:'migration-collection',name:'Синтетическая подборка',ids:['migration-a','migration-b']}]});
  await qwOpenInk({id:'migration-a'});
 });
 const f=p.frameLocator('dialog.qw-ink-dialog iframe');await f.frameLocator('#publication').locator('.ink-layer').first().waitFor();
 await f.locator('#save').click();await f.locator('#message').filter({hasText:'Сохранена редакция 1'}).waitFor();
 await p.evaluate(async()=>{
  const r=qwBankRepository;QuantumOfficeInkHost.close();const session=await r.readInk('migration-a');
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=32;const ctx=canvas.getContext('2d');ctx.fillStyle='#a54321';ctx.fillRect(0,0,64,32);
  const resources=[await inkStageVector('graph',session.task.task.graph),await inkStageRasterResource(await new Promise(resolve=>canvas.toBlob(resolve,'image/png')))];
  const model={version:3,pages:[{id:session.ink.ink.pages[0].id,grid:true,strokes:resources.map((e,i)=>({id:'migration-img-'+i,tool:'image',resource:e.ref,x:10,y:15+i*60,width:90,height:90*e.ref.height/e.ref.width,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}))}]};
  const identity={bankId:session.bank,taskId:session.task.id,born:session.task.born,generation:session.task.generation};
  const record=await InkContract.attachment(identity,2,InkContract.condition(session.task.task),session.ink.layout,model);
  await r.saveInk(record,session.task.revision,session.ink.sha256,resources);
  const current=await r.getTask('migration-a'),draft=await InkContract.attachment(identity,3,record.source,record.layout,record.ink);
  await r.writeInkRecovery(current.id,{version:1,candidate:current,baseRevision:current.revision,baseHash:await bankRecoveryBase(current),baseBank:session.bank,updatedAt:new Date().toISOString(),inkDraft:{record:draft,resources,previousHash:record.sha256}},null);
 });
 const value=await snapshot(p);assert.equal(value.history.length,2);assert.equal(value.resources.length,2);assert.ok(value.draft.token);return value;
}
module.exports={seed,snapshot};
