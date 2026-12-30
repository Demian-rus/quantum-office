/* Scientific Workspace 01. Recipes calculate ordinary diagram objects; no new
 * file type or runtime metadata is required to edit, archive, print or reopen. */
import {QW_TIME04} from './scientific-time04.js';
import {QW_LAB03,ql3Diagram,ql3Parameters} from './scientific-physics-lab.js';
import {QW_PHYSICS_PRESETS,qwPhysicsConstruction,qwCheckedPhysicsRecipe} from './scientific-physics.js';
import {qwValidateDiagram} from './work-model.js';
export const QW_SCIENTIFIC_PRESETS={
 thales:{title:'Геометрия · теорема Фалеса',field:'Угол при A, °',min:22,max:68,step:1,value:38},
 incline:{title:'Механика · проекции силы тяжести',field:'Наклон плоскости, °',min:18,max:48,step:1,value:30},
 lens:{title:'Оптика · собирающая линза',field:'Расстояние до предмета, в F',min:1.6,max:3,step:.1,value:2.5},
 bridge:{title:'Цепь · делитель напряжения',field:'Сопротивление R₂, кОм',min:1,max:12,step:.5,value:6},...QW_PHYSICS_PRESETS,...QW_LAB03
};
export function qwScientificConstruction(kind,parameter){
 if(Object.hasOwn(QW_LAB03,kind))return qwValidateDiagram(ql3Diagram(kind,parameter));
 const def=QW_SCIENTIFIC_PRESETS[kind],v=parameter===undefined?def?.value:parameter;
 if(!def||typeof v!=='number'||!Number.isFinite(v)||v<def.min||v>def.max)throw Error('Параметр построения вне допустимого диапазона.');
 if(Object.hasOwn(QW_PHYSICS_PRESETS,kind))return qwValidateDiagram(qwPhysicsConstruction(kind,v));
 const ink='#283e50',teal='#087d74',blue='#315e9d',accent='#a64e23',soft='#748593',
  style=(stroke,width=2,fill)=>({stroke,width,...(fill?{fill}:{})}),obj=(kind,id,x,y,x2,y2,props={})=>({kind,id:'sci-'+id,x,y,x2,y2,label:'',...props}),
  seg=(kind,id,a,b,props)=>obj(kind,id,...a,...b,props), label=(id,x,y,text,color=ink,size=15)=>obj('text',id,x,y,x,y,{label:text,labelSize:size,style:{text:color}}),
  fmt=(x,n=1)=>Number(x.toFixed(n)).toLocaleString('ru-RU',{useGrouping:false});
 const out=[];
 if(kind==='thales'){
  const r=118,cx=260,cy=168,t=v*Math.PI/180,A=[cx-r,cy],B=[cx+r,cy],C=[A[0]+2*r*Math.cos(t)**2,cy-2*r*Math.sin(t)*Math.cos(t)],
   p=a=>({x:a[0],y:a[1]});
  out.push(obj('circle','circle',cx-r,cy-r,cx+r,cy+r,{style:style(soft,1.3,'none')}),
   seg('line','ab',A,B,{style:style(ink,2.1)}),seg('line','ac',A,C,{style:style(teal,2.5)}),seg('line','cb',C,B,{style:style(teal,2.5)}),
   obj('angle','at-a',0,0,20,20,{vertices:[p(B),p(A),p(C)],arcOnly:true,radius:29,style:style(accent,1.4)}),
   obj('rightAngleMark','at-c',C[0],C[1],C[0]+10,C[1]+10,{sideRefs:[{id:'sci-ac',edge:0,sign:-1},{id:'sci-cb',edge:0,sign:1}],size:11,style:style(accent,1.7)}),
   seg('point','mid',[cx,cy],[cx,cy],{construction:{kind:'midpoint',reference:'sci-ab'},style:style(ink,2)}));
  for(const [text,[x,y],dx,dy] of [['A',A,-22,16],['B',B,10,16],['C',C,C[0]>cx?7:-17,-9],['O',[cx,cy],-4,21]])out.push(label('label-'+text,x+dx,y+dy,text));
  out.push(label('angle-caption',A[0]+40,cy-5,fmt(v)+'°',accent,13));
 }else if(kind==='incline'){
  const a=v*Math.PI/180,s=Math.sin(a),c=Math.cos(a),L=300,base=[99,268],top=[base[0]+L*c,base[1]-L*s],contact=[base[0]+.57*L*c,base[1]-.57*L*s],
   C=[contact[0]-16*s,contact[1]-16*c],k=80,W=[C[0],C[1]+k],T=[C[0]-k*s*c,C[1]+k*s*s],N=[C[0]+k*c*s,C[1]+k*c*c],
   p=q=>({x:q[0],y:q[1]});
  out.push(obj('incline','plane',base[0],top[1],top[0],base[1],{style:style(soft,1.5,'#f1f5f5')}),
   obj('block','mass',C[0]-27,C[1]-16,C[0]+27,C[1]+16,{rotation:-v,style:style(ink,1.7,'#dde8e7')}),
   seg('dashed','tail-t',T,W,{style:style(soft,1)}),seg('dashed','tail-n',N,W,{style:style(soft,1)}),
   seg('arrow','tangent',C,T,{style:style(teal,2.4)}),seg('arrow','normal-component',C,N,{style:style(blue,2.4)}),seg('arrow','weight',C,W,{style:style(accent,2.8)}),
   obj('angle','slope-angle',0,0,6,6,{vertices:[p([top[0],base[1]]),p(base),p(top)],radius:32,arcOnly:true,style:style(soft,1.3)}),
   label('angle-value',base[0]+37,base[1]-5,fmt(v)+'°',ink,12),
   label('gravity',W[0]+3,W[1]+12,'mg',accent),label('parallel',T[0]-78,T[1]+3,'mg sin α',teal),label('normal',N[0]+7,N[1]+7,'mg cos α',blue));
 }else if(kind==='lens'){
  const x=250,y=160,f=64,u=f*v,b=f*u/(u-f),h=47,hi=h*b/u,A=[x-u,y-h],I=[x+b,y+hi],O=[x,y],E=[x+b+12,y+hi+12*h/u],D=[x+b+12,y+hi+12*h/f];
  out.push(obj('opticalAxis','axis',34,y,486,y,{style:style(soft,1.2)}),obj('convergingLens','lens',x-11,49,x+11,269,{style:style(teal,2)}),
   obj('focusMark','f-left',x-f-1,y-5,x-f+1,y+5,{style:style(ink,1.3)}),obj('focusMark','f-right',x+f-1,y-5,x+f+1,y+5,{style:style(ink,1.3)}),
   seg('line','parallel-before',A,[x,y-h],{style:style(accent,1.8)}),seg('line','parallel-after',[x,y-h],D,{style:style(accent,1.8)}),
   seg('line','central-through',A,E,{style:style(blue,1.8)}),
   seg('arrow','object',[A[0],y],A,{style:style(ink,2.8)}),seg('arrow','image',[I[0],y],I,{style:style(teal,2.8)}),
   label('object-label',A[0]-15,A[1]-7,'A',ink),label('image-label',I[0]+2,I[1]+18,'A′',teal),
   label('optical-center',O[0]+5,O[1]+16,'O',ink,13),label('f1',x-f-4,y+20,'F',ink,13),label('f2',x+f+5,y-7,'F′',ink,13));
 }else{
  const R1=3,U=9,meter=U*v/(R1+v),y=93;
  out.push(obj('resistor','r1',95,y-24,205,y+24,{style:style(ink,2)}),obj('resistor','r2',263,y-24,373,y+24,{style:style(teal,2)}),
   obj('junction','j1',235,y,235,y,{style:style(ink,1.6)}),obj('junction','j2',401,y,401,y,{style:style(ink,1.6)}),
   obj('voltmeter','v',286,146,352,207,{style:style(blue,2)}),obj('cell','source',162,224,266,280,{style:style(ink,2)}));
  const wire=(id,s,sp,e,ep,bend)=>obj('wireOrth',id,1,1,2,2,{links:{start:{id:'sci-'+s,port:sp},end:{id:'sci-'+e,port:ep}},bend,style:style(ink,1.6)});
  out.push(wire('left','source','L','r1','L',67),wire('r1-j1','r1','R','j1','L',219),wire('j1-r2','j1','R','r2','L',249),
   wire('r2-j2','r2','R','j2','L',386),wire('right','j2','R','source','R',441),wire('v-left','j1','D','v','L',235),wire('v-right','v','R','j2','D',401),
   label('r1-label',110,67,'R₁ = 3 кОм',ink),label('r2-label',272,67,'R₂ = '+fmt(v)+' кОм',teal),label('u-label',185,283,'9 В',ink),
   label('meter-reading',345,213,'U₂ = '+fmt(meter,2)+' В',blue,13));
 }
 return qwValidateDiagram(out);
}
// Scientific controls remain in the shared diagram editor, including vector
// resources in handwriting materials. User data is never interpolated into HTML.
export function qwScientificFields(kind,parameter){
 const d=QW_SCIENTIFIC_PRESETS[kind];
 if(Object.hasOwn(QW_LAB03,kind)){
  const p=ql3Parameters(kind,parameter);
  return Object.entries(d.fields).map(([k,f])=>{const val=p[k],lab=' data-lab-key="'+k+'"',name=f.label;
   if(kind.endsWith('04')&&k==='phase')return '<input type="hidden"'+lab+' data-lab-value value="'+val+'">';
   if(f.choices)return '<label>'+name+'<select'+lab+' data-lab-value>'+f.choices.map((s,i)=>'<option value="'+i+'"'+(val===i?' selected':'')+'>'+s+'</option>').join('')+'</select></label>';
   const attrs=lab+' min="'+f.min+'" max="'+f.max+'" step="'+f.step+'" value="'+val+'" aria-label="'+name+'"';return '<label>'+name+'<input type="number" data-lab-value'+attrs+'></label><input type="range" data-lab-slider'+attrs+' style="width:100%;margin:1px 0 5px">';}).join('')+'<small>Параметры открытой модели сразу меняют чертёж. Геометрия модели перестраивается; добавленные вручную объекты сохраняются.</small>';
 }
 return '<label>'+d.field+'<input id="qw-science-number" type="number" min="'+d.min+'" max="'+d.max+'" step="'+d.step+'" value="'+ (Number.isFinite(parameter)?parameter:d.value)+'"></label>';
}
export function qwScientificPanel(objects=[]){
 let source;try{const raw=objects.find(o=>o.physicsRecipe)?.physicsRecipe;if(raw)source=qwCheckedPhysicsRecipe(raw);}catch{}
 const current=source?.key||'thales';
 const lab=source&&Object.hasOwn(QW_TIME04,source.key);
 return '<details class="qw-inspector-section qw-diagram-presets" data-science-panel'+(lab?' open':'')+'><summary>'+(lab?'Параметры опыта':'Точные построения')+'</summary><label>Модель<select id="qw-science-kind">'+Object.entries(QW_SCIENTIFIC_PRESETS).map(([k,d])=>'<option value="'+k+'"'+(k===current?' selected':'')+'>'+d.title+'</option>').join('')+'</select></label><div id="qw-science-fields">'+qwScientificFields(current,source?.parameters??source?.parameter)+'</div><button type="button" id="qw-science-apply">Построить на холсте</button><small>Параметр задаёт исходный чертёж. После построения каждый элемент редактируется отдельно.</small></details>';
}
