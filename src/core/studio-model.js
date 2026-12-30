import {ps03ValidateShape} from './ps03-shapes.js';
import {PHOTO_ADVANCED,PHOTO_LIMITS,validatePhotoExtras} from './studio-photo.js';
/** TASK095: pure, version-one-compatible Studio geometry and project validation. */
export const PHOTO_DEFAULTS=Object.freeze({brightness:100,contrast:100,saturation:100,exposure:0,blur:0,intensity:100,filter:'none',...PHOTO_ADVANCED});
export function photoFilter(adjust={}){
 const a={...PHOTO_DEFAULTS,...adjust},strength=a.intensity/100;
 const fx=a.filter==='mono'?` grayscale(${strength})`:a.filter==='sepia'?` sepia(${strength})`:a.filter==='vivid'?` saturate(${1+strength}) contrast(${1+.15*strength})`:'';
 return `brightness(${a.brightness*Math.pow(2,a.exposure)}%) contrast(${a.contrast}%) saturate(${a.saturation}%) blur(${a.blur}px)`+fx;
}
export function photoCrop(left,top,right,bottom){
 const v=[left,top,right,bottom].map(Number);
 if(v.some(x=>!Number.isFinite(x)||x<0||x>95)||v[0]+v[2]>95||v[1]+v[3]>95)throw Error('Оставьте не менее 5% ширины и высоты фотографии');
 return {x:v[0]/100,y:v[1]/100,w:1-(v[0]+v[2])/100,h:1-(v[1]+v[3])/100};
}
export function rotatePoint(p,c,degrees){const r=degrees*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r);return [c[0]+(p[0]-c[0])*cs-(p[1]-c[1])*sn,c[1]+(p[0]-c[0])*sn+(p[1]-c[1])*cs];}
export function validateStudioProject(value,{copy=true}={}){
 const fail=()=>{throw Error('Некорректный проект QSTUDIO: данные не изменены');};
 if(!value||value.version!==1||!Array.isArray(value.strokes)||value.strokes.length>5000)fail();
 for(const key of ['width','height'])if(!Number.isInteger(value[key])||value[key]<64||value[key]>4096)fail();
 const finite=(x,min=-100000,max=100000)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 const color=x=>typeof x==='string'&&/^#[\da-f]{6}$/i.test(x);
 const image=x=>typeof x==='string'&&(!x||/^data:image\/(png|jpeg|webp);base64,[\da-z+/=\s]+$/i.test(x));
 if(value.bg!==undefined&&!color(value.bg))fail();if(value.backgroundOpacity!==undefined&&!finite(value.backgroundOpacity,0,1))fail();if(value.imageSrc!==undefined&&!image(value.imageSrc))fail();
 const checkAdjust=a=>{if(a===undefined)return;if(!a||typeof a!=='object')fail();for(const [key,min,max] of [['brightness',0,200],['contrast',0,200],['saturation',0,200],['exposure',-3,3],['blur',0,20],['intensity',0,100]])if(a[key]!==undefined&&!finite(a[key],min,max))fail();for(const [key,[min,max]]of Object.entries(PHOTO_LIMITS))if(a[key]!==undefined&&!finite(a[key],min,max))fail();if(a.filter!==undefined&&!['none','mono','sepia','vivid'].includes(a.filter))fail();};
 checkAdjust(value.adjust);const ids=new Set();let points=0;
 for(const o of value.strokes){
  if(!o||typeof o.id!=='string'||!o.id||ids.has(o.id)||!['rect','ellipse','line','brush','text','image','triangle'].includes(o.tool)||!Array.isArray(o.points)||!o.points.length)fail();ids.add(o.id);
  if(Object.hasOwn(o,'psShape'))ps03ValidateShape(o);
  points+=o.points.length;if(points>300000)fail();
  for(const p of o.points)if(!Array.isArray(p)||p.length!==2||!p.every(x=>finite(x)))fail();
  if(o.name!==undefined&&(typeof o.name!=='string'||!o.name.trim()||o.name.length>120))fail();if(o.mask!==undefined&&!['none','rect','round','circle','ellipse'].includes(o.mask))fail();if(o.roundness!==undefined&&!finite(o.roundness,0,.5))fail();if(o.size!==undefined&&!finite(o.size,.1,1000))fail();if(o.opacity!==undefined&&!finite(o.opacity,0,1))fail();if(o.rotation!==undefined&&!finite(o.rotation,-36000,36000))fail();if(o.color!==undefined&&!color(o.color))fail();
  if(o.tool==='image'){if(o.frame!==undefined&&(!o.frame||typeof o.frame!=='object'||Array.isArray(o.frame)||!finite(o.frame.zoom,1,10)||!finite(o.frame.panX,-1,1)||!finite(o.frame.panY,-1,1)))fail();if(!image(o.src)||!o.src||!finite(o.w,1,100000)||!finite(o.h,1,100000))fail();checkAdjust(o.adjust);if(o.crop){const c=o.crop;if(!['x','y','w','h'].every(k=>finite(c[k],0,1))||c.w<.05||c.h<.05||c.x+c.w>1.00001||c.y+c.h>1.00001)fail();}}
  if(o.tool==='image')validatePhotoExtras(o);
  if(Object.hasOwn(o,'psEquation')){const q=o.psEquation;if(o.tool!=='image'||!q||typeof q!=='object'||Array.isArray(q)||q.version!==3||typeof q.source!=='string'||!q.source.trim()||q.source.length>4096||!color(q.color))fail();}
  if(o.tool==='text'){
   if(o.textCase!==undefined&&!['normal','upper','lower'].includes(o.textCase))fail();
   if(o.textPadding!==undefined&&!finite(o.textPadding,0,96))fail();
   if(o.runs!==undefined){
    if(!Array.isArray(o.runs)||o.runs.length>1000||typeof o.text!=='string')fail();let end=0;
    for(const run of o.runs){
     if(!run||typeof run!=='object'||!Number.isInteger(run.start)||!Number.isInteger(run.end)||run.start<end||run.end<=run.start||run.end>o.text.length)fail();end=run.end;
     // A local face may be unavailable on this device; preserve its name, never a URL or binary payload.
     if(Object.hasOwn(run,'font')&&(typeof run.font!=='string'||!run.font.trim()||run.font.length>100||/[\u0000-\u001f\u007f]/.test(run.font)||/^\s*(?:data|blob):/i.test(run.font)))fail();
     if(run.color!==undefined&&!color(run.color))fail();for(const k of ['bold','italic','underline'])if(run[k]!==undefined&&typeof run[k]!=='boolean')fail();
    }
   }
   if(typeof o.text!=='string'||o.text.length>10000)fail();
   if(o.textBox!==undefined&&(!o.textBox||!finite(o.textBox.width,16,4096)||!finite(o.textBox.height,8,10000)))fail();
   for(const [k,min,max]of [['spacing',-3,30],['lineHeight',.7,3],['outlineWidth',0,20],['shadowX',-100,100],['shadowY',-100,100],['shadowBlur',0,50],['textBackgroundOpacity',0,1]])if(o[k]!==undefined&&!finite(o[k],min,max))fail();
   for(const k of ['italic','underline','shadow','textBackground'])if(o[k]!==undefined&&typeof o[k]!=='boolean')fail();
   for(const k of ['outlineColor','shadowColor','textBackgroundColor'])if(o[k]!==undefined&&!color(o[k]))fail();
  }
 }
 return copy?structuredClone(value):value;
}

// Undo owns immutable snapshots. Share only previous snapshot values which still
// match *all* fields in the current mutable JSON model, never a live object.
export function qoPhotoSameData(a,b){
 if(Object.is(a,b))return true;
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a)||Array.isArray(b)){
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(!qoPhotoSameData(a[i],b[i]))return false;
  return true;
 }
 if(Object.prototype.toString.call(a)!=='[object Object]'||Object.prototype.toString.call(b)!=='[object Object]')return false;
 const ak=Object.keys(a);if(ak.length!==Object.keys(b).length)return false;
 return ak.every(k=>Object.hasOwn(b,k)&&qoPhotoSameData(a[k],b[k]));
}
export function qoPhotoHistoryStrokes(live,previous){
 if(!previous)return structuredClone(live);
 const byID=new Map(previous.map(s=>[s.id,s]));
 return live.map(s=>{const old=byID.get(s.id);return old&&qoPhotoSameData(s,old)?old:structuredClone(s)});
}
// History keeps resource source bytes; evicted decoded images are regenerated on undo.
export function qoPhotoPruneImages(images,strokes,background){
 if(!images.size)return;
 const active=new Set(strokes.filter(s=>s.tool==='image').map(s=>s.src));
 if(background)active.add(background);
 for(const key of images.keys())if(!active.has(key))images.delete(key);
}

// Scientific constructions deliberately use ordinary v1 strokes. No baked bitmap,
// new document dialect or evaluator. Mathematics uses +Y up, the bitmap +Y down.
export function studioConstruction(kind,width,height,options={}){
 if(!['axes','vector','components','right-angle'].includes(kind))throw Error('Неизвестное построение');
 if(![width,height].every(n=>Number.isInteger(n)&&n>=64&&n<=4096))throw Error('Недопустимый размер холста');
 const color=options.color||'#137f5d',lineWidth=options.size??3,out=[];
 if(!/^#[a-f0-9]{6}$/i.test(color)||!Number.isFinite(lineWidth)||lineWidth<1||lineWidth>60)throw Error('Некорректный стиль линии');
 const m=Math.min(18,Math.floor(Math.min(width,height)/6)),cx=width/2,cy=height/2;
 const line=(name,points,size=lineWidth)=>out.push({name,tool:'line',points:points.map(p=>[...p]),size,color});
 const arrow=(name,a,b)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
  const h=Math.min(14,len*.26),s=h*.43,neck=[b[0]-ux*h,b[1]-uy*h];
  line(name,[a,b]);line(name+' · наконечник',[[neck[0]-uy*s,neck[1]+ux*s],b,[neck[0]+uy*s,neck[1]-ux*s]]);
 };
 if(kind==='axes'){
  arrow('Ось X',[m,cy],[width-m,cy]);arrow('Ось Y',[cx,height-m],[cx,m]);
  if(Math.min(width,height)>=110){
   out.push({name:'Ось X · обозначение',tool:'text',text:'x',points:[[width-m-16,cy+18]],size:16,color},
            {name:'Ось Y · обозначение',tool:'text',text:'y',points:[[cx+9,m+12]],size:16,color});
  }
 }else if(kind==='right-angle'){
  const r=Math.min(width,height)*.24,q=Math.min(18,r*.3),a=[cx-r,cy+r];
  line('Прямой угол · стороны',[[a[0],a[1]-2*r],a,[a[0]+2*r,a[1]]]);
  line('Прямой угол · знак',[[a[0],a[1]-q],[a[0]+q,a[1]-q],[a[0]+q,a[1]]],Math.max(1,lineWidth*.65));
 }else{
  const {dx,dy}=options;
  if(![dx,dy].every(Number.isFinite)||(!dx&&!dy))throw Error('Задайте ненулевой вектор: ΔX вправо, ΔY вверх');
  if(Math.abs(dx)>width-2*m||Math.abs(dy)>height-2*m)throw Error('Вектор не помещается на холсте. Уменьшите компоненты или увеличьте холст.');
  const a=[cx-dx/2,cy+dy/2],b=[cx+dx/2,cy-dy/2];
  if(kind==='components'){
   const corner=[b[0],a[1]],thin=Math.max(1,lineWidth*.55);
   if(dx)line('Проекция · ΔX',[a,corner],thin);if(dy)line('Проекция · ΔY',[corner,b],thin);
  }
  arrow('Вектор',[...a],[...b]);
 }
 return out;
}
export function studioLineReadout(o){
 if(o?.tool!=='line'||o.points?.length!==2)return null;
 const [[x1,y1],[x2,y2]]=o.points,dx=x2-x1,dy=y2-y1,a=(o.rotation||0)*Math.PI/180;
 const n=v=>Math.abs(v)<.005?0:Math.round(v*100)/100;
 return {dx:n(dx*Math.cos(a)-dy*Math.sin(a)),dy:n(-dx*Math.sin(a)-dy*Math.cos(a)),length:n(Math.hypot(dx,dy))};
}
