function materialParagraphTools(){
 const numeric=(key,label,min,max,step)=>'<label>'+label+' <input data-ms="'+key+'" aria-label="'+label+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
 return '<details class="ms-paragraph"><summary>Абзац</summary><div>'+
 numeric('line','Межстрочный интервал',1,3,.05)+numeric('before','Перед абзацем, пт',0,48,.5)+numeric('after','После абзаца, пт',0,48,.5)+numeric('indent','Отступ, пт',0,72,.5)+'</div></details>';
}
function materialScienceSVG(item){
 return item.kind==='graph'?qwGraphSVG(qwValidateGraph(item.model)):qwDiagramSVG(qwValidateDiagram(item.model));
}
function materialOpenScience(kind,item=null,afterId=null){
 const root=materialRoot(),geometry=kind==='geometry'||item?.drawing==='geometry';
 if(geometry)kind='diagram';
 materialCloseMenu();
 const model=item?item.model:kind==='graph'?qwGraphDefault():geometry?
  qwValidateDiagram([{kind:'rightTriangle',x:140,y:65,x2:370,y2:245,label:''}]):[];
 // The shared editor owns a working copy. Only its Apply action reaches this callback.
 qwVisualEditor(kind,{[kind]:model},(_,validated)=>{
  if(item){item.model=validated;materialChanged();materialDraw();}
  else materialInsert([{id:materialId(),kind,model:validated,...(geometry?{drawing:'geometry'}:{})}],afterId);
 },null,null,root);
}
async function materialScienceExport(item,format){
 const template=document.createElement('template');template.innerHTML=materialScienceSVG(item);
 const svg=template.content.firstElementChild;
 const view=svg.viewBox.baseVal,scale=1040/Math.max(view.width,view.height);
 svg.setAttribute('width',String(Math.max(1,Math.round(view.width*scale))));
 svg.setAttribute('height',String(Math.max(1,Math.round(view.height*scale))));
 if(format==='transparent'||(format==='svg'&&item.kind==='diagram'&&item.model.some(o=>qwIsSolid(o.kind)))){
  svg.style.background='transparent';
  if(item.kind==='graph')svg.querySelector('rect[fill="white"]')?.setAttribute('fill','none');
 }
 const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
 const base=safeFile(materialSession.doc.title)+'-'+(item.kind==='graph'?'график':'схема')+'-'+item.id.slice(-6);
 if(format==='svg'){await download(base+'.svg',blob,'image/svg+xml');return;}
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=Number(svg.getAttribute('width'));canvas.height=Number(svg.getAttribute('height'));
  const ctx=canvas.getContext('2d');
  if(format!=='transparent'){ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);}
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!png)throw Error('Не удалось получить PNG');
  await download(base+(format==='transparent'?'-прозрачный':'')+'.png',png,'image/png');
 }finally{URL.revokeObjectURL(url);}
}
function materialScienceView(entry,wrap){
 const figure=document.createElement('figure');figure.className='ms-scientific';figure.innerHTML=materialScienceSVG(entry);if(entry.width!==undefined)figure.style.width=entry.width+'%';
 figure.dataset.align=entry.align||'center';
 if(entry.caption){const caption=document.createElement('figcaption');caption.textContent=entry.caption;figure.append(caption);}
 figure.ondblclick=()=>materialOpenScience(entry.kind,entry);
 wrap.append(figure);materialSelectFigure(entry,figure);materialResizeHandles(entry,figure,figure.querySelector('svg'));
}
function materialScienceSettings(entry,host){
 const actions=document.createElement('div');actions.className='ms-science-actions';
 actions.innerHTML='<button data-science="edit">'+(entry.kind==='graph'?'Изменить график':'Изменить схему')+'</button><select aria-label="Формат иллюстрации"><option value="svg">SVG</option><option value="png">PNG</option><option value="transparent">Прозрачный PNG</option></select><button data-science="export">Скачать рисунок</button>';
 actions.querySelector('[data-science=edit]').onclick=()=>materialOpenScience(entry.kind,entry);
 actions.querySelector('[data-science=export]').onclick=()=>materialScienceExport(entry,actions.querySelector('select').value).catch(e=>status(e.message,true));
 const figure=materialRoot().querySelector('[data-ms-object="'+entry.id+'"] figure');
 const width=document.createElement('label');width.innerHTML='Ширина, % <input type="number" data-science="width" min="10" max="100">';
 const input=width.querySelector('input');input.value=entry.width??Math.round(100*figure.getBoundingClientRect().width/figure.parentElement.getBoundingClientRect().width);
 input.onchange=()=>{if(input.value&&input.checkValidity()){entry.width=Number(input.value);figure.style.width=entry.width+'%';materialChanged();}else materialProperties();};
 const label=document.createElement('label');label.textContent='Подпись';
 const caption=document.createElement('input');caption.dataset.science='caption';caption.maxLength=500;caption.value=entry.caption||'';label.append(caption);
 const align=document.createElement('select');align.dataset.science='align';align.setAttribute('aria-label','Выравнивание рисунка');
 for(const [id,title] of [['left','Слева'],['center','По центру'],['right','Справа']])align.add(new Option(title,id));
 align.value=entry.align||'center';
 align.onchange=()=>{figure.dataset.align=entry.align=align.value;materialChanged();};
 caption.onchange=()=>{
  entry.caption=caption.value;const tag=figure.querySelector('figcaption')||document.createElement('figcaption');
  if(entry.caption){tag.textContent=entry.caption;figure.append(tag);}else tag.remove();
  materialChanged();
 };
 host.append(width,align,label,actions);
}
function materialFormula(el,atom=null,afterId=null){
 const s=materialSession,mark=s.bookmark;
 const dialog=qwDialog('Формула','<label>Математическая запись<textarea data-ms-formula rows="3" maxlength="600"></textarea></label><div data-ms-preview></div><small role="status"></small>', '<button data-ms-apply>Применить</button>');
 const input=dialog.querySelector('textarea'),preview=dialog.querySelector('[data-ms-preview]'),apply=dialog.querySelector('[data-ms-apply]');
 const display=atom?.dataset.qwLiveAtom==='display';
 input.value=atom?.querySelector('math')?.dataset.qwMathSource||atom?.dataset.qwLiveValue||'';
 function update(){
  try{if(!input.value.trim())throw Error('Введите формулу');qwMath(input.value);
   preview.innerHTML=qwRichMath(input.value,display);dialog.querySelector('small').textContent='';apply.disabled=false;
  }catch(e){preview.replaceChildren();dialog.querySelector('small').textContent=e.message;apply.disabled=true;}
 }
 input.oninput=update;update();input.focus();
 apply.onclick=()=>{
  const value=input.value,source=display?'$$\n'+value+'\n$$':'\\('+value+'\\)';
  dialog.close();
  if(afterId){materialInsert([{...materialText(),source}],afterId);return;}
  qwLiveRestore(el,mark);
  const temp=document.createElement('template');temp.innerHTML=qwLiveHTML(source);
  const next=temp.content.querySelector('[data-qw-live-atom]');
  if(!next)return;
  const range=qwLiveRange(el);
  if(atom)atom.replaceWith(next);else{range.deleteContents();range.insertNode(next);}
  range.setStartAfter(next);range.collapse(true);
  const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
  el.dispatchEvent(new Event('input',{bubbles:true}));
 };
}
function materialRichInsert(kind,afterId=null){
 const s=materialSession,el=materialRoot().querySelector('[data-ms-text="'+s.active+'"]');
 if(!el&&!afterId){status('Установите курсор в текст материала');return;}
 if(kind==='formula'){materialFormula(el,null,afterId);return;}
 const source=kind==='table'?'| Величина | Значение |\n| --- | --- |\n| Обозначение | Единица |':'> [!definition] Определение\n> Текст определения';
 if(afterId){materialInsert([{...materialText(),source}],afterId);return;}
 qwLiveRestore(el,s.bookmark);qwLiveInsertBlock(el,qwLiveHTML(source));
 el.dispatchEvent(new Event('input',{bubbles:true}));
}
