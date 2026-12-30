/* TASK132: offline DOCX interchange for Quantum Writer. Works with bundled JSZip. */
const QO_DOCX_NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const QO_DOCX_REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const QO_DOCX_PKGREL='http://schemas.openxmlformats.org/package/2006/relationships';
const QO_DOCX_CT='http://schemas.openxmlformats.org/package/2006/content-types';
const qoDocxEscape=value=>String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const qoDocxChildren=(el,name)=>Array.from(el?.children||[]).filter(x=>x.localName===name);
const qoDocxChild=(el,name)=>qoDocxChildren(el,name)[0]||null;
const qoDocxDesc=(el,name)=>Array.from(el?.getElementsByTagNameNS?.(QO_DOCX_NS,name)||[]);
const qoDocxAttr=(el,name)=>el?.getAttributeNS?.(QO_DOCX_NS,name)||el?.getAttribute?.('w:'+name)||el?.getAttribute?.(name)||'';
const qoDocxXml=(raw)=>{const document=new DOMParser().parseFromString(raw,'application/xml');if(document.querySelector('parsererror'))throw Error('Повреждён XML внутри DOCX');return document;};
const qoDocxColor=(color)=>{
 const value=String(color||'').trim(),m=value.match(/^#([0-9a-f]{6})$/i)||value.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
 if(!m)return null;
 if(m.length===2)return m[1].toUpperCase();
 return m.slice(1).map(v=>Math.min(255,Number(v)).toString(16).padStart(2,'0')).join('').toUpperCase();
};
function qoDocxRelationships(items){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
 '<Relationships xmlns="'+QO_DOCX_PKGREL+'">'+items.map(x=>'<Relationship Id="'+x.id+'" Type="'+x.type+'" Target="'+qoDocxEscape(x.target)+'"'+(x.external?' TargetMode="External"':'')+'/>').join('')+'</Relationships>';}
function qoDocxParagraphMetrics(node){
 const read=(s,unit,low,high)=>{const match=new RegExp('^([+-]?(?:\\d+)(?:\\.\\d+)?)'+unit+'$').exec(s||'');
  if(!match)return null;const n=Number(match[1]);return Number.isFinite(n)&&n>=low&&n<=high?n:null;};
 return {left:read(node.style?.marginLeft,'mm',0,50),first:read(node.style?.textIndent,'mm',-20,30),
  before:read(node.style?.marginTop,'pt',0,48),after:read(node.style?.marginBottom,'pt',0,48)};
}
function qoDocxParagraph(runHtml,tag='p',opts={}){
 const head=/^h[123]$/.test(tag)?'<w:pStyle w:val="Heading'+tag[1]+'"/>':tag==='blockquote'?'<w:pStyle w:val="Quote"/>':'';
 const align=opts.align&&['left','center','right','justify'].includes(opts.align)?'<w:jc w:val="'+(opts.align==='justify'?'both':opts.align)+'"/>':'';
 const list=opts.list?'<w:numPr><w:ilvl w:val="'+Math.min(6,opts.depth||0)+'"/><w:numId w:val="'+(opts.list==='ol'?2:1)+'"/></w:numPr>':'';
 const units=mm=>Math.round(mm*1440/25.4);
 const hasIndent=opts.left!==null&&opts.left!==undefined||opts.first!==null&&opts.first!==undefined;
 const left=opts.left??0,first=opts.first??0;
 const indent=hasIndent?'<w:ind w:left="'+units(left)+'"'+(first<0?' w:hanging="'+units(-first)+'"':' w:firstLine="'+units(first)+'"')+'/>':'';
 const hasSpacing=opts.before!==null&&opts.before!==undefined||opts.after!==null&&opts.after!==undefined;
 const spacing=hasSpacing?'<w:spacing'+(opts.before!=null?' w:before="'+Math.round(opts.before*20)+'"':'')+(opts.after!=null?' w:after="'+Math.round(opts.after*20)+'"':'')+'/>' :'';
 return '<w:p><w:pPr>'+head+align+list+indent+spacing+'</w:pPr>'+runHtml+'</w:p>';
}
function qoDocxRunProps(state){const props=[];
 if(state.b)props.push('<w:b/>');if(state.i)props.push('<w:i/>');if(state.u)props.push('<w:u w:val="single"/>');if(state.s)props.push('<w:strike/>');
 if(state.color)props.push('<w:color w:val="'+state.color+'"/>');
 if(state.highlight)props.push('<w:shd w:fill="'+state.highlight+'"/>');
 if(state.vert)props.push('<w:vertAlign w:val="'+state.vert+'"/>');
 if(state.size)props.push('<w:sz w:val="'+Math.round(state.size*1.5)+'"/>');
 return props.length?'<w:rPr>'+props.join('')+'</w:rPr>':'';
}
const QO_DOCX_MATH='http://schemas.openxmlformats.org/officeDocument/2006/math';
// Serialize the real symbolic source, never the alternative MathML presentation or its textContent.
function qoDocxMathXML(n,roman=false){
 const wrap=(t,xml)=>'<m:'+t+'>'+xml+'</m:'+t+'>',value=(t,v)=>'<m:'+t+' m:val="'+qoDocxEscape(v)+'"/>',
  emit=(node,style=roman)=>qoDocxMathXML(node,style),slot=(t,node)=>wrap(t,emit(node)),
  delim=(l,r,xml)=>wrap('d',wrap('dPr',value('begChr',l)+value('endChr',r))+wrap('e',xml));
 switch(n.t){
  case 'row':{if(!roman)return n.list.map(ch=>emit(ch)).join('');let xml='',literal='';const flush=()=>{if(literal){xml+=emit({t:'text',v:literal});literal='';}};for(const ch of n.list){if(ch.t==='text')literal+=ch.v;else{flush();xml+=emit(ch);}}flush();return xml;}
  case 'text':return wrap('r',(roman?'<m:rPr><m:nor/></m:rPr>':'')+'<m:t xml:space="preserve">'+qoDocxEscape(n.v)+'</m:t>');
  case 'upright':return emit(n.a,true);
  case 'frac':return wrap('f',slot('num',n.a)+slot('den',n.b));
  case 'binom':return delim('(',')',wrap('f',wrap('fPr',value('type','noBar'))+slot('num',n.a)+slot('den',n.b)));
  case 'sup':return wrap('sSup',slot('e',n.a)+slot('sup',n.b));
  case 'sub':return wrap('sSub',slot('e',n.a)+slot('sub',n.b));
  case 'subsup':return wrap('sSubSup',slot('e',n.a)+slot('sub',n.b)+slot('sup',n.c));
  case 'sqrt':return wrap('rad',wrap('radPr',value('degHide','1'))+'<m:deg/>'+slot('e',n.a));
  case 'root':return wrap('rad',slot('deg',n.b)+slot('e',n.a));
  case 'bar':return wrap('bar',wrap('barPr',value('pos','top'))+slot('e',n.a));
  case 'vec':return wrap('acc',wrap('accPr',value('chr','\u20d7'))+slot('e',n.a));
  case 'fence':return delim(n.left,n.right,emit(n.a));
  case 'cases':case 'aligned':return delim(n.t==='cases'?'{':'[','',wrap('eqArr',n.rows.map(row=>slot('e',row)).join('')));
  default:throw Error('Эту формулу нельзя корректно представить в DOCX: '+n.t);
 }
}
// Deliberately bounded OMML subset: unknown structure aborts instead of silently changing meaning.
function qoDocxMathSource(root){
 const fail=why=>{throw Error('Неподдерживаемая формула OMML ('+why+'). Документ не импортирован.');},
  items=n=>Array.from(n?.children||[]),is=(n,k)=>n?.namespaceURI===QO_DOCX_MATH&&n.localName===k,
  all=(n,k)=>items(n).filter(c=>is(c,k)),single=(n,k)=>{const a=all(n,k);if(a.length!==1)fail(k);return a[0];},
  prop=(n,k,key,d=null)=>all(all(n,k)[0],key)[0]?.getAttributeNS?.(QO_DOCX_MATH,'val')??d,
  check=(n,names)=>{for(const c of items(n))if(c.namespaceURI!==QO_DOCX_MATH||!names.includes(c.localName))fail(c.localName);},
  group=s=>'{'+s+'}';
 let visited=0;
 function read(n,d=0){
  if(!n||n.namespaceURI!==QO_DOCX_MATH||d>48||++visited>2400)fail('структура/глубина');
  const k=n.localName,slot=t=>read(single(n,t),d+1),rec=x=>read(x,d+1);
  switch(k){
   case 'e':case 'num':case 'den':case 'sub':case 'sup':case 'deg':case 'oMath':return items(n).map(rec).join('');
   case 'r':{
    let normal=false,txt='';
    for(const c of items(n)){
     if(c.namespaceURI===QO_DOCX_NS&&c.localName==='rPr')continue;
     if(is(c,'rPr')){
      const nor=all(c,'nor')[0],sty=prop(n,'rPr','sty');
      if(all(c,'scr').length||sty&&!['p','i'].includes(sty))fail('начертание');
      normal=!!nor&&!['0','false','off'].includes(nor.getAttributeNS?.(QO_DOCX_MATH,'val'))||sty==='p';continue;
     }
     if(!is(c,'t'))fail(c.localName);
     const s=c.textContent||'';if(/[\\{}_^⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉]/.test(s))fail('буквальный служебный символ');txt+=s;
    }
    return normal&&txt?'\\mathrm'+group(txt):txt;
   }
   case 'f':{
    check(n,['fPr','num','den']);if(![null,'bar','lin','skw'].includes(prop(n,'fPr','type')))fail('тип дроби');
    return '\\frac'+group(slot('num'))+group(slot('den'));
   }
   case 'sSup':case 'sSub':case 'sSubSup':{
    const sub=k!=='sSup',sup=k!=='sSub';check(n,[k+'Pr','e',...(sub?['sub']:[]),...(sup?['sup']:[])]);
    return group(slot('e'))+(sub?'_'+group(slot('sub')):'')+(sup?'^'+group(slot('sup')):'');
   }
   case 'rad':{
    check(n,['radPr','deg','e']);const degree=slot('deg');
    if(degree&&['1','true','on'].includes(prop(n,'radPr','degHide')))fail('скрытая степень корня');
    return '\\sqrt'+(degree?'['+degree+']':'')+group(slot('e'));
   }
   case 'bar':case 'acc':{
    check(n,[k+'Pr','e']);if(k==='bar'&&prop(n,'barPr','pos','bot')!=='top'||k==='acc'&&!['\u20d7','→'].includes(prop(n,'accPr','chr')))fail('акцент');
    return (k==='bar'?'\\overline':'\\vec')+group(slot('e'));
   }
   case 'd':{
    check(n,['dPr','e']);const left=prop(n,'dPr','begChr','('),right=prop(n,'dPr','endChr',')'),e=single(n,'e'),parts=items(e);
    if(parts.length===1&&is(parts[0],'eqArr')&&['{','['].includes(left)&&right===''){
     const a=parts[0],name=left==='{'?'cases':'aligned';check(a,['eqArrPr','e']);const rows=all(a,'e');
     if(rows.length<2||rows.length>8)fail('строки системы');
     return '\\begin{'+name+'}'+rows.map(rec).join('\\\\')+'\\end{'+name+'}';
    }
    if(parts.length===1&&is(parts[0],'f')&&left==='('&&right===')'&&prop(parts[0],'fPr','type')==='noBar'){
     const f=parts[0];check(f,['fPr','num','den']);return '\\binom'+group(rec(single(f,'num')))+group(rec(single(f,'den')));
    }
    if(!['()','[]','(]','[)','||'].includes(left+right))fail('скобки');
    return '\\left'+left+rec(e)+'\\right'+right;
   }
   case 'nary':{
    check(n,['naryPr','sub','sup','e']);const op=prop(n,'naryPr','chr','∫');if(!['∫','∑'].includes(op))fail('оператор '+op);
    const sub=slot('sub'),sup=slot('sup'),e=slot('e');
    if(sub&&['1','true','on'].includes(prop(n,'naryPr','subHide'))||sup&&['1','true','on'].includes(prop(n,'naryPr','supHide')))fail('скрытый предел');
    return op+(sub?'_'+group(sub):'')+(sup?'^'+group(sup):'')+(e?group(e):'');
   }
   default:return fail(k);
  }
 }
 if(!is(root,'oMath'))fail('контейнер');const s=read(root);try{qwCheckEquation(s);}catch(err){fail(err.message);}return s;
}

// Read dimensions from actual media bytes, not CSS guesses. WebP is decoded locally
// to PNG for Word versions without a WebP codec; never make a document with a missing picture.
async function qoDocxPrepareImage(node){
 const src=node.getAttribute('src')||'',m=/^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(src);
 if(!m||src.length>2_500_000)throw Error('DOCX: неподдерживаемое или слишком большое изображение.');
 const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0)),mime='image/'+m[1].toLowerCase();
 if(bytes.length>1_500_000||bytes.length<12)throw Error('DOCX: превышен размер изображения или файл повреждён.');
 let width,height;
 const dv=new DataView(bytes.buffer),magic=String.fromCharCode(...bytes.subarray(0,6));
 if(mime==='image/gif'&&['GIF87a','GIF89a'].includes(magic)){
  width=dv.getUint16(6,true);height=dv.getUint16(8,true);
 }else if(mime==='image/png'&&bytes.length>=33&&dv.getUint32(0)===0x89504e47&&dv.getUint32(4)===0x0d0a1a0a&&dv.getUint32(8)===13&&dv.getUint32(12)===0x49484452){
  // Embed the untouched PNG, including an existing animated PNG, just as on older versions.
  width=dv.getUint32(16);height=dv.getUint32(20);
 }else{
  const header=inkRasterHeader(bytes);
  if(header.mime!==mime)throw Error('DOCX: объявленный тип изображения не соответствует данным.');
  ({width,height}=header);
 }
 if(!(width>0&&height>0))throw Error('DOCX: неверные размеры изображения.');
 if(mime!=='image/webp')return {data:m[2],ext:mime==='image/jpeg'?'jpg':m[1].toLowerCase(),width,height};
 if(width*height>16_000_000)throw Error('WebP слишком велик для преобразования в PNG (16 Мп).');
 let bitmap;
 try{
  if(typeof createImageBitmap==='function')bitmap=await createImageBitmap(new Blob([bytes],{type:mime}));
  else if(typeof Image==='function')bitmap=await new Promise((ok,no)=>{const img=new Image();img.onload=()=>ok(img);img.onerror=no;img.src=src;});
  else throw Error('декодер WebP недоступен');
  // The decoder may rotate a tagged source. Use its actual decoded dimensions for both the PNG and its layout.
  width=bitmap.naturalWidth||bitmap.width;height=bitmap.naturalHeight||bitmap.height;
  if(!(width>0&&height>0&&width*height<=16_000_000))throw Error('недопустимые размеры');
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('нет Canvas 2D');
  ctx.drawImage(bitmap,0,0);
  const png=/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(canvas.toDataURL('image/png'));
  if(!png||png[1].length>2_000_000)throw Error('не удалось получить PNG до 1,5 МБ');
  return {data:png[1],ext:'png',width,height};
 }catch(err){throw Error('Не удалось преобразовать WebP в PNG для DOCX: '+(err?.message||'ошибка декодирования')+'.');}
 finally{bitmap?.close?.();}
}

async function qoDocxExport(html,layout,title){
 if(!globalThis.JSZip)throw Error('Модуль DOCX недоступен');
 const zip=new globalThis.JSZip(),root=document.createElement('div');root.innerHTML=String(html||'');
 const rels=[],media=[],relation=(type,target,external=false)=>{const id='rId'+(rels.length+1);rels.push({id,type,target,external});return id;};
 const l=layout||{},papers={A4:[210,297],A5:[148,210],Letter:[215.9,279.4]};
 let [mmW,mmH]=papers[l.paper]||papers.A4;
 if(l.orientation==='landscape')[mmW,mmH]=[mmH,mmW];
 const twip=n=>Math.round(n*1440/25.4),margin=Math.max(12,Math.min(30,Number(l.margin)||20));
 const prepared=new Map(),usedImages=new Set(),usedMath=new Set();
 for(const node of root.querySelectorAll('img'))prepared.set(node,await qoDocxPrepareImage(node));
 const includeImage=node=>{
  const {ext,data,width,height}=prepared.get(node);usedImages.add(node);
  const index=media.length+1,name='image'+index+'.'+ext;
  media.push({name,ext,data});
  const id=relation('http://schemas.openxmlformats.org/officeDocument/2006/relationships/image','media/'+name);
  const widthPct=Math.max(10,Math.min(100,parseInt(node.style.width)||75));
  const scale=Math.min((mmW-2*margin)*36000*widthPct/100/width,(mmH-2*margin)*36000/height);
  const cx=Math.max(1,Math.round(width*scale)),cy=Math.max(1,Math.round(height*scale)),docId=index+100;
  const graphic='<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+docId+'" name="Изображение '+index+'"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="'+docId+'" name="'+name+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline>';
  return '<w:r><w:drawing>'+graphic+'</w:drawing></w:r>';
 };
 function inline(node,state={}){
  if(node.nodeType===3){const value=node.nodeValue||'';return value?'<w:r>'+qoDocxRunProps(state)+'<w:t xml:space="preserve">'+qoDocxEscape(value)+'</w:t></w:r>':'';}
  if(node.nodeType!==1)return '';
  const tag=node.tagName.toLowerCase();
  if(tag==='span'&&node.hasAttribute('data-qo-equation')){
   usedMath.add(node);const expr='<m:oMath>'+qoDocxMathXML(qwCheckEquation(node.getAttribute('data-qo-equation')))+'</m:oMath>',mode=node.getAttribute('data-mode');
   return ['left','center','right'].includes(mode)?'<m:oMathPara><m:oMathParaPr><m:jc m:val="'+mode+'"/></m:oMathParaPr>'+expr+'</m:oMathPara>':expr;
  }
  if(tag==='br')return '<w:r><w:br/></w:r>';
  if(tag==='img')return includeImage(node);
  if(tag==='div'&&node.getAttribute('data-qo-break')==='true')return '<w:r><w:br w:type="page"/></w:r>';
  const next={...state};
  if(['b','strong'].includes(tag))next.b=true;if(['i','em'].includes(tag))next.i=true;
  if(tag==='u')next.u=true;if(['s','strike'].includes(tag))next.s=true;
  if(tag==='sup')next.vert='superscript';if(tag==='sub')next.vert='subscript';
  if(node.style?.fontWeight==='bold'||node.style?.fontWeight==='700')next.b=true;
  if(node.style?.fontStyle==='italic')next.i=true;
  if(node.style?.textDecorationLine?.includes('underline'))next.u=true;
  if(node.style?.textDecorationLine?.includes('line-through'))next.s=true;
  const color=qoDocxColor(node.style?.color),hl=qoDocxColor(node.style?.backgroundColor),size=parseInt(node.style?.fontSize||'',10);
  if(color)next.color=color;if(hl)next.highlight=hl;
  if(Number.isFinite(size)&&size>=8&&size<=96)next.size=size;
  const inner=Array.from(node.childNodes).map(n=>inline(n,next)).join('');
  if(tag==='a'){
   const href=node.getAttribute('href')||'';
   if(/^(https?:|mailto:)/i.test(href)&&href.length<2048){
    const id=relation('http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',href,true);
    return '<w:hyperlink r:id="'+id+'">'+inner+'</w:hyperlink>';
   }
  }
  return inner;
 }
 function nodeBlocks(nodes,depth=0){let xml='';
  for(const node of nodes){
   if(node.nodeType===3){if(node.textContent?.trim())xml+=qoDocxParagraph(inline(node));continue;}
   if(node.nodeType!==1)continue;
   const tag=node.tagName.toLowerCase();
   if(tag==='ul'||tag==='ol'){
    for(const li of node.children){if(li.tagName?.toLowerCase()!=='li')continue;
     const content=Array.from(li.childNodes).filter(n=>n.nodeType!==1||!['ul','ol'].includes(n.tagName.toLowerCase()));
     xml+=qoDocxParagraph(content.map(n=>inline(n)).join(''),'p',{list:tag,depth,...qoDocxParagraphMetrics(li)});
     xml+=nodeBlocks(Array.from(li.children).filter(n=>['ul','ol'].includes(n.tagName.toLowerCase())),depth+1);
    }continue;
   }
   if(tag==='table'){
    const rows=Array.from(node.querySelectorAll('tr')).slice(0,200);
    let tbl='<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(n=>'<w:'+n+' w:val="single" w:sz="4" w:color="A4B9AD"/>').join('')+'</w:tblBorders></w:tblPr>';
    const columnCount=Math.max(1,...rows.map(r=>Array.from(r.cells).reduce((sum,c)=>sum+Math.min(12,Math.max(1,Number(c.getAttribute('colspan'))||1)),0)));
    tbl+='<w:tblGrid>'+Array.from({length:Math.min(12,columnCount)},()=>'<w:gridCol w:w="2400"/>').join('')+'</w:tblGrid>';
    for(const row of rows){tbl+='<w:tr>';
     for(const cell of Array.from(row.cells).slice(0,12)){
      const span=Math.min(12,Math.max(1,+cell.getAttribute('colspan')||1));
      tbl+='<w:tc><w:tcPr>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+'</w:tcPr>'+qoDocxParagraph(Array.from(cell.childNodes).map(n=>inline(n)).join(''))+'</w:tc>';
     }tbl+='</w:tr>';
    }xml+=tbl+'</w:tbl>';continue;
   }
   if(tag==='div'&&node.getAttribute('data-qo-break')==='true'){
    xml+=qoDocxParagraph('<w:r><w:br w:type="page"/></w:r>');continue;
   }
   if(['p','div','h1','h2','h3','blockquote'].includes(tag)){
    const children=Array.from(node.childNodes);
    xml+=qoDocxParagraph(children.map(n=>inline(n)).join(''),tag,{align:node.style?.textAlign,...qoDocxParagraphMetrics(node)});continue;
   }
   xml+=qoDocxParagraph(inline(node));
  }return xml;
 }
 const content=nodeBlocks(Array.from(root.childNodes))||'<w:p/>';
 if(usedImages.size!==prepared.size||Array.from(root.querySelectorAll('span[data-qo-equation]')).some(node=>!usedMath.has(node)))
  throw Error('Формула или изображение находится в части документа, которую DOCX не может сохранить. Экспорт отменён.');
 const hasHeader=!!l.header,hasFooter=!!l.footer||l.pageNumber!==false;
 if(hasHeader)relation('http://schemas.openxmlformats.org/officeDocument/2006/relationships/header','header1.xml');
 if(hasFooter)relation('http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer','footer1.xml');
 const headerId=hasHeader?rels.find(x=>x.target==='header1.xml').id:null,footerId=hasFooter?rels.find(x=>x.target==='footer1.xml').id:null;
 const sect='<w:sectPr>'+(headerId?'<w:headerReference w:type="default" r:id="'+headerId+'"/>':'')+(footerId?'<w:footerReference w:type="default" r:id="'+footerId+'"/>':'')+
  '<w:pgSz w:w="'+twip(mmW)+'" w:h="'+twip(mmH)+'"'+(l.orientation==='landscape'?' w:orient="landscape"':'')+'/>'+
  '<w:pgMar w:top="'+twip(margin)+'" w:right="'+twip(margin)+'" w:bottom="'+twip(margin)+'" w:left="'+twip(margin)+'" w:header="425" w:footer="425" w:gutter="0"/></w:sectPr>';
 const documentXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+QO_DOCX_NS+'" xmlns:r="'+QO_DOCX_REL+'" xmlns:m="'+QO_DOCX_MATH+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'+content+sect+'</w:body></w:document>';
 zip.file('word/document.xml',documentXml);
 const styles=['Normal','Heading1','Heading2','Heading3','Quote'].map(n=>{
   const size=n==='Heading1'?32:n==='Heading2'?28:n==='Heading3'?24:Math.round((Number(l.size)||16)*1.5);
   const name=n.startsWith('Heading')?'heading '+n.slice(-1):n;
   return '<w:style w:type="paragraph" w:styleId="'+n+'"'+(n==='Normal'?' w:default="1"':'')+'><w:name w:val="'+name+'"/><w:rPr><w:sz w:val="'+size+'"/>'+(n==='Normal'?'':'<w:b/>')+'</w:rPr></w:style>';
 }).join('');
 zip.file('word/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="'+QO_DOCX_NS+'">'+styles+'</w:styles>');
 const nums=['bullet','decimal'].map((fmt,i)=>'<w:abstractNum w:abstractNumId="'+i+'">'+Array.from({length:7},(_,lv)=>'<w:lvl w:ilvl="'+lv+'"><w:start w:val="1"/><w:numFmt w:val="'+fmt+'"/><w:lvlText w:val="'+(fmt==='bullet'?'•':'%'+(lv+1)+'.')+'"/><w:pPr><w:ind w:left="'+((lv+1)*720)+'" w:hanging="360"/></w:pPr></w:lvl>').join('')+'</w:abstractNum>').join('');
 zip.file('word/numbering.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="'+QO_DOCX_NS+'">'+nums+'<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>');
 rels.push({id:'rId'+(rels.length+1),type:'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles',target:'styles.xml'});
 rels.push({id:'rId'+(rels.length+1),type:'http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering',target:'numbering.xml'});
 const headerBody=t=>'<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t xml:space="preserve">'+qoDocxEscape(t)+'</w:t></w:r></w:p>';
 if(hasHeader)zip.file('word/header1.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="'+QO_DOCX_NS+'">'+headerBody(String(l.header).slice(0,120))+'</w:hdr>');
 if(hasFooter){const text=String(l.footer||'').slice(0,120);
  const number=l.pageNumber===false?'':'<w:r><w:t xml:space="preserve">  Стр. </w:t></w:r><w:fldSimple w:instr="PAGE"/>';
  zip.file('word/footer1.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="'+QO_DOCX_NS+'"><w:p><w:r><w:t xml:space="preserve">'+qoDocxEscape(text)+'</w:t></w:r>'+number+'</w:p></w:ftr>');
 }
 for(const file of media)zip.file('word/media/'+file.name,file.data,{base64:true});
 zip.file('word/_rels/document.xml.rels',qoDocxRelationships(rels));
 zip.file('_rels/.rels',qoDocxRelationships([{id:'rId1',type:'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument',target:'word/document.xml'}]));
 const types='<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
  ['jpg','png','gif'].filter(ext=>media.some(m=>m.ext===ext)).map(ext=>'<Default Extension="'+ext+'" ContentType="image/'+(ext==='jpg'?'jpeg':ext)+'"/>').join('')+
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'+
  '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>'+
  (hasHeader?'<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>':'')+
  (hasFooter?'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>':'');
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="'+QO_DOCX_CT+'">'+types+'</Types>');
 return zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
}
async function qoDocxImport(file){
 if(!globalThis.JSZip)throw Error('Модуль DOCX недоступен');
 if(!file||file.size>12_000_000)throw Error('DOCX превышает лимит 12 МБ');
 const zip=await globalThis.JSZip.loadAsync(file,{checkCRC32:true}),files=Object.values(zip.files);
 if(files.length>1500||files.some(f=>(f._data?.uncompressedSize||0)>12_000_000))throw Error('DOCX содержит слишком много или слишком большие файлы');
 const main=zip.file('word/document.xml');if(!main)throw Error('В DOCX отсутствует документ Word');
 if((main._data?.uncompressedSize||0)>5_000_000)throw Error('Слишком большой текст DOCX');
 const xml=qoDocxXml(await main.async('string'));
 const body=qoDocxDesc(xml.documentElement,'body')[0];if(!body)throw Error('В DOCX отсутствует содержимое');
 const docRels=new Map(), relsFile=zip.file('word/_rels/document.xml.rels');
 if(relsFile){const rels=qoDocxXml(await relsFile.async('string'));
  for(const el of Array.from(rels.getElementsByTagName('*'))){if(el.localName!=='Relationship')continue;
   docRels.set(el.getAttribute('Id'),{target:el.getAttribute('Target')||'',external:el.getAttribute('TargetMode')==='External',type:el.getAttribute('Type')||''});
  }
 }
 const numFmt=new Map();const nf=zip.file('word/numbering.xml');
 if(nf){const root=qoDocxXml(await nf.async('string'));
  const abs=new Map();for(const a of Array.from(root.getElementsByTagName('*')).filter(e=>e.localName==='abstractNum')){
   const lvl=qoDocxDesc(a,'numFmt')[0];abs.set(a.getAttribute('w:abstractNumId'),qoDocxAttr(lvl,'val')||'bullet');
  }
  for(const n of Array.from(root.getElementsByTagName('*')).filter(e=>e.localName==='num')){
   const id=n.getAttribute('w:numId'),abstract=qoDocxAttr(qoDocxDesc(n,'abstractNumId')[0],'val');numFmt.set(id,abs.get(abstract)||'bullet');
  }
 }
 const mediaCache=new Map(),mathSeen=new Set();
 function formulaHTML(node,display='inline'){
  if(node.namespaceURI!==QO_DOCX_MATH)return '';
  if(node.localName==='oMathPara'){
   const jc=qoDocxChild(qoDocxChild(node,'oMathParaPr'),'jc')?.getAttributeNS(QO_DOCX_MATH,'val'),mode=['left','center','right'].includes(jc)?jc:'center';
   return Array.from(node.children||[]).map(el=>{
    if(el.namespaceURI===QO_DOCX_MATH&&el.localName==='oMathParaPr')return '';
    if(el.namespaceURI!==QO_DOCX_MATH||el.localName!=='oMath')throw Error('Неподдерживаемый контейнер OMML: '+el.localName);
    return formulaHTML(el,mode);
   }).join('');
  }
  const source=qoDocxMathSource(node);mathSeen.add(node);
  return '<span data-qo-equation="'+qoDocxEscape(source)+'" data-size="100" data-mode="'+display+'"></span>';
 }
 async function runHTML(run){
  const props=qoDocxChild(run,'rPr'),marks=[];
  if(qoDocxChild(props,'b')&&qoDocxAttr(qoDocxChild(props,'b'),'val')!=='0')marks.push('b');
  if(qoDocxChild(props,'i')&&qoDocxAttr(qoDocxChild(props,'i'),'val')!=='0')marks.push('i');
  if(qoDocxChild(props,'u'))marks.push('u');if(qoDocxChild(props,'strike'))marks.push('s');
  const vert=qoDocxAttr(qoDocxChild(props,'vertAlign'),'val');
  if(vert==='superscript')marks.push('sup');else if(vert==='subscript')marks.push('sub');
  const style=[];const color=qoDocxAttr(qoDocxChild(props,'color'),'val');if(/^[0-9a-f]{6}$/i.test(color))style.push('color:#'+color);
  const shading=qoDocxAttr(qoDocxChild(props,'shd'),'fill');if(/^[0-9a-f]{6}$/i.test(shading))style.push('background-color:#'+shading);
  const size=Number(qoDocxAttr(qoDocxChild(props,'sz'),'val'));if(Number.isFinite(size)&&size>=12&&size<=144)style.push('font-size:'+Math.round(size/1.5)+'px');
  let text='';
  for(const child of Array.from(run.children||[])){
   if(child.namespaceURI===QO_DOCX_MATH)text+=formulaHTML(child);
   else if(child.localName==='t')text+=qoDocxEscape(child.textContent||'');
   else if(child.localName==='tab')text+='&emsp;';
   else if(child.localName==='br'){if(qoDocxAttr(child,'type')==='page')text+='<span data-page-break="true"></span>';else text+='<br>';}
   else if(child.localName==='drawing'){
    const blip=Array.from(child.getElementsByTagName('*')).find(e=>e.localName==='blip');
    const id=blip?.getAttributeNS(QO_DOCX_REL,'embed')||blip?.getAttribute('r:embed');
    const rel=docRels.get(id),target=rel?.target||'';
    const filename=target.replace(/^\/+/,''),entry=filename.startsWith('word/')?filename:'word/'+filename.replace(/^\.\.\//,'');
    const ext=entry.split('.').pop()?.toLowerCase();
    if(rel&&!rel.external&&/^word\/media\/[^/]+$/.test(entry)&&['png','jpg','jpeg','gif'].includes(ext)&&zip.file(entry)){
     if(!mediaCache.has(entry)){
      const f=zip.file(entry);if((f._data?.uncompressedSize||0)<=1_500_000){
       const b64=await f.async('base64');if(b64.length<=2_000_000)mediaCache.set(entry,'data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+b64);
      }
     }
     const data=mediaCache.get(entry);if(data)text+='<img src="'+data+'" alt="Изображение" style="width:75%">';
    }
   }
  }
  if(!text)return '';
  for(const mark of marks)text='<'+mark+'>'+text+'</'+mark+'>';
  if(style.length)text='<span style="'+style.join(';')+'">'+text+'</span>';
  return text;
 }
 async function paragraphHTML(p){
  const pr=qoDocxChild(p,'pPr'),s=qoDocxAttr(qoDocxChild(pr,'pStyle'),'val');
  const heading=/^Heading([123])$/i.exec(s);const tag=heading?'h'+heading[1]:s==='Title'?'h1':s==='Subtitle'?'h2':'p';
  const alignment=qoDocxAttr(qoDocxChild(pr,'jc'),'val');
  const align={both:'justify',center:'center',right:'right',left:'left'}[alignment];
  const styles=[],indent=qoDocxChild(pr,'ind'),spacing=qoDocxChild(pr,'spacing');
  const mm=twip=>Math.round(twip*25.4/1440*10)/10;
  const left=qoDocxAttr(indent,'left'),first=qoDocxAttr(indent,'firstLine'),hanging=qoDocxAttr(indent,'hanging');
  const before=qoDocxAttr(spacing,'before'),after=qoDocxAttr(spacing,'after');
  if(left!==''&&Number.isFinite(Number(left)))styles.push('margin-left:'+mm(Number(left))+'mm');
  if(first!==''&&Number.isFinite(Number(first)))styles.push('text-indent:'+mm(Number(first))+'mm');
  else if(hanging!==''&&Number.isFinite(Number(hanging)))styles.push('text-indent:'+mm(-Number(hanging))+'mm');
  if(before!==''&&Number.isFinite(Number(before)))styles.push('margin-top:'+Math.round(Number(before)/20*10)/10+'pt');
  if(after!==''&&Number.isFinite(Number(after)))styles.push('margin-bottom:'+Math.round(Number(after)/20*10)/10+'pt');
  const parts=[];
  for(const node of Array.from(p.children||[])){
   if(node.namespaceURI===QO_DOCX_MATH)parts.push(formulaHTML(node));
   else if(node.localName==='r')parts.push(await runHTML(node));
   else if(node.localName==='hyperlink'){
    const id=node.getAttributeNS(QO_DOCX_REL,'id')||node.getAttribute('r:id'),rel=docRels.get(id);
    let content='';for(const inner of Array.from(node.children||[])){if(inner.namespaceURI===QO_DOCX_MATH)content+=formulaHTML(inner);else if(inner.localName==='r')content+=await runHTML(inner);}
    if(rel&&rel.external&&/^(https?:|mailto:)/i.test(rel.target))parts.push('<a href="'+qoDocxEscape(rel.target)+'">'+content+'</a>');else parts.push(content);
   }
   else if(node.localName==='fldSimple'){parts.push(qoDocxEscape(node.textContent||''));}
  }
  const numPr=qoDocxChild(pr,'numPr'),numId=qoDocxAttr(qoDocxChild(numPr,'numId'),'val');
  if(align)styles.push('text-align:'+align);
  const styleAttr=styles.length?' style="'+styles.join(';')+'"':'';
  return {tag,html:'<'+tag+styleAttr+'>'+(parts.join('')||'<br>')+'</'+tag+'>',styleAttr,inner:parts.join(''),list:numId?((numFmt.get(numId)==='decimal')?'ol':'ul'):/^ListBullet/i.test(s)?'ul':/^ListNumber/i.test(s)?'ol':null};
 }
 async function tableHTML(table){let out='<table><tbody>';
  for(const row of qoDocxChildren(table,'tr').slice(0,200)){
   out+='<tr>';
   for(const cell of qoDocxChildren(row,'tc').slice(0,12)){
    const span=Math.max(1,Math.min(12,Number(qoDocxAttr(qoDocxChild(qoDocxChild(cell,'tcPr'),'gridSpan'),'val'))||1));
    let content='';for(const p of qoDocxChildren(cell,'p'))content+=(await paragraphHTML(p)).inner+'<br>';
    out+='<td'+(span>1?' colspan="'+span+'"':'')+'>'+(content||'<br>')+'</td>';
   }out+='</tr>';
  }return out+'</tbody></table>';
 }
 let html='',activeList=null;
 for(const node of Array.from(body.children||[])){
  if(node.namespaceURI===QO_DOCX_MATH){if(activeList){html+='</'+activeList+'>';activeList=null;}html+='<p>'+formulaHTML(node,'center')+'</p>';continue;}
  if(node.localName==='sectPr')continue;
  if(node.localName==='tbl'){
   if(activeList){html+='</'+activeList+'>';activeList=null;}html+=await tableHTML(node);continue;
  }
  if(node.localName!=='p')continue;
  const p=await paragraphHTML(node),type=p.list;
  if(type!==activeList){if(activeList)html+='</'+activeList+'>';if(type)html+='<'+type+'>';activeList=type;}
  if(type)html+='<li'+p.styleAttr+'>'+(p.inner||'<br>')+'</li>';
  else html+=p.html;
 }
 if(activeList)html+='</'+activeList+'>';
 if(Array.from(body.getElementsByTagNameNS(QO_DOCX_MATH,'oMath')).some(node=>!mathSeen.has(node)))throw Error('Формула OMML в неподдерживаемой части документа. Импорт отменён.');
 const sect=qoDocxDesc(body,'sectPr')[0],size=qoDocxChild(sect,'pgSz'),mar=qoDocxChild(sect,'pgMar');
 let width=Number(qoDocxAttr(size,'w'))*25.4/1440,height=Number(qoDocxAttr(size,'h'))*25.4/1440;
 const landscape=qoDocxAttr(size,'orient')==='landscape'||width>height;
 const orig=landscape?[height,width]:[width,height];
 const papers={A4:[210,297],A5:[148,210],Letter:[215.9,279.4]};let paper='A4';
 for(const [name,dim] of Object.entries(papers))if(Math.abs(orig[0]-dim[0])<3&&Math.abs(orig[1]-dim[1])<3){paper=name;break;}
 const mmMargin=Number(qoDocxAttr(mar,'top'))*25.4/1440;
 const margin=[12,15,20,25,30].reduce((a,b)=>Math.abs(a-mmMargin)<Math.abs(b-mmMargin)?a:b,20);
 const readHead=async(type)=>{
  const ref=qoDocxChildren(sect,type+'Reference')[0],id=ref?.getAttributeNS(QO_DOCX_REL,'id')||ref?.getAttribute('r:id');
  const rel=docRels.get(id);if(!rel||rel.external||!/^\w+\d+\.xml$/.test(rel.target))return {text:'',pageNumber:false};
  const entry=zip.file('word/'+rel.target);if(!entry||(entry._data?.uncompressedSize||0)>200000)return {text:'',pageNumber:false};
  const dom=qoDocxXml(await entry.async('string'));
  if(dom.documentElement.getElementsByTagNameNS(QO_DOCX_MATH,'oMath').length)throw Error('Формулы OMML в колонтитулах не поддерживаются. Импорт отменён.');
  return {text:qoDocxDesc(dom.documentElement,'t').map(n=>n.textContent||'').join(' ').trim().slice(0,120),pageNumber:Array.from(dom.getElementsByTagName('*')).some(n=>n.localName==='fldSimple'&&/\bPAGE\b/.test(n.getAttribute('w:instr')||''))};
 };
 const header=await readHead('header'),footer=await readHead('footer');
 return {html,layout:{paper,orientation:landscape?'landscape':'portrait',margin,header:header.text,footer:footer.text.replace(/\s*Стр\.\s*$/,'').trim(),pageNumber:footer.pageNumber},name:file.name.replace(/\.docx$/i,'').slice(0,120),warnings:'Поддерживаются текст, базовое оформление, списки, таблицы, ссылки, формулы OMML, встроенные изображения и параметры страницы. Макросы, комментарии, изменения, плавающие объекты и сложные колонтитулы не переносятся.'};
}
