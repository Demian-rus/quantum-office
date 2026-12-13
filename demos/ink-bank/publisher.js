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
  function project(tasks) {
    return {...office().qwProject(),layout:'booklet',tasks,title:'Работа',
      printSettings:{orientation:'portrait',showTitle:false,showMeta:false,showVariant:false,showPageNumbers:false,partHeadings:false}};
  }
  async function render(target,work,teacher,options,minimal) {
    let html=office().qwPrintDocumentHTML(work,teacher,minimal?{...options,inkPinnedLayout:true}:options);
    if(minimal)html=html.replace('</head>','<style>'+cleanCSS+'</style></head>');
    await new Promise(resolve=>{target.onload=resolve;target.srcdoc=html;});
    target.onload=null;
    const win=target.contentWindow;await win.qwPrintReady;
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
  async function prepared(source,savedLayout) {
    // All HTML inserted into an active document is generated anew by Office.
    // Saved markup is evidence of the original layout, never executable import data.
    const host=document.querySelector('#measure');
    const doc=await render(host,project([publicTask(source)]),false,{format:'booklet',singleTaskPreview:true},true);
    const sheets=pages(doc),layout=sheets.map(measured);
    const cssHash=await InkContract.digest([...doc.querySelectorAll('head style,head link[rel="stylesheet"]')].map(e=>e.tagName==='LINK'?office().qwPrintStyles('portrait','spread',undefined,true):e.textContent));
    layout.forEach(p=>{p.cssHash=cssHash;});
    const witness=p=>[p.cssHash,p.boxes,p.lines];
    if(savedLayout && await InkContract.digest(savedLayout.map(witness))!==await InkContract.digest(layout.map(witness)))
      throw Object.assign(Error('Раскладка издателя изменилась. Исходная рукопись сохранена. Требуется сверка расположения.'),{code:'INK_LAYOUT_CHANGED'});
    // The witness keeps historical bytes/geometry. Only the displayed ordinal changes;
    // the pinned flow and all millimetre coordinates stay unchanged.
    return {layout,sheets:sheets.map(p=>{const clone=p.cloneNode(true);for(const n of clone.querySelectorAll('.qw-task-marker')){if(/^\d+$/.test(n.textContent))n.textContent+='.';}return clone;})};
  }
  function emptySheet(example) {
    const clone=example.cloneNode(false);
    clone.append(example.querySelector('.qw-page-content').cloneNode(false));
    return clone;
  }
  function grid(svg,top) {
    if(top>=289)return;
    const path=document.createElementNS(ns,'path'),lines=[];
    for(let x=8;x<=202;x+=5)lines.push('M'+x+' '+top+' V289');
    for(let y=top;y<=289;y+=5)lines.push('M8 '+y+' H202');
    path.setAttribute('d',lines.join(' '));path.setAttribute('class','lab-grid');
    path.setAttribute('fill','none');path.setAttribute('stroke','#cfddd7');path.setAttribute('stroke-width','.15');svg.append(path);
  }
  function overlay(page,top) {
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 210 297');
    svg.setAttribute('class','ink-layer');grid(svg,Math.max(8,Math.ceil(top+2)));page.append(svg);return svg;
  }
  function bottom(layout) {return Math.max(6,...(layout?.boxes||[]).map(b=>b[2]+b[4]));}
  async function shell(source) {
    const doc=await render(frame(),project([publicTask(source)]),false,{format:'booklet',singleTaskPreview:true},true);
    doc.querySelector('main').replaceChildren();return doc;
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
  async function studentWork(work){return render(frame(),publicWork(work),false,{format:work.layout},false);}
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
    if(!meta)return false;let skipped=false;const doc=sheet.ownerDocument;
    const band=(name,top)=>{
      const el=doc.createElement('div');el.className=name;el.style.cssText='position:absolute;left:8mm;right:8mm;top:'+top+'mm;height:5mm;display:flex;align-items:center;justify-content:space-between;gap:4mm;overflow:hidden;font:8.5pt "QO Print Sans",Arial,sans-serif;color:#333;pointer-events:none;z-index:1;white-space:nowrap;';return el;
    };
    if(meta.title||meta.brand){
      if(marginClear(sheet,1,7)){
        const header=band('ink-published-header',1),title=doc.createElement('span'),brand=doc.createElement('span');
        title.textContent=meta.title;title.style.cssText='min-width:0;overflow:hidden;text-overflow:ellipsis';brand.textContent=meta.brand?'QX | Квант Икс':'';brand.style.flexShrink='0';header.append(title,brand);sheet.append(header);
      }else skipped=true;
    }
    if(meta.pages){
      if(marginClear(sheet,290,296)){
        const footer=band('ink-published-footer',290);footer.style.justifyContent='center';footer.textContent=String(n);sheet.append(footer);
      }else skipped=true;
    }
    return skipped;
  }
  async function teacher(rows,printGrid,format,emitSheet,sourceWork) {
    const work=publicWork(sourceWork||selectedWork(rows.map(row=>row.task),format));
    const numbered=await render(document.querySelector('#measure'),work,false,{format},false);
    const showNumbers=numbered.querySelector('main')?.dataset.qwNumbering!=='none';
    const labels=rows.map((_,i)=>numbered.querySelector('[data-task="'+(i+1)+'"] .qw-task-number, [data-task="'+(i+1)+'"] .qw-print-number')?.textContent);
    if(showNumbers&&labels.some(label=>!label))throw Error('Издатель не вернул номер задания');
    const meta=sourceWork?{title:numbered.querySelector('.qw-print-title')?.textContent||'',brand:numbered.body.dataset.qwTheme==='academic',pages:numbered.body.dataset.qwShowPages==='true'}:null;
    const doc=await shell(InkContract.condition(rows[0].task.task)),main=doc.querySelector('main');
    doc.body.classList.toggle('print-grid',printGrid);
    // Screen treatment only, outside the historical layout hash.
    const screen=doc.createElement('style');screen.textContent='@media screen{html,body{background:#e8edf2}.qw-print-page{background:white;box-shadow:0 1px 5px #233c4926}}';
    doc.head.append(screen);
    let outputCount=0,skipped=0,skippedIdentity=0;
    async function finish(sheet){
      if(++outputCount>100)throw Error('Максимальный размер одного PDF — 100 страниц');
      if(decoratePage(sheet,outputCount,meta))skipped++;
      doc.body.dataset.inkSkippedHeaders=String(skipped);
      if(emitSheet){await emitSheet(sheet,outputCount,doc);sheet.remove();}
    }
    for(const [index,{task,ink,resources=[]}] of rows.entries()) {
      const imageResources=new Map(resources.map(entry=>[entry.ref.key,QuantumInkImageView.prepare(entry,window.parent.QuantumOfficeInkHost?.images?.renderVector,{portable:true})]));
      const current=InkContract.condition(task.task);
      if(ink && ink.sourceHash!==await InkContract.digest(current))throw Error('Изменилось условие задания '+task.number+'. Сверьте рукопись перед публикацией.');
      const {sheets,layout}=await prepared(ink?.source||current,ink?.layout);
      const inkPages=ink?.ink.pages||[];
      const taskSheets=[];
      const lastWritten=Math.max(sheets.length-1,inkPages.findLastIndex(p=>p.strokes.length));
      const blankTemplate=emptySheet(sheets[0]);
      for(let i=0;i<Math.max(sheets.length,inkPages.length);i++){
        const last=sheets[i]||emptySheet(blankTemplate);
        const label=last.querySelector('.qw-task-number');let identity=null;
        if(label){if(showNumbers){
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
        }else label.style.visibility='hidden';}
        main.append(last);
        const svg=overlay(last,bottom(layout[i]));
        if(!printGrid)svg.querySelector('.lab-grid')?.remove();
        for(const stroke of inkPages[i]?.strokes||[]){
          if(stroke.tool==='image')svg.append(QuantumInkImageView.create(stroke,imageResources.get(stroke.resource.key),doc));
          else svg.insertAdjacentHTML('beforeend',QuantumInk.publishStroke(stroke));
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
    return doc;
  }
  async function print(){
    const preview=frame(), doc=preview.contentDocument;
    // Pagination already ran. Print the prepared vector DOM directly and retain
    // it for returning from or cancelling the print dialog.
    doc.querySelectorAll('script').forEach(el=>el.remove());
    await doc.fonts.ready;await Promise.all([...doc.images].map(img=>img.decode()));
    office().qwPrintPreparedFrame(preview,true);
  }
  async function printAndWait(){
    const win=frame().contentWindow;
    const done=new Promise(resolve=>win.addEventListener('afterprint',resolve,{once:true}));
    await print();await done;
  }
  function setPrintTitle(title){frame().contentDocument.title=title;}
  return {prepared,shell,emptySheet,overlay,bottom,student,studentWork,teacher,print,printAndWait,setPrintTitle};
})();
