/* INK-QUALITY-02: pure image-frame geometry. Not yet wired to persisted Ink.
 * All frame coordinates are mm, crop values are normalized source coordinates.
 * Functions do not mutate inputs, DOM, resources, or the document history. */
const finite=Number.isFinite;
const CORNERS=Object.freeze({nw:[-1,-1],ne:[1,-1],se:[1,1],sw:[-1,1]});
const EPS=1e-9;
export const FULL_CROP=Object.freeze({left:0,top:0,right:1,bottom:1});

export function normalizeRotation(degrees){
 if(!finite(degrees))throw Error('Некорректный угол изображения');
 return ((degrees%360)+360)%360;
}
export function validateCrop(c){
 if(!c||![c.left,c.top,c.right,c.bottom].every(finite)||
    c.left<0||c.top<0||c.right>1||c.bottom>1||c.right<=c.left||c.bottom<=c.top)
  throw Error('Некорректная обрезка изображения');
 return c;
}
export function validateImageFrame(frame){
 if(!frame||![frame.x,frame.y,frame.width,frame.height,frame.rotation].every(finite)||
    frame.width<=0||frame.height<=0||frame.rotation<0||frame.rotation>=360)
  throw Error('Некорректная геометрия изображения');
 validateCrop(frame.crop);
 if(![frame.x+frame.width,frame.y+frame.height].every(finite))throw Error('Переполнение координат изображения');
 return frame;
}
function basis(rotation){
 const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return [{x:c,y:s},{x:-s,y:c}];
}
const dot=(a,b)=>a.x*b.x+a.y*b.y;
function center(f){return {x:f.x+f.width/2,y:f.y+f.height/2};}
function world(f,u,v){
 const c=center(f),[a,b]=basis(f.rotation);
 return {x:c.x+u*a.x+v*b.x,y:c.y+u*a.y+v*b.y};
}
export function imageCorners(frame){
 const f=validateImageFrame(frame);
 return Object.values(CORNERS).map(([sx,sy])=>world(f,sx*f.width/2,sy*f.height/2));
}
export function imageBounds(frame){
 const pts=imageCorners(frame);
 return {x:Math.min(...pts.map(p=>p.x)),y:Math.min(...pts.map(p=>p.y)),
         u:Math.max(...pts.map(p=>p.x)),v:Math.max(...pts.map(p=>p.y))};
}
export function imageInRect(frame,rect){
 if(!rect||![rect.x,rect.y,rect.u,rect.v].every(finite)||rect.x>rect.u||rect.y>rect.v)
  throw Error('Некорректная рамка выделения');
 const box=imageBounds(frame);
 if(box.u<rect.x-EPS||box.x>rect.u+EPS||box.v<rect.y-EPS||box.y>rect.v+EPS)return false;
 if(box.x>=rect.x&&box.y>=rect.y&&box.u<=rect.u&&box.v<=rect.v)return true;
 // Separating-axis theorem for a rotated frame vs axis-aligned selection.
 // Handles point and line rectangles, touching edges, and partial overlap.
 const [a,b]=basis(frame.rotation),c=center(frame);
 const rw=(rect.u-rect.x)/2,rh=(rect.v-rect.y)/2;
 const delta={x:rect.x+rw-c.x,y:rect.y+rh-c.y};
 return [a,b].every((axis,i)=>{
  const radius=(i?frame.height:frame.width)/2;
  const projected=rw*Math.abs(axis.x)+rh*Math.abs(axis.y);
  return Math.abs(dot(delta,axis))<=radius+projected+EPS;
 });
}
export function imageHitSweep(frame,from,to,radius){
 const f=validateImageFrame(frame),c=center(f),[a,b]=basis(f.rotation);
 const local=p=>({x:dot({x:p.x-c.x,y:p.y-c.y},a),y:dot({x:p.x-c.x,y:p.y-c.y},b)});
 const p=local(from),q=local(to),w=f.width/2,h=f.height/2;
 const inside=p=>Math.abs(p.x)<=w&&Math.abs(p.y)<=h;
 if(inside(p)||inside(q))return true;
 const corners=[{x:-w,y:-h},{x:w,y:-h},{x:w,y:h},{x:-w,y:h}];
 return corners.some((v,i)=>QuantumInkBoard.distanceBetweenSegmentsSquared(p,q,v,corners[(i+1)%4])<=radius*radius);
}
export function rotateImage(frame,angle){
 validateImageFrame(frame);
 return {...frame,rotation:normalizeRotation(angle)};
}
export function resizeImageCorner(frame,corner,pointer,minSize=.5){
 const f=validateImageFrame(frame);
 const signs=Object.hasOwn(CORNERS,corner)?CORNERS[corner]:null;
 if(!signs||!pointer||![pointer.x,pointer.y,minSize].every(finite)||minSize<=0)
  throw Error('Некорректное изменение размера изображения');
 const [sx,sy]=signs,anchor=world(f,-sx*f.width/2,-sy*f.height/2);
 const [a,b]=basis(f.rotation);
 const v={x:sx*f.width*a.x+sy*f.height*b.x,y:sx*f.width*a.y+sy*f.height*b.y};
 const delta={x:pointer.x-anchor.x,y:pointer.y-anchor.y};
 const k=Math.max(minSize/Math.min(f.width,f.height),dot(delta,v)/dot(v,v));
 const w=f.width*k,h=f.height*k,c={x:anchor.x+k*v.x/2,y:anchor.y+k*v.y/2};
 return validateImageFrame({...f,x:c.x-w/2,y:c.y-h/2,width:w,height:h});
}
export function cropImageFrame(frame,crop){
 const f=validateImageFrame(frame),next=validateCrop(crop),old=f.crop;
 const fullWidth=f.width/(old.right-old.left),fullHeight=f.height/(old.bottom-old.top);
 const width=fullWidth*(next.right-next.left),height=fullHeight*(next.bottom-next.top);
 const c=world(f,fullWidth*(next.left+next.right-old.left-old.right)/2,
                 fullHeight*(next.top+next.bottom-old.top-old.bottom)/2);
 // Preserve the source's physical scale and world position, even under rotation.
 return validateImageFrame({...f,x:c.x-width/2,y:c.y-height/2,width,height,crop:{...next}});
}
export function fitImageFrame(sourceWidth,sourceHeight,area){
 if(![sourceWidth,sourceHeight,area?.x,area?.y,area?.width,area?.height].every(finite)||
    Math.min(sourceWidth,sourceHeight,area.width,area.height)<=0)
  throw Error('Некорректные размеры исходного изображения');
 const k=Math.min(area.width/sourceWidth,area.height/sourceHeight);
 const width=sourceWidth*k,height=sourceHeight*k;
 return validateImageFrame({x:area.x+(area.width-width)/2,y:area.y+(area.height-height)/2,
                            width,height,rotation:0,crop:{...FULL_CROP}});
}
export function translateImage(frame,dx,dy){
 validateImageFrame(frame);
 if(![dx,dy].every(finite))throw Error('Некорректное перемещение изображения');
 return validateImageFrame({...frame,x:frame.x+dx,y:frame.y+dy});
}
export function reorderInkObjects(objects,selection,action){
 if(!['front','back','forward','backward'].includes(action))throw Error('Неизвестная команда слоя');
 const selected=new Set(selection),isSelected=o=>selected.has(o.id);
 let result=objects.slice();
 if(action==='front'||action==='back'){
  const picked=result.filter(isSelected),rest=result.filter(o=>!isSelected(o));
  result=action==='front'?[...rest,...picked]:[...picked,...rest];
 }else if(action==='forward'){
  for(let i=result.length-2;i>=0;i--)
   if(isSelected(result[i])&&!isSelected(result[i+1]))[result[i],result[i+1]]=[result[i+1],result[i]];
 }else{
  for(let i=1;i<result.length;i++)
   if(isSelected(result[i])&&!isSelected(result[i-1]))[result[i],result[i-1]]=[result[i-1],result[i]];
 }
 // Preserve identity when no operation is needed, to avoid a spurious Undo entry.
 return result.every((o,i)=>o===objects[i])?objects:result;
}

// Compute the feasible uniform scale interval ONCE at gesture start.
 // Each coordinate and SAT overlap inequality is affine in k about the anchor.
export function uniformInkScaleInterval(objects,anchor,paper={width:210,height:297}){
 let min=.01,max=120000;
 const ge=(a,b)=>{ // a + b*k >= 0
  if(b>0)min=Math.max(min,-a/b);
  else if(b<0)max=Math.min(max,-a/b);
  else if(a<0){min=1;max=0;}
 };
 const range=(a,b,lo,hi)=>{ge(a-lo,b);ge(hi-a,-b);};
 for(const s of objects){
  if(s.tool!=='image'){
   // Scale widths/capture sampling too, so preview and committed mixed geometry agree.
   if(s.widthMm){min=Math.max(min,.1/s.widthMm);max=Math.min(max,25/s.widthMm);}
   if(s.captureScale){min=Math.max(min,s.captureScale/100);max=Math.min(max,s.captureScale/.01);}
   for(const [x,y] of s.points){
    range(anchor.x,x-anchor.x,0,paper.width);range(anchor.y,y-anchor.y,0,paper.height);
   }
   continue;
  }
  range(anchor.x,s.x-anchor.x,-1200,1200);range(anchor.y,s.y-anchor.y,-1200,1200);
  min=Math.max(min,.01/s.width,.01/s.height);max=Math.min(max,1200/s.width,1200/s.height);
  const c=center(s),[a,b]=basis(s.rotation),page={x:paper.width/2,y:paper.height/2};
  for(const axis of [{x:1,y:0},{x:0,y:1},a,b]){
   const A=dot({x:anchor.x-page.x,y:anchor.y-page.y},axis);
   const B=dot({x:c.x-anchor.x,y:c.y-anchor.y},axis);
   const P=page.x*Math.abs(axis.x)+page.y*Math.abs(axis.y);
   const R=s.width/2*Math.abs(dot(a,axis))+s.height/2*Math.abs(dot(b,axis));
   // strict intersection margin, avoiding an unreachable frame outside the page
   ge(P-A-1e-8,R-B);ge(P+A-1e-8,R+B);
  }
 }
 return {min,max};
}
// Classic Ink host consumes the same functions, not a second geometry engine.
globalThis.QuantumInkImageGeometry=Object.freeze({FULL_CROP,validateImageFrame,imageCorners,imageBounds,imageInRect,imageHitSweep,rotateImage,resizeImageCorner,cropImageFrame,fitImageFrame,translateImage,reorderInkObjects,uniformInkScaleInterval});
