(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const publisher=InkPublisher,store=InkLabStore;
  const styles={pen:{color:'#000000',widthMm:.6},marker:{color:'#f4cc43',widthMm:5},eraser:{eraserPx:24}};
  let db,session=null,detail=null,bindings=[],busy=false;
  const message=text=>{$('message').textContent=text;};
  const action=(id,fn)=>$(id).onclick=()=>run(fn);
  async function run(fn) {
    if(busy)return;busy=true;document.body.inert=true;
    try{await fn();}catch(e){
      if(!session && !$('library').hidden && !$('publication').hidden) $('publication').hidden=true;
      if(!session && $('library').hidden) leave();
      message(e.message);
    }finally{busy=false;document.body.inert=false;}
  }
  function cancelBindings(){for(const b of bindings)b.destroy();bindings=[];}
  function leave(){
    if(session && session.book.serialize()!==session.saved && !confirm('Закрыть без сохранения изменений рукописи?'))return;
    cancelBindings();session=null;
    $('library').hidden=false;$('bar').hidden=true;$('publication').hidden=true;$('publication').srcdoc='';
    detail=null;$('detail').hidden=true;message('');
  }
  function view(edit){
    $('detail').hidden=true;$('library').hidden=true;$('bar').hidden=false;$('publication').hidden=false;
    $('edit').hidden=!edit;$('print').hidden=edit;$('print-option').hidden=false;
  }
  function history(){$('undo').disabled=!session.book.past.length;$('redo').disabled=!session.book.future.length;}
  function style(){
    const tool=$('tool').value,s=styles[tool],eraser=tool==='eraser';
    $('color').disabled=eraser;$('color').value=s.color||'#000000';
    for(const b of $('colors').children)b.disabled=eraser;
    const w=$('width');w.min=eraser?4:.2;w.max=eraser?100:tool==='marker'?15:4;w.step=eraser?1:.1;w.value=eraser?s.eraserPx:s.widthMm;
    $('readout').value=w.value+(eraser?' px':' мм');
    const doc=$('publication').contentDocument;
    if(doc)doc.documentElement.style.setProperty('--ink-cursor',QuantumInkCursor(tool,s,Number($('zoom').value)));
  }
  async function redraw(){
    cancelBindings();const s=session,doc=s.doc,main=doc.querySelector('main');
    const scroll=doc.scrollingElement.scrollTop;
    main.replaceChildren();
    s.book.model.pages.forEach((p,i)=>{
      const sheet=s.sheets[i]?.cloneNode(true)||publisher.emptySheet(s.sheets[0]);
      const label=sheet.querySelector('.qw-task-number');if(label)label.textContent=String(s.task.number)+'.';
      main.append(sheet);
      const svg=publisher.overlay(sheet,publisher.bottom(s.layout[i]));
      bindings.push(QuantumInkSurface.bindSurface(svg,{notebook:s.book,pageId:p.id,settings:()=>({tool:$('tool').value,...styles[$('tool').value]}),onFocus:()=>{},onCommit:history}));
    });
    doc.body.classList.toggle('no-view-grid',!$('grid').checked);
    doc.body.style.zoom=$('zoom').value;style();history();doc.scrollingElement.scrollTop=scroll;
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
    const {task,ink}=await store.read(db,id);
    const current=InkContract.condition(task.task);
    const stale=ink&&ink.sourceHash!==await InkContract.digest(current);
    if(reset&&!confirm('Начать новое решение для текущего условия? Предыдущая редакция останется в истории вложения.'))return;
    const source=reset||!ink?current:ink.source;
    const proof=await publisher.prepared(source,reset?null:ink?.layout);
    const book=new QuantumInk.Notebook();
    if(ink&&!reset)book.restore(JSON.stringify(ink.ink));
    while(book.model.pages.length<proof.sheets.length)book.addPage(false);
    book.past.length=0;
    view(true);const doc=await publisher.shell(source);
    session={task,revision:ink?.revision||0,source,book,doc,...proof,saved:book.serialize()};
    await redraw();
    message(stale&&!reset?'Условие изменилось. Открыта закреплённая редакция. Для новой привязки выберите «Начать заново».':'Задание № '+task.number);
  }
  async function save(){
    bindings.forEach(b=>b.cancel());
    const s=session,identity={bankId:store.bankId,taskId:s.task.id,born:s.task.born};
    const record=await InkContract.attachment(identity,s.revision+1,s.source,s.layout,s.book.model);
    await store.save(db,record,s.task.revision);s.saved=s.book.serialize();s.revision=record.revision;
    message('Сохранена редакция '+s.revision);
  }
  async function publish(teacher){
    const ids=[...$('rows').querySelectorAll('input:checked')].map(e=>e.value);
    if(!ids.length)throw Error('Выберите задания для работы');
    if(teacher){
      const rows=await Promise.all(ids.map(id=>store.read(db,id)));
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
  async function init(){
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
  for(const [color,title] of [['#000000','Чёрный'],['#2266ab','Синий'],['#19805e','Зелёный'],['#be4237','Красный'],['#f4cc43','Жёлтый']]){
    const b=document.createElement('button');b.title=title;b.setAttribute('aria-label',title);b.style.background=color;
    b.onclick=()=>{styles[$('tool').value].color=color;style();};$('colors').append(b);
  }
  $('tool').onchange=style;$('color').oninput=e=>{styles[$('tool').value].color=e.target.value;style();};
  $('width').oninput=e=>{const tool=$('tool').value;styles[tool][tool==='eraser'?'eraserPx':'widthMm']=Number(e.target.value);style();};
  $('zoom').onchange=()=>{session.doc.body.style.zoom=$('zoom').value;style();};
  $('grid').onchange=()=>session.doc.body.classList.toggle('no-view-grid',!$('grid').checked);
  $('print-grid').onchange=()=>{if(!$('print').hidden)leave();};
  action('add',async()=>{session.book.addPage(false);await redraw();session.doc.querySelector('main').lastElementChild.scrollIntoView();});
  for(const op of ['undo','redo'])action(op,async()=>{session.book[op]();await redraw();});
  action('open-ink',()=>open(detail));action('reset-ink',()=>open(detail,true));
  action('back',leave);action('save',save);action('student',()=>publish(false));action('teacher',()=>publish(true));action('print',publisher.print);
  window.addEventListener('beforeunload',event=>{
    if(session && session.book.serialize()!==session.saved){event.preventDefault();event.returnValue='';}
  });
  run(init);
})();
