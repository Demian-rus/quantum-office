/* Attached captions share a measured SVG layout in the editor, saved SVG and PDF.
   Model offsets are SVG-space vectors from the owning anchor to the caption centre. */
import {qwAlignSVGText} from './work-layout.js';
function qwLabelSVG(id,anchor,position,markup,options={}){
 const esc=s=>String(s).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
 return '<g data-qw-label="'+esc(id)+'" data-label-anchor-x="'+anchor.x+'" data-label-anchor-y="'+anchor.y+'" data-label-mode="'+(options.free?'fixed':position?.mode||'auto')+'" data-label-dx="'+(position?.dx||0)+'" data-label-dy="'+(position?.dy||0)+'"'+(options.plot?' data-label-plot="true"':'')+(options.contour?' data-label-contour="'+esc(JSON.stringify(options.contour))+'" data-label-outward="'+esc(JSON.stringify(options.outward))+'"':'')+'>'+markup+'</g>';
}
function qwLabelSegmentHits(a,b,box,padding=0){
 const r={x:box.x-padding,y:box.y-padding,w:box.w+2*padding,h:box.h+2*padding},dx=b.x-a.x,dy=b.y-a.y;let near=0,far=1;
 for(const [p,q]of[[-dx,a.x-r.x],[dx,r.x+r.w-a.x],[-dy,a.y-r.y],[dy,r.y+r.h-a.y]]){
  if(Math.abs(p)<1e-9){if(q<0)return false;continue;}const t=q/p;
  if(p<0){if(t>far)return false;near=Math.max(near,t);}else{if(t<near)return false;far=Math.min(far,t);}
 }return near<=far;
}
function qwLabelBoxOverlap(a,b,padding=0){return Math.max(0,Math.min(a.x+a.w+padding,b.x+b.w)-Math.max(a.x-padding,b.x))*Math.max(0,Math.min(a.y+a.h+padding,b.y+b.h)-Math.max(a.y-padding,b.y));}
function qwClosedContour(points){
 if(points.length<4)return null;
 const a=points[0],b=points.at(-1);if(Math.hypot(a.x-b.x,a.y-b.y)>.001)return null;
 const ps=points.slice(0,-1);
 if(ps.some((p,i)=>ps.some((q,j)=>j<i&&Math.hypot(p.x-q.x,p.y-q.y)<.001)))return null;
 const area=ps.reduce((s,p,i)=>{const q=ps[(i+1)%ps.length];return s+p.x*q.y-p.y*q.x;},0);
 return Math.abs(area)>1e-5?ps:null;
}
function qwContourOutward(ps,i){
 const p=ps[i],a=ps[(i+ps.length-1)%ps.length],b=ps[(i+1)%ps.length];
 const sign=Math.sign(ps.reduce((s,p,j)=>{const q=ps[(j+1)%ps.length];return s+p.x*q.y-p.y*q.x;},0));
 const u=Math.hypot(p.x-a.x,p.y-a.y)||1,v=Math.hypot(b.x-p.x,b.y-p.y)||1;
 const x=sign*((p.y-a.y)/u+(b.y-p.y)/v),y=-sign*((p.x-a.x)/u+(b.x-p.x)/v),n=Math.hypot(x,y)||1;
 return {x:x/n,y:y/n};
}
function qwPointInContour(p,ps){
 let inside=false;
 for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}
 return inside;
}
function qwContourPenalty(box,ps){
 const corners=[{x:box.x,y:box.y},{x:box.x+box.w,y:box.y},{x:box.x,y:box.y+box.h},{x:box.x+box.w,y:box.y+box.h},{x:box.x+box.w/2,y:box.y+box.h/2}];
 return corners.some(p=>qwPointInContour(p,ps))||ps.some((p,i)=>qwLabelSegmentHits(p,ps[(i+1)%ps.length],box,1))?1:0;
}
function qwChooseLabelBox(anchor,initial,bounds,segments,occupied,contour=null,outward=null){
 const score=r=>{
  const outside=Math.max(0,bounds.x-r.x)+Math.max(0,r.x+r.w-bounds.x-bounds.w)+Math.max(0,bounds.y-r.y)+Math.max(0,r.y+r.h-bounds.y-bounds.h);
  let lines=0;for(const s of segments){if(s.maxX<r.x-s.pad||s.minX>r.x+r.w+s.pad||s.maxY<r.y-s.pad||s.minY>r.y+r.h+s.pad)continue;if(qwLabelSegmentHits(s.a,s.b,r,s.pad))lines++;}
  const labels=occupied.reduce((sum,b)=>sum+qwLabelBoxOverlap(r,b,2),0);const inside=contour?qwContourPenalty(r,contour):0;
  const dx=r.x+r.w/2-anchor.x,dy=r.y+r.h/2-anchor.y;
  const direction=outward&&dx*outward.x+dy*outward.y<=0?1:0;
  return outside*100000+lines*10000+labels*100+inside*5000+direction*10;
 };
 const initialScore=score(initial);let best={box:initial,score:initialScore,initialScore};if(best.score===0)return best;
 for(const gap of [10,16,24,34,46,60]){
  // Preserve safe existing positions. NW is preferred over SE when NE crosses an outgoing line.
  const xs=[anchor.x+gap,anchor.x-initial.w-gap],ys=[anchor.y-initial.h-gap/2,anchor.y+gap];
  const candidates=[{x:xs[0],y:ys[0]},{x:xs[1],y:ys[0]},{x:xs[0],y:ys[1]},{x:xs[1],y:ys[1]},
   {x:anchor.x-initial.w/2,y:anchor.y-initial.h-gap},{x:anchor.x-initial.w/2,y:anchor.y+gap},{x:xs[0],y:anchor.y-initial.h/2},{x:xs[1],y:anchor.y-initial.h/2}];
  if(outward)candidates.sort((a,b)=>((b.x+initial.w/2-anchor.x)*outward.x+(b.y+initial.h/2-anchor.y)*outward.y)-((a.x+initial.w/2-anchor.x)*outward.x+(a.y+initial.h/2-anchor.y)*outward.y));
  for(const c of candidates){const box={...c,w:initial.w,h:initial.h},next=score(box);if(next<best.score)best={box,score:next,initialScore};if(next===0)return best;}
  if(initial.w<bounds.w-8&&initial.h<bounds.h-8)for(const c of candidates){
   const box={x:Math.max(bounds.x+4,Math.min(c.x,bounds.x+bounds.w-initial.w-4)),y:Math.max(bounds.y+4,Math.min(c.y,bounds.y+bounds.h-initial.h-4)),w:initial.w,h:initial.h},next=score(box);
   if(next<best.score)best={box,score:next,initialScore};if(next===0)return best;
  }
 }return best;
}
function qwLabelGeometry(svg){
  const inverse=svg.getCTM().inverse();
  const matrix=e=>inverse.multiply(e.getCTM()),point=(m,x,y)=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f});
  const rect=e=>{const b=e.getBBox(),m=matrix(e),ps=[[b.x,b.y],[b.x+b.width,b.y],[b.x+b.width,b.y+b.height],[b.x,b.y+b.height]].map(([x,y])=>point(m,x,y));return {x:Math.min(...ps.map(p=>p.x)),y:Math.min(...ps.map(p=>p.y)),w:Math.max(...ps.map(p=>p.x))-Math.min(...ps.map(p=>p.x)),h:Math.max(...ps.map(p=>p.y))-Math.min(...ps.map(p=>p.y))};};
  return {matrix,point,rect};
}
function qwLabelSegments(svg,matrix,point,rect,diagnostic=false){
  const segments=[];
  let owner='';
  const add=(a,b,pad,ink)=>segments.push({owner,a,b,pad,ink,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)});
  for(const e of svg.querySelectorAll('path,line,polyline,polygon,rect,circle,ellipse')){
   if(e.closest('defs,[data-qw-label],[data-qw-editor-only]')||e.hasAttribute('data-qw-vertex'))continue;
   owner=e.closest('[data-qw-label-owner]')?.dataset.qwLabelOwner||e.dataset.qwAxisShaft||e.localName;
   const style=getComputedStyle(e),stroke=style.stroke;
   if(e.hasAttribute('data-qw-grid-line')||['rgb(217, 222, 228)','rgb(220, 230, 236)'].includes(stroke))continue; // construction/grid lines are background
   const radius=Number(e.getAttribute('r'))||0,filledPoint=e.tagName==='circle'&&radius<=7&&style.fill!=='none';
   const filledHead=e.hasAttribute('data-qw-arrow-head')&&style.fill!=='none';
   if((stroke==='none'||Number(style.strokeOpacity)===0)&&!filledPoint&&!filledHead)continue;
   const m=matrix(e),width=parseFloat(style.strokeWidth)||1,pad=Math.max(1.2,width/2)+2;
   if(filledPoint){const b=rect(e),cx=b.x+b.w/2,cy=b.y+b.h/2;
    if(!diagnostic){for(let x=b.x;x<=b.x+b.w+1;x+=2)add({x,y:b.y},{x,y:b.y+b.h},1.5,0);continue;}
    for(let x=b.x;b.w>0&&x<=b.x+b.w;x+=1){const dy=b.h/2*Math.sqrt(Math.max(0,1-((x-cx)/(b.w/2))**2));add({x,y:cy-dy},{x,y:cy+dy},1.5,0);}
    continue;}
   const length=e.getTotalLength();if(!Number.isFinite(length)||length===0)continue;
   const count=e.tagName==='line'?1:Math.min(1200,Math.max(2,Math.ceil(length/2)));let previous=null;
   const clip=e.closest('[clip-path]');
   for(let n=0;n<=count;n++){const p=e.getPointAtLength(length*n/count),p2=point(m,p.x,p.y);
    if(previous&&(!clip||Math.max(previous.x,p2.x)>=82&&Math.min(previous.x,p2.x)<=451&&Math.max(previous.y,p2.y)>=46&&Math.min(previous.y,p2.y)<=262))add(previous,p2,pad,width/2);previous=p2;
   }
   for(const end of ['start','end'])if(style.getPropertyValue('marker-'+end)&&style.getPropertyValue('marker-'+end)!=='none'){
    const p=e.getPointAtLength(end==='start'?0:length),at=point(m,p.x,p.y),r=width*5;
    add({x:at.x-r,y:at.y},{x:at.x+r,y:at.y},r,null);
   }
  }
  return segments;
}
// The screen may use fractional pixel metrics; only the private measuring
// box of a content-addressed Ink vector opts into a fixed raster scale.
function qwSVGMeasurementScale(host,target){
 const dpr=Number(globalThis.devicePixelRatio);
 if(Number.isFinite(target)&&target>0&&Number.isFinite(dpr)&&dpr>0&&target!==dpr)host.style.zoom=String(target/dpr);
}
function qwPlaceSVGLabels(source,measurementScale){
 if(typeof document==='undefined'||!document.body||(!source.includes('data-qw-label=')&&!source.includes('data-axis-tip-x=')))return source;
 const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:520px;height:320px;visibility:hidden;pointer-events:none';qwSVGMeasurementScale(host,measurementScale);host.innerHTML=source;document.body.append(host);
 try{
  const svg=host.querySelector('svg'),labels=[...svg.querySelectorAll('[data-qw-label]')];
  const {matrix,point,rect}=qwLabelGeometry(svg);
  const anchor=e=>{const owner=e.closest('[data-qw-label-owner]')||svg;return point(matrix(owner),Number(e.dataset.labelAnchorX),Number(e.dataset.labelAnchorY));};
  const move=(e,dx,dy)=>{const m=matrix(e.parentElement),det=m.a*m.d-m.b*m.c;e.setAttribute('transform','translate('+((m.d*dx-m.c*dy)/det)+' '+((-m.b*dx+m.a*dy)/det)+')');};
  const segments=qwLabelSegments(svg,matrix,point,rect);
  qwAlignSVGText(svg,{manual:false});
  const occupied=[...svg.querySelectorAll('text')].filter(e=>!e.closest('[data-qw-label],defs')).map(rect);
  // Explicit positions and free text are obstacles, never targets for automatic nudging.
  for(const e of labels.filter(e=>e.dataset.labelMode!=='auto')){
   const a=anchor(e),r=rect(e);
   if(e.dataset.labelMode==='manual')move(e,a.x+Number(e.dataset.labelDx)-r.x-r.w/2,a.y+Number(e.dataset.labelDy)-r.y-r.h/2);
   occupied.push({...rect(e),element:e});
  }
  for(const e of labels){
   const a=anchor(e),r=rect(e),bounds=e.dataset.labelPlot?{x:82,y:46,w:369,h:216}:{x:3,y:3,w:514,h:314};
   const ownFixed=e.dataset.labelMode!=='auto',others=ownFixed?occupied.filter(b=>b.element!==e):occupied;
   const contour=!ownFixed&&e.dataset.labelContour?JSON.parse(e.dataset.labelContour):null,outward=contour?JSON.parse(e.dataset.labelOutward):null;
   const placement=qwChooseLabelBox(a,r,bounds,segments,others,contour,outward);
   if(!ownFixed){move(e,placement.box.x-r.x,placement.box.y-r.y);occupied.push(rect(e));}
   const final=rect(e);e.dataset.labelWorldX=a.x;e.dataset.labelWorldY=a.y;e.dataset.labelOffsetX=final.x+final.w/2-a.x;e.dataset.labelOffsetY=final.y+final.h/2-a.y;
   // Manual positions stay exact even when unsafe; the editor exposes the conflict.
   const conflict=ownFixed?qwChooseLabelBox(a,final,bounds,segments,others).initialScore:placement.score;
   e.dataset.labelConflict=String(conflict>0);e.style.cursor='grab';e.style.pointerEvents='bounding-box';
  }
  if(svg.querySelector('.qw-axis-title[data-axis-tip-x]'))qwAlignSVGText(svg,{manual:false,expand:true});
  return new XMLSerializer().serializeToString(svg);
 }finally{host.remove();}
}
export {qwSVGMeasurementScale,qwLabelSVG,qwLabelSegmentHits,qwLabelBoxOverlap,qwChooseLabelBox,qwPlaceSVGLabels,qwClosedContour,qwContourOutward,qwPointInContour,qwContourPenalty};
