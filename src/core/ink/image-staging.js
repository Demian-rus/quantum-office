/* Staging helpers only. No IndexedDB, SQLite, persisted schema or UI side effects.
 * File/paste/drop should all use the same validated byte path after review. */
import {bankAssetSHA,bankAssetValidateRaster,bankAssetValidate} from '../bank-assets.js';
const URL_LIMIT=6000000; // Existing QWORK raster limit; do not silently raise.
const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
const pngSignature=[137,80,78,71,13,10,26,10];
const invalid=()=>{throw Error('Повреждённое или неподдерживаемое изображение');};
const dimensions=(mime,width,height)=>{
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)invalid();
 return {mime,width,height};
};

export function inkRasterHeader(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<12)invalid();
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(pngSignature.every((v,i)=>bytes[i]===v)){
  if(bytes.length<33||d.getUint32(8)!==13||ascii(bytes,12,4)!=='IHDR')invalid();
  let offset=8;
  while(offset+12<=bytes.length){
   const length=d.getUint32(offset),kind=ascii(bytes,offset+4,4);
   if(length>bytes.length-offset-12)invalid();
   if(kind==='acTL'||kind==='fcTL'||kind==='fdAT')throw Error('Анимированные изображения не поддерживаются');
   offset+=length+12;if(kind==='IEND')break;
  }
  return dimensions('image/png',d.getUint32(16),d.getUint32(20));
 }
 if(bytes[0]===255&&bytes[1]===216){
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  let i=2;
  while(i<bytes.length){
   if(bytes[i++]!==255)invalid();
   while(bytes[i]===255)i++;
   const marker=bytes[i++];
   if(marker===0xd9||marker===0xda||marker===undefined)invalid();
   if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
   if(i+2>bytes.length)invalid();
   const length=d.getUint16(i);
   if(length<2||i+length>bytes.length)invalid();
   if(sof.has(marker)){
    if(length<8)invalid();
    return dimensions('image/jpeg',d.getUint16(i+5),d.getUint16(i+3));
   }
   i+=length;
  }
  invalid();
 }
 if(ascii(bytes,0,4)==='RIFF'&&ascii(bytes,8,4)==='WEBP'){
  const riffEnd=d.getUint32(4,true)+8;
  if(riffEnd!==bytes.length)invalid();
  const u24=i=>bytes[i]+bytes[i+1]*256+bytes[i+2]*65536;
  let i=12,header=null;
  while(i+8<=riffEnd){
   const kind=ascii(bytes,i,4),len=d.getUint32(i+4,true),p=i+8;
   if(p+len+(len%2)>riffEnd)invalid();
   if(kind==='ANIM'||kind==='ANMF')throw Error('Анимированные изображения не поддерживаются');
   if(kind==='VP8X'){
    if(len!==10)invalid();
    // Animated sources are not stable backgrounds for a handwritten overlay.
    if(bytes[p]&2)throw Error('Анимированные изображения не поддерживаются');
    header=dimensions('image/webp',1+u24(p+4),1+u24(p+7));
   }
   if(kind==='VP8 '){
    if(len<10||bytes[p]&1||bytes[p+3]!==0x9d||bytes[p+4]!==1||bytes[p+5]!==0x2a)invalid();
    header??=dimensions('image/webp',d.getUint16(p+6,true)&0x3fff,d.getUint16(p+8,true)&0x3fff);
   }
   if(kind==='VP8L'){
    if(len<5||bytes[p]!==0x2f)invalid();
    const bits=d.getUint32(p+1,true);
    header??=dimensions('image/webp',1+(bits&0x3fff),1+((bits>>>14)&0x3fff));
   }
   i=p+len+(len%2);
  }
  if(header&&i===riffEnd)return header;
 }
 return invalid();
}

export async function stageInkRaster(blob,{maxPixels,maxBytes=Math.floor((URL_LIMIT-32)*3/4),decode=bankAssetValidateRaster}={}){
 // The decoded-pixel budget must be explicit, not an unreviewed product limit.
 if(!Number.isSafeInteger(maxPixels)||maxPixels<1||maxPixels>40000000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>32*1024*1024)throw Error('Не задан лимит декодирования изображения');
 if(!blob||!Number.isSafeInteger(blob.size)||blob.size<1||
    blob.size>maxBytes||typeof blob.arrayBuffer!=='function')
  throw Error('Размер изображения превышает действующий лимит или файл пуст');
 // Files from the nested Ink frame return a foreign-realm ArrayBuffer.
 // Copy into this realm before passing to the existing strict asset validator.
 const buffer=await blob.arrayBuffer();
 const bytes=buffer instanceof ArrayBuffer?new Uint8Array(buffer):Uint8Array.from(new Uint8Array(buffer));
 if(bytes.length!==blob.size)invalid();
 const header=inkRasterHeader(bytes),{mime}=header;
 if(blob.type&&blob.type!=='application/octet-stream'&&blob.type!==mime)invalid();
 if(header.width>maxPixels/header.height)throw Error('Изображение превышает допустимое число пикселей');
 const sha256=await bankAssetSHA(bytes),key=mime+':'+sha256,size=bytes.length;
 const asset={key,mime,sha256,size,bytes:bytes.buffer},ref={key,mime,sha256,size};
 bankAssetValidate(asset,ref);
 const decoded=await decode(asset);
 // The actual decoder may apply EXIF orientation; retain bytes and use its dimensions.
 if(!decoded||!Number.isSafeInteger(decoded.width)||!Number.isSafeInteger(decoded.height)||
    decoded.width<1||decoded.height<1||decoded.width>maxPixels/decoded.height)invalid();
 return {asset,ref:{...ref,kind:'raster',width:decoded.width,height:decoded.height},width:decoded.width,height:decoded.height};
}
export function inkConditionFigures(source){
 if(!source||typeof source!=='object')throw Error('Нет закреплённого условия');
 const figures=[];
 const add=(id,kind,value,caption='')=>{
  if(!['image','graph','diagram'].includes(kind))return;
  if(kind==='image'){
   if(typeof value!=='string'||value.length>URL_LIMIT||
      !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
    throw Error('Повреждена иллюстрация условия');
  }else if(!value||typeof value!=='object')throw Error('Повреждена модель иллюстрации');
  figures.push({id,kind,caption,value:structuredClone(value)});
 };
 if(['image','graph','diagram'].includes(source.figure))
  add('primary',source.figure,source[source.figure]);
 for(const item of source.illustrations||[]){
  if(!['prompt','matching'].includes(item.part))continue;
  add('gallery:'+item.id,item.kind,item.kind==='image'?item.data:item.model,item.caption||'');
 }
 return figures;
}
