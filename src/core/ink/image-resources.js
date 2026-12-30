/* Content-addressed resources for Ink v3. No persistence or DOM mutation.
 * Raster keeps the original bytes. Vector payload contains only validated Office
 * models and a witness of the versioned renderer, never executable SVG/HTML. */
import './image-model.js';
import {bankAssetSHA,bankAssetB64,bankAssetValidate,bankAssetValidateRaster} from '../bank-assets.js';
import {stageInkRaster,inkRasterHeader} from './image-staging.js';
import {qwValidateGraph,qwValidateDiagram} from '../work-model.js';
import {qwEquationVector,qwGraphSVG,qwDiagramSVG} from '../work-content.js';
const INK_VECTOR_STORE='inkVectors';
const inkResourceCanonical=v=>{
 if(v===null||typeof v==='string'||typeof v==='boolean'||Number.isFinite(v))return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(inkResourceCanonical).join(',')+']';
 if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+inkResourceCanonical(v[k])).join(',')+'}';
 throw Error('Некорректный ресурс Ink');
};
const inkResourceBytes=s=>new TextEncoder().encode(s);
const inkResourceEqual=(a,b)=>inkResourceCanonical(a)===inkResourceCanonical(b);
function inkResourceBase64(s){
 if(typeof s!=='string'||s.length>4*Math.ceil(QuantumInkImages.limits.bytes/3)||! /^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('Повреждён Base64 ресурса Ink');
 const raw=atob(s),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 if(bankAssetB64(bytes)!==s)throw Error('Неканонический Base64 ресурса Ink');
 return bytes;
}
// The stored renderer witness is part of the content address. Keep its exact
// original paths for both staging and verification. Views paint the new contour.
function inkRenderVector(kind,model,pinnedRadicals=false,measurementScale){
 if(kind==='equation')return qwEquationVector(model,pinnedRadicals);
 const normalized=kind==='graph'?qwValidateGraph(model):kind==='diagram'?qwValidateDiagram(model):null;
 if(!normalized)throw Error('Неизвестный вид векторного ресурса');
 // Graph and diagram v1 witnesses include label metrics. Preserve their original layout.
 const markup=kind==='graph'?qwGraphSVG(normalized,false,{publishing:true,axisFont:21,titleFont:22,mathVersion:1,pinnedRadicals,measurementScale}):qwDiagramSVG(normalized,false,false,1,pinnedRadicals,measurementScale);
 const box=/<svg\b[^>]*\bviewBox="([^"]+)"/.exec(markup)?.[1]?.trim().split(/\s+/).map(Number);
 if(!box||box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)throw Error('Некорректная область векторного ресурса');
 return {normalized,markup,box};
}
async function inkStageVector(kind,model,preserveLegacy=false){
 if(!preserveLegacy&&kind==='equation'&&model?.version===3&&typeof model.source==='string'&&/[\uD800-\uDFFF]/u.test(model.source))throw Error('Повреждён символ Unicode в формуле');
 let rendered=inkRenderVector(kind,model,true,1);
 // Keep old object keys stable when the two layouts coincide. Changed
 // geometry is a versioned equation model; the resource envelope stays v1.
 if(!preserveLegacy&&kind==='equation'&&model.version===3&&model.layoutVersion===undefined&&
   (/[\u{10000}-\u{10ffff}^_⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉]/u.test(model.source))){
  const next=inkRenderVector(kind,{...model,layoutVersion:2},true,1);
  if(next.markup!==rendered.markup)rendered=next;
 }
 const payload={kind,model:rendered.normalized,renderer:'qo-vector-v1',viewBox:rendered.box,witness:await bankAssetSHA(inkResourceBytes(rendered.markup))};
 const json=inkResourceCanonical(payload),bytes=inkResourceBytes(json),sha256=await bankAssetSHA(bytes);
 const ref={kind:'vector',key:'ink-vector:'+sha256,sha256,size:bytes.length,width:rendered.box[2],height:rendered.box[3],renderer:'qo-vector-v1'};
 QuantumInkImages.validateRef(ref);
 return {ref,data:json};
}
const verifiedBlobs=new WeakMap();
function inkIsBlob(value){return Object.prototype.toString.call(value)==='[object Blob]'&&typeof value.arrayBuffer==='function';}
async function inkPortableEntries(entries){
 const result=[];
 for(const entry of entries){
  if(entry.ref.kind==='raster'&&inkIsBlob(entry.data)){
   result.push({ref:entry.ref,data:bankAssetB64(new Uint8Array(await entry.data.arrayBuffer()))});
  }else result.push(entry);
 }
 return result;
}
async function inkStageRasterResource(blob,options={}){
 const {asset,ref}=await stageInkRaster(blob,{maxPixels:QuantumInkImages.limits.pixels,maxBytes:QuantumInkImages.limits.bytes,...options});
 QuantumInkImages.validateRef(ref);
 if(options.binary){
  // Blob parts share immutable backing storage where supported; avoid
  // constructing another copy from the validated ArrayBuffer.
  const data=new Blob([blob],{type:ref.mime});
  verifiedBlobs.set(data,inkResourceCanonical(ref));
  return {ref,data};
 }
 return {ref,data:bankAssetB64(new Uint8Array(asset.bytes))};
}
function inkResourceStorage(entry){
 const {ref,data}=entry;QuantumInkImages.validateRef(ref);
 if(ref.kind==='raster')return {key:ref.key,mime:ref.mime,sha256:ref.sha256,size:ref.size,bytes:inkResourceBase64(data).buffer};
 return {key:ref.key,ref,data};
}
function inkPortableResource(ref,asset){
 QuantumInkImages.validateRef(ref);
 if(ref.kind==='raster'){
  bankAssetValidate(asset,ref);
  return {ref,data:bankAssetB64(new Uint8Array(asset.bytes))};
 }
 if(!asset||asset.key!==ref.key||!inkResourceEqual(ref,asset.ref)||typeof asset.data!=='string')throw Error('Векторный ресурс отсутствует или повреждён');
 return {ref,data:asset.data};
}
// Last successful historical type metric, not a byte/content/verification cache.
let inkLastLegacyScale;
async function inkVerifyResource(entry,{decode=bankAssetValidateRaster}={}){
 if(!entry||Object.keys(entry).length!==2||!Object.hasOwn(entry,'ref')||!Object.hasOwn(entry,'data'))throw Error('Некорректная запись ресурса Ink');
 const {ref,data}=entry;QuantumInkImages.validateRef(ref);
 if(ref.kind==='raster'){
  const binary=inkIsBlob(data);
  if(binary&&(data.size!==ref.size||data.type!==ref.mime))throw Error('Размер или MIME ресурса Ink не совпадает');
  const witness=inkResourceCanonical(ref);
  // Cache only successful validation of an immutable Blob. Strings and
  // mutable ArrayBuffers never bypass the original integrity checks.
  if(binary&&verifiedBlobs.get(data)===witness&&decode===bankAssetValidateRaster)return entry;
  let asset;
  if(binary){
   const buffer=await data.arrayBuffer();
   asset={key:ref.key,mime:ref.mime,sha256:ref.sha256,size:ref.size,bytes:buffer instanceof ArrayBuffer?buffer:Uint8Array.from(new Uint8Array(buffer)).buffer};
  }else asset=inkResourceStorage(entry);
  const bytes=new Uint8Array(asset.bytes);
  bankAssetValidate(asset,ref);
  const header=inkRasterHeader(bytes);
  if(header.mime!==ref.mime||header.width>QuantumInkImages.limits.pixels/header.height||
     await bankAssetSHA(bytes)!==ref.sha256)throw Error('Контрольная сумма или формат изображения Ink не совпадает');
  let actual;
  if(binary&&decode===bankAssetValidateRaster&&typeof createImageBitmap==='function'){
   let bitmap;
   try{bitmap=await createImageBitmap(data);actual={width:bitmap.width,height:bitmap.height};}
   finally{bitmap?.close();}
  }else actual=await decode(asset);
  // Node has no decoder; only a conservative header check is possible there.
  const dimensions=actual||header;
  if(dimensions.width!==ref.width||dimensions.height!==ref.height)throw Error('Размер изображения Ink не совпадает');
  if(binary&&decode===bankAssetValidateRaster)verifiedBlobs.set(data,witness);
 }else{
  if(typeof data!=='string'||data.length>QuantumInkImages.limits.vectorBytes)throw Error('Некорректный векторный ресурс');
  const bytes=inkResourceBytes(data);
  if(bytes.length!==ref.size||await bankAssetSHA(bytes)!==ref.sha256)throw Error('Контрольная сумма векторного ресурса не совпадает');
  const p=JSON.parse(data);
  if(!p||Object.keys(p).length!==5||p.renderer!==ref.renderer||!Array.isArray(p.viewBox)||! /^[a-f0-9]{64}$/.test(p.witness)||inkResourceCanonical(p)!==data)throw Error('Некорректная модель векторного ресурса');
  const matches=async measurementScale=>{
   const r=inkRenderVector(p.kind,p.model,true,measurementScale);
   return inkResourceEqual(r.normalized,p.model)&&inkResourceEqual(r.box,p.viewBox)&&r.box[2]===ref.width&&r.box[3]===ref.height&&await bankAssetSHA(inkResourceBytes(r.markup))===p.witness;
  };
  if(!await matches(1)){
   // Pre-DI05 authors could save at screen-dependent font metrics. Replay a bounded
   // set of old layouts, never a tolerance or a replacement for the stored witness.
   // Preserve the formerly supported native path even at nonstandard OS scales.
   let legacyMatch=false;
   if(p.kind!=='equation'&&typeof document!=='undefined'){
    const native=Number(globalThis.devicePixelRatio);
    // Common desktop/browser scales, including popular mixed DPI + page zoom
    // presets. Rare out-of-set layouts still fail closed, never mutate the archive.
    const scales=[.8,.9,1.1,1.25,1.5,1.75,2,.75,2/3,.5,2.5,3,4,5,1.5625,1.875,2.25,2.625,3.75,.625,.9375,1.125,1.375,1.65,2.1875,3.125];
    const legacy=new Set([...(native!==1?[undefined]:[]),...(inkLastLegacyScale?[inkLastLegacyScale]:[]),...scales]);
    for(const scale of legacy){
     if(scale===native&&native!==1)continue;
     if(await matches(scale)){legacyMatch=true;inkLastLegacyScale=scale;break;}
    }
   }
   if(!legacyMatch)throw Error('Несовместимый издатель векторного ресурса Ink');
  }
 }
 return entry;
}
function inkArchiveRefs(versions,paper){
 return QuantumInkImages.refs(versions.map(a=>a.ink),paper);
}
async function inkVerifyResourceSet(versions,entries,options){
 const refs=inkArchiveRefs(versions,options?.paper),out=new Map();
 if(!Array.isArray(entries)||entries.length!==refs.size)throw Error('Неполный набор ресурсов Ink');
 for(const e of entries){
  if(!refs.has(e?.ref?.key)||out.has(e.ref.key)||!inkResourceEqual(refs.get(e.ref.key),e.ref))throw Error('Несогласованные ссылки Ink');
  await inkVerifyResource(e,options);out.set(e.ref.key,e);
 }
 return out;
}
export {INK_VECTOR_STORE,inkResourceCanonical,inkResourceEqual,inkStageVector,inkStageRasterResource,inkResourceStorage,inkPortableResource,inkVerifyResource,inkVerifyResourceSet,inkArchiveRefs,inkRenderVector,inkIsBlob,inkPortableEntries};
