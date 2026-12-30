function materialMathText(node){
 if(!node)return '';
 const kids=[...node.children].map(materialMathText);
 if(node.localName==='mfrac')return '('+kids[0]+')/('+kids[1]+')';
 if(node.localName==='msqrt')return '√('+kids.join('')+')';
 if(node.localName==='msup')return kids[0]+'^('+kids[1]+')';
 if(node.localName==='msub')return kids[0]+'_'+kids[1];
 if(node.localName==='msubsup')return kids[0]+'_'+kids[1]+'^('+kids[2]+')';
 return kids.length?kids.join(''):node.textContent;
}
function materialExportText(doc,{markdown=false,voice=false,notes=false}={}){
 const parts=voice?[]:[(markdown?'# ':'')+doc.title];
 for(const block of doc.blocks){
  if(!voice&&(block.title||(notes&&block.time)))parts.push((markdown?'## ':'')+[notes&&block.time,block.title].filter(Boolean).join(' · '));
  for(const item of block.items){
   if(item.kind==='note'&&(voice||!notes))continue;
   if(item.kind==='image'){if(!voice&&item.caption)parts.push(item.caption);continue;}
   if(item.kind==='graph'||item.kind==='diagram'){if(!voice&&item.caption)parts.push(item.caption);continue;}
   const box=document.createElement('div');qwLiveMount(box,item.source);
   if(markdown){
    // Strip local typography while retaining semantic headings, formulas, lists and tables.
    for(const el of box.querySelectorAll('[data-qw-text-style]')){el.removeAttribute('data-qw-text-style');el.removeAttribute('style');}
    box.qwSourceBlocks=null;
    const source=qwLiveSource(box);
    parts.push(item.kind==='quote'?source.split('\n').map(t=>'> '+t).join('\n'):source);
   }else{
    for(const atom of box.querySelectorAll('[data-qw-live-atom]'))atom.replaceWith(document.createTextNode(materialMathText(atom.querySelector('math'))||atom.dataset.qwLiveValue));
    for(const br of box.querySelectorAll('br'))br.replaceWith('\n');
    for(const cell of box.querySelectorAll('td,th'))cell.append('\t');
    for(const el of box.querySelectorAll('p,li,tr,blockquote,pre,h3,h4,h5,h6'))el.append('\n');
    const value=box.textContent.trim();
    parts.push(item.kind==='quote'?'«'+value+'»':value);
   }
  }
 }
 return parts.filter(Boolean).join('\n\n');
}
async function materialClipboard(text){
 try{await navigator.clipboard.writeText(text);}
 catch{
  const textBox=document.createElement('textarea');textBox.value=text;textBox.style.position='fixed';textBox.style.left='-9999px';
  document.body.append(textBox);textBox.select();
  try{if(!document.execCommand('copy'))throw Error('Буфер обмена недоступен. Используйте экспорт TXT.');}finally{textBox.remove();}
 }
 status('Текст скопирован');
}
function materialPrintHTML(doc,notes){
 // Browser-generated date/title/URL occupy the physical page margins.
 // Keep margins inside the fragmented author document on every printed page.
 const style='@page{size:A4 portrait;margin:0}'+
 QW_PRINT_FONT_CSS+QW_MATH_FONT_CSS+QW_PUBLISH_CSS+SD02_DECORATION_CSS+
 '.ms-printed-document{margin-inline:18mm;padding-block:18mm;box-decoration-break:clone;-webkit-box-decoration-break:clone}.ms-printed-document>h1:first-child{margin-top:0}'+
 'body{font:11pt/1.5 Georgia,serif;color:#172722;margin:0;overflow-wrap:anywhere}h1,h2,h3{break-after:avoid}section+section{margin-top:4mm}.ms-printed-document h1{margin-bottom:3mm}.ms-printed-document h2{margin-block:0 2mm}.ms-printed-document :is(aside,blockquote){margin:2mm 0}.ms-printed-document section:has(> .ms-static-text [data-qw-eq-mode]):not(:has(> :nth-child(4))){break-inside:avoid}.ms-printed-document math[display=block]{break-inside:avoid}figure{break-inside:avoid;margin:2mm 0;max-width:100%}figure[data-align=center]{margin-inline:auto}figure[data-align=right]{margin-left:auto}img,svg{display:block;max-width:100%;height:auto}.ms-scientific{width:130mm}img{width:100%;max-height:225mm;object-fit:contain}figcaption{font-size:9pt;line-height:1.3;margin-top:1mm;text-align:center}.ms-static-illustration-row{display:flex;align-items:flex-start;gap:4mm;break-inside:avoid}.ms-static-illustration-row figure{min-width:0;max-width:100%}.ms-static-illustration-row :is(img,svg){width:100%;max-width:100%;height:auto}blockquote,aside{border-left:2pt solid #a8b9aa;padding-left:3mm}table{border-collapse:collapse}th,td{border:1px solid #b2c1b9;padding:1mm 2mm}.ms-static-text p{margin-top:var(--qw-default-before,0);margin-bottom:var(--qw-default-after,.5em)}';
 return '<!doctype html><html lang="ru"><meta charset="utf-8"><title>'+esc(doc.title)+'</title><style>'+style+'</style><body data-material-print><main class="ms-printed-document"><h1>'+esc(doc.title)+'</h1>'+
 doc.blocks.map(block=>'<section>'+(block.title?'<h2>'+esc(block.title)+'</h2>':'')+(notes&&block.time?'<p>'+esc(block.time)+'</p>':'')+materialStaticItems(block.items,true,notes)+'</section>').join('')+'</main></body></html>';
}
async function materialPreparePrintDocument(doc){
 await doc.fonts.ready;
 await Promise.all([...doc.images].map(image=>image.decode()));
 // Trim empty rows of the drawing canvas at its original horizontal scale.
 // Keep the full width, expanding only for a label extending beyond the canvas.
 for(const svg of doc.querySelectorAll('figure.ms-scientific svg')){
  const view=svg.viewBox.baseVal,ink=qwMeasureSVGInk(svg);
  if(!view.width||!ink.height)continue;
  const left=Math.min(view.x,ink.x),right=Math.max(view.x+view.width,ink.x+ink.width);
  svg.setAttribute('viewBox',[left,ink.y,right-left,ink.height].join(' '));
 }
}
function materialPrint(doc,notes){
 if(doc.type==='handwriting'){materialRoot()?.querySelector('.ms-ink-frame')?.studioInk.print?.();return;}
 const frame=document.createElement('iframe');frame.title='Печать материала Studio';frame.className='ms-print-frame';
 frame.onload=async()=>{
  const win=frame.contentWindow;
  if(!win.document.body?.hasAttribute('data-material-print'))return;
  try{await materialPreparePrintDocument(win.document);qwPrintPreparedFrame(frame);}
  catch(e){frame.remove();status('Не удалось подготовить печать: '+e.message,true);}
 };
 frame.srcdoc=materialPrintHTML(doc,notes);document.body.append(frame);
}
function materialExportMenu(doc){
 return '<details class="ms-export"><summary data-qo-command="command">Экспорт</summary><div><label>Состав экспорта<select data-ms="export-mode"><option value="clean">Чистый текст</option><option value="full">Полный материал</option></select></label>'+
 materialButton('copy','Копировать текст')+(doc.type==='script'?materialButton('voice','Копировать для озвучивания'):'')+
 materialButton('txt','Скачать TXT')+materialButton('md','Скачать Markdown')+materialButton('print','Печать / PDF')+'</div></details>';
}
function materialBindExport(doc){
 const control=materialControl,notes=()=>control('export-mode').value==='full';
 control('copy').onclick=()=>materialClipboard(materialExportText(doc,{notes:notes()})).catch(e=>status(e.message,true));
 if(control('voice'))control('voice').onclick=()=>materialClipboard(materialExportText(doc,{voice:true})).catch(e=>status(e.message,true));
 for(const [key,mime] of [['txt','text/plain'],['md','text/markdown']]){
  control(key).onclick=()=>download(safeFile(doc.title)+'.'+key,materialExportText(doc,{markdown:key==='md',notes:notes()}),mime+';charset=utf-8');
 }
 control('print').onclick=()=>materialPrint(doc,notes());
}
function materialEditSource(item){
 const dialog=qwDialog('Разметка текста','<textarea class="ms-source-input" aria-label="Разметка текста"></textarea>','<button data-source-apply>Применить</button>');
 const input=dialog.querySelector('textarea');input.value=item.source;input.focus();
 dialog.querySelector('button[data-source-apply]').onclick=()=>{
  item.source=input.value;dialog.close();materialChanged();materialDraw();
 };
}