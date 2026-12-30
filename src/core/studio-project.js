import {validateStudioProject,qoPhotoSameData} from './studio-model.js';

// QSTUDIO v2: the on-disk envelope stores each original only once. The existing
// renderer receives familiar page-local logical pixels and immutable image URLs.
export const PS_PROJECT_LIMIT=64*1024*1024;
export const PS_IMAGE_LIMIT=32*1024*1024;
const PS_MAX_RESOURCES=5000;
const psRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const psIdentifier=v=>typeof v==='string'&&/^[a-zA-Z0-9._:-]{1,120}$/.test(v);
const psLabel=v=>typeof v==='string'&&v.trim().length>0&&v.length<=120;
const psFail=detail=>{throw Error('Некорректный QSTUDIO: '+detail+'. Текущая работа не изменена.');};
const psNumber=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
// Avoid cloning the original pixel payload for geometry-only edits or snapshots.
// Only plain JSON model data is accepted from a file, never DOM/renderer objects.
export function psCopy(v){
 if(Array.isArray(v))return v.map(psCopy);
 if(psRecord(v))return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,psCopy(x)]));
 return v;
}
export function psModelId(prefix='p'){return prefix+'-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12));}
const psImageURL=s=>typeof s==='string'&&s.length>22&&s.length<=Math.ceil(PS_IMAGE_LIMIT/3)*4+64&&/^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/=\s]+$/i.test(s);
function psCheckBackdrop(s){
 if(s===undefined||s===null)return;
 const color=x=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x);
 if(!psRecord(s)||!['transparent','solid','linear','radial','paper','grid','microgrid','dots','halftone','noise','waves','weave','iso','photo'].includes(s.kind))psFail('тип фона');
 for(const k of ['id','title'])if(s[k]!==undefined&&(typeof s[k]!=='string'||s[k].length>128))psFail('имя фона');
 for(const k of ['base','accent'])if(s[k]!==undefined&&!color(s[k]))psFail('цвет фона');
 for(const [k,min,max] of [['opacity',0,1],['scale',.1,10],['angle',-36000,36000],['offsetX',0,1],['offsetY',0,1]])if(s[k]!==undefined&&!psNumber(s[k],min,max))psFail('параметр фона');
 if(s.stops!==undefined&&(!Array.isArray(s.stops)||s.stops.length<2||s.stops.length>16||s.stops.some((stop,i)=>!psRecord(stop)||!psNumber(stop.at,0,1)||!color(stop.color)||(i&&stop.at<s.stops[i-1].at))))psFail('градиент фона');
 if(s.photoKey!==undefined&&!['coffee','camera','portrait','calculator'].includes(s.photoKey))psFail('встроенная фотография фона');
}
function psCheckPage(p){
 if(!psRecord(p)||!psIdentifier(p.id)||!psLabel(p.name))psFail('идентификатор или имя страницы');
 if(p.dpi!==undefined&&!psNumber(p.dpi,1,1200))psFail('разрешение печати');
 if(p.unit!==undefined&&!['px','mm'].includes(p.unit))psFail('единицы страницы');
 for(const k of ['physicalWidthMM','physicalHeightMM'])if(p[k]!==undefined&&!psNumber(p[k],.1,10000))psFail('размер бумаги');
 if(p.exportWidth!==undefined||p.exportHeight!==undefined){if(![p.exportWidth,p.exportHeight].every(n=>Number.isInteger(n)&&n>=1&&n<=16384)||p.exportWidth*p.exportHeight>40_000_000)psFail('пиксельный размер экспорта');}
 psCheckBackdrop(p.backgroundStyle);
 if(p.backgroundStyle&&(Object.hasOwn(p.backgroundStyle,'photoRef')||(Object.hasOwn(p.backgroundStyle,'photoSrc')&&!psImageURL(p.backgroundStyle.photoSrc))))psFail('исходник фона');
 validateStudioProject({...p,version:1},{copy:false});
 return p;
}
function psCheckHead(doc) {
 if(!psRecord(doc)||doc.version!==2||!psIdentifier(doc.id)||!psLabel(doc.name)||!psIdentifier(doc.activePageId)||!Array.isArray(doc.pages)||doc.pages.length<1||doc.pages.length>64)psFail('структура документа или число страниц (1–64)');
 const ids=new Set();let total=0;for(const p of doc.pages){if(!psRecord(p)||!psIdentifier(p.id)||ids.has(p.id))psFail('повтор или отсутствие ID страницы');ids.add(p.id);total+=p.strokes?.length||0;}
 if(!ids.has(doc.activePageId)||total>20000)psFail('активная страница или общее число слоёв');
}
export function psCreateDocument(page,name=page?.name||'Без названия'){
 const p={...psCopy(page),id:psModelId('page'),name:psLabel(page?.pageName)?page.pageName:'Страница 1',version:1};
 psCheckPage(p);
 return {version:2,id:psModelId('doc'),name:String(name).trim().slice(0,120)||'Без названия',activePageId:p.id,pages:[p]};
}
export function psValidateLive(doc){
 psCheckHead(doc);for(const p of doc.pages)psCheckPage(p);return doc;
}
// The optional previous document is already detached and immutable to the live UI.
export function psSnapshotDocument(doc,previous){
 if(!previous||previous.version!==2)return psCopy(doc);
 const before=new Map(previous.pages.map(p=>[p.id,p]));
 return {...psCopy({...doc,pages:[]}),pages:doc.pages.map(page=>{
  const old=before.get(page.id);if(!old)return psCopy(page);if(qoPhotoSameData(page,old))return old;
  const byId=new Map(old.strokes.map(o=>[o.id,o]));
  return {...psCopy({...page,strokes:[]}),strokes:page.strokes.map(o=>{const s=byId.get(o.id);return s&&qoPhotoSameData(o,s)?s:psCopy(o);})};
 })};
}
export function psPackProject(doc) {
 psValidateLive(doc);
 const resources={},bySource=new Map();
 function intern(src){if(!psImageURL(src))psFail('локальный ресурс PNG/JPEG/WebP');if(bySource.has(src))return bySource.get(src);if(bySource.size>=PS_MAX_RESOURCES)psFail('более 5000 ресурсов');
  const id='r'+(bySource.size+1);bySource.set(src,id);resources[id]=src;return id;}
 const out={...psCopy({...doc,pages:[],resources:{}}),resources};
 out.pages=doc.pages.map(page=>{
  const p={...psCopy({...page,strokes:[]})};
  if(p.imageSrc)p.imageRef=intern(p.imageSrc);delete p.imageSrc;
  if(p.backgroundStyle?.photoSrc){p.backgroundStyle.photoRef=intern(p.backgroundStyle.photoSrc);delete p.backgroundStyle.photoSrc;}
  p.strokes=page.strokes.map(layer=>{const o=psCopy(layer);if(o.tool==='image'){o.resourceId=intern(o.src);delete o.src;}return o;});
  return p;
 });
 return out;
}
export function psUnpackProject(input){
 if(input?.version===1)return psCreateDocument(validateStudioProject(input),input.name||'Без названия');
 psCheckHead(input);
 const table=input.resources;if(!psRecord(table)||Object.keys(table).length>PS_MAX_RESOURCES)psFail('таблица ресурсов');
 const used=new Set();
 const resolve=k=>{if(!psIdentifier(k)||!Object.hasOwn(table,k))psFail('отсутствует ресурс');used.add(k);return table[k];};
 for(const [k,s] of Object.entries(table))if(!psIdentifier(k)||!psImageURL(s))psFail('повреждён исходник');
 const doc={...psCopy({...input,resources:undefined,pages:[]})};delete doc.resources;
 doc.pages=input.pages.map(page=>{
  if(!psRecord(page)||Object.hasOwn(page,'imageSrc')||!Array.isArray(page.strokes))psFail('внешний или недопустимый источник страницы');
  const p={...psCopy({...page,strokes:[]}),imageSrc:Object.hasOwn(page,'imageRef')?resolve(page.imageRef):''};delete p.imageRef;
  if(p.backgroundStyle&&Object.hasOwn(p.backgroundStyle,'photoSrc'))psFail('внешний источник фона');if(p.backgroundStyle&&Object.hasOwn(p.backgroundStyle,'photoRef')){p.backgroundStyle.photoSrc=resolve(p.backgroundStyle.photoRef);delete p.backgroundStyle.photoRef;}
  p.strokes=page.strokes.map(layer=>{if(!psRecord(layer))psFail('объект');const o=psCopy(layer);if(o.tool==='image'){if(Object.hasOwn(o,'src'))psFail('неожиданный встроенный слой');o.src=resolve(o.resourceId);delete o.resourceId;}return o;});
  return psCheckPage(p);
 });
 if(used.size!==Object.keys(table).length)psFail('неиспользуемый ресурс');
 return doc;
}
export function psEncodeProject(doc){
 const out=psPackProject(doc),text=JSON.stringify(out);if(new Blob([text]).size>PS_PROJECT_LIMIT)throw Error('QSTUDIO превышает предел 64 МиБ. Сохраните отдельные страницы.');return text;
}
export async function psDecodeImageSource(src){
 const img=new Image();img.src=src;try{await img.decode();}catch{throw Error('Не удалось декодировать исходное изображение. Текущая работа не изменена.');}
 if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>64_000_000)throw Error('Исходное изображение недоступно или превышает 64 мегапикселя.');return img;
}
export async function psVerifyPixels(doc,decode=psDecodeImageSource) {
 const all=new Set();for(const p of doc.pages){if(p.imageSrc)all.add(p.imageSrc);if(p.backgroundStyle?.photoSrc)all.add(p.backgroundStyle.photoSrc);for(const o of p.strokes)if(o.tool==='image')all.add(o.src);}
 // Decode serially: do not make a whole album resident just to validate the file.
 for(const src of all)await decode(src);
 return doc;
}
export async function psReadProjectFile(file,decode=psDecodeImageSource){
 if(!file||!Number.isFinite(file.size)||file.size<=0||file.size>PS_PROJECT_LIMIT)throw Error('QSTUDIO: допустимый размер файла до 64 МиБ.');
 const input=JSON.parse(await file.text());const doc=psUnpackProject(input);
 if(input.version===1)Object.defineProperty(doc,'psLegacySource',{value:input});
 return psVerifyPixels(doc,decode);
}
// A project from disk is always opened as a new independent working copy.
export function psForkDocument(doc){return {...psCopy(doc),id:psModelId('doc')};}

