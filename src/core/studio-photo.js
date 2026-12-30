/** TASK097: nondestructive photo geometry and deterministic RGBA operations. */
export const PHOTO_ADVANCED=Object.freeze({whites:0,blacks:0,vibrance:0,grain:0,temperature:0,tint:0,highlights:0,shadows:0,gamma:1,sharpness:0,vignette:0});
export const PHOTO_LIMITS=Object.freeze({whites:[-100,100],blacks:[-100,100],vibrance:[-100,100],grain:[0,100],temperature:[-100,100],tint:[-100,100],highlights:[-100,100],shadows:[-100,100],gamma:[.2,3],sharpness:[0,100],vignette:[0,100]});
const photoClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function fitPhotoCrop(c,ratio){
 if(!Number.isFinite(ratio)||ratio<=0)return {...c};
 let w=c.w,h=c.h;if(w/h>ratio)w=h*ratio;else h=w/ratio;
 if(w<.05||h<.05)throw Error('Эти пропорции оставляют менее 5% фотографии');
 return {x:c.x+(c.w-w)/2,y:c.y+(c.h-h)/2,w,h};
}
export function movePhotoCrop(c,dx,dy){return {...c,x:photoClamp(c.x+dx,0,1-c.w),y:photoClamp(c.y+dy,0,1-c.h)};}
export function zoomPhotoCrop(c,zoom){
 if(!Number.isFinite(zoom)||zoom<1||zoom>10)throw Error('Масштаб фотографии: от 1 до 10');
 const factor=Math.min(zoom,c.w/.05,c.h/.05),w=c.w/factor,h=c.h/factor;
 return {x:photoClamp(c.x+(c.w-w)/2,0,1-w),y:photoClamp(c.y+(c.h-h)/2,0,1-h),w,h};
}
export function framePhotoCrop(c,frame={}){const z=zoomPhotoCrop(c,frame.zoom??1);return {...z,x:z.x+(c.w-z.w)/2*(frame.panX??0),y:z.y+(c.h-z.h)/2*(frame.panY??0)};}
export function resizePhotoCrop(c,key,p,ratio=0){
 let x=c.x,y=c.y,w=c.w,h=c.h;const right=x+w,bottom=y+h;
 if(!ratio){if(key.includes('w')){x=photoClamp(p[0],0,right-.05);w=right-x;}if(key.includes('e'))w=photoClamp(p[0]-x,.05,1-x);if(key.includes('n')){y=photoClamp(p[1],0,bottom-.05);h=bottom-y;}if(key.includes('s'))h=photoClamp(p[1]-y,.05,1-y);return {x,y,w,h};}
 const sx=key.includes('w')?-1:1,sy=key.includes('n')?-1:1;
 const ax=key.includes('w')?right:key.includes('e')?x:x+w/2,ay=key.includes('n')?bottom:key.includes('s')?y:y+h/2;
 const horizontal=/[we]/.test(key),vertical=/[ns]/.test(key);
 w=horizontal?Math.max(.05,(p[0]-ax)*sx):Math.max(.05,(p[1]-ay)*sy)*ratio;
 if(horizontal&&vertical)w=Math.max(w,Math.max(.05,(p[1]-ay)*sy)*ratio);
 const maxW=horizontal?(sx<0?ax:1-ax):2*Math.min(ax,1-ax),maxH=vertical?(sy<0?ay:1-ay):2*Math.min(ay,1-ay);
 w=Math.min(w,maxW,maxH*ratio);h=w/ratio;
 if(w<.05||h<.05)return {...c};
 return {x:horizontal?(sx<0?ax-w:ax):ax-w/2,y:vertical?(sy<0?ay-h:ay):ay-h/2,w,h};
}
function* photoCorrectionRows(input,width,height,adjust={}){
 if(!(input instanceof Uint8ClampedArray)||input.length!==width*height*4||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>16777216)throw Error('Слишком большой буфер фотографии');
 const a={...PHOTO_ADVANCED,...adjust};for(const [k,[min,max]]of Object.entries(PHOTO_LIMITS))if(!Number.isFinite(a[k])||a[k]<min||a[k]>max)throw Error('Недопустимая коррекция '+k);
 const out=new Uint8ClampedArray(input),t=a.temperature/100,m=a.tint/100,sh=a.shadows/100,hi=a.highlights/100,v=a.vignette/100;
 for(let y=0;y<height;y++){for(let x=0;x<width;x++){
  const i=(y*width+x)*4;if(!input[i+3])continue;const l=(.2126*input[i]+.7152*input[i+1]+.0722*input[i+2])/255;
  const shadow=Math.pow(1-l,3)*sh*.5,light=Math.pow(l,3)*hi*.5;
  const radial=Math.min(1,Math.pow((x-(width-1)/2)/Math.max(1,width/2),2)+Math.pow((y-(height-1)/2)/Math.max(1,height/2),2)),shade=1-v*.75*radial*radial;
  for(let k=0;k<3;k++){let n=input[i+k]/255;n*=k===0?(1+.25*t+.1*m):k===2?(1-.25*t+.1*m):(1-.2*m);const tone=shadow+light;n+=tone*(tone>=0?1-n:n);out[i+k]=255*Math.pow(photoClamp(n,0,1),1/a.gamma)*shade;}
 }if((y&3)===3)yield;}
 if(a.sharpness){const copy=new Uint8ClampedArray(out),s=a.sharpness/100;for(let y=0;y<height;y++){for(let x=0;x<width;x++){const i=(y*width+x)*4;if(!copy[i+3])continue;for(let k=0;k<3;k++){let total=0;for(const [dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]]){const n=(photoClamp(y+dy,0,height-1)*width+photoClamp(x+dx,0,width-1))*4;total+=copy[n+3]?copy[n+k]:copy[i+k];}out[i+k]=copy[i+k]+s*(4*copy[i+k]-total);}}if((y&3)===3)yield;}}
 return out;
}
// Exactly the same row kernel for interactive preview and user-requested full export.
export function adjustPhotoPixels(input,width,height,adjust={}){
 const work=photoCorrectionRows(input,width,height,adjust);let step;
 do{step=work.next();}while(!step.done);
 return step.value;
}
export async function adjustPhotoPixelsAsync(input,width,height,adjust={},{
 now=()=>performance.now(),budgetMs=8,yieldTurn=()=>new Promise(r=>setTimeout(r,0)),isCurrent=()=>true
}={}){
 const work=photoCorrectionRows(input,width,height,adjust);
 let sliceStart=now();
 while(isCurrent()){
  const step=work.next();if(step.done)return step.value;
  if(now()-sliceStart>=budgetMs){await yieldTurn();sliceStart=now();}
 }
 return null;
}

// PS01. Geometry is expressed in oriented original image coordinates, independent of display DPI.
export function psCoverCrop(iw,ih,fw,fh){
 if(![iw,ih,fw,fh].every(n=>Number.isFinite(n)&&n>0))throw Error('Неверные размеры фотографии или рамки');
 const w=Math.min(1,(fw/fh)/(iw/ih)),h=Math.min(1,(iw/ih)/(fw/fh));return {x:(1-w)/2,y:(1-h)/2,w,h};
}
export async function psDecodePhoto(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size<=0||file.size>32*1024*1024)throw Error('Выберите PNG, JPEG или WebP до 32 МиБ');
 const src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onerror=()=>no(Error('Не удалось прочитать файл'));reader.onload=()=>ok(reader.result);reader.readAsDataURL(file);});
 const img=new Image();img.src=src;try{await img.decode()}catch{throw Error('Не удалось декодировать фотографию')}
 const width=img.naturalWidth,height=img.naturalHeight;if(!width||!height||width*height>40000000||Math.max(width,height)>16384)throw Error('Снимок превышает предел: 40 мегапикселей или 16384 px по стороне');
 return {src,img,width,height};
}
export const PS_PHOTO_EXTRA_LIMITS=Object.freeze({whites:[-100,100],blacks:[-100,100],vibrance:[-100,100],grain:[0,100]});
export const PS_PHOTO_LOOKS=Object.freeze([
 ['portrait','Мягкий портрет',{shadows:18,highlights:-15,temperature:9,tint:3,vibrance:8,contrast:96}],
 ['paper','Читаемый документ',{saturation:0,contrast:122,whites:26,blacks:-17,sharpness:29}],
 ['amber','Тёплая плёнка',{temperature:25,tint:7,contrast:94,shadows:16,highlights:-18,grain:19,blacks:10}],
 ['ink','Серебро · ч/б',{saturation:0,contrast:127,shadows:-9,blacks:-13,grain:12}],
 ['cool','Холодное утро',{temperature:-19,tint:4,vibrance:13,shadows:12,contrast:103}],
 ['print','Матовый отпечаток',{blacks:25,whites:-14,saturation:88,grain:14}],
 ['shadow','Ночная улица',{exposure:.25,shadows:31,highlights:-24,temperature:-8,vibrance:17}],
 ['clear','Предметная съёмка',{whites:14,blacks:-7,sharpness:32,contrast:108,vibrance:10}],
 ['pastel','Пастель',{shadows:22,contrast:88,temperature:11,saturation:91,whites:10}],
 ['copper','Медный закат',{temperature:31,tint:13,vignette:27,vibrance:18,highlights:-19}],
 ['architecture','Архитектура',{contrast:115,sharpness:34,temperature:-7,shadows:11,saturation:83}],
 ['archive','Архивная бумага',{saturation:27,temperature:29,grain:24,blacks:18,whites:-10}]
]);
export function psLookAdjust(id,intensity=100){
 const row=PS_PHOTO_LOOKS.find(r=>r[0]===id);if(!row)throw Error('Неизвестный пресет');
 const s=photoClamp(Number(intensity)||0,0,100)/100,out={};for(const [k,v]of Object.entries(row[2])){const neutral=['brightness','contrast','saturation'].includes(k)?100:k==='gamma'?1:0;out[k]=Math.round((neutral+(v-neutral)*s)*1000)/1000;}return out;
}
export function validatePhotoExtras(o){
 const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
 const bad=()=>{throw Error('Некорректные данные коррекции или маски фотографии')};
 for(const [k,[min,max]]of Object.entries(PS_PHOTO_EXTRA_LIMITS))if(o.adjust?.[k]!==undefined&&!finite(o.adjust[k],min,max))bad();
 const c=o.adjust?.curve;if(c!==undefined&&(!Array.isArray(c)||c.length<2||c.length>12||c[0]?.[0]!==0||c.at(-1)?.[0]!==1||c.some((p,i)=>!Array.isArray(p)||p.length!==2||!finite(p[0],0,1)||!finite(p[1],0,1)||(i&&p[0]<=c[i-1][0]))))bad();
 if(o.straighten!==undefined&&!finite(o.straighten,-45,45))bad();
 if(o.localMasks!==undefined&&(!Array.isArray(o.localMasks)||o.localMasks.length>4))bad();
 let n=0;for(const m of [...(o.localMasks||[]),...(o.localMask?[o.localMask]:[])]){
 if(!m||m.version!==1||!['light','blur','cutout','shade'].includes(m.effect)||typeof m.invert!=='boolean'||!finite(m.amount,0,100)||!Array.isArray(m.strokes)||m.strokes.length>512)bad();
 for(const s of m.strokes){if(!s||!['add','erase'].includes(s.mode)||!finite(s.radius,.00001,1)||!finite(s.softness,0,1)||!finite(s.opacity,0,1)||!Array.isArray(s.points)||s.points.length<1||s.points.length>4096)bad();
 n+=s.points.length;if(n>24000||s.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(x=>finite(x,0,1))))bad();}
 }
 if(o.photoLook!==undefined&&(!o.photoLook||!PS_PHOTO_LOOKS.some(r=>r[0]===o.photoLook.id)||!finite(o.photoLook.intensity,0,100)))bad();
 return true;
}
export function psPhotoCoordinate(u,v,angle,w,h,inverse=false){
 const rad=(angle||0)*Math.PI/180,cs=Math.cos(rad),sn=Math.sin(rad),z=Math.max(Math.abs(cs)+Math.abs(sn)*h/w,Math.abs(cs)+Math.abs(sn)*w/h);
 const x=(u-.5)*w,y=(v-.5)*h;if(inverse)return [.5+(cs*x+sn*y)/z/w,.5+(-sn*x+cs*y)/z/h];
 return [.5+z*(cs*x-sn*y)/w,.5+z*(sn*x+cs*y)/h];
}
export function psLumCurveLUT(curve){
 const c=curve||[[0,0],[1,1]],lut=new Float32Array(256);let j=1;for(let i=0;i<256;i++){const x=i/255;while(j<c.length-1&&x>c[j][0])j++;const a=c[j-1],b=c[j];lut[i]=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}return lut;
}
export function psPhotoHistogram(pixels){
 const h=Array(64).fill(0);for(let i=0;i<pixels.length;i+=4){if(pixels[i+3])h[Math.min(63,Math.floor((.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/4))]+=pixels[i+3]/255;}return h;
}

