/* PHOTO STUDIO 02: camera and measuring instruments. Nothing here is document data.
   A stage scroll offset is the logical document coordinate at the viewport centre times
   zoom, because the scroll plane has half a viewport of workspace on every edge. */
const ps02ViewportBounds=new WeakMap();
let ps02ViewportWatch=null;
function ps02Gutters(stage){
 const host=stage?.closest('.ps02-viewport');
 if(!host)return;
 // Independently measured overlay limits: do not make a compact drawer
 // size the canvas grid, and keep both context and zoom controls exposed.
 const editor=host.closest('.qs-editor-layout');
 if(editor){
  const outer=editor.getBoundingClientRect(),inside=host.getBoundingClientRect(),factor=outer.height/editor.clientHeight||1;
  editor.style.setProperty('--ps02-flyout-top',Math.max(0,(inside.top-outer.top)/factor)+'px');
  editor.style.setProperty('--ps02-flyout-bottom',Math.max(0,(outer.bottom-inside.bottom)/factor)+'px');
 }
 const plane=stage.firstElementChild,frame=plane?.querySelector('.qs-stage-inner');
 if(!frame)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 const key=[w,h,frame.offsetWidth,frame.offsetHeight].join('/');
 if(plane.dataset.geom===key)return;
 plane.dataset.geom=key;plane.style.setProperty('--ps02-half-x',w/2+'px');plane.style.setProperty('--ps02-half-y',h/2+'px');
}
// Measure the unobstructed drawing area, including compact flyouts that overlay
// (rather than resize) the stage. Its midpoint is a client-pixel anchor.
export function ps04FitArea(stage){
 const b=stage.getBoundingClientRect(),editor=stage.closest('.qs-editor-layout');
 let left=b.left,right=b.right;
 for(const [side,sel] of [['left','.qs-sidebar'],['right','.qs-inspector']]){
  const r=editor?.querySelector(sel)?.getBoundingClientRect();
  if(!r?.width||!r.height||r.bottom<=b.top||r.top>=b.bottom)continue;
  if(side==='left'&&r.left<=left+1&&r.right>left)left=Math.min(right,r.right);
  if(side==='right'&&r.right>=right-1&&r.left<right)right=Math.max(left,r.left);
 }
 return {width:(right-left)/(b.width/stage.clientWidth||1),point:{x:(left+right)/2,y:(b.top+b.bottom)/2},key:[left,b.top,right,b.bottom].map(n=>n.toFixed(2)).join('/')};
}
let ps04FitFrame=0;
export function ps04QueueFit(stage){
 if(!stage?.isConnected||!qoPhotoFit.active)return;
 cancelAnimationFrame(ps04FitFrame);
 ps04FitFrame=requestAnimationFrame(()=>{if(stage.isConnected&&qoPhotoFit.active&&stage.dataset.ps04Fit!==ps04FitArea(stage).key)qoPhotoFit();});
}
export function ps02Anchor(stage,point){
 const c=stage?.querySelector('#qo-photo-canvas');if(!c)return null;
 const r=c.getBoundingClientRect(),b=stage.getBoundingClientRect();
 const x=point?.x??(b.left+b.width/2),y=point?.y??(b.top+b.height/2);
 if(!r.width||!r.height)return null;
 return {u:(x-r.left)/r.width,v:(y-r.top)/r.height};
}
export function ps02PlaceAnchor(stage,a,point){
 if(!stage||!a)return;ps02Gutters(stage);
 const c=stage.querySelector('#qo-photo-canvas'),r=c.getBoundingClientRect(),b=stage.getBoundingClientRect();
 const x=point?.x??(b.left+b.width/2),y=point?.y??(b.top+b.height/2);
 const sx=b.width/stage.offsetWidth||1,sy=b.height/stage.offsetHeight||1;
 stage.scrollLeft+=(r.left+a.u*r.width-x)/sx;stage.scrollTop+=(r.top+a.v*r.height-y)/sy;
 ps02PaintRulers(stage);
}
function ps02Axis(host,axis,origin,scale,len,visible){
 const el=host.querySelector('[data-qs-ruler="'+axis+'"]');
 const b=el.getBoundingClientRect(),horizontal=axis==='x';
 const style=el.ownerDocument?.defaultView?.getComputedStyle(el),logical=parseFloat(horizontal?style?.width:style?.height)||(horizontal?el.offsetWidth:el.offsetHeight);
 const factor=(horizontal?b.width:b.height)/logical;if(!(factor>0&&scale>0))return;
 const off=(origin-(horizontal?b.left:b.top))/factor,k=scale/factor;
 const major=[1,2,5,10].map(n=>n*10**Math.floor(Math.log10(62/k))).find(n=>n*k>=61.9999),minor=major/5;
 const lo=Math.floor(-off/k/minor)-1,hi=Math.ceil((visible/factor-off)/k/minor)+1;
 const key=[lo,hi,k,len].join('/');
 let t=el.firstElementChild;
 if(key!==el.dataset.ticks||!t){
  el.dataset.ticks=key;const marks=new Map(),add=(v,m,label,ref)=>{const prev=marks.get(v); marks.set(v,{v,major:m||prev?.major,label:label||prev?.label,ref:ref||prev?.ref||''});};
  // Keep the ruler continuous over the mat; the three exact references also calibrate
  // non-round documents and the minor unlabelled mid-point can be independently measured.
  for(let n=lo;n<=hi;n++)add(n*minor,n%5===0,n%5===0,'');
  for(const [v,ref] of [[0,'start'],[len/2,'middle'],[len,'end']]){
   const gap=Math.min(v%major,major-v%major)*k;
   add(v,true,ref==='start'||gap>40||v%major===0,ref);
  }
  t=el.ownerDocument.createElement('span');t.className='ps02-ruler-track';
  for(const m of [...marks.values()].sort((a,b)=>a.v-b.v)){
   const i=el.ownerDocument.createElement('i');i.style[horizontal?'left':'top']=m.v*k+'px';i.dataset.value=String(m.v);
   if(m.major)i.classList.add('major');if(m.ref)i.dataset.ref=m.ref;
   if(m.label){const lab=el.ownerDocument.createElement('b');lab.textContent=String(m.v);i.append(lab);}t.append(i);
  }
  el.replaceChildren(t);
 }
 t.style.transform=horizontal?'translateX('+off+'px)':'translateY('+off+'px)';
}
export function ps02PaintRulers(stage){
 const host=stage?.closest('.ps02-viewport');if(!host||host.dataset.rulers!=='true')return;
 const c=stage.querySelector('#qo-photo-canvas'),r=c?.getBoundingClientRect();
 if(!r?.width||!r.height)return;
 ps02Axis(host,'x',r.left,r.width/c.width,c.width,host.querySelector('[data-qs-ruler=x]').getBoundingClientRect().width);
 ps02Axis(host,'y',r.top,r.height/c.height,c.height,host.querySelector('[data-qs-ruler=y]').getBoundingClientRect().height);
}
export function ps02BindViewport(frame,rulers){
 const stage=frame?.closest('#qs-stage'),host=stage?.closest('.ps02-viewport');if(!host)return;
 if(ps02ViewportWatch?.stage!==stage){
  ps02ViewportWatch?.watch?.disconnect();
  const watch=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!stage.isConnected)return;ps02Gutters(stage);ps02PaintRulers(stage);ps04QueueFit(stage);}):null;
  ps02ViewportWatch={stage,watch};watch?.observe(stage);for(const d of stage.closest('.qs-editor-layout')?.querySelectorAll('.qs-sidebar,.qs-inspector')||[])watch?.observe(d);
  stage.addEventListener('scroll',()=>ps02PaintRulers(stage),{passive:true});
 }
 const state=String(!!rulers);
 if(host.dataset.rulers!==state){
  host.dataset.rulers=state;
  if(!rulers)for(const e of host.querySelectorAll('[data-qs-ruler]')){e.replaceChildren();delete e.dataset.ticks;}
 }
 frame.dataset.rulers=state;
 host.closest('.qs-center')?.querySelector('[data-action="photo-rulers"]')?.setAttribute('aria-pressed',state);
 ps02Gutters(stage);ps02PaintRulers(stage);
 if(!ps02ViewportBounds.has(stage)){ps02ViewportBounds.set(stage,true);ps02PlaceAnchor(stage,{u:.5,v:.5});}
}
export function ps02Shortcut(e,action){
 if(!e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.isComposing||e.code!=='KeyR'||e.target?.closest?.('input,textarea,select,[contenteditable=true],dialog'))return false;
 e.preventDefault();e.stopImmediatePropagation();action();return true;
}
