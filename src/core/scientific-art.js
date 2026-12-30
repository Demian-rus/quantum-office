/* Scientific Workspace 04. Opt-in export-safe art direction. No HTML/CSS theme
   or browser filters: SVG presentation attributes travel with the actual figure. */
const QS4_ART = Object.freeze({
 academic:{label:'Academic · Учебник',paper:'#fffefb',ink:'#182a3a',secondary:'#465f70',guide:'#657e89',grid:'#dbe3e5',surface:'#eaf0f0',a:'#194a70',b:'#945023',c:'#30735b',d:'#67528a',faces:['#edf2f2','#d7e3e7','#bacbd1'],font:'Georgia, Times New Roman, serif',weight:1,helper:.73,tick:1},
 editorial:{label:'Editorial · Атлас',paper:'#faf4e8',ink:'#33291f',secondary:'#5f574a',guide:'#776854',grid:'#ddd2bf',surface:'#e7dcc6',a:'#15584f',b:'#a33c23',c:'#62518c',d:'#79571d',faces:['#f5e5c7','#dbccaa','#c5b394'],font:'Georgia, Times New Roman, serif',weight:1.28,helper:.62,tick:1},
 blackboard:{label:'Blackboard · Доска',paper:'#122e2b',ink:'#fff7dd',secondary:'#d1e4d7',guide:'#85aaa3',grid:'#34544f',surface:'#28463e',a:'#91e5cd',b:'#ffd18b',c:'#f1a7a5',d:'#d7b6ef',faces:['#304e46','#42645a','#385750'],font:'Trebuchet MS, Arial, sans-serif',weight:1.2,helper:.85,tick:1},
 minimal:{label:'Minimal · Контур',paper:'#ffffff',ink:'#1a2529',secondary:'#42545c',guide:'#66787f',grid:'#e5eaec',surface:'#f4f6f7',a:'#1a383f',b:'#306d74',c:'#76633b',d:'#66577a',faces:['#f7f8f8','#e6eaeb','#dce2e4'],font:'Arial, sans-serif',weight:.97,helper:.68,tick:1},
 presentation:{label:'Presentation · Экран',paper:'#13203a',ink:'#ffffff',secondary:'#e1e9fa',guide:'#94b1ce',grid:'#384964',surface:'#273859',a:'#77e1f3',b:'#ffbc70',c:'#dbabff',d:'#a7e8a4',faces:['#334b66','#3d5b73','#2c405b'],font:'Segoe UI, Arial, sans-serif',weight:1.57,helper:1.06,tick:1.06}
});
function qs4ArtCheck(value){if(typeof value!=='string'||!Object.hasOwn(QS4_ART,value))throw Error('Неизвестный стиль научной иллюстрации');return value;}
function qs4ArtGet(model){return Array.isArray(model)?model.find(o=>o?.scienceArt)?.scienceArt||'':model?.scienceArt||'';}
function qs4ArtSet(model,id){if(id)qs4ArtCheck(id);for(const obj of Array.isArray(model)?model:[model]){if(id)obj.scienceArt=id;else delete obj.scienceArt;}return model;}
// A style-only edit must not serialize optional defaults the older file omitted.
// Reuse only validated values (never copy unrecognized keys from raw JSON).
function qs4ArtCommit(original,candidate,validate){
 const id=qs4ArtGet(candidate);if(id===qs4ArtGet(original))return candidate;
 const a=validate(qs4ArtSet(structuredClone(original),'')),b=validate(qs4ArtSet(structuredClone(candidate),''));
 if(JSON.stringify(a)!==JSON.stringify(b))return candidate;
 function project(safe,template){if(Array.isArray(safe)&&Array.isArray(template))return safe.map((v,i)=>project(v,template[i]));if(safe&&typeof safe==='object'&&template&&typeof template==='object')return Object.fromEntries(Object.keys(template).filter(k=>k!=='scienceArt'&&Object.hasOwn(safe,k)).map(k=>[k,project(safe[k],template[k])]));return safe;}
 return qs4ArtSet(project(candidate,original),id);
}
function qs4ArtOptions(){return '<option value="">Исходный</option>'+Object.entries(QS4_ART).map(([k,v])=>'<option value="'+k+'">'+v.label+'</option>').join('');}
function qs4ArtRole(o){if(['point','junction','focusMark'].includes(o.kind))return 'point';
 if(['dashed','infiniteLine','opticalAxis','coordinateAxes','ground','dimension','rightAngleMark'].includes(o.kind)||['perpendicular','mediatrix'].includes(o.construction?.kind))return 'guide';
 if(['arrow','doubleArrow','forceVector','velocityVector','accelerationVector','torque','ray','angle','arc'].includes(o.kind))return 'signal';
 return 'figure';}
function qs4ArtPaint(svg,p,role='figure',paint={}){
 const keep=new Set([paint.fill,paint.stroke,paint.text].filter(Boolean).map(s=>s.toLowerCase()));
 const grid=role==='guide',signal=role==='signal',point=role==='point',text=role==='text';
 const def=text?p.ink:grid?p.guide:signal?p.b:point?p.b:p.a;
 const old={'#175f8d':p.a,'#a14819':p.b,'#3d7855':p.c,'#6a4e91':p.d,'#186ba3':p.a,'#263846':p.ink,'#888':p.guide,'#dce6ec':p.grid,'#d8d8d8':p.grid,'#e5e5e5':p.grid,'#cccccc':p.grid,'#f2f2f2':p.faces[0],'#eeeeee':p.faces[1],'#ddd':p.faces[2],'#233b51':p.ink,'#996315':p.b,'#d79c32':p.b,'#775099':p.d};
 return svg.replace(/<[a-zA-Z][^>]*>/g,tag=>{
  const isText= /^<text\b/.test(tag),gridline=tag.includes('data-qw-grid-line='),axis=/data-qw-axis-(?:shaft|head)/.test(tag),isTick=tag.includes('class="qw-axis-number"'),fn=tag.includes('data-qg-function=');
  tag=tag.replace(/\b(fill|stroke|color)="([^"]+)"/g,(all,k,v)=>{
   const c=v.toLowerCase();if(keep.has(c))return all;
   let out=c==='white'||c==='#fff'||c==='#ffffff'?p.paper:
    gridline?p.grid:axis?p.ink:['#000','#000000','black','#222','#222222'].includes(c)?(isText||text||role==='chart'&&c==='#000'?p.ink:def):old[c];
   return out?k+'="'+out+'"':all;
  });
  if(!paint.width&&!isText&&!text)tag=tag.replace(/stroke-width="([0-9.]+)"/g,(s,n)=>'stroke-width="'+Number(Math.max(.5,Math.min(16,+n*(gridline?.85:grid?p.helper:p.weight))).toFixed(2))+'"');
  if(isText){if(isTick&&p.tick!==1&&role!=='chart')tag=tag.replace(/font-size="([0-9.]+)"/,(s,n)=>'font-size="'+Number((+n*p.tick).toFixed(2))+'"');if(!tag.includes('font-family='))tag=tag.replace('<text ','<text font-family="'+p.font+'" ');}
  if(fn&&p.weight>1.5&&!tag.includes('stroke-linecap='))tag=tag.replace('<path ','<path stroke-linecap="round" ');
  return tag;
 });
}
// An explicit ink is never remapped. On a paper of similar luminance, put a
// thin contrasting keyline beneath that exact ink, without duplicate IDs/hit areas.
function qs4ArtContrast(c,p){const lum=v=>{if(!/^#[a-f\d]{6}$/i.test(v))return null;const a=v.slice(1).match(/../g).map(h=>{const n=parseInt(h,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return a[0]*.2126+a[1]*.7152+a[2]*.0722;};const x=lum(c),y=lum(p);return x===null||y===null?21:(Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function qs4ArtGuard(svg,p,manual){
 if(!manual.size)return svg;
 return svg.replace(/<(path|line|polyline|polygon|rect|circle|ellipse|text)\b[^>]*>/gi,(tag,elem)=>{
  const stroke=tag.match(/(?:^| )stroke="([^"]+)"/)?.[1],fill=tag.match(/(?:^| )fill="([^"]+)"/)?.[1],isText=elem==='text';
  if(![stroke,fill].some(v=>v&&manual.has(v.toLowerCase())&&qs4ArtContrast(v,p.paper)<(isText?4.5:2.7)))return tag;
  const edge=qs4ArtContrast('#ffffff',p.paper)>5?'#b4c6bf':'#495560';
  if(isText){let s=tag.replace(/ (stroke|stroke-width|stroke-linejoin|paint-order)="[^"]*"/g,'');return s.replace('<text ','<text stroke="'+edge+'" stroke-width="1.35" stroke-linejoin="round" paint-order="stroke" ');}
  if(!tag.endsWith('/>'))return tag;
  const w=Number(tag.match(/stroke-width="([^"]+)"/)?.[1]||1);
  const under=tag.replace(/ (id|class|data-[\w-]+|style|fill|stroke|stroke-width|pointer-events|opacity|fill-opacity|stroke-opacity)="[^"]*"/g,'').replace('/>',' stroke="'+edge+'" stroke-width="'+(w+1.6)+'" fill="none" pointer-events="none" aria-hidden="true"/>');
  return under+tag;
 });
}
function qs4ArtChartModel(g,id){
 // Shield explicit author colours, including black, white and native defaults, while mapping default ink.
 const out=structuredClone(g),reserved=new Set(JSON.stringify(out).match(/#[a-fA-F0-9]{6}/g)?.map(s=>s.toLowerCase())||[]),restore=new Map();let n=0x638001;
 function visit(obj){if(!obj||typeof obj!=='object')return;for(const [k,v] of Object.entries(obj)){if(['color','stroke','fill','text'].includes(k)&&typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v)){let key;do{key='#'+(n++).toString(16);}while(reserved.has(key));restore.set(key,v);obj[k]=key;}else if(v&&typeof v==='object')visit(v);}}
 for(const v of [out.curveStyle,out.lineStyle,...(out.points||[]).map(o=>o.style),...(out.elements||[]).map(o=>o.style)])visit(v);for(const f of (out.study?.functions||[])){if(f.color){const o={color:f.color};visit(o);f.color=o.color;}}
 return {model:out,manual:new Set([...restore.values()].map(s=>s.toLowerCase())),restore:svg=>svg.replace(/\b(fill|stroke|color)="(#[\da-f]{6})"/gi,(m,k,v)=>restore.has(v)?k+'="'+restore.get(v)+'"':m)};
}
function qs4ArtPaper(svg,id){const p=QS4_ART[id];if(!p)return svg;
 return svg.replace(/<svg\b[^>]*>/,tag=>{const vb=(tag.match(/viewBox="([^"]+)"/i)?.[1]||'0 0 520 320').trim().split(/[ ,]+/).map(Number);
  return tag.replace(/style="[^"]*"/,'style="font:18px '+p.font+';background:'+p.paper+';color:'+p.ink+'"').replace('<svg ','<svg data-qx-scientific-style="'+id+'" fill="'+p.ink+'" ')+
  '<rect data-qx-art-paper="true" x="'+vb[0]+'" y="'+vb[1]+'" width="'+vb[2]+'" height="'+vb[3]+'" fill="'+p.paper+'" pointer-events="none"/>';});
}
export {QS4_ART,qs4ArtCheck,qs4ArtGet,qs4ArtSet,qs4ArtCommit,qs4ArtOptions,qs4ArtRole,qs4ArtPaint,qs4ArtGuard,qs4ArtChartModel,qs4ArtPaper};
