// One DOM selection across separate editing hosts. Local edits keep their native
// caret, IME and clipboard behaviour. Never serialize the intervening controls.
function materialSelection(body,remember){
 const selector='[data-ms-text],[data-block=title]',scroll=body.closest('.ms-scroll');
 let drag=null,span=null,raf=0;
 const fields=()=>[...body.querySelectorAll(selector)].filter(el=>el.getClientRects().length);
 function edge(el,end){
  const r=document.createRange();r.selectNodeContents(el);r.collapse(!end);return r;
 }
 function point(el,x,y){
  const b=el.getBoundingClientRect();
  if(y<b.top)return edge(el,false);
  if(y>b.bottom)return edge(el,true);
  const r=document.caretRangeFromPoint(Math.max(b.left+1,Math.min(x,b.right-1)),y);
  return r&&el.contains(r.startContainer)?r:edge(el,x>b.left+b.width/2);
 }
 function show(){
  body.classList.add('ms-cross');body.tabIndex=-1;body.focus({preventScroll:true});
  const {first,last,reverse}=span,a=reverse?last:first,b=reverse?first:last;
  getSelection().setBaseAndExtent(a.startContainer,a.startOffset,b.startContainer,b.startOffset);
 }
 function slices(){
  if(!span||!body.contains(span.first.startContainer)||!body.contains(span.last.startContainer))return [];
  const {first,last}=span;
  const r=first.cloneRange();r.setEnd(last.startContainer,last.startOffset);
  return fields().filter(el=>r.intersectsNode(el)).map(el=>{
   const range=document.createRange();range.selectNodeContents(el);
   if(el.contains(first.startContainer))range.setStart(first.startContainer,first.startOffset);
   if(el.contains(last.startContainer))range.setEnd(last.startContainer,last.startOffset);
   return {el,range};
  });
 }
 function finish(){
  const items=slices().filter(({el})=>el.matches('[data-ms-text]'));
  if(items.length)remember((span.reverse?items.at(-1):items[0]).el);
  for(const key of ['bullet','numbered'])materialControl(key).disabled=true;
  materialMarkSection((span.reverse?span.last:span.first).startContainer.parentElement?.closest('[data-section]')?.dataset.section);
 }
 function extend(){
  if(!drag||!body.isConnected)return;
  const {origin,x,y,start}=drag,b=scroll.getBoundingClientRect(),cy=Math.max(b.top+1,Math.min(y,b.bottom-1));
  const el=fields().reduce((best,node)=>{
   const box=node.getBoundingClientRect(),distance=Math.max(0,box.top-cy,cy-box.bottom);
   return distance<best.distance?{node,distance}:best;
  },{node:origin,distance:Infinity}).node;
  if(origin===el&&!span)return;
  const end=point(el,x,cy),reverse=start.compareBoundaryPoints(Range.START_TO_START,end)>0;
  span={first:reverse?end:start,last:reverse?start:end,reverse};show();
  if(origin===el){span=null;body.classList.remove('ms-cross');origin.focus({preventScroll:true});getSelection().setBaseAndExtent(start.startContainer,start.startOffset,end.startContainer,end.startOffset);}
 }
 function pan(){
  if(!drag||!body.isConnected)return;
  const box=scroll.getBoundingClientRect(),y=drag.y;
  if(y>box.bottom-8||y<box.top+8)scroll.scrollTop+=y>box.bottom-8?12:-12;
  raf=requestAnimationFrame(pan);
 }
 body.addEventListener('pointerdown',e=>{
  if(span)getSelection().removeAllRanges();
  body.classList.remove('ms-cross');
  span=null;const origin=e.target.closest(selector);
  if(!origin||e.button!==0||e.detail>1||e.shiftKey||e.pointerType==='touch')return;
  const x=e.clientX,y=e.clientY;
  drag={origin,x,y,start:point(origin,x,y)};
  const abort=new AbortController(),opts={signal:abort.signal,capture:true};
  const stop=()=>{abort.abort();cancelAnimationFrame(raf);drag=null;if(span){show();finish()}};
  document.addEventListener('pointermove',ev=>{
   drag.x=ev.clientX;drag.y=ev.clientY;extend();
   if(!raf)raf=requestAnimationFrame(pan);
  },opts);
  body.addEventListener('dragstart',e=>{e.preventDefault();e.stopPropagation()},opts);
  scroll.addEventListener('scroll',extend,opts);
  document.addEventListener('selectstart',ev=>{if(span)ev.preventDefault()},opts);
  document.addEventListener('mousemove',ev=>{if(span)ev.preventDefault()},opts);
  for(const name of ['pointerup','pointercancel'])document.addEventListener(name,stop,opts);
  window.addEventListener('blur',stop,{signal:abort.signal});
 },true);
 body.addEventListener('click',e=>{if(span&&e.detail){e.preventDefault();e.stopPropagation();show()}},true);
 body.addEventListener('keydown',e=>{
  const el=e.target.closest(selector);if(!el&&!span)return;
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyA'){
   const list=fields(),sel=getSelection();
   if(materialSession.doc.type!=='script'&&!span&&sel.toString().trim()!==el.innerText.trim())return;
   e.preventDefault();span={first:edge(list[0],false),last:edge(list.at(-1),true),reverse:false};show();finish();
  }else if(span&&!e.ctrlKey&&!e.metaKey&&['Escape','ArrowLeft','ArrowRight','Tab'].includes(e.key)){
   const caret=e.key==='ArrowRight'?span.last:span.first;span=null;body.classList.remove('ms-cross');
   fields().find(node=>node.contains(caret.startContainer))?.focus({preventScroll:true});
   getSelection().collapse(caret.startContainer,caret.startOffset);
  }
 },true);
 body.addEventListener('copy',e=>{
  if(!span||e.target!==body&&!e.target.closest(selector))return;
  const parts=slices();if(!parts.length)return;
  const text=parts.map(({range})=>{
   const tmp=document.createElement('div');tmp.append(range.cloneContents());
   for(const atom of tmp.querySelectorAll('[data-qw-live-value]'))atom.replaceWith(atom.dataset.qwLiveValue);
   for(const node of tmp.querySelectorAll('p,li,h3,h4,h5,h6,br'))node.after('\n');
   return tmp.textContent.trimEnd();
  }).join('\n');
  e.preventDefault();e.clipboardData.setData('text/plain',text);
 });
 return (key,value)=>{
  const parts=slices();if(!parts.length)return false;
  for(const {el,range} of parts){
   if(!el.matches('[data-ms-text]')||range.collapsed)continue;
   if(QW_PARAGRAPH_STYLES.has(key))qwLiveParagraphStyle(el,range,key,value);
   else qwLiveTextSelection(el,range,key,value);
   materialObjectLocation(el.dataset.msText).item.source=qwLiveSource(el);
  }
  span.first=parts[0].range.cloneRange();span.first.collapse(true);
  span.last=parts.at(-1).range.cloneRange();span.last.collapse(false);
  show();finish();materialChanged();return true;
 };
}
