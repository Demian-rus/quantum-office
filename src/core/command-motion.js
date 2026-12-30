/* DI05: install independently in the shell and real Ink UI, never the publication.
 * The semantic button/focus ring never moves. No global document observer, cloned text
 * or listeners on ink samples. Dynamically rendered commands work on first entry. */
(function installQoCommandMotion(doc){
 if(!doc||typeof doc.addEventListener!=='function')return;
 const view=doc.defaultView;
 const desktop=view.matchMedia('(hover: hover) and (pointer: fine)');
 const reduced=view.matchMedia('(prefers-reduced-motion: reduce)');
 const selector='button[data-qo-lift],button[data-qo-command],button.qo-icon-tile,button.qo-work-btn,button.qo-primary,button.btn-primary';
 const never='[role=menu],[role=listbox],[role=tablist],[role=option],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=radio],[role=tab],[role=checkbox],[role=switch],[role=slider],[contenteditable=true],.font-menu,.qw-bank-list,.ms-entry-row,#publication,[data-qo-lift=none]';
 let hot=null;
 function release(){if(hot){hot.removeAttribute('data-qo-mouse-hot');hot=null;}}
 function prime(b){
  if(b.matches(':disabled,[aria-disabled=true],[data-qo-command=mode],[data-qo-command=danger]')||b.closest(never)||b.querySelector('input,select,textarea,button,canvas,iframe,[contenteditable=true]'))return false;
  const role=b.dataset.qoCommand,icon=b.querySelector(':scope > svg,:scope > .qo-work-icon,:scope > .qo-top-icon,:scope > .qo-icon,:scope > .dc-row-symbol');
  const rail=b.closest('.qo-office-toolbar,.ribbon,.qx4-fastbar,#tool-list');
  const standalone=role==='launch'||role==='primary'||role==='tool'||b.matches('.qo-primary,.btn-primary,.qo-icon-tile,.qo-work-btn')||b.hasAttribute('data-qo-lift')||role==='command'&&b.closest('.dc-utils');
  if(!standalone)return false;
  const glyph=b.dataset.qoLift==='glyph'||!!(rail&&icon);
  let count=0;
  for(const node of [...b.childNodes]){
   if(node.nodeType===3&&node.textContent.trim()&&!glyph){
    const s=doc.createElement('span');s.setAttribute('data-qo-moving-ink','');node.replaceWith(s);s.append(node);count++;continue;
   }
   if(node.nodeType!==1||!node.matches('span,svg,b,i,u,s,small,strong,em')||glyph&&node!==icon)continue;
   if(node.hasAttribute('data-qo-moving-ink')){count++;continue;}
   const cs=view.getComputedStyle(node);if(cs.position==='absolute'||cs.position==='fixed'||cs.top!=='auto'&&cs.top!=='0px')continue;
   node.setAttribute('data-qo-moving-ink','');count++;
  }
  if(!count)return false;
  b.setAttribute('data-qo-motion-ready',glyph?'glyph':'surface');
  // Only painted, simple buttons can grow an optical top lip; leave arrows and
  // other custom pseudo-art (and complex positioned triggers) alone.
  if(role==='primary'&&view.getComputedStyle(b, '::before').content==='none'&&view.getComputedStyle(b).position==='static')b.setAttribute('data-qo-painted-face','');
  return true;
 }
 function modality(e){const off=e.pointerType!=='mouse';if(doc.documentElement.hasAttribute('data-qo-static-input')!==off)doc.documentElement.toggleAttribute('data-qo-static-input',off);if(off)release();}
 function enter(e){
  modality(e);
  if(e.pointerType!=='mouse'||e.buttons||!desktop.matches||reduced.matches){release();return;}
  const b=e.target.closest?.(selector);if(!b||b===hot)return;release();if(!prime(b))return;
  // Establish the rest pose before setting the hot pose on a freshly rendered button.
  void b.querySelector('[data-qo-moving-ink]').getBoundingClientRect();
  hot=b;b.setAttribute('data-qo-mouse-hot','');
 }
 doc.addEventListener('pointerover',enter,{passive:true,capture:true});
 doc.addEventListener('pointerout',e=>{if(hot&&(!e.relatedTarget?.nodeType||!hot.contains(e.relatedTarget)))release();},{passive:true,capture:true});
 doc.addEventListener('pointerdown',modality,{passive:true,capture:true});
 doc.addEventListener('pointercancel',release,{passive:true,capture:true});
 view.addEventListener('blur',release);reduced.addEventListener('change',release);desktop.addEventListener('change',release);
})(typeof document==='undefined'?null:document);
