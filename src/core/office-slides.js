export const QO_SLIDES_LIMITS=Object.freeze({slides:60,newObjects:500,legacyObjects:5000,text:3000,growthBytes:12_000_000,fileBytes:32_000_000});
const qoSlidesFormat='quantum-office-slides-v1';
function qoSlidesPayload(presentation){return JSON.stringify({format:qoSlidesFormat,presentation});}
function qoSlidesByteLength(text){return new TextEncoder().encode(text).byteLength;}
export function qoSlidesDraftWithinBudget(p){const raw=JSON.stringify(p),n=QO_SLIDES_LIMITS.fileBytes-(qoSlidesPayload({}).length-2);return raw.length<=n/3 || (raw.length<=n && qoSlidesByteLength(raw)<=n) ? raw : null;}
function qoValidateSlides(p){
 if(!p||!Array.isArray(p.slides)||!p.slides.length||p.slides.length>QO_SLIDES_LIMITS.slides)throw Error('Некорректная презентация');
 for(const slide of p.slides){
  if(!slide||!Array.isArray(slide.items)||slide.items.length>QO_SLIDES_LIMITS.legacyObjects)throw Error('Превышен предел открытия: '+QO_SLIDES_LIMITS.legacyObjects+' объектов на слайд');
  for(const item of slide.items){
   if(!item||!['image','text','shape'].includes(item.kind))throw Error('Неподдерживаемый объект');
   if(item.kind==='shape'&&!/^#[0-9a-f]{6}$/i.test(item.fill||''))throw Error('Недопустимый цвет фигуры');
   if(item.kind==='image'&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(item.data||''))throw Error('Неверный файл изображения');
   if(item.kind==='text'&&String(item.text||'').length>QO_SLIDES_LIMITS.text)throw Error('Слишком длинный текст');
  }
 }
}
export function qoEncodeSlides(p){qoValidateSlides(p);const data=qoSlidesPayload(p);if(qoSlidesByteLength(data)>QO_SLIDES_LIMITS.fileBytes)throw Error('Файл превышает 32 МБ; разделите презентацию. Черновик не изменён.');return data;}
// View metadata is optional in old packages. If normalization would push a
// valid package over the file limit, keep absent defaults in the session only.
export function qoSlidesApplyView(p,view=p,keepAbsent=false){
 const active=Math.max(0,Math.min(p.slides.length-1,Number.isInteger(view.active)?view.active:0));
 const selected=view.selected!=null&&p.slides[active].items.some(x=>x.id===view.selected)?view.selected:null;
 for(const [k,v] of Object.entries({active,selected}))if(Object.hasOwn(p,k)||!keepAbsent)p[k]=v;else Object.defineProperty(p,k,{value:v,enumerable:false,writable:true,configurable:true});
 return p;
}
export function qoDecodeSlides(data){
 if(typeof data!=='string'||qoSlidesByteLength(data)>QO_SLIDES_LIMITS.fileBytes)throw Error('Файл презентации превышает 32 МБ');
 const file=JSON.parse(data);if(file?.format!==qoSlidesFormat)throw Error('Неподдерживаемый файл презентации');
 const p=file.presentation;qoValidateSlides(p);const normalized=qoSlidesApplyView({...p},p);if(qoSlidesDraftWithinBudget(normalized)!==null)return normalized;const bounded=qoSlidesApplyView(p,p,true);if(qoSlidesDraftWithinBudget(bounded)===null)throw Error('Файл превышает 32 МБ после нормализации представления');return bounded;
}
export function qoCheckSlidesGrowth(p){if(qoSlidesByteLength(qoSlidesPayload(p))>QO_SLIDES_LIMITS.growthBytes)throw Error('Нельзя добавить объект или слайд: презентация превысит 12 МБ. Создайте отдельную презентацию; текущая не изменена.');}
