/** QSTUDIO: shared baseline coordinates, cluster measurement and paint across screen/preview/export. */
export const PS_TYPE_FAMILIES=Object.freeze([
 ['Manrope','Гротеск'],['Montserrat','Геометрический'],['Oswald','Афишный'],['PT Serif','Антиква'],
 ['Lora','Книжный'],['IBM Plex Mono','Моноширинный'],['Caveat','Рукописный'],['Russo One','Акцидентный'],
 ['Unbounded','Геометрический'],['Prata','Антиква'],['Rubik','Гротеск'],['Literata','Книжный'],
 ['Tektur', 'Технический'],
 ['Stalinist One', 'Разрезной плакатный'],
 ['Press Start 2P', 'Пиксельный'],
 ['Poiret One', 'Геометрический'],
 ['Comfortaa', 'Геометрический'],
 ['Cormorant Garamond', 'Антиква'],
 ['Lobster', 'Каллиграфический'],
 ['Marck Script', 'Каллиграфический'],
 ['Bad Script', 'Рукописный'],
 ['Neucha', 'Рукописный'],
 ['Forum', 'Антиква'],
 ['Old Standard TT', 'Книжный'],
 ['Jura', 'Технический'],
 ['Podkova', 'Брусковый'],
 ['Philosopher', 'Декоративный'],
 ['Yanone Kaffeesatz', 'Узкий плакатный'],
 ['Rubik Mono One', 'Сверхжирный'],
 ['Ruslan Display', 'Декоративный'],
 // PS03: offline author-licensed families. IDs are document-facing and permanent.
 ["Germanica", "Готические"],
 ["CAT Hohenzollern", "Готические"],
 ["Great Vibes", "Каллиграфический"],
 ["Pacifico", "Кисть"],
 ["Pangolin", "Рукописный"],
 ["Comforter Brush", "Кисть"],
 ["Amatic SC", "Рукописный"],
 ["Shantell Sans", "Рукописный"],
 ["Kurale", "Книжный"],
 ["Alice", "Книжный"],
 ["Seymour One", "Сверхжирный"],
 ["Dela Gothic One", "Сверхжирный"],
 ["Playfair Display", "Жирный плакатный"],
 ["Alegreya Sans SC", "Жирный плакатный"],
 ["Geologica", "Сверхжирный"],
 ["Rampart One", "Контурный"],
 ["Rubik Dirt", "Фактурный плакатный"],
 ["Kelly Slab", "Декоративный"],
 ["Stick", "Разрезной плакатный"],
 ["Bitter", "Брусковый"],
 ["Yeseva One", "Ретро"],
 ["Brygada 1918", "Книжный"],
 ["Vollkorn SC", "Капитель"],
 ["Underdog", "Меловой"],
 ["Didact Gothic", "Гротеск"],
 ["Viaoda Libre", "Декоративный"],
 ["El Messiri", "Декоративный"],
 ["Oranienbaum", "Книжный"],
 ["Prosto One", "Широкий плакатный"],
 ["Arsenal", "Узкий плакатный"],
 ["Gabriela", "Антиква"],
 ["Spectral SC", "Капитель"]
].map(([name,group])=>Object.freeze({name,group})));
export const PS_TYPE_PAIRS=Object.freeze([
 ['Монтаж','Oswald','Manrope'],['Издание','Prata','Manrope'],['Доказательство','Manrope','IBM Plex Mono'],
 ['Спектр','Unbounded','Rubik'],['Мастерская','Russo One','Montserrat'],['На полях','Caveat','PT Serif'],
 ['Лекция','Lora','Manrope'],['Монография','Literata','Rubik'],['Объектив','Montserrat','Lora'],
 ['Архив', 'Old Standard TT', 'Manrope'],
 ['Сигнал', 'Tektur', 'Jura'],
 ['Ботаника', 'Marck Script', 'Cormorant Garamond'],
 ['Витрина', 'Lobster', 'Rubik'],
 ['Модуль', 'Rubik Mono One', 'Manrope'],
 ['Полевой журнал', 'Neucha', 'Podkova'],
 ['Кинопроба', 'Yanone Kaffeesatz', 'Literata'],
 ['Ателье', 'Poiret One', 'Lora'],
 ['Код', 'Press Start 2P', 'IBM Plex Mono']
].map(([name,heading,body])=>Object.freeze({name,heading,body})));
export const STUDIO_FONTS=Object.freeze(['Segoe UI','Arial','Georgia','Verdana','Courier New',...PS_TYPE_FAMILIES.map(f=>f.name)]);
const psTypeUserFaces=new Map(),psTypeSystemCache=new Map(),psTypeProps=['bold','italic','underline','color','font'];
export function psTypeKnownFonts(){return [...STUDIO_FONTS,...psTypeUserFaces.keys()];}
export function psTypeCSSFamily(name){return PS_TYPE_FAMILIES.some(f=>f.name===name)?'QXPS '+name:STUDIO_FONTS.includes(name)||psTypeUserFaces.has(name)?name:'Segoe UI';}
export function psTypeStatus(name='Segoe UI'){
 if(PS_TYPE_FAMILIES.some(f=>f.name===name)||psTypeUserFaces.has(name))return true;
 if(!STUDIO_FONTS.includes(name))return false;
 if(typeof document==='undefined')return true;
 if(psTypeSystemCache.has(name))return psTypeSystemCache.get(name);
 const ctx=document.createElement('canvas').getContext('2d'),s='ёжЙШЩф № 12 WWii';
 const widths=['monospace','serif','sans-serif'].map(base=>{ctx.font='36px '+base;const missing=ctx.measureText(s).width;ctx.font='36px "'+name+'",'+base;return [missing,ctx.measureText(s).width];});
 const ok=widths.some(([a,b])=>Math.abs(a-b)>.1);psTypeSystemCache.set(name,ok);return ok;
}
export async function psTypeImportFont(file){
 if(!file||!file.size||file.size>8*1024*1024||!/[.](ttf|otf|woff2)$/i.test(file.name))throw Error('Выберите TTF, OTF или WOFF2 до 8 МБ.');
 const bytes=await file.arrayBuffer(),sig=Array.from(new Uint8Array(bytes,0,Math.min(4,bytes.byteLength))).join('.');
 if(!['0.1.0.0','79.84.84.79','119.79.70.50'].includes(sig))throw Error('Неверная сигнатура шрифта.');
 const digest=await crypto.subtle.digest('SHA-256',bytes),short=Array.from(new Uint8Array(digest,0,7),x=>x.toString(16).padStart(2,'0')).join('');
 const name='Local '+file.name.replace(/[.][^.]+$/,'').replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').slice(0,40)+' '+short;
 if(!psTypeUserFaces.has(name)){const face=await new FontFace(name,bytes).load();document.fonts.add(face);psTypeUserFaces.set(name,face);}
 return name;
}
export function studioTextFont(o,run={}){
 const family=run.font||o.font,font=psTypeCSSFamily(family),type=font==='Georgia'||['PT Serif','Lora','Prata','Literata'].includes(family)?'serif':family==='IBM Plex Mono'||font==='Courier New'?'monospace':'sans-serif';
 return ((run.italic??o.italic)?'italic ':'')+((run.bold??o.bold)?'700':'400')+' '+(o.size||30)+'px "'+font+'",'+type;
}
export async function psTypeLoadFor(strokes){
 if(typeof document==='undefined'||!document.fonts)return [];
 const requests=new Map(),owners=new Map(),missing=new Set();
 for(const o of strokes||[]){if(o.tool!=='text'||o.hidden)continue;
 for(const run of [{},...(o.runs||[])]){const name=run.font||o.font||'Segoe UI';if(!psTypeStatus(name)){missing.add(name);continue;}
 const key=studioTextFont(o,run),txt=run.start!==undefined?String(o.text||'').slice(run.start,run.end):o.text;if(!requests.has(key))requests.set(key,new Set());owners.set(key,name);const dest=requests.get(key);for(const char of txt||'Ёж')dest.add(char);}}
 await Promise.all([...requests].map(async([font,chars])=>{const name=owners.get(font),embedded=PS_TYPE_FAMILIES.some(f=>f.name===name),local=psTypeUserFaces.has(name);
 try{const loaded=await document.fonts.load(font,[...chars].join(''));if((embedded||local)&&!loaded.length){const check=await document.fonts.load(font,embedded?'Ё':'');if(!check.length)missing.add(name);}}
 catch{missing.add(name);}}));return [...missing];
}
const psSegment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru',{granularity:'grapheme'}):null;
function psTypeSegments(t){if(psSegment)return Array.from(psSegment.segment(t),v=>[v.index,v.segment]);let pos=0;return Array.from(t,c=>{const i=pos;pos+=c.length;return [i,c];});}
function psTypeStyleAt(runs,i){let lo=0,hi=runs.length;while(lo<hi){const m=(lo+hi)>>1;if(runs[m].end<=i)lo=m+1;else hi=m;}const r=runs[lo];return r&&r.start<=i?r:{};}
function psTypeStyle(r){const s={};for(const k of psTypeProps)if(r[k]!==undefined)s[k]=r[k];return s;}
function psTypeEq(a,b){return psTypeProps.every(k=>a?.[k]===b?.[k]);}
function psTypeCompact(parts){const out=[];for(const p of parts){if(p.start>=p.end||!psTypeProps.some(k=>p[k]!==undefined))continue;const last=out.at(-1);if(last?.end===p.start&&psTypeEq(last,p)){last.end=p.end;}else out.push({...p});}if(out.length>1000)throw Error('Слишком много фрагментов оформления: максимум 1000 на надпись.');return out;}
export function psTypeApplyRuns(runs,start,end,patch,len){
 if(start<0||start>=end||end>len)return (runs||[]).map(r=>({...r}));
 const stops=[...new Set([0,len,start,end,...(runs||[]).flatMap(r=>[r.start,r.end])])].sort((a,b)=>a-b);
 return psTypeCompact(stops.slice(0,-1).map((a,i)=>({start:a,end:stops[i+1],...psTypeStyle(psTypeStyleAt(runs||[],a)),...(a>=start&&a<end?patch:{})})));
}
export function ps03FontOnLayer(o,f,range=null){
 if(range&&range[0]>=0&&range[1]>range[0]&&range[1]<=o.text.length)return {...o,runs:psTypeApplyRuns(o.runs,range[0],range[1],{font:f},o.text.length)};
 const next={...o,font:f},runs=psTypeCompact((o.runs||[]).map(({font,...rest})=>rest));if(runs.length)next.runs=runs;else delete next.runs;return next;
}
export function psTypeRebaseRuns(oldText,newText,runs=[],selection=null){
 if(!runs.length||!newText.length)return [];
 if(oldText===newText)return runs.map(r=>({...r}));
 let a=0,oe=oldText.length,ne=newText.length;
 if(selection&&Number.isInteger(selection[0])&&selection[0]>=0&&selection[1]>=selection[0]&&selection[1]<=oe&&newText.startsWith(oldText.slice(0,selection[0]))&&newText.endsWith(oldText.slice(selection[1]))&&newText.length>=selection[0]+oldText.length-selection[1]){
 a=selection[0];oe=selection[1];ne=newText.length-(oldText.length-oe);
 }else{while(a<oe&&a<ne&&oldText[a]===newText[a])a++;while(oe>a&&ne>a&&oldText[oe-1]===newText[ne-1]){oe--;ne--;}}
 const d=ne-oe,parts=[];for(const r of runs)if(r.start<a)parts.push({...r,end:Math.min(r.end,a)});
 const ins=psTypeStyleAt(runs,oe>a?a:Math.max(0,a-1));if(a<ne)parts.push({start:a,end:ne,...psTypeStyle(ins)});
 for(const r of runs)if(r.end>oe)parts.push({...r,start:Math.max(r.start,oe)+d,end:r.end+d});return psTypeCompact(parts);
}
export function layoutStudioText(o,measure){
 const size=o.size||30,spacing=Number(o.spacing)||0,lh=o.lineHeight??1.25,limit=o.textBox?.width??Infinity;
 const lines=[],runs=o.runs||[],text=String(o.text||'');
 let line=[],used=0,paragraphStart=0;const lineWidth=arr=>arr.reduce((v,c,i)=>v+c.advance+(i?spacing:0),0);
 const push=(items,at)=>{let x=0;const cells=items.map((c,i)=>{if(i)x+=spacing;const off=x;x+=c.advance;return {...c,x:off};});lines.push({text:items.map(c=>c.char).join(''),chars:items.map(c=>c.char),width:x,cells,start:items[0]?.start??at,end:items.at(-1)?.end??at});};
 for(const [index,ch] of psTypeSegments(text)){
 if(ch==='\n'||ch==='\r\n'){push(line,paragraphStart);line=[];used=0;paragraphStart=index+ch.length;continue;}
 const char=o.textCase==='upper'?ch.toLocaleUpperCase('ru'):o.textCase==='lower'?ch.toLocaleLowerCase('ru'):ch,style=psTypeStyleAt(runs,index),cell={char,start:index,end:index+ch.length,style,advance:measure(char,style)};
 if(line.length&&used+spacing+cell.advance>limit){
 let at=-1;for(let i=line.length-1;i>0;i--)if(/^\s+$/u.test(line[i].char)){at=i;break;}
 if(at>0){const head=line.slice(0,at);while(head.length&&/^\s+$/u.test(head.at(-1).char))head.pop();push(head,paragraphStart);line=line.slice(at+1);}
 else{push(line,paragraphStart);line=[];}used=lineWidth(line);paragraphStart=line[0]?.start??index;
 if(!line.length&&/^\s+$/u.test(ch))continue;
 }used+=cell.advance+(line.length?spacing:0);line.push(cell);
 }push(line,paragraphStart);
 const w=Number.isFinite(limit)?Math.max(limit,...lines.map(l=>l.width)):Math.max(16,...lines.map(l=>l.width)),contentHeight=size*1.25+(lines.length-1)*size*lh,h=Math.max(o.textBox?.height||0,contentHeight),x=o.points[0][0],y=o.points[0][1]-size;
 for(const [i,l]of lines.entries()){l.x=x+(o.align==='center'?(w-l.width)/2:o.align==='right'?w-l.width:0);l.y=y+size+i*size*lh;}
 return {lines,contentHeight,frameOverflow:!!(o.textBox&&contentHeight>o.textBox.height+.5),bounds:{x,y,w,h}};
}
export function psTypePaint(ctx,o,layout){
 const b=layout.bounds,pad=o.textPadding||0;ctx.save();ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.lineJoin='round';
 if(o.textBackground){ctx.save();ctx.globalAlpha*=o.textBackgroundOpacity??1;ctx.fillStyle=o.textBackgroundColor||'#ffffff';ctx.fillRect(b.x-pad,b.y-pad,b.w+2*pad,b.h+2*pad);ctx.restore();}
 ctx.strokeStyle=o.outlineColor||'#000000';if(o.shadow){ctx.shadowColor=o.shadowColor||'#000000';ctx.shadowBlur=o.shadowBlur??6;ctx.shadowOffsetX=o.shadowX??4;ctx.shadowOffsetY=o.shadowY??4;}
 for(const l of layout.lines)for(const c of l.cells){const x=l.x+c.x,ink=c.style.color||o.color||'#137f5d';ctx.font=studioTextFont(o,c.style);ctx.fillStyle=ink;if(o.outlineWidth>0){ctx.lineWidth=o.outlineWidth;ctx.strokeText(c.char,x,l.y);}ctx.fillText(c.char,x,l.y);if(c.style.underline??o.underline)ctx.fillRect(x,l.y+(o.size||30)*.12,c.advance+(Number(o.spacing)||0),Math.max(1,(o.size||30)*.06));}
 ctx.restore();
}
export function rgbaStudioColor(bytes){const [r,g,b,a]=bytes;return {hex:'#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join(''),alpha:a/255};}

