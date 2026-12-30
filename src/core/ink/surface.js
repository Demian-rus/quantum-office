/* Bind an SVG page in millimetres to an in-memory Notebook. */
(() => {
  'use strict';
  const penOwner = new WeakMap();
  function bindSurface(svg, {notebook, pageId, settings, onCommit, onFocus, resources=new Map(), proof=false}) {
    const {Gesture, strokeSVG, hitStroke} = globalThis.QuantumInk;
    const ns = svg.namespaceURI;
    const layer = name => {
      const group = document.createElementNS(ns, 'g');
      group.setAttribute('class', name);
      svg.append(group);
      return group;
    };
    const ink = layer('ink-strokes'), preview = layer('ink-preview');
    const page = () => notebook.model.pages.find(p => p.id === pageId);
    const paper=notebook.paper.studio?QuantumInkPaper.size(page(),notebook.paper):notebook.paper;
    let active = null, frame = 0, lastPen = null;
    const doc=svg.ownerDocument, view=doc.defaultView;
    const owns=e=>active && e.pointerId===active.pointerId && (!e.pointerType || e.pointerType===active.type);
    const editor = !proof && globalThis.QuantumInkShapeSurface?.bind({svg,ink,page,notebook,pageId,appendStroke,settings});
    function appendStroke(stroke) {
      const group = document.createElementNS(ns, 'g');
      group.dataset.stroke = stroke.id;
      if(stroke.tool === 'image'){
        group.append(QuantumInkImageView.create(stroke,resources.get(stroke.resource.key),svg.ownerDocument,paper));
      }else if(stroke.tool === 'shape'){
        group.dataset.shape = stroke.shape;
        group.innerHTML = QuantumInkShapes.svg(stroke);
        const hit = group.firstElementChild.cloneNode();
        hit.removeAttribute('data-ink-shape');
        hit.setAttribute('fill',(stroke.shape==='art'?QuantumInkAppearance.closed(stroke.kind):QuantumInkShapes.closed(stroke.shape))?'transparent':'none');
        hit.setAttribute('stroke','transparent');
        hit.setAttribute('stroke-width',Math.max(3,stroke.widthMm));
        group.append(hit);
      }else group.innerHTML = strokeSVG(stroke);
      ink.append(group);
      return group;
    }
    const pressureValue=(v,curve)=>{const p=Math.min(1,Math.max(0,v));return curve==='flat'?.65:curve==='soft'?Math.sqrt(p):curve==='firm'?p*p:p;};
    function position(event,inverse,curve=active?.pressureCurve) {
      const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
      const raw=event.pressure;
      return {time:event.timeStamp,pressure:event.pointerType==='pen'&&Number.isFinite(raw)&&raw>0?pressureValue(raw,curve):undefined,x:Math.min(paper.width,Math.max(0,p.x)), y:Math.min(paper.height,Math.max(0,p.y))};
    }
    function drawPreview() {
      frame = 0;
      if(active?.cuts)for(const state of active.cuts.values())if(state.dirty){
        state.node.innerHTML=state.pieces.map(s=>strokeSVG(s)).join('');state.dirty=false;
      }
      if (!active?.gesture)return;
      const gesture=active.gesture,style=gesture.style;
      if(gesture.pro||gesture.usePressure){preview.innerHTML=strokeSVG(gesture.finish());return;}
      const path=gesture.preview();
      const tag=path.length===1?'circle':'path';
      let node=preview.firstElementChild;
      if(!node||node.localName!==tag){preview.innerHTML=strokeSVG(style,path);return;}
      if(tag==='path')node.setAttribute('d',path.map(c=>c.join(' ')).join(' '));
      else {node.setAttribute('cx',path[0][1]);node.setAttribute('cy',path[0][2]);}
    }
    const eraserPaths=new WeakMap();
    function shapeHit(stroke,from,to,radius){
      const path=ink.querySelector('[data-stroke="'+stroke.id+'"]')?.firstElementChild;
      if(!path)return false;
      const b=path.getBBox(),pad=radius+stroke.widthMm/2;
      if(Math.max(from.x,to.x)+pad<b.x||Math.min(from.x,to.x)-pad>b.x+b.width||Math.max(from.y,to.y)+pad<b.y||Math.min(from.y,to.y)-pad>b.y+b.height)return false;
      // Use the painted SVG geometry, not the transparent selection target.
      // Sample the swept circular eraser densely enough to cover short pointer jumps.
      const distance=Math.hypot(to.x-from.x,to.y-from.y),steps=Math.max(1,Math.ceil(distance/Math.max(.05,radius/3)));
      const length=path.getTotalLength(),interval=Math.max(.025,Math.min(radius/3,stroke.widthMm/4));
      for(let j=0;j<=steps;j++){
       const p=new DOMPoint(from.x+(to.x-from.x)*j/steps,from.y+(to.y-from.y)*j/steps);
       if(stroke.fill&&path.isPointInFill(p)||path.isPointInStroke(p))return true;
      }
      // Distance to the actual curve with a bounded flattening error.
      let cached=eraserPaths.get(stroke);
      if(!cached||cached.interval>interval){
       const segments=[],n=Math.max(1,Math.ceil(length/interval));let prev=path.getPointAtLength(0),wasPainted=path.isPointInStroke(prev);
       for(let i=1;i<=n;i++){
        const q=path.getPointAtLength(length*i/n),painted=path.isPointInStroke(q);
        // A path may jump between disconnected arrow/shape subpaths. Do not
        // invent a connecting stroke or treat an unpainted dash as solid.
        if(wasPainted&&painted&&Math.hypot(q.x-prev.x,q.y-prev.y)<=2*interval+1e-6)segments.push([prev,q]);
        else if(painted)segments.push([q,q]);
        prev=q;wasPainted=painted;
       }
       cached={interval,segments};eraserPaths.set(stroke,cached);
      }
      return cached.segments.some(([p,q])=>QuantumInkBoard.distanceBetweenSegmentsSquared(from,to,p,q)<=pad*pad);
    }
    function sample(point, modifiers, terminal=false) {
      if (active.editShape) editor.move(point,modifiers);
      else if (active.gesture) {
        active.gesture.move(point, terminal?{shiftKey:modifiers.shiftKey,altKey:modifiers.altKey,terminal:true}:modifiers);
        if (!frame) frame = requestAnimationFrame(drawPreview);
      } else {
        for (const stroke of page().strokes) {
          if(active.hidden.has(stroke.id))continue;
          if(active.cuts&&stroke.tool!=='image'&&stroke.tool!=='shape'){
            let state=active.cuts.get(stroke.id),segments=state?state.pieces:[stroke],pieces=[],changed=false;
            for(const part of segments){
              const next=QuantumInk.clipHandwriting(part,active.last,point,active.radius,active.pressureErase);
              if(next){changed=true;for(const frag of next)pieces.push(frag);}else pieces.push(part);
            }
            if(changed){
              if(!state)active.cuts.set(stroke.id,state={node:ink.querySelector('[data-stroke="'+stroke.id+'"]'),original:stroke});
              state.pieces=pieces;state.dirty=true;if(!frame)frame=requestAnimationFrame(drawPreview);
            }
            continue;
          }
          const hit=stroke.tool==='shape'?active.eraseShapes&&shapeHit(stroke,active.last,point,active.radius):
            stroke.tool==='image'?active.eraseImages&&QuantumInkImageGeometry.imageHitSweep(stroke,active.last,point,active.radius):
            hitStroke(stroke,active.last,point,active.radius);
          if (hit) {
            active.hidden.add(stroke.id);
            ink.querySelector('[data-stroke="'+stroke.id+'"]').setAttribute('display','none');
          }
        }
      }
      active.last = point;
    }
    function consume(event) {
      if (!owns(event)) return;
      // A pen in hover after a missing up is not a continuation of the stroke.
      if(event.type==='pointermove' && !event.buttons && !event.pressure && active.type!=='touch')return stop(false);
      if(active.type==='pen')lastPen=event;
      active.pointer=event;
      const matrix=svg.getScreenCTM();
      if(!matrix)return stop(false);
      const inverse=matrix.inverse();
      const points=QuantumInkBoard.normalizePointerSamples(event,active.pointerId);
      for(let i=0;i<points.length;i++)sample(position(points[i],inverse),event,event.type==='pointerup'&&i===points.length-1);
    }
    function stop(commit) {
      if (!active) return;
      cancelAnimationFrame(frame); frame = 0;
      const {pointerId, gesture, hidden, editShape, cuts} = active;
      if(penOwner.get(doc)===svg)penOwner.delete(doc);
      active = null;
      try { if (svg.hasPointerCapture(pointerId)) svg.releasePointerCapture(pointerId); }
      catch { /* The device may already have been removed. Still restore the preview. */ }
      preview.replaceChildren();
      if (editShape) editor.finish(commit);
      else if (commit && gesture) {
        const stroke = gesture.finish();
        notebook.editPage(pageId, p => ({...p, strokes:[...p.strokes,stroke]}),gesture.pro||gesture.version===3?3:notebook.model.version);
        appendStroke(stroke);
      } else if (commit && (hidden.size||cuts?.size)) {
        // One swept gesture, one revision. Preserve paint order for overlapping
        // ink/markers/images; IDs and bytes of untouched objects stay unchanged.
        notebook.editPage(pageId, p => ({...p, strokes:p.strokes.flatMap(s=>hidden.has(s.id)?[]:(cuts?.get(s.id)?.pieces||[s]))}));
      }
      if(cuts)for(const {original,node,pieces} of cuts.values()){
        if(!commit){node.innerHTML=strokeSVG(original);continue;}
        for(const piece of pieces)node.before(appendStroke(piece));
        node.remove();
      }
      for (const strokeId of hidden) {
        const node = ink.querySelector('[data-stroke="'+strokeId+'"]');
        if (commit) node.remove();
        else node.removeAttribute('display');
      }
      if (commit) onCommit();
    }
    const controller = new AbortController();
    const listen = (target, type, fn) => target.addEventListener(type, fn, {signal: controller.signal});
    // Windows can send a compatibility mouse contextmenu even after pen-up.
    // Leave ordinary mouse context actions on condition illustrations intact.
    listen(svg,'contextmenu',e=>{
      const recent=lastPen && e.timeStamp-lastPen.timeStamp<900 &&
        Math.hypot(e.clientX-lastPen.clientX,e.clientY-lastPen.clientY)<12;
      if(e.pointerType==='pen'||active?.type==='pen'||recent){
        e.preventDefault();e.stopPropagation();
      }
    });
    // Touch navigation is separate from the editing transaction. Rebase when
    // fingers change, ignore concurrent palm contacts, never turn an ignored
    // touch into a stroke after pen-up.
    const fingers=new Map();
    const centroid=()=>{
      const [a,b]=fingers.values();return a&&!b?{...a,d:0}:a&&b?
        {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null;
    };
    const contact=e=>({x:e.clientX,y:e.clientY});
    const clearFingers=()=>{for(const id of [...fingers.keys()]){fingers.delete(id);try{if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);}catch{}}};
    const navigateTouch=e=>{
      if(!fingers.has(e.pointerId))return;
      if(penOwner.has(doc)||active||!settings().penOnly){clearFingers();return;}
      const old=centroid();fingers.set(e.pointerId,contact(e));const next=centroid();
      e.preventDefault();
      const root=doc.scrollingElement,style=settings();
      if(old.d>1&&next.d>1&&typeof style.onZoom==='function')
        style.onZoom(Math.max(.5,Math.min(4,style.zoom*next.d/old.d)),old);
      root?.scrollBy({left:old.x-next.x,top:old.y-next.y,behavior:'instant'});
    };
    listen(svg,'pointermove',navigateTouch);
    const touchEnd=e=>fingers.delete(e.pointerId);
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(doc,ev,touchEnd);
    listen(svg, 'pointerdown', event => {
      const {pointerId,pointerType:type}=event;
      let style=settings();
      if(type!=='pen'&&(penOwner.has(doc)||active?.type==='pen'))return;
      if(style.penOnly&&type!=='pen'){
        if(type==='touch'&&!proof&&!active&&fingers.size<2){
          event.preventDefault();fingers.set(pointerId,contact(event));
          try{svg.setPointerCapture(pointerId);}catch{}
        }
        return;
      }
      if(type==='pen')clearFingers();
      const hardwareErase=type==='pen'&&(event.button===5||Boolean(event.buttons&32));
      if(hardwareErase)style={...style,tool:'eraser',eraseShapes:false,eraseImages:false};
      if(type==='mouse' && active?.type!=='pen')lastPen=null;
      // isPrimary is per device class. A secondary pen can be the only
      // tip writing here after Windows interrupts a previous contact.
      if (event.button!==0&&!hardwareErase || !['pen','mouse','touch'].includes(type) || (!event.isPrimary && type!=='pen'))return;
      if(active){
        if(type==='touch' || (active.type==='pen' && type==='mouse' && svg.hasPointerCapture(active.pointerId)))return;
        if(type==='pen' && active.type==='pen' && !event.isPrimary && !owns(event) && svg.hasPointerCapture(active.pointerId))return;
        stop(false);
      }
      event.preventDefault();
      onFocus(pageId);
      svg.setAttribute('tabindex','-1');svg.focus({preventScroll:true});
      const matrix=svg.getScreenCTM(), scale=matrix && Math.hypot(matrix.a,matrix.b);
      if(!scale)return;
      const {tool,color,widthMm,eraserPx}=style;
      if(type==='pen'){lastPen=event;penOwner.set(doc,svg);}
      const pressureCurve=tool==='brush'||tool==='pen'?style.pressureCurve:null,last=position(event,matrix.inverse(),pressureCurve);
      active={pointerId,type,last,pressureCurve,hidden:new Set(),cuts:tool==='eraser'&&['partial','pressure'].includes(style.eraseMode)?new Map():null,pressureErase:style.eraseMode==='pressure',radius:(Number.isFinite(eraserPx)?eraserPx:24)/(2*scale),eraseShapes:style.eraseShapes===true,eraseImages:style.eraseImages===true};
      try {
        active.editShape=tool==='shape'||tool==='select';
        if(active.editShape) editor.begin(event,last,style);
        else if(tool!=='eraser'){
          active.gesture=new Gesture(tool,color,widthMm,scale,last,paper);
          active.gesture.configure({stabilization:[0,1,2,3].includes(style.stabilization)?style.stabilization:0,pressureCurve:style.pressureCurve??'flat',pressureSource:type==='pen'});
          if(tool==='marker')active.gesture.style.opacity=style.opacity??.5;
          if(active.gesture.pro)Object.assign(active.gesture.style,{opacity:style.opacity??1,angle:style.angle??45});
        }
        // Capture is best effort. Document-level terminal events also cover
        // unsupported capture and a release outside the SVG.
        try { svg.setPointerCapture(pointerId); } catch { /* document fallback */ }
        sample(last,event);
      } catch(error){stop(false);throw error;}
    });
    listen(svg,'pointermove',consume);
    listen(view,'scroll',()=>{
      if(active?.pointer&&editor?.marquee)sample(position(active.pointer,svg.getScreenCTM().inverse()),active.pointer);
    });
    const up=event=>{
      if(!owns(event))return;
      try {consume(event);stop(true);} finally {stop(false);}
    };
    listen(svg,'pointerup',up);
    listen(doc,'pointerup',up);
    listen(doc,'pointercancel',event=>{if(owns(event))stop(false);});
    listen(svg,'lostpointercapture',event=>{if(event.target===svg && owns(event))stop(false);});
    listen(doc,'pointerout',event=>{
      if(owns(event) && !event.relatedTarget && !svg.hasPointerCapture(event.pointerId))stop(false);
    });
    for(const name of ['blur','pagehide'])listen(view,name,()=>{clearFingers();stop(false);});
    listen(doc,'visibilitychange',()=>{if(doc.hidden){clearFingers();stop(false);}});
    for (const type of ['keydown','keyup']) listen(svg.ownerDocument.defaultView,type,event => {
      if ((active?.gesture || active?.editShape) && ['Shift','Alt'].includes(event.key)) {
        event.preventDefault(); sample(active.last,event);
      }
      if (active && event.key === 'Escape') stop(false);
    });
    for (const stroke of page().strokes) appendStroke(stroke);
    return {pageId, get active(){return active!==null;}, clearSelection:()=>editor?.clear(), refresh:()=>editor?.refresh(),
      selection:editor, removeSelected:()=>editor?.remove(), cancel:()=>stop(false), destroy:()=>{clearFingers();stop(false); controller.abort();}};
  }
  // A true drawing surface with the same input/renderer and a disposable,
  // private model. No session, undo, bank writes, or persistence.
  function bindPenProof(svg,{settings}){
    if(!svg)return null;
    const vb=svg.viewBox.baseVal,page={id:'proof',grid:false,strokes:[]};
    const notebook={paper:{width:vb.width,height:vb.height},model:{version:3,pages:[page]},
      editPage(_,fn){this.model.pages[0]=fn(this.model.pages[0]);}};
    const binding=bindSurface(svg,{proof:true,notebook,pageId:page.id,settings:()=>{const s=settings();return {...s,tool:['pen','pencil','brush','nib','flat','inkPen','marker'].includes(s.tool)?s.tool:'pen'};},onFocus(){},onCommit(){}});
    return {clear(){binding.cancel();notebook.model.pages[0]={...page,strokes:[]};svg.querySelector('.ink-strokes').replaceChildren();},destroy:binding.destroy};
  }
  globalThis.QuantumInkSurface = Object.freeze({bindSurface,bindPenProof});
})();
