/* Quantum Graph: deterministic, bounded expression grammar. No dynamic JS.
   Coordinates, not a bitmap or a cloud URL, are the source of truth. */
const QG_OPS=new Set(['sin','cos','tan','asin','acos','atan','exp','ln','log10','sqrt','abs']);
const QG_COLORS=['#175f8d','#a14819','#3d7855','#6a4e91'];
function qgCompile(source,opt=null){
 if(typeof source!=='string'||!source.trim()||source.length>160)throw Error('Формула: от 1 до 160 символов');
 let s=source.replace(/−/g,'-').replace(/·|×/g,'*').replace(/π/g,'pi').toLowerCase();
 if(opt?.params)s=s.replace(/\b([abcd])([xt])\b/g,'$1*$2').replace(/\b([abcd])\s*(?=\()/g,'$1*');
 if(opt){s=s.replace(/²/g,'^2').replace(/³/g,'^3').replace(/√\s*\(/g,'sqrt(').replace(/(\d|\))\s*(?=(?:[a-z]|\())/g,(m,c,idx,str)=>/log1$/i.test(str.slice(0,idx))||/^[e][+-]?\d/i.test(str.slice(idx+m.length))?m:c+'*');}
 const re=/\s+|(?:\d+\.\d*|\.\d+|\d+)(?:e[+-]?\d+)?|[a-z][a-z0-9]*|[-+*/^()]/gy,ts=[];let at=0;
 while(at<s.length){const m=re.exec(s);if(!m||m.index!==at)throw Error('Неизвестный символ: '+s[at]);at=re.lastIndex;if(m[0].trim())ts.push(m[0]);}
 if(ts.length>100)throw Error('Формула слишком длинная');
 let i=0;
 const expr=()=>{let a=mul();while(['+','-'].includes(ts[i]))a=[ts[i++],a,mul()];return a;};
 const mul=()=>{let a=unary();while(['*','/'].includes(ts[i]))a=[ts[i++],a,unary()];return a;};
 const unary=()=>{if(ts[i]==='+'){i++;return unary();}if(ts[i]==='-'){i++;return ['neg',unary()];}return power();};
 const power=()=>{const a=atom();if(ts[i]==='^'){i++;return ['^',a,unary()];}return a;};
 function close(){if(ts[i++]!==')')throw Error('Нужна закрывающая скобка');}
 function atom(){
  const t=ts[i++];if(t==='('){const a=expr();close();return a;}
  if(opt?.params&&Object.prototype.hasOwnProperty.call(opt.params,t))return ['num',opt.params[t]];if(opt&&t==='a')return ['num',opt.a];if(t===(opt?.var||'x'))return ['x'];if(t==='pi'||t==='e')return ['num',t==='pi'?Math.PI:Math.E];
  if(QG_OPS.has(t)){if(ts[i++]!=='(')throw Error('После '+t+' нужна скобка');const a=expr();close();return [t,a];}
  if(t!==undefined&&/^(?:\d|\.)/.test(t)&&Number.isFinite(Number(t)))return ['num',Number(t)];
  throw Error('Ожидались x, число или имя функции');
 }
 const tree=expr();if(i!==ts.length)throw Error('Лишний символ; умножение записывается через *');return tree;
}
function qgValue(a,x){
 const k=a[0];if(k==='x')return x;if(k==='num')return a[1];
 const u=qgValue(a[1],x);if(!Number.isFinite(u))return NaN;
 if(k==='neg')return -u;if(QG_OPS.has(k)){
  if(k==='tan'&&Math.abs(Math.cos(u))<3e-15)return NaN;
  return Math[k==='ln'?'log':k](u);
 }
 const v=qgValue(a[2],x);if(!Number.isFinite(v))return NaN;
 if(k==='+')return u+v;if(k==='-')return u-v;if(k==='*')return u*v;
 if(k==='/')return v===0?NaN:u/v;return u===0&&v===0?NaN:u**v;
}
// Interval enclosure. null means continuity NOT established; a curve may never
// bridge such a cell. Deliberately omit unresolved subpixel intervals at poles.
function qgRange(a,l,h){
 const k=a[0];if(k==='x')return [l,h];if(k==='num')return [a[1],a[1]];
 const u=qgRange(a[1],l,h);if(!u)return null;const [p,q]=u;
 const span=(...v)=>v.every(Number.isFinite)?[Math.min(...v),Math.max(...v)]:null;
 if(k==='neg')return [-q,-p];if(k==='abs')return [p*q<=0?0:Math.min(Math.abs(p),Math.abs(q)),Math.max(Math.abs(p),Math.abs(q))];
 if(k==='sin'||k==='cos'){
  const offset=k==='sin'?Math.PI/2:0,ls=Math.ceil((p-offset)/Math.PI),hs=Math.floor((q-offset)/Math.PI);
  if(hs-ls>=1)return [-1,1];const vs=[Math[k](p),Math[k](q)];if(ls===hs)vs.push(ls%2===0?1:-1);return span(...vs);
 }
 if(k==='tan'){if(Math.ceil((p-Math.PI/2)/Math.PI)<=Math.floor((q-Math.PI/2)/Math.PI))return null;return span(Math.tan(p),Math.tan(q));}
 if(k==='sqrt'&&p<0||(k==='ln'||k==='log10')&&p<=0||(k==='asin'||k==='acos')&&(p< -1||q>1))return null;
 if(QG_OPS.has(k)){const f=Math[k==='ln'?'log':k];return span(f(p),f(q));}
 const v=qgRange(a[2],l,h);if(!v)return null;const [r,t]=v;
 if(k==='+')return span(p+r,q+t);if(k==='-')return span(p-t,q-r);
 if(k==='*')return span(p*r,p*t,q*r,q*t);
 if(k==='/')return r<=0&&t>=0?null:span(p/r,p/t,q/r,q/t);
 if(r===t&&Number.isInteger(r)){
  if(p<=0&&q>=0&&r<=0)return null;
  const vs=[p**r,q**r];if(p<=0&&q>=0&&r>0)vs.push(0);return span(...vs);
 }
 if(p<0||p===0&&r<=0)return null;return span(p**r,p**t,q**r,q**t);
}
function qgValidateStudy(raw){
 if(raw?.pro!==undefined)return qgProValidate(raw);
 if(!raw||raw.v!==1||!Array.isArray(raw.functions)||!raw.functions.length||raw.functions.length>4)throw Error('Исследование: от 1 до 4 функций');
 const numeric=(n,name)=>{if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e6)throw Error('Недопустимое значение: '+name);return n;};
 const functions=raw.functions.map(f=>{
  if(!f||typeof f!=='object')throw Error('Неверная запись функции');qgCompile(f.expr);
  const rec={expr:f.expr.trim()};if(f.from!=null)rec.from=numeric(f.from,'левая граница');if(f.to!=null)rec.to=numeric(f.to,'правая граница');
  if(rec.from!=null&&rec.to!=null&&rec.from>=rec.to)throw Error('Левая граница должна быть меньше правой');return rec;
 });
 const out={v:1,functions,zeros:raw.zeros===true,crossings:raw.crossings===true,tangent:raw.tangent===true};
 if(raw.x!=null)out.x=numeric(raw.x,'аргумент точки');return out;
}
function qgCurve(tree,g,fl,fr){
 const range=g.ymax-g.ymin,segs=[];let tail=null;
 const l=Math.max(g.xmin,fl??g.xmin),r=Math.min(g.xmax,fr??g.xmax);if(!(r>l))return segs;
 // Greedy clipping to visible Y bounds avoids huge coordinates and fake strokes.
 function line(x,y,z,w){
  if(y<g.ymin&&w<g.ymin||y>g.ymax&&w>g.ymax){tail=null;return;}
  const dy=w-y,dx=z-x,u=dy===0?0:Math.max(0,Math.min((g.ymin-y)/dy,(g.ymax-y)/dy)),v=dy===0?1:Math.min(1,Math.max((g.ymin-y)/dy,(g.ymax-y)/dy));
  if(v<=u){tail=null;return;}
  const p={x:x+u*dx,y:y+u*dy},q={x:v===1?z:x+v*dx,y:v===1?w:y+v*dy};
  if(!tail||tail.at(-1).x!==p.x||tail.at(-1).y!==p.y){tail=[p];segs.push(tail);}tail.push(q);
 }
 function cell(x,z,y,w,depth){
  const mid=(x+z)/2,s=qgRange(tree,x,z),m=qgValue(tree,mid);
  if(s&&(s[0]>g.ymax||s[1]<g.ymin)){tail=null;return;}
  if(!s||![y,w,m].every(Number.isFinite)||Math.abs((y+w)/2-m)>range*.0015){
   if(depth<4&&([y,w,m].some(Number.isFinite)||depth<1)){cell(x,mid,y,m,depth+1);cell(mid,z,m,w,depth+1);}
   else tail=null;return;
  }
  line(x,y,z,w);
 }
 let x=l,y=qgValue(tree,l);for(let n=1;n<=320;n++){const z=n===320?r:l+(r-l)*n/320,w=qgValue(tree,z);cell(x,z,y,w,0);x=z;y=w;}return segs;
}
function qgDerivative(tree,x,from,to){
 // A two-sided tangent must agree from both sides; no spurious tangent at
 // abs(0), isolated valid point, endpoint of restricted domain, or a pole.
 if(from!=null&&x<=from||to!=null&&x>=to)return null;
 const h=Math.min(1e-4*Math.max(1,Math.abs(x)),from!=null?(x-from)/3:Infinity,to!=null?(to-x)/3:Infinity),y=qgValue(tree,x);
 if(!Number.isFinite(y)||!h||x+h===x||!qgRange(tree,x-h,x+h))return null;
 let prev=null;for(let i=0;i<5;i++){const t=h/(2**i),dl=(y-qgValue(tree,x-t))/t,dr=(qgValue(tree,x+t)-y)/t,m=(dl+dr)/2;
  if(![dl,dr,m].every(Number.isFinite))return null;
  if(prev!==null&&Math.abs(dr-dl)<1e-4*(1+Math.abs(m))&&Math.abs(m-prev)<1e-5*(1+Math.abs(m)))return m;prev=m;}return null;
}
function qgRoots(tree,left,right){
 // Numerical candidates only, not a proof of completeness. Allow even roots
 // by minimizing |f| at sampled local minima; reject poles and flat zero runs.
 if(tree[0]==='abs'||tree[0]==='^'&&tree[2][0]==='num'&&tree[2][1]>0)return qgRoots(tree[1],left,right);
 const n=384,out=[];if(!(right>left))return out;const xs=Array.from({length:n+1},(_,i)=>left+(right-left)*i/n),ys=xs.map(x=>qgValue(tree,x));
 const add=x=>{if(!out.some(z=>Math.abs(z-x)<=1e-7*Math.max(1,right-left)))out.push(x);};
 for(let i=0;i<=n;i++){
  const y=ys[i];if(!Number.isFinite(y))continue;
  if(y===0&&ys[i-1]!==0&&ys[i+1]!==0){add(xs[i]);continue;}
  if(i<n&&Number.isFinite(ys[i+1])&&y*ys[i+1]<0&&qgRange(tree,xs[i],xs[i+1])){
   let a=xs[i],b=xs[i+1],fa=y;for(let j=0;j<52;j++){const m=(a+b)/2,f=qgValue(tree,m);if(f===0){a=b=m;break;}if(Math.sign(f)===Math.sign(fa)){a=m;fa=f;}else b=m;}add((a+b)/2);
  }
  if(i>0&&i<n&&y!==0&&Math.abs(y)<Math.abs(ys[i-1])&&Math.abs(y)<Math.abs(ys[i+1])&&ys[i-1]*ys[i+1]>0&&qgRange(tree,xs[i-1],xs[i+1])){
   let a=xs[i-1],b=xs[i+1];for(let j=0;j<60;j++){const u=(2*a+b)/3,v=(a+2*b)/3;if(Math.abs(qgValue(tree,u))<Math.abs(qgValue(tree,v)))b=v;else a=u;}
   const xm=(a+b)/2,ym=qgValue(tree,xm);
   // Do not turn a nonzero, shallow local minimum into an asserted root.
   if(ym===0)add(xm);
  }
 }return out.sort((a,b)=>a-b);
}
function qgAnalyze(raw,g){
 if(raw?.pro!==undefined)return qgProAnalyze(qgProValidate(raw),g);
 const s=qgValidateStudy(raw),fs=s.functions.map(f=>({...f,t:qgCompile(f.expr)}));
 const roots=[],cross=[],probes=[],curves=fs.map(f=>qgCurve(f.t,g,f.from,f.to));
 const limits=f=>[Math.max(g.xmin,f.from??g.xmin),Math.min(g.xmax,f.to??g.xmax)];
 fs.forEach((f,i)=>{
  const [l,r]=limits(f);if(s.zeros)qgRoots(f.t,l,r).forEach(x=>roots.push({i,x,y:0}));
  if(s.x!=null&&s.x>=(f.from??-Infinity)&&s.x<=(f.to??Infinity)){const y=qgValue(f.t,s.x);if(Number.isFinite(y))probes.push({i,x:s.x,y,m:s.tangent?qgDerivative(f.t,s.x,f.from,f.to):null});}
  if(s.crossings)for(let j=0;j<i;j++){const [p,q]=limits(fs[j]);qgRoots(['-',f.t,fs[j].t],Math.max(l,p),Math.min(r,q)).forEach(x=>{const y=qgValue(f.t,x);if(Number.isFinite(y))cross.push({i,j,x,y});});}
 });return {curves,roots,cross,probes};
}
function qgStudySVG(g,b){
 if(g.study?.pro!==undefined)return qgProSVG(g,b);
 if(!g.study)return '';const data=qgAnalyze(g.study,g),s=[],fmt=n=>Number(n.toFixed(3)),px=x=>fmt(b.left+(x-g.xmin)/(g.xmax-g.xmin)*(b.right-b.left)),py=y=>fmt(b.bottom-(y-g.ymin)/(g.ymax-g.ymin)*(b.bottom-b.top));
 const inBox=p=>p.x>=g.xmin&&p.x<=g.xmax&&p.y>=g.ymin&&p.y<=g.ymax;
 const path=(segments,color,attr)=>{const d=segments.map(ps=>ps.map((p,i)=>(i?'L':'M')+px(p.x)+' '+py(p.y)).join(' ')).join(' ');if(d)s.push('<path '+attr+' d="'+d+'" stroke="'+color+'" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');};
 data.curves.forEach((segments,i)=>path(segments,QG_COLORS[i],'data-qg-function="'+i+'"'));
 for(const p of data.probes){if(Number.isFinite(p.m)){const t=['+',['num',p.y],['*',['num',p.m],['-',['x'],['num',p.x]]]];path(qgCurve(t,g),QG_COLORS[p.i],'data-qg-tangent="'+p.i+'" stroke-dasharray="6 4"');}}
 for(const [role,points] of [['zero',data.roots],['intersection',data.cross],['sample',data.probes]])for(const p of points)if(inBox(p))s.push('<circle data-qg-mark="'+role+'" cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="3.6" fill="'+(role==='sample'?QG_COLORS[p.i]:'white')+'" stroke="'+QG_COLORS[p.i]+'" stroke-width="1.8"/>');
 return '<g data-qg-study="1">'+s.join('')+'</g>';
}


// v1 graphs without 'pro' keep their exact original renderer and resource witness.
const QG_PRO_COLORS=['#175f8d','#a14819','#3d7855','#6a4e91'];
function qgNum(n,tag){if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e6)throw Error('Проверь число: '+tag);return n;}
// Optional laboratory fields. Old graph witnesses do not acquire any new fields.
function qgLabValidate(p){
 if(!p||p.v!==1)throw Error('Неизвестная версия лаборатории графиков');
 const params={};for(const k of ['b','c','d'])if(p.params?.[k]!=null){const raw=p.params[k],
 min=qgNum(raw.min,'минимум '+k),max=qgNum(raw.max,'максимум '+k),value=qgNum(raw.value,k);
 if(!(min<max&&value>=min&&value<=max))throw Error('Проверь диапазон '+k);params[k]={min,max,value};}
 const r={v:1,params};for(const k of ['normal','derivative','point'])if(p[k]===true)r[k]=true;
 if(p.integral){const from=qgNum(p.integral.from,'начало интеграла'),to=qgNum(p.integral.to,'конец интеграла');r.integral={from,to};}
 if(p.animation){const {target,seconds}=p.animation;if(!['a','b','c','d','x'].includes(target)||!Number.isFinite(seconds)||seconds<1||seconds>60)throw Error('Анимация: цикл от 1 до 60 секунд');r.animation={target,seconds};}
 return r;
}
function qgBoundary(v,opt){const key=v.toLowerCase();return key==='a'?opt.a:opt.params&&Object.hasOwn(opt.params,key)?opt.params[key]:qgNum(Number(v),'граница ветви');}
function qgLabPiece(expr,opt,from,to){
 const parts=[],breaks=[];let tail=expr,low=-Infinity,ol=false;
 const l=from??-Infinity,r=to??Infinity;
 function add(t,b,or){
  const ll=Math.max(l,low),hh=Math.min(r,b),o1=ol&&ll===low,o2=or&&hh===b;
  if(hh>ll||hh===ll&&!o1&&!o2)parts.push({t,l:ll,r:hh,ol:o1,or:o2});
 }
 while(tail.includes('?')){const hit=/^\s*x\s*(<=|<|≤)\s*([abcd]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*\?([^?:]+):([\s\S]+)$/i.exec(tail);
 if(!hit||breaks.length>=7)throw Error('До восьми ветвей, например: x < -1 ? 0 : x <= 1 ? x : 2');
 const b=qgBoundary(hit[2],opt);if(b<=low)throw Error('Границы ветвей должны строго возрастать');
 const closed=hit[1]!=='<';add(qgCompile(hit[3],opt),b,!closed);breaks.push(b);ol=closed;low=b;tail=hit[4];}
 add(qgCompile(tail,opt),Infinity,false);return {type:'multi',parts,breaks,from,to};
}
function qgDerivativeCurve(d,g){
 const out=[];for(const p of qgParts(d)){const l=Math.max(g.xmin,p.l),r=Math.min(g.xmax,p.r);if(!(l<r))continue;
 let tail=null,prev=null;for(let i=0;i<=320;i++){const x=l+(r-l)*i/320,y=qgDerivative(p.t,x,p.l,p.r);
 if(Number.isFinite(y)&&prev&&qgRange(p.t,prev.x,x)){const mid=qgDerivative(p.t,(prev.x+x)/2,p.l,p.r),accept=Number.isFinite(mid)&&Math.abs(mid-(prev.y+y)/2)<.01*(g.ymax-g.ymin);const seg=accept&&qgClip(g,prev,{x,y});
 if(seg){if(!tail||tail.at(-1).x!==seg[0].x||tail.at(-1).y!==seg[0].y){tail=[seg[0]];out.push(tail);}tail.push(seg[1]);}else tail=null;}else tail=null;prev=Number.isFinite(y)?{x,y}:null;}}
 return out;
}
// Composite adaptive Simpson, signed and absolute channels. No representative value
// is returned when finite continuity, convergence or domain coverage cannot be shown.
function qgIntegral(d,{from,to}){
 const l=Math.min(from,to),r=Math.max(from,to),parts=qgParts(d),bad=reason=>({ok:false,reason});
 if(l===r)return Number.isFinite(qgAt(d,l))?{ok:true,signed:0,area:0}:bad('точка вне области определения');
 let covered=l,signed=0,area=0,budget=18000;
 for(const p of parts){const u=Math.max(l,p.l),v=Math.min(r,p.r);if(v<=u)continue;
 if(u>covered)return bad('промежуток выходит за область определения');covered=v;
 const val=x=>qgValue(p.t,x);
 function cell(a,b,fa,fm,fb,depth,tol){
  if(--budget<=0)return null;const m=(a+b)/2,fl=val((a+m)/2),fr=val((m+b)/2);
  if(![fa,fm,fb,fl,fr].every(Number.isFinite))return null;
  const span=b-a,rr=qgRange(p.t,a,b),weights=(a,b,c)=>(a+4*b+c)/6,
   sum=(abs)=>{const F=abs?Math.abs:(v=>v);const coarse=span*weights(F(fa),F(fm),F(fb)),
    fine=span*(weights(F(fa),F(fl),F(fm))+weights(F(fm),F(fr),F(fb)))/2;return [fine+(fine-coarse)/15,Math.abs(fine-coarse)/15];};
  const S=sum(false),A=sum(true),vs=[fa,fl,fm,fr,fb],vr=Math.max(...vs)-Math.min(...vs);
  const alias=rr&&vr<1e-10&&rr[1]-rr[0]>1e-6&&rr[1]-rr[0]>1e5*(1+Math.abs(fm))*Number.EPSILON;
  if(rr&&(!alias||depth>5)&&Math.max(S[1],A[1])<=tol+1e-8*Math.abs(A[0]))return [S[0],Math.max(0,A[0])];
  if(depth>=15)return null;const s=cell(a,m,fa,fl,fm,depth+1,tol/2),t=s&&cell(m,b,fm,fr,fb,depth+1,tol/2);return s&&t?[s[0]+t[0],s[1]+t[1]]:null;
 }
 for(let i=0;i<32;i++){const a=u+(v-u)*i/32,b=i===31?v:u+(v-u)*(i+1)/32,m=(a+b)/2,S=cell(a,b,val(a),val(m),val(b),0,1e-8/32);
 if(!S)return bad('разрыв, неопределённое значение или сходимость не подтверждена');signed+=S[0];area+=S[1];}
 }
 return covered===r&&Number.isFinite(signed)&&Number.isFinite(area)?{ok:true,signed:from<=to?signed:-signed,area}:bad('промежуток выходит за область определения');
}
function qgAreaPaths(d,g,interval){
 const out=[],clamp=y=>Math.max(g.ymin,Math.min(g.ymax,y)),base=clamp(0);
 for(const p of qgParts(d)){const l=Math.max(g.xmin,p.l,Math.min(interval.from,interval.to)),r=Math.min(g.xmax,p.r,Math.max(interval.from,interval.to));if(r<=l)continue;
 const band=[];for(let j=0;j<=240;j++){const x=j===240?r:l+(r-l)*j/240,y=qgValue(p.t,x);if(!Number.isFinite(y))return [];band.push({x,y:clamp(y)});}
 out.push([{x:l,y:base},...band,{x:r,y:base}]);}return out;
}
function qgProExpr(expr,a,from,to,lab=null){
 if(typeof expr!=='string'||!expr.trim()||expr.length>290)throw Error('Ожидалась непустая формула не длиннее 290 знаков');
 expr=expr.trim().replace(/^y\s*=\s*/i,'');
 const params=lab?{a,b:lab.params?.b?.value??1,c:lab.params?.c?.value??0,d:lab.params?.d?.value??0}:undefined;
 const opt={var:'x',a,params};let v;
 if(lab&&/^\s*r\s*\(t\)\s*=/i.test(expr)){
  if(from==null||to==null)throw Error('Полярная кривая: r(t)=…; t от; t до');
  const rt=qgCompile(expr.slice(expr.indexOf('=')+1),{var:'t',a,params});
  return {type:'param',polar:true,tx:['*',rt,['cos',['x']]],ty:['*',rt,['sin',['x']]],from,to};
 }
 if(lab&&(expr.match(/\?/g)||[]).length>1)return qgLabPiece(expr,opt,from,to);
 if(expr.includes('|')){
  const p=expr.split('|');if(p.length!==2||from==null||to==null)throw Error('Параметрическая кривая: X(t) | Y(t); t от; t до');
  return {type:'param',tx:qgCompile(p[0],{var:'t',a,params}),ty:qgCompile(p[1],{var:'t',a,params}),from,to};
 }
 if(expr.includes('?')){
  v=/^\s*x\s*(<=|>=|<|>|≤|≥)\s*([abcd]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*\?([^?:]+):([^?:]+)$/i.exec(expr);
  if(!v)throw Error('Две ветви: x < 0 ? -1 : 1 (можно использовать a вместо 0)');
  const k=qgBoundary(v[2],opt),ls=v[1][0]==='<'||v[1]==='≤',incl=v[1].length===2||'≤≥'.includes(v[1]),lt=qgCompile(ls?v[3]:v[4],opt),rt=qgCompile(ls?v[4]:v[3],opt);
  const closedLeft=ls?incl:!incl;
  return {type:'piece',k,closedLeft,from,to,lt,rt};
 }
 return {type:'cart',t:qgCompile(expr,opt),from,to};
}
function qgProValidate(raw){
 if(raw?.v!==1||raw.pro?.v!==1||!Array.isArray(raw.functions)||raw.functions.length<1||raw.functions.length>4)throw Error('Лаборатория: от 1 до 4 кривых');
 const p=raw.pro,lo=qgNum(p.min??-4,'минимум a'),hi=qgNum(p.max??4,'максимум a'),a=qgNum(p.a??1,'параметр a');
 if(!(lo<hi&&a>=lo&&a<=hi))throw Error('Параметр a должен лежать между минимумом и максимумом');
 const lab=p.lab==null?null:qgLabValidate(p.lab);
 const fs=raw.functions.map((f,i)=>{
  if(typeof f?.expr!=='string')throw Error('Неверная формула');const r={expr:f.expr.trim()};if(f.from!=null)r.from=qgNum(f.from,'от');if(f.to!=null)r.to=qgNum(f.to,'до');if(r.from!=null&&r.to!=null&&r.to<=r.from)throw Error('Верхняя граница должна быть больше нижней');
  try{qgProExpr(r.expr,a,r.from,r.to,lab);}catch(e){throw Error('Кривая '+(i+1)+': '+e.message);}
  if(f.color!=null){if(!/^#[a-f\d]{6}$/i.test(f.color))throw Error('Цвет: #RRGGBB');r.color=f.color.toLowerCase();}
  if(f.label!=null){if(typeof f.label!=='string'||f.label.length>28||/[\u0000-\u001f]/.test(f.label))throw Error('Подпись: до 28 знаков');if(f.label.trim())r.label=f.label.trim();}
  if(f.dash===true)r.dash=true;return r;
 });
 const pro={v:1,a,min:lo,max:hi,legend:p.legend===true,extrema:p.extrema===true,asymptotes:p.asymptotes===true,table:p.table===true};
 if(lab)pro.lab=lab;
 if(lab?.integral&&/^\s*r\s*\(t\)\s*=|\|/i.test(fs[0].expr))throw Error('Интеграл доступен для первой функции y(x)');
 if(p.shade!=null){
  if(fs.length<2||fs.slice(0,2).some(f=>/^\s*r\s*\(t\)\s*=|\|/i.test(f.expr)))throw Error('Для области нужны две функции y(x)');
  const from=qgNum(p.shade.from,'область от'),to=qgNum(p.shade.to,'область до');if(to<=from)throw Error('Проверь границы закраски');pro.shade={from,to};
 }
 const out={v:1,functions:fs,zeros:raw.zeros===true,crossings:raw.crossings===true,tangent:raw.tangent===true};if(raw.x!=null)out.x=qgNum(raw.x,'аргумент');out.pro=pro;return out;
}
function qgParts(d){
 if(d.type==='multi')return d.parts;
 if(d.type==='cart')return [{t:d.t,l:d.from??-Infinity,r:d.to??Infinity,ol:false,or:false}];
 if(d.type==='param')return [];
 const l=d.from??-Infinity,r=d.to??Infinity;
 return [{t:d.lt,l,r:Math.min(r,d.k),ol:false,or:r>=d.k&&!d.closedLeft},{t:d.rt,l:Math.max(l,d.k),r,ol:l<=d.k&&d.closedLeft,or:false}].filter(p=>p.r>p.l||p.r===p.l&&!p.ol&&!p.or);
}
function qgInPart(p,x){return (x>p.l||!p.ol&&x===p.l)&&(x<p.r||!p.or&&x===p.r);}
function qgAt(d,x){const part=qgParts(d).find(p=>qgInPart(p,x));return part?qgValue(part.t,x):NaN;}
function qgClip(g,p,q){
 let l=0,h=1;const dx=q.x-p.x,dy=q.y-p.y;
 for(const [delta,w] of [[-dx,p.x-g.xmin],[dx,g.xmax-p.x],[-dy,p.y-g.ymin],[dy,g.ymax-p.y]]){
  if(delta===0){if(w<0)return null;continue;}const u=w/delta;if(delta<0)l=Math.max(l,u);else h=Math.min(h,u);if(l>h)return null;
 }
 if(h<=l)return null;const f=u=>u===0?p:u===1?q:{x:p.x+u*dx,y:p.y+u*dy};return [f(l),f(h)];
}
function qgParamCurve(d,g){
 const out=[];let tail=null;const pt=t=>({x:qgValue(d.tx,t),y:qgValue(d.ty,t)});
 function cell(l,r,p,q,dep){
  const m=(l+r)/2,u=pt(m),rx=qgRange(d.tx,l,r),ry=qgRange(d.ty,l,r);
  if(rx&&ry&&(rx[1]<g.xmin||rx[0]>g.xmax||ry[1]<g.ymin||ry[0]>g.ymax)){tail=null;return;}
  if(!rx||!ry||![p.x,p.y,q.x,q.y,u.x,u.y].every(Number.isFinite)||Math.hypot((u.x-(p.x+q.x)/2)/(g.xmax-g.xmin),(u.y-(p.y+q.y)/2)/(g.ymax-g.ymin))>.001){
   if(dep<4){cell(l,m,p,u,dep+1);cell(m,r,u,q,dep+1);}else tail=null;return;
  }
  const clipped=qgClip(g,p,q);if(!clipped){tail=null;return;}const [v,w]=clipped;
  if(!tail||tail.at(-1).x!==v.x||tail.at(-1).y!==v.y){tail=[v];out.push(tail);}tail.push(w);
 }
 let l=d.from,p=pt(l);for(let n=1;n<=256;n++){const r=n===256?d.to:d.from+(d.to-d.from)*n/256,q=pt(r);cell(l,r,p,q,0);l=r;p=q;}return out;
}
function qgExtrema(t,l,r){
 if(!(l<r))return [];const n=160,res=[],step=(r-l)/n;
 for(let j=1;j<n;j++){let lo=l+(j-1)*step,hi=l+(j+1)*step;const x=l+j*step, vals=[lo,x,hi].map(z=>qgValue(t,z)),[a,b,c]=vals;
  if(!vals.every(Number.isFinite)||!qgRange(t,lo,hi))continue;const dir=b<a&&b<c?1:b>a&&b>c?-1:0;if(!dir)continue;
  for(let k=0;k<42;k++){const a=(2*lo+hi)/3,b=(lo+2*hi)/3;if(dir*qgValue(t,a)<dir*qgValue(t,b))hi=b;else lo=a;}const p=(lo+hi)/2,y=qgValue(t,p);
  if(Number.isFinite(y))res.push({x:p,y,kind:dir===1?'min':'max'});
 }return res;
}
// Only exact syntactic rational models P(x)/(m*x+n), P degree <=2; no guessing a pole from a jump.
function qgPolynomial(t){
 const [op,u,v]=t;if(op==='num')return [u];if(op==='x')return [0,1];const p=qgPolynomial(u);if(!p)return null;
 if(op==='neg')return p.map(n=>-n);if(!['+','-','*','^'].includes(op))return null;
 const q=qgPolynomial(v);if(!q)return null;let a;
 if(op==='^'){if(q.length!==1||!Number.isInteger(q[0])||q[0]<1||q[0]>2)return null;if(q[0]===1)return p;if(p.length>2)return null;a=p.length===1?[p[0]*p[0]]:[p[0]*p[0],2*p[0]*p[1],p[1]*p[1]];}
 else if(op==='*'){a=Array(p.length+q.length-1).fill(0);for(let i=0;i<p.length;i++)for(let j=0;j<q.length;j++)a[i+j]+=p[i]*q[j];}
 else a=Array.from({length:Math.max(p.length,q.length)},(_,i)=>(p[i]??0)+(op==='+'?1:-1)*(q[i]??0));
 while(a.length>1&&a.at(-1)===0)a.pop();return a.length<=3&&a.every(Number.isFinite)?a:null;
}
// Resolve constant, linear and quadratic expressions (also f−g) without a grid.
// The q formula keeps the small root when |b| dominates the discriminant.
function qgProRoots(tree,l,r){
 if(!(l<=r))return [];const poly=qgPolynomial(tree);
 if(!poly)return l===r?(qgValue(tree,l)===0?[l]:[]):qgRoots(tree,l,r);
 const scale=Math.max(...poly.map(Math.abs));if(scale===0||!Number.isFinite(scale))return [];
 const [c=0,b=0,a=0]=poly.map(x=>x/scale);let candidates=[];
 if(a===0){if(b!==0)candidates=[-c/b];}else{const disc=b*b-4*a*c;if(disc===0)candidates=[-b/(2*a)];
  else if(disc>0){const z=-.5*(b+(b<0?-1:1)*Math.sqrt(disc));candidates=[z/a,c/z];}}
 // For exactly representable coefficients, a tangent root can disappear from the
 // scaled discriminant. Retry the original discriminant when finite and exact zero.
 if(a!==0&&poly.length===3&&Number.isFinite(poly[1]*poly[1])&&poly[1]*poly[1]>0&&poly[1]*poly[1]===4*poly[2]*poly[0])candidates=[-poly[1]/(2*poly[2])];
 return [...new Set(candidates.filter(x=>Number.isFinite(x)&&x>=l&&x<=r).map(x=>Object.is(x,-0)?0:x))].sort((a,b)=>a-b);
}

function qgAsym(d){
 if(d.type!=='cart'||d.t[0]!=='/')return [];
 const p=qgPolynomial(d.t[1]),q=qgPolynomial(d.t[2]);if(!p||!q||q.length!==2)return [];
 const [n,m]=q,k=-n/m,b2=p[2]||0,b1=p[1]||0,b0=p[0]||0,remainder=(b2*k+b1)*k+b0,scale=Math.abs(b2*k*k)+Math.abs(b1*k)+Math.abs(b0);
 const out=[];if(k>=(d.from??-Infinity)&&k<=(d.to??Infinity)&&Math.abs(remainder)>16*Number.EPSILON*scale)out.push({kind:'vertical',x:k});
 if((d.from==null||d.to==null)&&Math.abs(remainder)>16*Number.EPSILON*scale){const slope=b2/m,intercept=(b1-slope*n)/m;out.push({kind:slope===0?'horizontal':'oblique',m:slope,b:intercept});}return out;
}
function qgProAnalyze(s,g){
 const ds=s.functions.map(f=>qgProExpr(f.expr,s.pro.a,f.from,f.to,s.pro.lab)),roots=[],cross=[],probes=[],limits=[],extrema=[],asymptotes=[];
 const curves=ds.map((d,i)=>{
  if(d.type==='param')return qgParamCurve(d,g);
  const parts=qgParts(d),segs=[];
  for(const p of parts){
   const l=Math.max(g.xmin,p.l),r=Math.min(g.xmax,p.r);segs.push(...qgCurve(p.t,g,p.l,p.r));if(r<l)continue;
   if(s.zeros){const rs=l===r&&qgValue(p.t,l)===0?[l]:qgProRoots(p.t,l,r);for(const x of rs)if(qgInPart(p,x))roots.push({i,x,y:0});}
   if(s.pro.extrema)for(const e of qgExtrema(p.t,l,r))extrema.push({...e,i});
   if(s.x!=null&&qgInPart(p,s.x)){const y=qgValue(p.t,s.x);if(Number.isFinite(y))probes.push({i,x:s.x,y,m:(s.tangent||s.pro.lab?.normal)?qgDerivative(p.t,s.x,p.l,p.r):null});}
   if(s.crossings)for(let j=0;j<i;j++)for(const q of qgParts(ds[j])){
    const a=Math.max(l,q.l),b=Math.min(r,q.r),diff=['-',p.t,q.t];if(b<a)continue;
    const rs=a===b&&qgValue(diff,a)===0?[a]:qgProRoots(diff,a,b);for(const x of rs){const y=qgValue(p.t,x);if(Number.isFinite(y)&&qgInPart(p,x)&&qgInPart(q,x))cross.push({i,j,x,y});}
   }
  }
  if(d.type==='multi')for(const p of d.parts){for(const [x,open] of [[p.l,p.ol],[p.r,p.or]])if(d.breaks.includes(x)){const y=qgValue(p.t,x);if(Number.isFinite(y))limits.push({i,x,y,closed:!open});}}
  if(d.type==='piece'&&d.k>=(d.from??-Infinity)&&d.k<=(d.to??Infinity)){
   const ly=qgValue(d.lt,d.k),ry=qgValue(d.rt,d.k),l=d.from??-Infinity,r=d.to??Infinity;
   if(Number.isFinite(ly)&&(d.k>l||d.closedLeft))limits.push({i,x:d.k,y:ly,closed:d.closedLeft});
   if(Number.isFinite(ry)&&(d.k<r||!d.closedLeft))limits.push({i,x:d.k,y:ry,closed:!d.closedLeft});
  }
  if(s.pro.asymptotes)for(const line of qgAsym(d))asymptotes.push({...line,i});
  return segs;
 });
 const table=s.pro.table?Array.from({length:7},(_,i)=>{const x=g.xmin+(g.xmax-g.xmin)*i/6;return {x,values:ds.map(d=>d.type==='param'?null:qgAt(d,x))};}):[];
 const base={curves,roots,cross,probes,extrema,asymptotes,limits,table,ds};
 if(s.pro.lab){if(s.pro.lab.integral)base.integral=qgIntegral(ds[0],s.pro.lab.integral);if(s.pro.lab.derivative)base.derivatives=ds.map(d=>qgDerivativeCurve(d,g));}return base;
}

function qgProSVG(g,b){
 const s=qgProValidate(g.study),a=qgProAnalyze(s,g),ps=[],n=x=>Number(x.toFixed(3)),px=x=>n(b.left+(x-g.xmin)/(g.xmax-g.xmin)*(b.right-b.left)),py=y=>n(b.bottom-(y-g.ymin)/(g.ymax-g.ymin)*(b.bottom-b.top)),
 col=i=>s.functions[i].color||QG_PRO_COLORS[i],inside=p=>p.x>=g.xmin&&p.x<=g.xmax&&p.y>=g.ymin&&p.y<=g.ymax,lon=p=>px(p.x)+' '+py(p.y);
 const path=(segs,attr,colour,width=2.4)=>{const d=segs.filter(q=>q.length>1).map(q=>'M'+q.map(lon).join('L')).join('');if(d)ps.push('<path '+attr+' d="'+d+'" stroke="'+colour+'" stroke-width="'+width+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');};
 if(s.pro.shade){
  const u=qgParts(a.ds[0]),v=qgParts(a.ds[1]),polys=[];
  for(const p of u)for(const q of v){const l=Math.max(g.xmin,p.l,q.l,s.pro.shade.from),r=Math.min(g.xmax,p.r,q.r,s.pro.shade.to);if(r<=l)continue;
   let top=[],bot=[];const flush=()=>{if(top.length>1){polys.push('M'+top.concat(bot.reverse()).map(lon).join('L')+'Z');}top=[];bot=[];};
   const pair=x=>{const f=qgValue(p.t,x),h=qgValue(q.t,x);return Number.isFinite(f)&&Number.isFinite(h)?[Math.min(g.ymax,Math.max(f,h)),Math.max(g.ymin,Math.min(f,h))]:null;};
   let x=l,f=pair(l);
   for(let j=1;j<=256;j++){const z=j===256?r:l+(r-l)*j/256,k=pair(z);
    if(f&&k&&f[0]>=f[1]&&k[0]>=k[1]&&qgRange(p.t,x,z)&&qgRange(q.t,x,z)){
     if(!top.length){top.push({x,y:f[0]});bot.push({x,y:f[1]});}
     top.push({x:z,y:k[0]});bot.push({x:z,y:k[1]});
    }else flush();x=z;f=k;
   }flush();
  }if(polys.length)ps.push('<path data-qg-shade="" d="'+polys.join('')+'" fill="'+col(0)+'" fill-opacity="0.13" stroke="none"/>');
 }
 for(const as of a.asymptotes){let seg=[];if(as.kind==='vertical'&&as.x>=g.xmin&&as.x<=g.xmax)seg=[[{x:as.x,y:g.ymin},{x:as.x,y:g.ymax}]];else if(as.kind!=='vertical'){
  const c=qgClip(g,{x:g.xmin,y:as.m*g.xmin+as.b},{x:g.xmax,y:as.m*g.xmax+as.b});if(c)seg=[c];}
  path(seg,'data-qg-asymptote="'+as.kind+'" stroke-dasharray="3 4"',col(as.i),1.25);
 }
 if(a.integral?.ok){
  const polygons=qgAreaPaths(a.ds[0],g,s.pro.lab.integral).map(loop=>'M'+loop.map(lon).join('L')+'Z');
  if(polygons.length)ps.push('<path data-qg-integral-area="" d="'+polygons.join('')+'" fill="'+col(0)+'" fill-opacity="0.19" stroke="none"/>');
 }
 if(s.pro.lab?.point)for(const p of a.probes)if(inside(p))ps.push('<circle data-qg-drag-halo="" cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="7" stroke="'+col(p.i)+'" fill="none" stroke-opacity=".5" stroke-width="1.1"/>');
 if(a.derivatives)a.derivatives.forEach((v,i)=>path(v,'data-qg-derivative="'+i+'" stroke-dasharray="3 3"',col(i),1.8));
 if(s.pro.lab?.normal)for(const p of a.probes)if(Number.isFinite(p.m)){
  const line=Math.abs(p.m)<1e-12?(p.x>=g.xmin&&p.x<=g.xmax?[{x:p.x,y:g.ymin},{x:p.x,y:g.ymax}]:null):qgClip(g,{x:g.xmin,y:p.y-(g.xmin-p.x)/p.m},{x:g.xmax,y:p.y-(g.xmax-p.x)/p.m});
  if(line)path([line],'data-qg-normal="'+p.i+'" stroke-dasharray="8 3 2 3"',col(p.i),1.5);
 }
 a.curves.forEach((v,i)=>path(v,'data-qg-function="'+i+'"'+(s.functions[i].dash?' stroke-dasharray="8 4"':''),col(i)));
 for(const p of a.probes)if(s.tangent&&Number.isFinite(p.m)){const q=qgClip(g,{x:g.xmin,y:p.y+p.m*(g.xmin-p.x)},{x:g.xmax,y:p.y+p.m*(g.xmax-p.x)});if(q)path([q],'data-qg-tangent="'+p.i+'" stroke-dasharray="6 4"',col(p.i),1.5);}
 for(const [role,pts] of [['zero',a.roots],['intersection',a.cross],['sample',a.probes],['extremum',a.extrema],['endpoint',a.limits.slice().sort((x,y)=>Number(x.closed)-Number(y.closed))]])for(const p of pts)if(inside(p)){
  ps.push('<circle data-qg-mark="'+role+'" cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="'+(role==='endpoint'?3.4:3)+'" fill="'+(role==='sample'||p.closed?col(p.i):'#ffffff')+'" stroke="'+col(p.i)+'" stroke-width="1.7"/>');
 }
 if(s.pro.lab?.point)for(const p of a.probes)if(inside(p))ps.push('<circle data-qg-drag="" cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="10" fill="transparent" cursor="ew-resize"><title>Перетащите точку вдоль графика</title></circle>');
 if(s.pro.legend){const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  s.functions.forEach((f,i)=>{const x=38+(i%2)*241,y=292+Math.floor(i/2)*15,name=f.label||f.expr;
   ps.push('<g data-qg-legend="'+i+'"><path d="M'+x+' '+(y-3)+'h18" stroke="'+col(i)+'" stroke-width="2.4"'+(f.dash?' stroke-dasharray="5 3"':'')+'/><text x="'+(x+24)+'" y="'+y+'" font-size="11.5" font-family="Arial,sans-serif" fill="#263846">'+esc(name.length>27?name.slice(0,25)+'…':name)+'</text></g>');
  });
 }
 return '<g data-qg-study="pro" data-qg-b="'+[b.left,b.right,b.top,b.bottom].join(' ')+'">'+ps.join('')+'</g>';
}
// Classroom examples are the same editable study schema used by Bank, Studio, and export.
const QG03_BASE={v:1,a:1,min:-3,max:3,legend:true};
const QG03_LAB={v:1,params:{}};
const QG03_SINE={v:1,params:{b:{min:.25,max:3,value:1},c:{min:-3.15,max:3.15,value:0},d:{min:-3,max:3,value:0}},animation:{target:'c',seconds:8},point:true};
const QG_PRESETS={
 sine03:{label:'Волна',x:0,pro:{...QG03_BASE,lab:QG03_SINE},functions:[{expr:'a*sin(bx+c)+d',label:'Синусоида'}]},
 tangent03:{label:'Касание',x:1,tangent:true,pro:{...QG03_BASE,lab:{...QG03_LAB,normal:true,derivative:true,point:true}},functions:[{expr:'x^2/2',label:'Точка касания'}]},
 area03:{label:'Интеграл',pro:{...QG03_BASE,lab:{...QG03_LAB,integral:{from:-2,to:2}}},functions:[{expr:'x',label:'Площадь и интеграл'}]},
 polar03:{label:'Роза',pro:{...QG03_BASE,lab:QG03_LAB},functions:[{expr:'r(t)=3*cos(3t)',from:0,to:3.141592653589793,label:'Полярная роза'}]},
 family:{label:'Парабола',x:1,zeros:true,tangent:true,pro:{v:1,min:-3,max:3,a:1,legend:true,extrema:true},functions:[{expr:'a*x^2-1',label:'y = ax² − 1'}]},
 step:{label:'Скачок',x:0,pro:{v:1,min:-2,max:2,a:0,legend:true,table:true},functions:[{expr:'x < a ? -1 : 1',label:'Переключение при x = a'}]},
 orbit:{label:'Эллипс',pro:{v:1,min:.5,max:3,a:2,legend:true},functions:[{expr:'a*cos(t) | sin(t)',from:0,to:6.28318530718,label:'x = a cos t,  y = sin t'}]}
};
function qgLabControls(num,check){
 const slider=(k,l)=>'<input data-qg-'+k+' type="range" min="-4" max="4" step="any" aria-label="'+l+'" style="width:100%;margin:0">';
 return '<section aria-label="Лаборатория графика" style="border-top:1px solid #c7d3d8;display:grid;gap:6px;padding-top:5px">'+
 ['b','c','d'].map(k=>'<div data-qg-'+k+'-row hidden><label>'+k+' = '+num(k+'-value')+'</label>'+slider(k+'-slider','Изменить параметр '+k)+'<details><summary>Диапазон '+k+'</summary><label>От '+num(k+'-min')+'</label><label>До '+num(k+'-max')+'</label></details></div>').join('')+
 check('point','Подвижная точка на y(x)')+slider('point-slider','Переместить точку по графику')+
 check('derivative','Показать график первой производной (численно)')+check('normal','Нормаль в отмеченной точке')+
 check('integral','Интеграл и площадь между f₁(x) и осью x')+
 '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px"><label>От '+num('int-from')+'</label><label>До '+num('int-to')+'</label></div>'+
 '<div style="display:flex;flex-wrap:wrap;gap:4px"><label>Анимировать <select data-qg-motion aria-label="Анимируемая величина">'+['a','b','c','d','x'].map(k=>'<option>'+k+'</option>').join('')+'</select></label>'+
 '<label>Цикл, с <input data-qg-seconds type="number" step=".5" min="1" max="60" style="width:54px"></label><button data-qg-play data-qo-command="tool" type="button" aria-label="Воспроизвести анимацию">▶ Пуск</button></div></section>';
}
function qgPanelHTML(){
 const input=(k,t,props='')=>'<input data-qg-'+k+' type="'+t+'" '+props+'>',check=(k,l)=>'<label class="qo-choice"><input data-qg-'+k+' type="checkbox"><span>'+l+'</span></label>',sn='type="number" step="any"',num=(k)=>input(k,'number','step="any"');
 const adv='<details data-qg-options><summary>Параметры, движение и анализ</summary><div style="display:grid;gap:6px;padding:5px 0">'+
 '<label>a = '+num('a')+'</label>'+input('slider','range','min="-4" max="4" step="any" value="1" aria-label="Изменить параметр a" style="width:100%"')+'<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px"><label>От '+num('amin')+'</label><label>До '+num('amax')+'</label></div>'+
 qgLabControls(num,check)+check('legend','Легенда под графиком')+'<details><summary>Цвет и подписи кривых</summary>'+QG_PRO_COLORS.map((c,i)=>'<div style="display:grid;grid-template-columns:32px 1fr;gap:4px;border-top:1px solid #c7d3d8;padding:4px 0">'+input('color'+i,'color','value="'+c+'" aria-label="Цвет кривой '+(i+1)+'" style="width:31px;height:26px;padding:0"')+input('label'+i,'text','maxlength="28" placeholder="Кривая '+(i+1)+'" aria-label="Подпись кривой '+(i+1)+'"')+'<div style="grid-column:span 2">'+check('dash'+i,'Пунктир '+(i+1))+'</div></div>').join('')+'</details>'+
 check('extrema','Внутренние экстремумы (численно)')+check('asymptotes','Асимптоты P₂(x)/(mx + n)')+check('table','Таблица: семь значений x')+check('shade','Область между кривыми 1 и 2')+
 '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px"><label>Область от '+num('sfrom')+'</label><label>До '+num('sto')+'</label></div></div></details>';
 return '<details class="qw-inspector-section qw-tool-group" data-qg-panel><summary>Исследование функций</summary><div style="display:grid;gap:6px;padding:6px;min-width:0">'+
 '<label>Формулы (до 4, по одной в строке)<textarea data-qg-input rows="3" maxlength="1300" spellcheck="false" style="width:100%;box-sizing:border-box" placeholder="a*x^2-1&#10;sin(x); -3; 3"></textarea></label><button type="button" class="di-command di-command--primary" data-qo-command="primary" data-qg-build>Построить</button>'+
 '<div style="display:flex;gap:3px;flex-wrap:wrap" aria-label="Загрузить пример">'+Object.entries(QG_PRESETS).map(([k,v])=>'<button type="button" data-qo-command="command" data-qg-preset="'+k+'" title="Загрузить пример: '+v.label+'">'+v.label+'</button>').join('')+'</div>'+
 '<details><summary>Как вводить формулы</summary><small>y(x): 2x² − 1. Диапазон: sin(x); -3; 3. Две ветви: x &lt; a ? -1 : 1. Кривая: cos(t) | sin(t); 0; 6.283185. Лаборатория: a*sin(bx+c)+d; полярная r(t)=2*cos(3t); 0; 3.14159. Несколько ветвей: x &lt; -1 ? -1 : x &lt; 1 ? x : 1. Углы в радианах. Десятичный знак — точка.</small></details>'+
 '<label>Аргумент точки '+input('x','number','step="any" placeholder="Не задан"')+'</label>'+check('zeros','Отметить найденные нули')+check('crossings','Пересечения функций')+check('tangent','Касательные в точке')+adv+
 '<small>Анализ y(x) на видимом интервале. Численный поиск не гарантирует полноту. Для параметрических кривых выполняется только построение.</small><output data-qg-info role="status" style="white-space:pre-line;overflow-wrap:anywhere"></output></div></details>';
}

function qgBindPanel(d,g,commit){
 const host=d.querySelector('[data-qg-panel]');if(!host)return;
 const e=k=>host.querySelector('[data-qg-'+k+']'),info=e('info'),txt=e('input'),key=JSON.stringify(g.study||null),opts=e('options');
 const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(6)).toString().replace('.',','):'—';
 function used(k){return (txt.value.toLowerCase().match(/[a-z][a-z0-9]*/g)||[]).some(t=>t===k||t===k+'x'||t===k+'t');}
 function ranges(){
  for(const k of ['b','c','d']){e(k+'-row').hidden=!used(k);const rr=e(k+'-slider');rr.min=e(k+'-min').value;rr.max=e(k+'-max').value;rr.value=e(k+'-value').value;}
  const rr=e('point-slider');rr.hidden=!e('point').checked;rr.min=g.xmin;rr.max=g.xmax;rr.value=e('x').value||0;
 }
 function fill(s){
  txt.value=(s?.functions||[]).map(f=>f.expr+((f.from!=null||f.to!=null)?'; '+(f.from??'')+'; '+(f.to??''):'')).join('\n');e('x').value=s?.x??'';
  for(const k of ['zeros','crossings','tangent'])e(k).checked=s?.[k]===true;
  const p=s?.pro||{};for(const k of ['legend','extrema','asymptotes','table'])e(k).checked=p[k]===true;
  const lab=p.lab||{};for(const k of ['b','c','d']){const par=lab.params?.[k]||{min:-4,max:4,value:k==='b'?1:0};e(k+'-value').value=par.value;e(k+'-min').value=par.min;e(k+'-max').value=par.max;}
  for(const k of ['point','normal','derivative'])e(k).checked=!!lab[k];e('integral').checked=!!lab.integral;e('int-from').value=lab.integral?.from??-1;e('int-to').value=lab.integral?.to??1;e('motion').value=lab.animation?.target||'a';e('seconds').value=lab.animation?.seconds||8;ranges();
  e('a').value=p.a??1;e('amin').value=p.min??-4;e('amax').value=p.max??4;
  const slider=e('slider');slider.min=e('amin').value;slider.max=e('amax').value;slider.step='any';slider.value=e('a').value;
  e('shade').checked=!!p.shade;e('sfrom').value=p.shade?.from??Math.max(g.xmin,-2);e('sto').value=p.shade?.to??Math.min(g.xmax,2);
  for(let i=0;i<4;i++){const f=s?.functions?.[i];e('color'+i).value=f?.color||QG_PRO_COLORS[i];e('label'+i).value=f?.label||'';e('dash'+i).checked=!!f?.dash;}
 }
 function description(s){
  if(!s){info.textContent='';return;}const a=qgAnalyze(s,g),lines=[];
  s.functions.forEach((f,i)=>{
   const n='f'+(i+1),param=f.expr.includes('|')||/^\s*r\s*\(t\)\s*=/i.test(f.expr);lines.push(param?n+': '+f.expr:n+'(x) = '+f.expr);if(param)return;
   if(s.zeros){const ps=a.roots.filter(p=>p.i===i);lines.push(n+': нули ≈ '+(ps.slice(0,8).map(p=>fmt(p.x)).join('; ')||'изолированные нули не найдены')+(ps.length>8?' …':''));}
   if(s.x!=null){const p=a.probes.find(p=>p.i===i);lines.push(n+'('+fmt(s.x)+') ≈ '+(p?fmt(p.y):'не определено'));if(s.tangent)lines.push('Наклон: '+(p&&Number.isFinite(p.m)?'≈ '+fmt(p.m):'двусторонняя производная не подтверждена'));}
   if(s.pro?.lab?.normal&&s.x!=null){const v=a.probes.find(p=>p.i===i);lines.push('Нормаль: '+(!Number.isFinite(v?.m)?'не определялась':Math.abs(v.m)<1e-12?'x = '+fmt(v.x):'наклон ≈ '+fmt(-1/v.m)));}
   if(s.pro?.extrema){const es=a.extrema.filter(p=>p.i===i).slice(0,6);lines.push('Экстремумы: '+(es.map(p=>p.kind+' ('+fmt(p.x)+'; '+fmt(p.y)+')').join(', ')||'не найдены'));}
   if(s.pro?.asymptotes){const ps=a.asymptotes.filter(p=>p.i===i);lines.push('Асимптоты: '+(ps.map(p=>p.kind==='vertical'?'x = '+fmt(p.x):p.m===0?'y = '+fmt(p.b):'y = '+fmt(p.m)+'x '+(p.b<0?'−':'+')+' '+fmt(Math.abs(p.b))).join('; ')||'не определялись для этой формы либо отсутствуют'));}
  });if(s.crossings)lines.push('Пересечения: '+(a.cross.slice(0,8).map(p=>'f'+(p.j+1)+'/f'+(p.i+1)+': ('+fmt(p.x)+'; '+fmt(p.y)+')').join(', ')||'изолированные точки не найдены')+(a.cross.length>8?' …':''));
  if(s.pro?.table){lines.push(['x',...s.functions.map((_,i)=>'f'+(i+1))].join('   |   '));for(const row of a.table)lines.push([fmt(row.x),...row.values.map(fmt)].join('   |   '));}
  if(a.integral)lines.push(a.integral.ok?'Определённый интеграл ≈ '+fmt(a.integral.signed)+'; геометрическая площадь ≈ '+fmt(a.integral.area):'Интеграл не определялся: '+a.integral.reason);if(a.derivatives)lines.push('Пунктирная линия: численная производная там, где подтверждена двусторонняя касательная.');
  info.textContent=lines.join('\n');
 }
 function read(){
  const rows=txt.value.trim()?txt.value.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[];if(!rows.length)return null;
  const num=z=>{if(z==null||!z.trim())return undefined;if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(z.trim()))throw Error('Граница: число с десятичной точкой');return Number(z.trim());};
  const fval=(k)=>{if(e(k).validity.badInput)throw Error('Некорректное число');return e(k).value===''?undefined:e(k).valueAsNumber;};
  const pro={v:1,a:fval('a'),min:fval('amin'),max:fval('amax'),legend:e('legend').checked,extrema:e('extrema').checked,asymptotes:e('asymptotes').checked,table:e('table').checked};if(e('shade').checked)pro.shade={from:fval('sfrom'),to:fval('sto')};
  const params={};for(const k of ['b','c','d'])if(used(k)){params[k]={min:fval(k+'-min'),max:fval(k+'-max'),value:fval(k+'-value')};}
  if(g.study?.pro?.lab||Object.keys(params).length||e('integral').checked||e('point').checked||e('normal').checked||e('derivative').checked||e('motion').value!=='a'||+e('seconds').value!==8||/^\s*r\s*\(t\)\s*=/im.test(txt.value)||rows.some(r=>(r.match(/\?/g)||[]).length>1)){
   const lab={v:1,params};for(const k of ['normal','derivative','point'])if(e(k).checked)lab[k]=true;
   if(e('integral').checked)lab.integral={from:fval('int-from'),to:fval('int-to')};lab.animation={target:e('motion').value,seconds:fval('seconds')};pro.lab=lab;
  }
  if([pro.a,pro.min,pro.max].some(v=>v==null))throw Error('Заполни значение и диапазон a');
  const functions=rows.map((row,i)=>{try{if(i>3)throw Error('не больше четырёх кривых');const a=row.split(';');if(a.length>3)throw Error('не больше двух границ');const expr=a[0].trim(),from=num(a[1]),to=num(a[2]);qgProExpr(expr,pro.a,from,to,pro.lab);
   const r={expr,from,to},c=e('color'+i).value,l=e('label'+i).value.trim();if(c!==QG_PRO_COLORS[i])r.color=c;if(l)r.label=l;if(e('dash'+i).checked)r.dash=true;return r;}catch(err){throw Error('Строка '+(i+1)+': '+err.message);}});
  const s={v:1,functions,x:fval('x')??(pro.lab?.point?Math.max(g.xmin,Math.min(0,g.xmax)):undefined),zeros:e('zeros').checked,crossings:e('crossings').checked,tangent:e('tangent').checked};
  // Legacy-only edits retain the old format if no extension is necessary.
  if(!g.study?.pro&&!pro.lab&&!pro.legend&&!pro.extrema&&!pro.asymptotes&&!pro.table&&!pro.shade&&pro.a===1&&pro.min===-4&&pro.max===4&&functions.every(f=>!f.color&&!f.label&&!f.dash)){try{return qgValidateStudy(s);}catch{}}
  return qgProValidate({...s,pro});
 }
 if(host.dataset.qgKey!==key){fill(g.study);host.dataset.qgKey=key;host.dataset.qgDirty='';host.dataset.qgView='';}
 const view=[g.xmin,g.xmax,g.ymin,g.ymax].join(';');if(!host.dataset.qgDirty&&host.dataset.qgView!==view){host.dataset.qgView=view;description(g.study);}
 const build=()=>{if(!host.dataset.qgDirty)return true;try{const study=read();host.dataset.qgDirty='';if(JSON.stringify(study)!==key)commit(study);else description(study);return true;}catch(err){host.open=true;info.textContent=err.message;txt.focus();return false;}};
 host.qgCommit=build;e('build').onclick=build;
 const sliderMap=new Map([[e('slider'),'a'],[e('point-slider'),'x'],...['b','c','d'].map(k=>[e(k+'-slider'),k])]);
 function stop(){if(host.qgFrame){cancelAnimationFrame(host.qgFrame);host.qgFrame=0;}e('play').textContent='▶ Пуск';e('play').setAttribute('aria-label','Воспроизвести анимацию');}
 function preview(k,val){
  const field=k==='a'||k==='x'?e(k):e(k+'-value');field.value=val;
  const prev=d.querySelector('#qw-visual-stage [data-qg-b]');if(!prev)return;
  try{const s=read(),box=prev.dataset.qgB.split(' ').map(Number);prev.outerHTML=qgProSVG({...g,study:s},{left:box[0],right:box[1],top:box[2],bottom:box[3]});info.textContent=k+' = '+fmt(Number(val));}catch(err){info.textContent=err.message;}
 }
 host.oninput=ev=>{
  stop();host.dataset.qgDirty='1';const k=sliderMap.get(ev.target);
  if(k){preview(k,ev.target.value);return;}ranges();if(ev.target===txt&&['a','b','c','d'].some(used))opts.open=true;info.textContent='Изменения не применены. Нажми «Построить».';
 };
 for(const range of sliderMap.keys())range.onchange=()=>{host.dataset.qgDirty='1';build();};
 host.qgCommit=()=>{stop();return build();};e('build').onclick=host.qgCommit;
 e('play').onclick=()=>{
  if(host.qgFrame){stop();build();return;}
  const k=e('motion').value;if(k!=='a'&&k!=='x'&&!used(k)){info.textContent='Параметр '+k+' не используется в формуле.';return;}
  if(k==='x'){e('point').checked=true;ranges();}
  const range=[...sliderMap].find(([,v])=>v===k)[0],lo=Number(range.min),hi=Number(range.max),secs=e('seconds').valueAsNumber;
  if(!Number.isFinite(secs)||secs<1||secs>60||!(hi>lo)){info.textContent='Проверь диапазон и период (1–60 с).';return;}
  if(!d.querySelector('#qw-visual-stage [data-qg-b]')){info.textContent='Сначала построй график в лаборатории.';return;}
  const ratio=Math.max(0,Math.min(1,(Number(range.value)-lo)/(hi-lo))),phase=Math.acos(1-2*ratio),start=performance.now();let last=-Infinity;
  host.dataset.qgDirty='1';e('play').textContent='■ Стоп';e('play').setAttribute('aria-label','Остановить анимацию');
  const tick=now=>{if(!host.isConnected){host.qgFrame=0;return;}
   if(now-last>=55){const v=lo+(hi-lo)*(.5-.5*Math.cos(phase+(now-start)*Math.PI*2/(1000*secs)));range.value=v;preview(k,Number(v.toPrecision(8)));last=now;}
   host.qgFrame=requestAnimationFrame(tick);};host.qgFrame=requestAnimationFrame(tick);
 };
 const stage=d.querySelector('#qw-visual-stage');if(stage){
  stage.qgUnbindProbe?.();let active=null,origin=null;
  const down=ev=>{if(ev.button!==0||!ev.target.closest?.('[data-qg-drag]'))return;ev.stopImmediatePropagation();ev.preventDefault();stop();active=ev.pointerId;origin=e('x').value;stage.setPointerCapture?.(active);};
  const move=ev=>{if(ev.pointerId!==active)return;ev.stopImmediatePropagation();ev.preventDefault();
   const svg=stage.querySelector('svg'),bounds=stage.querySelector('[data-qg-b]')?.dataset.qgB.split(' ').map(Number),ctm=svg?.getScreenCTM();if(!ctm||!bounds)return;
   const X=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(ctm.inverse()).x,[left,right]=bounds,
    val=Math.max(g.xmin,Math.min(g.xmax,g.xmin+(g.xmax-g.xmin)*(X-left)/(right-left)));host.dataset.qgDirty='1';e('point-slider').value=val;preview('x',Number(val.toPrecision(8)));
  };
  const end=ev=>{if(active!==ev.pointerId)return;ev.stopImmediatePropagation();active=null;if(ev.type==='pointercancel'){preview('x',origin);e('point-slider').value=origin;host.dataset.qgDirty='';}else build();};
  const events=[['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end]];events.forEach(([n,f])=>stage.addEventListener(n,f,true));stage.qgUnbindProbe=()=>events.forEach(([n,f])=>stage.removeEventListener(n,f,true));
 }
 host.querySelectorAll('[data-qg-preset]').forEach(btn=>{btn.onclick=()=>{stop();const p=QG_PRESETS[btn.dataset.qgPreset];fill(qgProValidate({...p,v:1}));opts.open=true;host.dataset.qgDirty='1';build();};});
}
export {qgCompile,qgValue,qgRange,qgValidateStudy,qgCurve,qgAnalyze,qgStudySVG,qgPanelHTML,qgBindPanel};

