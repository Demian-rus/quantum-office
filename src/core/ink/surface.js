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
    let active = null, frame = 0;
    const editor = globalThis.QuantumInkShapeSurface?.bind({svg,ink,page,notebook,pageId,appendStroke});
    function appendStroke(stroke) {
      const group = document.createElementNS(ns, 'g');
      group.dataset.stroke = stroke.id;
      if(stroke.tool === 'image'){
        group.append(QuantumInkImageView.create(stroke,resources.get(stroke.resource.key),svg.ownerDocument));
      }else if(stroke.tool === 'shape'){
        group.dataset.shape = stroke.shape;
        group.innerHTML = QuantumInkShapes.svg(stroke);
        const hit = group.firstElementChild.cloneNode();
        hit.removeAttribute('data-ink-shape');
        hit.setAttribute('fill',QuantumInkShapes.closed(stroke.shape)?'transparent':'none');
        hit.setAttribute('stroke','transparent');
        hit.setAttribute('stroke-width',Math.max(3,stroke.widthMm));
        group.append(hit);
      }else group.innerHTML = strokeSVG(stroke);
      ink.append(group);
      return group;
    }
    function position(event,inverse) {
      const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
      return {x:Math.min(210,Math.max(0,p.x)), y:Math.min(297,Math.max(0,p.y))};
    }
    function drawPreview() {
      frame = 0;
      if (active?.gesture) preview.innerHTML = strokeSVG(active.gesture.style, active.gesture.preview());
    }
    function sample(point, modifiers) {
      if (active.editShape) editor.move(point,modifiers);
      else if (active.gesture) {
        active.gesture.move(point, modifiers);
        if (!frame) frame = requestAnimationFrame(drawPreview);
      } else {
        for (const stroke of page().strokes) {
          if (['pen','marker'].includes(stroke.tool) && !active.hidden.has(stroke.id) && hitStroke(stroke, active.last, point, active.radius)) {
            active.hidden.add(stroke.id);
            ink.querySelector('[data-stroke="'+stroke.id+'"]').setAttribute('display','none');
          }
        }
      }
      active.last = point;
    }
    function consume(event) {
      if (event.pointerId !== active?.pointerId) return;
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
        notebook.editPage(pageId, p => ({...p, strokes:[...p.strokes,stroke]}));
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
      active = {pointerId:event.pointerId, hidden:new Set(), radius:eraserPx/(2*scale)};
      active.last = position(event,matrix.inverse());
      active.editShape = tool === 'shape' || tool === 'select';
      if(active.editShape) editor.begin(event,active.last,style);
      else if (tool !== 'eraser') {active.gesture = new Gesture(tool,color,widthMm,scale,active.last);if(tool==='marker')active.gesture.style.opacity=style.opacity??.5;}
      svg.setPointerCapture(event.pointerId);
      sample(active.last,event);
      event.preventDefault();
    });
    listen(svg, 'pointermove', consume);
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
