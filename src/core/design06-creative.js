/* Creative Workspace: an engraved fan of turning folios. The geometry is
   native, offline, accessibility-neutral, and drawn once per module. */
function makeFolio(){
  const f=n=>n.toFixed(1), pt=(p)=>p.map(f).join(' ');
  function leaf(angle,u,v){
    const t=angle*Math.PI/180;
    // The fold tightens near the binding and relaxes at the fore edge.
    const a=t+0.28*u*Math.sin(t)+0.085*v*u*Math.sin(t);
    const x=98*u*Math.cos(a);
    const y=76*v+5*u*Math.sin(1.7*t);
    const z=107*u*Math.sin(a)+11*u*u*(1-v*v)*Math.sin(t);
    return [154+1.07*x+.77*y,151+.32*x-.35*y-.93*z];
  }
  const line=(arr,close=false)=>'M'+arr.map(pt).join('L')+(close?'Z':'');
  const edge=(fn,n=12)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const ltag=(arr,cl)=>'<path d="'+line(arr)+'" class="'+cl+'"/>';
  const all=[];
  for(let i=33;i>=0;i--){
    const t=3+153*(i/33);
    const pts=[...edge(k=>leaf(t,k,-1)),...edge(k=>leaf(t,1,2*k-1),8),
               ...edge(k=>leaf(t,1-k,1)),leaf(t,0,-1)];
    const ink=Math.round(24+64*(.5+.5*Math.cos((t+10)*Math.PI/180)));
    // Shade the inside and the illuminated fore edges separately.
    const warm=i===12||i===13||i===14;
    const c=warm?'var(--dc-copper)':'color-mix(in srgb,var(--dc-sage) '+ink+'%,var(--dc-depth))';
    all.push('<path d="'+line(pts,true)+'" fill="'+c+'" class="dc-leaf"/>');
    for(const v of [-.965,.969])all.push(ltag(edge(k=>leaf(t,k,v)),'dc-cut'));
    for(const u of [.945,.975])all.push(ltag(edge(k=>leaf(t,u,2*k-1),8),'dc-cut'));
    if(i===0){for(let j=0;j<13;j++){const v=-.7+j*.112;
      all.push(ltag(edge(k=>leaf(t,.18+.61*k,v),6),'dc-print'));}}
  }
  return '<svg class="dc-folio" viewBox="0 0 310 204" aria-hidden="true" focusable="false"><g class="dc-register"><path d="M21 25h10m-5-5v10M284 171h10m-5-5v10M16 187h39m201 0h38"/><path d="M22 182v10m267-10v10"/></g>'+all.join('')+'</svg>';
}
const folio=makeFolio();

// Preserve the native route/file handlers, even when adding a new action upstream.
// Transform a detached fragment instead of relying on the serialized order of divs.
function creativeFragment(html){const t=document.createElement('template');t.innerHTML=html||'';return t;}
function creativeRole(el,role){el.dataset.qoCommand=role;if(el.tagName==='BUTTON')el.type='button';return el;}
function editorIndex(markup,icon){
 const t=creativeFragment(markup), labels={
   'template-create:schedule':['Создать расписание','sheet'],'example':['Создать по примеру','open'],
   'template-create:writer-blank':['Новый документ','writer'],'launcher-writer-open':['Открыть файл','open'],
   'template-create:slides-blank':['Новая презентация','slides'],'template-create:slides-lesson':['Создать учебные слайды','slides'],
   'launcher-photo-layer':['Добавить фото слоем','photo'],'launcher-photo-open':['Открыть фон / проект','open'],
   'templates:sheet':['Шаблоны таблиц','sheet'],'templates:writer':['Шаблоны текстов','writer'],'templates:slides':['Шаблоны презентаций','slides']
 };
 for(const col of t.content.querySelectorAll('.launcher-editor')){
   const head=col.querySelector('.launcher-tile');if(!head)continue;creativeRole(head,'launch');
   if(head.dataset.target==='photo'){col.setAttribute('aria-label','Фоторедактор');head.setAttribute('aria-label','Фоторедактор Quantum Studio');head.title='Фоторедактор Quantum Studio';head.querySelector('.launcher-name').textContent='Фоторедактор';}
   if(head.dataset.action==='new'){head.title='Создать новую таблицу';head.setAttribute('aria-label','Таблицы: создать новую книгу');}
   const group=document.createElement('div');group.className='dc-actions';group.dataset.qoCommandGroup='launches';group.setAttribute('role','group');group.setAttribute('aria-label','Команды: '+col.getAttribute('aria-label'));
   const sources=col.querySelectorAll('.launcher-insets,.launcher-template-actions');
   for(const source of sources){for(const b of source.querySelectorAll('button')){
     const tail=b.dataset.template||b.dataset.kind,key=b.dataset.action+(tail?':'+tail:'');
     const [caption,symbol]=labels[key]||[b.textContent.trim(),'open'];
     creativeRole(b,'launch');b.className='dc-editor-row';if(b.dataset.action==='templates')b.dataset.dcNavigate='';
     b.innerHTML='<span class="dc-row-symbol" aria-hidden="true">'+icon(symbol)+'</span><span class="dc-row-caption"></span>';
     b.querySelector('.dc-row-caption').textContent=caption;
     group.append(b);
   }source.remove();}
   col.append(group);
 }
 return t.innerHTML;
}
function creativeEducation(markup){
 const t=creativeFragment(markup);for(const b of t.content.querySelectorAll('button')){creativeRole(b,'launch');if(b.dataset.target==='studio')b.querySelector('.launcher-name').textContent='Студия материалов';}
 // Put the teaching entry point first on a short, two-column display.
 const bank=t.content.querySelector('[data-target="bank"]');if(bank)t.content.prepend(bank);
 return t.innerHTML;
}
function creativeFiles(markup,templates){
 const t=creativeFragment(markup), labels=templates?{sheet:'Таблицы',writer:'Текстовые документы',slides:'Презентации',teaching:'Учебные материалы'}:{
   import:'Импорт таблицы', 'open-disk':'Книга с диска','launcher-writer-open':'Текстовый документ','launcher-photo-open':'Изображение или проект'
 }, hints={import:'XLSX · CSV · QBOOK','open-disk':'QBOOK','launcher-writer-open':'QDOC · DOCX · TXT · HTML','launcher-photo-open':'PNG · JPEG · WebP · QSTUDIO'};
 const box=t.content.firstElementChild;if(box)box.dataset.qoCommandGroup='launches';
 for(const b of t.content.querySelectorAll('button')){creativeRole(b,'launch');const key=templates?(b.dataset.kind||'teaching'):b.dataset.action;
   const text=b.querySelector('span');if(text&&labels[key])text.textContent=labels[key];
   if(templates)b.dataset.dcNavigate='';else if(hints[key]){const sub=document.createElement('small');sub.textContent=hints[key];b.append(sub);}
 }
 return t.innerHTML;
}
function creativeUtils(markup,icon,role='command'){
 const t=creativeFragment(markup);for(const b of t.content.querySelectorAll('button')){creativeRole(b,role);if(role==='command'&&!b.querySelector('svg'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.action==='backup'?'backup':'open'));}
 return t.innerHTML;
}
function creativeLibrary(markup){
 const t=creativeFragment(markup),host=t.content.querySelector('.d06-documents');if(!host)return markup;
 // Only shown while the real (asynchronous) catalogue is empty and no search is active.
 // Kept outside .d06-doc-list: a catalogue refresh does not destroy this control.
 host.insertAdjacentHTML('beforeend','<button class="dc-empty-start" data-qo-command="launch" type="button" data-action="template-create" data-template="writer-blank">Создать текстовый документ <span aria-hidden="true">→</span></button>');
 return t.innerHTML;
}
export function design06CreativeMarkup(ctx){
 return '<main class="home-main office-launcher d06-home d06-creative"><div class="dc-spread">'+
 '<div class="dc-bench"><header class="dc-cover"><div class="dc-cover-type"><p class="dc-kicker">Quantum Office <i></i> Рабочий стол</p>'+
 '<h1>Мастерская<span>преподавателя</span></h1><div class="dc-continue">'+(ctx.resume||'')+'<button type="button" class="dc-first" data-qo-command="primary" data-action="launcher-bank" data-target="bank">Открыть банк заданий <span aria-hidden="true">↗</span></button></div></div>'+
 '<div class="dc-art">'+folio+'</div></header>'+
 '<section class="dc-edit"><div class="dc-head"><p class="dc-index" aria-hidden="true">01</p><h2>Офисные редакторы</h2></div><div class="dc-editors">'+editorIndex(ctx.editors,ctx.icon)+'</div></section>'+
 '<section class="dc-edu"><div class="dc-head"><p class="dc-index" aria-hidden="true">02</p><h2>Учебная мастерская</h2></div><div class="dc-education" aria-label="Образовательные инструменты">'+creativeEducation(ctx.education)+'</div></section>'+
 '<section class="dc-toolbox"><div class="dc-head"><p class="dc-index" aria-hidden="true">03</p><h2>Файлы и шаблоны</h2></div><div class="dc-support"><div class="dc-open-slot"><h3>Открыть с диска</h3>'+creativeFiles(ctx.open,false)+'</div><div class="dc-template-slot"><h3>Начать с шаблона</h3>'+creativeFiles(ctx.templates,true)+'</div></div></section></div>'+
 '<aside class="dc-library" aria-label="Документы и проекты" data-d06-initial-limit="5"><p class="dc-side-kicker"><i></i> Библиотека</p><h2 class="dc-library-title">Мои документы</h2>'+creativeLibrary(ctx.documents)+
 '<div class="dc-utils"><div data-qo-command-group="utilities"><h3>Проект и резервирование</h3>'+creativeUtils(ctx.projects,ctx.icon)+creativeUtils(ctx.backup,ctx.icon)+'</div>'+
 (ctx.reset?'<div class="dc-reset-area">'+creativeUtils(ctx.reset,ctx.icon,'danger')+'</div>':'')+'</div></aside></div></main>';
}
