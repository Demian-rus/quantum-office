/* Host adapter for Office's existing QWORK paginator and print command. */
const InkPublisher=(()=>{
  const ns='http://www.w3.org/2000/svg', mm=96/25.4;
  const office=()=>window.parent.QuantumOfficeInkHost?.office||document.querySelector('#office').contentWindow;
  const frame=()=>document.querySelector('#publication');
  const pages=doc=>[...doc.querySelectorAll('main>.qw-print-page')];
  const cleanCSS=`
    .qw-print-header,.qw-print-brand,.qw-page-footer{display:none!important}
    body[data-qw-format="booklet"] .qw-print-page{padding:8mm!important}
    body[data-qw-format="booklet"] .qw-page-content{width:194mm!important;height:281mm!important}
    .qw-paper-task.qw-standard-task{grid-template-columns:10mm minmax(0,1fr)}
    .qw-paper-task.qw-standard-task>.qw-task-heading{display:block;grid-column:1;grid-row:1}
    .qw-paper-task.qw-standard-task>.qw-task-flow{grid-column:2;grid-row:1}
    .qw-task-heading>.qw-task-marker{display:block;width:auto;height:auto;border:0;text-align:left;white-space:nowrap}
    .ink-layer{position:absolute;inset:0;width:210mm;height:297mm;touch-action:none;user-select:none;cursor:var(--ink-cursor,auto)}
    .lab-grid{pointer-events:none}.no-view-grid .lab-grid{visibility:hidden}
    @media print{body .lab-grid{visibility:hidden}body.print-grid .lab-grid{visibility:visible}.ink-preview{display:none}}
  `;
  // Versioned sheet profile. The historical cleanCSS above is deliberately
  // byte-for-byte unchanged; legacy witnesses must keep their original hash.
  // Scope the new rules to each sheet so a mixed old/new publication is safe.
  const professionalCSS=`
    body[data-ink-sheet-profile="2"] .qw-print-page,body[data-qw-format="booklet"] .qw-print-page[data-ink-sheet-profile="2"]{padding:14mm 8mm 12mm!important}
    body[data-ink-sheet-profile="2"] .qw-page-content,body[data-qw-format="booklet"] .qw-print-page[data-ink-sheet-profile="2"] .qw-page-content{width:194mm!important;height:271mm!important}
    body[data-ink-sheet-profile="2"] .qw-task-marker,body[data-qw-format="booklet"] .qw-print-page[data-ink-sheet-profile="2"] .qw-task-marker{font-weight:700!important;font-size:12pt!important}
    body[data-ink-sheet-profile="2"] .qw-task-text :is(b,strong),body[data-qw-format="booklet"] .qw-print-page[data-ink-sheet-profile="2"] .qw-task-text :is(b,strong){font-weight:700}
  `;
  // New sheets measure the complete permanent label in the same grid that flows
  // the condition. Old pinned layouts keep their original hashes and coordinates.
  const scientificCSS=`
    :is(body,.qw-print-page)[data-ink-sheet-profile="4"] .qw-paper-task.qw-standard-task{display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:2.6mm;align-items:start}
    :is(body,.qw-print-page)[data-ink-sheet-profile="4"] .qw-paper-task.qw-standard-task>.qw-task-heading{display:block;grid-column:1;grid-row:1;width:max-content;max-width:100%;margin:0}
    :is(body,.qw-print-page)[data-ink-sheet-profile="4"] .qw-task-heading>.qw-task-marker{display:block;width:max-content;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1.2}
    :is(body,.qw-print-page)[data-ink-sheet-profile="4"] .qw-paper-task.qw-standard-task>.qw-task-flow{grid-column:2;grid-row:1;min-width:0}
    :is(body,.qw-print-page)[data-ink-sheet-profile="4"] .qw-task-flow :is(img,svg,table){max-width:100%}
  `;
  function project(tasks) {
    return {...office().qwProject(),layout:'booklet',tasks,title:'Работа',
      printSettings:{orientation:'portrait',showTitle:false,showMeta:false,showVariant:false,showPageNumbers:false,partHeadings:false}};
  }
  async function render(target,work,teacher,options,minimal,profile=1,preparation=null) {
    preparation?.signal?.throwIfAborted();target.__qwPreparation=preparation;
    let html=office().qwPrintDocumentHTML(work,teacher,minimal?{...options,inkPinnedLayout:true}:options);
    if(minimal){
      html=html.replace('</head>',profileStyles(profile).slice(1).map(s=>'<style>'+s+'</style>').join('')+'</head>');
      if(profile===4)html=html.replace(/(<b class="qw-task-number qw-print-number qw-task-marker">)(\d+)(<\/b>)/g,'$1$2.$3');
    }
    if(minimal&&profile>=2)html=html.replace('<body ','<body data-ink-sheet-profile="'+profile+'" ');
    await new Promise(resolve=>{target.onload=resolve;target.srcdoc=html;});
    target.onload=null;
    const win=target.contentWindow;await win.qwPrintReady;preparation?.signal?.throwIfAborted();
    if(win.__qwPrintError||!win.document.body.dataset.qwLayoutReady)throw Error(win.__qwPrintError||'Ошибка пагинации');
    await win.document.fonts.ready;
    if(minimal)win.document.querySelectorAll('.qw-print-header,.qw-print-brand,.qw-page-footer').forEach(el=>el.remove());
    return win.document;
  }
  function publicTask(source) {
    return {...source,answer:'',comment:'',criteria:'',answerVisible:false,solutionVisible:false};
  }
  function measured(page) {
    const rect=page.getBoundingClientRect();
    const round=n=>Math.round(n/mm*100)/100;
    const boxes=[...page.querySelectorAll('.qw-print-section,.qw-task-flow,.qw-task-text,p,figure,table,math,img,svg')].map(e=>{
      const r=e.getBoundingClientRect();return [e.localName,round(r.x-rect.x),round(r.y-rect.y),round(r.width),round(r.height)];
    });
    const lines=[],walker=page.ownerDocument.createTreeWalker(page,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const text=walker.currentNode;
      if(!text.textContent.trim())continue;
      const range=page.ownerDocument.createRange();range.selectNodeContents(text);
      for(const r of range.getClientRects())lines.push([round(r.x-rect.x),round(r.y-rect.y),round(r.width),round(r.height)]);
    }
    return {boxes,lines,markup:page.outerHTML};
  }
  // Match the exact CSS fingerprint before rendering. The historical witness
  // is still regenerated and verified (CSS, boxes, text lines); never load
  // saved markup into a live document. Unknown witnesses retain the old fallback.
  let profileCache;
  function profileStyles(profile){
    return [office().qwPrintStyles('portrait','spread',undefined,true),cleanCSS,
      ...(profile===2?[professionalCSS]:profile===3?[professionalCSS.replaceAll('"2"','"3"'),office().qwLongTextStyles()]:profile===4?[professionalCSS.replaceAll('"2"','"4"'),office().qwLongTextStyles().replaceAll('"3"','"4"'),scientificCSS]:[])];
  }
  function profiles(){
    return profileCache??=Promise.all([1,2,3,4].map(async profile=>{
      const styles=profileStyles(profile);return {profile,styles,hash:await InkContract.digest(styles)};
    }));
  }
  async function prepared(source,savedLayout,preferred=4,ordinal=1) {
    if(savedLayout){
      // Try the previous renderer first. Never substitute new geometry for
      // an existing witness without explicit review by the editor.
      const failures=[],known=(await profiles()).filter(p=>savedLayout.every(sheet=>sheet.cssHash===p.hash));
      for(const profile of known.length?known.map(p=>p.profile):[1,2,3,4]){
        try{return await prepareProfile(source,savedLayout,profile,ordinal);}
        catch(e){failures.push({profile,message:e.message});}
      }
      throw Object.assign(Error('Закреплённая раскладка не воспроизведена. Исходная рукопись сохранена. Требуется сверка.'),{code:'INK_LAYOUT_CHANGED',failures});
    }
    return prepareProfile(source,null,[1,2,3,4].includes(preferred)?preferred:4,ordinal);
  }
  async function prepareProfile(source,savedLayout,profile,ordinal) {
    // All HTML inserted into an active document is generated anew by Office.
    // Saved markup is evidence of the original layout, never executable import data.
    const host=document.querySelector('#measure');
    const doc=await render(host,project([publicTask(source)]),false,{format:'booklet',singleTaskPreview:true,...(profile===4&&Number.isSafeInteger(ordinal)&&ordinal>0?{singleTaskIndex:ordinal-1}:{})},true,profile);
    const sheets=pages(doc),layout=sheets.map(measured);
    const styles=[...doc.querySelectorAll('head style,head link[rel="stylesheet"]')].map(e=>e.tagName==='LINK'?office().qwPrintStyles('portrait','spread',undefined,true):e.textContent);
    const known=(await profiles()).find(p=>p.profile===profile&&p.styles.length===styles.length&&p.styles.every((s,i)=>s===styles[i]));
    const cssHash=known?.hash??await InkContract.digest(styles);
    layout.forEach(p=>{p.cssHash=cssHash;});
    const witness=p=>[p.cssHash,p.boxes,p.lines];
    if(savedLayout && await InkContract.digest(savedLayout.map(witness))!==await InkContract.digest(layout.map(witness)))
      throw Object.assign(Error('Раскладка издателя изменилась. Исходная рукопись сохранена. Требуется сверка расположения.'),{code:'INK_LAYOUT_CHANGED'});
    // The witness keeps historical bytes/geometry. Only the displayed ordinal changes;
    // the pinned flow and all millimetre coordinates stay unchanged.
    return {profile,layout,sheets:sheets.map(p=>{const clone=p.cloneNode(true);if(profile===4){const label=p.querySelector('.qw-task-heading'),copy=clone.querySelector('.qw-task-heading');if(label&&copy)copy.style.minWidth=label.getBoundingClientRect().width+'px';}if(profile>=2)clone.dataset.inkSheetProfile=String(profile);for(const n of clone.querySelectorAll('.qw-task-marker')){if(/^\d+$/.test(n.textContent))n.textContent+='.';}return clone;})};
  }
  function editorNumber(sheet,number) {
    const label=sheet.querySelector('.qw-task-number');if(!label)return;
    label.textContent=String(number)+'.';
    if(sheet.dataset.inkSheetProfile==='4')return;
    // A historical manuscript is immutable: move the label into its own gutter,
    // never move the condition, diagrams or ink. Long labels may use two lines.
    const d=sheet.ownerDocument,range=d.createRange();range.selectNodeContents(label);
    const flow=sheet.querySelector('.qw-task-flow');if(!flow)return;
    const px=sheet.getBoundingClientRect().width/210;if(!px)return;
    const edge=flow.getBoundingClientRect().left-2.6*px,rect=range.getBoundingClientRect(),left=sheet.getBoundingClientRect().left+px;
    if(rect.right<=edge)return;
    if(rect.width>edge-left){label.style.fontSize=Math.max(5,12*(edge-left)/rect.width)+'pt';label.style.setProperty('font-size',label.style.fontSize,'important');}
    const over=range.getBoundingClientRect().right-edge;
    label.style.position='relative';label.style.left=-Math.max(0,over)/px+'mm';
  }
  function emptySheet(example) {
    const clone=example.cloneNode(false);
    clone.append(example.querySelector('.qw-page-content').cloneNode(false));
    return clone;
  }
  function grid(svg,top,end=289) {
    if(top>=end)return;
    const path=document.createElementNS(ns,'path'),lines=[];
    for(let x=8;x<=202;x+=5)lines.push('M'+x+' '+top+' V'+end);
    for(let y=top;y<=end;y+=5)lines.push('M8 '+y+' H202');
    path.setAttribute('d',lines.join(' '));path.setAttribute('class','lab-grid');
    path.setAttribute('fill','none');path.setAttribute('stroke','#cfddd7');path.setAttribute('stroke-width','.15');svg.append(path);
  }
  function overlay(page,top,style=null) {
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 210 297');
    svg.setAttribute('class','ink-layer');svg.dataset.inkContentEnd=String(Math.max(0,top));const modern=['2','3','4'].includes(page.dataset.inkSheetProfile);const start=Math.max(modern?14:8,Math.ceil(top+2)),end=modern?285:289;
    if(style&&end>start){QuantumInkPaper.validateStyle(style);if(style.kind!=='blank'){const marks=document.createElementNS(ns,'g');marks.setAttribute('class','lab-grid');marks.setAttribute('pointer-events','none');marks.innerHTML=QuantumInkPaper.paint({...style,background:'#ffffff'},8,start,194,end-start); // preserve an unmodified condition and transparent export
    marks.querySelector('g>rect')?.remove();svg.append(marks);}}else grid(svg,start,end);
    page.append(svg);return svg;
  }
  function bottom(layout) {return Math.max(6,...(layout?.boxes||[]).map(b=>b[2]+b[4]));}
  async function shell(source) {
    const doc=await render(frame(),project([publicTask({...office().qwTask('short'),prompt:'Лист решения'})]),false,{format:'booklet',singleTaskPreview:true},true,3);
    doc.querySelector('main').replaceChildren();delete doc.body.dataset.inkSheetProfile;const styles=doc.createElement('style');styles.textContent=[professionalCSS,...profileStyles(4).slice(2)].join('\n');doc.head.append(styles);return doc;
  }
  function selectedWork(rows,layout){
    const work=project(rows.map(row=>{
      const task={...row.task,...publicTask(InkContract.condition(row.task))};
      task.illustrations=(task.illustrations||[]).filter(a=>['prompt','matching'].includes(a.part));
      task.answerVisible=row.task.answerVisible;task.solutionVisible=row.task.solutionVisible;
      return task;
    }));
    work.layout=layout;return work;
  }
  async function student(tasks,layout) {
    return studentWork(selectedWork(tasks,layout));
  }
  function publicWork(work){return office().qwInkStudentWork(work);}
  async function studentWork(work,target=frame(),preparation=null){return render(target,publicWork(work),false,{format:work.layout},false,1,preparation);}
  // Decoration is applied only to the published clone, never to the layout witness.
  // Reserve the existing 8 mm margin, but never cover author ink in that margin.
  function inkClear(sheet,target){
    const rect=target.getBoundingClientRect(),base=sheet.getBoundingClientRect(),px=base.height/297;
    if(!Number.isFinite(px)||px<=0)return false;
    return [...sheet.querySelectorAll('.ink-layer > :not(.lab-grid)')].every(el=>{
      const r=el.getBoundingClientRect();let pad=.5*px;
      for(const node of [el,...el.querySelectorAll('[stroke]')]){
        const style=el.ownerDocument.defaultView.getComputedStyle(node);
        if(style.stroke!=='none')pad=Math.max(pad,((parseFloat(style.strokeWidth)||0)/2+.5)*px);
      }
      return r.right+pad<=rect.left||r.left-pad>=rect.right||r.bottom+pad<=rect.top||r.top-pad>=rect.bottom;
    });
  }
  function marginClear(sheet,from,to){
    const base=sheet.getBoundingClientRect(),scale=297/base.height;
    if(!Number.isFinite(scale))return false;
    const elements=[...sheet.querySelectorAll('.qw-print-section,.ink-layer > :not(.lab-grid)')];
    return elements.every(el=>{
      const r=el.getBoundingClientRect();let pad=0;
      if(el.closest('.ink-layer')){
        pad=.5;
        for(const node of [el,...el.querySelectorAll('[stroke]')]){
          const style=el.ownerDocument.defaultView.getComputedStyle(node);
          if(style.stroke!=='none')pad=Math.max(pad,(parseFloat(style.strokeWidth)||0)/2+.5);
        }
      }
      return (r.bottom-base.top)*scale+pad<=from||(r.top-base.top)*scale-pad>=to;
    });
  }
  function decoratePage(sheet,n,meta){
    if(!meta)return false;let skipped=false;const doc=sheet.ownerDocument,modern=['2','3','4'].includes(sheet.dataset.inkSheetProfile);
    const band=(name,top,height=5)=>{
      const el=doc.createElement('div');el.className=name;el.style.cssText='position:absolute;left:8mm;right:8mm;top:'+top+'mm;height:'+height+'mm;display:flex;align-items:center;justify-content:space-between;gap:4mm;overflow:hidden;font:9pt "QO Print Sans",Arial,sans-serif;color:#333;pointer-events:none;z-index:1;white-space:nowrap;box-sizing:border-box';return el;
    };
    if(meta.title||meta.brand){
      if(marginClear(sheet,1,modern?13:7)){
        const header=band('ink-published-header',modern?2:1,modern?10:5),title=doc.createElement('span'),brand=doc.createElement('span');
        title.textContent=meta.title;
        title.style.cssText='min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:700;color:#202020;font-size:'+(modern?(n===1?'14pt':'11pt'):'9.5pt');
        if(modern){title.style.whiteSpace='normal';title.style.lineHeight='1.1';header.style.borderBottom='.2mm solid #b8b8b8';}
        brand.textContent=meta.brand||'';brand.style.cssText='flex-shrink:0;color:#000;font:700 '+(modern?'15pt':'11pt')+'/1 "QX Handwritten",cursive';header.append(title,brand);sheet.append(header);
        if(title.scrollWidth>title.clientWidth+1||title.scrollHeight>header.clientHeight+1)skipped=true;
      }else skipped=true;
    }
    if(meta.pages){
      if(marginClear(sheet,modern?286:290,296)){
        const footer=band('ink-published-footer',modern?287:290,modern?7:5);footer.style.justifyContent='center';footer.style.fontWeight='600';if(modern)footer.style.borderTop='.2mm solid #b8b8b8';footer.textContent=String(n);sheet.append(footer);
      }else skipped=true;
    }
    return skipped;
  }
  async function teacher(rows,printGrid,format,emitSheet,sourceWork,preparation=null) {
    const checkpoint=async (done,total)=>{preparation?.signal?.throwIfAborted();preparation?.report?.('Рукописные решения',done,total);if(preparation){await new Promise(r=>setTimeout(r,0));preparation.signal?.throwIfAborted();}};
    preparation?.signal?.throwIfAborted();
    const work=publicWork(sourceWork||selectedWork(rows.map(row=>row.task),format));
    const numbered=await render(document.querySelector('#measure'),work,false,{format},false,1,preparation);
    const showNumbers=numbered.querySelector('main')?.dataset.qwNumbering!=='none';
    const labels=rows.map((_,i)=>numbered.querySelector('[data-task="'+(i+1)+'"] .qw-task-number, [data-task="'+(i+1)+'"] .qw-print-number')?.textContent);
    if(showNumbers&&labels.some(label=>!label))throw Error('Издатель не вернул номер задания');
    const meta=sourceWork?{title:numbered.querySelector('.qw-print-title')?.textContent||'',brand:numbered.querySelector('.qw-print-brand .qw-qx-lettering')?.textContent||'',pages:numbered.body.dataset.qwShowPages==='true'}:null;
    const doc=await shell(InkContract.condition(rows[0].task.task)),main=doc.querySelector('main');
    doc.body.classList.toggle('print-grid',printGrid);
    // Screen treatment only, outside the historical layout hash.
    const screen=doc.createElement('style');screen.textContent='@media screen{html,body{background:#e8edf2}.qw-print-page{background:white;box-shadow:0 1px 5px #233c4926}}';
    doc.head.append(screen);
    let outputCount=0,skipped=0,skippedIdentity=0;const collisions=[];
    async function finish(sheet){
      preparation?.signal?.throwIfAborted();if(++outputCount>500)throw Error('Максимальный размер одного PDF — 500 страниц. Разделите документ на несколько частей.');
      if(decoratePage(sheet,outputCount,meta))skipped++;
      doc.body.dataset.inkSkippedHeaders=String(skipped);
      if(emitSheet){await emitSheet(sheet,outputCount,doc);sheet.remove();}
    }
    for(const [index,{task,ink,resources=[]}] of rows.entries()) {
      await checkpoint(index,rows.length);
      const imageResources=new Map(resources.map(entry=>[entry.ref.key,QuantumInkImageView.prepare(entry,window.parent.QuantumOfficeInkHost?.images?.renderVector,{portable:true})]));
      const current=InkContract.condition(task.task);
      if(ink && ink.sourceHash!==await InkContract.digest(current))throw Error('Изменилось условие задания '+task.number+'. Сверьте рукопись перед публикацией.');
      const {sheets,layout}=await prepared(ink?.source||current,ink?.layout,4,task.number);
      const inkPages=ink?.ink.pages||[];
      const taskSheets=[];
      const lastWritten=Math.max(sheets.length-1,inkPages.findLastIndex(p=>p.strokes.length));
      const blankTemplate=emptySheet(sheets[0]);
      for(let i=0;i<Math.max(sheets.length,inkPages.length);i++){
        const last=sheets[i]||emptySheet(blankTemplate);
        const label=last.querySelector('.qw-task-number');let identity=null;
        if(label){label.style.fontWeight='700';if(i===0&&showNumbers){
          // Keep the pinned ordinal in its original gutter. The permanent
          // identity is an out-of-flow, small text line, never a decoration.
          const text=labels[index],match=/^(\d+\.)(\s+\(\d+\))$/.exec(text);
          label.textContent=match?match[1]:text;
          const permanent=work.tasks[index]?.source?.number;
          if(Number.isInteger(permanent)&&permanent>0)label.dataset.qwBankNumber=String(permanent);
          if(match){
            label.style.position='relative';identity=doc.createElement('span');identity.className='ink-bank-identity';
            identity.textContent=match[2];identity.style.cssText='position:absolute;top:100%;left:0;white-space:pre;font:400 6pt/1 "QO Print Sans",Arial,sans-serif;color:#333;pointer-events:none;';
            label.append(identity);
          }
        }else{const heading=label.closest('.qw-task-heading')||label;heading.style.visibility='hidden';heading.setAttribute('aria-hidden','true');}}
        main.append(last);
        const svg=overlay(last,bottom(layout[i]),inkPages[i]?.inkPaperStyle);
        if(!printGrid)svg.querySelector('.lab-grid')?.remove();
        for(const stroke of inkPages[i]?.strokes||[]){
          if(stroke.tool==='image')svg.append(QuantumInkImageView.create(stroke,imageResources.get(stroke.resource.key),doc));
          else svg.insertAdjacentHTML('beforeend',QuantumInk.publishStroke(stroke));
        }
        // Conservative text-overlap warning in the final prepared DOM.
        // Keep author objects and condition geometry unchanged. A drawing
        // over a diagram may be intentional; do not call it a text overlap.
        if(inkPages[i]?.strokes.length&&layout[i]){
          const base=last.getBoundingClientRect(),factor=297/base.height;
          const condition=[...last.querySelectorAll('.qw-task-text')].flatMap(el=>{
            const walker=doc.createTreeWalker(el,NodeFilter.SHOW_TEXT),rects=[];
            while(walker.nextNode()){
              if(!walker.currentNode.textContent.trim()||walker.currentNode.parentElement.closest('figure,svg,math'))continue;
              const range=doc.createRange();range.selectNodeContents(walker.currentNode);
              rects.push(...range.getClientRects());
            }
            return rects;
          });
          const objects=[...svg.children].filter(el=>!el.classList.contains('lab-grid'));
          // Screen-space bounds are conservative; no automatic relocation.
          if(Number.isFinite(factor)&&objects.some(el=>{
            const a=el.getBoundingClientRect();return condition.some(b=>a.width>0&&a.height>0&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top);
          }))collisions.push({task:index+1,sheet:i+1});
        }
        if(identity){
          const flow=last.querySelector('.qw-task-flow'),rect=identity.getBoundingClientRect();
          if((flow&&rect.right>flow.getBoundingClientRect().left)||!inkClear(last,identity)){
            identity.style.visibility='hidden';skippedIdentity++;
          }
        }
        doc.body.dataset.inkSkippedIdentity=String(skippedIdentity);
        if(i<lastWritten){
          await finish(last);sheets[i]=null;
        }else taskSheets.push(last);
      }
      for(const sheet of taskSheets)await finish(sheet);
    }
    await checkpoint(rows.length,rows.length);
    doc.body.dataset.inkTextCollisions=JSON.stringify(collisions);
    return doc;
  }
  async function print(preview=frame()){
    const doc=preview.contentDocument;
    // Pagination already ran. Print the prepared vector DOM directly and retain
    // it for returning from or cancelling the print dialog.
    doc.querySelectorAll('script').forEach(el=>el.remove());
    await doc.fonts.ready;await Promise.all([...doc.images].map(img=>img.decode()));
    office().qwPrintPreparedFrame(preview,true);
  }
  async function printAndWait(target=frame()){
    const win=target.contentWindow;
    let complete;const done=new Promise(resolve=>{complete=resolve;win.addEventListener('afterprint',complete,{once:true});});
    try{await print(target);await done;}finally{win.removeEventListener('afterprint',complete);}
  }
  function setPrintTitle(title,target=frame()){target.contentDocument.title=title;}
  return {prepared,shell,editorNumber,emptySheet,overlay,bottom,student,studentWork,teacher,print,printAndWait,setPrintTitle};
})();
