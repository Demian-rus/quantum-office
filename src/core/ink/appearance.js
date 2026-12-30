/* Additive Ink v3 profiles. Every preview, screen, print and PNG uses these
 * same millimetre paths. Old readers reject the unknown tool or shape tag. */
(() => {
 'use strict';
 const tools=['brush','nib','pencil','flat','inkPen'];
 const kinds=['line','arrow','doubleArrow','rectangle','roundRect','ellipse','circle','triangle','rightTriangle','polygon','polyline','arc','angle','rightAngle','curve'];
 const closed=kind=>kinds.slice(3,10).includes(kind)||kind==='geometry2d'||kind==='solid3d';
 const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 const color=v=>typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v);
 const fills=['solid','diagonal','cross','horizontal','vertical','linear','radial'];
 const defaults={opacity:1,head:'open',paint:'solid',second:'#ffffff',angle:45,spacing:3,hatchWidth:.25,fillAlpha:.65};
 function validate(s,paper){
  if(s.tool==='shape'&&s.kind==='geometry2d')return QuantumInkGeometry2D.validate(s,paper);
  if(s.tool==='shape'&&s.kind==='solid3d')return QuantumInkSolids.validate(s,paper);
  const n=s.points?.length;
  if(!color(s.color)||!between(s.widthMm,.1,25)||!between(s.opacity,.05,1)||!Array.isArray(s.points)||!n||
   s.points.some(p=>!Array.isArray(p)||p.length!==2||!between(p[0],0,paper.width)||!between(p[1],0,paper.height)))throw Error('Некорректная геометрия Ink');
  if(s.tool!=='shape'){
   if(!tools.includes(s.tool)||(s.profile!==s.tool+'-v1'&&!modern(s))||!between(s.captureScale,.01,100)||!between(s.angle,0,360)||
    !Array.isArray(s.pressure)||s.pressure.length!==n||s.pressure.some(p=>!between(p,0,1)))throw Error('Некорректное перо Ink');
   return;
  }
  const k=s.kind;
  if(!kinds.includes(k)||!['solid','dash','dot','dashDot'].includes(s.lineStyle)||!['open','solid','bar'].includes(s.head)||
   !(s.fill===null||closed(k)&&color(s.fill))||!color(s.second)||!fills.includes(s.paint)||!between(s.angle,0,360)||
   !between(s.spacing,.5,20)||!between(s.hatchWidth,.05,4)||!between(s.fillAlpha,0,1)||
   (k==='polygon'||k==='polyline'?n<(k==='polygon'?3:2)||n>128:n!==(kinds.indexOf(k)<3?2:kinds.indexOf(k)<7?4:3)))throw Error('Некорректное оформление фигуры Ink');
 }
 const rad=a=>a*Math.PI/180;
 const fmt=n=>Math.round(n*10000)/10000;
 const xy=p=>p.map(fmt).join(' ');
 let counter=0;
 const ident=()=>'qiPaint'+(++counter);
 const modern=s=>['nib','brush'].includes(s.tool)&&s.profile===s.tool+'-v2';
 // Smooth by distance, not by the number or timing of pointer samples.
 // Symmetric passes keep the tip exactly at the pointer. The pressure envelope
 // has its own, longer response distance and retains the user's pen dynamics.
 function centre(s){
  const source=s.points.map(([x,y],i)=>[x,y,s.pressure[i]]);
  if(source.length<3)return source;
  const length=Math.max(.22,Math.min(1.05,1.6/s.captureScale+s.widthMm*.09));
  function pass(data,dir){
   const out=Array(data.length),first=dir>0?0:data.length-1;
   out[first]=data[first];
   for(let i=first+dir;i>=0&&i<data.length;i+=dir){
    const a=source[i-dir],b=source[i],d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const g=Math.exp(-d/length),h=Math.exp(-d/(length*2+.8)),v=data[i],u=out[i-dir];
    out[i]=[v[0]+g*(u[0]-v[0]),v[1]+g*(u[1]-v[1]),v[2]+h*(u[2]-v[2])];
   }
   return out;
  }
  const f=pass(source,1),b=pass(source,-1),nodes=[];
  for(let i=0;i<source.length;i++){
   const p=f[i].map((v,j)=>(v+b[i][j])*.5);
   if(!i||i===source.length-1){p[0]=source[i][0];p[1]=source[i][1];}
   const last=nodes.at(-1);
   if(!last||i===source.length-1||Math.hypot(p[0]-last[0],p[1]-last[1])>=length*.32)nodes.push(p);
  }
  // Remove alternating lateral noise left by widely spaced samples.
  // Weight neighbours by chord length so uneven sampling cannot pull a
  // straight run to one side. Preserve corners across large sample gaps.
  for(let pass=0;pass<2;pass++){
   const prev=nodes.slice();
   for(let i=1;i<prev.length-1;i++){
    const a=prev[i-1],p=prev[i],b=prev[i+1];
    const l=Math.hypot(p[0]-a[0],p[1]-a[1]),r=Math.hypot(b[0]-p[0],b[1]-p[1]);
    const q=mix(a,b,l/(l+r||1)),weight=Math.min(.52,2.1*length/Math.max(l,r));
    nodes[i]=mix(p,q,weight);
   }
  }
  // Round the joins of the filtered polyline, leaving long straight runs sparse.
  const result=[nodes[0]];
  for(let i=1;i<nodes.length-1;i++){
   const p=nodes[i],a=mix(nodes[i-1],p,.5),b=mix(p,nodes[i+1],.5);
   const curvature=Math.hypot(a[0]+b[0]-2*p[0],a[1]+b[1]-2*p[1]);
   const steps=Math.min(12,Math.max(1,Math.ceil(Math.sqrt(curvature/.12))));
   for(let j=0;j<steps;j++){
    const t=j/steps;result.push(mix(mix(a,p,t),mix(p,b,t),t));
   }
  }
  result.push(mix(nodes.at(-2),nodes.at(-1),.5),nodes.at(-1));
  return result;
 }
 // Sweep a fixed elliptical nib or pressure-controlled round brush. Each pair
 // of footprints has two external tangents. Paint their convex hulls with the
 // same winding in ONE fill so reversals never cut holes or stack opacity.
 function sweep(s){
  const nib=s.tool==='nib',angle=nib?s.angle:0,C=Math.cos(rad(angle)),S=Math.sin(rad(angle)),aspect=nib?.17:1;
  const pts=centre(s).map(([x,y,p])=>({x,y,r:s.widthMm*.5*(nib?1:.1+.9*p)}));
  const point=(p,t)=>xy([p.x+p.r*(C*Math.cos(t)-aspect*S*Math.sin(t)),p.y+p.r*(S*Math.cos(t)+aspect*C*Math.sin(t))]);
  const arc=(p,t,big)=>'A'+fmt(p.r)+' '+fmt(p.r*aspect)+' '+angle+' '+Number(big)+' 0 '+point(p,t);
  const mark=p=>'M'+point(p,0)+arc(p,Math.PI,false)+arc(p,0,false)+'Z';
  let d=pts.length===1?mark(pts[0]):'';
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b.x-a.x,dy=b.y-a.y,x=dx*C+dy*S,y=(dy*C-dx*S)/aspect;
   const length=Math.hypot(x,y),dr=a.r-b.r;
   if(length<=Math.abs(dr)+.0001){d+=mark(dr>0?a:b);continue;}
   const t=Math.atan2(y,x),spread=Math.acos(dr/length),l=t+spread,r=t-spread;
   d+='M'+point(a,l)+'L'+point(b,l)+arc(b,r,dr<0)+'L'+point(a,r)+arc(a,l,dr>0)+'Z';
  }
  return '<path d="'+d+'" fill="'+s.color+'" opacity="'+s.opacity+'" fill-rule="nonzero"/>';
 }
 function ribbon(s){
  if(modern(s))return sweep(s);
  const {points,pressure,widthMm:w,tool}=s;
  const smooth=(p,i)=>!i||i===points.length-1?p:p.map((v,j)=>(points[i-1][j]+v*2+points[i+1][j])/4);
  const pts=points.map(smooth),left=[],right=[];
  if(pts.length===1)return '<circle cx="'+pts[0][0]+'" cy="'+pts[0][1]+'" r="'+w/2+'" fill="'+s.color+'" opacity="'+s.opacity+'"/>';
  const angle=rad(s.angle);
  let force=pressure[0];
  for(let i=0;i<pts.length;i++){
   const [x,y]=pts[i],a=pts[i-1]||pts[i],b=pts[i+1]||pts[i];
   const t=Math.atan2(b[1]-a[1],b[0]-a[0]);
   force=.62*force+.38*pressure[i];
   const width=w/2*(tool==='brush'?.1+.9*force:tool==='flat'?1:.12+.88*Math.abs(Math.sin(angle-t)));
   const dir=tool==='flat'?angle:t+Math.PI/2,dx=width*Math.cos(dir),dy=width*Math.sin(dir);
   left.push([x+dx,y+dy]);right.push([x-dx,y-dy]);
  }
  const outline=side=>{
   let d=xy(side[0]);
   for(let i=1;i<side.length-1;i++)d+='Q'+xy(side[i])+' '+xy(mid(side[i],side[i+1]));
   return d+'L'+xy(side.at(-1));
  };
  return '<path d="M'+outline(left)+'L'+outline(right.reverse())+'Z" fill="'+s.color+'" stroke="'+s.color+'" stroke-width="'+w*.045+'" stroke-linejoin="round" opacity="'+s.opacity+'"'+(tool==='flat'?' style="mix-blend-mode:multiply"':'')+'/>';
 }
 function stroke(s,path){
  if(!['pencil','inkPen'].includes(s.tool))return ribbon(s);
  const w=s.widthMm,id=ident(),pencil=s.tool==='pencil';
  const d=path.map(cmd=>cmd.join(' ')).join(' ')+(path.length===1?'l.001 0':'');
  let defs='';
  if(pencil){
   // Deterministic graphite grain in physical units. No raster filters or RNG.
   let grains='';
   for(let i=1;i<=38;i++)grains+='<path d="M'+fmt((i*37%83)/83)+' '+fmt((i*i*11%71)/71)+'l.08 -.04" stroke="'+s.color+'" stroke-width="'+(.035+i%6*.014)+'" opacity="'+(.25+i%8*.1)+'"/>';
   defs='<defs><pattern id="'+id+'" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="'+s.color+'" opacity=".34"/>'+grains+'</pattern></defs>';
  }
  return '<path d="'+d+'" stroke="'+(pencil?'url(#'+id+')':s.color)+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="'+s.opacity+'"/>'+defs;
 }
 const mid=(p,q)=>p.map((x,i)=>(x+q[i])/2);
 const mix=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t);
 function points(k,a,b,n=5){
  const [x,y]=a,[u,v]=b,l=Math.min(x,u),r=Math.max(x,u),t=Math.min(y,v),h=Math.max(y,v),cx=(l+r)/2,cy=(t+h)/2;
  switch(k){
   case 'line':case 'arrow':case 'doubleArrow':return [a,b];
   case 'triangle':return [[cx,t],[r,h],[l,h]];
   case 'rightTriangle':return [[l,t],[r,h],[l,h]];
   case 'polygon':return Array.from({length:n},(_,i)=>[cx+(r-l)/2*Math.sin(i*2*Math.PI/n),cy-(h-t)/2*Math.cos(i*2*Math.PI/n)]);
   case 'curve':case 'arc':return [[x,v],[cx,y],b];
   case 'polyline':return [a,[cx,v],[cx,y],b];
   case 'angle':return [[x,v],b,[cx,y]];
   case 'rightAngle':return [[x,v],b,[u,y]];
   default:return [[l,t],[r,t],[r,h],[l,h]];
  }
 }
 function art(s){
  if(s.shape==='art')return s;
  const {id,color,widthMm,lineStyle='solid',shape:kind,fill=null}=s;
  const style={...defaults};
  for(const key in style)if(s[key]!==undefined)style[key]=s[key];
  if(s.fillAlpha===undefined&&fill)style.fillAlpha=1;
  return {id,tool:'shape',shape:'art',kind,color,widthMm,lineStyle,fill,...style,points:points(kind,...s.points,s.sides)};
 }
 function path(s){
  if(s.kind==='geometry2d')return QuantumInkGeometry2D.path(s);
  if(s.kind==='solid3d')return QuantumInkSolids.path(s);
  const {points:p,kind:k}=s,[a,b,c]=p;
  const start='M'+xy(a);
  if(k==='ellipse'||k==='circle'||k==='roundRect'){
   const f=k==='roundRect'?.17:.5;
   let d='M'+xy(mix(a,b,f));
   for(let i=1;i<=4;i++){
    const q=p[i%4],prev=mix(q,p[i-1],f),next=mix(q,p[(i+1)%4],f);
    d+='L'+xy(prev)+'C'+xy(mix(prev,q,.552285))+' '+xy(mix(next,q,.552285))+' '+xy(next);
   }
   return d+'Z';
  }
  if(k==='curve')return start+'Q'+xy(b)+' '+xy(c);
  if(k==='arc'){
   const [x,y]=a,dx=b[0]-x,dy=b[1]-y,u=c[0]-x,v=c[1]-y,det=2*(dx*v-dy*u);
   if(Math.abs(det)<.001)return start+'L'+xy(c);
   const cx=((dx*dx+dy*dy)*v-(u*u+v*v)*dy)/det,cy=((u*u+v*v)*dx-(dx*dx+dy*dy)*u)/det;
   const r=fmt(Math.hypot(cx,cy)),large=(dx*(dx-u)+dy*(dy-v))>0?1:0;
   return start+'A'+r+' '+r+' 0 '+large+' '+(det>0?1:0)+' '+xy(c);
  }
  if(k==='angle'||k==='rightAngle'){
   const dist=q=>Math.hypot(q[0]-b[0],q[1]-b[1])||1,r=Math.min(dist(a),dist(c))*(k==='angle'?.44:1);
   const l=mix(b,a,r/dist(a)),h=mix(b,c,r/dist(c));
   if(k==='rightAngle')return 'M'+xy(l)+'L'+xy(l.map((v,i)=>v+h[i]-b[i]))+'L'+xy(h);
   const flag=(a[0]-b[0])*(c[1]-b[1])>(a[1]-b[1])*(c[0]-b[0]);
   return start+'L'+xy(b)+'L'+xy(c)+'M'+xy(l)+'A'+r+' '+r+' 0 0 '+Number(flag)+' '+xy(h);
  }
  let d='M'+p.map(xy).join('L')+(closed(k)?'Z':'');
  if(k==='arrow'||k==='doubleArrow'){
   const tip=([x,y],[u,v])=>{
    const t=Math.atan2(v-y,u-x),len=Math.min(Math.hypot(u-x,v-y)*.4,Math.max(3,s.widthMm*4.5));
    const arm=dir=>xy([x+len*Math.cos(dir),y+len*Math.sin(dir)]);
    return s.head==='bar'?'M'+arm(t-1.57)+'L'+arm(t+1.57):'M'+arm(t-.46)+'L'+xy([x,y])+'L'+arm(t+.46)+(s.head==='solid'?'Z':'');
   };
   d+=tip(b,a);if(k==='doubleArrow')d+=tip(a,b);
  }
  return d;
 }
 function svg(s){
  if(s.kind==='geometry2d')return QuantumInkGeometry2D.svg(s);
  if(s.kind==='solid3d')return QuantumInkSolids.svg(s);
  const w=s.widthMm,id=ident(),dash={dash:[4,3],dot:[.01,2.4],dashDot:[6,2,.1,2]}[s.lineStyle];
  let fill=s.fill||(['arrow','doubleArrow'].includes(s.kind)&&s.head==='solid'?s.color:'none'),defs='';
  if(s.fill&&s.paint!=='solid'){
   const rotation=rad(s.angle);
   if(['linear','radial'].includes(s.paint)){
    const tag=s.paint+'Gradient',x=.5*Math.cos(rotation),y=.5*Math.sin(rotation);
    const attrs=s.paint==='linear'?'x1="'+(.5-x)+'" y1="'+(.5-y)+'" x2="'+(.5+x)+'" y2="'+(.5+y)+'"':'cx="'+(.5+x*.6)+'" cy="'+(.5+y*.6)+'" r=".8"';
    defs='<'+tag+' id="'+id+'" '+attrs+'><stop stop-color="'+s.fill+'"/><stop offset="1" stop-color="'+s.second+'"/></'+tag+'>';
   }else{
    const n=s.spacing,h=n/2;
    defs='<pattern id="'+id+'" width="'+n+'" height="'+n+'" patternUnits="userSpaceOnUse" patternTransform="translate('+xy(s.points[0])+') rotate('+s.angle+')"><path d="M0 '+h+'H'+n+(s.paint==='cross'?'M'+h+' 0V'+n:'')+'" stroke="'+s.fill+'" stroke-width="'+s.hatchWidth+'"/></pattern>';
   }
   fill='url(#'+id+')';
  }
  return '<path data-ink-shape="art" d="'+path(s)+'" fill="'+fill+'" fill-opacity="'+(s.fill?s.fillAlpha:1)+'" stroke="'+s.color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" opacity="'+s.opacity+'"'+(dash?' stroke-dasharray="'+dash.map(n=>n*w).join(' ')+'"':'')+'/>'+(defs?'<defs>'+defs+'</defs>':'');
 }
 globalThis.QuantumInkAppearance=Object.freeze({tools,kinds,closed,validate,defaults,fills,stroke,art,points,path,svg,modern});
})();
