/* PHOTO STUDIO 01. All effects are nondestructive; raster/cache/brush settings never enter QSTUDIO. */
import {psLumCurveLUT,psPhotoHistogram,psPhotoCoordinate,PS_PHOTO_LOOKS,psLookAdjust} from './studio-photo.js';
const psPhotoClamp01=x=>Math.max(0,Math.min(1,x));
const psPhotoCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const psPhotoRasters=new Map(),psPhotoImgKey=new WeakMap();let psPhotoSeq=0;
function psPhotoCache(key,c){psPhotoRasters.set(key,c);let pixels=0;for(const e of psPhotoRasters.values())pixels+=e.width*e.height;for(const [k,e]of psPhotoRasters){if(psPhotoRasters.size<=8&&pixels<=18000000||psPhotoRasters.size<=1)break;pixels-=e.width*e.height;psPhotoRasters.delete(k);}return c;}
export function psPhotoTone(data,w,h,a={},crop={x:0,y:0,w:1,h:1},iw=w,ih=h){
 const e=Math.pow(2,a.exposure||0),gain=a.contrast===undefined?1:a.contrast/100,b=((a.brightness??100)-100)/140,sat=(a.saturation??100)/100,vib=(a.vibrance||0)/100;
 const sh=(a.shadows||0)/100,hi=(a.highlights||0)/100,white=(a.whites||0)/100,black=(a.blacks||0)/100,grain=(a.grain||0)*.32,vig=(a.vignette||0)/100*.8;
 const temp=(a.temperature||0)/100,tint=(a.tint||0)/100,rr=1+.2*temp+.08*tint,gg=1-.12*tint,bb=1-.2*temp+.08*tint;
 const pre=new Float32Array(256),gamma=1/(a.gamma||1),curve=a.curve?psLumCurveLUT(a.curve):null;
 for(let i=0;i<256;i++){const x=i/255;const linear=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;const light=linear*e,ex=light<=.0031308?12.92*light:1.055*light**(1/2.4)-.055;
 pre[i]=psPhotoClamp01((Math.pow(Math.max(0,ex),gamma)+b-.5)*gain+.5);}
 const mix=(a.intensity??100)/100;
 for(let y=0;y<h;y++){const oy=(crop.y+(y+.5)*crop.h/h),gy=Math.floor(oy*ih),vy=(2*oy-1)**2;for(let x=0;x<w;x++){
 const i=(y*w+x)*4;if(!data[i+3])continue;
 let r=pre[data[i]]*rr,g=pre[data[i+1]]*gg,bl=pre[data[i+2]]*bb;
 const l=psPhotoClamp01(.2126*r+.7152*g+.0722*bl),d=1-l,offset=.42*sh*d*d*Math.sqrt(Math.max(.02,l))+.44*hi*l*l*Math.sqrt(Math.max(.02,d))+.28*black*d*d*d+.28*white*l*l*l;
 const ix=l*255,j=ix|0,cv=curve?curve[j]+(curve[Math.min(255,j+1)]-curve[j])*(ix-j)-l:0;
 const chroma=Math.max(r,g,bl)-Math.min(r,g,bl);let satGain=sat*(1+vib*(1-Math.min(1,chroma*1.6)));
 if(a.filter==='mono')satGain*=1-mix;else if(a.filter==='vivid')satGain*=1+.55*mix;
 const ox=crop.x+(x+.5)*crop.w/w,dd=Math.min(1,((2*ox-1)**2+vy)*.76),shade=1-vig*dd*dd;
 let noise=0;if(grain){let n=Math.imul(Math.floor(ox*iw)+1,374761393)+Math.imul(gy+1,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);noise=(((n^(n>>>16))>>>0)/4294967295-.5)*grain;}
 r=(l+(r-l)*satGain+offset+cv)*shade;g=(l+(g-l)*satGain+offset+cv)*shade;bl=(l+(bl-l)*satGain+offset+cv)*shade;
 if(a.filter==='sepia'){const ar=.393*r+.769*g+.189*bl,ag=.349*r+.686*g+.168*bl,ab=.272*r+.534*g+.131*bl;r+=(ar-r)*mix;g+=(ag-g)*mix;bl+=(ab-bl)*mix;}
 data[i]=r*255+noise;data[i+1]=g*255+noise;data[i+2]=bl*255+noise;
 }}return data;
}
// Edge extension prevents an opaque photograph from picking up a transparent halo at its frame.
function psBlurPhoto(c,r){
 if(r<.05)return c;const p=Math.ceil(3*r)+2,w=c.width,h=c.height,ext=psPhotoCanvas(w+2*p,h+2*p),x=ext.getContext('2d');x.drawImage(c,p,p);
 for(const [sx,sy,sw,sh,dx,dy,dw,dh]of [[0,0,w,1,p,0,w,p],[0,h-1,w,1,p,p+h,w,p],[0,0,1,h,0,p,p,h],[w-1,0,1,h,p+w,p,p,h],[0,0,1,1,0,0,p,p],[w-1,0,1,1,p+w,0,p,p],[0,h-1,1,1,0,p+h,p,p],[w-1,h-1,1,1,p+w,p+h,p,p]])x.drawImage(c,sx,sy,sw,sh,dx,dy,dw,dh);
 const filtered=psPhotoCanvas(ext.width,ext.height),fg=filtered.getContext('2d');fg.filter='blur('+r+'px)';fg.drawImage(ext,0,0);const out=psPhotoCanvas(w,h);out.getContext('2d').drawImage(filtered,p,p,w,h,0,0,w,h);ext.width=filtered.width=1;return out;
}
function psMaskRaster(mask,w,h,c,iw,ih){
 const out=psPhotoCanvas(w,h),g=out.getContext('2d'),sx=w/(c.w*iw),sy=h/(c.h*ih),short=Math.min(iw,ih);
 for(const s of mask.strokes){if(!s.points?.length)continue;const rad=s.radius*short;
 // Draw one brush stroke to a temporary plane only through Canvas's native filter, so overlaps within a stroke keep the chosen opacity.
 g.save();g.globalCompositeOperation=s.mode==='erase'?'destination-out':'source-over';g.globalAlpha=s.opacity;
 g.filter=s.softness>.01?'blur('+Math.max(.15,rad*Math.min(sx,sy)*s.softness*.42)+'px)':'none';g.setTransform(sx,0,0,sy,-c.x*iw*sx,-c.y*ih*sy);
 g.strokeStyle=g.fillStyle='#fff';g.lineJoin=g.lineCap='round';g.lineWidth=Math.max(.3,2*rad*(1-.28*s.softness));g.beginPath();const [u,v]=s.points[0];
 if(s.points.length===1){g.arc(u*iw,v*ih,g.lineWidth/2,0,Math.PI*2);g.fill();}else{g.moveTo(u*iw,v*ih);for(let n=1;n<s.points.length;n++)g.lineTo(s.points[n][0]*iw,s.points[n][1]*ih);g.stroke();}g.restore();
 }if(mask.invert){g.globalCompositeOperation='xor';g.fillStyle='white';g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';}return out;
}
function psPhotoApplyMask(c,m,crop,iw,ih,show=false){
 // A neutral effect is an exact identity at any source resolution. Mask visualization remains independent.
 if(!show&&(m.amount===0||(!m.invert&&!m.strokes.length)))return;
 const w=c.width,h=c.height,mask=psMaskRaster(m,w,h,crop,iw,ih),out=c.getContext('2d'),amount=m.amount/100;
 if(show){const tint=mask.getContext('2d');tint.globalCompositeOperation='source-in';tint.fillStyle='#28d7ac';tint.fillRect(0,0,w,h);out.save();out.globalAlpha=.55;out.drawImage(mask,0,0);out.restore();return;}
 if(m.effect==='cutout'){out.save();out.globalCompositeOperation='destination-out';out.globalAlpha=amount;out.drawImage(mask,0,0);out.restore();return;}
 const effect=m.effect==='blur'?psBlurPhoto(c,Math.min(42,w/(crop.w*iw)*Math.min(iw,ih)*(.021*amount))):psPhotoCanvas(w,h),ctx=effect.getContext('2d');
 if(m.effect!=='blur'){ctx.filter='brightness('+(m.effect==='shade'?1-.72*amount:1+1.25*amount)+')';ctx.drawImage(c,0,0);ctx.filter='none';}
 if(effect===c)return;ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.globalCompositeOperation='source-over';out.save();out.globalCompositeOperation='destination-out';out.drawImage(mask,0,0);out.globalCompositeOperation='lighter';out.drawImage(effect,0,0);out.restore();effect.width=1;mask.width=1;
}
const psPhotoNeutral={brightness:100,contrast:100,saturation:100,exposure:0,blur:0,intensity:100,filter:'none',temperature:0,tint:0,highlights:0,shadows:0,gamma:1,sharpness:0,vignette:0,grain:0,vibrance:0,whites:0,blacks:0};
const psPhotoGroups=Object.freeze({
 basic:['brightness','contrast','saturation','exposure','blur','filter','intensity'],
 advanced:['temperature','tint','highlights','shadows','gamma','sharpness','vignette'],
 extra:['whites','blacks','vibrance','grain']
});
function psLocalMasks(o){return [...(o.localMasks||[]),...(o.localMask?[o.localMask]:[])];}
function psPhotoRasterLayer(img,c,o,w,h,show){
 if(!psPhotoImgKey.has(img))psPhotoImgKey.set(img,++psPhotoSeq);const k=JSON.stringify([psPhotoImgKey.get(img),c,w,h,o.adjust||{},o.localMasks,o.localMask,show]);if(psPhotoRasters.has(k))return psPhotoRasters.get(k);
 const iw=img.naturalWidth,ih=img.naturalHeight,base=psPhotoCanvas(w,h),ctx=base.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';ctx.drawImage(img,c.x*iw,c.y*ih,c.w*iw,c.h*ih,0,0,w,h);
 const a={...psPhotoNeutral,...o.adjust};let imgData;if(Object.keys(psPhotoNeutral).some(k=>!['blur','intensity','sharpness'].includes(k)&&a[k]!==psPhotoNeutral[k])||a.curve||a.sharpness){
 imgData=ctx.getImageData(0,0,w,h);const data=imgData.data;psPhotoTone(data,w,h,a,c,iw,ih);
 if(a.sharpness){const origin=new Uint8ClampedArray(data),k=a.sharpness/100*.75;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;if(!origin[i+3])continue;for(let j=0;j<3;j++){const v=origin[i+j];let d=0;for(const off of [-4,4,-w*4,w*4])d+=(v-origin[i+off+j])*origin[i+off+3]/255;data[i+j]=v+k*d;}}}
 ctx.putImageData(imgData,0,0);}
 const out=a.blur>0?psBlurPhoto(base,a.blur*w/(c.w*iw)):base;for(const [idx,m]of psLocalMasks(o).entries())psPhotoApplyMask(out,m,c,iw,ih,show===idx);
 if(out!==base)base.width=1;return psPhotoCache(k,out);
}
const psPhotoToolState={id:null,paint:false,mode:'add',radius:.055,softness:.65,opacity:.85,active:0,show:false,split:null,hold:false,backdrop:'checker',gesture:null};
export function psPhotoResetView(){Object.assign(psPhotoToolState,{id:null,paint:false,active:0,curveIdx:0,show:false,split:null,hold:false,gesture:null});}
function psPhotoView(o){if(psPhotoToolState.id!==o.id){psPhotoResetView();psPhotoToolState.id=o.id;}return psPhotoToolState;}
export function psDrawPhotoLayer(ctx,o,img,c,x,y,w,h,screen,selected,legacyCompare){
 const view=screen&&selected?psPhotoView(o):null;
 if(view?.gesture&&view.paint)o={...o,localMask:undefined,localMasks:psLocalMasks(o).map((m,i)=>i===view.active?{...m,strokes:[...m.strokes,view.gesture.stroke]}:m)};
 if(!o.psPhoto&&!o.localMask&&!o.localMasks&&!o.straighten&&!o.adjust?.curve&&!Object.entries(o.adjust||{}).some(([k,v])=>v!==0&&['whites','blacks','vibrance','grain'].includes(k))&&!view?.hold&&view?.split==null)return false;
 const mat=ctx.getTransform(),scaleX=Math.hypot(mat.a,mat.b)||1,scaleY=Math.hypot(mat.c,mat.d)||1,px=screen?Math.min(1,1000/Math.max(w*scaleX,h*scaleY)):1;
 const bw=Math.max(1,Math.round(w*scaleX*px)),bh=Math.max(1,Math.round(h*scaleY*px)),iw=img.naturalWidth,ih=img.naturalHeight;
 const orig=(g)=>g.drawImage(img,c.x*iw,c.y*ih,c.w*iw,c.h*ih,-w/2,-h/2,w,h);
 const a=o.straighten||0,rad=a*Math.PI/180,cs=Math.abs(Math.cos(rad)),sn=Math.abs(Math.sin(rad)),z=Math.max(cs+sn*h/w,cs+sn*w/h);
 function pane(original){ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(rad);ctx.scale(z,z);ctx.imageSmoothingQuality='high';ctx.filter='none';const need=psLocalMasks(o).length||Object.keys(o.adjust||{}).some(k=>k!=='intensity'&&o.adjust[k]!==psPhotoNeutral[k]);if(original||!need)orig(ctx);else{if(bw*bh>40000000||Math.max(bw,bh)>16384){ctx.restore();throw Error('Размер слоя для обработки превышает 40 Мп или 16384 px по стороне');}ctx.drawImage(psPhotoRasterLayer(img,c,o,bw,bh,view?.show?view.active:-1),-w/2,-h/2,w,h);}ctx.restore();}
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();if(view?.paint&&['light','dark'].includes(view.backdrop)){ctx.fillStyle=view.backdrop==='light'?'#ffffff':'#252831';ctx.fillRect(x,y,w,h);}
 pane(!!(view&&(view.hold||legacyCompare)));
 if(view?.split!=null&&!view.hold&&!legacyCompare){ctx.save();ctx.beginPath();ctx.rect(x,y,w*view.split,h);ctx.clip();pane(true);ctx.restore();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+w*view.split,y);ctx.lineTo(x+w*view.split,y+h);ctx.stroke();}
 ctx.restore();return true;
}


// The histogram samples the oriented original, never the application's UI canvas or theme.
const psHistByImage=new WeakMap();
function psHist(img){if(!img?.naturalWidth)return [];if(psHistByImage.has(img))return psHistByImage.get(img);const k=Math.min(1,192/Math.max(img.naturalWidth,img.naturalHeight)),c=psPhotoCanvas(Math.max(1,Math.round(img.naturalWidth*k)),Math.max(1,Math.round(img.naturalHeight*k))),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,c.width,c.height);const h=psPhotoHistogram(g.getImageData(0,0,c.width,c.height).data);psHistByImage.set(img,h);return h;}
const psPhotoLabel={whites:'Белая точка',blacks:'Чёрная точка',vibrance:'Красочность',grain:'Зерно'};
const psPhotoEffectNames={light:'Осветление',shade:'Затемнение',blur:'Размытие',cutout:'Прозрачность'};
function psCurvePanel(o,img){
 const h=psHist(img),max=Math.max(1,...h),points=o.adjust?.curve||[[0,0],[1,1]],selected=Math.min(points.length-1,psPhotoView(o).curveIdx||0),p=points[selected];
 const path=h.map((n,i)=>'M'+(i*4+2)+' 100v-'+(96*Math.sqrt(n/max)).toFixed(2)).join('');
 return '<svg class="ps-curve" data-ps-curve role="img" aria-label="Гистограмма исходника и кривая яркости" viewBox="0 0 256 100" preserveAspectRatio="none"><path class="ps-hist" d="'+path+'"/><path class="ps-curve-grid" d="M64 0v100 M128 0v100 M192 0v100 M0 25h256 M0 50h256 M0 75h256 M0 100L256 0"/><polyline class="ps-tone-line" points="'+points.map(([x,y])=>(x*256)+','+(100-y*100)).join(' ')+'"/>'+points.map(([x,y],i)=>'<circle class="'+(i===selected?'is-active':'')+'" cx="'+(x*256)+'" cy="'+(100-y*100)+'" r="3.5"/>').join('')+'</svg><div class="qs-dual"><label>Вход, %<input type="number" aria-label="Вход узла кривой" data-ps-curve-value="0" min="0" max="100" step="1" value="'+Math.round(p[0]*100)+'" '+(selected===0||selected===points.length-1?'disabled':'')+'></label><label>Выход, %<input type="number" aria-label="Выход узла кривой" data-ps-curve-value="1" min="0" max="100" value="'+Math.round(p[1]*100)+'"></label></div>';
}
export function psPhotoMoreInspector(o,{image,button,open,control}){
 const v=psPhotoView(o),masks=psLocalMasks(o);v.active=Math.max(0,Math.min(v.active,masks.length-1));const m=masks[v.active],locked=o.locked?'disabled':'',b=(action,icon,label,extra='')=>button('ps-'+action,icon,label,extra);
 const detail=(id,title,body)=>'<details data-photo-section="ps-'+id+'" '+(open.has('ps-'+id)?'open':'')+'><summary>'+title+'</summary><div class="ps-photo-controls">'+body+'</div></details>';
 const preset=o.photoLook,lk=preset?.intensity??100;
 return detail('look','Фотолаборатория · пресеты','<label class="qs-inspector-label">Характер снимка<select data-ps-look aria-label="Пресет обработки" '+locked+'><option value="">Без пресета</option>'+PS_PHOTO_LOOKS.map(([id,n])=>'<option value="'+id+'" '+(id===preset?.id?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Сила пресета, %<input type="range" min="0" max="100" value="'+lk+'" data-ps-range="look" aria-label="Сила пресета" '+(!preset||locked?'disabled':'')+'></label><small>Параметры пресета доступны в свете, цвете и точной коррекции.</small>')
 +detail('extra','Тон и фактура',Object.entries(psPhotoLabel).map(([k,t])=>control(o,k,t,k==='grain'?0:-100,100,1)).join('')+'<label>Горизонт, °<input data-ps-number="straighten" type="number" step=".1" min="-45" max="45" value="'+(o.straighten||0)+'" '+locked+' aria-label="Выравнивание горизонта"></label>'+b('reset-extra','rotate-ccw','Сбросить тон и фактуру',locked))
 +detail('curve','Гистограмма и кривая','<small>Гистограмма исходника · по горизонтали от теней к светам. Нажми на линию, чтобы создать узел.</small>'+psCurvePanel(o,image)+'<div class="qs-inspector-tools">'+b('curve-add','plus','Добавить узел',locked)+b('curve-prev','arrow-left','Предыдущий узел')+b('curve-next','arrow-right','Следующий узел')+b('curve-remove','trash','Удалить узел',locked)+b('curve-reset','rotate-ccw','Диагональ',locked)+'</div>')
 +detail('local','Локальная кисть','<label>Области<select data-ps-active aria-label="Активная локальная маска" '+(!m?'disabled':'')+'>'+masks.map((el,i)=>'<option value="'+i+'" '+(i===v.active?'selected':'')+'>'+String(i+1)+' · '+psPhotoEffectNames[el.effect]+'</option>').join('')+(!m?'<option>Нет масок</option>':'')+'</select></label><div class="qs-inspector-tools">'+b('mask-add','plus','Новая маска',masks.length>=4||locked?'disabled':'')+b('mask-remove','trash','Удалить маску',!m||locked?'disabled':'')+'</div>'+(m?'<label>Эффект<select data-ps-effect aria-label="Эффект локальной маски" '+locked+'>'+Object.entries(psPhotoEffectNames).map(([id,t])=>'<option value="'+id+'" '+(m.effect===id?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>Сила эффекта, %<input type="number" min="0" max="100" data-ps-number="amount" value="'+m.amount+'" '+locked+'></label><div class="qs-inspector-tools">'+b('paint','brush',v.paint?'Завершить кисть':'Рисовать маску','aria-pressed="'+v.paint+'" '+locked)+b('erase','eraser',v.mode==='erase'?'Возврат · вкл.':'Восстановить кистью','aria-pressed="'+(v.mode==='erase')+'" '+locked)+b('invert','refresh-cw','Инвертировать','aria-pressed="'+m.invert+'" '+locked)+b('show','eye','Показать область','aria-pressed="'+v.show+'"')+'</div>'+[['radius','Радиус кисти',1,35],['softness','Мягкость',0,100],['opacity','Непрозрачность',1,100]].map(([k,t,min,max])=>'<label>'+t+', %<input type="number" min="'+min+'" max="'+max+'" data-ps-setting="'+k+'" value="'+Math.round(v[k]*100)+'"></label>').join('')+'<label>Подложка просмотра<select aria-label="Подложка маски" data-ps-bg>'+[['checker','Как на странице'],['light','Белая'],['dark','Тёмная']].map(([id,n])=>'<option '+(id===v.backdrop?'selected':'')+' value="'+id+'">'+n+'</option>').join('')+'</select></label><small>Кисть меняет только маску. Прозрачность видна при прозрачной странице. Подложка не экспортируется.</small>':'<small>Добавь область, чтобы осветлить лицо, размыть задний план или вручную убрать фон.</small>'))
 +detail('compare','Сверка с оригиналом','<div class="qs-inspector-tools">'+b('hold','eye','Удерживать оригинал')+b('split','panel-left','Шторка','aria-pressed="'+(v.split!=null)+'"')+'</div><label>Граница сравнения, %<input type="range" min="0" max="100" value="'+Math.round((v.split??.5)*100)+'" data-ps-range="split" aria-label="Граница сравнения" '+(v.split==null?'disabled':'')+'></label><small>Слева исходный цвет, справа результат. Рамка сохраняется, шторка не экспортируется.</small>');
}
export function psPhotoNumeric(o,key,label,min,max,step,v){return '<input class="ps-photo-numeric" data-ps-adjust-number="'+key+'" type="number" aria-label="'+label+': числовое значение" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" '+(o.locked?'disabled':'')+'>';}
function psEditMaskList(o){if(o.localMask){o.localMasks=[...(o.localMasks||[]),o.localMask];delete o.localMask;}return o.localMasks||(o.localMasks=[]);}
export function psInstallPhotoEditing(A){
 const {app,object,image,coords,saveUndo,persist,redraw,refresh,notice,cropActive}=A;
 const isPhoto=()=>{const o=object();return o?.tool==='image'&&document.getElementById('qo-photo-canvas')?o:null;};
 const ui=()=>{refresh();},commit=(o,fn)=>{if(!o||o.locked)return;saveUndo();o.psPhoto=true;fn();ui();};
 const toneCommit=(o,fn)=>commit(o,()=>{fn();delete o.photoLook;});
 const how=(e)=>e.target.closest?.('[data-action^="photo-ps-"]')?.dataset.action.slice(9);
 function changeCurve(o,idx,axis,val){const c=(o.adjust?.curve||[[0,0],[1,1]]).map(p=>p.slice());if(!c[idx])return;
 if(axis===0){if(!idx||idx===c.length-1)return;c[idx][0]=Math.max(c[idx-1][0]+.001,Math.min(c[idx+1][0]-.001,val));}else c[idx][1]=psPhotoClamp01(val);o.adjust={...o.adjust,curve:c};}
 function pickLook(o,id,n){const p=psLookAdjust(id,n);o.photoLook={id,intensity:n};o.adjust={...psPhotoNeutral,...p};}
 function maskIdx(o){return psEditMaskList(o)[psPhotoView(o).active];}
 let slider=null,curveDrag=null;
 app.addEventListener('change',e=>{const t=e.target,o=isPhoto();if(!o)return;const v=psPhotoView(o);if(t.matches('[data-ps-look]'))commit(o,()=>{if(t.value)pickLook(o,t.value,100);else{delete o.photoLook;o.adjust={...psPhotoNeutral};}});
 else if(t.matches('[data-ps-adjust-number]')){const k=t.dataset.psAdjustNumber,n=t.valueAsNumber;if(!Number.isFinite(n)||!t.checkValidity())return ui();commit(o,()=>{o.adjust={...o.adjust,[k]:n};delete o.photoLook;});}
 else if(t.hasAttribute('data-ps-number')){const k=t.dataset.psNumber,n=t.valueAsNumber;if(!Number.isFinite(n)||!t.checkValidity())return ui();commit(o,()=>{if(k==='straighten')o.straighten=n;else if(maskIdx(o))maskIdx(o).amount=n;});}
 else if(t.hasAttribute('data-ps-active')){v.active=Number(t.value);v.show=false;ui();}
 else if(t.hasAttribute('data-ps-setting')){if(!t.checkValidity()||!Number.isFinite(t.valueAsNumber))return ui();v[t.dataset.psSetting]=t.valueAsNumber/100;}
 else if(t.hasAttribute('data-ps-effect'))commit(o,()=>{maskIdx(o).effect=t.value;});
 else if(t.hasAttribute('data-ps-bg')){v.backdrop=t.value;redraw();}
 else if(t.hasAttribute('data-ps-curve-value')){const n=t.valueAsNumber;if(!t.checkValidity()||!Number.isFinite(n))return ui();toneCommit(o,()=>changeCurve(o,v.curveIdx||0,Number(t.dataset.psCurveValue),n/100));}
 else if(t.dataset.psRange==='look'){const focused=document.activeElement===t;slider=null;persist();ui();if(focused)app.querySelector('[data-ps-range="look"]')?.focus({preventScroll:true});}
 },true);
 app.addEventListener('input',e=>{const t=e.target,o=isPhoto();if(!o)return;const v=psPhotoView(o);if(t.dataset.psRange==='look'&&o.photoLook&&!o.locked){if(slider!==t){saveUndo();slider=t;}pickLook(o,o.photoLook.id,t.valueAsNumber);redraw();}
 else if(t.dataset.psRange==='split'){v.split=t.valueAsNumber/100;redraw();}
 else if(t.dataset.layerAdjust&&!o.locked){const n=t.parentElement?.querySelector('[data-ps-adjust-number]');if(n)n.value=t.value;}
 },true);
 app.addEventListener('dblclick',e=>{const t=e.target.closest?.('input[data-layer-adjust],input[data-ps-adjust-number]'),o=isPhoto();if(!t||!o)return;const k=t.dataset.layerAdjust||t.dataset.psAdjustNumber;commit(o,()=>{o.adjust={...o.adjust,[k]:psPhotoNeutral[k]??0};delete o.photoLook;});});
 app.addEventListener('click',e=>{const k=how(e),o=isPhoto();if(!k||!o)return;e.stopImmediatePropagation();const v=psPhotoView(o),masks=psLocalMasks(o),curve=o.adjust?.curve||[[0,0],[1,1]];
 if(k==='hold')return;
 if(k.startsWith('reset-')&&psPhotoGroups[k.slice(6)]){const keys=psPhotoGroups[k.slice(6)];if(keys.some(key=>(o.adjust?.[key]??psPhotoNeutral[key])!==psPhotoNeutral[key]))toneCommit(o,()=>{o.adjust={...o.adjust,...Object.fromEntries(keys.map(key=>[key,psPhotoNeutral[key]]))};});return;}
 if(k==='paint'){v.paint=!v.paint;v.show=v.paint;ui();}else if(k==='erase'){v.paint=true;v.mode=v.mode==='erase'?'add':'erase';ui();}
 else if(k==='split'){v.split=v.split==null?.5:null;ui();}else if(k==='show'){v.show=!v.show;ui();}
 else if(k==='mask-add'&&masks.length<4)commit(o,()=>{const a=psEditMaskList(o);a.push({version:1,invert:false,effect:'light',amount:55,strokes:[]});v.active=a.length-1;v.paint=true;v.show=false;v.mode='add';});
 else if(k==='mask-remove'&&masks.length)commit(o,()=>{psEditMaskList(o).splice(v.active,1);v.active=0;v.paint=false;v.show=false;});
 else if(k==='invert'&&masks.length)commit(o,()=>{maskIdx(o).invert=!maskIdx(o).invert;});
 else if(k==='curve-reset')toneCommit(o,()=>{o.adjust={...o.adjust,curve:[[0,0],[1,1]]};v.curveIdx=0;});
 else if(k==='curve-prev'||k==='curve-next'){v.curveIdx=Math.max(0,Math.min(curve.length-1,(v.curveIdx||0)+(k==='curve-next'?1:-1)));ui();}
 else if(k==='curve-remove'&&v.curveIdx>0&&v.curveIdx<curve.length-1)toneCommit(o,()=>{const c=curve.map(p=>p.slice());c.splice(v.curveIdx,1);o.adjust={...o.adjust,curve:c};v.curveIdx--;});
 else if(k==='curve-add'&&curve.length<12)toneCommit(o,()=>{let idx=0;for(let i=0;i<curve.length-1;i++)if(curve[i+1][0]-curve[i][0]>curve[idx+1][0]-curve[idx][0])idx=i;const c=curve.map(p=>p.slice());c.splice(idx+1,0,[(c[idx][0]+c[idx+1][0])/2,(c[idx][1]+c[idx+1][1])/2]);o.adjust={...o.adjust,curve:c};v.curveIdx=idx+1;});
 },true);
 function sourcePoint(e,o){const img=image(o);if(!img?.naturalWidth)return null;const p=coords(e),[left,top]=o.points[0],cx=left+o.w/2,cy=top+o.h/2,t=-(o.rotation||0)*Math.PI/180,dx=p[0]-cx,dy=p[1]-cy;let u=.5+(dx*Math.cos(t)-dy*Math.sin(t))/o.w,v=.5+(dx*Math.sin(t)+dy*Math.cos(t))/o.h;
 if(u<0||u>1||v<0||v>1)return null;if(o.flipX)u=1-u;if(o.flipY)v=1-v;[u,v]=psPhotoCoordinate(u,v,o.straighten,o.w,o.h,true);const c=A.frameCrop(o.crop||{x:0,y:0,w:1,h:1},o.frame);return [psPhotoClamp01(c.x+u*c.w),psPhotoClamp01(c.y+v*c.h)];}
 function curvePoint(e,el){const r=el.getBoundingClientRect();return [psPhotoClamp01((e.clientX-r.left)/r.width),psPhotoClamp01(1-(e.clientY-r.top)/r.height)];}
 function curvePreview(o,g){const [x,y]=g.p;const c=g.base.map(p=>p.slice());if(g.add)c.splice(g.idx,0,[x,y]);const i=g.idx;if(i>0&&i<c.length-1)c[i][0]=Math.max(c[i-1][0]+.001,Math.min(c[i+1][0]-.001,x));c[i][1]=y;return c;}
 let raf=0;const paintFrame=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;redraw()});};
 app.addEventListener('pointerdown',e=>{const o=isPhoto();if(!o||e.button!==0)return;const v=psPhotoView(o);
 if(how(e)==='hold'){v.hold=true;e.target.closest('button').setPointerCapture(e.pointerId);redraw();return;}
 const svg=e.target.closest?.('[data-ps-curve]');if(svg&&!o.locked){const p=curvePoint(e,svg),c=o.adjust?.curve||[[0,0],[1,1]],r=svg.getBoundingClientRect();let idx=c.findIndex(q=>Math.hypot((q[0]-p[0])*r.width,(q[1]-p[1])*r.height)<10),add=idx<0;if(add){if(c.length>=12||p[0]<.006||p[0]>.994)return;idx=c.findIndex(q=>q[0]>p[0]);}v.curveIdx=idx;curveDrag={o,idx,add,base:c,p,svg,id:e.pointerId};svg.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();return;}
 if(e.target.id!=='qo-photo-canvas'||!v.paint||o.locked||cropActive()||!psLocalMasks(o)[v.active])return;
 const p=sourcePoint(e,o);if(!p)return;v.gesture={id:e.pointerId,stroke:{mode:v.mode,radius:v.radius,opacity:v.opacity,softness:v.softness,points:[p]}};e.target.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();paintFrame();},true);
 app.addEventListener('pointermove',e=>{const o=isPhoto();if(!o)return;const v=psPhotoView(o);
 if(curveDrag?.id===e.pointerId){const g=curveDrag;g.p=curvePoint(e,g.svg);const c=curvePreview(o,g);g.svg.querySelector('polyline').setAttribute('points',c.map(([x,y])=>x*256+','+(100-y*100)).join(' '));const dot=g.svg.querySelectorAll('circle')[g.idx];if(dot&&!g.add){dot.setAttribute('cx',c[g.idx][0]*256);dot.setAttribute('cy',100-c[g.idx][1]*100);}e.stopImmediatePropagation();return;}
 if(v.gesture?.id!==e.pointerId)return;const pts=v.gesture.stroke.points,p=sourcePoint(e,o);if(p&&pts.length<4096&&Math.hypot(p[0]-pts.at(-1)[0],p[1]-pts.at(-1)[1])>.001){pts.push(p);paintFrame();}e.stopImmediatePropagation();},true);
 app.addEventListener('pointerup',e=>{const o=isPhoto();if(!o)return;const v=psPhotoView(o);if(v.hold){v.hold=false;redraw();}
 if(curveDrag?.id===e.pointerId){const g=curveDrag;curveDrag=null;e.stopImmediatePropagation();if(o===g.o)toneCommit(o,()=>{o.adjust={...o.adjust,curve:curvePreview(o,g)};});return;}
 if(v.gesture?.id!==e.pointerId)return;const s=v.gesture.stroke;v.gesture=null;e.stopImmediatePropagation();const m=psLocalMasks(o)[v.active];if(!m||m.strokes.length>=512||psLocalMasks(o).reduce((n,m)=>n+m.strokes.reduce((t,s)=>t+s.points.length,0),0)+s.points.length>24000){redraw();notice('Предел маски: 512 штрихов на область и 24000 точек суммарно');return;}
 saveUndo();o.psPhoto=true;m.strokes.push(s);persist();redraw();},true);
 function cancel(){const v=psPhotoToolState;const changed=v.hold||v.gesture||curveDrag;v.hold=false;v.gesture=null;curveDrag=null;if(changed)redraw();}
 window.addEventListener('pointercancel',cancel);window.addEventListener('blur',cancel);
 app.addEventListener('keydown',e=>{const o=isPhoto();if(!o)return;const v=psPhotoView(o);if(how(e)==='hold'&&[' ','Enter'].includes(e.key)){e.preventDefault();v.hold=true;redraw();}else if(e.key==='Escape'&&v.paint){e.stopImmediatePropagation();v.paint=false;v.show=false;v.gesture=null;ui();}},true);
 app.addEventListener('keyup',e=>{const v=psPhotoToolState;if(v.hold&&[' ','Enter'].includes(e.key)){v.hold=false;redraw();}},true);
}

