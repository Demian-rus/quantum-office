/* Studio-only physical paper. Unmodified 07A/B pages stay valid without a
 * sheet descriptor. The bank never opts in. All dimensions below are mm. */
(() => {
 'use strict';
 const formats={A3:[297,420],A4:[210,297],A5:[148,210]};
 const kinds=['blank','grid','ruled','dots','millimetre','color'];
 const names=['Белая','Клетка','Линейка','Точки','Миллиметровка','Цветная'];
 const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 const color=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
 function preset(kind){
  const mm=kind==='millimetre';
  return {kind,step:mm?1:kind==='ruled'?8:5,weight:mm?.09:kind==='dots'?.55:.18,
   ink:mm?'#d27843':'#609ace',alpha:mm?.52:.47,background:kind==='color'?'#ffefb9':'#ffffff'};
 }
 function legacy(page,base){
  return {version:1,format:'A4',orientation:base.width>base.height?'landscape':'portrait',
   style:{...preset(page.grid?'grid':page.ruled?'ruled':'blank'),ink:page.grid?'#d8e6ef':'#bdd7ec',alpha:1},regions:[]};
 }
 const sheet=(page,base)=>page.sheet??legacy(page,base);
 function dimensions(desc){
  const [a,b]=formats[desc.format];
  return desc.orientation==='landscape'?{width:b,height:a}:{width:a,height:b};
 }
 function size(page,base){
  return base?.studio&&page.sheet?{...dimensions(page.sheet),studio:true}:base;
 }
 function validateStyle(s){
  if(!s||!kinds.includes(s.kind)||!color(s.ink)||!color(s.background)||
    !between(s.step,1,50)||!between(s.weight,.05,2)||!between(s.alpha,0,1)||
    s.kind==='millimetre'&&s.step!==1||s.kind==='blank'&&s.background.toLowerCase()!=='#ffffff')
   throw Error('Недопустимый стиль бумаги');
 }
 function validate(desc,defaults=false){
  if(desc?.version!==1||!Object.hasOwn(formats,desc.format)||typeof desc.format!=='string'||
   !['portrait','landscape'].includes(desc.orientation)||!Array.isArray(desc.regions)||defaults&&desc.regions.length)
   throw Error('Неверные параметры листа Studio');
  validateStyle(desc.style);
  const {width,height}=dimensions(desc),ids=new Set();
  for(const r of desc.regions){
   if(typeof r?.id!=='string'||!/^[-\w]{1,100}$/.test(r.id)||ids.has(r.id)||
    !between(r.x,0,width)||!between(r.y,0,height)||!between(r.width,1,width)||!between(r.height,1,height)||
    r.x+r.width>width+1e-6||r.y+r.height>height+1e-6)throw Error('Область фона выходит за границы листа');
   ids.add(r.id);validateStyle(r.style);
  }
  return desc;
 }
 function apply(page,desc){
  validate(desc);
  return {...page,sheet:desc,grid:desc.style.kind==='grid',ruled:desc.style.kind==='ruled'};
 }
 function checkPage(page,base){
  if(page.sheet===undefined)return base;
  if(!base?.studio)throw Error('Оформление листа доступно только в Studio');
  const desc=validate(page.sheet);
  if(page.grid!==(desc.style.kind==='grid')||!!page.ruled!==(desc.style.kind==='ruled'))throw Error('Неверная разметка листа');
  return size(page,base);
 }
 let serial=0;
 function tile(style){
  const {kind,step,weight,ink,alpha}=style,id='qpaper'+(++serial);
  if(['blank','color'].includes(kind))return '';
  const n=kind==='millimetre'?10:step;
  const path=(d,w,opacity)=>'<path d="'+d+'" stroke="'+ink+'" fill="none" stroke-width="'+w+'" opacity="'+opacity+'"/>';
  let marks='';
  if(kind==='dots')marks='<circle cx="'+n/2+'" cy="'+n/2+'" r="'+weight/2+'" fill="'+ink+'" opacity="'+alpha+'"/>';
  else if(kind==='millimetre'){
   for(let i=0;i<10;i++){
    const t=i+.5;
    marks+=path('M0 '+t+'H10M'+t+' 0V10',weight*(i===0?2.2:i===5?1.5:1),alpha*(i===0?1:i===5?.78:.48));
   }
  }else marks=path('M0 '+n/2+'H'+n+(kind==='grid'?'M'+n/2+' 0V'+n:''),weight,alpha);
  return {id,markup:'<pattern id="'+id+'" width="'+n+'" height="'+n+'" patternUnits="userSpaceOnUse" x="'+(kind==='millimetre'?-.5:-n/2)+'" y="'+(kind==='millimetre'?-.5:-n/2)+'">'+marks+'</pattern>'};
 }
 function paint(s,x,y,w,h){
  const t=tile(s),rect='<rect width="'+w+'" height="'+h+'" ';
  return '<g transform="translate('+x+' '+y+')" pointer-events="none">'+rect+'fill="'+s.background+'"/>'+
   (t?'<defs>'+t.markup+'</defs>'+rect+'fill="url(#'+t.id+')"/>':'')+'</g>';
 }
 function markup(desc){
  const {width,height}=dimensions(desc);
  return '<g class="ink-paper" pointer-events="none">'+paint(desc.style,0,0,width,height)+
   desc.regions.map(r=>paint(r.style,r.x,r.y,r.width,r.height)).join('')+'</g>';
 }
 globalThis.QuantumInkPaper=Object.freeze({formats,kinds,names,preset,sheet,dimensions,size,validate,validateStyle,checkPage,apply,paint,markup});
})();
