/** PS01 unified document paint and transparent raster export. */
export function psExportSize(page,maxWidth=null){
 const dpi=Number(page.dpi)||96,physical=page.unit==='mm'&&Number(page.physicalWidthMM)>0&&Number(page.physicalHeightMM)>0;
 let width=physical?Math.round(page.physicalWidthMM*dpi/25.4):(page.exportWidth??page.width),height=physical?Math.round(page.physicalHeightMM*dpi/25.4):(page.exportHeight??page.height);
 if(maxWidth){const f=Math.min(1,maxWidth/Math.max(width,height));width=Math.max(1,Math.round(width*f));height=Math.max(1,Math.round(height*f));}
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>40000000||width>16384||height>16384)throw Error('Размер экспорта превышает безопасный предел.');
 return {width,height,dpi,pointsWidth:physical?page.physicalWidthMM*72/25.4:width*72/dpi,pointsHeight:physical?page.physicalHeightMM*72/25.4:height*72/dpi};
}
export function qoPsPaintPageContent(ctx,page,overlay=false,baseImage=null){
 const w=page.width,h=page.height;ctx.clearRect(0,0,w,h);
 if(!page.transparent){ctx.save();ctx.globalAlpha=page.backgroundOpacity??1;ctx.fillStyle=page.bg||'#ffffff';ctx.fillRect(0,0,w,h);if(page.backgroundStyle&&typeof psPaintBackdrop==='function'){let bgImage=qoPhotoImages.get(page.backgroundStyle.photoSrc);if(!bgImage&&page.backgroundStyle.photoSrc){bgImage=new Image();bgImage.onload=()=>qoPhotoRender();bgImage.src=page.backgroundStyle.photoSrc;qoPhotoImages.set(page.backgroundStyle.photoSrc,bgImage);}psPaintBackdrop(ctx,page.backgroundStyle,w,h,bgImage?.complete&&bgImage.naturalWidth?bgImage:null);}ctx.restore();}
 if(baseImage?.naturalWidth){ctx.save();const a=page.adjust||{};ctx.filter='brightness('+(a.brightness??100)+'%) contrast('+(a.contrast??100)+'%) saturate('+(a.saturation??100)+'%)';const f=Math.min(w/baseImage.naturalWidth,h/baseImage.naturalHeight);const iw=baseImage.naturalWidth*f,ih=baseImage.naturalHeight*f;ctx.drawImage(baseImage,(w-iw)/2,(h-ih)/2,iw,ih);ctx.restore();}
 for(const o of page.strokes||[]) qoPhotoDrawObject(ctx,o,overlay);
}
let psRenderChain=Promise.resolve();
export function psRenderPage(page,opts={}){
 const task=psRenderChain.then(async()=>{
  const size=psExportSize(page,opts.maxWidth),width=opts.width??size.width,height=opts.height??size.height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>40000000)throw Error('Недопустимый размер растра');
  const sources=[...new Set([page.imageSrc,page.backgroundStyle?.photoSrc,...(page.strokes||[]).filter(o=>o.tool==='image'&&!o.hidden).map(o=>o.src)].filter(Boolean))],loaded=[],resolved=new Map();
  const image=async src=>{let img=qoPhotoImages.get(src);if(!img){img=new Image();img.src=src;qoPhotoImages.set(src,img);loaded.push(src);}if(typeof img.decode==='function')await img.decode();else if(!img.complete)await new Promise((ok,fail)=>{img.addEventListener('load',ok,{once:true});img.addEventListener('error',fail,{once:true});});if(!img.naturalWidth)throw Error('Не удалось декодировать изображение проекта');resolved.set(src,img);return img;};
  try{
   await Promise.all(sources.map(image));
   if(typeof psTypeLoadFor==='function'){const missing=await psTypeLoadFor(page.strokes||[]);if(!opts.maxWidth&&missing.length)throw Error('Недоступный шрифт: '+missing.join(', ')+'. Выберите установленный шрифт перед экспортом.');}
   if(document.fonts){await Promise.all((page.strokes||[]).filter(o=>o.tool==='text'&&!o.hidden).map(o=>document.fonts.load(qoPhotoFont(o),o.text||'Ёж')));await document.fonts.ready;}
   const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(!ctx)throw Error('Рендерер недоступен');
   for(const [src,img] of resolved){if(!qoPhotoImages.has(src))loaded.push(src);qoPhotoImages.set(src,img);}
   ctx.save();ctx.scale(width/page.width,height/page.height);qoPsPaintPageContent(ctx,page,false,page.imageSrc?qoPhotoImages.get(page.imageSrc):null);ctx.restore();
   if(opts.background){ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle=opts.background;ctx.fillRect(0,0,width,height);ctx.restore();}
   return c;
  }finally{const live=new Set([qoPhotoImageSrc,psLivePage().backgroundStyle?.photoSrc,...qoPhotoStrokes.filter(o=>o.tool==='image').map(o=>o.src)]);for(const src of loaded)if(!live.has(src))qoPhotoImages.delete(src);}
 });
 psRenderChain=task.catch(()=>{});return task;
}
function psCrc32(bytes){
 let crc=0xffffffff;
 for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
export function psRasterDensity(bytes,type,dpi){
 if(!Number.isFinite(dpi)||dpi<1||dpi>1200)return bytes;
 if(type==='image/png'){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),chunk=new Uint8Array(21),cv=new DataView(chunk.buffer);
  cv.setUint32(0,9);chunk.set([112,72,89,115],4);const ppm=Math.round(dpi/.0254);cv.setUint32(8,ppm);cv.setUint32(12,ppm);chunk[16]=1;cv.setUint32(17,psCrc32(chunk.subarray(4,17)));
  if(bytes.length<33||view.getUint32(0)!==0x89504e47||view.getUint32(4)!==0x0d0a1a0a)return bytes;
  const pieces=[bytes.subarray(0,8)];let pos=8,added=false,total=8;
  while(pos+12<=bytes.length){const n=view.getUint32(pos),end=pos+n+12;if(end>bytes.length)return bytes;const kind=view.getUint32(pos+4);
   if(kind!==0x70485973){pieces.push(bytes.subarray(pos,end));total+=end-pos;if(kind===0x49484452&&!added){pieces.push(chunk);total+=chunk.length;added=true;}}
   pos=end;
  }
  if(pos!==bytes.length||!added)return bytes;const out=new Uint8Array(total);let at=0;for(const part of pieces){out.set(part,at);at+=part.length;}return out;
 }
 if(type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216){
  const n=Math.round(dpi),v=new Uint8Array(bytes);
  if(v.length>=20&&v[2]===255&&v[3]===224&&v[6]===74&&v[7]===70&&v[8]===73&&v[9]===70&&v[10]===0){
   v[13]=1;v[14]=n>>>8;v[15]=n&255;v[16]=n>>>8;v[17]=n&255;return v;
  }
  const header=new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,n>>>8,n&255,n>>>8,n&255,0,0]);const out=new Uint8Array(bytes.length+18);out.set(bytes.subarray(0,2));out.set(header,2);out.set(bytes.subarray(2),20);return out;
 }
 return bytes;
}
export async function psCanvasBlob(canvas,type='image/png',quality=.92,dpi=null){
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob&&blob.type===type?resolve(blob):reject(Error('Браузер не поддерживает '+type+' или не смог закодировать файл')),type,quality));
 if(dpi&&['image/png','image/jpeg'].includes(type))return new Blob([psRasterDensity(new Uint8Array(await blob.arrayBuffer()),type,dpi)],{type});
 return blob;
}
export function psExportNames(name,total,ext){
 const base=String(name||'Без названия').replace(/\.[^.]+$/,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim().slice(0,120)||'Photo';
 return Array.from({length:total},(_,i)=>base+(total>1?'-'+String(i+1).padStart(2,'0'):'')+'.'+ext);
}
/** Single artwork is named by its page; multi-page files and QSTUDIO retain project identity. */
export function psExportBaseName(projectName,page,all=false){
 const name=typeof page?.name==='string'?page.name.trim():'';
 return !all&&name&&!/^Страница\s+\d+(?:\s*·\s*копия)?$/i.test(name)?name:projectName;
}
export async function qoPsExportRun(format,opts={}){
 const pages=psProjectPages(),active=psProjectActiveId(),selected=opts.all?pages:pages.filter(p=>p.id===active);if(!selected.length)throw Error('Нет страниц для экспорта');
 if(!['png','jpeg','webp','pdf','zip'].includes(format))throw Error('Неизвестный формат экспорта');
 if(selected.reduce((sum,page)=>{const a=psExportSize(page);return sum+a.width*a.height},0)>160000000)throw Error('Серия слишком велика для безопасного экспорта. Экспортируйте страницы по отдельности.');
 const exportBase=psExportBaseName(qoPhotoFile,selected[0],!!opts.all||selected.length>1);
 const names=psExportNames(exportBase,selected.length,format==='jpeg'?'jpg':format==='zip'?'png':format),quality=Math.min(1,Math.max(.1,Number(opts.quality)||.92)),bg=/^#[0-9a-f]{6}$/i.test(opts.background||'')?opts.background:'#ffffff';
 if(format==='pdf'){const pdf=await PDFLib.PDFDocument.create();for(const page of selected){const size=psExportSize(page),c=await psRenderPage(page,{background:bg}),blob=await psCanvasBlob(c);const img=await pdf.embedPng(await blob.arrayBuffer());pdf.addPage([size.pointsWidth,size.pointsHeight]).drawImage(img,{x:0,y:0,width:size.pointsWidth,height:size.pointsHeight});c.width=c.height=1;}return await download(psExportNames(exportBase,1,'pdf')[0],await pdf.save(),'application/pdf');}
 if(format==='zip'||selected.length>1){const zip=new JSZip(),kind=format==='zip'?'png':format,type='image/'+kind;for(let i=0;i<selected.length;i++){const c=await psRenderPage(selected[i],{background:kind==='jpeg'||opts.flatten?bg:null});zip.file(names[i],await (await psCanvasBlob(c,type,quality,psExportSize(selected[i]).dpi)).arrayBuffer());c.width=c.height=1;}return await download(psExportNames(exportBase,1,'zip')[0],await zip.generateAsync({type:'blob'}),'application/zip');}
 if(!['png','jpeg','webp'].includes(format))throw Error('Неизвестный формат экспорта');
 const c=await psRenderPage(selected[0],{background:format==='jpeg'||opts.flatten?bg:null}),blob=await psCanvasBlob(c,'image/'+format,quality,psExportSize(selected[0]).dpi);c.width=c.height=1;return await download(names[0],blob,blob.type);
}
export function qoPsExportDialog(){
 if(document.getElementById('ps-export-dialog'))return;
 const prev=document.activeElement,dlg=document.createElement('dialog');dlg.id='ps-export-dialog';dlg.className='ps-export-dialog';
 const pages=psProjectPages(),active=pages.find(p=>p.id===psProjectActiveId())||pages[0],size=psExportSize(active);
 dlg.innerHTML='<form method="dialog" class="ps-export-form"><header><div><small>QUANTUM PHOTO / ВЫДАЧА</small><h2>Экспорт проекта</h2></div><button type="button" data-qo-command="command" data-ps-export-close aria-label="Закрыть">×</button></header><label>Формат<select id="ps-export-kind"><option value="png">PNG · прозрачность</option><option value="jpeg">JPG · фотография</option><option value="webp">WebP · компактный</option><option value="pdf">PDF · растровые страницы</option><option value="zip">ZIP · серия PNG</option></select></label><label>Страницы<select id="ps-export-scope"><option value="current">Текущая</option><option value="all">Все ('+pages.length+')</option></select></label><p class="ps-export-size">'+size.width+' × '+size.height+' px · '+size.dpi+' DPI</p><label>Качество JPG / WebP<input id="ps-export-quality" type="number" min="10" max="100" step="1" value="92"></label><label><input id="ps-export-flatten" type="checkbox"> Залить прозрачный фон</label><label>Цвет фона<input id="ps-export-bg" type="color" value="#ffffff"></label><p>PDF растровый, RGB. Направляющие и выделение не входят в файл. Несколько изображений выдаются ZIP.</p><footer><button data-qo-command="command" type="button" data-ps-export-close>Отмена</button><button data-qo-command="primary" type="submit">Экспортировать</button></footer><p role="status" id="ps-export-status"></p></form>';
 document.body.append(dlg);const close=()=>{dlg.remove();if(prev?.isConnected)prev.focus();};
 dlg.querySelectorAll('[data-ps-export-close]').forEach(x=>x.onclick=close);dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
 dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();const button=dlg.querySelector('[type=submit]'),result=dlg.querySelector('#ps-export-status');button.disabled=true;result.textContent='Подготовка страниц…';try{const saved=await qoPsExportRun(dlg.querySelector('#ps-export-kind').value,{all:dlg.querySelector('#ps-export-scope').value==='all',quality:Number(dlg.querySelector('#ps-export-quality').value)/100,flatten:dlg.querySelector('#ps-export-flatten').checked,background:dlg.querySelector('#ps-export-bg').value});if(saved===false){result.textContent='Файл не сохранён.';button.disabled=false;return;}close();}catch(err){result.textContent=err.message;button.disabled=false;}};dlg.showModal();dlg.querySelector('select').focus();
}