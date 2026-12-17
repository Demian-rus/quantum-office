/* Bind an SVG page in millimetres to an in-memory Notebook. */
(() => {
  'use strict';
  function bindSurface(svg, {notebook, pageId, settings, onCommit, onFocus, resources=new Map()}) {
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
    let active = null, frame = 0;
    const editor = globalThis.QuantumInkShapeSurface?.bind({svg,ink,page,notebook,pageId,appendStroke,settings});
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
    function position(event,inverse) {
      const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
      return {pressure:event.pointerType==='pen'?Math.max(0,Math.min(1,event.pressure)):undefined,x:Math.min(paper.width,Math.max(0,p.x)), y:Math.min(paper.height,Math.max(0,p.y))};
    }
    function drawPreview() {
      frame = 0;
      if (active?.gesture) preview.innerHTML = active.gesture.pro?strokeSVG(active.gesture.finish()):strokeSVG(active.gesture.style, active.gesture.preview());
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
    function sample(point, modifiers) {
      if (active.editShape) editor.move(point,modifiers);
      else if (active.gesture) {
        active.gesture.move(point, modifiers);
        if (!frame) frame = requestAnimationFrame(drawPreview);
      } else {
        for (const stroke of page().strokes) {
          if(active.hidden.has(stroke.id))continue;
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
      if (event.pointerId !== active?.pointerId) return;
      active.pointer=event;
      const inverse=svg.getScreenCTM().inverse();
      for (const p of QuantumInkBoard.normalizePointerSamples(event, active.pointerId)) sample(position(p,inverse), event);
    }
    function stop(commit) {
      if (!active) return;
      cancelAnimationFrame(frame); frame = 0;
      const {pointerId, gesture, hidden, editShape} = active;
      active = null;
      if (svg.hasPointerCapture(pointerId)) svg.releasePointerCapture(pointerId);
      preview.replaceChildren();
      if (editShape) editor.finish(commit);
      else if (commit && gesture) {
        const stroke = gesture.finish();
        notebook.editPage(pageId, p => ({...p, strokes:[...p.strokes,stroke]}),gesture.pro?3:notebook.model.version);
        appendStroke(stroke);
      } else if (commit && hidden.size) {
        notebook.editPage(pageId, p => ({...p, strokes:p.strokes.filter(s => !hidden.has(s.id))}));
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
    listen(svg, 'pointerdown', event => {
      if (active || !event.isPrimary || event.button !== 0 || !['pen','mouse','touch'].includes(event.pointerType)) return;
      onFocus(pageId);
      svg.setAttribute('tabindex','-1');svg.focus({preventScroll:true});
      const matrix = svg.getScreenCTM();
      const scale = Math.hypot(matrix.a,matrix.b);
      const style = settings();
      const {tool, color, widthMm, eraserPx} = style;
      active = {pointerId:event.pointerId, hidden:new Set(), radius:eraserPx/(2*scale),eraseShapes:style.eraseShapes===true,eraseImages:style.eraseImages===true};
      active.last = position(event,matrix.inverse());
      active.editShape = tool === 'shape' || tool === 'select';
      if(active.editShape) editor.begin(event,active.last,style);
      else if (tool !== 'eraser') {active.gesture = new Gesture(tool,color,widthMm,scale,active.last,paper);if(tool==='marker')active.gesture.style.opacity=style.opacity??.5;
        if(active.gesture.pro)Object.assign(active.gesture.style,{opacity:style.opacity??1,angle:style.angle??45});}
      svg.setPointerCapture(event.pointerId);
      sample(active.last,event);
      event.preventDefault();
    });
    listen(svg, 'pointermove', consume);
    listen(svg.ownerDocument.defaultView,'scroll',()=>{
      if(active?.pointer&&editor?.marquee)sample(position(active.pointer,svg.getScreenCTM().inverse()),active.pointer);
    });
    listen(svg, 'pointerup', event => {
      if (event.pointerId === active?.pointerId) { consume(event); stop(true); }
    });
    for (const type of ['pointercancel','lostpointercapture']) listen(svg,type,event => {
      if (event.pointerId === active?.pointerId) stop(false);
    });
    listen(svg.ownerDocument.defaultView,'blur',()=>stop(false));
    for (const type of ['keydown','keyup']) listen(svg.ownerDocument.defaultView,type,event => {
      if ((active?.gesture || active?.editShape) && ['Shift','Alt'].includes(event.key)) {
        event.preventDefault(); sample(active.last,event);
      }
      if (active && event.key === 'Escape') stop(false);
    });
    for (const stroke of page().strokes) appendStroke(stroke);
    return {pageId, get active(){return active!==null;}, clearSelection:()=>editor?.clear(), refresh:()=>editor?.refresh(),
      selection:editor, removeSelected:()=>editor?.remove(), cancel:()=>stop(false), destroy:()=>{stop(false); controller.abort();}};
  }
  globalThis.QuantumInkSurface = Object.freeze({bindSurface});
})();
