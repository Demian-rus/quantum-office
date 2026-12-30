// Keep a visible document object at its screen coordinate. Its neighbours survive deletion.
const materialPositions=new Map();
function materialPosition(objectId){
 const root=materialRoot(),sc=root?.querySelector('.ms-scroll');if(!sc)return null;
 const top=sc.getBoundingClientRect().top,focus=document.activeElement,text=focus?.closest('[data-ms-text]');
 const nodes=[...sc.querySelectorAll('.ms-section-head:not(:empty),[data-ms-object]')];
 const entries=nodes.map(n=>{
  const r=n.getBoundingClientRect();
  return {id:n.dataset.msObject||n.parentElement.dataset.section,header:!n.dataset.msObject,y:r.top-top,bottom:r.bottom-top};
 });
 const first=entries.findIndex(n=>n.bottom>0);
 const visible=text?.getBoundingClientRect();
 const preferred=objectId||(text&&visible.bottom>top&&visible.top<top+sc.clientHeight&&visible.top>=top-1?text.dataset.msText:null);
 const candidates=entries.slice(Math.max(0,first)).concat(entries.slice(0,Math.max(0,first)).reverse());
 if(preferred){const index=candidates.findIndex(n=>n.id===preferred);if(index>0)candidates.unshift(...candidates.splice(index,1));}
 // If a monologue spans the top edge, anchor the visible text line when panel width changes.
 const firstNode=nodes[first],surface=firstNode?.querySelector('[data-ms-text]');
 let line=null;
 if(surface&&entries[first].y<0){
  const r=surface.getBoundingClientRect(),caret=document.caretRangeFromPoint(r.left+2,top+16);
  if(caret&&surface.contains(caret.startContainer)&&caret.startContainer.nodeType===3){
   const prefix=document.createRange();prefix.selectNodeContents(surface);prefix.setEnd(caret.startContainer,caret.startOffset);
   line={id:surface.dataset.msText,offset:prefix.toString().length,y:caret.getBoundingClientRect().top-top};
  }
 }
 const activeText=text||sc.querySelector('[data-ms-text="'+(materialSession.active||'')+'"]');
 const mark=activeText&&(qwLiveBookmark(activeText)||materialSession.bookmark);
 return {docId:sc.dataset.docId,candidates,line,top:sc.scrollTop,text:activeText?.dataset.msText,mark,
  focused:!!text||!!(activeText&&qwLiveRange(activeText)&&focus?.closest('.ms-tools')),active:materialSession.active,outline:materialControl('outline')?.querySelector('[aria-current=location]')?.dataset.outlineId};
}
function materialRestorePosition(pos){
 const sc=materialRoot()?.querySelector('.ms-scroll');if(!pos||!sc||sc.dataset.docId!==pos.docId)return;
 const text=pos.text&&sc.querySelector('[data-ms-text="'+pos.text+'"]');
 if(text&&materialSession.active===pos.text&&pos.mark&&pos.focused&&document.activeElement!==text){
  qwLiveRestore(text,pos.mark);materialSession.bookmark=qwLiveBookmark(text);
 }
 if(pos.line&&pos.candidates[0]?.id===pos.line.id){
  const surface=sc.querySelector('[data-ms-text="'+pos.line.id+'"]');
  if(surface){
   let offset=pos.line.offset;const walker=document.createTreeWalker(surface,NodeFilter.SHOW_TEXT);
   for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(offset>node.length){offset-=node.length;continue;}
    const range=document.createRange();range.setStart(node,offset);range.collapse(true);
    const r=range.getBoundingClientRect();if(r.height){sc.scrollTop+=r.top-sc.getBoundingClientRect().top-pos.line.y;return;}break;
   }
  }
 }
 for(const entry of pos.candidates){
  const node=sc.querySelector(entry.header?'[data-section="'+entry.id+'"]>.ms-section-head':'[data-ms-object="'+entry.id+'"]');
  if(!node||!node.getClientRects().length)continue;
  sc.scrollTop+=node.getBoundingClientRect().top-sc.getBoundingClientRect().top-entry.y;
  return;
 }
 sc.scrollTop=pos.top;
}
function materialRememberPosition(){
 document.querySelector('.ms-ink-frame')?.studioInk?.capturePlace?.();
 const pos=materialPosition();if(pos)materialPositions.set(pos.docId,pos);
}
