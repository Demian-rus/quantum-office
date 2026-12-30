/* Read-only export of an Ink bank manuscript. Nothing here commits a Notebook
   revision, touches bank storage, prints a live editor or captures its chrome. */
const QuantumInkScienceExport=(()=>{
 'use strict';
 const ns='http://www.w3.org/2000/svg',xhtml='http://www.w3.org/1999/xhtml',W=210,H=297,mm=96/25.4,pt=72/25.4;
 const svg=(doc,tag)=>doc.createElementNS(ns,tag);
 const blobData=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Не удалось прочитать ресурс'));r.readAsDataURL(blob);});
 const maxPages=50,maxBytes=96*1024*1024;
 function exportBudget(){let used=0;return n=>{used+=n;if(used>maxBytes)throw Error('Размер экспорта превышает 96 МиБ. Сохраните текущий лист отдельно.');};}
 const png=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Не удалось записать PNG')),'image/png'));
 // A canvas encoder writes default screen density. Preserve the intended A4
 // print size as well as actual pixel dimensions in exported PNG files.
 async function printPNG(c){
  const bytes=new Uint8Array(await (await png(c)).arrayBuffer()),chunk=new Uint8Array(21),cv=new DataView(chunk.buffer),parts=[bytes.subarray(0,8)];
  cv.setUint32(0,9);chunk.set([112,72,89,115],4);cv.setUint32(8,11811);cv.setUint32(12,11811);chunk[16]=1;
  let crc=-1;for(const value of chunk.subarray(4,17)){crc^=value;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}cv.setUint32(17,(crc^-1)>>>0);
  const view=new DataView(bytes.buffer);for(let pos=8;pos<bytes.length;){const n=view.getUint32(pos),end=pos+12+n,tag=String.fromCharCode(...bytes.subarray(pos+4,pos+8));if(tag!=='pHYs')parts.push(bytes.subarray(pos,end));if(tag==='IHDR')parts.push(chunk);pos=end;}
  return new Blob(parts,{type:'image/png'});
 }
 function canvas(dpi){const c=document.createElement('canvas');c.width=Math.round(W*dpi/25.4);c.height=Math.round(H*dpi/25.4);return c;}
 async function resourceURL(url,base){
  if(url.startsWith('data:'))return url;
  const u=new URL(url,base);if(u.protocol!=='blob:'&&u.origin!==location.origin)throw Error('Экспорт: внешний ресурс недоступен автономно.');
  const r=await fetch(u.href);if(!r.ok)throw Error('Не удалось прочитать встроенный ресурс');return blobData(await r.blob());
 }
 async function portableImages(root){
  for(const node of root.querySelectorAll('img,image')){
   const html=node.localName==='img',att=html?'src':'href',u=node.getAttribute(att)||node.getAttributeNS('http://www.w3.org/1999/xlink','href');
   if(u&&!u.startsWith('data:')){node.setAttribute(att,await resourceURL(u,node.baseURI));if(!html)node.removeAttributeNS('http://www.w3.org/1999/xlink','href');}
  }
 }
 const fontCache=new WeakMap();
 function fonts(doc){
  if(fontCache.has(doc))return fontCache.get(doc);
  const p=(async()=>{const all=[];for(const sheet of doc.styleSheets){for(const rule of sheet.cssRules){if(rule.type!==CSSRule.FONT_FACE_RULE)continue;
   let text=rule.cssText;const urls=[...text.matchAll(/url\((["']?)(.*?)\1\)/g)];
   for(const match of urls){if(match[2].startsWith('data:'))continue;const data=await resourceURL(match[2],sheet.href||doc.baseURI);text=text.replace(match[0],'url("'+data+'")');}
   all.push(text);
  }}return [...new Set(all)].join('\n');})();fontCache.set(doc,p);return p;
 }
 // Copy resolved publication styles, not user HTML. Explicit styles keep
 // MathML, tables, figure layout and line breaks in Chromium's own renderer.
 const props=('display position box-sizing width height min-width max-width min-height max-height top right bottom left margin padding border border-radius '+
  'grid-template-columns grid-template-rows grid-auto-flow grid-column grid-row column-gap row-gap align-items align-self justify-content justify-self '+
  'flex-direction flex-wrap flex-grow flex-shrink flex-basis order vertical-align float clear overflow overflow-wrap word-break white-space text-wrap '+
  'font-family font-size font-weight font-style font-variant-numeric font-variant-ligatures font-feature-settings line-height letter-spacing word-spacing color '+
  'background-color background-image background-position background-size background-repeat background-clip text-align text-indent text-decoration text-transform '+
  'writing-mode direction visibility opacity object-fit object-position aspect-ratio border-collapse border-spacing table-layout list-style-type list-style-position '+
  'transform transform-origin clip-path fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray fill-rule paint-order').split(' ');
 function styledCopy(source){
  const copy=source.cloneNode(true),a=[source,...source.querySelectorAll('*')],b=[copy,...copy.querySelectorAll('*')],win=source.ownerDocument.defaultView;
  const pseudos=[];
  for(let i=0;i<a.length;i++){
   const s=win.getComputedStyle(a[i]),dst=b[i];for(const k of props){const value=s.getPropertyValue(k);if(value)dst.style.setProperty(k,value);}
   for(const pseudo of ['::before','::after']){
    const ps=win.getComputedStyle(a[i],pseudo);if(ps.content==='none'||ps.content==='normal')continue;
    dst.setAttribute('data-ise-node',String(i));pseudos.push('[data-ise-node="'+i+'"]'+pseudo+'{content:'+ps.content+';'+props.map(k=>k+':'+ps.getPropertyValue(k)).join(';')+'}');
   }
  }
  copy.querySelectorAll('script,.ink-layer,.ink-preview').forEach(e=>e.remove());
  copy.style.cssText+=';margin:0!important;position:relative!important;left:0!important;top:0!important;transform:none!important;box-shadow:none!important;border:none!important;background:white!important;width:'+W*mm+'px!important;height:'+H*mm+'px!important;';
  return {copy,pseudos:pseudos.join('\n')};
 }
 async function drawSVG(ctx,root,w,h){
  // Chromium allows readback of a self-contained SVG data-URI (unlike a blob
  // URL containing foreignObject). No script or reference to online fonts.
  const text=new XMLSerializer().serializeToString(root),url=await blobData(new Blob([text],{type:'image/svg+xml;charset=utf-8'}));
  const img=new Image();img.src=url;await img.decode();ctx.drawImage(img,0,0,w,h);
 }
 async function condition(c,s,index){
  if(!s.sheets[index])return;
  const sheet=s.doc.querySelector('[data-ink-page="'+index+'"]');if(!sheet)throw Error('Лист условия не найден');
  // Do not change editor zoom, scroll or selection. The prepared sheet has
  // physical mm dimensions; computed CSS widths are logical pixels.
  const {copy,pseudos}=styledCopy(sheet),doc=sheet.ownerDocument;await portableImages(copy);
  const root=svg(doc,'svg');root.setAttribute('width',c.width);root.setAttribute('height',c.height);root.setAttribute('viewBox','0 0 '+W*mm+' '+H*mm);
  const f=svg(doc,'foreignObject');f.setAttribute('width','100%');f.setAttribute('height','100%');
  const box=doc.createElementNS(xhtml,'div'),style=doc.createElementNS(xhtml,'style');style.textContent=await fonts(doc)+'\n'+pseudos;
  box.append(style,copy);f.append(box);root.append(f);await drawSVG(c.getContext('2d'),root,c.width,c.height);
 }
 async function inkLayer(s,i,grid,publisher){
  const tmp=document.createElement('div'),page=s.book.model.pages[i];tmp.dataset.inkSheetProfile=String(s.profile||3);
  const root=publisher.overlay(tmp,publisher.bottom(s.layout[i]),page.inkPaperStyle);
  root.removeAttribute('class');if(!grid)root.replaceChildren();
  for(const obj of page.strokes){if(obj.tool==='image')root.append(QuantumInkImageView.create(obj,s.resources.get(obj.resource.key),document));
   else root.insertAdjacentHTML('beforeend',QuantumInk.publishStroke(obj));}
  await portableImages(root);return root;
 }
 async function render(s,index,opts,publisher,dpi){
  const c=canvas(dpi),cx=c.getContext('2d');if(!opts.transparent||opts.layer!=='solution'||opts.format!=='png'){cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);}
  if(opts.layer==='full')await condition(c,s,index);
  const ink=await inkLayer(s,index,opts.grid,publisher);ink.setAttribute('width',c.width);ink.setAttribute('height',c.height);
  if(ink.childElementCount)await drawSVG(cx,ink,c.width,c.height);
  return c;
 }
 function dashOf(node){
  if(!node.hasAttribute('stroke-dasharray'))return undefined;
  const raw=node.getAttribute('stroke-dasharray').trim();
  const values=raw.split(/[\s,]+/);
  if(!raw||values.length>32||values.some(v=>!/^\d*\.?\d+(?:e[+-]?\d+)?$/i.test(v)))return null;
  const a=values.map(Number);return a.some(n=>n>0)&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=1000)?a:null;
 }
 function simple(node){
  if(node.children.length||!['path','circle'].includes(node.localName))return false;
  const allowed=['d','r','cx','cy','stroke','stroke-width','fill','stroke-linecap','stroke-linejoin','stroke-dasharray','class','data-ink-shape','fill-rule','opacity','fill-opacity','stroke-opacity','style'];
  if([...node.attributes].some(a=>!allowed.includes(a.name)))return false;
  if(node.hasAttribute('stroke-dasharray')&&(node.localName!=='path'||!dashOf(node)))return false;
  if(node.hasAttribute('fill-rule')&&node.getAttribute('fill-rule')!=='nonzero')return false;
  if(node.style.length&&!(node.style.length===1&&node.style.mixBlendMode==='multiply'))return false;
  const color=v=>v==='none'||/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v);
  return [node.getAttribute('fill')||'#000',node.getAttribute('stroke')||'none'].every(color);
 }
 function pdfVector(n,p,L){
  function rgb(v){if(v==='none')return undefined;let hex=v.slice(1);if(hex.length===3)hex=[...hex].map(s=>s+s).join('');return L.rgb(...[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255));}
  const fill=rgb(n.getAttribute('fill')||'#000'),stroke=rgb(n.getAttribute('stroke')||'none'),opacity=Number(n.getAttribute('opacity')||1),width=Number(n.getAttribute('stroke-width')||1);
  const props={color:fill,borderColor:stroke,opacity:opacity*Number(n.getAttribute('fill-opacity')||1),borderOpacity:opacity*Number(n.getAttribute('stroke-opacity')||1),...(n.style.mixBlendMode==='multiply'?{blendMode:L.BlendMode.Multiply}:{})};
  if(n.localName==='circle'){p.drawCircle({x:+n.getAttribute('cx')*pt,y:(H-+n.getAttribute('cy'))*pt,size:+n.getAttribute('r')*pt,borderWidth:stroke?width*pt:0,...props});return;}
  // pdf-lib lives in the outer Office window. Its Array validator is realm-specific.
  // Make a fresh native-realm array without touching the document's page cache.
  const svgDash=dashOf(n),pdfDash=svgDash?p.doc.getPages().slice(0,0).concat(...svgDash):undefined;
  p.pushOperators(L.pushGraphicsState(),L.setLineJoin(n.getAttribute('stroke-linejoin')==='round'?1:0));
  p.drawSvgPath(n.getAttribute('d'),{x:0,y:H*pt,scale:pt,borderWidth:stroke?width:0,borderDashArray:pdfDash,borderLineCap:n.getAttribute('stroke-linecap')==='round'?L.LineCapStyle.Round:L.LineCapStyle.Butt,...props});
  p.pushOperators(L.popGraphicsState());
 }
 // A searchable overlay is derived only from visible HTML condition words on
 // this sheet, never from answers, hidden editors, MathML annotations or OCR.
 // Leave complex typography painted by Chromium; text is PDF rendering mode 3.
 function conditionWords(sheet){
  const doc=sheet.ownerDocument,win=doc.defaultView,box=sheet.getBoundingClientRect();if(!(box.width>0&&box.height>0))return [];
  const sx=W*pt/box.width,sy=H*pt/box.height,words=[],range=doc.createRange(),walk=doc.createTreeWalker(sheet,4);
  let count=0;function add(text,r){if(!text||r.width<=0||r.height<=0||r.top<box.top-.5||r.bottom>box.bottom+.5||r.left<box.left-.5||r.right>box.right+.5)return;
   words.push({text,x:(r.left-box.left)*sx,y:(box.bottom-r.bottom+r.height*.2)*sy,w:r.width*sx,h:r.height*sy});}
  while(walk.nextNode()){const n=walk.currentNode,el=n.parentElement;if(!el||!el.closest('.qw-task-flow,.qw-task-heading')||el.closest('svg,math,script,style,[hidden],[aria-hidden=true],.ink-layer,.ink-preview'))continue;
   if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;const cs=win.getComputedStyle(el);if(cs.visibility!=='visible'||cs.display==='none'||cs.writingMode!=='horizontal-tb'||cs.direction==='rtl'||Number(cs.opacity)===0)continue;
   for(const m of n.data.matchAll(/\S+/gu)){const text=m[0];count+=text.length;if(count>60000)return words;
    range.setStart(n,m.index);range.setEnd(n,m.index+text.length);
    const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
    if(rects.length===1){add(text,rects[0]);continue;}
    // An exceptionally long word can wrap. Keep each fragment on its own line.
    let part='',last=null,offset=m.index;function flush(){if(last)add(part,last);last=null;part='';}
    for(const ch of text){range.setStart(n,offset);offset+=ch.length;range.setEnd(n,offset);const r=range.getBoundingClientRect();if(!r.width||!r.height){flush();continue;}
     if(last&&(Math.abs(last.top-r.top)>1||r.left<last.left-1))flush();part+=ch;last=last?{top:last.top,bottom:r.bottom,left:last.left,right:r.right,width:r.right-last.left,height:r.bottom-last.top}:r;
    }flush();
   }
  }return words;
 }
 function pdfConditionText(words,page,pdf,L,account){
  if(!words.length)return;
  // A tiny Type3 map with a no-paint glyph supplies Unicode without adding a
  // second font renderer, changing the visible sheet, or shipping a font online.
  const ctx=pdf.context,maps=[],codes=new Map(),hex2=n=>n.toString(16).padStart(2,'0'),utf16=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i).toString(16).padStart(4,'0')).join('');
  for(const w of words)for(const ch of w.text)if(!codes.has(ch)){
   if(!maps.length||maps[maps.length-1].length>=220)maps.push([]);
   const m=maps[maps.length-1];m.push(ch);codes.set(ch,{group:maps.length-1,code:m.length});
  }
  const proc=ctx.register(ctx.stream('1000 0 0 -200 1000 800 d1\n')),names=[];
  for(const chars of maps){
   const lines=['/CIDInit /ProcSet findresource begin','12 dict begin','begincmap','/CIDSystemInfo << /Registry (QO) /Ordering (Unicode) /Supplement 0 >> def','/CMapName /QOCondition def','/CMapType 2 def','1 begincodespacerange','<00> <FF>','endcodespacerange'];
   for(let k=0;k<chars.length;k+=100){const part=chars.slice(k,k+100);lines.push(part.length+' beginbfchar',...part.map((ch,j)=>'<'+hex2(k+j+1)+'> <'+utf16(ch)+'>'),'endbfchar');}
   lines.push('endcmap','CMapName currentdict /CMap defineresource pop','end','end');
   const charNames=chars.map((_,i)=>'qo'+(i+1)),procs=Object.fromEntries(charNames.map(k=>[k,proc]));
   const ref=ctx.register(ctx.obj({Type:'Font',Subtype:'Type3',FontBBox:[0,-200,1000,800],FontMatrix:[.001,0,0,.001,0,0],CharProcs:procs,
    Encoding:{Type:'Encoding',Differences:[1,...charNames]},FirstChar:1,LastChar:chars.length,Widths:chars.map(()=>1000),Resources:{},
    ToUnicode:ctx.register(ctx.flateStream(lines.join('\n')))}));
   names.push(page.node.newFontDictionary('QOFind',ref));
  }
  page.pushOperators(L.pushGraphicsState(),L.beginText(),L.setTextRenderingMode(3));
  for(const w of words){const a=[...w.text],advance=w.w/a.length;let start=0;
   while(start<a.length){const group=codes.get(a[start]).group;let end=start,hex='';
    while(end<a.length&&codes.get(a[end]).group===group){hex+=hex2(codes.get(a[end]).code);end++;}
    page.pushOperators(L.setFontAndSize(names[group],1),L.setTextMatrix(advance,0,0,w.h,w.x+advance*start,w.y),L.showText(L.PDFHexString.of(hex)));start=end;
   }account(96+a.length*3);
  }
  page.pushOperators(L.endText(),L.popGraphicsState());
 }
 async function pdfPage(s,i,opts,ui,pdf,L,account){
  const p=pdf.addPage();p.setSize(W*pt,H*pt);
  async function embed(c){const blob=await png(c);account(blob.size);const img=await pdf.embedPng(await blobData(blob));await img.embed();p.drawImage(img,{x:0,y:0,width:W*pt,height:H*pt});c.width=c.height=1;}
  if(opts.layer==='full'&&s.sheets[i]){
   const c=canvas(300),cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);await condition(c,s,i);await embed(c);const sheet=s.doc.querySelector('[data-ink-page="'+i+'"]');if(sheet)pdfConditionText(conditionWords(sheet),p,pdf,L,account);
  }
  const layer=await inkLayer(s,i,opts.grid,ui.publisher),batch=layer.cloneNode(false);
  async function flush(){if(!batch.childElementCount)return;const c=canvas(300);batch.setAttribute('width',c.width);batch.setAttribute('height',c.height);await drawSVG(c.getContext('2d'),batch,c.width,c.height);await embed(c);batch.replaceChildren();}
  for(const n of [...layer.children]){if(simple(n)){account((n.getAttribute('d')?.length||16)*2);await flush();pdfVector(n,p,L);}else batch.append(n);}
  await flush();
 }
 function install(ui){
  if(document.getElementById('ink-science-export'))return;
  const $=id=>document.getElementById(id),button=document.createElement('button');button.id='ink-science-export';button.dataset.qoCommand='launch';button.setAttribute('aria-haspopup','dialog');button.type='button';button.textContent='Экспорт';button.title='Предпросмотр и сохранение решения в PNG или PDF';$('edit').append(button);
  const d=document.createElement('dialog');d.id='ise-dialog';d.setAttribute('aria-labelledby','ise-title');
  d.innerHTML='<header><b id="ise-title">Экспорт решения</b><button type="button" id="ise-close" data-qo-command="tool" aria-label="Закрыть">×</button></header><div class="ise-body"><aside><label>Формат<select id="ise-format"><option value="pdf">PDF</option><option value="png">PNG · 300 dpi</option></select></label><label>Листы<select id="ise-range"><option value="current">Текущий лист</option><option value="all">Все листы</option></select></label><label>Содержимое<select id="ise-layer"><option value="full">Условие и решение</option><option value="solution">Только решение</option></select></label><label class="qo-choice ise-check"><input type="checkbox" id="ise-grid"><span>Включить клетку</span></label><label class="qo-choice ise-check" id="ise-alpha-row" hidden><input type="checkbox" id="ise-alpha"><span>Прозрачный фон</span></label><p id="ise-tip"></p><label>Предпросмотр листа<select id="ise-page"></select></label></aside><div class="ise-proof"><canvas id="ise-preview" aria-label="Предпросмотр выбранного листа"></canvas></div></div><footer><span id="ise-status" role="status"></span><button type="button" id="ise-save" data-qo-command="primary">Сохранить…</button></footer>';
  const css=document.createElement('style');css.textContent='#ise-dialog{font:14px/1.4 system-ui;color:var(--fg,#253330);background:var(--panel,white);border:1px solid var(--edge,#bdcfc9);border-radius:8px;padding:0;width:min(760px,94vw);max-height:92vh;overflow:auto}#ise-dialog::backdrop{background:#10231f66}#ise-dialog header,#ise-dialog footer{position:static;display:flex;align-items:center;justify-content:space-between;padding:10px 16px;gap:12px;background:transparent}#ise-dialog header{color:inherit;border-bottom:1px solid var(--edge,#ccc)}#ise-title{color:inherit}#ise-dialog #ise-close{color:var(--fg,#253330);background:var(--panel,white);border:1px solid var(--edge,#bdcfc9);font:20px/1 system-ui}#ise-dialog footer{border-top:1px solid var(--edge,#ccc)}.ise-body{display:grid;grid-template-columns:minmax(150px,33%) minmax(0,1fr);gap:10px;padding:14px}.ise-body aside{position:static;width:auto;display:flex;flex-direction:column;gap:12px}.ise-body label{display:grid;gap:4px}.ise-body .ise-check{display:flex;align-items:center}.ise-body select{width:100%}.ise-proof{display:grid;place-items:center;background:#dfe5e7;padding:8px;min-height:180px}.ise-proof canvas{width:auto;height:auto;max-height:60vh;max-width:100%;background:#fff;box-shadow:0 1px 5px #0002}#ise-tip,#ise-status{font-size:12px;margin:0}#ise-save{background:var(--qo-accent-fill,var(--accent,#155b4c));color:var(--qo-on-accent,#fff)}';
  document.head.append(css);document.body.append(d);
  let gen=0,saving=false,ready=false;
  const selected=()=>({format:$('ise-format').value,range:$('ise-range').value,layer:$('ise-layer').value,grid:$('ise-grid').checked,transparent:$('ise-format').value==='png'&&$('ise-layer').value==='solution'&&$('ise-alpha').checked});
  const pages=()=>selected().range==='all'?ui.getSession().book.model.pages.map((_,i)=>i):[ui.activeIndex()];
  const state=text=>$('ise-status').textContent=text;
  function choices(){const a=pages(),old=Number($('ise-page').value);$('ise-page').replaceChildren(...a.map(i=>new Option('Лист '+(i+1),String(i))));$('ise-page').value=String(a.includes(old)?old:a[0]);}
  async function preview(){const id=++gen,opts=selected();$('ise-alpha-row').hidden=!(opts.format==='png'&&opts.layer==='solution');$('ise-alpha-row').style.display=$('ise-alpha-row').hidden?'none':'';ready=false;$('ise-save').disabled=true;state('Подготовка предпросмотра…');$('ise-tip').textContent=opts.format==='png'&&pages().length>1?'Каждый лист будет отдельным PNG в одном ZIP.':opts.format==='pdf'?'A4. Поиск по печатному тексту условия; штрихи и сетка векторные. Формулы и сложная графика отображаются с разрешением 300 dpi.':'A4 · 2480 × 3508 пикселей.';
   try{const c=await render(ui.getSession(),Number($('ise-page').value),opts,ui.publisher,85);if(id!==gen||!d.open)return;
    const target=$('ise-preview');target.style.background=opts.transparent?'repeating-conic-gradient(#dde2e4 0 25%,#fff 0 50%) 0 0/14px 14px':'';target.width=c.width;target.height=c.height;target.getContext('2d').drawImage(c,0,0);ready=true;$('ise-save').disabled=false;state('Предпросмотр готов');
   }catch(e){if(id===gen)state('Предпросмотр: '+e.message);}}
  button.onclick=()=>{$('ise-grid').checked=!!$('print-grid')?.checked;choices();d.showModal();preview();};
  for(const sel of ['ise-format','ise-range','ise-layer','ise-grid','ise-alpha','ise-page'])$(sel).onchange=()=>{if(sel==='ise-range')choices();preview();};
  d.oncancel=e=>{if(saving)e.preventDefault();};d.onclose=()=>{gen++;button.focus();};
  $('ise-close').onclick=()=>{if(!saving)d.close();};
  $('ise-save').onclick=async()=>{if(!ready||saving)return;saving=true;const opts=selected(),all=pages(),s=ui.getSession(),name='Решение-'+s.task.number+'-'+(opts.layer==='full'?'лист':'рукопись'),fields=[...d.querySelectorAll('button,select,input')];fields.forEach(n=>n.disabled=true);
   try{if(all.length>maxPages)throw Error('В одном файле можно сохранить до 50 листов. Выберите текущий лист.');const account=exportBudget();let blob,filename;const L=opts.format==='pdf'?ui.office.pdf():null,pdf=L?await L.PDFDocument.create():null,zip=!pdf&&all.length>1?new (ui.office.zip())():null;if(pdf){pdf.setTitle(name);pdf.setCreator('Quantum Office · Ink');}
    for(const [j,i] of all.entries()){state('Лист '+(j+1)+' из '+all.length+'…');if(pdf){await pdfPage(s,i,opts,ui,pdf,L,account);continue;}const c=await render(s,i,opts,ui.publisher,300);blob=await printPNG(c);account(blob.size);c.width=c.height=1;
     const item=name+'-'+String(i+1).padStart(2,'0')+'.png';if(zip)zip.file(item,(await blobData(blob)).split(',')[1],{base64:true});else filename=item;}
    if(pdf){blob=new Blob([await pdf.save()],{type:'application/pdf'});filename=name+'.pdf';}else if(zip){blob=await zip.generateAsync({type:'blob',compression:'STORE'});filename=name+'.zip';}
    if(blob.size>maxBytes)throw Error('Файл превышает 96 МиБ. Сохраните текущий лист отдельно.');
    const result=await ui.office.saveInkExport(filename,blob);if(result===false){state('Сохранение отменено');return;}
    d.close();window.dispatchEvent(new CustomEvent('qo-ink-exported',{detail:{format:opts.format,pages:all.length}}));ui.message(result===true?'Файл сохранён: '+filename:'Запрошено скачивание: '+filename);
   }catch(e){state('Ошибка экспорта: '+e.message);}finally{saving=false;fields.forEach(n=>n.disabled=false);}
  };
 }
 return {install};
})();