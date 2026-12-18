/* Shared SVG rendering of an image frame, used by editing and publication.
 * All vector markup comes from the approved Office renderer, never from archives. */
(() => {
 'use strict';
 const ns='http://www.w3.org/2000/svg';
 function el(doc,tag,attrs={}){
  const n=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;
 }
 function create(stroke,resource,doc,paper){
  QuantumInkImages.validate(stroke,paper);
  if(!resource||resource.ref.key!==stroke.resource.key)throw Error('Ресурс изображения Ink отсутствует');
  const {x,y,width,height,rotation,crop}=stroke,{ref}=resource;
  const outer=el(doc,'g',{'data-ink-image':stroke.id,'pointer-events':'none'});
  const bounds=QuantumInkImageGeometry.imageBounds(stroke);
  outer.setAttribute('data-image-bounds',JSON.stringify(bounds));
  const rotated=el(doc,'g',{transform:'rotate('+rotation+' '+(x+width/2)+' '+(y+height/2)+')'});
  const base=resource.viewBox||[0,0,ref.width,ref.height];
  const view=[base[0]+base[2]*crop.left,base[1]+base[3]*crop.top,base[2]*(crop.right-crop.left),base[3]*(crop.bottom-crop.top)];
  const frame=el(doc,'svg',{x,y,width,height,viewBox:view.join(' '),preserveAspectRatio:'none',overflow:'hidden'});
  if(ref.kind==='raster'){
   frame.append(el(doc,'image',{x:0,y:0,width:ref.width,height:ref.height,href:resource.href,preserveAspectRatio:'none'}));
  }else{
   // Only the renderer adapter may supply this in-memory generated markup.
   const parsed=new DOMParser().parseFromString(resource.markup.replaceAll('data-qw-math-rule ','data-qw-math-rule="" '),'image/svg+xml'),root=parsed.documentElement;
   if(root.localName!=='svg'||root.namespaceURI!==ns)throw Error('Ошибка издателя векторного рисунка');
   const copy=doc.importNode(root,true),prefix='ink-'+crypto.randomUUID()+'-';
   const ids=new Map();
   for(const node of [copy,...copy.querySelectorAll('[id]')])if(node.id){ids.set(node.id,prefix+ids.size);node.id=ids.get(node.id);}
   for(const node of [copy,...copy.querySelectorAll('*')])for(const attr of [...node.attributes]){
    let val=attr.value.replace(/url\(#([^)]+)\)/g,(m,id)=>ids.has(id)?'url(#'+ids.get(id)+')':m);
    if((attr.localName==='href')&&val.startsWith('#')&&ids.has(val.slice(1)))val='#'+ids.get(val.slice(1));
    if(val!==attr.value)node.setAttributeNS(attr.namespaceURI,attr.name,val);
   }
   copy.setAttribute('x',base[0]);copy.setAttribute('y',base[1]);copy.setAttribute('width',base[2]);copy.setAttribute('height',base[3]);
   frame.append(copy);
  }
  rotated.append(frame);outer.append(rotated);return outer;
 }
 function prepare(entry,renderVector,{portable=false}={}){
  if(entry.ref.kind==='raster'){
   if(Object.prototype.toString.call(entry.data)==='[object Blob]'){
    if(portable)throw Error('Бинарный ресурс нужно подготовить к автономной публикации');
    return {...entry,href:URL.createObjectURL(entry.data)};
   }
   const raw=atob(entry.data),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   return {...entry,href:portable?'data:'+entry.ref.mime+';base64,'+entry.data:URL.createObjectURL(new Blob([bytes],{type:entry.ref.mime}))};
  }
  const p=JSON.parse(entry.data),r=renderVector(p.kind,p.model);
  return {...entry,markup:r.markup,viewBox:p.viewBox};
 }
 function release(resources){for(const r of resources.values())if(r.href?.startsWith('blob:'))URL.revokeObjectURL(r.href);}
 globalThis.QuantumInkImageView=Object.freeze({create,prepare,release});
})();
