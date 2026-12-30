const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

const visualKinds=new Set(['image','graph','diagram']);
function comparable(doc){const copy=structuredClone(doc);delete copy.updatedAt;return copy;}
function ungroupExpected(source,itemId){
 const doc=structuredClone(source),block=doc.blocks.find(candidate=>candidate.items.some(item=>item.id===itemId));
 const index=block.items.findIndex(item=>item.id===itemId),groupId=block.items[index].layoutGroup.id;
 let start=index,end=index;
 while(start>0&&block.items[start-1].layoutGroup?.id===groupId)start--;
 while(end<block.items.length-1&&block.items[end+1].layoutGroup?.id===groupId)end++;
 const [detached]=block.items.splice(index,1);delete detached.layoutGroup;
 const remaining=block.items.filter(item=>item.layoutGroup?.id===groupId);
 if(remaining.length===1)delete remaining[0].layoutGroup;
 block.items.splice(end,0,detached);
 return doc;
}

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'quantum-office-studio03.1.1A');
  fs.mkdirSync(out,{recursive:true});
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  const p=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});p.setDefaultTimeout(7500);
  const errors=[];p.on('pageerror',error=>errors.push(error.message));
  await p.goto(url);await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();

  async function createDoc(title){
   return p.evaluate(title=>{
    const doc=materialNew('lecture');doc.title=title;
    const prefix=materialText();prefix.source='Текст перед группой — сохранить без изменений.';
    const suffix=materialText();suffix.source='Текст после группы — сохранить без изменений.';
    const nextText=materialText();nextText.source='Материал второго раздела.';
    const canvas=document.createElement('canvas');canvas.width=240;canvas.height=140;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#d8eee4';ctx.fillRect(0,0,240,140);ctx.fillStyle='#21664c';ctx.fillRect(28,28,184,84);
    const graph={...qwGraphDefault(),xmax:4,ymax:4,points:[{x:0,y:4,label:''},{x:4,y:0,label:''}]};
    const figures=[
     {id:materialId(),kind:'graph',model:qwValidateGraph(graph),width:58,align:'center',caption:'01 — график: скорость тележки'},
     {id:materialId(),kind:'image',data:canvas.toDataURL(),width:58,align:'center',caption:'02 — растр: положение тележки'},
     {id:materialId(),kind:'diagram',model:qwValidateDiagram(qwPhysicsPreset('incline')),width:58,align:'center',caption:'03 — физическая схема: наклонная плоскость'},
     {id:materialId(),kind:'diagram',model:qwValidateDiagram([{kind:'triangle',x:30,y:30,x2:270,y2:190,label:'ABC'}]),width:58,align:'center',caption:'04 — геометрический чертёж: треугольник'}
    ];
    const first={...materialBlock(),title:'Четыре разнородные иллюстрации',items:[prefix,...figures,suffix]};
    const second={...materialBlock(),title:'Следующий раздел',items:[nextText]};
    doc.blocks=[first,second];return {doc:materialValidate(doc),ids:figures.map(item=>item.id),prefixId:prefix.id,suffixId:suffix.id,secondBlockId:second.id};
   },title);
  }
  async function loadDoc(info){
   if(await p.locator('[data-ms=list]').count()===0){
    await p.evaluate(()=>materialFlush());await p.locator('[data-ms=to-catalog]').click();await p.locator('[data-ms=list]').waitFor();
   }
   await p.locator('#material-file').setInputFiles({name:'synthetic-group.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(info.doc))});
   await p.waitForFunction(title=>materialSession.doc?.title===title,info.doc.title);
   await p.locator('[data-ms-object]').first().waitFor();
  }
  async function save(){await p.evaluate(()=>materialFlush());await p.waitForFunction(()=>!materialSession.dirty&&!materialSession.pending);}
  async function validate(){return p.evaluate(()=>{materialValidate(materialSession.doc);return true;});}
  async function openCatalog(){
   await save();
   if(await p.locator('[data-ms=list]').count()===0){await p.locator('[data-ms=to-catalog]').click();await p.locator('[data-ms=list]').waitFor();}
  }
  async function reopen(id){
   await openCatalog();await p.reload();
   // Reload completes before asynchronous catalog restoration. Wait for one of
   // the actual Studio states instead of deciding from an empty startup shell.
   const catalog=p.locator('[data-ms=list]:visible'),back=p.locator('[data-ms=to-catalog]:visible');
   await catalog.or(back).first().waitFor();
   if(!await catalog.isVisible()){await back.click();}
   await catalog.waitFor();await catalog.locator('[data-material-id="'+id+'"]').click();
   await p.waitForFunction(id=>materialSession.doc?.id===id,id);await p.locator('[data-ms-object]').first().waitFor();
  }
  async function actionMenu(id,selector){
   const menu=p.locator('[data-ms-object="'+id+'"] .ms-object-menu');
   if(!await menu.evaluate(details=>details.open))await menu.locator('summary').click();
   const action=p.locator('[data-ms-object="'+id+'"] '+selector);await action.waitFor({state:'visible'});await action.click();
  }
  async function joinWithPrevious(id,mode='row'){
   await p.locator('[data-ms-object="'+id+'"] .ms-object-menu summary').click();
   const label=(mode==='row'?'Ряд':'Карусель')+' с предыдущей иллюстрацией';
   await p.getByRole('button',{name:label,exact:true}).click();await validate();
  }
  async function groupAll(ids,mode='row'){
   for(const id of ids.slice(1))await joinWithPrevious(id,mode);
   const group=p.locator('.ms-illustration-group[data-layout="'+mode+'"]');await group.waitFor();
   assert.equal(await group.locator('.ms-object').count(),ids.length);
   await validate();await save();
  }
  async function docState(){return p.evaluate(()=>structuredClone(materialSession.doc));}
  async function storedDoc(id){return p.evaluate(id=>materialStore('get',{id}).then(record=>record?.doc),id);}
  async function groupOrder(groupId){return p.evaluate(id=>materialSession.doc.blocks.flatMap(block=>block.items.filter(item=>item.layoutGroup?.id===id).map(item=>item.id)),groupId);}
  async function setWidth(id,value){
   await p.locator('[data-ms-object="'+id+'"] figure').click();
   const input=p.locator('[data-science=width],[data-img=width]').first();await input.waitFor();
   await input.fill(String(value));await input.press('Tab');await save();
  }
  async function widthOf(id){return p.locator('[data-ms-object="'+id+'"]').evaluate(node=>node.getBoundingClientRect().width);}
  async function assertPrintedOrder(expectedCaptions){
   const actual=await p.evaluate(()=>{const page=new DOMParser().parseFromString(materialPrintHTML(materialSession.doc,false),'text/html');return [...page.querySelectorAll('figure figcaption')].map(node=>node.textContent);});
   assert.deepEqual(actual,expectedCaptions,'print order must match the document order');
  }
  async function makePrintPDF(fileName){
   const html=await p.evaluate(()=>materialPrintHTML(materialSession.doc,false));
   const printPage=await browser.newPage({offline:true});
   await printPage.setContent(html,{waitUntil:'load'});await printPage.emulateMedia({media:'print'});
   await printPage.evaluate(()=>document.fonts.ready);
   await printPage.pdf({path:path.join(out,fileName),format:'A4',printBackground:true,preferCSSPageSize:true});
   await printPage.close();
  }

  // Crossing section boundaries must not reset a selected frame or merge independent groups.
  const transferred=[];
  for(const placement of ['no collision','adjacent groups','separated groups']){
   const info=await createDoc('Перенос карусели: '+placement);
   const [source,target]=info.doc.blocks,[first,second,third,fourth]=source.items.slice(1,5);
   const sharedId='independent-carousel',layoutGroup={id:sharedId,mode:'carousel'};
   first.layoutGroup=second.layoutGroup=layoutGroup;
   source.items=[source.items[0],first,second];
   const beforeTarget=target.items[0];
   if(placement!=='no collision'){
    third.layoutGroup=fourth.layoutGroup=layoutGroup;
    target.items=placement==='adjacent groups'?[third,fourth,beforeTarget]:[beforeTarget,third,fourth];
   }
   await loadDoc(info);await save();
   const before=await docState(),visible=id=>p.locator('[data-ms-object="'+id+'"]').isVisible();
   const next=p.locator('[data-ms-object="'+first.id+'"]').locator('..').getByRole('button',{name:'Следующая иллюстрация'});
   await next.click();assert.equal(await visible(second.id),true);
   await actionMenu(second.id,'[data-ms-object-action=down]');await validate();
   const after=await docState(),movedId=after.blocks[1].items[0].layoutGroup.id;
   const expected=structuredClone(before),[expectedSource,expectedTarget]=expected.blocks;
   expectedTarget.collapsed=false;
   expectedTarget.items.unshift(...expectedSource.items.splice(-2).map(item=>({...item,layoutGroup:{...item.layoutGroup,id:movedId}})));
   if(placement==='no collision')assert.equal(movedId,sharedId,'no need to rename a group without collisions');
   else assert.notEqual(movedId,sharedId,'the transferred group must not reuse the destination ID');
   assert.deepEqual(comparable(after),comparable(expected),'transfer preserves order, membership, content and object IDs');
   assert.equal(await visible(second.id),true,'moving to the next section keeps the selected frame');
   if(placement!=='no collision')assert.equal(await visible(third.id),true,'the destination carousel has its own selected frame');
   await p.locator('[data-ms=undo]').click();await validate();
   assert.deepEqual(comparable(await docState()),comparable(before));
   assert.equal(await visible(second.id),true,'undo keeps the selected frame in the original section');
   await p.locator('[data-ms=redo]').click();await validate();
   assert.deepEqual(comparable(await docState()),comparable(after));
   assert.equal(await visible(second.id),true,'redo keeps the selected frame in the destination section');
   await actionMenu(second.id,'[data-ms-object-action=up]');await validate();
   assert.equal((await docState()).blocks[0].items.at(-1).id,second.id,'move back through the same boundary');
   assert.equal(await visible(second.id),true,'moving to the previous section also keeps the selected frame');
   await p.locator('[data-ms=undo]').click();await validate();await save();
   assert.deepEqual(comparable(await storedDoc(info.doc.id)),comparable(after));
   await reopen(info.doc.id);assert.deepEqual(comparable(await docState()),comparable(after),'save/reopen preserves the moved groups');
   transferred.push(after);
  }

  // Main UI scenario: size controls, member order, whole-group movement, membership and carousel.
  const main=await createDoc('Приёмка групп иллюстраций — интерфейс');await loadDoc(main);await groupAll(main.ids);
  // A rejected insert must leave even transient editor state untouched.
  assert.equal(await p.evaluate(id=>{
   const s=materialSession, snapshot=()=>JSON.stringify([s.doc,s.active,s.bookmark,s.undo,s.redo,s.baseline,s.dirty,s.carousel]);
   const before=snapshot();
   try{materialInsert([{...materialText(),id}],id);}catch{}
   return before===snapshot();
  },main.ids[1]),true,'duplicate ID rejected atomically');
  await p.evaluate(id=>{materialSession.active=id;materialInsert([materialText()]);},main.ids[1]);
  await validate();await p.evaluate(()=>materialHistory('undo'));
  await actionMenu(main.ids[1],'[data-ms-object-action=copy]');
  const copied=(await docState()).blocks[0].items[5],original=(await docState()).blocks[0].items[2];
  assert.notEqual(copied.id,original.id);
  const {layoutGroup,...single}=original;assert.deepEqual(copied,{...single,id:copied.id});
  await p.evaluate(()=>materialHistory('undo'));
  await p.evaluate(()=>materialBlockOperation(materialSession.doc.blocks[0],'duplicate'));
  const [a,b]=(await docState()).blocks;await validate();
  assert.deepEqual(b.items.map(({id,...item})=>item),a.items.map(({id,...item})=>item));
  await p.evaluate(()=>materialHistory('undo'));await save();
  const groupId=(await docState()).blocks[0].items.find(item=>item.id===main.ids[0]).layoutGroup.id;
  let widths=await p.locator('.ms-illustration-group[data-layout=row]>.ms-object').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
  assert.ok(widths.every(width=>Math.abs(width-widths[0])<2),'equal widths should distribute an equal row evenly');
  await p.screenshot({path:path.join(out,'01-row-four-illustrations.png')});

  await p.locator('[data-ms-object="'+main.ids[0]+'"] figure').click();
  assert.ok(await p.locator('.ms-segmented button').evaluateAll(bs=>bs.length===3&&bs.every(b=>b.scrollWidth<=b.clientWidth)));
  const before=await widthOf(main.ids[0]);
  assert.equal((await p.locator('[data-science=width-label]').innerText()).trim(),'Размер в ряду');
  assert.equal(await p.locator('[data-science=width-unit]').isHidden(),true);
  assert.match(await p.locator('.ms-property-hint').innerText(),/Относительно соседних/);
  await p.locator('[data-science=width]').fill('25');await p.locator('[data-science=width]').press('Tab');await save();
  const narrow=await widthOf(main.ids[0]);assert.ok(narrow<before*.7,'lowering one member size must reduce its visible share');
  await p.locator('[data-ms-object="'+main.ids[0]+'"] figure').click();
  await p.locator('[data-science=width]').fill('100');await p.locator('[data-science=width]').press('Tab');await save();
  const wider=await widthOf(main.ids[0]);assert.ok(wider>before*1.25,'raising one member size must visibly enlarge its share');
  const widthState=await docState();assert.equal(widthState.blocks[0].items.find(item=>item.id===main.ids[0]).width,100);
  assert.equal(widthState.blocks[0].items.find(item=>item.id===main.ids[1]).width,58,'changing one figure must leave the others unchanged');
  await p.screenshot({path:path.join(out,'05-row-individual-sizes.png')});

  // Accessible per-member ordering is separate from movement of the whole group.
  await actionMenu(main.ids[2],'[data-ms-member-action=later]');
  assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[3],main.ids[2]]);
  await p.screenshot({path:path.join(out,'03-row-reordered.png')});
  await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
  assert.equal(await p.locator('[data-ms-object="'+main.ids[0]+'"] [data-ms-member-action=earlier]').isDisabled(),true,'first member cannot move earlier');
  await p.locator('[data-ms-object="'+main.ids[2]+'"] .ms-object-menu summary').click();
  assert.equal(await p.locator('[data-ms-object="'+main.ids[2]+'"] [data-ms-member-action=later]').isDisabled(),true,'last member cannot move later');
  await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
  await p.locator('[data-ms-object="'+main.ids[0]+'"] [data-ms-member-action=later]').click();
  assert.deepEqual(await groupOrder(groupId),[main.ids[1],main.ids[0],main.ids[3],main.ids[2]],'repeated member moves must apply to the selected illustration');
  await p.locator('[data-ms=undo]').click();await validate();
  assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[3],main.ids[2]]);
  await p.locator('[data-ms=redo]').click();await validate();
  assert.deepEqual(await groupOrder(groupId),[main.ids[1],main.ids[0],main.ids[3],main.ids[2]]);
  await p.locator('[data-ms=undo]').click();await validate();
  await actionMenu(main.ids[2],'[data-ms-member-action=earlier]');
  assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[2],main.ids[3]],'the last member can move earlier');
  await p.locator('[data-ms=undo]').click();await validate();assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[3],main.ids[2]]);
  await p.locator('[data-ms=redo]').click();await validate();assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[2],main.ids[3]]);
  await p.locator('[data-ms=undo]').click();await validate();
  await p.locator('[data-ms=undo]').click();await validate();
  assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[2],main.ids[3]],'undo restores the original first, middle and last order');

  // The item menu labels whole-row movement explicitly. Move across text and section boundaries.
  await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
  assert.ok(await p.getByRole('button',{name:'Переместить группу выше',exact:true}).count());
  await p.getByRole('button',{name:'Переместить группу выше',exact:true}).click();await validate();
  assert.equal((await docState()).blocks[0].items[0].id,main.ids[0]);
  await p.locator('[data-ms=undo]').click();await validate();
  assert.equal((await docState()).blocks[0].items[1].id,main.ids[0]);
  await p.locator('[data-ms=redo]').click();await validate();
  for(let i=0;i<3;i++){
   await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
   await p.getByRole('button',{name:'Переместить группу ниже',exact:true}).click();await validate();
  }
  assert.equal((await docState()).blocks[1].items[0].id,main.ids[0],'moving the group across a section boundary keeps the whole group together');
  assert.deepEqual(await groupOrder(groupId),[main.ids[0],main.ids[1],main.ids[2],main.ids[3]]);
  await p.locator('[data-ms=undo]').click();await validate();
  await p.locator('[data-ms=redo]').click();await validate();
  await p.locator('[data-ms=undo]').click();await validate();
  await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
  await p.getByRole('button',{name:'Переместить группу выше',exact:true}).click();await validate();
  assert.equal((await docState()).blocks[0].items[1].id,main.ids[0]);

  // Deleting a participant is distinct from extraction; cancellation keeps it intact.
  const beforeDelete=await docState();
  p.once('dialog',dialog=>dialog.dismiss());await actionMenu(main.ids[3],'[data-ms-object-action=remove]');await validate();
  assert.deepEqual(comparable(await docState()),comparable(beforeDelete),'cancelling removal must leave every object untouched');
  p.once('dialog',dialog=>dialog.accept());await actionMenu(main.ids[3],'[data-ms-object-action=remove]');await validate();
  assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),3);
  assert.equal((await docState()).blocks.flatMap(block=>block.items).some(item=>item.id===main.ids[3]),false,'confirmed deletion removes only the chosen participant');
  await p.locator('[data-ms=undo]').click();await validate();assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),4);
  await p.locator('[data-ms=redo]').click();await validate();assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),3);
  await p.locator('[data-ms=undo]').click();await validate();assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),4);
  await p.locator('[data-ms=undo]').click();await validate();
  // Return the group to its original position after the prefix text.
  await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
  await p.getByRole('button',{name:'Переместить группу выше',exact:true}).click();await validate();
  assert.equal((await docState()).blocks[0].items[1].id,main.ids[0]);

  // Extracting and rejoining a member adds/removes a participant without breaking the remaining group.
  await actionMenu(main.ids[1],'[data-ms-layout-action=ungroup]');await validate();
  assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),3);
  const detached=await docState();assert.equal(detached.blocks[0].items.find(item=>item.id===main.ids[1]).layoutGroup,undefined);
  await p.locator('[data-ms=undo]').click();await validate();assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),4);
  await p.locator('[data-ms=redo]').click();await validate();
  await joinWithPrevious(main.ids[1]);
  assert.equal((await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count()),4);
  await p.locator('[data-ms=undo]').click();await validate();
  await p.locator('[data-ms=redo]').click();await validate();

  // Convert the group to a carousel, reorder the visible frame, and retain selection by object ID.
  await p.locator('[data-ms-object="'+main.ids[0]+'"] .ms-object-menu summary').click();
  await p.getByRole('button',{name:'Показать карусель',exact:true}).click();await validate();
  const carousel=p.locator('.ms-illustration-group[data-layout=carousel]');await carousel.waitFor();
  await p.locator('[data-ms=undo]').click();await p.locator('.ms-illustration-group[data-layout=row]').waitFor();await validate();
  await p.locator('[data-ms=redo]').click();await p.locator('.ms-illustration-group[data-layout=carousel]').waitFor();await validate();
  assert.equal(await carousel.locator('.ms-object:visible').getAttribute('data-ms-object'),main.ids[0]);
  await carousel.locator('[aria-label="Следующая иллюстрация"]').click();await carousel.locator('[aria-label="Следующая иллюстрация"]').click();
  const carouselOrder=await groupOrder(groupId),movingFrame=carouselOrder[2];
  assert.equal(await carousel.locator('.ms-object:visible').getAttribute('data-ms-object'),movingFrame);
  await actionMenu(movingFrame,'[data-ms-member-action=later]');
  assert.deepEqual(await groupOrder(groupId),[carouselOrder[0],carouselOrder[1],carouselOrder[3],carouselOrder[2]]);
  assert.equal(await p.locator('.ms-illustration-group[data-layout=carousel] .ms-object:visible').getAttribute('data-ms-object'),movingFrame,'the active carousel frame must follow its ID after reordering');
  await p.locator('[data-ms=undo]').click();await validate();assert.deepEqual(await groupOrder(groupId),carouselOrder);
  assert.equal(await p.locator('.ms-illustration-group[data-layout=carousel] .ms-object:visible').getAttribute('data-ms-object'),movingFrame,'undo keeps the selected frame by ID');
  await p.locator('[data-ms=redo]').click();await validate();
  await p.screenshot({path:path.join(out,'04-carousel-reordered.png')});
  const carouselCaptions=await p.evaluate(()=>materialSession.doc.blocks[0].items.filter(item=>item.layoutGroup?.mode==='carousel').map(item=>item.caption));
  await assertPrintedOrder(carouselCaptions);
  await p.locator('[data-ms=read]').click();await p.locator('.ms-reading-page').waitFor();
  assert.deepEqual(await p.locator('.ms-reading-page figcaption').allTextContents(),carouselCaptions,'reading mode must follow carousel object order');
  await p.locator('[data-ms=back]').click();await p.locator('.ms-illustration-group[data-layout=carousel]').waitFor();
  await p.locator('[data-ms-object="'+movingFrame+'"] .ms-object-menu summary').click();
  await p.getByRole('button',{name:'Показать рядом',exact:true}).click();await validate();
  assert.equal(await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count(),4,'carousel converts back to a row');
  await p.locator('[data-ms=undo]').click();await p.locator('.ms-illustration-group[data-layout=carousel]').waitFor();await validate();
  await p.locator('[data-ms=redo]').click();await p.locator('.ms-illustration-group[data-layout=row]').waitFor();await validate();

  // Small workspaces keep the row and its members inside the document page.
  for(const [width,height] of [[1280,800],[1024,768],[800,900],[640,900]]){
   await p.setViewportSize({width,height});
   const bounds=await p.locator('.ms-illustration-group[data-layout=row]').evaluate(group=>{
    const page=group.closest('.ms-page').getBoundingClientRect(),box=group.getBoundingClientRect();
    return {pageLeft:page.left,pageRight:page.right,left:box.left,right:box.right,members:[...group.children].map(node=>{const r=node.getBoundingClientRect();return [r.left,r.right];})};
   });
   assert.ok(bounds.left>=bounds.pageLeft-1&&bounds.right<=bounds.pageRight+1,`row must stay inside the page at ${width}px`);
   assert.ok(bounds.members.every(([left,right])=>left>=bounds.left-1&&right<=bounds.right+1),`each illustration must stay in the row at ${width}px`);
  }
  await p.setViewportSize({width:1600,height:1000});
  await save();

  // Extract every member position from a fresh four-object group; save and reopen each resulting state.
  let middleResult=null,middleInfo=null,middleExpected=null,middleGroupId=null;
  for(const targetIndex of [0,1,2,3]){
   const info=await createDoc('Приёмка извлечения позиции '+(targetIndex+1));await loadDoc(info);await groupAll(info.ids);
   const beforeState=await docState();const group=beforeState.blocks[0].items.find(item=>item.id===info.ids[0]).layoutGroup;const target=info.ids[targetIndex];
   await actionMenu(target,'[data-ms-layout-action=ungroup]');await validate();
   const afterState=await docState(),expected=ungroupExpected(beforeState,target);expected.updatedAt=afterState.updatedAt;
   assert.deepEqual(comparable(afterState),comparable(expected),`extracting item ${targetIndex+1} must move it after the intact group without changing payloads`);
   const orderedIds=afterState.blocks[0].items.map(item=>item.id);
   const groupStart=orderedIds.indexOf(info.ids.find(id=>id!==target&&afterState.blocks[0].items.find(item=>item.id===id).layoutGroup));
   const remaining=info.ids.filter(id=>id!==target);
   assert.deepEqual(orderedIds.slice(groupStart,groupStart+remaining.length),remaining,'remaining group members keep their relative order');
   assert.deepEqual(await groupOrder(group.id),remaining,'detached object must not retain group membership');
   await save();
   const stored=await storedDoc(info.doc.id);assert.deepEqual(comparable(stored),comparable(afterState),'autosave must persist the complete valid material');
   await assertPrintedOrder(afterState.blocks.flatMap(block=>block.items.filter(item=>visualKinds.has(item.kind)).map(item=>item.caption)));

   if(targetIndex===1){
    middleResult=afterState;middleInfo=info;middleExpected=expected;middleGroupId=group.id;
    await makePrintPDF('middle-extracted-print.pdf');
    await p.setViewportSize({width:1600,height:1200});await p.locator('.ms-scroll').evaluate(scroll=>scroll.scrollTop=0);
    await p.screenshot({path:path.join(out,'02-middle-extracted.png')});await p.setViewportSize({width:1600,height:1000});
    // Undo is the separate cancellation check; Redo must restore the extracted state.
    await p.locator('[data-ms=undo]').click();await validate();
    const undone=await docState();assert.deepEqual(comparable(undone),comparable(beforeState),'undo cancels the extraction completely');await save();
    await p.locator('[data-ms=redo]').click();await validate();
    const redone=await docState();assert.deepEqual(comparable(redone),comparable(afterState),'redo restores the extracted order and group');await save();

    const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-ms=export]').click()]);
    const qmaterialPath=path.join(out,'middle-extracted.qmaterial');await download.saveAs(qmaterialPath);
    const exported=JSON.parse(fs.readFileSync(qmaterialPath,'utf8'));assert.deepEqual(comparable(exported),comparable(afterState),'QMATERIAL export preserves every object and group parameter');
    const archive=await p.evaluate(()=>materialMakeArchive());const archivePath=path.join(out,'studio-archive.qmcatalog');fs.writeFileSync(archivePath,archive);

    const imported=await browser.newPage({viewport:{width:1600,height:1000},offline:true});imported.on('pageerror',error=>errors.push(error.message));
    await imported.goto(url);await imported.locator('.global-bar [data-target=studio]').click();await imported.locator('[data-ms=list]').waitFor();
    await imported.locator('#material-file').setInputFiles(qmaterialPath);await imported.waitForFunction(id=>materialSession.doc?.id===id,middleInfo.doc.id);
    const qmDoc=await imported.evaluate(()=>structuredClone(materialSession.doc));assert.deepEqual(comparable(qmDoc),comparable(afterState),'QMATERIAL import round-trips the extracted document');

    const archived=await browser.newPage({viewport:{width:1600,height:1000},offline:true});archived.on('pageerror',error=>errors.push(error.message));
    await archived.goto(url);await archived.locator('.global-bar [data-target=studio]').click();await archived.locator('[data-ms=list]').waitFor();
    const archiveConfirm=archived.waitForEvent('dialog').then(dialog=>dialog.accept());
    await Promise.all([archived.locator('[data-ms=archive-file]').setInputFiles(archivePath),archiveConfirm]);
    await archived.waitForFunction(async ids=>{const rows=await Promise.all(ids.map(id=>materialStore('get',{id})));return rows.every(Boolean);},[middleInfo.doc.id,...transferred.map(doc=>doc.id)]);
    const archiveState=await archived.evaluate(async id=>({record:await materialStore('get',{id}),rows:materialSession.rows.map(row=>row.id),status:materialControl('status')?.innerText}),middleInfo.doc.id);
    assert.ok(archiveState.record,`Studio archive should restore the document. Rows: ${archiveState.rows.join(',')}; status: ${archiveState.status}`);
    assert.deepEqual(comparable(archiveState.record.doc),comparable(afterState),'Studio archive restores the complete extracted document');
    for(const doc of transferred){
     const record=await archived.evaluate(id=>materialStore('get',{id}),doc.id);
     assert.deepEqual(comparable(record.doc),comparable(doc),'Studio archive restores moved groups and their object IDs');
    }
    await imported.close();await archived.close();
   }
   await reopen(info.doc.id);const reopened=await docState();assert.deepEqual(comparable(reopened),comparable(afterState),`reopening extraction ${targetIndex+1} must preserve IDs, payloads and order`);
   if(targetIndex===1){await p.setViewportSize({width:1600,height:1200});await p.locator('.ms-scroll').evaluate(scroll=>scroll.scrollTop=0);await p.screenshot({path:path.join(out,'06-reopened-middle-extraction.png')});await p.setViewportSize({width:1600,height:1000});}
  }
  assert.ok(middleResult&&middleExpected&&middleGroupId&&middleInfo);

  // Extracting one member from a pair promotes the remaining member to a standalone illustration.
  const pair=await createDoc('Приёмка извлечения из пары');await loadDoc(pair);
  await joinWithPrevious(pair.ids[1]);await validate();await save();
  const pairBefore=await docState(),pairId=pairBefore.blocks[0].items.find(item=>item.id===pair.ids[0]).layoutGroup.id;
  await actionMenu(pair.ids[0],'[data-ms-layout-action=ungroup]');await validate();
  const pairAfter=await docState(),pairExpected=ungroupExpected(pairBefore,pair.ids[0]);pairExpected.updatedAt=pairAfter.updatedAt;
  assert.deepEqual(comparable(pairAfter),comparable(pairExpected));
  assert.equal(pairAfter.blocks[0].items.find(item=>item.id===pair.ids[1]).layoutGroup,undefined,'the lone former partner must become standalone');
  assert.equal(pairAfter.blocks.flatMap(block=>block.items).filter(item=>item.layoutGroup?.id===pairId).length,0);
  await save();await reopen(pair.doc.id);assert.deepEqual(comparable(await docState()),comparable(pairAfter));

  // A legacy QMATERIAL without layoutGroup remains a vertical sequence after reopening.
  const legacy=await createDoc('Старый QMATERIAL без группировки');await loadDoc(legacy);await save();await reopen(legacy.doc.id);
  assert.equal((await p.locator('.ms-illustration-group').count()),0);
  assert.deepEqual((await docState()).blocks[0].items.slice(1,5).map(item=>item.id),legacy.ids);
  assert.deepEqual(errors,[],'Chromium should report no page errors');

  console.log(JSON.stringify({result:'PASS',scenarios:['four positions extracted and reopened','pair extraction','undo/redo','group member and whole-group movement','cross-section carousel moves with and without colliding IDs','row/carousel conversion and frame identity','individual relative sizes','add/remove members','reading and print order','QMATERIAL export/import','Studio archive restore','legacy QMATERIAL','reduced workspaces'],screenshots:out},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
