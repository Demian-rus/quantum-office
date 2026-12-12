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
    let html=office().qwPrintDocumentHTML(work,teacher,options);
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
    const cssHash=await InkContract.digest([...doc.querySelectorAll('head style,head link[rel="stylesheet"]')].map(e=>e.tagName==='LINK'?office().qwPrintStyles('portrait','spread'):e.textContent));
    layout.forEach(p=>{p.cssHash=cssHash;});
    const witness=p=>[p.cssHash,p.boxes,p.lines];
    if(savedLayout && await InkContract.digest(savedLayout.map(witness))!==await InkContract.digest(layout.map(witness)))
      throw Object.assign(Error('Раскладка издателя изменилась. Исходная рукопись сохранена. Требуется сверка расположения.'),{code:'INK_LAYOUT_CHANGED'});
    return {layout,sheets:sheets.map(p=>p.cloneNode(true))};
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
    return render(frame(),selectedWork(tasks,layout),false,{format:layout},false);
  }
  function answerArea(sheet,layout) {
    const ink=[...sheet.querySelectorAll('.ink-layer > :not(.lab-grid)')].map(el=>{
      if(el.hasAttribute('data-image-bounds')){const b=JSON.parse(el.getAttribute('data-image-bounds'));return {left:b.x,right:b.u,top:b.y,bottom:b.v};}
      const b=el.getBBox(), pad=Number(el.getAttribute('stroke-width')||0)/2;
      return {left:b.x-pad,right:b.x+b.width+pad,top:b.y-pad,bottom:b.y+b.height+pad};
    });
    return {sheet,svg:sheet.querySelector('.ink-layer'),floor:Math.max(8,bottom(layout)+3),ink};
  }
  function placeAnswer(node,area) {
    const {sheet,ink,floor}=area, gap=2;
    node.style.cssText='position:absolute;left:8mm;top:8mm;width:max-content;max-width:194mm;margin:0';
    sheet.append(node);
    const rect=node.getBoundingClientRect(),width=rect.width/mm,height=rect.height/mm;
    // Prefer following all handwriting. Then try free bands and side-by-side space.
    const ys=[...new Set([floor,...ink.map(b=>Math.max(floor,b.bottom+gap))])].sort((a,b)=>b-a);
    function place(x,y){
      node.style.left=x+'mm';node.style.top=y+'mm';area.floor=y+height+gap;return true;
    }
    const byLeft=[...ink].sort((a,b)=>a.left-b.left);
    for(const y of ys){
      if(y+height>289.05)continue;
      let x=8;
      for(const b of byLeft){
        if(y>=b.bottom+gap || y+height<=b.top-gap || x>=b.right+gap)continue;
        if(x+width<=b.left-gap)break;
        x=b.right+gap;
      }
      if(x+width<=202.05)return place(x,y);
    }
    // A long diagonal or hollow polygon may have a sheet-sized bounding box.
    // Ask the SVG renderer about the painted area before allocating another sheet.
    if(area.svg && !area.svg.querySelector('[data-ink-image]') && floor+height<=289 && width<=194.05){
      const matrix=area.svg.getCTM(),probe=area.svg.createSVGRect();
      probe.width=(width+2*gap)*matrix.a;probe.height=(height+2*gap)*matrix.d;
      for(let y=floor;y+height<=289.05;y+=gap){
        probe.y=(y-gap)*matrix.d+matrix.f;
        for(let x=8;x+width<=202.05;x+=gap){
          probe.x=(x-gap)*matrix.a+matrix.e;
          if(!area.svg.getIntersectionList(probe,null).length)return place(x,y);
        }
      }
    }
    node.remove();return false;
  }
  async function teacher(rows,printGrid,format,emitSheet,sourceWork) {
    const work=sourceWork||selectedWork(rows.map(row=>row.task),format);
    const numbered=await render(document.querySelector('#measure'),work,false,{format},false);
    const labels=rows.map((_,i)=>numbered.querySelector('[data-task="'+(i+1)+'"] .qw-task-number, [data-task="'+(i+1)+'"] .qw-print-number')?.textContent);
    if(labels.some(label=>!label))throw Error('Издатель не вернул номер задания');
    const doc=await shell(InkContract.condition(rows[0].task.task)),main=doc.querySelector('main');
    doc.body.classList.toggle('print-grid',printGrid);
    let outputCount=0;
    async function finish(sheet){
      if(++outputCount>100)throw Error('Максимальный размер одного PDF — 100 страниц');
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
        const label=last.querySelector('.qw-task-number');if(label)label.textContent=labels[index];
        main.append(last);
        if(label){
          // Work numbers can include a permanent bank number, wider than the
          // reserved gutter. Keep the pinned condition and all Ink coordinates.
          const flow=last.querySelector('.qw-task-flow'),range=doc.createRange();
          range.selectNodeContents(label);
          if(flow&&range.getBoundingClientRect().right>flow.getBoundingClientRect().left-2){
            label.style.display='block';label.style.width='max-content';
            label.style.transform='translateY(calc(-100% - 1mm))';
          }
        }
        const svg=overlay(last,bottom(layout[i]));
        if(!printGrid)svg.querySelector('.lab-grid')?.remove();
        for(const stroke of inkPages[i]?.strokes||[]){
          if(stroke.tool==='image')svg.append(QuantumInkImageView.create(stroke,imageResources.get(stroke.resource.key),doc));
          else svg.insertAdjacentHTML('beforeend',QuantumInk.publishStroke(stroke));
        }
        if(i<lastWritten){
          await finish(last);sheets[i]=null;
        }else taskSheets.push(last);
      }
      if(task.task.answer.trim()||task.task.illustrations?.some(a=>a.part==='answer')){
        const answerDoc=await render(document.querySelector('#measure'),project([task.task]),true,
          {format:'answers',keyMode:'detailed',includePrompt:false,includeComments:false,includeCriteria:false},true);
        // Keep only the published answer. Existing text solutions remain a separate bank field.
        const answers=[...answerDoc.querySelectorAll('.qw-answer-caption')];
        if(!answers.length)throw Error('Издатель не сформировал ответ');
        let index=0,area=answerArea(taskSheets[0],layout[lastWritten]);
        for(const answer of answers){
          const node=doc.importNode(answer,true);
          await Promise.all([...node.querySelectorAll('img')].map(img=>img.decode()));
          while(!placeAnswer(node,area)){
            index++;
            if(index>=taskSheets.length){
              const blank=emptySheet(blankTemplate);main.append(blank);taskSheets.push(blank);
              area=answerArea(blank);
              if(!placeAnswer(node,area))throw Error('Ответ превышает доступную площадь страницы');
              break;
            }
            area=answerArea(taskSheets[index],layout[lastWritten+index]);
          }
        }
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
  return {prepared,shell,emptySheet,overlay,bottom,student,teacher,
    print};
})();
