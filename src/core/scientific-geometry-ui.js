/* Guided, transactional Euclidean constructions in the existing visual editor.
 * Pending picks are local to the dialog: Escape/tool change cannot mutate a document. */
const QS3_TOOLS={
 freePoint:['Свободная точка',['место точки']],
 circleRadius:['Окружность: центр и радиус',['центр','расстояние до края']],
 onCircle:['Точка на окружности',['место на окружности']],
 triangle3:['Треугольник по трём точкам',['первую вершину','вторую вершину','третью вершину']],
 circleThrough:['Окружность: центр и точка',['центр','точку на окружности']],
 circle3:['Окружность через три точки',['первую точку','вторую точку','третью точку']],
 onLine:['Точка на линии',['место на линии']],
 segmentPolar:['Отрезок по длине и углу',['начало отрезка']],segment2:['Отрезок по точкам',['начало','конец']],line2:['Прямая по точкам',['первую точку','вторую точку']],
 ray2:['Луч по точкам',['начало','вторую точку']],polygonN:['Многоугольник',['вершины по порядку']],
 angle3:['Угол по трём точкам',['точку первой стороны','вершину угла','точку второй стороны']],
 arc3:['Дуга по направлениям',['центр','начало дуги','точку конечного направления']],
 sector3:['Сектор по направлениям',['центр','начало дуги','точку конечного направления']],
 intersection:['Пересечение',['первую линию или окружность','вторую линию или окружность']],
 parallelThrough:['Параллельная через точку',['опорную линию','точку прохождения']],
 perpendicularThrough:['Перпендикуляр через точку',['опорную линию','точку прохождения']],
 rotatePoint:['Поворот точки',['исходную точку','центр поворота']],
 homothetyPoint:['Гомотетия точки',['исходную точку','центр подобия']],
 similarPoint:['Подобие с поворотом',['исходную точку','центр преобразования']],
 centralMirror:['Центральная симметрия',['исходную точку','центр симметрии']],
 mirrorPoint:['Осевая симметрия',['исходную точку','ось симметрии']]
};
function qs3ToolPanel(){
 const button=k=>'<button type="button" class="qw-tool-tile" data-qo-command="tool" data-q3-tool="'+k+'" aria-pressed="false">'+({freePoint:'Опорная точка',circleRadius:'Центр и радиус',onCircle:'Точка на окружности',triangle3:'Три вершины'})[k]+'</button>';
 return '<details class="qw-tool-group qw-q3-group sci-shelf-group" open><summary>Связанные построения</summary><div>'+['freePoint','circleRadius','onCircle','triangle3'].map(button).join('')+'</div><label class="qo-field qo-field--compact">Инструмент построения<select id="qw-q3-tool"><option value="">Выберите инструмент…</option>'+Object.entries(QS3_TOOLS).map(([k,[v]])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><p class="qw-muted" id="qw-q3-guide" aria-live="polite">Опорные точки, окружности и линии остаются связанными при перемещении.</p><div id="qw-q3-actions" hidden><button type="button" id="qw-q3-finish" data-qo-command="primary" hidden>Замкнуть многоугольник</button><button type="button" id="qw-q3-cancel" data-qo-command="command">Отменить построение</button></div></details>';
}
function qs3Inspector(model,i){
 const o=model[i];if(!o||qwIsSolid(o.kind))return '';
 const name=j=>model[j].label||QS3_TOOLS[model[j].construction?.kind]?.[0]||Object.fromEntries(QW_VISUAL_TOOLS)[model[j].kind]||model[j].kind;
 const links=qs3Refs(o.construction||{}),children=model.map((v,j)=>o.id&&qs3Refs(v.construction||{}).includes(o.id)?j:-1).filter(j=>j>=0);
 const jump=j=>'<button type="button" data-qo-command="command" data-q3-jump="'+j+'">'+qwEsc(name(j))+' · '+(j+1)+'</button>';
 const group=k=>QS2_LINEAR.includes(k)?'axis':(['triangle','rightTriangle'].includes(k)?'triangle':k);
 const activeRef=(id,slot)=>{const j=model.findIndex(v=>v.id===id);if(j<0)return '';const candidates=model.flatMap((v,k)=>k!==i&&group(v.kind)===group(model[j].kind)&&(k===j||!links.includes(v.id))?[[String(k),name(k)+' · '+(k+1)]]:[]);return '<label class="qo-field qo-field--compact">Опора '+(slot+1)+'<select data-q3-relink="'+slot+'">'+qwOptions(candidates,String(j))+'</select></label>';};
 const c=o.construction,number=(key,title,val)=>'<label class="qo-field qo-field--compact">'+title+'<input type="number" step="any" data-q3-param="'+key+'" value="'+Number(val.toFixed(5))+'"'+(key==='radius'?' min="0.001"':'')+'></label>';
 const globalScale=qs4ScaleOf(model),scale=globalScale||o.measurement||{unit:'ед.',pxPerUnit:1};
 const extra=(c?.kind==='segmentPolar'?number('distance','Длина, '+qwEsc(scale.unit),c.distance/scale.pxPerUnit)+number('bearing','Угол к +X, °',c.bearing):'');
 const cfg=o.measurement||globalScale||{unit:'ед.',pxPerUnit:1};
 const mark=(key,title,max)=>'<label class="qo-field qo-field--compact">'+title+'<select data-q4-mark="'+key+'">'+qwOptions(Array.from({length:max+1},(_,n)=>[String(n),n?String(n):'Без отметки']),String(o[key]||0))+'</select></label>';
 const marks=(o.kind==='angle'?mark('angleMarks','Равные углы: число дуг',3):'')+(QS2_LINEAR.includes(o.kind)?mark('parallelMarks','Параллельность: число стрелок',3):'');
 const common='<details class="qw-inspector-section"><summary>Единый масштаб чертежа</summary><label class="qo-field qo-field--compact">Единица<select data-q4-unit>'+qwOptions(['ед.','мм','см','м'].map(k=>[k,k]),cfg.unit)+'</select></label><label class="qo-field qo-field--compact">Единиц листа на одну единицу<input type="number" step="any" min="0.001" max="100000" data-q4-scale value="'+cfg.pxPerUnit+'"></label><button type="button" data-q4-apply-scale>Применить ко всему чертежу</button><small>Положение фигур не меняется. Пересчитываются видимые измерения.</small></details>';
 const freeRadius=!c&&o.kind==='circle'&&qs2SourceShape(o)?'<label class="qo-field qo-field--compact">Радиус, '+qwEsc(scale.unit)+'<input type="number" min="0.001" step="any" data-q4-free-radius value="'+Number((Math.abs(o.x2-o.x)/2/scale.pxPerUnit).toFixed(7))+'"></label>':'';
 const params=extra+freeRadius+(c?.kind==='circleRadius'?number('radius','Радиус на листе',c.radius):'')+
  (c&&['rotatePoint','similarPoint'].includes(c.kind)?number('angle','Поворот, °',c.angle??0):'')+(c&&['similarPoint','homothetyPoint'].includes(c.kind)?number('factor','Коэффициент',c.factor??1):'');
 const m=qs3Metrics(o,cfg)||{},labels={length:'Длина',radius:'Радиус',area:'Площадь',perimeter:'Периметр',angle:'Угол',circumference:'Длина окружности',arcLength:'Длина дуги'};
 const measures=o.geometryValid!==false?Object.entries(m).filter(([k,v])=>labels[k]&&Number.isFinite(v)).map(([k,v])=>labels[k]+': '+Number(v.toFixed(2)).toLocaleString('ru-RU')+' '+(k==='angle'?'°':qwEsc(cfg.unit)+(k==='area'?'²':''))).join(' · '):'Построение не определено';
 return '<section class="qw-inspector-section qw-q3-properties"><h2>Геометрия и связи</h2>'+params+marks+common+(!o.solid?'<label class="qo-choice"><input type="checkbox" data-q3-fixed '+(o.fixed?'checked':'')+'><span>Зафиксировать от ручного перемещения</span></label>':'')+
  (links.length?'<div>Зависит от</div><div class="qw-primitive-settings">'+links.map(id=>model.findIndex(v=>v.id===id)).filter(j=>j>=0).map(jump).join('')+'</div><details><summary>Изменить опоры</summary>'+links.map(activeRef).join('')+'</details>':'')+
  (children.length?'<div>От него зависят</div><div class="qw-primitive-settings">'+children.map(jump).join('')+'</div>':'')+
  (measures?'<output data-q3-metrics>'+measures+'</output><label class="qo-choice"><input type="checkbox" data-q3-measure '+(o.measurement?'checked':'')+'><span>Показать измерение на чертеже</span></label>':'')+
  (o.measurement?'<div class="qw-primitive-settings"><label class="qo-field qo-field--compact">Единица<select data-q3-unit>'+qwOptions(['ед.','мм','см','м'].map(k=>[k,k]),cfg.unit)+'</select></label><label class="qo-field qo-field--compact">Делений листа в единице<input type="number" min="0.001" step="any" data-q3-scale value="'+cfg.pxPerUnit+'"></label></div>':'')+'</section>';
}
function qs4SpatialControls(o){
 const p=o.solid,round=!!p.radius,m=round?null:qwSolidMesh(o.kind,p),sec=p.section?(round?qs4RoundSection(o.kind,p):qs4PolySection(o.kind,p,m)):null;
 if(round&&!['solidSphere','solidCylinder','solidCone','solidConeFrustum'].includes(o.kind))return '';
 const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:4}),num=(key,title,val,min,max)=>'<label class="qo-field qo-field--compact">'+title+'<input type="number" step="any" min="'+min+'" max="'+max+'" data-solid="'+key+'" value="'+Number(val.toFixed(6))+'"></label>';
 const options=(xs,k)=>qwOptions(xs.map(v=>[v.id,v.name]),k),mode=p.sectionPoints?'points':'normal';
 let out='<label class="qo-choice"><input type="checkbox" data-solid="section" '+(p.section?'checked':'')+'><span>Показать плоское сечение</span></label>';
 if(sec){
  if(!round)out+='<label class="qo-field qo-field--compact">Как задать плоскость<select data-solid="sectionMode">'+qwOptions([['normal','Нормаль и смещение'],['points','По трём точкам P, Q, R']],mode)+'</select></label>';
  if(mode==='points'&&m){
   const refs=qs4SpatialReferences(o.kind,m);
   out+=p.sectionPoints.map((s,i)=>{const a=['P','Q','R'][i],k=s.ref[0],field=(key,caption,val)=>'<label class="qo-field qo-field--compact">'+caption+'<input type="number" data-spatial-point="'+i+'" data-point-field="'+key+'" min="0" max="1" step="any" value="'+val+'"></label>';
    return '<div class="qw-inspector-section"><label class="qo-field qo-field--compact">Точка '+a+'<select data-spatial-point="'+i+'" data-point-field="ref">'+options(refs,s.ref)+'</select></label>'+
     (k!=='v'?field('u',k==='e'?'Доля вдоль ребра':'Доля вдоль первой стороны',s.u):'')+(k==='f'?field('v','Доля к третьей вершине',s.v):'')+'</div>';}).join('');
  }else out+='<div class="qw-primitive-settings sci-section-normal">'+num('sectionTilt','Наклон нормали к оси Z, °',p.sectionTilt??(round?35:54.735610317),0,180)+num('sectionAzimuth','Азимут нормали, °',p.sectionAzimuth??(round?35:45),-180,180)+num('sectionOffset','Смещение от середины, %',p.sectionOffset??0,-100,100)+'</div>';
  const type=sec.type||('Вершин: '+sec.points.length);
  const formula=sec.error?sec.error:sec.points.length>=3?type+' · Площадь: '+fmt(sec.area)+' ед.²':sec.points.length===2?'Касание вдоль отрезка · площадь 0':sec.points.length===1?'Касание в точке · площадь 0':'Нет пересечения';
  out+='<output data-q3-solid-result>'+formula+'</output><p class="qw-muted">'+(mode==='points'?'Положение P, Q и R хранится на самом теле, а не на листе.':'От −100 до 100%: между опорными плоскостями. Поворот камеры не меняет сечение.')+'</p>';
 }
 return out;
}
function qs4SpatialMeasures(o){
 const p=o.solid,round=!!p.radius,m=round?null:qwSolidMesh(o.kind,p),sec=p.section&&!round?qs4PolySection(o.kind,p,m):null;
 const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:4}),options=(xs,k)=>qwOptions(xs.map(v=>[v.id,v.name]),k);let out='';
 if(!round){const lines=qs4SpaceLines(o.kind,m),line=lines.find(x=>x.id===p.measureLine),other=lines.find(x=>x.id===p.compareLine),list=[{id:'',name:'Не выбрана'},...lines];
  out+='<details class="sci-model-lengths" data-sci-disclosure="lengths"'+(line?' open':'')+'><summary>Длины и углы в пространстве</summary><label class="qo-field qo-field--compact">Первая прямая<select data-solid="measureLine">'+options(list,p.measureLine||'')+'</select></label>';
  if(line){const a=qs4SpaceMeasure(line,other,sec);out+='<label class="qo-field qo-field--compact">Вторая прямая<select data-solid="compareLine">'+options(list,p.compareLine||'')+'</select></label><output data-spatial-measures>Длина '+line.name+': '+fmt(a.length)+' ед.'+(a.lineAngle!==null?' · Угол между прямыми: '+fmt(a.lineAngle)+'°':'')+(a.planeAngle!==null?' · Угол с плоскостью сечения: '+fmt(a.planeAngle)+'°':'')+'</output>';}
  out+='</details>';
 }return out;
}
function qs3SolidInspector(o){
 if(o.solid.radius)return '<section class="sci-property-section qo-parameter-group"><h3>Пространственная модель</h3>'+qs4SpatialControls(o)+'</section>';
 const p=o.solid,m=qwSolidMesh(o.kind,p),diags=qwSolidDiagonals(m.vertices,m.faces),v=diags.find(v=>v.id===p.diagonal);
 const range=(key,title,val,min,max)=>'<label class="qo-field qo-field--compact">'+title+'<input type="number" step="any" min="'+min+'" max="'+max+'" data-solid="'+key+'" value="'+Number(val.toFixed(5))+'"></label>';

 return '<section class="sci-property-section qo-parameter-group"><h3>Пространственная модель</h3>'+qs4SpatialControls(o)+'<label class="qo-choice"><input type="checkbox" data-solid="vertexNames" '+(p.vertexNames?'checked':'')+'><span>Обозначения вершин</span></label>'+
 (diags.length?'<label class="qo-field qo-field--compact">Диагональ<select data-solid="diagonal">'+qwOptions([['','Без диагонали'],...diags.map(d=>[d.id,d.id.split(':').map(j=>qwSolidVertexName(o.kind,+j,qwSolidN(o.kind,p))).join('')+' · '+(d.spatial?'пространственная':'грань')])],p.diagonal||'')+'</select></label>'+(v?'<output>Длина диагонали: '+Number(v.length.toFixed(4)).toLocaleString('ru-RU')+' ед.</output>':''):'')+
 range('faceOpacity','Непрозрачность граней, %',p.faceOpacity??0,0,100)+qs4SpatialMeasures(o)+'</section>';
}
function qs3GuideState(){
 let op='',refs=[],pending=[],markers=[],source=null,base='';
 const api={get active(){return !!op;},get markers(){return markers;},get count(){return refs.length;},get op(){return op;},
  clear(){op='';refs=[];pending=[];markers=[];source=null;base='';},
  matches(model){return !op||base===JSON.stringify(model);},
  start(key,model){api.clear();if(Object.hasOwn(QS3_TOOLS,key)){op=key;source=structuredClone(model);base=JSON.stringify(model);}},
  hint(){return op?QS3_TOOLS[op][0]+' · Укажите '+(op==='polygonN'?'вершину № '+(refs.length+1)+'; после третьей замкните многоугольник':QS3_TOOLS[op][1][refs.length])+'. Esc — отмена.':'';},
  pick(p,tol=7,forced=-1,finish=false){
   if(!op)return null;
   const originals=structuredClone(source),beforePending=structuredClone(pending),beforeRefs=[...refs],beforeMarkers=[...markers];
   const m=source.concat(pending),used=new Set(m.map(x=>x.label)),label=(prefer)=>{if(prefer&&!used.has(prefer))return prefer;for(const n of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')if(!used.has(n))return n;for(let i=1;;i++)if(!used.has('P'+i))return 'P'+i;};
   const nearest=(fn,dist)=>{if(forced>=0)return fn(m[forced])?forced:-1;let best=-1,bound=tol;for(let i=0;i<m.length;i++){if(!fn(m[i])||m[i].geometryValid===false)continue;const d=dist(m[i]);if(d<=bound){best=i;bound=d;}}return best;};
   const circleInfo=o=>({x:(o.x+o.x2)/2,y:(o.y+o.y2)/2,r:Math.abs(o.x2-o.x)/2});
   const circleHit=()=>nearest(o=>o?.kind==='circle'&&!!qs2SourceShape(o),o=>{const c=circleInfo(o);return Math.abs(Math.hypot(p.x-c.x,p.y-c.y)-c.r);});
   const lineInfo=o=>{const a=qs3Axis(o)||{x:o.x,y:o.y,dx:0,dy:0},u=a.dx,v=a.dy,l=u*u+v*v;let t=l?((p.x-a.x)*u+(p.y-a.y)*v)/l:0;if(o.kind!=='infiniteLine')t=Math.max(0,t);if(!['infiniteLine','ray'].includes(o.kind))t=Math.min(1,t);return {t,x:a.x+t*u,y:a.y+t*v};};
   const lineHit=()=>nearest(o=>o&&QS2_LINEAR.includes(o.kind),o=>{const v=lineInfo(o);return Math.hypot(p.x-v.x,p.y-v.y);});
   const id=i=>{m[i].id??=qwId();return m[i].id;};
   const linked=(family,tag)=>{const j=family==='onCircle'?circleHit():lineHit();if(j<0)throw Error(family==='onCircle'?'Укажите обод окружности, а не её центр.':'Укажите существующую линию.');const o=m[j],c=family==='onCircle'?circleInfo(o):null;
    const t=c?Math.atan2(p.y-c.y,p.x-c.x):lineInfo(o).t,pt=qs3Node(family,qwId(),[id(j)],{t,label:tag});pt.label=tag;Object.assign(pt,c?{x:c.x+c.r*Math.cos(t),y:c.y+c.r*Math.sin(t)}:lineInfo(o));pt.x2=pt.x;pt.y2=pt.y;delete pt.t;return pt;};
   try{
    let result=null,selectedID=null;
    if(op==='freePoint'||op==='onCircle'||op==='onLine'){
     const n=op==='freePoint'?qs3Node(op,qwId(),[],{...p,label:label()}):linked(op,label());pending.push(n);selectedID=n.id;
    }else{
     if(!finish){
      const shape=op==='intersection'||(['parallelThrough','perpendicularThrough'].includes(op)&&!refs.length)||(op==='mirrorPoint'&&refs.length===1);
      const radial=op==='circleRadius'&&refs.length===1;
      if(shape){
       let j=lineHit();if(j<0&&op==='intersection')j=circleHit();
       if(j<0)throw Error(op==='intersection'?'Укажите окружность или линию.':'Укажите опорную линию.');
       const key=id(j);if(refs.includes(key))throw Error('Выберите другую фигуру.');refs.push(key);markers.push(p);
      }else if(!radial){
       let j=nearest(o=>o?.kind==='point',o=>Math.hypot(o.x-p.x,o.y-p.y)),key,loc;
       if(j>=0){key=id(j);loc=m[j];}else{
        if(forced>=0)throw Error('Выберите точку на листе.');
        const tag=label(!refs.length&&['circleRadius','circleThrough','arc3','sector3'].includes(op)?'O':'');
        let n=circleHit()>=0?linked('onCircle',tag):lineHit()>=0?linked('onLine',tag):qs3Node('freePoint',qwId(),[],{...p,label:tag});
        pending.push(n);key=n.id;loc=n;
       }
       if(refs.includes(key))throw Error('Точки должны различаться.');refs.push(key);markers.push({x:loc.x,y:loc.y});
      }else{if(Math.hypot(p.x-markers[0].x,p.y-markers[0].y)<.001)throw Error('Радиус должен быть положительным.');}
      if((op==='polygonN'&&refs.length<16)||(!radial&&refs.length<QS3_TOOLS[op][1].length))return {pending:true};
     }
     if(op==='polygonN'&&refs.length<3)throw Error('Нужны хотя бы три разные вершины.');
     const opts=op==='circleRadius'?{radius:Math.hypot(p.x-markers[0].x,p.y-markers[0].y)}:op==='intersection'?{branch:0}:['rotatePoint','similarPoint','homothetyPoint'].includes(op)?{angle:45,factor:1.5}:{};
     const n=qs3Node(op,qwId(),refs,opts);if(n.kind==='point')n.label=label();pending.push(n);selectedID=n.id;
    }
    const model=qwValidateDiagram(source.concat(pending));if(model.some(v=>pending.some(n=>n.id===v.id)&&v.geometryValid===false))throw Error('Построение в таком положении не определено. Измените последнюю точку.');
    result={model,index:model.findIndex(v=>v.id===selectedID)};api.clear();return result;
   }catch(error){source=originals;pending=beforePending;refs=beforeRefs;markers=beforeMarkers;throw error;}
  }};
 return api;
}