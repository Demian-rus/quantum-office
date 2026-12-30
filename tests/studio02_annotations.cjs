const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
async function main(){
 const browser=await chromium.launch(),out=path.resolve(process.env.QO_STUDIO02_OUT||'evidence/studio-02/run');fs.mkdirSync(out,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900},offline:true});page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await page.locator('.global-bar [data-target=studio]').click();
  const original=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=960;c.height=540;
   const x=c.getContext('2d');x.fillStyle='#f3f6f8';x.fillRect(0,0,960,540);x.fillStyle='white';x.fillRect(40,30,880,480);
   x.fillStyle='#3d637b';x.beginPath();x.arc(100,88,28,0,Math.PI*2);x.fill();
   x.fillStyle='#19374c';x.font='bold 24px Arial';x.fillText('Учебный аккаунт',148,98);
   x.font='bold 36px Georgia';x.fillText('Период математического маятника',76,200);
   x.font='25px Georgia';x.fillText('Десять полных колебаний занимают 14,2 секунды.',76,268);
   x.fillText('Как определить период одного колебания?',76,320);
   x.fillStyle='#1d7055';x.fillRect(76,375,5,63);x.fillText('T = t / N = 1,42 с',105,417);
   return c.toDataURL('image/png');
  });
  const author=await page.evaluate(data=>{
   const d=materialNew('post');d.title='Как прочитать результат опыта с маятником';const b=d.blocks[0];b.title='Разбор учебной публикации';
   b.items[0].source='Сначала выделим число колебаний и полное время. Деление времени серии на число полных колебаний даёт период.';
   b.items.push({id:materialId(),kind:'image',data,align:'center',width:90,caption:'Разбор измерения периода. Исходная публикация — учебный пример.'});
   return d;
  },original);
  const open=async d=>{await page.locator('#material-file').setInputFiles({name:'example.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,d.id);};
  await open(author);
  const figure=page.locator('.ms-image-object figure').first();
  await figure.dblclick();
  const editor=page.locator('.ms-illustration'),ie=k=>editor.locator('[data-ie="'+k+'"]'),tool=k=>editor.locator('[data-tool="'+k+'"]');
  const prop=k=>editor.locator('[data-layer-prop="'+k+'"]');
  await ie('size').filter({hasText:'960'}).waitFor();
  async function draw(k,x1,y1,x2,y2){
   await tool(k).click();const r=await editor.locator('canvas').boundingBox();
   await page.mouse.move(r.x+x1*r.width,r.y+y1*r.height);await page.mouse.down();await page.mouse.move(r.x+x2*r.width,r.y+y2*r.height,{steps:5});await page.mouse.up();
  }
  await draw('marker',.09,.49,.64,.49);await draw('arrow',.79,.66,.61,.5);await draw('both',.77,.74,.41,.74);
  await draw('text',.11,.86,.11,.86);await prop('text').fill('Период одного колебания');await prop('text').press('Tab');
  await draw('number',.68,.81,.72,.88);
  await tool('select').click();
  await editor.locator('.ie-selection').waitFor();
  await ie('undo').click();await ie('redo').click();
  await page.screenshot({path:path.join(out,'annotations.png')});
  await draw('blur',.14,.10,.39,.21);await draw('pixel',.06,.08,.14,.24);
  await draw('cover',.06,.08,.42,.24);
  const pick=()=>editor.locator('.ie-layer').filter({has:page.locator('[data-layer-id][aria-pressed=true]')});
  const privacyPixel=()=>editor.locator('canvas').evaluate(c=>[...c.getContext('2d').getImageData(100,88,1,1).data]);
  assert.deepEqual(await privacyPixel(),[37,49,59,255]);
  await pick().locator('[data-layer-toggle=hidden]').click();assert.notDeepEqual(await privacyPixel(),[37,49,59,255]);
  await pick().locator('[data-layer-toggle=hidden]').click();await pick().locator('[data-layer-toggle=locked]').click();
  assert.ok(await editor.locator('[data-layer-action=delete]').isDisabled());await pick().locator('[data-layer-toggle=locked]').click();
  const count=await editor.locator('.ie-layer').count();await editor.locator('[data-layer-action=copy]').click();
  assert.equal(await editor.locator('.ie-layer').count(),count+1);await editor.locator('[data-layer-action=down]').click();await editor.locator('[data-layer-action=delete]').click();
  await editor.locator('.ie-layer button[data-layer-id]').first().click();await page.screenshot({path:path.join(out,'layers.png')});
  await ie('crop').click();const h=await editor.locator('[data-handle=se]').boundingBox();
  await page.mouse.move(h.x+4,h.y+4);await page.mouse.down();await page.mouse.move(h.x-14,h.y-10,{steps:4});await page.mouse.up();
  async function exported(key,file){
   await editor.locator('.ie-export summary').click();const wait=page.waitForEvent('download');await editor.locator('[data-save="'+key+'"]').click();
   const result=await wait;return fs.readFileSync(await result.path());
  }
  const raw=await exported('original');assert.deepEqual(raw,Buffer.from(original.split(',')[1],'base64'));
  const png=await exported('png'),jpg=await exported('jpeg');
  fs.writeFileSync(path.join(out,'pendulum-annotated.png'),png);
  let offset=8;while(offset<png.length){const n=png.readUInt32BE(offset),kind=png.toString('ascii',offset+4,offset+8);
   assert.ok(['IHDR','IDAT','IEND','sRGB','iCCP','pHYs','cHRM','gAMA','sBIT'].includes(kind),kind);
   offset+=12+n;if(kind==='IEND')break;
  }assert.equal(offset,png.length);
  const sizes=[];
  for(const [mime,bytes] of [['image/png',png],['image/jpeg',jpg]]){
   const result=await page.evaluate(async({mime,data})=>{const img=new Image();img.src='data:'+mime+';base64,'+data;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    return {w:img.width,h:img.height,pixel:[...ctx.getImageData(100,88,1,1).data]};
   },{mime,data:bytes.toString('base64')});sizes.push([result.w,result.h]);
   assert.ok(result.w>900&&result.w<960&&result.h<540);assert.ok(result.pixel.every((v,i)=>Math.abs(v-[37,49,59,255][i])<3));
  }assert.deepEqual(sizes[0],sizes[1]);
  const project=JSON.parse(await exported('project'));assert.equal(project.blocks[0].items[0].illustration.original,original);
  await ie('apply').click();await page.evaluate(()=>materialFlush());
  const saved=await page.evaluate(()=>structuredClone(materialSession.doc));
  const entry=saved.blocks[0].items[1];assert.deepEqual(entry.illustration.layers.map(o=>o.effect||o.tool),['marker','arrow','both','text','number','blur','pixel','cover']);
  assert.equal(entry.illustration.layers[3].text,'Период одного колебания');assert.equal(entry.illustration.original,original);
  await figure.dblclick();await ie('size').filter({hasText:'px'}).waitFor();await tool('select').click();
  const bounds=await editor.locator('canvas').boundingBox();
  await page.mouse.click(bounds.x+bounds.width*.13,bounds.y+bounds.height*.85);
  await page.keyboard.press('Delete');await page.keyboard.press('Control+z');await ie('cancel').click();
  assert.deepEqual(await page.evaluate(()=>structuredClone(materialSession.doc)),saved);
  await page.locator('[data-ms=read]').click();await page.locator('.ms-reading-page img').waitFor();await page.locator('#toast.active').waitFor({state:'hidden'});await page.screenshot({path:path.join(out,'material.png')});await page.evaluate(()=>materialDraw());
  fs.writeFileSync(path.join(out,'publication.qmaterial'),JSON.stringify(saved,null,2));
  const lecture=await page.evaluate(saved=>{
   const d=materialNew('lecture');d.title='Время серии и период колебания';const sec=d.blocks[0];sec.title='Метод измерения';
   sec.items[0].source='Сравним исходную постановку опыта и вычисление периода. Первая иллюстрация выделяет измеряемые величины, вторая показывает строку результата.';
   const item=saved.blocks[0].items.find(i=>i.kind==='image');const first=materialCopyItem(item),second=materialCopyItem(item);
   second.caption='Время одного полного колебания';sec.items.push(first,second);
   sec.items.push({id:materialId(),kind:'graph',model:{xmin:0,xmax:10,ymin:0,ymax:16,step:2,xlabel:'Число колебаний N',ylabel:'Время t, с',coordinateMode:'custom',grid:true,connected:true,smooth:false,points:[{x:0,y:0,label:''},{x:5,y:7.1,label:''},{x:10,y:14.2,label:''}],elements:[]}});
   return d;
  },saved);
  await open(lecture);const second=page.locator('.ms-image-object figure').nth(1);await second.dblclick();
  await ie('size').filter({hasText:'px'}).waitFor();await ie('ratio').selectOption('1');await ie('apply').click();
  await page.evaluate(()=>materialFlush());const updated=await page.evaluate(()=>structuredClone(materialSession.doc));
  assert.deepEqual(updated.blocks[0].items[1],lecture.blocks[0].items[1]);assert.notDeepEqual(updated.blocks[0].items[1].data,updated.blocks[0].items[2].data);
  fs.writeFileSync(path.join(out,'lecture.qmaterial'),JSON.stringify(updated,null,2));
  assert.deepEqual(errors,[]);console.log('PASS editable objects, original pixels, properties, undo/redo, cancel');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
