/* Photo-specific integration, instantiated on demand; no DOM/font work on Office startup. */
import {PS_TYPE_FAMILIES,PS_TYPE_PAIRS,psTypeKnownFonts,psTypeCSSFamily,psTypeStatus,psTypeImportFont,psTypeLoadFor,psTypeApplyRuns,psTypeRebaseRuns,ps03FontOnLayer,studioTextFont,layoutStudioText,psTypePaint} from './studio-text.js';
let psTypeEditSession=null,psTypeSearch='',psTypeFilter='all',psTypeListening=false,psTypeSavedView=null;
function psTypeReady(){
 if(psTypeListening||typeof document==='undefined')return;psTypeListening=true;
 document.fonts?.addEventListener('loadingdone',()=>{qoTextLayouts.clear();if(page==='photo'){if(ps02Look?.paint)ps02Look.paint();else qoPhotoRender();}psTypeEditSession?.paint();});
}
function psTypePrefs(){
 if(!psTypeSavedView){try{const v=JSON.parse(localStorage.getItem(qoPhotoStorageKey+'-typography')||'{}');psTypeSavedView={fav:Array.isArray(v.fav)?v.fav:[],recent:Array.isArray(v.recent)?v.recent:[]};}catch{psTypeSavedView={fav:[],recent:[]};}}
 return psTypeSavedView;
}
function psTypePersistPrefs(){try{localStorage.setItem(qoPhotoStorageKey+'-typography',JSON.stringify(psTypePrefs()));}catch{}}
function psTypeRecent(name){const v=psTypePrefs();v.recent=[name,...v.recent.filter(n=>n!==name)].slice(0,8);psTypePersistPrefs();}
function psTypeDoButton(act,val,label,role='command',extra=''){return ps03TextCommand(act,val,label,role,extra);}
const psTypeSpecs=[
 {key:'accent',name:'Акцентное слово',rows:[['Сначала —','Oswald',.52,'caption'],['понимание.','Oswald',1,'heading']]},
 {key:'quote',name:'Цитата',rows:[['«Модель работает,','Lora',.78,'heading'],['пока верны её условия».','Lora',.7,'body'],['ЗАМЕТКИ ПРЕПОДАВАТЕЛЯ','IBM Plex Mono',.22,'caption']]},
 {key:'number',name:'Номер урока',rows:[['07','Unbounded',1.45,'heading'],['МЕХАНИКА  /  УРОК','IBM Plex Mono',.26,'caption']]},
 {key:'formula',name:'Формула с пояснением',rows:[['F = ma','PT Serif',1.1,'heading'],['Движение с постоянной массой','Manrope',.34,'body']]},
 {key:'lower',name:'Титр',rows:[['Имя преподавателя','Manrope',.72,'heading'],['Преподаватель физики и математики','Rubik',.32,'body']]},
 {key:'comparison',name:'Сравнительная подпись',rows:[['01  /  НАБЛЮДЕНИЕ','IBM Plex Mono',.3,'caption'],['02  /  ОБЪЯСНЕНИЕ','Montserrat',.42,'heading']]}
];
// The editable source and glyph renderer are shared with the existing Office / Ink formula editor.
// A bounded transparent PNG is the offline, zoomable fallback for ordinary QSTUDIO image readers.
function psTypeEquationButton(o){return psTypeDoButton('equation-edit',o.id,'Редактор формулы Office','command',o.locked?'disabled':'');}
async function psTypeEquationAsset(source,color,frameWidth,frameHeight){
 if(typeof source!=='string'||!source.trim()||source.length>4096)throw Error('Формула: от 1 до 4096 знаков.');
 const eq={version:3,source,color};const {markup,box}=qwEquationVector(eq);
 const ratio=Math.min(frameWidth/box[2],frameHeight/box[3]),w=Math.max(1,box[2]*ratio),h=Math.max(1,box[3]*ratio),r=Math.min(4,4096/w,4096/h,Math.sqrt(4e6/(w*h)));
 const cw=Math.max(1,Math.ceil(w*r)),ch=Math.max(1,Math.ceil(h*r));
 const url=URL.createObjectURL(new Blob([markup.replace('<svg ','<svg width="'+cw+'" height="'+ch+'" ')],{type:'image/svg+xml'}));
 try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;canvas.getContext('2d').drawImage(img,0,0,cw,ch);const src=canvas.toDataURL('image/png'),raster=new Image();raster.src=src;await raster.decode();return {w,h,src,img:raster,eq};}finally{URL.revokeObjectURL(url);}
}
function psTypeEditEquation(o){
 if(o?.tool!=='image'||o.locked||!o.psEquation)return;
 const token=psPageToken(),id=o.id,source=o.psEquation.source,color=o.psEquation.color;
 const current=()=>page==='photo'&&token===psPageToken()&&qoPhotoStrokes.find(v=>v.id===id)===o&&!o.locked&&o.psEquation?.source===source&&o.psEquation?.color===color;
 const check=(v,ink)=>{if(v.length>4096)throw Error('Формула содержит более 4096 знаков.');return qwEquationVector({version:3,source:v,color:ink});};
 qwEquationEditor(source,async(v,ink=color)=>{try{
 if(!current())return;if(v===source&&ink===color)return;
 const asset=await psTypeEquationAsset(v,ink,Math.max(1,Math.min(qoPhotoCanvasW*.92,Math.max(o.w,qoPhotoCanvasW*.52))),Math.max(1,o.h));
 if(!current())return;qoPhotoSnapshot();qoPhotoImages.set(asset.src,asset.img);Object.assign(o,{psEquation:asset.eq,src:asset.src,w:asset.w,h:asset.h});qoPhotoSetSelection([id]);qoPhotoRefresh();
 }catch(ex){status('Формула не изменена: '+ex.message,true);}},true,()=>{},check,color);
}
// Use the measured height after wrapping, not a nominal one-line advance.
function psTypeFlowRows(items,W,H){
 const gap=Math.max(1,Math.min(W,H)*.012),available=H-2;
 function measure(){return items.map(o=>{if(o.tool!=='text')return o.h;o.textBox.height=8;return o.textBox.height=Math.max(8,Math.ceil(psTypeLayoutFor(o).contentHeight));});}
 let heights=measure(),total=heights.reduce((s,n)=>s+n,0)+gap*(items.length-1);
 for(let i=0;i<5&&total>available;i++){const k=Math.max(.55,Math.min(.92,available/total));for(const o of items){if(o.tool==='text')o.size=Math.max(4,Math.floor(o.size*k));else{o.w*=k;o.h*=k;}}heights=measure();total=heights.reduce((s,n)=>s+n,0)+gap*(items.length-1);}
 const top=Math.max(1,Math.min(H*.25,H-total-1));let y=top;for(const [i,o] of items.entries()){o.points=[[W*.1,y+(o.tool==='text'?o.size:0)]];y+=heights[i]+gap;}
}
async function psTypeAddComposition(key){
 const spec=psTypeSpecs.find(s=>s.key===key);if(!spec)return;
 const W=qoPhotoCanvasW,H=qoPhotoCanvasH,g='g-'+qoPhotoId(),token=psPageToken(),unit=Math.max(9,Math.min(W,H)*.07),x=W*.1;let y=H*.25;
 const rgb=/^#([0-9a-f]{6})$/i.exec(qoPhotoBG||'');const lum=rgb?[0,2,4].map(i=>parseInt(rgb[1].slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4):[1,1,1];
 const dark=!qoPhotoTransparent&&.2126*lum[0]+.7152*lum[1]+.0722*lum[2]<.31;
 if(key==='formula'){
 const source='E_{k} = \\frac{mv^{2}}{2}',asset=await psTypeEquationAsset(source,dark?'#f4f2e7':'#142f37',W*.72,unit*1.72);
 if(page!=='photo'||token!==psPageToken())return;
 const eq={...qoPsImageLayer(asset.src,asset.w,asset.h,'Формула · кинетическая энергия'),points:[[x,y]],groupId:g,psPhoto:false,psEquation:asset.eq};
 const size=Math.max(10,Math.round(unit*.39)),caption={id:qoPhotoId(),name:'Пояснение к формуле',groupId:g,tool:'text',font:'Manrope',size,brandRole:'body',text:'Кинетическая энергия тела при v ≪ c',points:[[x,y+asset.h+size*1.55]],color:dark?'#f4f2e7':'#142f37',textBox:{width:Math.max(32,W*.82),height:Math.ceil(size*1.4)}};
 await psTypeLoadFor([caption]);if(page!=='photo'||token!==psPageToken())return;psTypeFlowRows([eq,caption],W,H);qoPhotoSnapshot();qoPhotoImages.set(asset.src,asset.img);qoPhotoStrokes.push(eq,caption);qoPhotoSetSelection([eq.id,caption.id]);qoPhotoTool='select';qoPhotoRefresh();return;
 }
 const items=[];
 for(const [i,[t,f,r,role]] of spec.rows.entries()){const size=Math.round(Math.max(8,unit*r)),o={id:qoPhotoId(),name:spec.name+' · '+(i+1),groupId:g,tool:'text',font:f,size,brandRole:role,text:t,points:[[x,y+size]],bold:role==='heading'&&key!=='quote',color:i===1&&key==='accent'?(dark?'#a5e5bb':'#17694b'):dark?'#f4f2e7':'#142f37',textBox:{width:Math.max(32,Math.round(W*.82)),height:Math.max(9,Math.ceil(size*1.35))},lineHeight:1.04};items.push(o);}
 await psTypeLoadFor(items);if(page!=='photo'||token!==psPageToken())return;psTypeFlowRows(items,W,H);qoPhotoSnapshot();qoPhotoStrokes.push(...items);qoPhotoSetSelection(items.map(o=>o.id));qoPhotoTool='select';qoPhotoRefresh();
}
// The original four labels/three-rich text editors remain compatible with QSTUDIO v1/v2.
// Catalog state belongs to this view, never to the document or its undo chain.
let ps02TypeGroup='all',ps02TypeDisplay=false,ps02ChosenPair='',ps02Look=null,ps02Lazy=null,ps02LazyTick=0;
function ps02FontGroup(n){return PS_TYPE_FAMILIES.find(f=>f.name===n)?.group||(n.startsWith('Local ')?'Мои':'Системный');}
function ps02TypeWordSample(text,max=52){const t=String(text||'').trim().replace(/\s+/gu,' ');if(t.length<=max)return t;const start=t.slice(0,max+1),at=start.lastIndexOf(' ');return at>0?start.slice(0,at)+'…':t.split(' ')[0];}
function ps02TypeSample(){const o=qoPhotoSelection().find(v=>v.tool==='text'&&!v.hidden);return (o?.text||'Свет и тень').trim()||'Свет и тень';}
function ps02ChooseList(kind){if(kind==='pairs')return PS_TYPE_PAIRS.map(p=>({id:p.name,name:p.name,extra:p.heading+' / '+p.body,face:p.heading,body:p.body}));
 if(kind==='compositions')return psTypeSpecs.map(s=>({id:s.key,name:s.name,extra:s.rows.length+' слоя',face:s.rows[0][1]}));return psTypeKnownFonts().map(n=>({id:n,name:n,extra:ps02FontGroup(n),face:n}));}
function ps02TypeLazyPaint(){if(!('IntersectionObserver' in window))return;
 ps02Lazy ||= new IntersectionObserver(es=>{for(const r of es){if(!r.isIntersecting)continue;const e=r.target;e.style.fontFamily='"'+psTypeCSSFamily(e.dataset.psLazyFace)+'", sans-serif';ps02Lazy.unobserve(e);}},{rootMargin:'12px'});
 ps02Lazy.disconnect();document.querySelectorAll('[data-ps-lazy-face]').forEach(e=>{if(!e.style.fontFamily)ps02Lazy.observe(e);});}
function ps02QueueFaces(){if(typeof document==='undefined'||ps02LazyTick)return;ps02LazyTick=requestAnimationFrame(()=>{ps02LazyTick=0;ps02TypeLazyPaint();});}
function ps02Caption(kind){return kind==='fonts'?'Гарнитуры':kind==='pairs'?'Шрифтовые пары':'Текстовые композиции';}
function ps02Kind(kind){return ({fonts:'font',pairs:'pair',compositions:'composition'})[kind]||kind;}
function ps02Has(t,id){return typeof psLibHas==='function'?psLibHas(t,id):t==='font'&&psTypePrefs().fav.includes(id);}
function ps02CatalogRows(kind,search,scope){
 const type=ps02Kind(kind),all=ps02ChooseList(kind),items=typeof psLibItems==='function'&&scope!=='all'?psLibItems(scope,type):null;
 if(items&&type==='font')for(const v of items)if(!all.some(x=>x.id===v.id))all.push({id:v.id,name:v.label||v.id,extra:'Нет локального файла',face:v.id,missing:true});
 const source=items?items.map(v=>all.find(x=>x.id===v.id)).filter(Boolean):all;
 const q=String(search||'').trim().toLocaleLowerCase('ru'),phrase=ps02TypeSample(),preview=ps02TypeWordSample(phrase,ps02TypeDisplay?120:44);
 return source.filter(v=>(!q||(v.name+' '+v.extra).toLocaleLowerCase('ru').includes(q))&&(kind!=='fonts'||ps02TypeGroup==='all'||ps02TypeGroup===v.extra)).map(v=>{
 const pressed=ps02Has(type,v.id),active=type==='pair'?ps02ChosenPair===v.id:type==='font'&&qoPhotoObject()?.font===v.id;
 const star='<button type="button" class="ps02-type-star" data-qo-command="tool" data-ps-type="star02" data-type-value="'+esc(v.id)+'" data-ps-kind="'+type+'" title="'+(pressed?'Убрать из избранного':'В избранное')+'" aria-label="Избранное: '+esc(v.name)+'" aria-pressed="'+pressed+'"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="'+(pressed?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.6"><path d="m12 3 2.7 5.7 6.3.8-4.6 4.5 1.1 6.3-5.5-3-5.5 3 1.1-6.3L3 9.5l6.3-.8z"/></svg></button>';
 const value=esc(v.id),name=esc(v.name),face=esc(v.face),isFont=type==='font',missing=v.missing||isFont&&!psTypeStatus(v.id);
 const sample=missing?'Подключи исходный файл':isFont?preview:v.name,full=isFont?phrase:v.name;
 const small=isFont?v.name:v.extra;const note=v.name==='Prata'?' · №: авторское дополнение из контуров Prata':['CAT Hohenzollern','Alice','Vollkorn SC','Viaoda Libre'].includes(v.name)?' · в гарнитуре нет знака №':'';
 const part=isFont?'<small>'+esc(small)+'</small><strong data-ps-lazy-face="'+face+'">'+esc(sample)+'</strong>':'<strong data-ps-lazy-face="'+face+'">'+name+'</strong><small>'+esc(small)+'</small>';
 const specimen=ps02TypeDisplay&&type!=='composition'?'<button type="button" data-qo-command="command" class="ps02-type-full" data-ps-type="specimen02" data-ps-kind="'+type+'" data-type-value="'+value+'" title="Полная строка в отдельном просмотре">Весь образец</button>':'';
 const expanded=ps02TypeDisplay?(isFont?'<small>'+esc(v.extra+note)+'</small>':type==='pair'?'<span data-ps-lazy-face="'+esc(v.body)+'">'+esc(preview)+'</span>':''):'';
 return '<div class="ps-face-row ps02-type-row"><button type="button" data-qo-command="launch" data-ps-type="'+(isFont?'face':type)+'" data-type-value="'+value+'" aria-label="'+esc((isFont?'Шрифт ':type==='pair'?'Пара ':'Композиция ')+v.name)+'" '+(active?'aria-pressed="true" ':'')+(missing?'disabled ':'')+'title="'+esc(full+' · '+v.extra+note)+'">'+part+expanded+'</button>'+star+specimen+'</div>';
 }).join('')||'<p class="ps-type-note" role="status">'+(scope==='favorites'?'Пока нет избранного. Отметь образец звездой.':scope==='recent'?'Здесь появятся использованные образцы.':'Ничего не найдено. Измени запрос или фильтр.')+'</p>';}
function ps02TypePanel(kind='fonts',search='',scope='all'){
 psTypeReady();if(kind==='import')return '<section class="ps-type-shelf ps02-type-panel"><label>Локальный шрифт<input data-ps-type-file type="file" accept=".ttf,.otf,.woff2"></label><p>TTF, OTF или WOFF2 до 8 МБ. Шрифт остаётся в этом сеансе. Для переноса проекта на другой компьютер потребуется исходный файл.</p></section>';
 if(!['fonts','pairs','compositions'].includes(kind))return '';ps02QueueFaces();
 const gr=kind==='fonts'?'<label class="ps02-type-group"><span class="ps02-sr-label">Группа шрифтов</span><select data-ps-type-group title="Группа шрифтов">'+['all',...new Set(PS_TYPE_FAMILIES.map(f=>f.group)),'Системный','Мои'].map(n=>'<option value="'+esc(n)+'" '+(ps02TypeGroup===n?'selected':'')+'>'+esc(n==='all'?'Все группы':n)+'</option>').join('')+'</select></label>':'';
 const goth=kind==='fonts'?'<button type="button" class="ps03-gothic-mode" data-qo-command="tool" data-ps-type="gothic03" title="Готические шрифты" aria-label="Готические шрифты" aria-pressed="'+(ps02TypeGroup==='Готические')+'">Готика</button>':'';const rows=ps02CatalogRows(kind,search,scope),scopeText=kind==='pairs'&&ps02ChosenPair?'<button class="ps02-page-pair" data-qo-command="command" data-ps-type="pair-page" data-type-value="'+esc(ps02ChosenPair)+'" type="button">Ко всей странице: '+esc(ps02ChosenPair)+'</button>':'';
 const viewLabel=ps02TypeDisplay?'Компактнее':'Подробнее',viewIcon='<svg aria-hidden="true" focusable="false" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="'+(ps02TypeDisplay?'M3 4h12M3 9h12M3 14h12':'M3 4h12M3 7h7M3 12h12M3 15h7')+'"/></svg>';
 return '<section class="ps-type-shelf ps02-type-panel" data-kind="'+kind+'" data-query="'+esc(search)+'" data-scope="'+esc(scope)+'" aria-label="'+ps02Caption(kind)+'"><div class="ps02-type-filterbar">'+gr+'<button data-qo-command="tool" type="button" data-ps-type="view02" aria-label="Подробный вид образцов" aria-pressed="'+ps02TypeDisplay+'" title="'+viewLabel+'">'+viewIcon+'</button>'+goth+'</div>'+scopeText+'<div class="ps02-face-list '+(ps02TypeDisplay?'is-expanded':'')+'">'+rows+'</div></section>';}
function psTypeCatalogPanel(kind,opts={}){return ps02TypePanel(kind,opts.search||'',opts.scope||'all');}
function ps02RedrawType(b){if(ps03Picker?.box.contains(b)){const star=b.dataset.psType==='star02'&&b,rows=ps03Picker.box.querySelector('.ps03-picker-rows'),q=ps03Picker.box.querySelector('input').value;ps02EndLook();rows.innerHTML=ps02CatalogRows('fonts',q,'all');ps02QueueFaces();if(star)[...rows.querySelectorAll('[data-ps-type=star02]')].find(v=>v.dataset.typeValue===star.dataset.typeValue)?.focus({preventScroll:true});return;}const shelf=b?.closest('.ps02-type-panel');if(!shelf)return;const {kind,query,scope}=shelf.dataset;const holder=document.createElement('template');holder.innerHTML=ps02TypePanel(kind,query,scope);const n=holder.content.firstElementChild,was=document.activeElement,wasStar=was?.dataset?.psType,wasId=was?.dataset?.typeValue;shelf.replaceWith(n);if(wasStar){const next=[...n.querySelectorAll('[data-ps-type]')].find(x=>x.dataset.psType===wasStar&&x.dataset.typeValue===wasId);(next||n.querySelector('button'))?.focus({preventScroll:true});}else if(was?.matches('[data-ps-type-group]'))n.querySelector('[data-ps-type-group]')?.focus({preventScroll:true});}
function ps02Targets(type,value,whole=false){const choices=(whole?qoPhotoStrokes:qoPhotoSelection()).filter(o=>o.tool==='text'&&!o.locked&&!o.hidden),pair=type==='pair'&&PS_TYPE_PAIRS.find(p=>p.name===value);
 if(!choices.length||(type==='pair'&&!pair))return [];const max=Math.max(...choices.map(o=>o.size||30));
 return choices.map(o=>[o,pair?((o.brandRole?o.brandRole==='heading':(o.size||30)===max)?pair.heading:pair.body):value]);}
// Preview is a transient compositing surface. Never replace a visible sheet before
// the last requested face has decoded and its complete alternate page has been painted.
let ps03Picker=null,ps03Pointer={x:null,y:null},ps03CommittedHover=null,ps03LastIntent=null;
// DOM replacement under a stationary mouse can synthesize pointerover after a click.
// The just-applied run has closed its edit session. Never reinterpret that click as
// a new whole-layer preview. Genuine movement to another target or exit releases it.
function ps03PointerIntent(e,b){
 const x=e.clientX,y=e.clientY,same=x===ps03Pointer.x&&y===ps03Pointer.y;ps03Pointer={x,y};
 // Selection/page switching can replace the shelf underneath a stationary pointer.
 // Only compare an actual previous specimen, never infer intent from a replacement DOM node.
 if(b&&page==='photo'){const scope=psPageToken()+'|'+qoPhotoSelection().map(o=>o.id).join('/');if(same&&ps03LastIntent&&scope!==ps03LastIntent.scope){ps03CommittedHover={x,y,kind:b.dataset.psType,value:b.dataset.typeValue};ps02EndLook();}ps03LastIntent={scope};}else if(!same){ps03LastIntent=null;}
 const g=ps03CommittedHover;if(!g)return true;
 const moved=g.x===null||Math.abs(e.clientX-g.x)+Math.abs(e.clientY-g.y)>0;
 if(!moved||b&&b.dataset.psType===g.kind&&b.dataset.typeValue===g.value)return false;
 ps03CommittedHover=null;return true;
}

function ps02EndLook(){const m=ps02Look;if(!m)return;ps02Look=null;m.watch?.disconnect();m.resize?.disconnect();m.overlay?.remove();if(m.original)m.original.style.opacity=m.opacity;}
function ps02ShowLook(btn,mode='pointer'){
 if(!btn||page!=='photo'||btn.disabled||ps02Look?.button===btn&&ps02Look.mode===mode)return;
 ps02EndLook();const type=btn.dataset.psType==='face'?'font':'pair',rows=ps02Targets(type,btn.dataset.typeValue);
 if(!rows.length)return;
 const token=psPageToken(),ids=rows.map(([o])=>o.id).join('/'),session=psTypeEditSession,range=session?.range(),mark={button:btn,mode,ready:false};ps02Look=mark;
 const byId=new Map(rows.map(([o,f])=>[o.id,ps03FontOnLayer(session&&session.id===o.id?session.draft:o,f,session&&session.id===o.id?range:null)]));
 const current=()=>ps02Look===mark&&btn.isConnected&&page==='photo'&&token===psPageToken()&&session===psTypeEditSession&&ps02Targets(type,btn.dataset.typeValue).map(([o])=>o.id).join('/')===ids&&(mode==='key'?document.activeElement===btn:btn.matches(':hover'));
 const invalidate=()=>{if(ps02Look===mark&&!current()){if(mode==='pointer'&&(page!=='photo'||token!==psPageToken()||ps02Targets(type,btn.dataset.typeValue).map(([o])=>o.id).join('/')!==ids))ps03CommittedHover={x:ps03Pointer.x,y:ps03Pointer.y,kind:btn.dataset.psType,value:btn.dataset.typeValue};ps02EndLook();}};
 mark.watch=new MutationObserver(invalidate);mark.watch.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});
 mark.paint=()=>{if(!mark.ready||!current())return;const live=psLivePage(),c=document.getElementById('qo-photo-canvas');if(!c||!c.isConnected||!c.offsetParent)return;
 let v=mark.overlay||document.createElement('canvas');v.className='ps02-type-preview';v.setAttribute('aria-hidden','true');v.width=c.width;v.height=c.height;
 const ctx=v.getContext('2d');qoPsPaintPageContent(ctx,{...live,strokes:live.strokes.map(o=>byId.get(o.id)||o)},true,qoPhotoImage);
 const sel=qoPhotoSelection().map(o=>byId.get(o.id)||o);if(!session&&sel.length)qoPhotoDrawHandles(ctx,sel);qoPhotoDrawGuides(ctx);
 const size=()=>Object.assign(v.style,{width:c.offsetWidth+'px',height:c.offsetHeight+'px',left:c.offsetLeft+'px',top:c.offsetTop+'px'});
 if(!mark.overlay){size();c.offsetParent.append(v);mark.overlay=v;mark.original=c;mark.opacity=c.style.opacity;mark.resize=new ResizeObserver(()=>{invalidate();if(ps02Look===mark)size();});mark.resize.observe(c);}c.style.opacity='0';};
 psTypeLoadFor([...byId.values()]).then(missing=>{if(ps02Look!==mark)return;if(missing.length||!current())return ps02EndLook();mark.ready=true;mark.paint();}).catch(()=>{if(ps02Look===mark)ps02EndLook();});
}
function ps03ClosePicker(focus=false){if(!ps03Picker)return;const {box,trigger,where,watch}=ps03Picker;ps03Picker=null;watch?.disconnect();ps02EndLook();box.remove();trigger.setAttribute('aria-expanded','false');if(focus)(trigger.isConnected?trigger:document.querySelector('[data-ps03-font-trigger="'+where+'"]'))?.focus({preventScroll:true});}
function ps03OpenPicker(trigger){
 if(ps03Picker?.trigger===trigger){ps03ClosePicker(true);return;}ps03ClosePicker();ps02EndLook();
 const box=document.createElement('section'),r=trigger.getBoundingClientRect(),width=Math.min(305,window.innerWidth-16);box.className='ps03-font-picker';box.setAttribute('role','dialog');box.setAttribute('aria-label','Выбор гарнитуры');box.innerHTML='<header><b>Гарнитура</b><button type="button" class="qs-btn" data-qo-command="tool" aria-label="Закрыть выбор гарнитуры" data-ps03-close>×</button></header><label><span class="ps02-sr-label">Поиск гарнитуры</span><input type="search" placeholder="Поиск гарнитуры" aria-label="Поиск гарнитуры"></label><div class="ps03-picker-rows"></div>';
 const dock=trigger.closest('.qo-photo-right,.qs-props,.qs-panel,.ps02-right')?.getBoundingClientRect(),canvas=document.getElementById('qo-photo-canvas')?.getBoundingClientRect();
 const x=dock?dock.right-width:canvas&&window.innerWidth-canvas.right>=width+8?canvas.right+4:canvas&&canvas.left>=width+8?canvas.left-width-4:r.left;
 Object.assign(box.style,{left:Math.max(4,Math.min(x,innerWidth-width-4))+'px',width:width+'px',top:Math.max(4,Math.min(r.bottom+4,innerHeight-280))+'px',maxHeight:Math.max(140,Math.min(460,innerHeight-8-Math.max(4,Math.min(r.bottom+4,innerHeight-280))))+'px'});
 const token=psPageToken(),ids=qoPhotoSelection().map(o=>o.id).join('/'),watch=new MutationObserver(()=>{if(!trigger.isConnected||page!=='photo'||token!==psPageToken()||ids!==qoPhotoSelection().map(o=>o.id).join('/'))ps03ClosePicker();});watch.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});ps03Picker={box,trigger,watch,where:trigger.dataset.ps03FontTrigger||'inspector'};trigger.setAttribute('aria-expanded','true');document.body.append(box);const rows=box.querySelector('.ps03-picker-rows'),search=box.querySelector('input');const draw=()=>{ps02EndLook();rows.innerHTML=ps02CatalogRows('fonts',search.value,'all');ps02QueueFaces();};draw();search.addEventListener('input',draw);box.querySelector('[data-ps03-close]').onclick=()=>ps03ClosePicker(true);search.focus({preventScroll:true});
}
function ps02TypeInvoke(type,id,options={}){
 if(page!=='photo')return false;if(type==='composition'){psTypeAddComposition(id).then(()=>{if(typeof psLibTouch==='function')psLibTouch(type,id,psTypeSpecs.find(s=>s.key===id)?.name||id);}).catch(e=>status(e.message,true));return true;}
 if(!['font','pair'].includes(type))return false;
 if(type==='font'&&!psTypeStatus(id)){status('Шрифт недоступен. Подключи исходный файл.',true);return false;}
 ps02EndLook();if(type==='pair'){if(!PS_TYPE_PAIRS.some(x=>x.name===id))return false;ps02ChosenPair=id;}
 const whole=options.whole===true,rows=ps02Targets(type,id,whole);
 if(!rows.length){status(type==='pair'&&!whole?'Выбери текст на холсте или нажми «Ко всей странице».':'Выбери доступную для редактирования надпись.',true);return false;}
 const session=psTypeEditSession,range=session?.range(),changed=rows.map(([o,f])=>[o,ps03FontOnLayer(session?.id===o.id?session.draft:o,f,session?.id===o.id?range:null)]).filter(([o,n])=>o.font!==n.font||o.text!==n.text||!psTypeSameRuns(o.runs,n.runs));
 if(changed.length){if(session)session.close(true);qoPhotoSnapshot(type==='pair'?'Применена шрифтовая пара':range?'Шрифт фрагмента':'Изменён шрифт');for(const [o,n] of changed){o.text=n.text;o.font=n.font;if(n.runs?.length)o.runs=n.runs;else delete o.runs;}qoTextLayouts.clear();qoPhotoRefresh();}ps03ClosePicker();
 if(typeof psLibTouch==='function')psLibTouch(type,id,id);else if(type==='font')psTypeRecent(id);status(type==='font'?'Шрифт: '+id:'Пара «'+id+'»: '+rows.length+' надписей.');return true;
}
function psTypeApplyPair(name){return ps02TypeInvoke('pair',name);}
function psTypeFontRows(){
 const {fav,recent}=psTypePrefs(),o=qoPhotoObject(),sample=(o?.tool==='text'?o.text:'Ёж, Й · Школа науки').split('\n')[0].slice(0,48)||'Физика текста';
 let list=psTypeKnownFonts().map(name=>({name,group:PS_TYPE_FAMILIES.find(f=>f.name===name)?.group||(name.startsWith('Local ')?'Мои':'Системные')}));
 if(psTypeFilter==='recent')list=list.filter(x=>recent.includes(x.name)).sort((a,b)=>recent.indexOf(a.name)-recent.indexOf(b.name));
 else if(psTypeFilter==='fav')list=list.filter(x=>fav.includes(x.name));
 else if(psTypeFilter!=='all')list=list.filter(x=>x.group===psTypeFilter);
 return list.filter(({name,group})=>(name+' '+group).toLocaleLowerCase('ru').includes(psTypeSearch.toLocaleLowerCase('ru'))).map(({name,group})=>{
 const has=psTypeStatus(name),text=has?sample:'Недоступен · Segoe UI';
 return '<div class="ps-face-row"><button type="button" data-qo-command="launch" data-ps-type="face" data-type-value="'+esc(name)+'" '+(has?'':'disabled')+' aria-label="Шрифт '+esc(name)+'"><small>'+esc(name)+' · '+esc(group)+'</small><span style="font-family:&quot;'+esc(psTypeCSSFamily(name))+'&quot;,sans-serif">'+esc(text)+'</span></button>'+psTypeDoButton('fav',name,fav.includes(name)?'★':'☆','tool','aria-label="Избранное: '+esc(name)+'" aria-pressed="'+fav.includes(name)+'"')+'</div>';
 }).join('')||'<p class="ps-type-note">Нет подходящих шрифтов.</p>';
}
function qoPhotoTypeShelf(){
 psTypeReady();const groups=['all','fav','recent',...new Set(PS_TYPE_FAMILIES.map(f=>f.group)),'Системные','Мои'],titles={all:'Все семейства',fav:'Избранное',recent:'Недавние'};
 const active=qoPhotoObject();return '<section class="ps-type-shelf" aria-label="Типографическая мастерская">'+(active?.psEquation?psTypeEquationButton(active):'')+'<h4>Шрифтовые пары</h4><p>Для выбранных надписей или всей страницы без выделения.</p><div class="ps-type-pairs">'+PS_TYPE_PAIRS.map(p=>'<button type="button" data-qo-command="launch" data-ps-type="pair" data-type-value="'+esc(p.name)+'" title="'+esc(p.heading+' + '+p.body)+'"><span style="font-family:&quot;'+esc(psTypeCSSFamily(p.heading))+'&quot;">'+esc(p.name)+'</span><small>'+esc(p.heading+' / '+p.body)+'</small></button>').join('')+'</div><details><summary>Композиции из надписей</summary><div class="ps-type-comps">'+psTypeSpecs.map(s=>psTypeDoButton('composition',s.key,s.name)).join('')+'</div></details><details><summary>Каталог шрифтов</summary><label>Поиск шрифта<input type="search" data-ps-type-search value="'+esc(psTypeSearch)+'"></label><label>Категория<select data-ps-type-filter>'+groups.map(v=>'<option value="'+esc(v)+'" '+(v===psTypeFilter?'selected':'')+'>'+esc(titles[v]||v)+'</option>').join('')+'</select></label><div class="ps-type-faces">'+psTypeFontRows()+'</div><label>Шрифт с диска<input data-ps-type-file type="file" accept=".ttf,.otf,.woff2"></label><p>Только для этого сеанса. В QSTUDIO хранится имя, не файл: на другом ПК подключите тот же шрифт.</p></details></section>';
}
let psTypeMetrics=null;function psTypeLayoutFor(o){const ctx=psTypeMetrics||(psTypeMetrics=document.createElement('canvas').getContext('2d'));const widths=new Map();let last='';return layoutStudioText(o,(ch,r)=>{const f=studioTextFont(o,r);if(last!==f){ctx.font=f;last=f;}const k=f+'\n'+ch;if(!widths.has(k))widths.set(k,ctx.measureText(ch).width);return widths.get(k);});}
async function psTypeConfirmMissing(names){
 const absent=[...new Set(names||[])];if(!absent.length)return true;
 const count=absent.length,label=absent.slice(0,12).map(v=>esc(String(v))).join(', ')+(count>12?' и ещё '+(count-12):'');
 const choice=await qoPsModal('Не хватает шрифтов','<p>На этом компьютере недоступны: <strong>'+label+'</strong>.</p><p>Для просмотра будет использован Segoe UI (если его нет, системный шрифт). Переносы могут измениться. В проекте сохранятся исходные названия. Перед экспортом подключите исходные файлы или назначьте другой шрифт.</p>',[['cancel','Отмена'],['view','Открыть с заменой']]);
 return choice.id==='view';
}
function psTypeWarning(o){
 const layout=qoPhotoTextLayout(o),b=layout.bounds,maxY=b.y+b.h,over=b.x<0||b.y<0||b.x+b.w>qoPhotoCanvasW+.5||maxY>qoPhotoCanvasH+.5;
 const warnings=[];if(over)warnings.push('Часть текста за границей страницы и не попадёт в экспорт.');else if(layout.frameOverflow)warnings.push('Текст выше заданной рамки. Высота увеличена по содержимому.');if(!psTypeStatus(o.font||'Segoe UI'))warnings.push('Шрифт «'+esc(o.font)+'» недоступен. Замена: Segoe UI. Подключите исходный файл шрифта.');
 return warnings.length?'<p role="status" class="ps-type-warning">'+warnings.join(' ')+'</p>':'';
}
/* A stock heading has a known, authored slot. This helper is invoked only by
   an explicit text change, never by opening, loading, saving or rendering a file.
   Measure the retained face/runs against the same line breaker used for the PNG. */
const ps04HeadingTooLong='Заголовок не помещается в отведённую область. Сократи текст или увеличь рамку. Изменения не сохранены.';
function ps04ApplyTitleFit(o,value,slot,runs){
 if(!slot||o.tool!=='text'||!o.points?.length)return false;
 const base=o.size||30,top=o.points[0][1]-base,left=o.points[0][0];
 const width=Number(slot.width),height=Number(slot.height);
 if(!(width>=16&&width<=4096&&height>=8&&height<=10000))return false;
 const max=Math.min(base,Number(slot.maxSize)||base),min=Math.min(max,Math.max(12,Math.min(20,max*.35)));
 const draft={...o,text:value},styles=runs===undefined?(o.runs?psTypeRebaseRuns(o.text||'',value,o.runs):[]):runs;
 if(styles?.length)draft.runs=styles;else delete draft.runs;
 const fits=l=>l.contentHeight<=height+.1&&l.lines.every(x=>x.width<=width+.1);
 let size=base,box=draft.textBox;
 if(!fits(psTypeLayoutFor(draft))||(box&&(box.width>width+.1||box.height>height+.1))){
  box={...box,width,height};draft.textBox=box;
  const fitsAt=n=>fits(psTypeLayoutFor({...draft,size:n,points:[[left,top+n]]}));
  if(fitsAt(max))size=max;
  else{if(!fitsAt(min))return false;let lo=min,hi=max;for(let i=0;i<12;i++){const m=(lo+hi)/2;if(fitsAt(m))lo=m;else hi=m;}size=Math.max(min,Math.floor(lo*10)/10);}
 }
 o.text=value;o.size=size;o.points=[[left,top+size],...o.points.slice(1)];
 if(box)o.textBox=box;if(styles?.length)o.runs=styles;else delete o.runs;
 return true;
}
function psTypeEditStart(o,canvas){
 if(!o||o.locked||o.tool!=='text')return;psTypeReady();psTypeEditSession?.close(true);
 const original=structuredClone(o),draft=structuredClone(o),doc=document,box=doc.createElement('section'),art=doc.createElement('canvas'),input=doc.createElement('textarea'),bar=doc.createElement('div'),id=o.id;
 box.className='ps-inline-frame';box.setAttribute('aria-label','Редактирование надписи');input.className='qs-inline-text ps-inline-input';input.setAttribute('aria-label','Текст на холсте');input.maxLength=10000;input.spellcheck=false;input.value=draft.text;art.setAttribute('aria-hidden','true');bar.className='ps-type-tools';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Оформление фрагмента');
 bar.innerHTML='<span>Фрагмент</span>'+[['bold','Ж','Полужирный'],['italic','К','Курсив'],['underline','Ч','Подчёркнутый']].map(([key,title,label])=>'<button type="button" data-qo-command="tool" data-ps-inline="'+key+'" title="'+label+'" aria-label="'+label+'">'+title+'</button>').join('')+'<label title="Цвет фрагмента">Цвет <input type="color" aria-label="Цвет фрагмента" value="'+esc(o.color||'#18262c')+'"></label><button type="button" data-qo-command="primary" data-ps-inline="save" aria-label="Применить текст">Готово</button>';
 box.append(art,input);doc.body.append(box,bar);const stockSlot=typeof ps04TitleSlot==='function'?ps04TitleSlot(psLivePage(),o):null;let fitRejected=false;let finished=false,layout,rect,scaleX,scaleY,restoreSel=[0,draft.text.length],before=null,drawing=null,caretDrag=false;
 const point=(e)=>{const b=box.getBoundingClientRect(),theta=-(Number(draft.rotation)||0)*Math.PI/180,dx=e.clientX-(b.left+b.width/2),dy=e.clientY-(b.top+b.height/2);return [ (dx*Math.cos(theta)-dy*Math.sin(theta))/scaleX+rect.w/2+rect.x,(dx*Math.sin(theta)+dy*Math.cos(theta))/scaleY+rect.h/2+rect.y];};
 const hit=e=>{const [x,y]=point(e),line=layout.lines.reduce((a,b)=>Math.abs(a.y-(draft.size||30)*.4-y)<=Math.abs(b.y-(draft.size||30)*.4-y)?a:b);for(const c of line.cells)if(x<line.x+c.x+c.advance/2)return c.start;return line.end;};
 const paint=()=>{if(finished)return;const c=canvas.getBoundingClientRect();if(!canvas.isConnected||!c.width||qoPhotoObject()?.id!==id){close(true);return;}layout=psTypeLayoutFor(draft);rect=layout.bounds;scaleX=c.width/qoPhotoCanvasW;scaleY=c.height/qoPhotoCanvasH;const W=Math.max(1,rect.w*scaleX),H=Math.max(1,rect.h*scaleY),dpr=Math.max(1,Math.min(devicePixelRatio||1,2,4096/W,4096/H));Object.assign(box.style,{left:(c.left+rect.x*scaleX)+'px',top:(c.top+rect.y*scaleY)+'px',width:W+'px',height:H+'px',transform:'rotate('+(draft.rotation||0)+'deg)'});Object.assign(input.style,{font:studioTextFont({...draft,size:(draft.size||30)*scaleY}),lineHeight:String(draft.lineHeight??1.25),letterSpacing:(draft.spacing||0)*scaleX+'px'});const B=box.getBoundingClientRect();bar.style.left=Math.max(4,Math.min(innerWidth-bar.offsetWidth-4,B.left))+'px';bar.style.top=Math.max(4,Math.min(innerHeight-bar.offsetHeight-4,B.top>=bar.offsetHeight+6?B.top-bar.offsetHeight-4:B.bottom+4))+'px';art.width=Math.max(1,Math.ceil(W*dpr));art.height=Math.max(1,Math.ceil(H*dpr));const ctx=art.getContext('2d');ctx.scale(art.width/rect.w,art.height/rect.h);ctx.translate(-rect.x,-rect.y);const live=psLivePage(),transient={...live,strokes:live.strokes.map(v=>v.id===id?draft:v)};qoPsPaintPageContent(canvas.getContext('2d'),transient,false,qoPhotoImage);
 const a=input.selectionStart,b=input.selectionEnd,size=draft.size||30;if(a!==b){ctx.fillStyle='rgba(70,137,231,.32)';for(const l of layout.lines)for(const ch of l.cells)if(ch.start<b&&ch.end>a)ctx.fillRect(l.x+ch.x,l.y-size,ch.advance+Math.max(0,+draft.spacing||0),size*1.18);}
 else{let line=layout.lines.find(l=>a>=l.start&&a<=l.end)||layout.lines.at(-1),cell=line.cells.find(t=>a<=t.start);const x=line.x+(cell?.x??line.width);ctx.fillStyle=draft.color||'#17332a';ctx.fillRect(x,line.y-size,Math.max(1,1.3/scaleX),size*1.16);}
 };
 const defer=()=>{if(!drawing)drawing=requestAnimationFrame(()=>{drawing=null;paint();});};
 function close(cancel){if(finished)return;if(!cancel&&fitRejected){input.focus({preventScroll:true});status(ps04HeadingTooLong,true);return;}finished=true;document.removeEventListener('selectionchange',defer);document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',defer);window.removeEventListener('scroll',defer,true);if(drawing)cancelAnimationFrame(drawing);bar.remove();box.remove();psTypeEditSession=null;
 const target=qoPhotoStrokes.find(s=>s.id===id);if(!cancel&&target===o&&!o.locked&&(draft.text!==original.text||!psTypeSameRuns(draft.runs,original.runs))){qoPhotoSnapshot();o.text=draft.text;if(stockSlot&&draft.text!==original.text){o.size=draft.size;o.points=structuredClone(draft.points);if(draft.textBox)o.textBox={...draft.textBox};}if(draft.runs?.length)o.runs=draft.runs;else delete o.runs;qoPhotoRefresh();}if(canvas.isConnected)qoPhotoRender();if(!cancel)document.getElementById('qo-photo-canvas')?.focus({preventScroll:true});}
 function outside(e){if(e.target.closest?.('[data-ps-type],[data-ps03-font-trigger],.ps03-font-picker,.ps02-type-panel,.ps02-lib'))return;if(!box.contains(e.target)&&!bar.contains(e.target)){if(fitRejected){e.preventDefault();e.stopImmediatePropagation();}close(false);}}
 function apply(key,value){const [a,b]=restoreSel;if(a>=b){status('Сначала выделите нужный фрагмент надписи.',true);input.focus();return;}const run=(draft.runs||[]).find(r=>r.start<=a&&r.end>a);try{draft.runs=psTypeApplyRuns(draft.runs,a,b,{[key]:value??!(run?.[key]??draft[key])},draft.text.length);}catch(ex){status(ex.message,true);return;}input.focus({preventScroll:true});input.setSelectionRange(a,b);paint();}
 bar.addEventListener('pointerdown',e=>{restoreSel=[input.selectionStart,input.selectionEnd];if(e.target.closest('button'))e.preventDefault();});
 bar.addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.psInline;if(k==='save')close(false);else if(k)apply(k);});
 bar.querySelector('input').addEventListener('change',e=>apply('color',e.target.value));
 input.addEventListener('beforeinput',()=>{before=[input.selectionStart,input.selectionEnd];});
 input.addEventListener('input',()=>{const t=input.value.slice(0,10000);try{const rs=psTypeRebaseRuns(draft.text,t,draft.runs,before);fitRejected=false;
 if(stockSlot){const probe={...original,points:structuredClone(original.points)};if(ps04ApplyTitleFit(probe,t,stockSlot,rs)){draft.size=probe.size;draft.points=probe.points;if(probe.textBox)draft.textBox=probe.textBox;else delete draft.textBox;}else{fitRejected=true;status(ps04HeadingTooLong,true);}}
 draft.text=t;draft.runs=rs;input.setAttribute('aria-invalid',String(fitRejected));}catch(e){input.value=draft.text;status(e.message,true);}before=null;defer();});
 input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close(true);}else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();close(false);}else if((e.ctrlKey||e.metaKey)&&['b','i','u'].includes(e.key.toLowerCase())){e.preventDefault();restoreSel=[input.selectionStart,input.selectionEnd];apply({b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()]);}});
 input.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();input.focus({preventScroll:true});const i=hit(e);if(e.detail===2){let a=i,b=i;while(a&&/\S/u.test(draft.text[a-1]))a--;while(b<draft.text.length&&/\S/u.test(draft.text[b]))b++;input.setSelectionRange(a,b);restoreSel=[a,b];}else{const a=e.shiftKey?input.selectionStart:i;input.setSelectionRange(Math.min(a,i),Math.max(a,i));restoreSel=[a,i];caretDrag=true;input.setPointerCapture(e.pointerId);}defer();});
 input.addEventListener('pointermove',e=>{if(!caretDrag)return;const i=hit(e),a=restoreSel[0];input.setSelectionRange(Math.min(a,i),Math.max(a,i),i<a?'backward':'forward');defer();});input.addEventListener('pointerup',()=>{caretDrag=false;});input.addEventListener('pointercancel',()=>{caretDrag=false;});
 input.addEventListener('select',defer);document.addEventListener('selectionchange',defer);window.addEventListener('resize',defer);window.addEventListener('scroll',defer,true);document.addEventListener('pointerdown',outside,true);input.focus({preventScroll:true});input.select();psTypeEditSession={close,paint,id,draft,range:()=>input.selectionStart<input.selectionEnd?[input.selectionStart,input.selectionEnd]:null};paint();
}
function psTypeSameRuns(a,b){return JSON.stringify(a||[])===JSON.stringify(b||[]);}
function psTypeSetupEvents(){
 if(typeof document==='undefined')return;
 document.addEventListener('pointerover',e=>{const b=e.target.closest?.('[data-ps-type="face"],[data-ps-type="pair"]');if(b&&e.pointerType!=='touch'&&ps03PointerIntent(e,b))ps02ShowLook(b);});
 document.addEventListener('pointermove',e=>{const b=e.target.closest?.('[data-ps-type="face"],[data-ps-type="pair"]'),was=ps03CommittedHover;if(ps03PointerIntent(e,b)&&was&&b&&e.pointerType!=='touch')ps02ShowLook(b);},{passive:true});
 // Pointer exit cancels only its own preview; a keyboard-focused specimen stays live until focus is moved or cancelled.
 document.addEventListener('pointerout',e=>{const b=ps02Look?.button;if(ps02Look?.mode==='pointer'&&b&&b.contains(e.target)&&!b.contains(e.relatedTarget))ps02EndLook();});
 window.addEventListener('blur',()=>{ps02EndLook();ps03ClosePicker();});document.addEventListener('visibilitychange',()=>{if(document.hidden){ps02EndLook();ps03ClosePicker();}});
 document.addEventListener('pointerdown',e=>{if(ps03Picker&&!ps03Picker.box.contains(e.target)&&!ps03Picker.trigger.contains(e.target))ps03ClosePicker();if(ps02Look&&!ps02Look.button.contains(e.target))ps02EndLook();},true);
 // Real Tab/Shift+Tab and keyboard/programmatic focus in both catalogs use the same transient preview as arrows.
 // :focus-visible avoids translating an ordinary mouse click into a fresh keyboard preview of a committed fragment.
 document.addEventListener('focusin',e=>{const b=e.target.closest?.('button[data-ps-type="face"],button[data-ps-type="pair"]');if(b&&b.matches(':focus-visible')&&b.closest('.ps03-font-picker,.ps02-type-panel'))ps02ShowLook(b,'key');});
 document.addEventListener('focusout',e=>{if(ps02Look?.mode==='key'&&e.target===ps02Look.button)ps02EndLook();});
 document.addEventListener('scroll',e=>{if(ps02Look&&ps02Look.mode!=='key'&&e.target.contains?.(ps02Look.button)&&!ps02Look.button.matches(':hover'))ps02EndLook();},true);
 window.addEventListener('keydown',e=>{const scope=e.target.closest?.('.ps03-font-picker,.ps02-type-panel');
 // Escape within a specimen row cancels audition, even if its decode has failed or focus is on the favorite/details control.
 const rowFocus=page==='photo'&&scope&&e.target.matches?.('button[data-ps-type="face"],button[data-ps-type="pair"],button[data-ps-type="star02"],button[data-ps-type="specimen02"]');
 if(e.key==='Escape'&&(ps03Picker||ps02Look||rowFocus)){e.preventDefault();e.stopImmediatePropagation();ps02EndLook();if(ps03Picker)ps03ClosePicker(true);return;}
 if(!scope||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
 if(e.target.matches('input,select')&&!['ArrowDown','ArrowUp'].includes(e.key))return;const items=[...scope.querySelectorAll('button[data-ps-type="face"]:not(:disabled)')];if(!items.length)return;e.preventDefault();const i=items.indexOf(e.target),j=e.key==='Home'?0:e.key==='End'?items.length-1:e.key==='ArrowDown'?Math.min(i+1,items.length-1):Math.max(0,i===-1?items.length-1:i-1);
 items[j].focus({preventScroll:true});items[j].scrollIntoView({block:'nearest'});ps02ShowLook(items[j],'key');},true);
 document.addEventListener('change',e=>{if(e.target.matches?.('[data-ps-type-group]')){ps02TypeGroup=e.target.value;ps02RedrawType(e.target);}});
 document.addEventListener('input',e=>{const t=e.target;if(!t.matches?.('[data-ps-type-search]'))return;psTypeSearch=t.value;const f=t.closest('.ps-type-shelf')?.querySelector('.ps-type-faces');if(f)f.innerHTML=psTypeFontRows();});
 document.addEventListener('change',async e=>{const t=e.target;
 if(t.matches?.('[data-ps-type-filter]')){psTypeFilter=t.value;const list=t.closest('.ps-type-shelf')?.querySelector('.ps-type-faces');if(list)list.innerHTML=psTypeFontRows();}
 if(t.matches?.('[data-ps-type-file]')){const f=t.files[0];if(!f)return;try{const name=await psTypeImportFont(f);qoTextLayouts.clear();status('Подключён локально: '+name+'. Выбери его в каталоге, чтобы применить.');}catch(ex){status('Не удалось подключить шрифт: '+ex.message,true);}}
 });
 document.addEventListener('click',e=>{const trigger=e.target.closest?.('[data-ps03-font-trigger]');if(trigger&&page==='photo'){ps03OpenPicker(trigger);return;}const b=e.target.closest?.('[data-ps-type]');if(!b||page!=='photo')return;const key=b.dataset.psType,v=b.dataset.typeValue;if(key==='face'||key==='pair'){ps03CommittedHover={x:e.detail?e.clientX:ps03Pointer.x,y:e.detail?e.clientY:ps03Pointer.y,kind:key,value:v};}
 if(key==='fav'){const p=psTypePrefs();p.fav=p.fav.includes(v)?p.fav.filter(x=>x!==v):[...p.fav,v];psTypePersistPrefs();const l=b.closest('.ps-type-faces');if(l){l.innerHTML=psTypeFontRows();[...l.querySelectorAll('button')].find(x=>x.dataset.psType==='fav'&&x.dataset.typeValue===v)?.focus();}}
 if(key==='catalog'){if(typeof ps02LeftOpen==='function')ps02LeftOpen('text','fonts');}
 if(key==='specimen02'){ps02EndLook();const p=b.dataset.psKind==='pair'&&PS_TYPE_PAIRS.find(x=>x.name===v),face=p?p.heading:v,sample=ps02TypeSample(),probe=f=>'<div class="ps02-type-proof" style="font-family:&quot;'+esc(psTypeCSSFamily(f))+'&quot;">'+esc(sample)+'</div>';qoPsModal(v,'<p>'+esc(p?p.heading+' / '+p.body:v)+'</p>'+probe(face)+(p?probe(p.body):''),[['close','Закрыть']]);}
 if(key==='gothic03'){ps02TypeGroup=ps02TypeGroup==='Готические'?'all':'Готические';ps02RedrawType(b);}if(key==='view02'){ps02TypeDisplay=!ps02TypeDisplay;ps02RedrawType(b);}
 if(key==='star02'){const t=b.dataset.psKind;if(typeof psLibStar==='function')try{psLibStar(t,v,ps02ChooseList(({font:'fonts',pair:'pairs',composition:'compositions'})[t]).find(x=>x.id===v)?.name||v);}catch(err){status('Избранное не сохранено: '+err.message,true);}ps02RedrawType(b);}
 if(key==='composition')ps02TypeInvoke('composition',v);
 if(key==='equation-edit'){const o=qoPhotoStrokes.find(t=>t.id===v);if(o)psTypeEditEquation(o);}
 if(key==='pair'){ps02TypeInvoke('pair',v);if(b.isConnected)ps02RedrawType(b);}
 if(key==='pair-page'){ps02TypeInvoke('pair',v,{whole:true});}
 if(key==='face')ps02TypeInvoke('font',v);
 if(key==='edit'){const o=qoPhotoObject();if(o?.tool==='text')psTypeEditStart(o,document.getElementById('qo-photo-canvas'));}
 });
}
psTypeSetupEvents();

