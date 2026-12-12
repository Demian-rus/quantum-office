(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const host=window.parent!==window&&window.parent.QuantumOfficeInkHost;
  const publisher=InkPublisher,store=host?host.store:InkLabStore;
  const tools=createInkTools(toolChanged,selectionAction);
  let db,session=null,detail=null,bindings=[],busy=false,visibility=null,mountPage=null;
  const message=text=>{$('message').textContent=text;};
  const action=(id,fn)=>$(id).onclick=()=>run(fn);
  async function run(fn) {
    if(busy)return;busy=true;document.body.inert=true;
    try{await fn();}catch(e){
      if(!session && !$('library').hidden && !$('publication').hidden) $('publication').hidden=true;
      if(!host && !session && $('library').hidden) leave();
      if(host?.id&&e.code==='INK_LAYOUT_CHANGED')$('recover-current').hidden=false;
      message(e.message);
    }finally{busy=false;document.body.inert=false;}
  }
  function cancelBindings(){visibility?.disconnect();visibility=null;mountPage=null;bindings.forEach(b=>b.destroy());bindings=[];}
  function leave(){
    if(session && session.book.model!==session.saved && !confirm('Закрыть без сохранения изменений рукописи?'))return;
    cancelBindings();session=null;tools.close();if(host){host.close();return;}
    $('workspace').hidden=true;$('properties').hidden=$('dock').hidden=true;
    $('message').before($('print-option'));
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    $('library').hidden=false;$('bar').hidden=true;$('publication').hidden=true;$('publication').srcdoc='';
    detail=null;$('detail').hidden=true;message('');
  }
  function view(edit){
    $('workspace').hidden=false;$('properties').hidden=$('dock').hidden=!edit;
    $('workspace').classList.toggle('editing',edit);
    if(edit)$('save').before($('print-option'));
    else $('message').before($('print-option'));
    $('detail').hidden=true;$('library').hidden=true;$('bar').hidden=false;$('publication').hidden=false;
    $('reset-current').hidden=!edit||!host;$('edit').hidden=!edit;$('print').hidden=edit;$('print-option').hidden=false;
  }
  function selectionAction(field,value){
    for(const b of bindings){const e=b?.selection;if(!e?.items().length)continue;
      if(field==='remove')e.remove();else if(field==='duplicate')e.duplicate();else e.change(field,value);
    }
    history();
  }
  function history(){tools.selection(bindings.flatMap(b=>b.selection?.items()||[]));$('undo').disabled=!session.book.past.length;$('redo').disabled=!session.book.future.length;}
  function toolChanged(){
    if(!session)return;
    const style=tools.settings(), doc=session.doc;
    bindings.forEach(binding=>{binding.cancel();if(style.tool!=='select')binding.clearSelection();});
    doc.body.classList.toggle('selecting',style.tool==='select');
    const cursor=style.tool==='select'?'default':style.tool==='shape'?'crosshair':QuantumInkCursor(style.tool,style,Number(doc.body.style.zoom)||1);
    doc.documentElement.style.setProperty('--ink-cursor',cursor);history();
  }
  function scalePage(){
    if(!session)return;
    const doc=session.doc, choice=$('zoom').value;
    const width=doc.documentElement.clientWidth;
    // Fit is a separate mode: on very narrow windows it may be below 50%.
    const next=choice==='fit'?Math.min(4,width/(210*96/25.4+26)):Number(choice);
    if(!Number.isFinite(next)||next<=0)return;
    if(bindings.some(b=>b.active))return;
    if(Number(doc.body.style.zoom)!==next){
      doc.body.style.zoom=next;
      toolChanged();tools.scale(next);bindings.forEach(b=>b.refresh());
    }
    tools.locate();
  }
  function wheelZoom(event){
    if(!event.ctrlKey||!event.cancelable||!session)return;
    event.preventDefault();
    if(bindings.some(b=>b.active))return;
    const doc=session.doc,root=doc.scrollingElement,menu=$('zoom');
    const page=event.target.closest?.('[data-ink-page]')||doc.querySelector('[data-ink-page="'+$('page').value+'"]');
    if(!page||!Number.isFinite(event.deltaY)||event.deltaY===0)return;
    const before=page.getBoundingClientRect(),x=(event.clientX-before.left)/before.width,y=(event.clientY-before.top)/before.height;
    const units=event.deltaMode===1?16:event.deltaMode===2?root.clientHeight:1;
    const next=Math.max(.5,Math.min(4,Number(doc.body.style.zoom)*Math.exp(-event.deltaY*units*.002)));
    if(next===Number(doc.body.style.zoom))return;
    let custom=menu.querySelector('[data-custom]');
    if(!custom){custom=new Option();custom.dataset.custom='';menu.add(custom);}
    custom.value=String(next);custom.textContent=Math.round(next*100)+'%';menu.value=custom.value;
    scalePage();
    const after=page.getBoundingClientRect();
    root.scrollBy({left:after.left+x*after.width-event.clientX,top:after.top+y*after.height-event.clientY,behavior:'instant'});
  }
  function navigate(){
    bindings.forEach(b=>{b.cancel();b.clearSelection();});tools.close();
    const i=Number($('page').value);
    mountPage?.(i);
    const target=session.doc.querySelector('[data-ink-page="'+i+'"]');
    if(target)session.doc.scrollingElement.scrollTop+=target.getBoundingClientRect().top;
  }
  function syncPage(){
    if(!session)return;
    const sheets=[...session.doc.querySelectorAll('main>[data-ink-page]')];
    const index=sheets.findIndex(s=>s.getBoundingClientRect().bottom>48);
    if(index>=0)$('page').value=String(index);
  }
  function command(name){
    if(!session||busy)return;
    bindings.forEach(b=>b.cancel());
    if(name==='all'){const index=Number($('page').value)||0;mountPage?.(index);const active=bindings[index];tools.activate('select');bindings.forEach(b=>b.clearSelection());active?.selection?.all();history();return;}
    if(name==='delete'){bindings.forEach(b=>b.removeSelected());history();return;}
    if(name==='escape'){bindings.forEach(b=>b.clearSelection());tools.close();history();return;}
    session.book[name]();redraw();
  }
  function keyboard(e){
    if(!session||busy||e.defaultPrevented||e.isComposing)return;
    const text=e.target.closest?.('input,textarea,[contenteditable]');
    if(e.target.isContentEditable||text&&(text.isContentEditable||text.tagName==='TEXTAREA'||['text','number','search','url','email','tel','password'].includes(text.type)))return;
    let cmd;
    if(e.ctrlKey&&!e.altKey&&!e.metaKey){
      if(e.code==='KeyA')cmd='all';
      if(e.code==='KeyZ')cmd=e.shiftKey?'redo':'undo';
      if(e.code==='KeyY'&&!e.shiftKey)cmd='redo';
    }else if(!e.altKey&&!e.ctrlKey&&!e.metaKey){
      const key=tools.shortcut(e.code);if(key){e.preventDefault();tools.activate(key);return;}
      if(e.key==='Escape')cmd='escape';
      if(e.key==='Delete'||e.key==='Backspace')cmd='delete';
    }
    if(cmd){e.preventDefault();command(cmd);}
  }
  window.addEventListener('keydown',keyboard);
  async function redraw(){
    cancelBindings();const s=session,doc=s.doc,main=doc.querySelector('main');
    const scroll={left:doc.scrollingElement.scrollLeft,top:doc.scrollingElement.scrollTop};
    main.replaceChildren();
    $('page').replaceChildren(...s.book.model.pages.map((_,i)=>new Option(String(i+1),String(i))));
    const sheets=[];
    mountPage=i=>{
      if(bindings[i]||!sheets[i])return;
      const p=s.book.model.pages[i],svg=publisher.overlay(sheets[i],publisher.bottom(s.layout[i]));
      bindings[i]=QuantumInkSurface.bindSurface(svg,{notebook:s.book,pageId:p.id,settings:tools.settings,onFocus:id=>{
        $('page').value=String(i);bindings.forEach(b=>{if(b.pageId!==id)b.clearSelection();});
      },onCommit:history});
    };
    if(s.book.model.pages.length>6)visibility=new doc.defaultView.IntersectionObserver((entries,observer)=>{
      if(session!==s||visibility!==observer)return;
      for(const entry of entries){
        const index=Number(entry.target.dataset.inkPage);
        if(entry.isIntersecting)mountPage(index);
        else if(bindings[index]&&!bindings[index].active&&!bindings[index].selection?.items().length){
          bindings[index].destroy();delete bindings[index];entry.target.querySelector('.ink-layer')?.remove();
        }
      }
      history();
    },{rootMargin:'100% 0px'});
    s.book.model.pages.forEach((p,i)=>{
      const sheet=s.sheets[i]?.cloneNode(true)||publisher.emptySheet(s.sheets[0]);
      const label=sheet.querySelector('.qw-task-number');if(label)label.textContent=String(s.task.number)+'.';
      sheet.dataset.inkPage=String(i);sheets.push(sheet);main.append(sheet);
      if(visibility)visibility.observe(sheet);else mountPage(i);
    });
    doc.body.classList.toggle('no-view-grid',!$('grid').checked);
    scalePage();history();doc.scrollingElement.scrollTo({...scroll,behavior:'instant'});syncPage();
  }
  async function showTask(id){
    const task=await store.request(db.transaction('tasks').objectStore('tasks').get(id));
    const source=InkContract.condition(task.task),proof=await publisher.prepared(source);
    view(false);$('print').hidden=true;$('detail').hidden=false;detail=id;
    const doc=await publisher.shell(source);
    for(const sheet of proof.sheets){
      const label=sheet.querySelector('.qw-task-number');if(label)label.textContent=String(task.number)+'.';
      doc.querySelector('main').append(sheet);
    }
    message('Задание № '+task.number);
  }
  async function open(id,reset=false){
    let stored=await store.read(db,id);
    const requiredBinding=stored.unbound;
    if(stored.unbound){
      const candidate=stored.candidates.filter(l=>!l.deleted && l.born===stored.task.born);
      if(!reset && stored.candidates.length && candidate.length!==1)throw Error('Принадлежность прежних редакций неоднозначна. Они сохранены в архиве. Можно начать независимое решение.');
      const chosen=!reset && candidate[0];
      if(!confirm(chosen?'Подтвердите принадлежность прежней рукописи этому заданию № '+stored.task.number+' ('+stored.task.born+', редакция '+chosen.revision+').\n\nСохранённое условие: '+String(chosen.prompt||'').slice(0,320)+'\n\nТекущее условие: '+stored.task.task.prompt.slice(0,320):'Создать независимое решение? Архив прежних редакций сохранится.'))return;
      await store.bind(db,stored.task,chosen?.generation);
      stored=await store.read(db,id);
    }
    const {task,ink,bank}=stored;
    const current=InkContract.condition(task.task);
    const stale=ink&&ink.sourceHash!==await InkContract.digest(current);
    if(reset&&!requiredBinding&&!confirm('Начать новое решение для текущего условия? Предыдущая редакция останется в истории вложения.'))return;
    const source=reset||!ink?current:ink.source;
    const proof=await publisher.prepared(source,reset?null:ink?.layout);
    const book=new QuantumInk.Notebook();
    if(ink&&!reset)book.model=QuantumInk.validateModel(ink.ink);
    if(proof.sheets.length>100)throw Error('Условие превышает 100 листов.');
    while(book.model.pages.length<proof.sheets.length)book.addPage(false);
    book.past.length=0;
    view(true);$('recover-current').hidden=true;const doc=await publisher.shell(source);
    session={task,bank,previousHash:ink?.sha256||null,revision:ink?.revision||0,source,book,doc,...proof,saved:book.model};
    const screenStyle=doc.createElement('style');
    screenStyle.textContent='@media screen{html,body{overflow-anchor:none;background:#e8edf1}.qw-print-page{background:white;box-shadow:0 1px 5px #233c4926}.ink-layer:focus{outline:none}}.selecting [data-shape]{cursor:move}';
    doc.head.append(screenStyle);
    doc.defaultView.addEventListener('keydown',keyboard);
    doc.addEventListener('wheel',wheelZoom,{passive:false});
    doc.addEventListener('scroll',syncPage,{passive:true});
    await redraw();
    message(stale&&!reset?'Условие изменилось. Открыта закреплённая редакция. Для новой привязки выберите «Начать заново».':'Задание № '+task.number);
  }
  async function save(){
    bindings.forEach(b=>b.cancel());
    const s=session,identity=store.identity(s.bank,s.task);
    const record=await InkContract.attachment(identity,s.revision+1,s.source,s.layout,s.book.model);
    const revision=await store.save(db,record,s.task.revision,s.previousHash);s.previousHash=record.sha256;if(host)s.task.revision=revision;s.saved=s.book.model;s.revision=record.revision;
    message('Сохранена редакция '+s.revision);
  }
  async function publish(teacher){
    const ids=[...$('rows').querySelectorAll('input:checked')].map(e=>e.value);
    if(!ids.length)throw Error('Выберите задания для работы');
    if(teacher){
      const rows=await Promise.all(ids.map(id=>store.read(db,id)));
      if(rows.some(r=>r.unbound&&r.candidates.length))throw Error('Откройте решение и подтвердите принадлежность прежней рукописи перед печатью.');
      const missing=rows.filter(r=>!r.ink?.ink.pages.some(p=>p.strokes.length)).map(r=>r.task.number);
      if(missing.length&&!confirm('Отсутствует рукописное решение для № '+missing.join(', ')+'. Продолжить печать с имеющимися ответами?'))return;
      view(false);$('print').hidden=true;await publisher.teacher(rows,$('print-grid').checked,$('format').value);
    }else{
      const tasks=db.transaction('tasks').objectStore('tasks');
      const rows=await Promise.all(ids.map(id=>store.request(tasks.get(id))));
      view(false);$('print').hidden=true;await publisher.student(rows,$('format').value);
    }
    view(false);message(teacher?'Предпросмотр с ответами и решениями':'Предпросмотр ученической работы');
  }
  async function hostPublication(){
    view(false);$('print').hidden=true;
    await publisher.teacher(host.rows,$('print-grid').checked,host.work.layout,undefined,host.work);
    view(false);message('Предпросмотр с ответами и решениями');
  }
  async function init(){
    if(host){
      $('workspace').dataset.theme=host.theme;
      $('library').hidden=true;$('bar').hidden=false;$('edit').hidden=true;$('back').textContent='Закрыть';
      message('Подготовка листов…');host.dirty=()=>!!session&&session.saved!==session.book.model;host.busy=()=>busy;
      if(host.work){await hostPublication();return;}
      await open(host.id);return;
    }
    const office=$('office');
    if(!office.contentWindow.qwTask)await new Promise(resolve=>office.addEventListener('load',resolve,{once:true}));
    const w=office.contentWindow, born='2026-01-01T00:00:00.000Z';
    const fixtures=[['motion','graph','На графике показана зависимость координаты от времени. Найдите скорость тела на первом участке.','2 м/с'],
      ['energy','short','Сравните кинетическую энергию тел.\n\n| Масса, кг | Скорость, м/с |\n| --- | --- |\n| 2 | 3 |\n| 1 | 4 |\n\nИспользуйте формулу \\(E_k=mv^2/2\\).','9 Дж и 8 Дж']];
    db=await store.open();
    await store.seed(db,fixtures.map(([id,type,prompt,answer],i)=>({id,number:i+101,born,revision:1,task:w.qwValidate({...w.qwProject(),tasks:[{...w.qwTask(type),id,prompt,answer,comment:'Текстовое решение '+(i+1),...(type==='graph'?{graph:{...w.qwGraphDefault(),ylabel:'x, м',points:[{x:0,y:0},{x:3,y:6},{x:7,y:6}]}}:{})}]}).tasks[0]})));
    const rows=await store.request(db.transaction('tasks').objectStore('tasks').getAll());
    for(const r of rows.sort((a,b)=>a.number-b.number)){
      const row=document.createElement('div');row.className='row';row.dataset.id=r.id;
      const check=document.createElement('input');check.type='checkbox';check.checked=true;check.value=r.id;check.setAttribute('aria-label','Включить № '+r.number);
      const label=document.createElement('span');label.textContent='№ '+r.number+' · '+r.task.prompt.split('\n')[0];
      const button=document.createElement('button');button.textContent='Открыть задание';button.onclick=()=>run(()=>showTask(r.id));
      row.append(check,label,button);$('rows').append(row);
    }
    message('');
  }
  $('zoom').onchange=scalePage;
  $('page').onchange=navigate;
  new ResizeObserver(()=>{if(session){if($('zoom').value==='fit')scalePage();else tools.locate();}}).observe($('publication'));
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch(error){message(error.message);}
  };
  document.addEventListener('fullscreenchange',()=>{
    $('full').setAttribute('aria-pressed',String(!!document.fullscreenElement));
    $('full').textContent=document.fullscreenElement?'Выйти из полного экрана':'Полный экран';
  });
  $('grid').onchange=()=>session.doc.body.classList.toggle('no-view-grid',!$('grid').checked);
  $('print-grid').onchange=()=>{if(host?.work){run(hostPublication);return;}if(!$('print').hidden)leave();};
  action('add',async()=>{if(session.book.model.pages.length>=100)throw Error('В одном решении доступны 100 листов.');session.book.addPage(false);await redraw();session.doc.querySelector('main').lastElementChild.scrollIntoView();});
  for(const op of ['undo','redo'])$(op).onclick=()=>command(op);
  action('open-ink',()=>open(detail));action('reset-ink',()=>open(detail,true));
  action('recover-current',()=>open(host.id,true));
  action('reset-current',async()=>{
    if(session.saved!==session.book.model&&!confirm('Отменить несохранённые изменения?'))return;
    await open(session.task.id,true);
  });
  action('back',leave);action('save',save);action('student',()=>publish(false));action('teacher',()=>publish(true));action('print',publisher.print);
  window.addEventListener('beforeunload',event=>{
    if(session && session.book.model!==session.saved){event.preventDefault();event.returnValue='';}
  });
  run(init);
})();
