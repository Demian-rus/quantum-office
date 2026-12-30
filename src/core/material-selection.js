// SD02: persistent selections are document/epoch + object id + logical UTF-16
// offsets with an exact text/atom witness. Highlighting never edits the surface.
// A contiguous cross-host gesture retains the old native selection semantics.
function sd02TextMap(el){
 const units=[],tokens=[];let length=0;
 function add(node,type,value,size){
  if(!size)return;
  units.push({node,type,start:length,end:length+size});length+=size;
  if(type==='text'&&tokens.at(-1)?.[0]==='text')tokens.at(-1)[1]+=value;
  else tokens.push([type,value]);
 }
 function walk(node){
  if(node.nodeType===3){add(node,'text',node.data,node.length);return;}
  if(node.nodeType!==1&&node!==el)return;
  if(node!==el){
   if(node.hasAttribute('data-inline-gallery'))return;
   if(node.hasAttribute('data-qw-live-atom')||node.getAttribute('contenteditable')==='false'){
    add(node,'atom',[node.dataset.qwLiveAtom||'',node.dataset.qwLiveValue??node.textContent],1);return;
   }
   if(node.tagName==='BR'){add(node,'br','',1);return;}
  }
  for(const child of node.childNodes)walk(child);
 }
 walk(el);
 return {units,length,witness:JSON.stringify(tokens)};
}
function sd02UnitPoint(unit,end){
 const n=unit.node;if(unit.type==='text')return [n,end?n.length:0];
 return [n.parentNode,Array.prototype.indexOf.call(n.parentNode.childNodes,n)+(end?1:0)];
}
function sd02PointRange(node,offset){
 const r=document.createRange();r.setStart(node,offset);r.collapse(true);return r;
}
function sd02Offset(el,node,offset,bias='start',map=sd02TextMap(el)){
 if(node!==el&&!el.contains(node))return null;
 const point=sd02PointRange(node,offset);
 for(const u of map.units){
  if(u.type==='text'&&node===u.node)return u.start+Math.max(0,Math.min(offset,u.end-u.start));
  if(u.type==='atom'&&u.node.contains(node))return bias==='end'?u.end:u.start;
  const a=sd02PointRange(...sd02UnitPoint(u,false)),b=sd02PointRange(...sd02UnitPoint(u,true));
  if(point.compareBoundaryPoints(Range.START_TO_START,a)<=0)return u.start;
  if(point.compareBoundaryPoints(Range.START_TO_START,b)<=0)return u.end;
 }
 return map.length;
}
function sd02Offsets(el,range){
 if(!range)return null;const map=sd02TextMap(el);
 const start=sd02Offset(el,range.startContainer,range.startOffset,'start',map),
 end=sd02Offset(el,range.endContainer,range.endOffset,'end',map);
 return start==null||end==null?null:[start,end];
}
function sd02Boundary(el,map,offset,end){
 if(!map.units.length)return [el,0];
 // Bias into the following unit at the beginning and the previous unit at the end.
 const units=map.units,u=end?[...units].reverse().find(x=>offset>x.start&&offset<=x.end):
  units.find(x=>offset>=x.start&&offset<x.end);
 if(!u)return sd02UnitPoint(offset>0?units.at(-1):units[0],offset>0);
 return u.type==='text'?[u.node,offset-u.start]:sd02UnitPoint(u,offset===u.end);
}
function sd02Range(el,start,end,map=sd02TextMap(el)){
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>map.length)return null;
 const r=document.createRange(),a=sd02Boundary(el,map,start,false),b=start===end?a:sd02Boundary(el,map,end,true);
 r.setStart(...a);r.setEnd(...b);return r;
}
function sd02HasText(map,start,end){return map.units.some(u=>u.type==='text'&&Math.max(start,u.start)<Math.min(end,u.end));}
// Merge all overlap-connected gestures, including a bridge between old groups.
// A repeated range is a no-op; merely adjacent but separate ranges stay separate.
function sd02MergeGroups(groups,pieces){
 const overlap=(a,b)=>a.id===b.id&&a.witness===b.witness&&a.start<b.end&&b.start<a.end;
 const merged=pieces.map(p=>({...p})),remaining=groups.map(g=>g.map(p=>({...p})));
 let again=true;while(again){again=false;for(let i=remaining.length-1;i>=0;i--){
  if(!remaining[i].some(a=>merged.some(b=>overlap(a,b))))continue;
  merged.push(...remaining.splice(i,1)[0]);again=true;
 }}
 merged.sort((a,b)=>a.id.localeCompare(b.id)||a.start-b.start||a.end-b.end);
 const compact=[];for(const p of merged){
  const prev=compact.at(-1);if(prev&&overlap(prev,p))prev.end=Math.max(prev.end,p.end);else compact.push(p);
 }
 if(compact.length)remaining.push(compact);return remaining;
}
let sd02SelectionState=null,sd02ActiveSelection=null;
function sd02ResetSelection(){
 sd02ActiveSelection?.clear({caret:false});sd02SelectionState=null;
}
function materialSelection(body,remember){
 const selector='[data-ms-text],[data-block=title]',scroll=body.closest('.ms-scroll'),docId=body.studioDocument.id,epoch=materialSession.epoch;
 sd02ActiveSelection?.destroy();
 if(sd02SelectionState?.docId!==docId||sd02SelectionState?.epoch!==epoch)
  sd02SelectionState={docId,epoch,groups:[],last:null,reverse:false,ordinary:false};
 const state=sd02SelectionState,life=new AbortController(),signal=life.signal,subscribers=new Set();
 const root=body.closest('#material-studio');
 let drag=null,span=null,raf=0,frame=0,ctrlHeld=false,suppressClick=false,restoring=false;
 const selectedText=el=>el?.matches('[data-ms-text]');
 const idOf=el=>el.dataset.msText||'title:'+el.closest('[data-section]')?.dataset.section;
 const fields=(titles=true)=>[...body.querySelectorAll(titles?selector:'[data-ms-text]')].filter(el=>el.getClientRects().length);
 const validContext=()=>body.isConnected&&materialSession.doc?.id===docId&&materialSession.epoch===epoch;
 const hasSelection=()=>state.groups.some(g=>g.some(p=>!p.title));
 const count=()=>state.groups.filter(g=>g.some(p=>!p.title)).length;
 function sortedPieces(all=true){
  const order=new Map(fields().map((el,i)=>[idOf(el),i]));
  return state.groups.flatMap((g,index)=>g.filter(p=>all||!p.title).map(p=>({...p,group:index})))
   .sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity)||a.start-b.start||a.end-b.end);
 }
 function allParts(){
  if(!validContext())return null;
  const elMap=new Map(fields().map(el=>[idOf(el),el])),maps=new Map(),out=[];
  for(const p of sortedPieces()){
   const el=elMap.get(p.id);if(!el)return null;
   let map=maps.get(el);if(!map)maps.set(el,map=sd02TextMap(el));
   if(map.witness!==p.witness||p.start<0||p.end>map.length||p.start>=p.end)return null;
   const range=sd02Range(el,p.start,p.end,map);if(!range||range.collapsed)return null;
   out.push({...p,el,range});
  }
  return out;
 }
 function parts(){const all=allParts();return all&&all.filter(p=>!p.title);}
 function nativeInBody(){
  const sel=getSelection();return !!(sel?.rangeCount&&body.contains(sel.anchorNode)&&body.contains(sel.focusNode));
 }
 function clearNative(){if(nativeInBody())getSelection().removeAllRanges();}
 function paint(extra=[]){
  if(!globalThis.CSS?.highlights||typeof Highlight!=='function')return;
  const all=allParts();const ranges=(all||[]).map(p=>p.range).concat(extra);
  if(ranges.length)CSS.highlights.set('sd02-selection',new Highlight(...ranges));else CSS.highlights.delete('sd02-selection');
 }
 function notify(){
  if(!validContext())return;
  for(const callback of [...subscribers])callback(controller);
  body.dispatchEvent(new CustomEvent('sd02selectionchange'));
 }
 function edge(el,end){const r=document.createRange();r.selectNodeContents(el);r.collapse(!end);return r;}
 function point(el,x,y){
  const b=el.getBoundingClientRect();if(y<b.top)return edge(el,false);if(y>b.bottom)return edge(el,true);
  const r=document.caretRangeFromPoint(Math.max(b.left+1,Math.min(x,b.right-1)),y);
  if(!r||!el.contains(r.startContainer))return edge(el,x>b.left+b.width/2);
  const atom=(r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement)?.closest('[data-qw-live-atom]');
  if(atom&&el.contains(atom)){const box=atom.getBoundingClientRect(),at=document.createRange();if(x<box.left+box.width/2)at.setStartBefore(atom);else at.setStartAfter(atom);at.collapse(true);return at;}
  return r;
 }
 function fromEndpoints(a,ao,z,zo,titles=true){
  if(!a||!z||ao==null||zo==null)return [];
  const order=fields(titles),ai=order.indexOf(a),zi=order.indexOf(z);
  if(ai<0||zi<0)return [];
  const backwards=ai>zi||ai===zi&&ao>zo;
  if(backwards){[a,z]=[z,a];[ao,zo]=[zo,ao];}
  const out=[];let hasEditableText=false;
  for(let i=Math.min(ai,zi);i<=Math.max(ai,zi);i++){
   const el=order[i],map=sd02TextMap(el),start=el===a?ao:0,end=el===z?zo:map.length;
   if(start>=end)continue;
   const textual=sd02HasText(map,start,end);
   if(!textual&&!map.units.some(u=>u.type==='atom'&&u.start>=start&&u.end<=end))continue;
   if(textual&&selectedText(el))hasEditableText=true;
   out.push({id:idOf(el),start,end,witness:map.witness,title:!selectedText(el)});
  }
  return hasEditableText?out:[];
 }
 function fromPoints(start,end,titles=true){
  const a=(start.startContainer.nodeType===1?start.startContainer:start.startContainer.parentElement)?.closest(selector);
  const z=(end.startContainer.nodeType===1?end.startContainer:end.startContainer.parentElement)?.closest(selector);
  return a&&z?fromEndpoints(a,sd02Offset(a,start.startContainer,start.startOffset),z,sd02Offset(z,end.startContainer,end.startOffset),titles):[];
 }
 function anchorLast(pieces,reverse=false){
  const text=pieces.filter(p=>!p.title);state.last=(reverse?text[0]:text.at(-1))||null;
 }
 function rememberNative(){
  const sel=getSelection(),el=(sel?.focusNode?.nodeType===1?sel.focusNode:sel?.focusNode?.parentElement)?.closest('[data-ms-text]');
  if(el&&body.contains(el))remember(el);
 }
 function showSpan({focus=true}={}){
  if(!span)return;
  restoring=true;body.classList.add('ms-cross');body.tabIndex=-1;
  if(focus)body.focus({preventScroll:true});
  const {first,last,reverse}=span,a=reverse?last:first,b=reverse?first:last;
  getSelection().setBaseAndExtent(a.startContainer,a.startOffset,b.startContainer,b.startOffset);
  restoring=false;
 }
 function updateActive(items,reverse=false){
  const text=items.filter(p=>!p.title),p=state.ordinary?(reverse?text.at(-1):text[0]):(reverse?text[0]:text.at(-1));
  if(!p)return;
  materialSession.active=p.id;materialMarkSection(p.el?.closest('[data-section]')?.dataset.section||body.querySelector('[data-ms-text="'+CSS.escape(p.id)+'"]')?.closest('[data-section]')?.dataset.section);
  materialTextTools(true);if(count()>1||items.length>1)for(const key of ['bullet','numbered']){const c=materialControl(key);if(c)c.disabled=true;}
 }
 function showLogical(all,{focus=false}={}){
  if(!all?.length)return;
  const active=document.activeElement,quick=active?.closest('.sd02-quick-format'),local=body.contains(active)||active===body,
   legacy=active?.closest('.ms-tools,.sd01-context,.sd01-dock');
  const canFocus=focus||!quick&&(local||legacy||!active||active===document.body);
  const multi=count()>1||!state.ordinary;
  if(multi){
   span=null;body.classList.add('ms-cross');body.tabIndex=-1;
   if(canFocus){restoring=true;body.focus({preventScroll:true});clearNative();restoring=false;}
   updateActive(all,state.reverse);return;
  }
  if(all.length>1){
   const first=all[0].range.cloneRange(),last=all.at(-1).range.cloneRange();
   first.collapse(true);last.collapse(false);span={first,last,reverse:state.reverse};
   body.classList.add('ms-cross');
   if(canFocus){showSpan();const item=(state.reverse?all.filter(p=>!p.title).at(-1):all.find(p=>!p.title));if(item)remember(item.el);}
   updateActive(all,state.reverse);
  }else{
   const p=all[0];span=null;body.classList.remove('ms-cross');
   if(canFocus){
    restoring=true;p.el.focus({preventScroll:true});
    const range=p.range,sel=getSelection(),a=state.reverse?range.endContainer:range.startContainer,ao=state.reverse?range.endOffset:range.startOffset,b=state.reverse?range.startContainer:range.endContainer,bo=state.reverse?range.startOffset:range.endOffset;
    sel.setBaseAndExtent(a,ao,b,bo);restoring=false;
    if(!p.title)remember(p.el);
   }
   updateActive(all,state.reverse);
  }
 }
 function restore({focus=false}={}){
  if(!hasSelection()){paint();notify();return false;}
  const all=allParts();if(!all){paint();notify();return false;}
  showLogical(all,{focus});paint();notify();return true;
 }
 function clear({caret=true,native=true}={}){
  const all=allParts(),last=all?.find(p=>state.last&&p.id===state.last.id&&p.start<=state.last.start&&p.end>=state.last.end)||all?.at(-1);
  state.groups=[];state.last=null;state.ordinary=false;state.reverse=false;span=null;body.classList.remove('ms-cross');
  if(caret&&last?.el.isConnected&&body.contains(document.activeElement)){
   const r=last.range.cloneRange();r.collapse(false);restoring=true;last.el.focus({preventScroll:true});getSelection().removeAllRanges();getSelection().addRange(r);restoring=false;if(!last.title)remember(last.el);
  }else if(native)clearNative();
  paint();notify();
 }
 function captureNative(){
  if(restoring||drag||count()>1||hasSelection()&&!state.ordinary||!validContext())return;
  const sel=getSelection();if(!sel?.rangeCount||!nativeInBody())return;
  const range=sel.getRangeAt(0),start=range.cloneRange(),end=range.cloneRange();start.collapse(true);end.collapse(false);
  const pieces=range.collapsed?[]:fromPoints(start,end,true);
  if(!pieces.some(p=>!p.title)){
   if(hasSelection()){state.groups=[];state.last=null;state.ordinary=false;span=null;body.classList.remove('ms-cross');paint();notify();}
   return;
  }
  const reverse=sel.anchorNode===range.endContainer&&sel.anchorOffset===range.endOffset;
  state.groups=[pieces];state.ordinary=true;state.reverse=reverse;anchorLast(pieces,reverse);paint();notify();
 }
 function nearest(x,y,titles){
  const list=fields(titles),box=scroll.getBoundingClientRect(),cy=Math.max(box.top+1,Math.min(y,box.bottom-1));
  let best=null,score=Infinity;
  for(const el of list){const b=el.getBoundingClientRect(),dy=Math.max(0,b.top-cy,cy-b.bottom),dx=Math.max(0,b.left-x,x-b.right),d=dy*5+dx*.1;if(d<score){score=d;best=el;}}
  return best?{el:best,end:point(best,x,cy)}:null;
 }
 function extend(){
  if(!drag||!validContext())return;
  const {origin,x,y,start,adding}=drag;
  const hit=nearest(x,y,!adding);if(!hit)return;
  const {el,end}=hit;drag.end=end;
  if(adding){
   const pieces=fromPoints(start,end,false);drag.pieces=pieces;
   const els=new Map(fields(false).map(e=>[idOf(e),e])),extra=pieces.map(p=>sd02Range(els.get(p.id),p.start,p.end)).filter(Boolean);
   paint(extra);return;
  }
  if(origin===el&&!span)return;
  const reverse=start.compareBoundaryPoints(Range.START_TO_START,end)>0;
  span={first:reverse?end:start,last:reverse?start:end,reverse};showSpan();
  if(origin===el){
   span=null;body.classList.remove('ms-cross');restoring=true;origin.focus({preventScroll:true});getSelection().setBaseAndExtent(start.startContainer,start.startOffset,end.startContainer,end.startOffset);restoring=false;
  }
 }
 function pan(){
  raf=0;if(!drag||!validContext())return;const box=scroll.getBoundingClientRect(),y=drag.y;
  if(y>box.bottom-8||y<box.top+8){scroll.scrollTop+=y>box.bottom-8?12:-12;extend();}
  raf=requestAnimationFrame(pan);
 }
 function startGesture(e,adding,origin){
  const {clientX:x,clientY:y}=e,start=point(origin,x,y);
  const abort=new AbortController(),opts={signal:abort.signal,capture:true};
  drag={origin,x,y,start,adding,originX:x,originY:y,pointer:e.pointerId,abort,pieces:[],moved:false};
  if(adding){e.preventDefault();e.stopPropagation();suppressClick=true;restoring=true;body.tabIndex=-1;body.focus({preventScroll:true});clearNative();restoring=false;body.classList.add('ms-cross');span=null;}
  notify();
  function stop(ev,cancel=false){
   if(!drag||ev?.pointerId!=null&&drag.pointer!==ev.pointerId)return;
   const d=drag;abort.abort();cancelAnimationFrame(raf);raf=0;drag=null;
   if(adding){
    if(ev?.type==='pointerup'){
     // The final pointer can move without a separate move event.
     if(Math.hypot(ev.clientX-d.originX,ev.clientY-d.originY)>=3)d.moved=true;
     if(d.moved){
      const hit=nearest(ev.clientX,ev.clientY,false),pieces=hit?fromPoints(d.start,hit.end,false):d.pieces;
      if(pieces.length){
       const reverse=d.start.compareBoundaryPoints(Range.START_TO_START,hit?.end||d.start)>0;
       // Do not turn a stale selection into an apparently valid partial operation.
       if(hasSelection()&&!allParts()){status('Выделение устарело. Снимите его и выделите текст заново.',true);}
       else{state.groups=sd02MergeGroups(state.groups,pieces);state.ordinary=false;state.reverse=reverse;anchorLast(pieces,reverse);}
      }
     }else{
      const map=sd02TextMap(origin),offset=sd02Offset(origin,d.start.startContainer,d.start.startOffset,'start',map),id=idOf(origin);
      const group=state.groups.findIndex(g=>g.some(p=>p.id===id&&p.start<=offset&&offset<p.end));
      if(group>=0){state.groups.splice(group,1);const left=state.groups.at(-1);state.last=left?.filter(p=>!p.title).at(-1)||null;}
     }
    }
    if(count()===1&&state.groups[0].length===1&&!state.groups[0][0].title)state.ordinary=true;
    if(hasSelection())restore({focus:ev?.type==='pointerup'});else{body.classList.remove('ms-cross');paint();notify();}
    if(cancel){suppressClick=false;}return;
   }
   if(span){
    if(cancel){span=null;body.classList.remove('ms-cross');clearNative();paint();notify();return;}
    showSpan();const pieces=fromPoints(span.first,span.last,true);
    if(pieces.some(p=>!p.title)){
     state.groups=[pieces];state.ordinary=true;state.reverse=span.reverse;anchorLast(pieces,span.reverse);
     const items=allParts(),first=span.reverse?items?.filter(p=>!p.title).at(-1):items?.find(p=>!p.title);
     if(first)remember(first.el);if(items)updateActive(items,state.reverse);
    }
    paint();notify();return;
   }
   if(!cancel){rememberNative();captureNative();}notify();
  }
  document.addEventListener('pointermove',ev=>{
   if(!drag||drag.pointer!==ev.pointerId)return;
   drag.x=ev.clientX;drag.y=ev.clientY;drag.moved||=Math.hypot(drag.x-drag.originX,drag.y-drag.originY)>=3;
   if(adding)ev.preventDefault();extend();if(!raf)raf=requestAnimationFrame(pan);
  },opts);
  body.addEventListener('dragstart',ev=>{ev.preventDefault();ev.stopPropagation();},opts);
  scroll.addEventListener('scroll',extend,opts);
  document.addEventListener('selectstart',ev=>{if(adding||span)ev.preventDefault();},opts);
  document.addEventListener('mousemove',ev=>{if(adding||span)ev.preventDefault();},opts);
  document.addEventListener('pointerup',ev=>stop(ev),opts);
  document.addEventListener('pointercancel',ev=>stop(ev,true),opts);
  window.addEventListener('blur',ev=>stop(ev,true),{signal:abort.signal});
 }
 body.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  suppressClick=false;
  ctrlHeld=e.ctrlKey||e.metaKey;
  const target=e.target.closest(selector),adding=ctrlHeld&&!e.shiftKey&&e.pointerType!=='touch';
  if(adding&&selectedText(target)){startGesture(e,true,target);return;}
  if(adding&&!target&&!e.target.closest('button,input,textarea,select,summary,[contenteditable=true]')){
   // Ctrl in the blank paper or between blocks must not add an object/caret.
   e.preventDefault();e.stopPropagation();suppressClick=true;notify();return;
  }
  if(adding&&target&&!selectedText(target)){if(hasSelection())clear({caret:false});return;}
  if(hasSelection()||span){
   if(span||locked())clearNative();
   state.groups=[];state.last=null;state.ordinary=false;span=null;body.classList.remove('ms-cross');paint();
  }
  if(!target||e.detail>1||e.shiftKey||e.pointerType==='touch'){notify();return;}
  startGesture(e,false,target);
 },{capture:true,signal});
 body.addEventListener('click',e=>{
  if(suppressClick&&e.detail){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();return;}
  if(span&&e.detail){e.preventDefault();e.stopPropagation();showSpan();}
 },{capture:true,signal});
 function editingTarget(target){
  if(target===body||!!target?.closest?.('[data-ms-text]')&&body.contains(target))return true;
  // Chromium dispatches native copy/cut at the anchor node (which can be a
  // section title) even when a read-only cross-host selection focuses the body.
  // This is NOT a focused plaintext title; do not allow native copying of
  // intervening timing fields, labels or controls.
  return Boolean(span&&document.activeElement===body&&target?.closest?.('[data-block=title]')&&body.contains(target));
 }
 function locked(){const all=allParts();return hasSelection()&&(count()>1||!state.ordinary||!all||all.length>1);}
 function protect(e){e.preventDefault();e.stopPropagation();status('Для ввода, вставки и удаления оставьте одно выделение.',true);}
 function keySelectAll(e,el){
  const list=fields(),sel=getSelection();if(!list.length)return;
  if(materialSession.doc.type!=='script'&&!locked()&&!span&&el&&sel.toString().trim()!==el.innerText.trim())return;
  e.preventDefault();const first=edge(list[0],false),last=edge(list.at(-1),true),pieces=fromPoints(first,last,true);
  if(!pieces.some(p=>!p.title))return;
  state.groups=[pieces];state.ordinary=true;state.reverse=false;anchorLast(pieces,false);restore({focus:true});
 }
 body.addEventListener('keydown',e=>{
  const el=e.target.closest(selector),modifier=e.ctrlKey||e.metaKey;
  if(e.defaultPrevented)return;
  // Keep the historical script-wide Ctrl+A from section titles; all other
  // editing/navigation in title, timecode and metadata fields stays native.
  if(el&&!selectedText(el)&&modifier&&e.code==='KeyA'&&materialSession.doc.type==='script'){keySelectAll(e,el);return;}
  if(!editingTarget(e.target))return;
  if(modifier&&e.code==='KeyA'){keySelectAll(e,el);return;}
  if(modifier&&!e.altKey&&hasSelection()&&['KeyB','KeyI','KeyU'].includes(e.code)){
   e.preventDefault();e.stopPropagation();body.sd02Format?.(({KeyB:'weight',KeyI:'slant',KeyU:'decoration'})[e.code],'toggle');return;
  }
  if(modifier&&!e.altKey&&hasSelection()&&e.target===body&&['KeyZ','KeyY'].includes(e.code)){
   e.preventDefault();e.stopPropagation();materialHistory(e.code==='KeyY'||e.shiftKey?'redo':'undo');return;
  }
  if(e.key==='Escape'&&hasSelection()){
   e.preventDefault();e.stopPropagation();clear();return;
  }
  if(locked()){
   if((modifier&&['KeyV','KeyX'].includes(e.code))||['Backspace','Delete','Enter'].includes(e.key)||!modifier&&!e.altKey&&e.key.length===1){protect(e);return;}
   if(state.ordinary&&!modifier&&['ArrowLeft','ArrowRight','Tab'].includes(e.key)){clear();return;}
  }
 },{capture:true,signal});
 for(const type of ['beforeinput','paste','cut','drop'])body.addEventListener(type,e=>{
  if(!editingTarget(e.target)||!locked())return;
  // Never block a passive history request or copy; all mutations need single range.
  protect(e);
 },{capture:true,signal});
 body.addEventListener('copy',e=>{
  if(!editingTarget(e.target)||!hasSelection()||!locked())return;
  const all=allParts();if(!all){e.preventDefault();status('Выделение устарело. Снимите его и выделите текст заново.',true);return;}
  const segments=all.filter(p=>state.ordinary||!p.title).map(({range})=>{
   const tmp=document.createElement('div');tmp.append(range.cloneContents());
   for(const atom of tmp.querySelectorAll('[data-qw-live-value]'))atom.replaceWith(atom.dataset.qwLiveValue);
   if(state.ordinary){
    for(const node of tmp.querySelectorAll('p,li,h3,h4,h5,h6,br'))node.after('\n');
    return tmp.textContent.trimEnd();
   }
   // Only add structural breaks BETWEEN selected paragraphs/list items. Preserve
   // actual spaces and BRs at a fragment's trailing edge rather than trimEnd().
   let value='',pendingBreak=false;
   const append=text=>{if(!text)return;if(pendingBreak&&value&&!value.endsWith('\n'))value+='\n';pendingBreak=false;value+=text;};
   const walk=node=>{
    if(node.nodeType===3){append(node.data);return;}
    if(node.nodeType!==1)return;
    if(node.tagName==='BR'){pendingBreak=false;value+='\n';return;}
    const block=node.matches('p,li,h1,h2,h3,h4,h5,h6,blockquote,pre,td,th');
    if(block&&value)pendingBreak=true;
    for(const child of node.childNodes)walk(child);
    if(block)pendingBreak=true;
   };
   walk(tmp);return value;
  });
  e.preventDefault();e.stopPropagation();e.clipboardData?.setData('text/plain',segments.join(state.ordinary?'\n':'\n\n'));
 },{capture:true,signal});
 // A native one-range replacement is permissible. Its input event invalidates
 // the old offsets but leaves the resulting caret in place, rather than locking
 // the next keystroke behind stale selection state.
 body.addEventListener('input',e=>{
  if(!state.ordinary||count()!==1||!e.target.closest('[data-ms-text]'))return;
  state.groups=[];state.last=null;state.ordinary=false;span=null;body.classList.remove('ms-cross');paint();notify();
 },{capture:true,signal});
 // Selectionchange also captures Shift+keyboard selections and native word/line
 // selections. Do not lose a range simply because a toolbar input has focus.
 document.addEventListener('selectionchange',()=>{
  if(restoring||drag||!validContext()||!editingTarget(document.activeElement)||locked())return;
  captureNative();
 },{signal});
 for(const type of ['keydown','keyup'])document.addEventListener(type,e=>{
  const next=e.ctrlKey||e.metaKey;if(next===ctrlHeld)return;ctrlHeld=next;notify();
 },{capture:true,signal});
 window.addEventListener('blur',()=>{if(ctrlHeld){ctrlHeld=false;notify();}},{signal});
 // An explicit switch to a different content surface is not a selection edit.
 const plainFields='[data-ms=title],[data-ms=subject],[data-ms=grade],[data-ms=topic],[data-ms=tags],.ms-timing input,[data-block=title]';
 root?.addEventListener('pointerdown',e=>{
  if(!body.contains(e.target)&&e.target.closest('[data-ms=to-catalog],[data-ms=read],[data-ms=new],[data-ms=open],'+plainFields)){
   if(hasSelection())clear({caret:false});
  }else if(e.target.closest(plainFields)&&hasSelection()&&!drag)clear({caret:false});
 },{capture:true,signal});
 root?.addEventListener('focusin',e=>{
  if(e.target.matches(plainFields)&&hasSelection()&&!drag&&!restoring)clear({caret:false,native:false});
 },{capture:true,signal});
 function visibleRects(range){
  const box=scroll.getBoundingClientRect();
  return [...range.getClientRects()].filter(r=>r.width>0&&r.height>0&&r.right>box.left&&r.left<box.right&&r.bottom>box.top&&r.top<box.bottom)
   .map(r=>new DOMRect(Math.max(r.left,box.left),Math.max(r.top,box.top),Math.min(r.right,box.right)-Math.max(r.left,box.left),Math.min(r.bottom,box.bottom)-Math.max(r.top,box.top)));
 }
 function rects(){return (parts()||[]).flatMap(p=>visibleRects(p.range));}
 function lastRect(){
  const all=parts()||[],p=all.find(p=>state.last&&p.id===state.last.id&&p.start<=state.last.start&&p.end>=state.last.end);
  const preferred=p&&visibleRects(sd02Range(p.el,Math.max(p.start,state.last.start),Math.min(p.end,state.last.end)));
  return (state.reverse?preferred?.[0]:preferred?.at(-1))||rects().at(-1)||null;
 }
 const controller={
  get:()=>sortedPieces(false),parts,resolve:parts,hasSelection,clear,restore,refresh:restore,focus:()=>restore({focus:true}),
  get count(){return count();},get dragging(){return !!drag;},get ctrlHeld(){return ctrlHeld;},get multi(){return locked();},
  rects,lastRect,subscribe(fn){subscribers.add(fn);return()=>subscribers.delete(fn);},
  destroy(){
   life.abort();drag?.abort.abort();cancelAnimationFrame(raf);cancelAnimationFrame(frame);observer.disconnect();subscribers.clear();
   if(sd02ActiveSelection===controller){CSS?.highlights?.delete('sd02-selection');sd02ActiveSelection=null;}
  }
 };
 body.sd02Selection=controller;sd02ActiveSelection=controller;
 // Body sections may be replaced after history, revision or panel changes. Resolve
 // from logical witnesses on the new nodes, never keep stale DOM endpoints.
 const observer=new MutationObserver(records=>{
  if(!validContext()){controller.destroy();return;}
  if(!hasSelection()||drag||frame||!records.some(r=>body.contains(r.target)))return;
  frame=requestAnimationFrame(()=>{frame=0;if(hasSelection()&&!drag){paint();notify();}});
 });
 if(root)observer.observe(root,{childList:true,subtree:true,characterData:true});
 if(hasSelection())restore();
 return controller;
}
