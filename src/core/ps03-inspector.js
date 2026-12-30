/* Typed Photo commands. Their geometry belongs to the component, not to the app-wide ribbon. */
function ps03TextCommand(act,val,label,role='command',extra=''){
 const kind=act==='fav'?'icon':act==='edit'||act==='equation-edit'?'label-icon':'label';
 const glyph=act==='edit'?'pencil':act==='equation-edit'?'sigma':null;
 return '<button type="button" data-qo-lift="surface" class="ps03-command ps03-command-'+kind+'" data-qo-command="'+role+'" data-ps-type="'+esc(act)+'" data-type-value="'+esc(val)+'" title="'+esc(label)+'" '+extra+'>'+(glyph?qoWorkIcon(glyph,16):'')+'<span>'+esc(label)+'</span></button>';
}
function ps03FontCommand(o,from){
 const name=o.font||'Segoe UI',t='Шрифт: '+name+'. Открыть каталог шрифтов';
 return '<button type="button" class="ps03-font-pick" data-qo-command="launch" data-ps03-font-trigger="'+from+'" '+(from==='inspector'?'data-ps-type="catalog" ':'')+'aria-haspopup="dialog" aria-expanded="false" aria-label="'+esc(t)+'" title="'+esc(t)+'" '+(o.locked?'disabled':'')+'><span>'+esc(name)+'</span>'+qoWorkIcon('chevron-down',14)+'</button>';
}
function ps03TextToggle(o,k,label){
 return '<label class="qo-choice qs-toggle ps03-toggle"><input type="checkbox" data-qs-text="'+k+'" '+((k==='wrap'?o.textBox:o[k])?'checked ':'')+(o.locked?'disabled ':'')+'><span>'+label+'</span></label>';
}
function ps03TextProperties(o){
 const old=document.querySelector('.qs-text-properties [data-ps03-effects]');if(old)qoTextEffectsOpen=old.open;
 const dis=o.locked?'disabled':'',field=(...args)=>qoPhotoTextField(o,...args);
 const options=(xs,value)=>xs.map(([k,t])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+t+'</option>').join('');
 return '<section class="qs-text-properties ps03-text" aria-label="Оформление текста"><h4>Оформление текста</h4>'+psTypeWarning(o)+
 '<div class="ps03-writing"><label class="qs-inspector-label">Текст<textarea id="qs-object-text" rows="2" maxlength="10000" '+dis+'>'+esc(o.text||'')+'</textarea></label>'+psTypeDoButton('edit','','Править на холсте','command',dis)+'</div>'+
 '<div class="ps03-font-size"><div class="qs-inspector-label"><span>Гарнитура</span>'+ps03FontCommand(o,'inspector')+'</div><label class="qs-inspector-label">Размер<input id="qs-object-size" type="number" min="8" max="300" aria-label="Размер шрифта" value="'+o.size+'" '+dis+'></label></div>'+
 '<div class="qs-text-toggles ps03-toggle-grid" role="group" aria-label="Начертание и перенос">'+[['bold','Полужирный'],['italic','Курсив'],['underline','Подчёркивание'],['wrap','Перенос в рамке']].map(([k,t])=>ps03TextToggle(o,k,t)).join('')+'</div>'+
 '<div class="ps03-typopair"><label class="qs-inspector-label">Выравнивание<select data-qs-text="align" '+dis+'>'+options([['left','Слева'],['center','По центру'],['right','Справа']],o.align||'left')+'</select></label><label class="qs-inspector-label">Регистр<select data-qs-text="textCase" '+dis+'>'+options([['normal','Как введено'],['upper','ПРОПИСНЫЕ'],['lower','строчные']],o.textCase||'normal')+'</select></label></div>'+
 '<div class="ps03-typopair" data-ps03-spacing>'+field('spacing','Межбуквенный','number',-3,30,.5)+field('lineHeight','Межстрочный','number',.7,3,.05,1.25)+'</div>'+
 '<details data-ps03-effects '+(qoTextEffectsOpen?'open':'')+'><summary>Эффекты текста</summary><div class="ps03-effects-inner">'+field('outlineWidth','Толщина контура','number',0,20,.5)+field('outlineColor','Цвет контура','color','','','1','#000000')+ps03TextToggle(o,'shadow','Тень')+field('shadowColor','Цвет тени','color','','','1','#000000')+'<div class="ps03-typopair">'+field('shadowX','Сдвиг тени X','number',-100,100,1,4)+field('shadowY','Сдвиг тени Y','number',-100,100,1,4)+'</div>'+field('shadowBlur','Размытие тени','number',0,50,1,6)+ps03TextToggle(o,'textBackground','Подложка')+field('textBackgroundColor','Цвет подложки','color','','','1','#ffffff')+field('textBackgroundOpacity','Непрозрачность подложки','number',0,1,.05,1)+field('textPadding','Поля подложки','number',0,96,1)+'</div></details></section>';
}
function ps03ContextControls(o,sel){
 if(!o||sel.length!==1)return '';
 const disabled=o.locked?'disabled':'',btn=(k,text,icon,pressed)=>'<button type="button" data-ps03-ctx="'+k+'" data-qo-command="tool" aria-label="'+text+'" title="'+text+'" '+(pressed===undefined?'':'aria-pressed="'+!!pressed+'" ')+disabled+'>'+(['bold','italic','underline'].includes(icon)?'<span aria-hidden="true" class="ps03-letter ps03-'+icon+'">'+({bold:'B',italic:'I',underline:'U'}[icon])+'</span>':qoWorkIcon(icon,16))+'</button>';
 const obj=(k,label,type,value,extra='')=>'<label class="ps03-ctx-field" title="'+label+'"><input aria-label="'+label+'" data-ps03-field="'+k+'" type="'+type+'" value="'+esc(value)+'" '+extra+' '+disabled+'></label>';
 const color=obj('color','Цвет объекта','color',o.color||'#202020');
 const stroke=o.psShape?'<label class="ps03-ctx-field" title="Контур"><input aria-label="Цвет контура фигуры" type="color" data-ps04-stroke value="'+esc(o.strokeColor||o.color||'#202020')+'" '+disabled+'></label>':'';
 const arrange='<button type="button" class="ps04-arrange" data-ps04-menu data-qo-command="tool" aria-label="Расположение и другие действия со слоем" aria-haspopup="menu" title="Расположение и другие действия со слоем">'+qoWorkIcon('layers',16)+'</button>';
 const ops=o.tool==='text'?ps03FontCommand(o,'context')+obj('size','Размер шрифта','number',o.size,'min="8" max="300"')+color+btn('bold','Полужирный','bold',!!o.bold)+btn('italic','Курсив','italic',!!o.italic)+btn('underline','Подчёркивание','underline',!!o.underline)+btn('align','Выравнивание','align-'+(o.align||'left'))+btn('spacing','Интервалы','move-horizontal')+btn('effects','Эффекты текста','sliders-horizontal'):
 o.tool==='image'?'<button type="button" data-action="photo-crop-start" data-qo-command="tool" aria-label="Кадрировать фотографию" title="Кадрировать фотографию" '+disabled+'>'+qoWorkIcon('crop',16)+'</button>'+psCmd('replace','Заменить фото','image','command',disabled)+btn('photo','Коррекция фотографии','sliders-horizontal')+btn('mask','Маска фотографии','crop')+btn('opacity','Прозрачность','layers'):
 color+stroke+btn('geometry','Параметры фигуры','sliders-horizontal')+btn('rotation','Поворот','rotate-ccw')+btn('opacity','Прозрачность','layers');
 return '<div class="ps03-context-tools" role="group" aria-label="Быстрые настройки объекта" data-kind="'+(o.tool==='text'?'text':o.tool==='image'?'photo':'shape')+'">'+ops+arrange+'</div>';
}
function ps03SyncContext(){
 const c=document.querySelector('.ps03-context-tools'),o=qoPhotoObject();if(!c||!o)return;
 for(const f of c.querySelectorAll('[data-ps03-field]')){const v=o[f.dataset.ps03Field];if(v!=null&&f.value!==String(v))f.value=v;}
 for(const b of c.querySelectorAll('[aria-pressed]'))b.setAttribute('aria-pressed',String(!!o[b.dataset.ps03Ctx]));
}
function ps03WireContext(){
 // Proxy to the native inspector/transaction handlers; context controls never acquire document IDs.
 app.addEventListener('change',e=>{const f=e.target.closest?.('[data-ps04-stroke]');if(!f||page!=='photo'||f.disabled)return;const c=document.querySelector('[data-ps03-shape-stroke]');if(c&&!c.disabled){c.value=f.value;c.dispatchEvent(new Event('change',{bubbles:true}));}});
 app.addEventListener('click',e=>{const b=e.target.closest?.('[data-ps04-menu]');if(!b||page!=='photo')return;const r=b.getBoundingClientRect();qoPhotoOpenObjectMenu(r.left,r.bottom+3);});
 app.addEventListener('change',e=>{const f=e.target.closest?.('[data-ps03-field]');if(page!=='photo'||!f||f.disabled)return;
  const control=document.querySelector('#qs-object-'+f.dataset.ps03Field);if(!control||control.disabled)return;control.value=f.value;control.dispatchEvent(new Event('change',{bubbles:true}));ps03SyncContext();});
 app.addEventListener('click',e=>{const b=e.target.closest?.('[data-ps03-ctx]');if(page!=='photo'||!b||b.disabled)return;
  const k=b.dataset.ps03Ctx,raw={bold:'bold',italic:'italic',underline:'underline'}[k];
  if(raw){const cb=document.querySelector('.qs-text-properties input[data-qs-text="'+raw+'"]');if(cb&&!cb.disabled)cb.click();ps03SyncContext();return;}
  ps02SetDock('properties',{focus:false});const props=document.querySelector('#ps02-properties');if(!props)return;
  const selector={align:'[data-qs-text=align]',spacing:'[data-qs-text=spacing]',effects:'details[data-ps03-effects]',geometry:'[data-ps03-shape-properties],#qs-object-w,#qs-object-x',rotation:'#qs-object-rotation',opacity:'#qs-object-opacity',photo:'[data-photo-section=basic],[data-photo-section=ps-look],.qs-photo-properties details',mask:'[data-photo-section=mask]'}[k];
  const el=selector&&selector.split(',').map(s=>props.querySelector(s)).find(Boolean);if(!el)return;
  if(el.tagName==='DETAILS')el.open=true;
  const target=el.matches('select,input,button')?el:el.querySelector('summary,input,select,button')||el;target.scrollIntoView({block:'nearest'});target.focus({preventScroll:true});
 });
}