(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const host=window.frameElement?.studioInk||(window.parent!==window&&window.parent.QuantumOfficeInkHost);
  const paper=host?.paper||{width:210,height:297};
  const creative=host?.creative?createInkCreative(host,{$,run,message:text=>message(text),insertImages,atlasPoint,redraw,activeIndex,navigate,selectPage,
    getSession:()=>session,getBindings:()=>bindings,tools:()=>tools,history,captureWritingChoice}):null;
  const publisher=InkPublisher,store=host?host.store:InkLabStore;
  const tools=createInkTools(toolChanged,selectionAction);
  globalThis.QuantumInkInsert?.bindApp?.({auto(entry){if(!session)return false;const i=activeIndex();mountPage?.(i);const ok=bindings[i]?.selection?.insertAuto(entry,tools.settings());if(ok)history();return !!ok;},attach(entry){if(!session)return false;const sel=bindings[activeIndex()]?.selection;if(!sel?.attachConstruction(entry))return false;history();return true;},science(key){if(bankScience){bankScience.launch(key);return true;}if(creative&&key==='atlas'){creative.launchAtlas();return true;}if(creative&&host?.science&&typeof key==='string'&&key.startsWith('preset:')){run(async()=>{const s=session,i=activeIndex(),pg=s?.book.model.pages[i];if(!pg)return;const entries=await host.science(key),j=s.book.model.pages.findIndex(p=>p.id===pg.id);if(session===s&&j>=0&&entries?.length)await insertImages(entries,j);});return true;}return false;},preview:key=>host?.sciencePreview?.(key)});
  let db,session=null,detail=null,bindings=[],busy=false,visibility=null,mountPage=null;
  const bankScience=!creative&&host?.science?createBankInkScience(host,{$,run,getSession:()=>session,getBindings:()=>bindings,activeIndex,redraw,history,insertImages,atlasPoint,mount:index=>mountPage?.(index),captureWritingChoice}):null;
  const workspaceUI=typeof createInkWorkspace==='function'?createInkWorkspace({$,host,creative,openAtlas:host?.science?()=>creative?creative.launchAtlas():bankScience?.launch('atlas'):null,getSession:()=>session,activeIndex,run,redraw,navigate,scalePage,tools:()=>tools,paperStyle:changeBankPaper}):null;
  let workspaceReady=false;
  async function changeBankPaper(kind,field,value){return run(async()=>{if(!session||creative)return;const book=session.book,p=book.model.pages[activeIndex()],prior=p.inkPaperStyle||{...QuantumInkPaper.preset('grid'),ink:'#cfddd7',alpha:1};const style=kind?QuantumInkPaper.preset(kind):{...prior,[field]:value};QuantumInkPaper.validateStyle(style);book.editPage(p.id,page=>({...page,inkPaperStyle:style}),book.model.version);await redraw();});}
  let noticeTimer;
  const message=(text,tone='info')=>{
    const notice=$('message');notice.textContent=text;notice.title=text;notice.dataset.tone=tone;notice.setAttribute('role',tone==='error'?'alert':'status');notice.tabIndex=text?0:-1;notice.onclick=()=>{if(notice.scrollWidth>notice.clientWidth)alert(notice.textContent);};notice.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();notice.click();}};
    workspaceUI?.status();clearTimeout(noticeTimer);if(tone==='host-info'||tone!=='error'&&/^(?:Файл сохранён|Запрошено скачивание|Экспорт готов|Сохранена редакция|Вставлено изображений|Скопировано объектов|Вырезано объектов|Формула вставлена|Сохранено в Studio)/.test(text))noticeTimer=setTimeout(()=>{if($('message').textContent===text){$('message').textContent='';$('message').title='';$('message').tabIndex=-1;workspaceUI?.status();}},4500);
  };
  const action=(id,fn)=>$(id).onclick=()=>run(fn);
  async function run(fn,propagate=false) {
    if(busy){if(propagate)throw Error('Дождитесь завершения операции Ink');return;}busy=true;document.body.inert=true;
    try{return await fn();}catch(e){
      if(!session && !$('library').hidden && !$('publication').hidden) $('publication').hidden=true;
      if(!host && !session && $('library').hidden) leave();
      if(host?.id&&e.code==='INK_LAYOUT_CHANGED')$('recover-current').hidden=false;
      message(e.message);if(host?.work){host.onPublicationError?.(e);if(host.publicationModes)host.close();}if(propagate)throw e;
    }finally{busy=false;document.body.inert=false;}
  }
  function cancelBindings(){visibility?.disconnect();visibility=null;mountPage=null;bindings.forEach(b=>b.destroy());bindings=[];}
  function leave(){
    if(session && isDirty(session) && !confirm('Закрыть без сохранения изменений рукописи?'))return;
    cancelBindings();if(session?.resources)QuantumInkImageView.release(session.resources);session=null;tools.close();if(host){host.close();return;}
    $('workspace').hidden=true;$('properties').hidden=$('dock').hidden=true;
    $('message').before($('print-option'));
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    $('library').hidden=false;$('bar').hidden=true;$('publication').hidden=true;$('publication').srcdoc='';
    detail=null;$('detail').hidden=true;message('');
  }
  function view(edit){
    $('workspace').hidden=false;$('properties').hidden=$('dock').hidden=!edit;
    $('workspace').classList.toggle('editing',edit);
    if(edit)(document.querySelector('#ink01-paper .ink01-menu-content')||$('ink-sheet-options')||$('save').parentNode).append($('print-option'));
    else $('message').before($('print-option'));
    $('detail').hidden=true;$('library').hidden=true;$('bar').hidden=false;$('publication').hidden=false;
    $('save').hidden=!edit||!!host?.draftMode;
    $('reset-current').hidden=!edit||!host;$('update-condition').hidden=$('confirm-condition').hidden=true;$('edit').hidden=!edit;$('print').hidden=edit;$('print-option').hidden=!edit&&!!host?.draftMode;
  }
  const clipboard=host?.clipboard||{clone:v=>structuredClone(v)};
  const selectedBinding=()=>bindings.find(b=>b?.selection.items().length);
  function copySelection(cut=false){
    const source=selectedBinding();if(!source)return;
    source.cancel();
    const objects=source.selection.items();if(!objects.length)return;
    const entries=new Map();
    for(const obj of objects)if(obj.tool==='image'){
      const resource=session.resources.get(obj.resource.key);if(!resource||resource.data==null){message('Не удалось скопировать: ресурс выделения недоступен.');return;}const {ref,data}=resource;
      entries.set(ref.key,{ref,data});
    }
    const token='Quantum Ink '+crypto.randomUUID();
    clipboard.value=clipboard.clone({objects,entries:[...entries.values()],token,bounds:source.selection.bounds(),
      page:source.pageId,version:session.book.model.version,cut,localOnly:true});
    if(cut){source.removeSelected();history();}
    message((cut?'Вырезано объектов: ':'Скопировано объектов: ')+objects.length);
    return token;
  }
  function pastedObjects(clip,index,target){
    const {width,height}=creative?creative.size(index):paper;
    const {x,y,u,v}=clip.bounds;
    // Translate the whole selection, never clip individual vertices or rescale.
    const prior=session.pastes?.get(target.id);
    const n=prior?.token===clip.token?prior.n+1:target.id===clip.page&&!clip.cut?1:0;
    function shift(lo,hi,limit){
      const offset=4*(n%10);
      if(hi+offset<=limit&&lo>=0)return offset;
      if(lo>=offset&&hi<=limit)return -offset;
      return hi>limit?limit-hi:lo<0?-lo:0;
    }
    const dx=shift(x,u,width),dy=shift(y,v,height);
    const objects=bindings[index].selection.clone(structuredClone(clip.objects));
    for(const o of objects){
      if(o.tool==='image'){o.x+=dx;o.y+=dy;}
      else for(const point of o.points){point[0]+=dx;point[1]+=dy;}
    }
    return {objects,n};
  }
  async function transfer(index,move){
    const s=session,{book,resources}=s,clip=clipboard.value,source=selectedBinding();
    if(move&&!source||!move&&!clip){message('Сначала скопируйте выделение');return;}
    const target=book.model.pages[index];if(!target||move&&source.pageId===target.id)return;
    bindings.forEach(b=>b.cancel());mountPage?.(index);
    const {objects,n}=move?{objects:source.selection.items()}:pastedObjects(clip,index,target);
    if(creative)creative.checkTransfer(objects,index);
    const ids=new Set(objects.map(o=>o.id));
    const pages=book.model.pages.map(p=>{
      if(p===target)return {...p,strokes:[...p.strokes,...objects]};
      if(move&&p.id===source.pageId)return {...p,strokes:p.strokes.filter(o=>!ids.has(o.id))};
      return p;
    });
    const version=move?book.model.version:Math.max(book.model.version,clip.version);
    const next=QuantumInk.validateModel({...book.model,version,pages},paper);
    if(!move){
      const missing=clip.entries.filter(e=>!resources.has(e.ref.key));
      const entries=creative?await clipboard.portable(missing):missing;
      if(session!==s)return;
      const prepared=new Map();
      try{
        for(const entry of entries)prepared.set(entry.ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector,{portable:!!creative}));
      }catch(error){QuantumInkImageView.release(prepared);throw error;}
      for(const [key,value] of prepared)resources.set(key,value);
      (s.pastes??=new Map()).set(target.id,{token:clip.token,n});
    }
    book.commit(next);
    selectPage(index);await redraw();navigate(index);tools.activate('select');
    bindings[index].selection.selectIds([...ids]);history();
  }
  function acceptsClipboard(e){
    return session&&!busy&&!creative?.editing&&!e.defaultPrevented&&!isTextTarget(e.target)&&!document.querySelector('dialog[open]');
  }
  function writeToken(event,token){
    event.preventDefault();
    if(!event.clipboardData)return;
    try{
      event.clipboardData.setData('text/plain',token);
      clipboard.value.localOnly=false;
    }catch{ /* Keep the application copy if clipboard writes are disabled. */ }
  }
  function copy(event){
    if(!acceptsClipboard(event))return;
    const token=copySelection(event.type==='cut');
    if(token)writeToken(event,token);
  }
  window.addEventListener('copy',copy);
  window.addEventListener('cut',copy);
  let pasteFallback;
  function clipboardKey(e){
    if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||!acceptsClipboard(e))return false;
    if(e.code==='KeyV'&&clipboard.value){
      // Give the real paste (including external image files) first refusal.
      // Some WebView2 hosts omit clipboard events outside editable controls.
      clearTimeout(pasteFallback);
      const s=session,clip=clipboard.value,index=activeIndex();
      pasteFallback=setTimeout(()=>{
        if(session===s&&clip===clipboard.value&&acceptsClipboard(e))run(()=>transfer(index,false));
      },80);
      return true;
    }
    if(!['KeyC','KeyX'].includes(e.code)||!selectedBinding())return false;
    e.preventDefault();
    const token=copySelection(e.code==='KeyX'),doc=e.view?.document||e.target.ownerDocument||document;
    if(!token)return true;
    // Synchronous copy under the original user gesture. Keep the in-app
    // snapshot even when the embedder denies access to the OS clipboard.
    const write=event=>writeToken(event,token);
    doc.addEventListener('copy',write,true);
    try{doc.execCommand('copy');}catch{/* internal clipboard only */}
    finally{doc.removeEventListener('copy',write,true);}
    return true;
  }
  let stackPage=0,stackSource=null,stackNamesSource=null;
  function refreshStack(delta=0){
    const wrapper=$('ink-stack');if(!wrapper?.open||wrapper.hidden||!session)return;
    const pg=session.book.model.pages[activeIndex()];if(!pg)return;
    const source=pg.strokes,list=$('ink-stack-list');
    const pageCount=Math.max(1,Math.ceil(source.length/36));
    stackPage=Math.max(0,Math.min(pageCount-1,stackPage+delta));
    if(stackSource!==source||stackNamesSource!==pg.inkStackNames||list.dataset.chunk!==String(stackPage)){
      stackNamesSource=pg.inkStackNames;
      stackSource=source;list.dataset.chunk=String(stackPage);list.replaceChildren(new Option('Объект ('+source.length+')',''));
      for(let i=source.length-1-stackPage*36,stop=Math.max(-1,i-36);i>stop;i--){
        const s=source[i],label=s.tool==='shape'?({arrow:'Стрелка',doubleArrow:'Двойная стрелка',line:'Отрезок',circle:'Окружность',rectangle:'Прямоугольник',ellipse:'Эллипс'}[s.kind||s.shape]||'Контур'):({image:'Иллюстрация',pen:'Ручка',marker:'Маркер',nib:'Перо',brush:'Кисть',pencil:'Карандаш',flat:'Плоский маркер'}[s.tool]||'Штрих');
        const names=pg.inkStackNames||{},own=names['o:'+s.id],group=s.groupId?names['g:'+s.groupId]:'';list.add(new Option((i+1)+'. '+(own||label)+(s.groupId?' · '+(group||'группа'):''),s.id));
      }
    }
    const ids=bindings[activeIndex()]?.selection.items()||[];list.value=ids.length===1?ids[0].id:'';
    $('ink-stack-prev').disabled=stackPage===0;$('ink-stack-next').disabled=stackPage+1>=pageCount;
  }
  function selectionAction(field,value){
    if(!session||busy)return;
    if(field==='solid:openFull'){const i=activeIndex(),s=bindings[i]?.selection?.items()?.[0];if(host?.science&&globalThis.QuantumInkSolids?.is(s))run(()=>QuantumInkSolids.openFull(s,{host,getSession:()=>session,activeIndex,insertImages,redraw,select:(i,id)=>{mountPage?.(i);bindings[i]?.selection?.selectIds([id]);},history}));return;}
    if(field==='stack'){refreshStack(value);return;}
    if(field==='stack-pick'){const i=activeIndex(),pg=session.book.model.pages[i],s=pg.strokes.find(o=>o.id===value);if(!s)return;mountPage?.(i);for(const b of bindings){b.cancel();b.clearSelection();}bindings[i]?.selection.selectIds(pg.strokes.filter(v=>v.id===s.id||s.groupId&&v.groupId===s.groupId).map(v=>v.id));history();return;}
    if(field==='copy-ink'){copySelection();return;}
    if(field==='copy-page'){if(copySelection())run(()=>transfer(value,false));return;}
    if(field==='paste-ink'||field==='move-page'){run(()=>transfer(value??activeIndex(),field==='move-page'));return;}
    try{for(const b of bindings){const e=b?.selection;if(!e?.items().length)continue;
      b.cancel();
      if(field==='remove')e.remove();else if(field==='duplicate')e.duplicate();else if(field==='reorder')e.reorder(value);else e.change(field,value);
    }}catch(error){message(error.message);}
    history();
  }
  // The page menu is a view of the active page, not the authority for destructive commands.
  function activeIndex(){
    if(!session)return -1;
    const pages=session.book.model.pages,index=pages.findIndex(p=>p.id===session.activePageId);
    return index>=0?index:Math.max(0,Math.min(session.activePageIndex||0,pages.length-1));
  }
  function selectPage(i,explicit=true){
    if(!session||!Number.isInteger(i)||!session.book.model.pages[i])return false;
    session.activePageIndex=i;session.activePageId=session.book.model.pages[i].id;session.pageLocked=explicit;
    pageControls();return true;
  }
  function pageControls(){
    if(!session)return;const i=activeIndex(),button=$('remove-page'),menu=$('page');
    if(menu.value!==String(i)&&menu.options[i])menu.value=String(i);
    button.disabled=i<session.layout.length||i>=session.book.model.pages.length||session.book.model.pages.length<=1;
    button.title=i<session.layout.length?'Лист условия защищён от удаления':'Удалить дополнительный лист '+(i+1);
    button.dataset.conditionPages=String(session.layout.length);
    creative?.pageControls(i);if(workspaceReady)workspaceUI?.sync();
  }
  const hasObjects=model=>model.pages.some(p=>p.strokes.length);
  const isDirty=s=>!!s&&(s.saved!==s.book.model||s.sourceChanged);
  function equationOf(object){
    if(object?.resource?.kind!=='vector')return null;
    const entry=session.resources.get(object.resource.key);
    if(!entry?.markup?.includes('data-ink-equation="1"'))return null;
    return JSON.parse(entry.data).model;
  }
  let equationSelection;
  async function editEquation(object=null){
    const index=activeIndex(),s=session,prior=equationOf(object);
    const entry=await host.images.equation(prior);
    if(!entry||s!==session)return;
    if(!object)return insertImages([entry],index);
    const ref=entry.ref;
    if(ref.key===object.resource.key)return;
    const {book,resources}=s,pg=book.model.pages[index],dim=creative?creative.size(index):paper;
    const ratio=ref.width/ref.height,scale=Math.min(object.height/object.resource.height,
      Math.max(object.width,dim.width*.7)/ref.width,Math.max(object.height,dim.height*.6)/ref.height);
    const h=ref.height*scale,w=ratio*h;
    const next={...object,resource:ref,width:w,height:h,crop:{...QuantumInkImageGeometry.FULL_CROP},
      x:object.x+(object.width-w)/2,y:object.y+(object.height-h)/2};
    const bounds=QuantumInkImageGeometry.imageBounds(next);
    next.x+=Math.max(0,-bounds.x)-Math.max(0,bounds.u-dim.width);
    next.y+=Math.max(0,-bounds.y)-Math.max(0,bounds.v-dim.height);
    QuantumInkImages.validate(next,dim);
    resources.set(ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector,{portable:!!creative}));
    book.editPage(pg.id,p=>({...p,strokes:p.strokes.map(v=>v.id===object.id?next:v)}));
    await redraw();mountPage?.(index);bindings[index]?.selection.selectIds([object.id]);history();
  }
  function bindEquations(doc){
    if(!host?.images?.equation)return;
    if(!$('ink-equation')){
      const formula=Object.assign(document.createElement('button'),{id:'ink-equation',title:'Вставить формулу',textContent:'ƒx'});
      const group=$('ink-construction-group');if(group)group.append(formula);else $('select').after(formula);
      $('ink-equation').setAttribute('aria-label','Вставить формулу');
      $('image-properties').insertAdjacentHTML('beforebegin','<button id="edit-equation" hidden>Изменить формулу</button>');
      action('ink-equation',()=>editEquation());
      action('edit-equation',()=>editEquation(equationSelection));
    }
    // The selection overlay changes between taps, so native dblclick is
    // unreliable. Only a stationary primary tap in selection mode qualifies.
    let start,last;
    doc.addEventListener('pointerdown',e=>{
      start=e.isPrimary&&e.button===0&&!e.shiftKey&&e.target.closest('.ink-layer')&&!e.target.closest('[data-handle]')?e:null;
    },true);
    doc.addEventListener('pointerup',e=>{
      const prior=last;last=null;
      if(!start||start.pointerId!==e.pointerId||creative?.editing||!equationSelection||
         tools.settings().tool!=='select'||Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)>4)return;
      if(prior?.id===equationSelection.id&&e.timeStamp-prior.time<450&&Math.hypot(prior.x-e.clientX,prior.y-e.clientY)<7)
        run(()=>editEquation(equationSelection));
      else last={id:equationSelection.id,time:e.timeStamp,x:e.clientX,y:e.clientY};
    });
  }
  function history(){if(!session)return;const selected=bindings.flatMap(b=>b.selection?.items()||[]);tools.selection(selected);refreshStack();
    equationSelection=selected.length===1&&equationOf(selected[0])?selected[0]:null;
    if($('edit-equation')){
      $('edit-equation').hidden=!equationSelection;
      $('image-properties').querySelector('details').hidden=!!equationSelection;
    }
    bankScience?.sync(selected);creative?.changed(equationSelection?[]:selected);$('undo').disabled=!session.book.past.length;$('redo').disabled=!session.book.future.length;pageControls();host?.onDirtyChanged?.(isDirty(session),session.book.model);}
  // Explicit Save-and-exit returns to the writer's earlier tip/profile.
  // Direct Apply still selects the new object for editing as before.
  function captureWritingChoice(){
    const k=tools.settings().tool,key=k==='inkPen'?'pen':k,slot=[0,1,2].find(i=>$('ink01-favorite-'+i)?.getAttribute('aria-pressed')==='true');
    if(!['pen','pencil','brush','nib','marker','flat'].includes(key))return null;
    return ()=>tools.activate(key,slot??-1);
  }
  function toolChanged(){
    if(!session)return;
    const style=tools.settings(), doc=session.doc;
    bindings.forEach(binding=>{binding.cancel();if(style.tool!=='select')binding.clearSelection();});
    doc.body.classList.toggle('selecting',style.tool==='select');
    const cursor=style.tool==='select'?'default':style.tool==='shape'?'crosshair':QuantumInkCursor(style.tool,style,Number(doc.body.style.zoom)||1);
    doc.documentElement.style.setProperty('--ink-cursor',cursor);history();
  }
  // Mixed formats share a scrollable strip as wide as the widest page.
  // Align its centre with the free space between the two docks in fit modes.
  function centerStrip(){
    if(!creative||!['sheet','fit'].includes($('zoom').value))return;
    const root=session.doc.scrollingElement;
    root.scrollLeft=(root.scrollWidth-root.clientWidth)/2;
  }
  function scalePage(){
    if(!session)return;
    const doc=session.doc, choice=$('zoom').value;
    // Reserve screen margins INSIDE the scrollable document rather than around
    // its iframe. Fixed zoom still uses exactly the same physical sheet scale.
    const width=doc.documentElement.clientWidth;
    // Allocate margins inside the full-width publication: its real vertical
    // scrollbar remains on the window edge, even in narrow and fullscreen UI.
    const left=8,right=8; // Fixed canvas-only breathing room; the frame reserves panel gutters independently of page zoom.
    const paper=creative?creative.size(activeIndex()):host?.paper||{width:210,height:297};
    if(creative){
      const maxWidth=session.book.model.pages.reduce((w,_,i)=>Math.max(w,creative.size(i).width),0);
      doc.body.style.minWidth='calc('+maxWidth+'mm + var(--ink-margin-left,60px) + var(--ink-margin-right,228px))';
      doc.querySelector('main').style.minWidth=maxWidth+'mm';
    }
    // The workspace has a fixed 6px breathing space and physical side gutters;
    // do not scale those margins a second time with the paper.
    const fit=Math.min(4,Math.max(1,width-left-right-24)/(paper.width*96/25.4));
    const next=choice==='fit'?fit:choice==='sheet'?Math.min(fit,(doc.documentElement.clientHeight-8)/(paper.height*96/25.4)):Number(choice);
    if(!Number.isFinite(next)||next<=0)return;
    if(bindings.some(b=>b.active))return;
    doc.body.style.setProperty('--ink-margin-left',left/next+'px');doc.body.style.setProperty('--ink-screen-top',4/next+'px');
    doc.body.style.setProperty('--ink-margin-right',right/next+'px');
    if(Number(doc.body.style.zoom)!==next){
      doc.body.style.zoom=next;
      toolChanged();tools.scale(next);bindings.forEach(b=>b.refresh());
    }
    centerStrip();tools.locate();
  }
  function wheelZoom(event){
    if(session&&!event.ctrlKey&&event.deltaY)session.pageLocked=false;
    if(!event.ctrlKey||!event.cancelable||!session)return;
    event.preventDefault();
    if(bindings.some(b=>b.active))return;
    const doc=session.doc,root=doc.scrollingElement,menu=$('zoom');
    const page=event.target.closest?.('[data-ink-page]')||doc.querySelector('[data-ink-page="'+$('page').value+'"]');
    if(!page||!Number.isFinite(event.deltaY)||event.deltaY===0)return;
    const units=event.deltaMode===1?16:event.deltaMode===2?root.clientHeight:1;
    zoomAt(Math.max(.5,Math.min(4,Number(doc.body.style.zoom)*Math.exp(-event.deltaY*units*.002))),event.clientX,event.clientY,page);
 }
 function zoomAt(next,clientX,clientY,page=null){
    if(!session||bindings.some(b=>b.active)||!Number.isFinite(next))return;
    const doc=session.doc,root=doc.scrollingElement,menu=$('zoom');next=Math.max(.5,Math.min(4,next));
    page??=doc.querySelector('[data-ink-page="'+$('page').value+'"]');if(!page||next===Number(doc.body.style.zoom))return;
    const before=page.getBoundingClientRect(),x=(clientX-before.left)/before.width,y=(clientY-before.top)/before.height;
    let custom=menu.querySelector('[data-custom]');
    if(!custom){custom=new Option();custom.dataset.custom='';menu.add(custom);}
    custom.value=String(next);custom.textContent=Math.round(next*100)+'%';menu.value=custom.value;rememberScale();
    scalePage();workspaceUI?.sync();
    const after=page.getBoundingClientRect();
    root.scrollBy({left:after.left+x*after.width-clientX,top:after.top+y*after.height-clientY,behavior:'instant'});
  }
  window.addEventListener('ink01-pinch',e=>zoomAt(e.detail.zoom,e.detail.x,e.detail.y));
  function navigate(i=Number($('page').value)){
    if(!selectPage(i))return;
    bindings.forEach(b=>{b.cancel();b.clearSelection();});tools.close();
    if(creative)scalePage();mountPage?.(i);history();
    const target=session.doc.querySelector('[data-ink-page="'+i+'"]');
    target?.scrollIntoView({block:'start',inline:creative?'center':'nearest',behavior:'instant'});centerStrip();pageControls();
  }
  function syncPage(){
    if(!session)return;
    const sheets=[...session.doc.querySelectorAll('main>[data-ink-page]')];
    const height=session.doc.documentElement.clientHeight;
    const visible=s=>{const r=s?.getBoundingClientRect();return r?Math.max(0,Math.min(height,r.bottom)-Math.max(0,r.top)):0;};
    // At the bottom of the scroll range two sheets may remain visible. Explicit
    // page navigation must not be overwritten by the first partially visible sheet.
    if(session.pageLocked){pageControls();return;}
    let index=activeIndex(),best=visible(sheets[index]);
    sheets.forEach((s,i)=>{const pixels=visible(s);if(pixels>best){best=pixels;index=i;}});
    if(index>=0&&best>0)selectPage(index,false);else pageControls();
  }
  function command(name){
    if(!session||busy)return;
    if(creative?.command(name))return;
    bindings.forEach(b=>b.cancel());
    if(name==='all'){const index=Number($('page').value)||0;mountPage?.(index);const active=bindings[index];tools.activate('select');bindings.forEach(b=>b.clearSelection());active?.selection?.all();history();return;}
    if(name==='delete'){bindings.forEach(b=>b.removeSelected());history();return;}
    if(name==='escape'){globalThis.QuantumInkInsert?.escape?.();bindings.forEach(b=>b.clearSelection());tools.close();history();return;}
    session.book[name]();
    if(session.reviewOnHistory&&hasObjects(session.book.model)){session.reviewOnHistory=false;session.reviewRequired=true;sourceNotice(false);}
    redraw();
  }
  function keyboard(e){
    if(!session||busy||e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]'))return;
    if(creative?.intercept(e))return;
    if(creative&&(e.ctrlKey||e.metaKey)&&['KeyS','KeyP'].includes(e.code)){
      e.preventDefault();if(e.code==='KeyS')run(save);else host.print();return;
    }
    if(host?.draftMode&&(e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();host.requestSave?.();return;}
    if(isTextTarget(e.target))return;
    if(clipboardKey(e))return;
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
  function isTextTarget(target){
    return target?.isContentEditable||!!target?.closest?.('textarea,[contenteditable=true],[contenteditable=plaintext-only]')||
      target?.tagName==='INPUT'&&['text','number','search','url','email','tel','password'].includes(target.type);
  }
  function targetPage(event){
    const node=event?.target?.closest?.('[data-ink-page]');
    return node?Number(node.dataset.inkPage):Number($('page').value)||0;
  }
  function pagePoint(event,index){
    const paper=creative?creative.size(index):{width:210,height:297};
    const page=session.doc.querySelector('[data-ink-page="'+index+'"]'),rect=page.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*paper.width/rect.width,y:(event.clientY-rect.top)*paper.height/rect.height};
  }
  // Fit the unmodified model into the visible page before avoiding older drawings.
  // Position changes on the paper, never viewport/zoom. The 100 mm shell is the
  // same one insertImages uses; comparing just the centre can hide half a graph.
  function atlasPoint(s,index,entry){
    const sheet=s.doc.querySelector('[data-ink-page="'+index+'"]'),r=sheet?.getBoundingClientRect();
    if(!r?.width||!r.height)return;
    const {width:w,height:h}=creative?creative.size(index):paper,vp=s.doc.defaultView.visualViewport||s.doc.documentElement;
    const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),f=QuantumInkImageGeometry.fitImageFrame(entry.ref.width,entry.ref.height,{x:0,y:0,width:100,height:100}),area=f.width*f.height;
    const visible={x:cap((4-r.left)*w/r.width,0,w),u:cap(((vp.width??vp.clientWidth)-4-r.left)*w/r.width,0,w),
      y:cap((4-r.top)*h/r.height,0,h),v:cap(((vp.height??vp.clientHeight)-4-r.top)*h/r.height,0,h)};
    const overlap=(a,b)=>Math.max(0,Math.min(a.u,b.u)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.v,b.v)-Math.max(a.y,b.y));
    const occupied=s.book.model.pages[index].strokes.filter(o=>o.tool==='image').map(QuantumInkImageGeometry.imageBounds);
    const floor=creative?0:Math.max(6,...(s.layout[index]?.boxes||[]).map(b=>b[2]+b[4]))+f.height/2+3;
    const axis=(a,b,n)=>[a,b,(a+b)/2,(a*3+b)/4,(a+b*3)/4,...n];
    // Fill from the visible upper-left rather than centring the first model:
    // a centred 100 mm drawing can split a whole free row into two unusable gaps.
    // The following fixed grid still prefers a completely visible fit, then a free
    // slot (including edge-adjacent slots), and preserves the existing stroke IDs.
    const inset=2,x0=cap(visible.x+f.width/2+inset,50,w-50);
    const y0=cap(Math.max(visible.y+f.height/2+inset,floor),50,h-50);
    const ys=axis(visible.y+f.height/2,visible.v-f.height/2,[y0,y0+f.height+5,y0-f.height-5,50,h-50]);
    const xs=axis(visible.x+f.width/2,visible.u-f.width/2,[x0,54,w-54,w/2]);
    // Bound rectangle sampling even for dense manuscripts; the overlap cost still
    // consults every existing image. Sites next to recent insertions are most useful.
    for(const o of occupied.slice(-4)){xs.push(o.x-f.width/2-inset,o.u+f.width/2+inset);ys.push(o.y-f.height/2-inset,o.v+f.height/2+inset);}
    let best=null,low=Infinity;
    for(const rawY of ys)for(const rawX of xs){
      const x=cap(rawX,50,w-50),y=cap(rawY,50,h-50);
      const b={x:x-f.width/2,u:x+f.width/2,y:y-f.height/2,v:y+f.height/2};
      const off=1-overlap(visible,b)/area,covered=occupied.reduce((v,o)=>v+overlap(o,b),0)/area;
      const cost=Math.max(0,off-1e-8)*10000+Math.min(covered,1)*18+Math.max(0,floor-y)/h*4+Math.abs(y-y0)/h+
        Math.abs(x-x0)/w*.1;
      if(cost<low){low=cost;best={x,y};}
    }
    return best;
  }
  async function insertImages(entries,index,point){
    const paper=creative?creative.size(index):{width:210,height:297};
    const s=session,page=s.book.model.pages[index];if(!page)throw Error('Лист недоступен');
    const sheet=s.doc.querySelector('[data-ink-page="'+index+'"]'),rect=sheet?.getBoundingClientRect();
    if(!point&&rect?.width&&rect?.height){const x=(Math.max(0,rect.left)+Math.min(s.doc.documentElement.clientWidth,rect.right))/2,y=(Math.max(0,rect.top)+Math.min(s.doc.documentElement.clientHeight,rect.bottom))/2;point={x:(x-rect.left)*paper.width/rect.width,y:(y-rect.top)*paper.height/rect.height};}
    const objects=[];
    for(const [i,entry] of entries.entries()){
      if(!s.resources.has(entry.ref.key))s.resources.set(entry.ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector,{portable:!!creative}));
      const x=Math.max(0,Math.min(paper.width-100,(point?.x??paper.width/2)-50+i*3)),y=Math.max(0,Math.min(paper.height-100,(point?.y??(creative?paper.height/2:Math.max(120,publisher.bottom(s.layout[index])+55)))-50+i*3));
      const frame=QuantumInkImageGeometry.fitImageFrame(entry.ref.width,entry.ref.height,{x,y,width:100,height:100});
      if(equationOf({resource:entry.ref})){
        const k=Math.min(.215,98/entry.ref.width,76/entry.ref.height);
        frame.width=entry.ref.width*k;frame.height=entry.ref.height*k;
        frame.x=x+50-frame.width/2;frame.y=y+50-frame.height/2;
      }
      const object={id:crypto.randomUUID(),tool:'image',resource:entry.ref,...frame};QuantumInkImages.validate(object,paper);objects.push(object);
    }
    if(!objects.length)return;
    s.book.editPage(page.id,p=>({...p,strokes:[...p.strokes,...objects]}),3);
    selectPage(index);await redraw();mountPage?.(index);tools.activate('select');bindings[index]?.selection.selectIds(objects.map(o=>o.id));history();
    message(equationOf(objects[0])?'Формула вставлена. Двойной щелчок — изменить.':'Вставлено изображений: '+objects.length);
  }
  async function insertFiles(files,index,point){
    if(!host?.images||!session)return;
    const entries=[];for(const file of files)entries.push(await host.images.stageRaster(file));
    await insertImages(entries,index,point);
  }
  function paste(event){
    clearTimeout(pasteFallback);
    if(!acceptsClipboard(event))return;
    const files=[...(event.clipboardData?.items||[])].filter(item=>item.kind==='file'&&item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
    if(files.length&&host?.images){event.preventDefault();const index=targetPage(event);run(()=>insertFiles(files,index));return;}
    const text=event.clipboardData?.getData('text/plain');
    if(clipboard.value&&(!text||text===clipboard.value.token)){
      event.preventDefault();run(()=>transfer(activeIndex(),false));
    }
  }
  window.addEventListener('paste',paste);
  function dragOver(event){if(host?.images&&session&&event.dataTransfer?.types.includes('Files')){event.preventDefault();event.dataTransfer.dropEffect='copy';}}
  function drop(event){if(creative?.editing)return;if(!host?.images||!session||busy||!event.dataTransfer?.files.length)return;
    event.preventDefault();const index=targetPage(event),point=pagePoint(event,index),files=[...event.dataTransfer.files];run(()=>insertFiles(files,index,point));}
  async function copyFigure(id,index,point){
    const figure=session.figures.find(f=>f.id===id);if(!figure)throw Error('Иллюстрация отсутствует');
    let entry;if(figure.kind==='image'){
      const [header,data]=figure.value.split(','),mime=header.slice(5,-7),raw=atob(data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      entry=await host.images.stageRaster(new Blob([bytes],{type:mime}));
    }else entry=await host.images.stageVector(figure.kind,figure.value);
    await insertImages([entry],index,point);
  }
  function copyFromCondition(event){
    if(!host?.images||!session||busy)return;
    const elements=session.doc.elementsFromPoint(event.clientX,event.clientY),gallery=elements.map(e=>e.closest?.('[data-illustration-id]')).find(Boolean);
    let figure=gallery?session.figures.find(f=>f.id==='gallery:'+gallery.dataset.illustrationId):null;
    if(!figure&&elements.some(e=>e.closest?.('figure,[data-figure-kind]')))figure=session.figures.find(f=>f.id==='primary');
    if(!figure)return;
    event.preventDefault();const index=targetPage(event);
    // Explicit, cancellable context action. Right click never changes the source.
    if(confirm('Копировать иллюстрацию из условия в рукописное решение?'))run(()=>copyFigure(figure.id,index));
  }
  $('image-file').onclick=()=>$('image-picker').click();
  $('image-picker').onchange=()=>{const files=[...$('image-picker').files];$('image-picker').value='';if(files.length)run(()=>insertFiles(files,Number($('page').value)||0));};
  $('image-copy').onclick=()=>run(()=>copyFigure(session.figures[0].id,Number($('page').value)||0));
  function conditionChoices(figures){
    $('image-condition').hidden=!figures.length;$('image-copy').hidden=figures.length!==1;
    const choices=$('image-choices');choices.hidden=figures.length<2;choices.replaceChildren();
    if(figures.length<2)return;
    for(const [i,f] of figures.entries()){
      const button=document.createElement('button');button.type='button';button.className='ink-figure-choice';button.dataset.figureId=f.id;
      const thumbnail=document.createElement('span');thumbnail.className='ink-figure-thumb';
      if(f.kind==='image'){const img=document.createElement('img');img.src=f.value;img.alt='';thumbnail.append(img);}
      else thumbnail.innerHTML=host.images.renderVector(f.kind,f.value).markup;
      const text=document.createElement('span');text.textContent=f.caption||({image:'Изображение',graph:'График',diagram:'Схема'}[f.kind]+' '+(i+1));
      button.append(thumbnail,text);button.onclick=()=>run(()=>copyFigure(f.id,Number($('page').value)||0));choices.append(button);
    }
  }
  async function redraw(){
    cancelBindings();const s=session,doc=s.doc,main=doc.querySelector('main');if(workspaceUI&&!workspaceReady){workspaceReady=true;workspaceUI.init();}
    const scroll={left:doc.scrollingElement.scrollLeft,top:doc.scrollingElement.scrollTop};
    main.replaceChildren();
    $('page').replaceChildren(...s.book.model.pages.map((_,i)=>new Option(String(i+1),String(i))));
    selectPage(activeIndex());
    const sheets=[];
    mountPage=i=>{
      if(bindings[i]||!sheets[i])return;
      const p=s.book.model.pages[i],svg=creative?creative.overlay(sheets[i],p):publisher.overlay(sheets[i],publisher.bottom(s.layout[i]),p.inkPaperStyle);
      bindings[i]=QuantumInkSurface.bindSurface(svg,{notebook:s.book,pageId:p.id,settings:tools.settings,resources:s.resources,onFocus:id=>{
        selectPage(i);bindings.forEach(b=>{if(b.pageId!==id){b.cancel();b.clearSelection();}});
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
      const sheet=creative?creative.sheet(doc,p):s.sheets[i]?.cloneNode(true)||publisher.emptySheet(s.sheets[0]);
      sheet.dataset.inkPage=String(i);sheets.push(sheet);main.append(sheet);
      if(!creative)publisher.editorNumber(sheet,s.task.number);
      if(visibility)visibility.observe(sheet);else mountPage(i);
    });
    doc.body.classList.toggle('no-view-grid',!$('grid').checked);
    scalePage();history();doc.scrollingElement.scrollTo({...scroll,behavior:'instant'});centerStrip();syncPage();
  }
  async function showTask(id){
    const task=await store.request(db.transaction('tasks').objectStore('tasks').get(id));
    const source=InkContract.condition(task.task),proof=await publisher.prepared(source,null,4,task.number);
    view(false);$('print').hidden=true;$('detail').hidden=false;detail=id;
    const doc=await publisher.shell(source);
    for(const sheet of proof.sheets){
      doc.querySelector('main').append(sheet);publisher.editorNumber(sheet,task.number);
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
    const {task,ink,bank}=stored,recovered=!reset?stored.recovery:null,manuscript=recovered?.record||ink;
    const current=InkContract.condition(task.task);
    const stale=manuscript&&manuscript.sourceHash!==await InkContract.digest(current);
    if(reset&&!requiredBinding&&!confirm('Начать новое решение для текущего условия? Предыдущая редакция останется в истории вложения.'))return;
    const auto=!!stale&&!reset&&!hasObjects(manuscript.ink);
    const source=reset||!manuscript||auto?current:manuscript.source;
    let proof,layoutReview=false,layoutChanged=false;
    try{proof=await publisher.prepared(source,reset||auto?null:manuscript?.layout,4,task.number);}
    catch(e){
      if(e.code!=='INK_LAYOUT_CHANGED'||!manuscript||reset)throw e;
      proof=await publisher.prepared(source,null,1,task.number);layoutChanged=true;layoutReview=hasObjects(manuscript.ink);
    }
    const book=new QuantumInk.Notebook();
    if(manuscript&&!reset)book.model=QuantumInk.validateModel(manuscript.ink);
    if(proof.sheets.length>100)throw Error('Условие превышает 100 листов.');
    while(book.model.pages.length<proof.sheets.length)book.addPage(false);
    book.past.length=0;
    view(true);$('recover-current').hidden=true;const doc=await publisher.shell(source);
    if(session?.resources)QuantumInkImageView.release(session.resources);
    const resources=new Map(),figures=host?.images?host.images.figures(source):[];
    for(const entry of reset?[]:recovered?.resources||stored.resources||[])resources.set(entry.ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector));
    session={task,bank,previousHash:ink?.sha256||null,revision:ink?.revision||0,source,book,doc,...proof,saved:reset||recovered||auto||layoutChanged?null:book.model,resources,figures,sourceChanged:auto||layoutChanged,reviewRequired:layoutReview||!!recovered?.reviewRequired&&!auto};
    $('image-insert').hidden=!host?.images;
    conditionChoices(figures);
    await bindWorkspace(doc);
    if(stale&&!reset&&!auto)sourceNotice(true);
    else if(session.reviewRequired)sourceNotice(false);
    else message(auto?'Условие и раскладка обновлены.':host?.embedded?'':'Задание № '+task.number);
  }
  async function bindWorkspace(doc){
    const screenStyle=doc.createElement('style');
    // Screen only: the historical publisher styles and the layout witness
    // have already been prepared. Theme and scrollbar never enter the proof.
    screenStyle.textContent=`@media screen{
      html{--ink-desk:#e8edf1;--ink-track:#dfe5eb;--ink-thumb:#9ca9bb;--ink-hover:#52637a;--ink-active:#18202c;overflow-y:scroll;scrollbar-gutter:stable}
      html[data-ink-theme=dark]{--ink-desk:#182428;--ink-track:#243136;--ink-thumb:#69798f;--ink-hover:#a1b0c1;--ink-active:#d6e0e9}
      @media(prefers-color-scheme:dark){html:not([data-ink-theme=light]){--ink-desk:#182428;--ink-track:#243136;--ink-thumb:#69798f;--ink-hover:#a1b0c1;--ink-active:#d6e0e9}}
      html,body{overflow-anchor:none;background:var(--ink-desk)}
      body{padding-top:var(--ink-screen-top,4px);padding-left:var(--ink-margin-left,8px);padding-right:var(--ink-margin-right,8px);min-width:calc(${paper.width}mm + var(--ink-margin-left,60px) + var(--ink-margin-right,228px));box-sizing:border-box}
      main{min-width:${paper.width}mm}
      .qw-print-page{background:white;box-shadow:0 1px 5px #233c4926}
      .ink-layer:focus{outline:none} .no-view-grid .ink-paper{visibility:hidden}
      @media(forced-colors:none){
       html::-webkit-scrollbar{width:16px;height:16px}
       html::-webkit-scrollbar-track,html::-webkit-scrollbar-corner{background:var(--ink-track)}
       html::-webkit-scrollbar-thumb{min-height:32px;min-width:32px;border:3px solid transparent;border-radius:999px;background:var(--ink-thumb);background-clip:padding-box}
       html::-webkit-scrollbar-thumb:hover{background-color:var(--ink-hover)}
       html::-webkit-scrollbar-thumb:active{background-color:var(--ink-active)}
       @supports not selector(::-webkit-scrollbar){html{scrollbar-color:var(--ink-thumb) var(--ink-track);scrollbar-width:auto}}
      }
    }.selecting [data-shape]{cursor:move}`;
    doc.head.append(screenStyle);
    doc.documentElement.dataset.inkTheme=$('workspace').dataset.theme||'';
    doc.defaultView.addEventListener('keydown',keyboard);
    doc.addEventListener('copy',copy);doc.addEventListener('cut',copy);doc.addEventListener('paste',paste);doc.addEventListener('dragover',dragOver);doc.addEventListener('drop',drop);if(!creative)doc.addEventListener('contextmenu',copyFromCondition);
    doc.addEventListener('wheel',wheelZoom,{passive:false});
    // Under explicit large zoom a panned page may pass behind a narrow dock.
    // Leave the entire active stroke visible without moving the iframe/CTM
    // or interrupting capture. One class toggle per gesture; no move listener.
    const ws=$('workspace');let writingPointer=null;
    doc.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||ws.clientWidth>=1040||!e.target.closest?.('.ink-layer')||tools.settings().tool==='select')return;
      writingPointer=e.pointerId;ws.classList.add('ink-writing-now');
    },true);
    const stopWriting=e=>{if(e.pointerId===writingPointer){writingPointer=null;ws.classList.remove('ink-writing-now');}};
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])doc.addEventListener(ev,stopWriting,true);
    doc.defaultView.addEventListener('blur',()=>{writingPointer=null;ws.classList.remove('ink-writing-now');});
    bindEquations(doc);bankScience?.bind();
    if(bankScience||creative&&host?.science)tools.scienceButtons?.(key=>{
      if(bankScience)bankScience.launch(key);
      else{const source=$('ink-insert');if(!source)return;source.value=key;source.dispatchEvent(new Event('change',{bubbles:true}));}
    },!!bankScience);
    let framePending=false;doc.addEventListener('scroll',()=>{syncPage();if(framePending)return;framePending=true;requestAnimationFrame(()=>{framePending=false;tools.locate();});},{passive:true});
    // Only genuine scroll intent unlocks explicit navigation; a zoom or redraw
    // can produce delayed scroll events even after the page menu has changed.
    doc.addEventListener('pointerdown',e=>{if(!e.target.closest?.('[data-ink-page]'))session.pageLocked=false;},true);
    doc.addEventListener('touchmove',()=>{session.pageLocked=false;},{passive:true});
    doc.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!isTextTarget(e.target)&&['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key))session.pageLocked=false;},true);
    await redraw();
    if(!creative && host?.office?.saveInkExport){QuantumInkScienceExport.install({getSession:()=>session,activeIndex,message,publisher,office:host.office});workspaceUI?.commands();}
  }
  function sourceNotice(stale){
    const wasStale=!$('update-condition').hidden;
    $('update-condition').hidden=!stale;
    $('confirm-condition').hidden=stale||!session?.reviewRequired;
    if(!stale)host?.onConditionUpdated?.();
    if(stale)message('Условие изменилось. Нажмите «Обновить условие»: все рукописные объекты останутся на прежних местах.');
    else if(session.reviewRequired){
      const pages=reviewPages(session);
      message((pages.length?'Возможное пересечение условия и объектов: листы '+pages.join(', ')+'. ':'')+'Сверьте условие и рукопись на всех затронутых листах. При необходимости переместите объекты вручную, затем нажмите «Подтвердить сверку».');
    }else if(wasStale)message('Условие совпадает с закреплённой редакцией.');
  }
  function reviewPages(s){
    // Conservative screen warning only; author annotations over a figure
    // can be intentional. Never infer that they should be moved or deleted.
    return s.layout.flatMap((p,i)=>{
      const rects=[...p.lines,...p.boxes.filter(b=>['figure','table','img','svg','math'].includes(b[0])).map(b=>b.slice(1))].map(([x,y,w,h])=>({x,y,u:x+w,v:y+h}));
      const hit=s.book.model.pages[i]?.strokes.some(o=>{
        if(o.tool==='image')return rects.some(r=>QuantumInkImageGeometry.imageInRect(o,r));
        if(o.tool!=='shape')return rects.some(r=>QuantumInk.strokeInRect(o,r));
        const pad=o.widthMm/2+(o.shape.includes('Arrow')||o.shape==='arrow'?Math.max(3,o.widthMm*4.5):0),[[x,y],[u,v]]=o.points;
        return rects.some(r=>Math.max(x,u)+pad>=r.x&&Math.min(x,u)-pad<=r.u&&Math.max(y,v)+pad>=r.y&&Math.min(y,v)-pad<=r.v);
      });return hit?[i+1]:[];
    });
  }
  async function currentCondition(){
    const latest=await store.read(db,session.task.id);
    // Keep the original task CAS revision; never acknowledge another editor's write.
    return InkContract.condition(latest.task.task);
  }
  async function rebase(source,review){
    const s=session;
    bindings.forEach(b=>b.cancel());
    const proof=await publisher.prepared(source,null,4,s.task.number);
    if(proof.sheets.length>100)throw Error('Условие превышает 100 листов.');
    // Preserve all existing pages, IDs, object coordinates and history. Pad
    // earlier undo/redo snapshots with the same empty pages so no history
    // action can remove a newly required condition page.
    const extra=[];
    while(s.book.model.pages.length+extra.length<proof.sheets.length)extra.push({id:crypto.randomUUID(),grid:false,strokes:[]});
    const pad=model=>{
      const pages=model.pages.slice();
      for(let i=pages.length;i<proof.sheets.length;i++){
        const existing=s.book.model.pages[i]||extra[i-s.book.model.pages.length];
        pages.push({id:pages.some(p=>p.id===existing.id)?crypto.randomUUID():existing.id,grid:existing.grid,strokes:[]});
      }
      return QuantumInk.validateModel({...model,pages});
    };
    const next=pad(s.book.model),past=s.book.past.map(pad),future=s.book.future.map(pad);
    // Do not change the live source until layout preparation and validation pass.
    s.book.model=next;s.book.past=past;s.book.future=future;
    Object.assign(s,proof,{source,sourceChanged:true,reviewRequired:review,reviewOnHistory:!review&&[...past,...future].some(hasObjects)});
    s.figures=host?.images?host.images.figures(source):[];
    conditionChoices(s.figures);
    await redraw();
    sourceNotice(false);
    if(!review)message('Условие и раскладка обновлены.');
    return !review;
  }
  async function refreshSource(explicit=false){
    if(!session)throw Error('Решение ещё не открыто');
    const source=await currentCondition(),s=session;
    if(await InkContract.digest(source)===await InkContract.digest(s.source)){
      sourceNotice(false);
      return !s.reviewRequired;
    }
    const nonempty=hasObjects(s.book.model);
    if(nonempty&&!explicit){sourceNotice(true);return false;}
    return rebase(source,nonempty);
  }
  async function collectDraft(cancel=true){
    if(!session)throw Error('Решение ещё не открыто');
    if(cancel)bindings.forEach(b=>b.cancel());
    else if(bindings.some(b=>b.active))throw Error('Идёт рукописный жест');
    const s=session,identity=store.identity(s.bank,s.task),model=s.book.model;
    const record=await InkContract.attachment(identity,s.revision+1,s.source,s.layout,model);
    const resources=record.version===3?[...QuantumInkImages.refs([record.ink]).values()].map(ref=>{const r=s.resources.get(ref.key);if(!r)throw Error('Ресурс Ink недоступен');return {ref:r.ref,data:r.data};}):[];
    return {record,resources,previousHash:s.previousHash,...(s.reviewRequired?{reviewRequired:true}:{})};
  }
  async function save(){
    if(creative){await host.save();message('Сохранено в Studio');return;}
    if(host?.draftMode){host.requestSave?.();return;}
    if(!await refreshSource())return;
    const s=session,{record,resources}=await collectDraft();
    const revision=await store.save(db,record,s.task.revision,s.previousHash,resources);s.previousHash=record.sha256;if(host)s.task.revision=revision;s.saved=s.book.model;s.sourceChanged=false;s.revision=record.revision;
    message('Сохранена редакция '+s.revision);
  }
  async function publish(teacher){
    const ids=[...$('rows').querySelectorAll('input:checked')].map(e=>e.value);
    if(!ids.length)throw Error('Выберите задания для работы');
    if(teacher){
      const rows=await Promise.all(ids.map(id=>store.read(db,id)));
      if(rows.some(r=>r.unbound&&r.candidates.length))throw Error('Откройте решение и подтвердите принадлежность прежней рукописи перед печатью.');
      const missing=rows.filter(r=>!r.ink?.ink.pages.some(p=>p.strokes.length)).map(r=>r.task.number);
      if(missing.length&&!confirm('Отсутствует рукописное решение для № '+missing.join(', ')+'. Продолжить без этих решений?'))return;
      view(false);$('print').hidden=true;await publisher.teacher(rows,$('print-grid').checked,$('format').value);
    }else{
      const tasks=db.transaction('tasks').objectStore('tasks');
      const rows=await Promise.all(ids.map(id=>store.request(tasks.get(id))));
      view(false);$('print').hidden=true;await publisher.student(rows,$('format').value);
    }
    view(false);message(teacher?'Предпросмотр с ответами и решениями':'Предпросмотр ученической работы');
  }
  async function exportPair(){
    const modes=host.publicationModes,preparation=host.preparation;view(false);$('print').hidden=true;
    const teacherFrame=$('publication'),studentFrame=modes.includes('teacher')?$('measure'):teacherFrame;
    // Prepare each document exactly once. Keep the verified teacher DOM intact
    // while preparing the student DOM in the existing measurement frame.
    if(modes.includes('teacher')){
      const proof=await publisher.teacher(host.rows,host.printGrid,host.work.layout,undefined,host.work,preparation);
      const collisions=JSON.parse(proof.body.dataset.inkTextCollisions||'[]');
      preparation?.signal?.throwIfAborted();
      if(collisions.length&&!window.parent.confirm('Возможное пересечение текста условия с рукописью: '+collisions.map(p=>'задание '+p.task+', лист '+p.sheet).join('; ')+'. Проверьте расположение объектов. Продолжить печать без перемещения рукописи?')){host.close();return;}
    }
    if(modes.includes('student'))await publisher.studentWork(host.work,studentFrame,preparation);
    preparation?.signal?.throwIfAborted();host.onPublicationPrepared?.();
    for(const mode of modes){
      preparation?.signal?.throwIfAborted();const target=mode==='teacher'?teacherFrame:studentFrame;
      message(mode==='teacher'?'Сохраните PDF с решениями':'Сохраните PDF с заданиями');
      publisher.setPrintTitle((host.work.title||'Работа')+(mode==='teacher'?' — решения':' — задания'),target);
      await publisher.printAndWait(target);
    }
    host.close();
  }
  async function hostPublication(){
    view(false);$('print').hidden=true;
    if(host.publicationPreview){document.body.classList.add('publication-preview');$('print-grid').checked=host.printGrid;}
    const doc=await publisher.teacher(host.rows,$('print-grid').checked,host.work.layout,undefined,host.work,host.preparation);
    view(false);message('Предпросмотр с рукописными решениями');
    if(host.publicationPreview)host.onPublicationReady?.(doc,host.warnings);
  }
  async function init(){
    if(host){
      host.notice=(text,tone)=>message(text,tone==='error'?'error':'host-info');
      inkBindOfficeChrome(host,document.body,$('workspace'));
      document.body.classList.toggle('embedded-solution',host.embedded&&!host.work);
      $('library').hidden=true;$('bar').hidden=false;$('edit').hidden=true;$('back').textContent='Закрыть';if(host.embedded&&!host.work)$('back').hidden=true;
      message('Подготовка листов…');host.dirty=()=>!!session&&isDirty(session);host.busy=()=>busy;
      if(creative){
        view(true);
        session=await creative.open();
        host.busy=()=>busy||creative.busy||bindings.some(b=>b.active);
        host.dirty=()=>false;
        host.release=()=>{const view=creative.snapshot();cancelBindings();QuantumInkImageView.release(session.resources);session=null;return view;};
        await bindWorkspace(session.doc);
        creative.restore();
        return;
      }
      host.refreshSource=()=>run(()=>refreshSource(),true);
      host.collectDraft=async()=>{if(busy)throw Error('Дождитесь завершения операции Ink');if(!session)throw Error('Решение не открыто: '+$('message').textContent);if(session.reviewRequired)throw Error('Подтвердите сверку обновлённого условия.');return isDirty(session)?collectDraft():null;};
      host.captureRecovery=async()=>{if(busy||!session||bindings.some(b=>b.active))return null;return collectDraft(false);};
      host.sourceHash=async()=>session?InkContract.digest(session.source):null;
      host.release=()=>{cancelBindings();if(session?.resources)QuantumInkImageView.release(session.resources);session=null;};
      if(host.work){if(host.publicationModes){await exportPair();return;}await hostPublication();return;}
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
  function rememberScale(){
    if(!host||creative||host.work)return;
    try{localStorage.setItem('quantum-ink.view.zoom.v1',$('zoom').value);}catch{}
  }
  function restoreScale(){
    if(!host||creative||host.work)return;
    try{const menu=$('zoom'),v=localStorage.getItem('quantum-ink.view.zoom.v1');
      if(v==='sheet'||v==='fit'||v&&Number(v)>=.5&&Number(v)<=4){
        if(!Array.from(menu.options).some(o=>o.value===v)){const o=new Option(Math.round(Number(v)*100)+'%',v);o.dataset.custom='';menu.add(o);}menu.value=v;
      }
    }catch{}
  }
  restoreScale();
  $('zoom').onchange=()=>{if(workspaceReady&&workspaceUI?.zoomCommand?.())return;rememberScale();scalePage();};
  // Capture the user's choice on input, before any delayed layout/scroll work.
  $('page').oninput=()=>navigate();
  $('page').onchange=()=>navigate();
  new MutationObserver(()=>{if(session)session.doc.documentElement.dataset.inkTheme=$('workspace').dataset.theme||'';}).observe($('workspace'),{attributes:true,attributeFilter:['data-theme']});
  const screenResize=new ResizeObserver(()=>{if(session)scalePage();});
  screenResize.observe($('publication'));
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
  action('add',async()=>{if(creative)return creative.add(navigate);if(session.book.model.pages.length>=100)throw Error('В одном решении доступны 100 листов.');session.book.addPage(false);const i=session.book.model.pages.length-1;selectPage(i);await redraw();navigate(i);});
  action('remove-page',async()=>{if(!session)return;const i=activeIndex();if(i<session.layout.length)return;const page=session.book.model.pages[i];if(!page)return;if((page.strokes.length||page.sheet?.regions?.length)&&!confirm('Удалить лист '+(i+1)+' вместе с рукописью? Действие можно отменить.'))return;bindings.forEach(b=>b.cancel());if(!session.book.removePage(page.id))return;const next=Math.min(i,session.book.model.pages.length-1);selectPage(next);await redraw();navigate(next);});
  for(const op of ['undo','redo'])$(op).onclick=()=>command(op);
  action('open-ink',()=>open(detail));action('reset-ink',()=>open(detail,true));
  action('recover-current',()=>open(host.id,true));
  action('update-condition',()=>refreshSource(true));
  action('confirm-condition',async()=>{
    const s=session;if(!s?.reviewRequired)return;
    const current=await currentCondition();if(await InkContract.digest(current)!==await InkContract.digest(s.source)){sourceNotice(true);return;}
    s.reviewRequired=false;s.book.model={...s.book.model};sourceNotice(false);history();message('Сверка подтверждена. Решение можно сохранить.');
  });
  action('reset-current',async()=>{
    if(isDirty(session)&&!confirm('Отменить несохранённые изменения?'))return;
    await open(session.task.id,true);
  });
  action('back',creative?host.close:leave);action('save',save);action('student',()=>publish(false));action('teacher',()=>publish(true));action('print',publisher.print);
  window.addEventListener('beforeunload',event=>{
    if(!creative && session && isDirty(session)){event.preventDefault();event.returnValue='';}
  });
  run(init);
})();
