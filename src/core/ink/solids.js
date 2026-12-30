/* Native Ink stereometry. The validated spatial model survives document
 * serialization: page corners move/rotate independently of azimuth/elevation.
 * The same scientific geometry is used in the full diagram editor and here. */
(()=>{
'use strict';
const kinds=Object.keys(QW_SOLIDS_ALL), size=200;
const is=s=>s?.tool==='shape'&&s.shape==='art'&&s.kind==='solid3d';
const fmt=n=>Number(n.toFixed(5));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const point=a=>Array.isArray(a)?a:[a.x,a.y];
const sq=(cx,cy,d,angle=0)=>{
 const a=angle*Math.PI/180,u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]],r=d/2;
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[cx+r*(x*u[0]+y*v[0]),cy+r*(x*u[1]+y*v[1])]);
};
function frame(s){
 const [a,b,c,d]=s.points,L=distance(a,b);
 return {cx:(a[0]+c[0])/2,cy:(a[1]+c[1])/2,length:L,angle:Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI};
}
function model(s){
 return {kind:s.solidKind,solid:s.solid,x:0,y:0,x2:size,y2:size,style:{stroke:s.color}};
}
function validate(s,paper={width:210,height:297}){
 if(!is(s)||!kinds.includes(s.solidKind)||!/^#[0-9a-f]{6}$/i.test(s.color)||!Number.isFinite(s.widthMm)||s.widthMm<.1||s.widthMm>25||
    !Number.isFinite(s.opacity)||s.opacity<.05||s.opacity>1||s.lineStyle!=='solid'||s.fill!==null||!Array.isArray(s.points)||s.points.length!==4)
  throw Error('Некорректная объёмная фигура');
 if(s.points.some(p=>!Array.isArray(p)||p.length!==2||p.some((v,i)=>!Number.isFinite(v)||v<0||v>[paper.width,paper.height][i])))throw Error('Объёмное тело вне листа');
 const [a,b,c,d]=s.points,u=sub(b,a),v=sub(d,a),L=Math.hypot(...u),tol=Math.max(L*1e-8,1e-9);
 if(L<.2||Math.abs(Math.hypot(...v)-L)>tol||Math.abs(dot(u,v))>tol*L||u[0]*v[1]-u[1]*v[0]<=0||distance(c,[a[0]+u[0]+v[0],a[1]+u[1]+v[1]])>tol)
  throw Error('Объёмная фигура должна иметь квадратную рамку');
 const inRange=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
 if(!['open','solid','bar'].includes(s.head)||!['solid','diagonal','cross','horizontal','vertical','linear','radial'].includes(s.paint)||
    typeof s.second!=='string'||!/^#[0-9a-f]{6}$/i.test(s.second)||!inRange(s.fillAlpha,0,1)||!inRange(s.angle,0,360)||
    !inRange(s.spacing,.5,20)||!inRange(s.hatchWidth,.05,4))throw Error('Повреждено оформление объёмного тела');
 if(!s.solid||typeof s.solid!=='object'||Array.isArray(s.solid)||s.solid.radius&&s.solid.faceOpacity!==undefined||
    (s.solid.sectionPoints&&(!Array.isArray(s.solid.sectionPoints)||s.solid.sectionPoints.some(p=>!p||Object.keys(p).length!==3))))throw Error('Недопустимые параметры объёмного тела');
 const validated=qwValidateSolid(model(s));
 if(Object.keys(s.solid).some(key=>!Object.hasOwn(validated,key)))throw Error('Недоступный параметр объёмного тела');
 return s;
}
function make(kind,a,b,style={},paper={width:210,height:297}){
 if(!kinds.includes(kind))throw Error('Неизвестное объёмное тело');
 a=point(a);b=point(b||a);
 const shiftX=b[0]-a[0],shiftY=b[1]-a[1],single=Math.hypot(shiftX,shiftY)<.4;
 const W=paper.width,H=paper.height,margin=1;
 let d,cx,cy;
 if(single){d=Math.min(48,W-2*margin,H-2*margin);cx=Math.min(W-d/2-margin,Math.max(d/2+margin,a[0]));cy=Math.min(H-d/2-margin,Math.max(d/2+margin,a[1]));}
 else{
  // Lock to a true square on the page even when the pointer drags a rectangle.
  const xsign=shiftX<0?-1:1,ysign=shiftY<0?-1:1;
  d=Math.max(.2,Math.min(Math.max(Math.abs(shiftX),Math.abs(shiftY)),xsign<0?a[0]:W-a[0],ysign<0?a[1]:H-a[1]));
  cx=Math.min(W-d/2,Math.max(d/2,a[0]+xsign*d/2));cy=Math.min(H-d/2,Math.max(d/2,a[1]+ysign*d/2));
 }
 const s={...QuantumInkAppearance.defaults,id:style.id||crypto.randomUUID(),tool:'shape',shape:'art',kind:'solid3d',solidKind:kind,
 color:style.color||'#223c4c',widthMm:style.widthMm??.4,opacity:style.opacity??1,lineStyle:'solid',fill:null,
 points:sq(cx,cy,d),solid:qwSolidDefaults(kind)};
 return validate(s,paper);
}
function path(s){return 'M'+s.points.map(p=>p.map(fmt).join(' ')).join('L')+'Z';}
function svg(s){
 const [a,b,,d]=s.points,ux=(b[0]-a[0])/size,uy=(b[1]-a[1])/size,vx=(d[0]-a[0])/size,vy=(d[1]-a[1])/size;
 const matrix=[ux,uy,vx,vy,a[0],a[1]].map(n=>Number(n.toFixed(10))).join(' ');
 // Outer group is in page coordinates: getBBox(), export and hit masks can
 // consume its transformed child drawing without silently duplicating the ink.
 return '<g data-ink-solid="'+s.solidKind+'" opacity="'+s.opacity+'"><g transform="matrix('+matrix+')">'+
 qwSolidSVG(model(s),s.color,s.widthMm/Math.hypot(ux,uy),distance(a,b))+'</g></g>';
}
function transform(s,sx,sy,dx,dy,paper){
 const f=frame(s),k=Math.max(.0001,Math.min(sx,sy));
 const length=Math.max(.2,f.length*k);
 const next={...s,points:sq(f.cx*sx+dx,f.cy*sy+dy,length,f.angle)};
 // Keep frames inside their physical page; do not distort proportion.
 const x=next.points.map(p=>p[0]),y=next.points.map(p=>p[1]),w=Math.max(...x)-Math.min(...x),h=Math.max(...y)-Math.min(...y);
 if(w>paper.width+1e-8||h>paper.height+1e-8)return s;
 const mx=Math.max(0,-Math.min(...x))-Math.max(0,Math.max(...x)-paper.width),my=Math.max(0,-Math.min(...y))-Math.max(0,Math.max(...y)-paper.height);
 next.points=next.points.map(([x,y])=>[Math.max(0,Math.min(paper.width,x+mx)),Math.max(0,Math.min(paper.height,y+my))]);
 return validate(next,paper);
}
function rotate(s,pivot,angle,paper){
 const f=frame(s),[px,py]=point(pivot),a=angle*Math.PI/180,C=Math.cos(a),S=Math.sin(a),x=f.cx-px,y=f.cy-py;
 return validate({...s,points:sq(px+C*x-S*y,py+S*x+C*y,f.length,f.angle+angle)},paper);
}
function resetTopology(kind,p){
 if(p.sectionPoints)p.sectionPoints=qs4DefaultPoints(kind,qwSolidMesh(kind,p));
 delete p.diagonal;delete p.measureLine;delete p.compareLine;
}
function change(s,key,value,paper){
 if(key==='color'||key==='widthMm'||key==='opacity')return validate({...s,[key]:value},paper);
 if(!key.startsWith('solid:'))return s;
 const k=key.slice(6),kind=s.solidKind,p=structuredClone(s.solid),f=frame(s);
 if(k==='planarRotation'||k==='sheetSize'){
  const d=k==='sheetSize'?Number(value):f.length,a=k==='planarRotation'?Number(value):f.angle;
  return validate({...s,points:sq(f.cx,f.cy,d,a)},paper);
 }
 if(k==='viewPreset'){
  if(!['front','volume'].includes(value))return s;
  const v=qwSolidDefaults(kind);
  Object.assign(p,{projection:'orthographic',azimuth:value==='front'?0:v.azimuth,elevation:value==='front'?0:v.elevation});
  if(p.projection===s.solid.projection&&p.azimuth===s.solid.azimuth&&p.elevation===s.solid.elevation)return s;
 }else if(k==='sectionMode'){
  if(p.radius) return s;
  if(value==='points')p.sectionPoints=qs4DefaultPoints(kind,qwSolidMesh(kind,p));else delete p.sectionPoints;
 }else if(k==='axialSection'){
  if(!qwSolidRoundSectionSupported(kind))return s;
  p.section=!!value;if(value){p.sectionTilt=90;p.sectionAzimuth=0;p.sectionOffset=0;}
 }else if(k.startsWith('point:')){
  const [,i,field]=k.split(':');
  if(!p.sectionPoints||!p.sectionPoints[i]||!['ref','u','v'].includes(field))return s;
  p.sectionPoints[i][field]=value;
  if(field==='ref')Object.assign(p.sectionPoints[i],{u:.5,v:1/3});
 }else if(k==='diagonal'){
  if(value)p.diagonal=value;else delete p.diagonal;
 }else if(Object.hasOwn(QW_SOLIDS_ALL[kind][1],k)||['azimuth','elevation','hidden','projection','faceOpacity','section','vertexNames','axis','sectionTilt','sectionAzimuth','sectionOffset'].includes(k)){
  p[k]=value;
  if(k==='n'&&value!==s.solid.n)resetTopology(kind,p);
 }else return s;
 return validate({...s,solid:qwValidateSolid({kind,solid:p})},paper);
}
function preview(kind,preset={}){
 const s={color:'#294b56',solidKind:kind,solid:{...qwSolidDefaults(kind),...preset}};
 return '<svg viewBox="-8 -8 216 216" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+qwSolidSVG(model(s),s.color,3.8)+'</svg>';
}
function entries(){
 const common=kinds.map(id=>({id,group:'3d',section:QW_SOLIDS_ALL[id][1].radius?'Тела вращения':id.includes('Pyramid')?'Пирамиды':['solidTetrahedron','solidOctahedron','solidIcosahedron','solidDodecahedron'].includes(id)?'Правильные многогранники':'Призмы',frequent:id==='solidCube',steps:0,thumbnail:()=>preview(id),name:QW_SOLIDS_ALL[id][0],keywords:'стереометрия объём объем фигура '+QW_SOLIDS_ALL[id][0],svg:()=>preview(id),make:(a,b,style,paper)=>make(id,a,b,style,paper)}));
 for(const [id,kind,name,preset] of [
  ['sphere-section','solidSphere','Шар с плоским сечением',{section:true,sectionTilt:35,sectionAzimuth:25,sectionOffset:22}],
  ['cylinder-axis','solidCylinder','Цилиндр с осевым сечением',{section:true,sectionTilt:90,sectionAzimuth:0,sectionOffset:0,axis:true}]
 ])common.push({id,group:'3d',section:'Сечения тел вращения',name,keywords:'сечение плоскость радиус ось',steps:0,thumbnail:()=>preview(kind,preset),make:(a,b,s,paper)=>{const obj=make(kind,a,b,s,paper);return validate({...obj,solid:{...obj.solid,...preset}},paper);}});
 return common;
}
function status(s){
 const p=s.solid;
 if(!p.section)return '';
 const sec=p.radius?qs4RoundSection(s.solidKind,p):qs4PolySection(s.solidKind,p);
 if(!sec)return 'Сечение не поддерживается';
 return sec.error||(sec.points.length<3?(sec.type||'Вырожденное сечение: точки или отрезок'):((sec.type||('Вершин сечения: '+sec.points.length))+' · площадь '+Number(sec.area.toFixed(4)).toLocaleString('ru-RU')));
}
// The diagram is an isolated working copy. A simple return updates one native
// solid by ID. An enriched diagram (extra labels, elements or constructions)
// is inserted as a separate editable vector, never flattened or discarded.
async function openFull(s,ui){
 const {getSession,activeIndex,host,insertImages,redraw,select,history}=ui;
 const session=getSession(),i=activeIndex(),pg=session?.book.model.pages[i];if(!pg||!host?.science||!is(s))return false;
 const old=pg.strokes.find(x=>x.id===s.id);if(!old)return false;
 const mark=JSON.stringify(old),f=frame(old),ratio=f.length/size;
 const seed={kind:old.solidKind,solid:structuredClone(old.solid),x:160,y:60,x2:360,y2:260,label:'',rotation:f.angle,
    style:{stroke:old.color,width:Math.max(.5,Math.min(12,old.widthMm/ratio))}};
 let accepted=false,result=false;
 async function accept(entries){
  if(accepted||!entries?.length)return;
  const rollback={model:session.book.model,past:[...session.book.past],future:[...session.book.future]};
  try{result=await receive(entries);accepted=true;}catch(error){if(session.book.model!==rollback.model){Object.assign(session.book,rollback);try{await redraw();history();}catch{}}throw error;}
 }
 async function receive(entries){
 const now=activeIndex(),page=session.book.model.pages[now];if(getSession()!==session||page?.id!==pg.id)throw Error('Исходный лист изменился. Изменения не применены.');
 const current=page.strokes.find(x=>x.id===old.id);
 if(!current||JSON.stringify(current)!==mark)throw Error('Исходное тело изменилось. Правка схемы не применена.');
 const diagram=JSON.parse(entries[0].data).model;
 const o=diagram?.[0],simple=diagram?.length===1&&kinds.includes(o.kind)&&!o.label&&
  Object.keys(o).every(k=>['kind','solid','x','y','x2','y2','label','rotation','id','style'].includes(k))&&
  Object.keys(o.style||{}).every(k=>k==='width'||k==='stroke');
 if(!simple){await insertImages(entries,now);return true;}
 const cx=f.cx+((o.x+o.x2)/2-260)*ratio,cy=f.cy+((o.y+o.y2)/2-160)*ratio,length=(o.x2-o.x)*ratio,angle=o.rotation||0;
 const sameFrame=Math.abs(cx-f.cx)+Math.abs(cy-f.cy)+Math.abs(length-f.length)+Math.abs(angle-f.angle)<1e-8;
 const width=o.style?.width??seed.style.width;
 const proposed={...current,solidKind:o.kind,solid:structuredClone(o.solid),color:o.style?.stroke||current.color,
    widthMm:Math.abs(width-seed.style.width)<1e-9?current.widthMm:width*ratio,points:sameFrame?current.points:sq(cx,cy,length,angle)};
 // The full editor's independent canvas can extend beyond this particular
 // paper. Preserve the entire result as editable diagram, not a cropped solid.
 const paper=globalThis.QuantumInkPaper?.size(page,host.paper||{width:210,height:297})||host.paper||{width:210,height:297};
 try{validate(proposed,paper);}catch{await insertImages(entries,now);return true;}
 const canonical=x=>JSON.stringify(x,Object.keys(x).sort());
 if(sameFrame&&proposed.widthMm===current.widthMm&&proposed.color.toLowerCase()===current.color.toLowerCase()&&JSON.stringify(proposed.solid,Object.keys(proposed.solid).sort())===canonical(current.solid)&&
    JSON.stringify(proposed.solid.sectionPoints||[])===JSON.stringify(current.solid.sectionPoints||[])&&proposed.solidKind===current.solidKind)return false;
 session.book.editPage(pg.id,p=>({...p,strokes:p.strokes.map(x=>x.id===current.id?proposed:x)}));
 await redraw();select(now,current.id);history();return true;
 }
 const entries=await host.science('diagram',[seed],accept);
 if(!accepted&&entries?.length)await accept(entries);
 return result;
}
function inspector(s,changeField,host){
 if(!is(s))return null;
 const doc=host?.ownerDocument||document,p=s.solid,kind=s.solidKind,round=!!p.radius,el=doc.createElement('section');
 el.className='ink-group ink-solid-inspector';el.dataset.inkSolidProperties=kind;
 let group=el;
 function title(t,note){
  group=doc.createElement('section');group.className='ink02-solid-section';
  const h=doc.createElement('h3');h.textContent=t;group.append(h);el.append(group);
  if(note){const small=doc.createElement('small');small.textContent=note;group.append(small);}
 }
 function field(name,input){
  const l=doc.createElement('label'),t=doc.createElement('span');l.className='qo-field ink02-solid-field';t.textContent=name;l.append(t,input);group.append(l);
 }
 const bind=(input,key,fn,style=false)=>{input.dataset[style?'inkSolidStyle':'inkSolid']=key;input.setAttribute('aria-label',input.title);input.onchange=()=>{if(!input.checkValidity()||input.type==='number'&&!Number.isFinite(input.valueAsNumber))return;changeField(style?key:'solid:'+key,fn(input));};};
 function numeric(key,name,value,min,max,step='any',style=false){
  const i=doc.createElement('input');Object.assign(i,{type:'number',min:String(min),max:String(max),step:String(step),value:String(fmt(value)),title:name});
  bind(i,key,n=>n.valueAsNumber,style);field(name,i);return i;
 }
 function choice(key,name,value){
  const l=doc.createElement('label'),i=doc.createElement('input'),t=doc.createElement('span');l.className='qo-choice';i.type='checkbox';i.checked=!!value;i.title=name;t.textContent=name;
  bind(i,key,n=>n.checked);l.append(i,t);group.append(l);
 }
 function select(key,name,value,options){
  const i=doc.createElement('select');i.title=name;
  for(const [v,t] of options){const o=doc.createElement('option');o.value=v;o.textContent=t;i.append(o);}
  i.value=value;bind(i,key,n=>n.value);field(name,i);
 }
 title('Размеры','Модель · условные единицы');
 for(const k of Object.keys(QW_SOLIDS_ALL[kind][1]))numeric(k,qwSolidDimensionLabels[k],p[k],...qwSolidRange(k),k==='n'?1:'any');
 const f=frame(s);numeric('sheetSize','Размер на листе, мм',f.length,.2,1200);
 title('Ракурс');
 const defaults=qwSolidDefaults(kind),views=doc.createElement('div');views.className='ink02-solid-views';views.setAttribute('role','group');views.setAttribute('aria-label','Сохранённые ракурсы');
 for(const [value,name,on] of [['volume','Объёмный вид',p.projection==='orthographic'&&p.azimuth===defaults.azimuth&&p.elevation===defaults.elevation],['front','Спереди',p.projection==='orthographic'&&p.azimuth===0&&p.elevation===0]]){
  const b=doc.createElement('button');b.type='button';b.dataset.inkSolidView=value;b.dataset.qoCommand='mode';b.textContent=name;b.setAttribute('aria-pressed',String(on));b.onclick=()=>changeField('solid:viewPreset',value);views.append(b);
 }
 group.append(views);
 if(!round)select('projection','Проекция',p.projection,[['orthographic','Ортогональная'],['perspective','Перспективная']]);
 numeric('azimuth','Азимут вида, °',p.azimuth,-180,180,1);
 numeric('elevation','Наклон вида, °',p.elevation,-90,90,1);
 numeric('planarRotation','Поворот на листе, °',f.angle,-180,180,1);
 title('Оформление');
 const color=doc.createElement('input');color.type='color';color.value=s.color;color.title='Цвет контура';bind(color,'color',i=>i.value,true);field(color.title,color);
 numeric('widthMm','Толщина контура, мм',s.widthMm,.1,25,.01,true);
 const alpha=numeric('opacity','Непрозрачность, %',s.opacity*100,5,100,1,true);alpha.onchange=()=>{if(alpha.checkValidity()&&Number.isFinite(alpha.valueAsNumber))changeField('opacity',alpha.valueAsNumber/100);};
 choice('hidden','Скрытые рёбра',p.hidden);
 if(round)choice('axis','Ось тела',p.axis);
 if(!round){
  const m=qwSolidMesh(kind,p),diags=qwSolidDiagonals(m.vertices,m.faces);
  choice('vertexNames','Обозначения вершин',p.vertexNames);
  numeric('faceOpacity','Непрозрачность граней, %',p.faceOpacity??0,0,100,1);
  if(diags.length)select('diagonal','Диагональ',p.diagonal||'',[['','Нет'],...diags.map(d=>[d.id,d.id.split(':').map(j=>qwSolidVertexName(kind,+j,qwSolidN(kind,p))).join(' – ')+' · '+(d.spatial?'пространственная':'грань')])]);
 }
 if(!round||qwSolidRoundSectionSupported(kind)){
  title('Сечение');choice('section','Плоское сечение',p.section);
  if(round)choice('axialSection','Осевое сечение',p.section&&p.sectionTilt===90&&p.sectionOffset===0);
  if(p.section){
   if(!round)select('sectionMode','Задать плоскость',p.sectionPoints?'points':'normal',[['normal','Наклон и смещение'],['points','Через три точки']]);
   if(p.sectionPoints&&!round){
    const refs=qs4SpatialReferences(kind,qwSolidMesh(kind,p));
    for(let i=0;i<3;i++){
     const a=p.sectionPoints[i],r=refs.find(v=>v.id===a.ref),label=['P','Q','R'][i];
     select('point:'+i+':ref','Точка '+label,a.ref,refs.map(v=>[v.id,v.name]));
     if(r?.indices.length>1)numeric('point:'+i+':u','Доля '+label,a.u,0,1,.05);
     if(r?.indices.length>2)numeric('point:'+i+':v','Доля '+label+' вдоль грани',a.v,0,1,.05);
    }
   }else{
    numeric('sectionTilt','Наклон нормали, °',p.sectionTilt??(round?35:54.735610317),0,180,1);
    numeric('sectionAzimuth','Азимут нормали, °',p.sectionAzimuth??(round?35:45),-180,180,1);
    numeric('sectionOffset','Смещение, %',p.sectionOffset??0,-100,100,1);
   }
   const o=doc.createElement('output');o.dataset.inkSolidSectionStatus='';o.textContent=status(s);group.append(o);
  }
 }
 const full=doc.createElement('button');full.type='button';full.dataset.inkSolidFull='';full.dataset.qoCommand='command';full.textContent='Открыть в редакторе схем';
 full.title='Дополнительные объекты сохраняются отдельной редактируемой схемой';full.onclick=()=>changeField('solid:openFull');el.append(full);
 return el;
}
globalThis.QuantumInkSolids=Object.freeze({kinds,is,frame,validate,make,path,svg,transform,rotate,change,entries,preview,inspector,status,openFull});
})();
