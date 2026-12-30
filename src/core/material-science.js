function materialParagraphTools(){
 const numeric=(key,label,min,max,step)=>'<label>'+label+' <input data-ms="'+key+'" aria-label="'+label+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
 return '<details class="ms-paragraph"><summary>Абзац</summary><div>'+
 numeric('line','Межстрочный интервал',1,3,.05)+numeric('before','Перед абзацем, пт',0,48,.5)+numeric('after','После абзаца, пт',0,48,.5)+numeric('indent','Отступ, пт',0,72,.5)+'</div></details>';
}
function materialScienceSVG(item){
 return item.kind==='graph'?qwGraphSVG(qwValidateGraph(item.model)):qwDiagramSVG(qwValidateDiagram(item.model));
}
function materialScienceDefault(kind){
 return kind==='graph'?qwGraphDefault():kind==='geometry'?
  qwValidateDiagram([{kind:'rightTriangle',x:140,y:65,x2:370,y2:245,label:''}]):[];
}
function materialOpenScience(kind,item=null,afterId=null){
 const root=materialRoot(),geometry=kind==='geometry'||item?.drawing==='geometry';
 if(geometry)kind='diagram';
 materialCloseMenu();
 const model=item?item.model:materialScienceDefault(geometry?'geometry':kind),owner=materialSession.doc,anchor=afterId||materialSession.active;
 const prior=JSON.stringify(model);
 // The shared editor owns a working copy. Only its Apply action reaches this callback.
 qwVisualEditor(kind,{[kind]:model},(_,validated)=>{
  if(!root.isConnected||materialSession.doc!==owner||!materialObjectLocation(anchor))throw Error('Исходный материал изменился. Правки остались в редакторе.');
  if(item){
   if(materialObjectLocation(item.id)?.item!==item||JSON.stringify(item.model)!==prior)throw Error('Исходный объект изменился.');
   if(JSON.stringify(validated)!==prior){item.model=validated;materialChanged();}
   return ()=>materialDraw();
  }
  const done=materialInsert([{id:materialId(),kind,model:validated,...(geometry?{drawing:'geometry'}:{})}],afterId,true);
  if(!done)throw Error('Не удалось вставить объект. Проверьте ограничения материала.');
  return done;
 },null,null,root);
}
async function materialScienceExport(item,format){
 const template=document.createElement('template');template.innerHTML=materialScienceSVG(item);
 const svg=template.content.firstElementChild;
 const view=svg.viewBox.baseVal,scale=1040/Math.max(view.width,view.height);
 svg.setAttribute('width',String(Math.max(1,Math.round(view.width*scale))));
 svg.setAttribute('height',String(Math.max(1,Math.round(view.height*scale))));
 if(format==='transparent'||(format==='svg'&&!svg.dataset.qxScientificStyle&&item.kind==='diagram'&&item.model.some(o=>qwIsSolid(o.kind)))){
  svg.style.background='transparent';
  svg.querySelector('[data-qx-art-paper]')?.remove();svg.querySelector('[data-qx-plot-paper]')?.setAttribute('fill','none');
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
 const figure=document.createElement('figure');figure.className='ms-scientific';figure.innerHTML=materialScienceSVG(entry);materialApplyFigureSize(entry,figure);
 if(entry.layoutGroup?.mode==='row')wrap.style.setProperty('--ms-layout-weight',String(materialLayoutWeight(entry)));
 figure.dataset.align=entry.align||'center';
 if(entry.caption){const caption=document.createElement('figcaption');caption.textContent=entry.caption;figure.append(caption);}
 figure.ondblclick=()=>materialOpenScience(entry.kind,entry);
 wrap.append(figure);materialSelectFigure(entry,figure);materialResizeHandles(entry,figure,figure.querySelector('svg'));
}
function materialScienceSettings(entry,host){
 const editing=document.createElement('section');editing.className='ms-property-group';editing.innerHTML='<h3>Содержимое</h3><button type="button" data-science="edit">'+(entry.kind==='graph'?'Изменить график':'Изменить схему')+'</button>';
 editing.querySelector('[data-science=edit]').onclick=()=>materialOpenScience(entry.kind,entry);
 const figure=materialRoot().querySelector('[data-ms-object="'+entry.id+'"] figure');
 const layout=document.createElement('section');layout.className='ms-property-group';layout.innerHTML='<h3>Размещение</h3><div class="ms-property-field"><label for="ms-science-width" data-science="width-label">Ширина</label><div class="ms-value-control"><input id="ms-science-width" type="number" data-science="width" min="10" max="100" step="1" inputmode="numeric"><span data-science="width-unit">%</span></div></div><div class="ms-property-field ms-property-field-align"><span>Выравнивание</span><div class="ms-segmented" role="group" aria-label="Выравнивание рисунка"><button type="button" data-align="left" aria-label="Слева">Слева</button><button type="button" data-align="center" aria-label="По центру">По центру</button><button type="button" data-align="right" aria-label="Справа">Справа</button></div></div>';
 const input=layout.querySelector('[data-science=width]');
 const inRow=entry.layoutGroup?.mode==='row';
 if(inRow){layout.querySelector('[data-science="width-label"]').textContent='Размер в ряду';layout.querySelector('[data-science="width-unit"]').hidden=true;const hint=document.createElement('small');hint.className='ms-property-hint';hint.textContent='Относительно соседних иллюстраций.';layout.querySelector('[data-science=width]').closest('.ms-property-field').after(hint);}
 const currentWidth=()=>inRow?materialLayoutWeight(entry):entry.width??Math.round(100*figure.getBoundingClientRect().width/figure.parentElement.getBoundingClientRect().width);
 input.value=currentWidth();
 input.onchange=()=>{if(input.value&&input.checkValidity()){entry.width=Number(input.value);materialApplyFigureSize(entry,figure);materialChanged();}else materialProperties();};
 input.oninput=()=>{if(input.value&&input.checkValidity())materialApplyFigureSize(entry,figure,Number(input.value));};
 input.onblur=()=>{input.value=currentWidth();materialApplyFigureSize(entry,figure);};
 layout.querySelectorAll('[data-align]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.align===(entry.align||'center')));button.onclick=()=>{entry.align=button.dataset.align;figure.dataset.align=entry.align;layout.querySelectorAll('[data-align]').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));materialChanged();};});
 const captionGroup=document.createElement('section');captionGroup.className='ms-property-group';captionGroup.innerHTML='<h3>Подпись</h3><label class="ms-property-field ms-property-field-stack"><span>Текст подписи</span><textarea data-science="caption" maxlength="500" rows="2"></textarea></label>';
 const caption=captionGroup.querySelector('[data-science=caption]');caption.value=entry.caption||'';
 caption.onchange=()=>{
  entry.caption=caption.value;const tag=figure.querySelector('figcaption')||document.createElement('figcaption');
  if(entry.caption){tag.textContent=entry.caption;figure.append(tag);}else tag.remove();
  materialChanged();
 };
 const exportGroup=document.createElement('section');exportGroup.className='ms-property-group';
 exportGroup.innerHTML='<h3>Экспорт</h3><div class="ms-export-controls"><select aria-label="Формат иллюстрации"><option value="svg">SVG</option><option value="png">PNG</option><option value="transparent">Прозрачный PNG</option></select><button type="button" data-science="export">Скачать рисунок</button></div>';
 exportGroup.querySelector('[data-science=export]').onclick=()=>materialScienceExport(entry,exportGroup.querySelector('select').value).catch(e=>status(e.message,true));
 host.append(layout,captionGroup,editing,exportGroup);
}
function materialFormula(el,atom=null,afterId=null){
 const s=materialSession,mark=s.bookmark;
 const display=atom?.dataset.qwLiveAtom==='display';
 const initial=atom?.querySelector('math')?.dataset.qwMathSource||atom?.dataset.qwLiveValue||'';
 const format=qwLiveEquationFormat(atom,display);
 qwEquationEditor(initial,(value,color,layout)=>{
  if(atom&&value===initial&&layout.size===format.size&&layout.mode===format.mode)return;
  const source=qwEquationSource(value,layout);
  if(afterId){materialInsert([{...materialText(),source}],afterId);return;}
  qwLiveRestore(el,mark);
  const temp=document.createElement('template');temp.innerHTML=qwLiveHTML(source);
  const next=temp.content.querySelector('[data-qw-live-atom]');
  if(!next)return;
  qwLivePlaceFormula(el,next,atom);
  el.dispatchEvent(new Event('input',{bubbles:true}));
 },display,()=>{if(el?.isConnected&&!afterId)qwLiveRestore(el,mark);},undefined,'',format);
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