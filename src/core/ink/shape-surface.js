/* Finite-page adaptation of Board SelectTool: transforms start from a frozen
 * baseline. Handles precede dragging the group box, then object hits / marquee. */
(() => {
  // Guides are capture-time constraints in page mm, never a new saved object format.
  const straight=k=>['line','dashLine','arrow','doubleArrow'].includes(k);
  function constrained(a,p,paper,guide='none',length=0,step=15){
    const dx=p.x-a.x,dy=p.y-a.y,raw=Math.hypot(dx,dy),turn=(Number(step)||15)*Math.PI/180;
    let theta=Math.atan2(dy,dx);
    if(guide==='protractor')theta=Math.round(theta/turn)*turn;
    const c=Math.cos(theta),s=Math.sin(theta),radius=length>0?length:raw;
    if(guide==='compass'){
      const limit=Math.min(a.x,a.y,paper.width-a.x,paper.height-a.y),r=Math.min(limit,radius);
      return {valid:length<=limit&&raw>.05,points:[[a.x-r,a.y-r],[a.x+r,a.y-r],[a.x+r,a.y+r],[a.x-r,a.y+r]],r,theta};
    }
    const limit=Math.min(Math.abs(c)<1e-10?Infinity:(c>0?paper.width-a.x:-a.x)/c,Math.abs(s)<1e-10?Infinity:(s>0?paper.height-a.y:-a.y)/s);
    const r=Math.min(limit,radius),cap=(v,max)=>Math.max(0,Math.min(v,max));
    return {valid:length<=limit+1e-9&&raw>.05,p:{x:cap(a.x+c*r,paper.width),y:cap(a.y+s*r,paper.height)},r,theta};
  }
  function anchorIndex(strokes,except,paper){
    // Buckets keep coalesced pen events independent of the total page population.
    const cells=new Map(),cell=8;
    const add=(x,y)=>{if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>paper.width||y<0||y>paper.height)return;const key=Math.floor(x/cell)+':'+Math.floor(y/cell);if(!cells.has(key))cells.set(key,[]);cells.get(key).push({x,y});};
    for(const s of strokes){if(s.id===except)continue;
      if(s.tool==='image'){for(const q of QuantumInkImageGeometry.imageCorners(s))add(q.x,q.y);add(s.x+s.width/2,s.y+s.height/2);continue;}
      if(s.tool!=='shape')continue;
      if(s.kind==='geometry2d'){for(const [x,y] of QuantumInkGeometry2D.anchors(s))add(x,y);continue;}
      const shape=s.shape==='art'?s:QuantumInkAppearance.art(s),pts=shape.points,k=shape.kind;
      if(['ellipse','circle','roundRect'].includes(k)){for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4];add((a[0]+b[0])/2,(a[1]+b[1])/2);}add((pts[0][0]+pts[2][0])/2,(pts[0][1]+pts[2][1])/2);}
      else{for(const [x,y] of pts)add(x,y);for(let i=1;i<pts.length;i++)add((pts[i][0]+pts[i-1][0])/2,(pts[i][1]+pts[i-1][1])/2);}
    }
    return (p,tol)=>{let best=null,dd=tol*tol;
      for(let x=Math.floor((p.x-tol)/cell);x<=Math.floor((p.x+tol)/cell);x++)for(let y=Math.floor((p.y-tol)/cell);y<=Math.floor((p.y+tol)/cell);y++)for(const q of cells.get(x+':'+y)||[]){
        const d=(p.x-q.x)**2+(p.y-q.y)**2;if(d<=dd){dd=d;best=q;}
      }return best;};
  }
  function bind({svg,ink,page,notebook,pageId,appendStroke,settings}){
    const paper=notebook.paper.studio?QuantumInkPaper.size(page(),notebook.paper):notebook.paper,art=globalThis.QuantumInkAppearance;
    function snap(p){
      if(!(shelf?.current()||drag?.mode==='vertex'&&typed(drag.original)?shelf?.snap().grid:settings?.().snap))return p;
      return {x:Math.min(paper.width,Math.round(p.x/5)*5),y:Math.min(paper.height,Math.round(p.y/5)*5)};
    }
    const choose=(p,index)=>index?.(p,Math.min(6,8/Math.max(.01,scale())))||null;
    function guideMark(d,p,q){
      if(q)element('circle',{cx:q.x,cy:q.y,r:5/scale(),fill:'none',stroke:'#138576','stroke-width':1.7/scale(),'pointer-events':'none','data-snap-target':''});
      if(!d)return;
      const x=Math.max(2,Math.min(paper.width-42,p.x+2)),y=Math.max(6,Math.min(paper.height-2,p.y-2));
      const txt=element('text',{x,y,fill:d.valid?'#174b64':'#ad382e',stroke:'white','stroke-width':1,'paint-order':'stroke', 'font-size':3.7,'pointer-events':'none','data-guide-hint':''});
      const deg=((-d.theta*180/Math.PI)%360+360)%360;
      txt.textContent=!d.valid&&d.r>.05?'Вне листа':(d.points?'R ':'')+d.r.toFixed(1)+' мм'+(d.points?'':' · '+Number(deg.toFixed(1))+'°');
    }
    function expand(ids){
      const groups=new Set(page().strokes.filter(s=>ids.has(s.id)&&s.groupId).map(s=>s.groupId));
      if(groups.size)for(const s of page().strokes)if(groups.has(s.groupId))ids.add(s.id);
      return ids;
    }
    const doc=svg.ownerDocument, shapes=QuantumInkShapes, shelf=globalThis.QuantumInkInsert;
    const typed=s=>s?.kind==='geometry2d'?globalThis.QuantumInkGeometry2D:s?.kind==='solid3d'?globalThis.QuantumInkSolids:null;
    const overlay=doc.createElementNS(svg.namespaceURI,'g');
    overlay.setAttribute('class','ink-preview ink-selection');svg.append(overlay);
    let selected=new Set(),drag=null,frame=0;
    const view=doc.defaultView,geometry=new WeakMap();
    const cancelFrame=()=>{if(frame)view.cancelAnimationFrame(frame);frame=0;};
    const items=()=>page().strokes.filter(s=>selected.has(s.id));
    const nodes=new Map();
    function node(id){
      let n=nodes.get(id);
      if(!n?.isConnected){n=ink.querySelector('[data-stroke="'+id+'"]');if(n)nodes.set(id,n);}
      return n;
    }
    const scale=()=>{const m=svg.getScreenCTM();return Math.hypot(m.a,m.b);};
    function paintedBounds(s){
      let b=geometry.get(s);if(b)return b;
      if(s.tool==='image'){b=QuantumInkImageGeometry.imageBounds(s);geometry.set(s,b);return b;}
      const el=node(s.id).firstElementChild,box=el.getBBox();
      // Circle geometry already includes its radius; paths need stroke padding.
      // A conservative margin also covers the curve-flattening tolerance.
      const pad=(el.localName==='circle'?0:Number(el.getAttribute('stroke-width')||s.widthMm)/2)+.02;
      b={x:box.x-pad,y:box.y-pad,u:box.x+box.width+pad,v:box.y+box.height+pad};
      geometry.set(s,b);return b;
    }
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    function element(tag,attrs){
      const el=doc.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      overlay.append(el);return el;
    }
    function bounds(){
      if(!selected.size)return null;
      let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity;
      for(const s of items()){
        const b=paintedBounds(s);
        x=Math.min(x,b.x);y=Math.min(y,b.y);u=Math.max(u,b.u);v=Math.max(v,b.v);
      }
      return {x,y,u,v};
    }
    function handles(b=bounds()){
      overlay.replaceChildren();if(!b)return;
      const k=scale(),stroke='#168465';
      element('rect',{x:b.x,y:b.y,width:b.u-b.x,height:b.v-b.y,fill:'transparent',stroke,'stroke-width':1/k,'stroke-dasharray':4/k+' '+3/k,cursor:'move','data-selection-box':''});
      const list=items(),single=list.length===1&&list[0].tool==='image'?list[0]:null;
      if(single){
        const corners=QuantumInkImageGeometry.imageCorners(single),r=overlay.querySelector('[data-selection-box]');
        r.setAttribute('fill','none');r.setAttribute('stroke','none');r.setAttribute('pointer-events','none');
        element('polygon',{points:corners.map(p=>p.x+','+p.y).join(' '),fill:'transparent',stroke,'stroke-width':1/k,'stroke-dasharray':4/k+' '+3/k,cursor:'move','data-image-selection':''});
        [0,2,1,3].forEach((j,i)=>{const p=corners[j];element('circle',{cx:p.x,cy:p.y,r:4.5/k,fill:'white',stroke,'stroke-width':1.5/k,'data-handle':i,'data-corner':['nw','ne','se','sw'][j],cursor:'nwse-resize'});});
      }else {
        const editable=list.length===1&&list[0].shape==='art'&&list[0].kind!=='solid3d'&&(list[0].kind==='geometry2d'||settings?.().advanced);
        if(editable&&!['ellipse','circle','rectangle','roundRect','rightAngle'].includes(list[0].kind)){
          list[0].points.forEach(([cx,cy],i)=>element('circle',{cx,cy,r:4/k,fill:'#fff',stroke:'#3271c9','stroke-width':1.7/k,'data-vertex':i,cursor:'crosshair'}));
        }
        const corners=[[b.x,b.y,'nw'],[b.u,b.v,'se']];
        if(overlay.querySelector('[data-vertex]'))for(const t of corners){const sign=t[2]==='nw'?-1:1;t[0]+=sign*10/k;t[1]+=sign*10/k;}
        if(list.some(s=>s.tool==='image'))corners.push([b.u,b.y,'ne'],[b.x,b.v,'sw']);
        corners.forEach(([cx,cy,corner],i)=>element('circle',{cx,cy,r:4.5/k,fill:'white',stroke,'stroke-width':1.5/k,'data-handle':i,'data-corner':corner,cursor:'nwse-resize'}));
      }
    }
    function intersect(x,y,u,v){
      const rect={x:Math.min(x,u),y:Math.min(y,v),u:Math.max(x,u),v:Math.max(y,v)};
      // Index current DOM nodes once rather than running a selector for every cold object.
      for(const n of ink.children)if(n.dataset.stroke)nodes.set(n.dataset.stroke,n);
      const hits=new Set(),boundaryShapes=[],typedIds=new Set();
      for(const s of page().strokes){
        const b=paintedBounds(s);
        if(b.u<rect.x||b.x>rect.u||b.v<rect.y||b.y>rect.v)continue;
        if(b.x>=rect.x&&b.u<=rect.u&&b.y>=rect.y&&b.v<=rect.v){hits.add(s.id);continue;}
        if(s.tool==='image'){if(QuantumInkImageGeometry.imageInRect(s,rect))hits.add(s.id);}
        else if(s.tool!=='shape'&&!['brush','nib','flat'].includes(s.tool)){if(QuantumInk.strokeInRect(s,rect))hits.add(s.id);}
        else {boundaryShapes.push(s);if(typed(s))typedIds.add(s.id);}
      }
      if(boundaryShapes.length){
        // Keep the existing renderer's painted shape intersection semantics.
        const m=svg.getCTM(),r=svg.createSVGRect();
        r.x=rect.x*m.a+m.e;r.y=rect.y*m.d+m.f;
        r.width=Math.max(.001,(rect.u-rect.x)*m.a);r.height=Math.max(.001,(rect.v-rect.y)*m.d);
        const svgHits=new Set();
        for(const el of svg.getIntersectionList(r,null)){
          const owner=el.closest('[data-stroke]');
          if(owner?.parentElement===ink&&(el===owner.firstElementChild||typedIds.has(owner.dataset.stroke)))svgHits.add(owner.dataset.stroke);
        }
        for(const s of boundaryShapes){
          const b=node(s.id).firstElementChild.getBBox();
          if((b.x>=rect.x&&b.y>=rect.y&&b.x+b.width<=rect.u&&b.y+b.height<=rect.v)||svgHits.has(s.id))hits.add(s.id);
        }
      }
      // Preserve paint order for click hit resolution (last object wins).
      return new Set(page().strokes.filter(s=>hits.has(s.id)).map(s=>s.id));
    }
    // The freehand region selects object centres. The visible polygon, including
    // inward notches, is the hit region; its bounding box is only a fast reject.
    function centerLassoHits(points){
      const ids=new Set();if(points.length<3)return ids;
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for(const p of points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
      for(const n of ink.children)if(n.dataset.stroke)nodes.set(n.dataset.stroke,n);
      for(const s of page().strokes){
        const b=paintedBounds(s),x=(b.x+b.u)/2,y=(b.y+b.v)/2;
        if(x<minX||x>maxX||y<minY||y>maxY)continue;
        let inside=false;
        for(let i=0,j=points.length-1;i<points.length;j=i++){
          const a=points[j],q=points[i],dx=q.x-a.x,dy=q.y-a.y;
          if(Math.abs((x-a.x)*dy-(y-a.y)*dx)<1e-8&&(x-a.x)*(x-q.x)+(y-a.y)*(y-q.y)<=1e-8){inside=true;break;}
          if((a.y>y)!==(q.y>y)&&x<a.x+dx*(y-a.y)/dy)inside=!inside;
        }
        if(inside)ids.add(s.id);
      }
      return ids;
    }
    // True crossing selection: a thin line is selectable at either end; an empty
    // polygon inside a hollow circle selects nothing. The typed model is never changed.
    // Plain strokes follow the renderer's flattened centreline (.02 mm); pressure
    // outlines, compound paths and dashes use a bounded, local area-coverage mask.
    const lassoCanvas=doc.createElement('canvas'),lassoPaths=new WeakMap();
    function insideLoop(p,poly){
      let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=poly[j],b=poly[i],dx=b.x-a.x,dy=b.y-a.y;
        if(Math.abs((p.x-a.x)*dy-(p.y-a.y)*dx)<1e-8&&(p.x-a.x)*(p.x-b.x)+(p.y-a.y)*(p.y-b.y)<=1e-9)return true;
        if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+dx*(p.y-a.y)/dy)yes=!yes;
      }return yes;
    }
    function lassoHits(points){
      const ids=new Set();if(points.length<3)return ids;
      const loop=points.filter((p,i)=>!i||p.x!==points[i-1].x||p.y!==points[i-1].y);if(loop.length<3)return ids;
      const scan=new Path2D();scan.moveTo(loop[0].x,loop[0].y);for(const p of loop.slice(1))scan.lineTo(p.x,p.y);scan.closePath();
      const xx=loop.map(p=>p.x),yy=loop.map(p=>p.y);
      const region={x:Math.min(...xx),u:Math.max(...xx),y:Math.min(...yy),v:Math.max(...yy)};
      if(region.u-region.x<.015||region.v-region.y<.015)return ids;
      const edges=loop.map((a,i)=>[a,loop[(i+1)%loop.length]]);
      const overlaps=(a,b,r)=>Math.max(a.x,b.x)>=r.x&&Math.min(a.x,b.x)<=r.u&&Math.max(a.y,b.y)>=r.y&&Math.min(a.y,b.y)<=r.v;
      for(const n of ink.children)if(n.dataset.stroke)nodes.set(n.dataset.stroke,n);
      for(const s of page().strokes){
        const b=paintedBounds(s),x=Math.max(b.x,region.x),y=Math.max(b.y,region.y),u=Math.min(b.u,region.u),v=Math.min(b.v,region.v);
        if(u<x||v<y)continue;
        if(s.tool==='image'){
          // Inserted illustrations are selected by their rotated, cropped frame, not their alpha channel.
          const q=QuantumInkImageGeometry.imageCorners(s);
          if(q.some(p=>insideLoop(p,loop))||loop.some(p=>insideLoop(p,q))||edges.some(([a,c])=>overlaps(a,c,b)&&q.some((t,i)=>QuantumInkBoard.distanceBetweenSegmentsSquared(a,c,t,q[(i+1)%4])<1e-14)))ids.add(s.id);
          continue;
        }
        if(['pen','marker','pencil','inkPen'].includes(s.tool)){
          const [sx,sy]=s.points[0];
          if(insideLoop({x:sx,y:sy},loop)||edges.some(([a,c])=>overlaps(a,c,b)&&QuantumInk.hitStroke(s,a,c,0)))ids.add(s.id);
          continue;
        }
        const el=node(s.id).firstElementChild,box=el.getBBox();
        // Full inclusion of an object's AABB without a concavity crossing it.
        if(insideLoop({x:box.x+box.width/2,y:box.y+box.height/2},loop)&&!edges.some(([a,c])=>overlaps(a,c,b))){ids.add(s.id);continue;}
        let path=lassoPaths.get(s);if(!path){
          if(el.localName==='circle'){path=new Path2D();path.arc(el.cx.baseVal.value,el.cy.baseVal.value,el.r.baseVal.value,0,Math.PI*2);}
          else path=new Path2D(el.getAttribute('d')||'');
          lassoPaths.set(s,path);
        }
        // On A4 this resolves narrow geometry to <=0.125 mm; cap the scratch surface for oversized Studio sheets.
        const k=Math.min(8,1532/Math.max(1,u-x,v-y));lassoCanvas.width=Math.max(2,Math.ceil((u-x)*k)+2);lassoCanvas.height=Math.max(2,Math.ceil((v-y)*k)+2);
        const ctx=lassoCanvas.getContext('2d',{willReadFrequently:true});ctx.setTransform(k,0,0,k,1-x*k,1-y*k);ctx.clip(scan,'evenodd');
        if(el.getAttribute('fill')!=='none'&&Number(el.getAttribute('fill-opacity')??1)>0)ctx.fill(path,el.getAttribute('fill-rule')==='evenodd'?'evenodd':'nonzero');
        if(el.hasAttribute('stroke')&&el.getAttribute('stroke')!=='none'){
          ctx.lineWidth=Number(el.getAttribute('stroke-width'))||s.widthMm;
          ctx.lineCap=el.getAttribute('stroke-linecap')||'butt';ctx.lineJoin=el.getAttribute('stroke-linejoin')||'miter';
          ctx.setLineDash((el.getAttribute('stroke-dasharray')||'').trim().split(/[ ,]+/).filter(Boolean).map(Number));ctx.stroke(path);
        }
        const data=ctx.getImageData(0,0,lassoCanvas.width,lassoCanvas.height).data;
        for(let i=3;i<data.length;i+=4)if(data[i]>8){ids.add(s.id);break;}
      }
      return ids;
    }
    function paintMarquee(d){
      const p=d.end||d.point,k=scale(),r=d.rect;
      if(d.trace){r.setAttribute('points',d.trace.concat(p).map(q=>q.x+','+q.y).join(' '));return;}
      r.setAttribute('x',Math.min(d.point.x,p.x));r.setAttribute('y',Math.min(d.point.y,p.y));
      r.setAttribute('width',Math.abs(d.point.x-p.x));r.setAttribute('height',Math.abs(d.point.y-p.y));
      r.setAttribute('stroke-width',1/k);
    }
    function queuePaint(){
      if(!frame)frame=view.requestAnimationFrame(()=>{
        frame=0;if(!drag)return;
        if(drag.mode==='marquee')paintMarquee(drag);
        else if(drag.mode==='move'||drag.mode==='resize')paintTransform(drag);
      });
    }
    function paintTransform(d){
      const b=d.box,transform=`matrix(${d.sx} 0 0 ${d.sy} ${d.dx} ${d.dy})`;
      for(const group of d.groups)group.setAttribute('transform',transform);
      const x=b.x*d.sx+d.dx,y=b.y*d.sy+d.dy,u=b.u*d.sx+d.dx,v=b.v*d.sy+d.dy;
      const r=overlay.querySelector('[data-selection-box]'),circles=overlay.querySelectorAll('[data-handle]');
      if(r){r.setAttribute('x',x);r.setAttribute('y',y);r.setAttribute('width',u-x);r.setAttribute('height',v-y);}
      const polygon=overlay.querySelector('[data-image-selection]');
      if(d.single&&polygon){
       const corners=QuantumInkImageGeometry.imageCorners(d.single).map(p=>[p.x*d.sx+d.dx,p.y*d.sy+d.dy]);
       polygon.setAttribute('points',corners.map(p=>p.join(',')).join(' '));
       [0,2,1,3].forEach((j,i)=>{circles[i]?.setAttribute('cx',corners[j][0]);circles[i]?.setAttribute('cy',corners[j][1]);});
      }else [[x,y],[u,v],[u,y],[x,v]].forEach(([cx,cy],i)=>{circles[i]?.setAttribute('cx',cx);circles[i]?.setAttribute('cy',cy);});
    }
    function groupRuns(){
      // Only group adjacent selected nodes: never change the paint order of
      // interleaved unselected strokes, including translucent markers.
      const groups=[];let group=null;
      for(const n of [...ink.children]){
        if(!selected.has(n.dataset.stroke)){group=null;continue;}
        if(!group){group=doc.createElementNS(svg.namespaceURI,'g');ink.insertBefore(group,n);groups.push(group);}
        group.append(n);
      }
      return groups;
    }
    function ungroup(groups){
      for(const group of groups){
        while(group.firstChild)ink.insertBefore(group.firstChild,group);
        group.remove();
      }
    }
    function clear(){selected.clear();handles();}
    function toggle(ids,base){const next=new Set(base);for(const id of ids){if(next.has(id))next.delete(id);else next.add(id);}return next;}
    function begin(event,point,s){
      const entry=s.tool==='shape'?shelf?.current():null;
      const idx=s.tool==='shape'&&(entry?shelf.snap().objects:s.snapObjects)&&(entry||straight(s.shape)||s.guide==='compass')?anchorIndex(page().strokes,null,paper):null;
      if(s.tool==='shape')point=choose(point,idx)||snap(point);
      const {x,y}=point;
      if(s.tool==='shape'){
        if(entry){clear();drag={mode:'catalog',entry,point,end:point,idx,style:{...s,id:crypto.randomUUID()},shape:null};return;}
        if(s.advanced){
          clear();drag={mode:'create',point,idx,style:s,shape:art.art({...s,id:crypto.randomUUID(),fill:art.closed(s.shape)?s.fill:null,points:[[x,y],[x,y]]})};return;
        }
        clear();drag={mode:'create',point,shape:{id:crypto.randomUUID(),tool:'shape',shape:s.shape,color:s.color,widthMm:s.widthMm,
          lineStyle:s.lineStyle||'solid',fill:shapes.closed(s.shape)?s.fill:null,points:[[x,y],[x,y]]}};return;
      }
      const old=new Set(selected),b=bounds(),handle=event.target.closest('[data-handle]');
      const vertex=event.target.closest('[data-vertex]');
      if(vertex&&items().length===1){const original=items()[0];drag={mode:'vertex',old,original,idx:(typed(original)?shelf?.snap().objects:s.snapObjects)?anchorIndex(page().strokes,original.id,paper):null,index:Number(vertex.dataset.vertex)};return;}
      const prior=items(),singleBefore=prior.length===1&&prior[0].tool==='image'?prior[0]:null;
      const inside=b&&(singleBefore?QuantumInkImageGeometry.imageInRect(singleBefore,{x,y,u:x,v:y}):x>=b.x&&x<=b.u&&y>=b.y&&y<=b.v);
      if(!handle && (!inside||event.shiftKey)){
        const tol=5/scale(),hits=intersect(x-tol,y-tol,x+tol,y+tol);
        const id=[...hits].at(-1)||event.target.closest('[data-shape]')?.dataset.stroke;
        if(!id){if(!event.shiftKey)clear();overlay.replaceChildren();
          const lasso=s.region==='lasso'||s.region==='center',k=scale();
          drag={mode:'marquee',old,point,end:point,add:event.shiftKey,trace:lasso?[point]:null,centers:s.region==='center',step:.8/k,
            rect:element(lasso?'polygon':'rect',{...(lasso?{'fill-rule':'evenodd','data-ink-lasso':''}:{x,y,width:0,height:0}),fill:'#168465','fill-opacity':.14,stroke:'#168465','stroke-width':1/k,'data-marquee':''})};return;}
        const ids=expand(new Set([id]));
        selected=event.shiftKey?toggle(ids,selected):ids;handles();
        if(event.shiftKey)return;
      }
      const box=bounds();if(!box)return;
      const originals=items(),images=originals.filter(s=>s.tool==='image'),single=originals.length===1&&images.length?images[0]:null;
      drag={mode:handle?'resize':'move',old,point,box,handle:Number(handle?.dataset.handle),corner:handle?.dataset.corner,single,images,originals,sx:1,sy:1,dx:0,dy:0,groups:groupRuns()};
      if(handle&&images.length&&!single){const corner=drag.corner||'se';drag.anchor={x:corner.endsWith('e')?box.x:box.u,y:corner.startsWith('s')?box.y:box.v};drag.limits=QuantumInkImageGeometry.uniformInkScaleInterval(originals,drag.anchor,paper);}
    }
    function move(p,event){
      if(!drag)return;
      const d=drag;
      if(d.mode==='catalog'){
        const h=choose(p,d.idx);d.end=h||snap(p);const a=d.point,b=d.end,list=shelf.points(pageId,d.entry);
        overlay.replaceChildren();
        if(d.entry.guide){const pref=shelf.sizing(),q=constrained(a,b,paper,d.entry.guide,pref.length,pref.step);d.shape=null;
          if(q.valid){try{d.shape=q.points?d.entry.make(q.points[0],q.points[2],d.style,paper):d.entry.make(a,q.p,d.style,paper);typed(d.shape).validate(d.shape,paper);overlay.innerHTML=art.svg(d.shape);}catch{d.shape=null;}}guideMark(q,b,h);return;}
        if(d.entry.steps>=3){const q=list.concat([[b.x,b.y]]);element('polyline',{points:q.map(v=>v.join(',')).join(' '),fill:'none',stroke:'#138576','stroke-width':1.4/scale(),'stroke-dasharray':'2 1'});for(const [cx,cy] of q)element('circle',{cx,cy,r:3/scale(),fill:'#138576'});}
        else if(Math.hypot(a.x-b.x,a.y-b.y)>.35){try{d.shape=d.entry.make(a,b,d.style,paper);typed(d.shape).validate(d.shape,paper);overlay.innerHTML=art.svg(d.shape);}catch{d.shape=null;}}
        guideMark(null,b,h);return;
      }
      if(d.mode==='create'){
        let hit=choose(p,d.idx);p=hit||snap(p);
        const s=d.shape;
        if(d.style){
          const g=d.style.guide;
          if(straight(s.kind)&&['ruler','protractor'].includes(g)||s.kind==='circle'&&g==='compass'){
            const q=constrained(d.point,p,paper,g,d.style.guideLength,d.style.guideStep);
            d.extent=q.valid?q.r:0;s.points=q.points||[[d.point.x,d.point.y],[q.p.x,q.p.y]];
            if(hit&&(!q.p||Math.hypot(q.p.x-hit.x,q.p.y-hit.y)>.001))hit=null;
            overlay.innerHTML=art.svg(s);guideMark(q,p,hit);return;
          }
          const a=[d.point.x,d.point.y],b=shapes.endpoint(a,p,s.kind==='circle'||event.shiftKey&&['rectangle','roundRect','ellipse','rightAngle'].includes(s.kind),paper);
          d.extent=Math.hypot(a[0]-b[0],a[1]-b[1]);s.points=art.points(s.kind,a,b,d.style.sides);
          overlay.innerHTML=art.svg(s);guideMark(null,p,hit);return;
        }
        s.points[1]=shapes.endpoint(s.points[0],p,event.shiftKey&&['rectangle','ellipse'].includes(s.shape),paper);
        overlay.innerHTML=shapes.svg(s);return;
      }
      if(d.mode==='vertex'){
        const hit=choose(p,d.idx);p=hit||snap(p);
        if(d.original.kind==='geometry2d'){try{d.next=QuantumInkGeometry2D.vertex(d.original,d.index,[p.x,p.y],paper);}catch{return;}}
        else d.next={...d.original,points:d.original.points.map((q,i)=>i===d.index?[p.x,p.y]:q)};
        node(d.original.id).setAttribute('visibility','hidden');overlay.innerHTML=art.svg(d.next);guideMark(null,p,hit);return;
      }
      if(d.mode==='marquee'){
        if(d.trace){
          const q=d.trace.at(-1);
          if(Math.hypot(p.x-q.x,p.y-q.y)>=d.step){
            if(d.trace.length>=1024){d.trace=d.trace.filter((_,i)=>!(i%2));d.step*=1.35;}
            d.trace.push(p);
          }
        }
        d.end=p;queuePaint();return;
      }
      const b=d.box;
      if(d.mode==='move'){
        if(settings?.().snap){
          const [x,y]=d.originals[0].points?.[0]||[b.x,b.y],q=snap({x:x+p.x-d.point.x,y:y+p.y-d.point.y});
          p={x:d.point.x+q.x-x,y:d.point.y+q.y-y};
        }
        d.dx=clamp(p.x-d.point.x,Math.min(0,-b.x),Math.max(0,paper.width-b.u));d.dy=clamp(p.y-d.point.y,Math.min(0,-b.y),Math.max(0,paper.height-b.v));
      }else if(d.images.length){
        const corner=d.corner||'se',east=corner.endsWith('e'),south=corner.startsWith('s');
        let k,dx,dy;
        if(d.single){
         const original=QuantumInkImageGeometry.imageCorners(d.single)[['nw','ne','se','sw'].indexOf(corner)];
         const next=QuantumInkImageGeometry.resizeImageCorner(d.single,corner,{x:original.x+p.x-d.point.x,y:original.y+p.y-d.point.y});
         k=next.width/d.single.width;dx=next.x-d.single.x*k;dy=next.y-d.single.y*k;
        }else{
         const {x:ax,y:ay}=d.anchor,vx=(east?1:-1)*(b.u-b.x),vy=(south?1:-1)*(b.v-b.y);
         if(d.limits.max<d.limits.min)return;
         k=clamp(1+((p.x-d.point.x)*vx+(p.y-d.point.y)*vy)/(vx*vx+vy*vy),d.limits.min,d.limits.max);
         dx=ax*(1-k);dy=ay*(1-k);
        }
        // For a group, all affine/SAT limits were computed once at pointerdown.
        try{if(d.single)shifted(d.single,k,k,dx,dy);d.sx=d.sy=k;d.dx=dx;d.dy=dy;}catch{return;}
      }else{
        const ax=d.handle?b.x:b.u,ay=d.handle?b.y:b.v;
        d.sx=Math.max(.01,1+(p.x-d.point.x)/((d.handle?1:-1)*Math.max(.1,b.u-b.x)));
        d.sy=Math.max(.01,1+(p.y-d.point.y)/((d.handle?1:-1)*Math.max(.1,b.v-b.y)));
        if(d.originals.some(typed)){
          const wx=Math.max(.1,b.u-b.x),hy=Math.max(.1,b.v-b.y),k=(d.sx*wx*wx+d.sy*hy*hy)/(wx*wx+hy*hy);d.sx=d.sy=k;
          try{for(const s of d.originals)shifted(s,k,k,ax*(1-k),ay*(1-k));}catch{d.sx=d.sy=1;d.dx=d.dy=0;queuePaint();return;}
        }
        d.dx=ax*(1-d.sx);d.dy=ay*(1-d.sy);
      }
      queuePaint();
    }
    function replace(map){
      const changed=[...map.values()],version=changed.some(s=>s.shape==='art'||s.groupId||art?.tools.includes(s.tool))?3:notebook.model.version;
      QuantumInk.validateModel({version,pages:[{...page(),strokes:changed}]},paper);
      notebook.editPage(pageId,p=>({...p,strokes:p.strokes.map(s=>map.get(s.id)||s)}),version);
      for(const [id,s] of map){const old=node(id),fresh=appendStroke(s);old.replaceWith(fresh);nodes.set(id,fresh);}
    }
    function shifted(s,sx,sy,dx,dy,uniform=false){
      if(typed(s))return typed(s).transform(s,sx,sy,dx,dy,paper);
      if(s.tool==='image')return QuantumInkImages.validate({...s,x:s.x*sx+dx,y:s.y*sy+dy,width:s.width*sx,height:s.height*sy},paper);
      return {...s,...(uniform?{widthMm:clamp(s.widthMm*sx,.1,25),...(s.captureScale?{captureScale:clamp(s.captureScale/sx,.01,100)}:{})}:{}),points:s.points.map(([x,y])=>[clamp(x*sx+dx,0,paper.width),clamp(y*sy+dy,0,paper.height)])};
    }
    function addTyped(obj){typed(obj).validate(obj,paper);notebook.editPage(pageId,p=>({...p,strokes:[...p.strokes,obj]}),3);appendStroke(obj);}
    function defaultAt(entry,p,style){const side=Math.min(35,paper.width*.24,paper.height*.24),x=clamp(p.x,0,paper.width-side),y=clamp(p.y,0,paper.height-side);return entry.make([x,y],[x+side,y+side],style,paper);}
    function attachConstruction(e){const list=items();if(!e.attachTriangle||list.length!==1||list[0].kind!=='geometry2d'||!QuantumInkGeometry2D.triangles.includes(list[0].geom.type))return false;
      const s=list[0];if(!s.geom.derived.includes(e.attachTriangle))replace(new Map([[s.id,QuantumInkGeometry2D.change(s,'geom:derived',e.attachTriangle,paper)]]));handles();return true;}
    function insertAuto(entry,style){
      const m=svg.getScreenCTM();if(!m||m.a<=0||m.d<=0)return false;
      const vb=svg.getBoundingClientRect(),toP=(x,y)=>new DOMPoint(x,y).matrixTransform(m.inverse()),lo=toP(Math.max(0,vb.left),Math.max(0,vb.top)),hi=toP(Math.min(view.innerWidth,vb.right),Math.min(view.innerHeight,vb.bottom));
      const l=Math.max(6,lo.x+3),t=Math.max(6,lo.y+3,(Number(svg.dataset.inkContentEnd)||0)+4),r=Math.min(paper.width-6,hi.x-3),b=Math.min(paper.height-6,hi.y-3);
      if(r<=l||b<=t)return false;const occupied=page().strokes.map(paintedBounds);
      const side=Math.min(35,paper.width*.24,paper.height*.24);
      const probe=doc.createElementNS(svg.namespaceURI,'g');probe.setAttribute('visibility','hidden');svg.append(probe);
      try{const sample=entry.make([l,t],[l+side,t+side],style,paper);probe.innerHTML=art.svg(sample);const bb=probe.getBBox();
        for(let y=t;y+side<=b;y+=5)for(let x=l;x+side<=r;x+=5){const z={x:bb.x+x-l-2,y:bb.y+y-t-2,u:bb.x+bb.width+x-l+2,v:bb.y+bb.height+y-t+2};if(z.x<l-2||z.y<t-2||z.u>r||z.v>b||occupied.some(o=>o.x<z.u&&z.x<o.u&&o.y<z.v&&z.y<o.v))continue;addTyped(entry.make([x,y],[x+side,y+side],style,paper));return true;}return false;}finally{probe.remove();}
    }
    function finish(commit){
      if(!drag)return;
      const d=drag;drag=null;cancelFrame();
      if(d.mode==='catalog'){
        overlay.replaceChildren();if(!commit||shelf.current()!==d.entry)return;
        try{let obj=d.shape;
          if(d.entry.steps>=3){const pts=shelf.points(pageId,d.entry),q=[d.end.x,d.end.y];
            if(pts.some(v=>Math.hypot(v[0]-q[0],v[1]-q[1])<.08)){shelf.note('Точки должны различаться. Укажите следующую точку.');return;}
            pts.push(q);if(pts.length<d.entry.steps){for(const [cx,cy] of pts)element('circle',{cx,cy,r:3/scale(),fill:'#138576'});shelf.showStep(pts.length);return;}
            obj=d.entry.make(pts[0],q,d.style,paper,pts);
            if(QuantumInkGeometry2D.data(obj).warning){pts.pop();shelf.note('Построение вырождено. Измените последнюю точку.');return;}
          }else if(!obj){if(d.entry.guide){shelf.note('Протяните направляющую внутри листа. Для точного размера проверьте настройки привязки.');return;}if(Math.hypot(d.end.x-d.point.x,d.end.y-d.point.y)>.6){shelf.note('Не удалось построить фигуру с такими размерами.');return;}obj=defaultAt(d.entry,d.point,d.style);}
          addTyped(obj);shelf.complete(d.entry);
        }catch(e){shelf.resetPoints();shelf.note(e.message);}return;
      }
      if(d.mode==='create'){
        const s=d.shape,[[x,y],[u,v]]=s.points;
        if(d.style){
          if(commit&&d.extent>.05){art.validate(s,paper);notebook.editPage(pageId,p=>({...p,strokes:[...p.strokes,s]}),3);appendStroke(s);}
        }else if(commit&&(shapes.closed(s.shape)?Math.min(Math.abs(u-x),Math.abs(v-y)):Math.hypot(u-x,v-y))>.05){
          notebook.editPage(pageId,p=>({...p,strokes:[...p.strokes,s]}),2);appendStroke(s);
        }
      }else{
        if(d.mode==='vertex'){
          node(d.original.id).removeAttribute('visibility');
          if(commit&&d.next)replace(new Map([[d.next.id,d.next]]));
          handles();return;
        }
        if(d.groups)ungroup(d.groups);
        if(!commit)selected=d.old;
        else if(d.mode==='marquee'){
          selected=expand(d.trace?(d.centers?centerLassoHits:lassoHits)(d.trace.concat(d.end)):intersect(d.point.x,d.point.y,d.end.x,d.end.y));
          if(d.add)selected=toggle(selected,d.old);
        }else if(d.dx||d.dy||d.sx!==1||d.sy!==1)
          replace(new Map(items().map(s=>[s.id,shifted(s,d.sx,d.sy,d.dx,d.dy,d.images.length>0&&d.mode==='resize')])));
      }
      handles();
    }
    function remove(){if(!selected.size)return;
      notebook.editPage(pageId,p=>({...p,strokes:p.strokes.filter(s=>!selected.has(s.id))}));
      for(const id of selected){node(id)?.remove();nodes.delete(id);}clear();
    }
    function duplicate(){if(!selected.size)return;
      const b=bounds(),dx=b.u+4<=paper.width?4:b.x>=4?-4:0,dy=b.v+4<=paper.height?4:b.y>=4?-4:0;
      const copies=clone(items().map(s=>shifted(s,1,1,dx,dy)));
      notebook.editPage(pageId,p=>({...p,strokes:[...p.strokes,...copies]}));copies.forEach(appendStroke);
      selected=new Set(copies.map(s=>s.id));handles();
    }
    function clone(list){
      const groups=new Map();
      return list.map(s=>{
        if(s.groupId&&!groups.has(s.groupId))groups.set(s.groupId,crypto.randomUUID());
        return {...s,id:crypto.randomUUID(),...(s.groupId?{groupId:groups.get(s.groupId)}:{})};
      });
    }
    function transform(key,value){
      const list=items(),b=bounds(),groupId=crypto.randomUUID(),cx=(b.x+b.u)/2,cy=(b.y+b.v)/2;
      const a=Number(value)*Math.PI/180,C=Math.cos(a),S=Math.sin(a);
      const rotate=([x,y])=>[cx+C*(x-cx)-S*(y-cy),cy+S*(x-cx)+C*(y-cy)];
      function apply(s){
        if(key==='group')return {...s,groupId};
        if(key==='ungroup'){const copy={...s};delete copy.groupId;return copy;}
        if(key==='align'){
          const r=paintedBounds(s),dx={left:b.x-r.x,center:cx-(r.x+r.u)/2,right:b.u-r.u}[value]||0;
          const dy={top:b.y-r.y,middle:cy-(r.y+r.v)/2,bottom:b.v-r.v}[value]||0;
          return shifted(s,1,1,dx,dy);
        }
        if(s.tool==='image'){
          const [x,y]=rotate([s.x+s.width/2,s.y+s.height/2]);
          return {...s,x:x-s.width/2,y:y-s.height/2,rotation:((s.rotation+value)%360+360)%360};
        }
        if(typed(s))return typed(s).rotate(s,[cx,cy],value,paper);
        const obj=s.tool==='shape'?{...art.art(s),...(s.groupId?{groupId:s.groupId}:{})}:s;
        const points=obj.points.map(rotate);
        if(points.some(([x,y])=>x<0||x>paper.width||y<0||y>paper.height))throw Error('Для поворота сместите выделение к центру листа');
        return {...obj,points,...(obj.angle===undefined?{}:{angle:((obj.angle+value)%360+360)%360})};
      }
      replace(new Map(list.map(s=>[s.id,apply(s)])));handles();
    }
    function change(key,value){
      if(key==='recognize'){
        const current=items();if(current.length!==1)return;
        const obj=QuantumInk.recognizeHandwriting(current[0]);
        if(!obj)throw Error('Фигура не распознана. Исходный штрих не изменён.');
        art.validate(obj,paper);replace(new Map([[obj.id,obj]]));handles();return;
      }
      if(['group','ungroup','turn','align'].includes(key)){transform(key,value);return;}
      if(key==='vertex-add'||key==='vertex-drop'){
        const [s]=items();if(!['polygon','polyline'].includes(s.kind))return;
        const points=s.points.slice();
        if(key==='vertex-drop')points.pop();
        else{
          let at=0,length=-1;
          for(let i=0;i<points.length-(s.kind==='polygon'?0:1);i++){
            const [x,y]=points[i],q=points[(i+1)%points.length],d=Math.hypot(q[0]-x,q[1]-y);
            if(d>length){at=i;length=d;}
          }
          const q=points[(at+1)%points.length];points.splice(at+1,0,points[at].map((n,j)=>(n+q[j])/2));
        }
        replace(new Map([[s.id,{...s,points}]]));handles();return;
      }
      const updated=new Map();
      for(const s of items()){
        if(typed(s)){const next=typed(s).change(s,key,value,paper);if(next!==s)updated.set(s.id,next);continue;}
        if(s.tool==='image'){
          let next=s;
          if(key==='rotation')next=QuantumInkImageGeometry.rotateImage(s,value);
          else if(key==='crop')next=QuantumInkImageGeometry.cropImageFrame(s,value);
          else if(key==='imageWidth'){if(!Number.isFinite(value)||value<=0)throw Error('Некорректная ширина');const height=s.height*value/s.width;next={...s,x:s.x+(s.width-value)/2,y:s.y+(s.height-height)/2,width:value,height};}
          if(next!==s)updated.set(s.id,QuantumInkImages.validate(next,paper));
          continue;
        }
        if(['rotation','crop','imageWidth'].includes(key))continue;
        if(s.tool==='shape'&&(s.shape==='art'||Object.hasOwn(art?.defaults||{},key)||value==='dashDot')){
          const next=art.art(s);
          if(['fill','paint','fillAlpha','spacing','hatchWidth','second'].includes(key)&&!art.closed(next.kind))continue;
          if(key==='paint'&&['horizontal','vertical','diagonal','cross'].includes(value))next.angle=value==='horizontal'?0:value==='vertical'?90:45;
          updated.set(s.id,{...next,[key]:value});continue;
        }
        if(key==='opacity'&&s.tool==='pen'){
          updated.set(s.id,{...s,tool:'inkPen',profile:'inkPen-v1',pressure:s.points.map(()=>.5),angle:45,opacity:value});continue;
        }
        if(key==='opacity'&&art?.tools.includes(s.tool)||key==='angle'&&['flat','nib'].includes(s.tool)){
          updated.set(s.id,{...s,[key]:value});continue;
        }
        if(Object.hasOwn(art?.defaults||{},key)&&key!=='opacity')continue;
        if((key==='lineStyle'&&s.tool!=='shape')||(key==='fill'&&!(s.tool==='shape'&&shapes.closed(s.shape)))||(key==='opacity'&&s.tool!=='marker'))continue;
        if(s[key]!==value)updated.set(s.id,{...s,[key]:value});
      }
      if(updated.size){replace(updated);handles();}
    }
    function reorder(action){
      const old=page().strokes,next=QuantumInkImageGeometry.reorderInkObjects(old,selected,action);
      if(next===old)return;
      notebook.editPage(pageId,p=>({...p,strokes:next}));for(const s of next)ink.append(node(s.id));handles();
    }
    function selectIds(ids){selected=new Set(page().strokes.filter(s=>ids.includes(s.id)).map(s=>s.id));handles();}
    return {get marquee(){return drag?.mode==='marquee'},bounds,clone,begin,move,finish,clear,remove,duplicate,change,items,reorder,selectIds,insertAuto,attachConstruction,refresh:handles,all(){selected=new Set(page().strokes.map(s=>s.id));handles();}};
  }
  globalThis.QuantumInkShapeSurface={bind,constrained,anchorIndex};
})();
