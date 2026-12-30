// SD02: format a validated set on detached copies, then publish exactly once.
// This is Studio-only. Writer, Bank and the portable source grammar stay unchanged.
const SD02_CHAR_STYLES=new Set(['font','size','color','highlight','weight','slant','decoration']);
const sd02InlineFormatNode=node=>node?.nodeType===1&&!node.matches('[data-qw-live-atom],[contenteditable=false]')&&node.matches('b,strong,i,em,u,s,strike,del,code,sub,sup,span[data-qw-text-style],span[data-sd02-decoration-run]');

// A CSS text-decoration line is painted by its originating element, not
// inherited like color. An explicit local "none" cannot cancel an ancestral
// underline via CSS alone. Activate this projection ONLY when an explicit
// descendant declaration removes an ancestor line. Keep the author's source
// and default/block style unchanged; repeat the runtime projection in editor,
// reading and print. Runtime runs carry no inline style or source tokens.
const SD02_DECORATION_CSS='[data-sd02-decoration-origin]{text-decoration-line:none!important}'+
 '[data-sd02-decoration-run="underline"]{text-decoration-line:underline!important}'+
 '[data-sd02-decoration-run="line-through"]{text-decoration-line:line-through!important}'+
 '[data-sd02-decoration-run="underline-line-through"]{text-decoration-line:underline line-through!important}';
function sd02DecorationBits(value){return (value?.includes('underline')?1:0)|(value?.includes('line-through')?2:0);}
function sd02DecorationOwn(node){
 const explicit=node?.dataset?.qwTextStyle&&qwReadTextStyle(node.dataset.qwTextStyle)?.decoration;
 if(explicit!==undefined&&explicit!==false&&explicit!==null&&explicit!=='')return {bits:sd02DecorationBits(explicit),explicit:true};
 return {bits:(node?.matches?.('u')?1:0)|(node?.matches?.('s,strike,del')?2:0),explicit:false};
}
function sd02ProjectMaterialDecoration(surface){
 // Save untouched source-block witnesses before changing view-only wrappers.
 const known=new Map([...surface.children].flatMap(node=>{
  const entry=surface.qwSourceBlocks?.get(node);return entry?.html===node.outerHTML?[[node,entry.source]]:[];
 }));
 let changed=surface.hasAttribute('data-sd02-decoration-origin')||Boolean(surface.querySelector('[data-sd02-decoration-origin],[data-sd02-decoration-run]'));
 for(const element of [...surface.querySelectorAll('span[data-sd02-decoration-view]')].reverse())element.replaceWith(...element.childNodes);
 for(const element of [surface,...surface.querySelectorAll('[data-sd02-decoration-origin],[data-sd02-decoration-run]')]){
  element.removeAttribute('data-sd02-decoration-origin');element.removeAttribute('data-sd02-decoration-run');
 }
 const candidates=new Set();
 for(const child of surface.querySelectorAll('[data-qw-text-style]')){
  const own=sd02DecorationOwn(child);if(!own.explicit)continue;
  let outer=null;
  for(let n=child.parentElement;n&&surface.contains(n);n=n.parentElement){
   if(sd02DecorationOwn(n).bits&~own.bits)outer=n;
   if(n===surface)break;
  }
  if(outer)candidates.add(outer);
 }
 const roots=[...candidates].filter(root=>![...candidates].some(other=>other!==root&&other.contains(root)));
 for(const root of roots){
  changed=true;
  // Any decorating origin above a projected root is still painted natively;
  // only paint missing local bits here. If a local override removed an outer
  // origin, that origin itself would already be the projection root.
  let outerBits=0;for(let n=root.parentElement;n&&surface.contains(n);n=n.parentElement){outerBits|=sd02DecorationOwn(n).bits;if(n===surface)break;}
  const mark=(node,bits)=>{if(bits)node.dataset.sd02DecorationRun=sd02FormatDecoration(Boolean(bits&1),Boolean(bits&2));};
  function walk(node,inherited){
   if(node.nodeType===3){
    const bits=inherited&~outerBits;if(!bits||!node.length)return;
    const run=document.createElement('span');run.dataset.sd02DecorationView='';mark(run,bits);node.replaceWith(run);run.append(node);return;
   }
   if(node.nodeType!==1)return;
   const own=sd02DecorationOwn(node),bits=own.explicit?own.bits:inherited|own.bits;
   if(own.bits)node.dataset.sd02DecorationOrigin='';
   if(node!==surface&&node.matches('math,.qw-formula-error,.qw-inline-blank,[data-qw-eq-size],[data-qw-live-atom],[contenteditable=false]')){mark(node,bits&~outerBits);return;}
   for(const child of [...node.childNodes])walk(child,bits);
  }
  walk(root,outerBits);
 }
 if(changed)for(const [node,source] of known)if(node.parentElement===surface)surface.qwSourceBlocks?.set(node,{source,html:node.outerHTML});
 return changed;
}
function sd02RefreshMaterialDecoration(surface){
 const active=surface.hasAttribute('data-sd02-decoration-origin')||surface.querySelector('[data-sd02-decoration-origin],[data-sd02-decoration-run],span[data-qw-text-style*="decoration="]');
 if(!active)return false;
 const native=qwLiveRange(surface),offsets=native&&sd02Offsets(surface,native),sel=getSelection();
 if(!sd02ProjectMaterialDecoration(surface))return false;
 if(offsets&&document.activeElement===surface){const range=sd02Range(surface,...offsets);if(range){sel.removeAllRanges();sel.addRange(range);}}
 return true;
}
function sd02MaterialStaticDecoration(html,item){
 if(!item.source.includes('decoration='))return html;
 const template=document.createElement('template');template.innerHTML=html;const surface=template.content.firstElementChild;
 if(!surface)return html;
 if(item.style)surface.dataset.qwTextStyle=qwStyleSource(item.style);
 return sd02ProjectMaterialDecoration(surface)?surface.outerHTML:html;
}

function sd02FormatTextParts(surface,range){
 const walker=document.createTreeWalker(surface,NodeFilter.SHOW_TEXT),result=[];
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(node.parentElement.closest('[data-qw-live-atom],[contenteditable=false]')||!range.intersectsNode(node))continue;
  const start=node===range.startContainer?range.startOffset:0,end=node===range.endContainer?range.endOffset:node.length;
  if(end>start)result.push({node,start,end});
 }
 return result;
}
function sd02FormatAppearance(parts){
 const styles=[];
 for(const {el,range} of parts||[])for(const {node} of sd02FormatTextParts(el,range))styles.push(qwReadAppearance(node.parentElement,el));
 if(!styles.length)return {};
 const result={...styles[0]};
 for(const key of Object.keys(result))if(styles.some(style=>style[key]!==result[key]))delete result[key];
 return result;
}
function sd02FormatDecoration(underline,strike){return underline?(strike?'underline-line-through':'underline'):(strike?'line-through':'none');}
function sd02FormatToggle(key,appearance){
 if(key==='weight')return appearance.weight==='bold'?'normal':'bold';
 if(key==='slant')return appearance.slant==='italic'?'normal':'italic';
 if(key==='decoration')return appearance.underline===true?'none':'underline';
 throw Error('Неизвестная команда оформления текста');
}
// Formatting wrappers above a leaf may have unrelated font/color and semantic
// markers (code, exponent, subscript). Split their siblings out without rewriting
// them, and consolidate only the selected branch. This also lets a selection
// remove an old Markdown <u>/<strong>, instead of covering it with a new span.
function sd02FormatInlineContext(node){
 const chain=[];
 for(let p=node.parentElement;sd02InlineFormatNode(p);p=p.parentElement)chain.unshift(p);
 const style={version:1};let underline=false,strike=false,decoration=false;
 for(const p of chain){
  if(p.matches('strong,b'))style.weight='bold';
  if(p.matches('em,i'))style.slant='italic';
  if(p.matches('u'))underline=decoration=true;
  if(p.matches('s,strike,del'))strike=decoration=true;
  const authored=p.dataset.qwTextStyle&&qwReadTextStyle(p.dataset.qwTextStyle);
  if(authored){
   Object.assign(style,authored);
   if(authored.decoration!==undefined){decoration=true;underline||=authored.decoration.includes('underline');strike||=authored.decoration.includes('line-through');}
  }
 }
 if(decoration)style.decoration=sd02FormatDecoration(underline,strike);
 return {chain,style,semantics:chain.filter(p=>p.matches('code,sup,sub'))};
}
function sd02FormatIsolate(node,chain){
 let branch=node;
 for(const parent of [...chain].reverse()){
  const before=parent.cloneNode(false),after=parent.cloneNode(false);
  while(parent.firstChild!==branch)before.append(parent.firstChild);
  while(branch.nextSibling)after.append(branch.nextSibling);
  if(before.hasChildNodes())parent.before(before);
  if(after.hasChildNodes())parent.after(after);
  branch=parent;
 }
 return branch;
}
function sd02FormatLeaf(node,start,end,key,value,appearance){
 const {style}=sd02FormatInlineContext(node);
 // No content/date/history mutation for an already-effective explicit command.
 // Clear has meaning only for authored inline character presentation.
 if(key==='clear'&&!Object.keys(style).some(k=>SD02_CHAR_STYLES.has(k)))return false;
 let next=value;
 if(key==='decoration'){
  const underline=value.includes('underline');
  // The underline command must preserve the independent strike-through bit.
  next=sd02FormatDecoration(underline,appearance.strike===true);
 }
 if(key!=='clear'&&appearance[key]===next)return false;
 if(end<node.length)node.splitText(end);
 const text=start?node.splitText(start):node;
 const context=sd02FormatInlineContext(text),branch=sd02FormatIsolate(text,context.chain),format={...context.style};
 if(key==='clear')for(const prop of SD02_CHAR_STYLES)delete format[prop];
 else format[key]=next;
 let replacement=document.createTextNode(text.data);
 for(const semantic of [...context.semantics].reverse()){
  const wrapper=semantic.cloneNode(false);wrapper.removeAttribute('style');wrapper.removeAttribute('data-qw-text-style');wrapper.append(replacement);replacement=wrapper;
 }
 if(Object.keys(format).length>1){
  const span=document.createElement('span');qwLiveApplyStyle(span,qwTextStyle(format));span.append(replacement);replacement=span;
 }
 branch.replaceWith(replacement);
 return true;
}
function sd02FormatClone(surface){
 const clone=surface.cloneNode(true),original=[...surface.children],copy=[...clone.children];
 // Preserve the serializer's exact untouched source witnesses by transferring
 // known top-level block records to the corresponding cloned nodes.
 clone.qwSourceBlocks=new WeakMap();
 for(const [index,element] of original.entries()){
  const known=surface.qwSourceBlocks?.get(element);
  if(known&&copy[index])clone.qwSourceBlocks.set(copy[index],known);
 }
 return clone;
}
// qwLiveInline also emits legacy Markdown for CSS font-weight/decoration.
// A portable explicit span already owns those properties; serializing both
// introduces nested <strong> and can change 700 to 900. On modified detached
// blocks only, suppress that duplicate *serialization* (never rendered CSS).
function sd02FormatSource(clone){
 for(const top of [...clone.children]){
  const known=clone.qwSourceBlocks?.get(top);if(known?.html===top.outerHTML)continue;
  for(const node of top.querySelectorAll('span[data-qw-text-style]')){
   const style=qwReadTextStyle(node.dataset.qwTextStyle);if(!style)continue;
   if(style.weight!==undefined)node.style.removeProperty('font-weight');
   if(style.slant!==undefined)node.style.removeProperty('font-style');
   if(style.decoration!==undefined)node.style.removeProperty('text-decoration-line');
   if(!node.getAttribute('style'))node.style.setProperty('--sd02-source-format','1');
  }
 }
 return qwLiveSource(clone);
}
function sd02FormatShape(surface){
 // Structural/atomic witness (text and logical offsets separately checked by
 // sd02TextMap). No style-bearing inline wrapper enters this witness.
 const structural='p,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,table,tr,td,th,pre,hr,.qw-format-block,.qw-callout,[data-qw-live-atom]';
 return [...surface.querySelectorAll(structural)].filter(el=>!el.parentElement.closest('[data-qw-live-atom]')).map(el=>el.hasAttribute('data-qw-live-atom')?[
  'atom',el.dataset.qwLiveAtom,el.dataset.qwLiveValue,el.dataset.qwEqSize||null,el.dataset.qwEqMode||null,el.dataset.qwFont||null
 ]:[el.tagName,el.classList.contains('qw-format-block')?'format-block':el.dataset.qwCallout||'']);
}
function sd02FormatPlan(parts,key,value){
 if(!parts?.length)throw Error('Выделение изменилось. Выберите текст повторно.');
 const s=materialSession,doc=s.doc,groups=new Map();
 if(!doc||doc.type==='handwriting')throw Error('Выделение относится к другому материалу.');
 if(key==='clear')value=null;
 else if(key==='weight'||key==='slant'||key==='decoration'){
  if(value===undefined||value==='toggle')value=sd02FormatToggle(key,sd02FormatAppearance(parts));
  qwTextStyle({version:1,[key]:value});
 }else qwTextStyle({version:1,[key]:value});
 for(const part of parts){
  const {el,range,id,start,end}=part,loc=materialObjectLocation(id);
  if(!el?.isConnected||!loc||!['text','quote','note'].includes(loc.item.kind)||range.collapsed||el.dataset.msText!==id||loc.block.collapsed||loc.item.kind==='note'&&s.hideNotes)
   throw Error('Выделение устарело. Оформление не изменено.');
  const [a,b]=sd02Offsets(el,range);
  if(a!==start||b!==end||start>=end)throw Error('Границы выделения изменились. Оформление не изменено.');
  let group=groups.get(id);
  if(!group){
   const clone=sd02FormatClone(el),witness=sd02TextMap(el).witness,modelView=el.cloneNode(false);
   qwLiveMount(modelView,loc.item.source);
   if(sd02TextMap(modelView).witness!==witness)throw Error('Текст материала изменился. Оформление не применено.');
   if(sd02TextMap(clone).witness!==witness)throw Error('Не удалось проверить точность выделения.');
   group={el,clone,witness,loc,parts:[],shape:JSON.stringify(sd02FormatShape(el))};groups.set(id,group);
  }else if(group.el!==el)throw Error('Выделение относится к устаревшему тексту.');
  group.parts.push(part);
 }
 const edits=new Map();
 for(const [id,group] of groups){
  const {clone,el,witness,loc}=group;
  // Validate every host and map every interval before touching even the clones.
  const plans=[];
  for(const part of group.parts){
   const copyRange=sd02Range(clone,part.start,part.end);
   if(!copyRange||copyRange.collapsed)throw Error('Не удалось восстановить границы текста.');
   if(QW_PARAGRAPH_STYLES.has(key)){plans.push({range:copyRange});continue;}
   const actual=sd02FormatTextParts(el,part.range),copies=sd02FormatTextParts(clone,copyRange);
   if(actual.length!==copies.length)throw Error('Невозможно сопоставить выделенный текст.');
   for(const [i,segment] of copies.entries()){
    const from=actual[i];
    if(from.node.data!==segment.node.data||from.start!==segment.start||from.end!==segment.end)throw Error('Фрагмент текста изменился.');
    plans.push({...segment,appearance:qwReadAppearance(from.node.parentElement,el)});
   }
  }
  if(QW_PARAGRAPH_STYLES.has(key))for(const plan of plans)qwLiveParagraphStyle(clone,plan.range,key,value);
  else{
   // Same original text node can contain multiple selected pieces. Apply from
   // the highest offset down, with no possible drift of lower offsets.
   const perNode=new Map();
   for(const plan of plans){if(!perNode.has(plan.node))perNode.set(plan.node,[]);perNode.get(plan.node).push(plan);}
   for(const [node,intervals] of perNode){
    intervals.sort((a,b)=>b.start-a.start);
    for(const plan of intervals)sd02FormatLeaf(node,plan.start,plan.end,key,value,plan.appearance);
   }
  }
  const source=sd02FormatSource(clone);
  if(source===loc.item.source)continue;
  // Portable source, not a transient DOM, is the committed truth. Confirm its
  // fresh render has exactly the same document content/atoms/structure.
  const roundtrip=el.cloneNode(false);qwLiveMount(roundtrip,source);
  if(sd02TextMap(roundtrip).witness!==witness||JSON.stringify(sd02FormatShape(roundtrip))!==group.shape&&!QW_PARAGRAPH_STYLES.has(key))
   throw Error('Оформление не применено: проверка сохранности текста не пройдена.');
  edits.set(id,{...loc.item,source});
 }
 if(s.doc!==doc)throw Error('Материал изменился. Оформление не применено.');
 return doc.blocks.filter(block=>block.items.some(i=>edits.has(i.id))).map(block=>({...block,items:block.items.map(i=>edits.get(i.id)||i)}));
}

function materialFormatRanges(body,parts,key,value){
 const s=materialSession;
 try{
  const changes=sd02FormatPlan(parts,key,value);
  if(!changes.length)return true;
  // All ranges, source roundtrips and complete document size/schema check must
  // pass before the only model publication. One history entry, one save job.
  const position=materialPosition();if(position)position.focused=false;
  if(!materialCommitBlocks(changes))return false;
  s.bookmark=null;
  materialChanged();materialDraw(position);body.sd02Selection?.restore();
  return true;
 }catch(error){status(String(error?.message||error),true);return false;}
}