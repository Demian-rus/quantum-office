/* One page's selection. Only a completed gesture updates the shared notebook. */
(() => {
  'use strict';
  function bind({svg, ink, page, notebook, pageId, appendStroke}) {
    const shapes=QuantumInkShapes, doc=svg.ownerDocument;
    const overlay=doc.createElementNS(svg.namespaceURI,'g');
    overlay.setAttribute('class','ink-preview ink-selection');
    svg.append(overlay);
    let selected=null, drag=null;
    const item=id=>page().strokes.find(s=>s.id===id);
    const group=id=>ink.querySelector('[data-stroke="'+id+'"]');
    function handles(s) {
      overlay.replaceChildren();
      if(!s)return;
      const [[x,y],[u,v]]=s.points, scale=svg.getScreenCTM()?.a||1, radius=5/scale;
      const box=doc.createElementNS(svg.namespaceURI,'rect');
      for(const [key,value] of Object.entries({x:Math.min(x,u),y:Math.min(y,v),width:Math.abs(u-x),height:Math.abs(v-y),
        fill:'none',stroke:'#138266','stroke-width':1/scale,'stroke-dasharray':(4/scale)+' '+(3/scale),'pointer-events':'none'}))box.setAttribute(key,value);
      overlay.append(box);
      s.points.forEach(([cx,cy],i)=>{
        const h=doc.createElementNS(svg.namespaceURI,'circle');
        for(const [key,value] of Object.entries({cx,cy,r:radius,fill:'white',stroke:'#138266','stroke-width':1.5/scale,
          'data-handle':i, cursor:'nwse-resize'}))h.setAttribute(key,value);
        overlay.append(h);
      });
    }
    function clear() {selected=null;handles(null);}
    function begin(event,point,settings) {
      if(settings.tool==='shape'){
        clear();
        const original={id:crypto.randomUUID(),tool:'shape',shape:settings.shape,color:settings.color,widthMm:settings.widthMm,
          fill:shapes.closed(settings.shape)?settings.fill:null,points:[[point.x,point.y],[point.x,point.y]]};
        drag={mode:'create',original,point};
      }else{
        const handle=event.target.closest('[data-handle]');
        const target=handle?selected:event.target.closest('[data-shape]')?.dataset.stroke;
        const original=target&&item(target);
        if(!original){clear();return;}
        selected=target;
        drag={mode:handle?'resize':'move',index:Number(handle?.dataset.handle),original,point};
        handles(original);
      }
    }
    function move(point,event) {
      if(!drag)return;
      const {mode,original,index}=drag;
      let next;
      if(mode==='move')next=shapes.translate(original,point.x-drag.point.x,point.y-drag.point.y);
      else{
        const points=[...original.points], i=mode==='create'?1:index;
        points[i]=shapes.endpoint(points[1-i],point,event.shiftKey && ['rectangle','ellipse'].includes(original.shape));
        next={...original,points};
      }
      drag.next=next;
      const existing=group(original.id);
      if(existing)existing.setAttribute('visibility','hidden');
      handles(mode==='create'?null:next);
      overlay.insertAdjacentHTML('afterbegin',shapes.svg(next));
    }
    function finish(commit) {
      if(!drag)return;
      const {original,next,mode}=drag;
      drag=null;
      const existing=group(original.id);
      existing?.removeAttribute('visibility');
      if(commit && next){
        const [[x,y],[u,v]]=next.points;
        const usable=shapes.closed(next.shape)?Math.min(Math.abs(u-x),Math.abs(v-y))>.05:Math.hypot(u-x,v-y)>.05;
        const changed=next.points.some((p,i)=>p.some((n,j)=>n!==original.points[i][j]));
        if(usable && changed){
          notebook.editPage(pageId,p=>({...p,strokes:mode==='create'?[...p.strokes,next]:p.strokes.map(s=>s.id===next.id?next:s)}),2);
          const fresh=appendStroke(next);
          if(existing)existing.replaceWith(fresh);
        }
      }
      handles(selected&&item(selected));
    }
    function remove(){
      if(!selected)return false;
      const id=selected;clear();
      notebook.editPage(pageId,p=>({...p,strokes:p.strokes.filter(s=>s.id!==id)}));
      group(id)?.remove();return true;
    }
    return {begin,move,finish,clear,remove,refresh:()=>handles(selected&&item(selected))};
  }
  globalThis.QuantumInkShapeSurface={bind};
})();
