/* Ink v3 object and immutable resource identities. Shared by editor and storage. */
(() => {
 'use strict';
 const raster=/^image\/(png|jpeg|webp)$/;
 const hash=/^[a-f0-9]{64}$/;
 const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 // Conservative working candidate limits, not product acceptance limits.
 const limits=Object.freeze({bytes:32*1024*1024,pixels:40000000,vectorBytes:1024*1024,extent:1200,minCrop:.001,minFrame:.01});
 function fail(){throw Error('Некорректное изображение Ink');}
 function exact(o,keys){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));}
 function validateRef(r){
  const vector=r?.kind==='vector';
  if(!exact(r,vector?['kind','key','sha256','size','width','height','renderer']:['kind','key','sha256','size','width','height','mime'])||
   !hash.test(r.sha256)||!Number.isSafeInteger(r.size)||r.size<1||
   !Number.isFinite(r.width)||!Number.isFinite(r.height)||r.width<=0||r.height<=0)fail();
  if(vector){
   if(r.renderer!=='qo-vector-v1'||r.key!=='ink-vector:'+r.sha256||r.size>limits.vectorBytes||r.width>100000||r.height>100000)fail();
  }else if(r.kind!=='raster'||!Number.isSafeInteger(r.width)||!Number.isSafeInteger(r.height)||!raster.test(r.mime)||r.key!==r.mime+':'+r.sha256||r.size>limits.bytes||r.width>limits.pixels/r.height)fail();
  return r;
 }
 function validate(s,paper={width:210,height:297}){
  const fields=['id','tool','resource','x','y','width','height','rotation','crop'];
  if(typeof s?.groupId==='string'&&/^[\w-]{1,100}$/.test(s.groupId))fields.push('groupId');
  if(!exact(s,fields)||s.tool!=='image')fail();
  validateRef(s.resource);
  const c=s.crop;
  if(!exact(c,['left','top','right','bottom'])||![c.left,c.top,c.right,c.bottom].every(v=>between(v,0,1))||
   c.right-c.left<limits.minCrop||c.bottom-c.top<limits.minCrop||
   !between(s.x,-limits.extent,limits.extent)||!between(s.y,-limits.extent,limits.extent)||
   !between(s.width,limits.minFrame,limits.extent)||!between(s.height,limits.minFrame,limits.extent)||
   !between(s.rotation,0,360)||s.rotation===360)fail();
  const expected=s.resource.width*(c.right-c.left)/(s.resource.height*(c.bottom-c.top));
  if(Math.abs(Math.log((s.width/s.height)/expected))>1e-7)fail();
  // Exact rectangle intersection (SAT), not merely overlapping AABBs.
  const a=s.rotation*Math.PI/180,C=Math.cos(a),S=Math.sin(a),cx=s.x+s.width/2,cy=s.y+s.height/2;
  const halfW=paper.width/2,halfH=paper.height/2;
  const dx=cx-halfW,dy=cy-halfH,w=s.width/2,h=s.height/2;
  if(Math.abs(dx)>=halfW+w*Math.abs(C)+h*Math.abs(S)||
     Math.abs(dy)>=halfH+w*Math.abs(S)+h*Math.abs(C)||
     Math.abs(dx*C+dy*S)>=w+halfW*Math.abs(C)+halfH*Math.abs(S)||
     Math.abs(-dx*S+dy*C)>=h+halfW*Math.abs(S)+halfH*Math.abs(C))fail();
  return s;
 }
 function refs(models,paper){
  const result=new Map();
  for(const model of models)for(const page of model.pages)for(const s of page.strokes){
   if(s.tool!=='image')continue;
   validate(s,paper?.studio?QuantumInkPaper.size(page,paper):paper);
   const r=s.resource,prior=result.get(r.key);
   if(prior&&Object.keys(r).some(k=>r[k]!==prior[k]))throw Error('Несогласованные ссылки ресурсов Ink');
   result.set(r.key,r);
  }
  return result;
 }
 globalThis.QuantumInkImages=Object.freeze({limits,validateRef,validate,refs});
})();
