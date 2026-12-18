/* Finite-page adaptation of Board SelectTool: transforms start from a frozen
 * baseline. Handles precede dragging the group box, then object hits / marquee. */
(() => {
  function bind({svg,ink,page,notebook,pageId,appendStroke,settings}){
    const paper=notebook.paper.studio?QuantumInkPaper.size(page(),notebook.paper):notebook.paper,art=globalThis.QuantumInkAppearance;
    function snap(p){
      if(!settings?.().snap)return p;
      return {x:Math.min(paper.width,Math.round(p.x/5)*5),y:Math.min(paper.height,Math.round(p.y/5)*5)};
    }
    function expand(ids){
      const groups=new Set(page().strokes.filter(s=>ids.has(s.id)&&s.groupId).map(s=>s.groupId));
      if(groups.size)for(const s of page().strokes)if(groups.has(s.groupId))ids.add(s.id);
      return ids;
    }
    const doc=svg.ownerDocument, shapes=QuantumInkShapes;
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
        const editable=list.length===1&&list[0].shape==='art'&&settings?.().advanced;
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
      const hits=new Set(),boundaryShapes=[];
      for(const s of page().strokes){
        const b=paintedBounds(s);
        if(b.u<rect.x||b.x>rect.u||b.v<rect.y||b.y>rect.v)continue;
        if(b.x>=rect.x&&b.u<=rect.u&&b.y>=rect.y&&b.v<=rect.v){hits.add(s.id);continue;}
        if(s.tool==='image'){if(QuantumInkImageGeometry.imageInRect(s,rect))hits.add(s.id);}
        else if(s.tool!=='shape'&&!['brush','nib','flat'].includes(s.tool)){if(QuantumInk.strokeInRect(s,rect))hits.add(s.id);}
        else boundaryShapes.push(s);
      }
      if(boundaryShapes.length){
        // Keep the existing renderer's painted shape intersection semantics.
        const m=svg.getCTM(),r=svg.createSVGRect();
        r.x=rect.x*m.a+m.e;r.y=rect.y*m.d+m.f;
        r.width=Math.max(.001,(rect.u-rect.x)*m.a);r.height=Math.max(.001,(rect.v-rect.y)*m.d);
        const svgHits=new Set();
        for(const el of svg.getIntersectionList(r,null)){
          const owner=el.parentElement;
          if(owner?.parentElement===ink&&el===owner.firstElementChild)svgHits.add(owner.dataset.stroke);
        }
        for(const s of boundaryShapes){
          const b=node(s.id).firstElementChild.getBBox();
          if((b.x>=rect.x&&b.y>=rect.y&&b.x+b.width<=rect.u&&b.y+b.height<=rect.v)||svgHits.has(s.id))hits.add(s.id);
        }
      }
      // Preserve paint order for click hit resolution (last object wins).
      return new Set(page().strokes.filter(s=>hits.has(s.id)).map(s=>s.id));
    }
    function paintMarquee(d){
      const p=d.end||d.point,k=scale(),r=d.rect;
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
      if(s.tool==='shape')point=snap(point);
      const {x,y}=point;
      if(s.tool==='shape'){
        if(s.advanced){
          clear();drag={mode:'create',point,style:s,shape:art.art({...s,id:crypto.randomUUID(),fill:art.closed(s.shape)?s.fill:null,points:[[x,y],[x,y]]})};return;
        }
        clear();drag={mode:'create',point,shape:{id:crypto.randomUUID(),tool:'shape',shape:s.shape,color:s.color,widthMm:s.widthMm,
          lineStyle:s.lineStyle||'solid',fill:shapes.closed(s.shape)?s.fill:null,points:[[x,y],[x,y]]}};return;
      }
      const old=new Set(selected),b=bounds(),handle=event.target.closest('[data-handle]');
      const vertex=event.target.closest('[data-vertex]');
      if(vertex&&items().length===1){const original=items()[0];drag={mode:'vertex',old,original,index:Number(vertex.dataset.vertex)};return;}
      const prior=items(),singleBefore=prior.length===1&&prior[0].tool==='image'?prior[0]:null;
      const inside=b&&(singleBefore?QuantumInkImageGeometry.imageInRect(singleBefore,{x,y,u:x,v:y}):x>=b.x&&x<=b.u&&y>=b.y&&y<=b.v);
      if(!handle && (!inside||event.shiftKey)){
        const tol=5/scale(),hits=intersect(x-tol,y-tol,x+tol,y+tol);
        const id=[...hits].at(-1)||event.target.closest('[data-shape]')?.dataset.stroke;
        if(!id){if(!event.shiftKey)clear();overlay.replaceChildren();
          drag={mode:'marquee',old,point,end:point,add:event.shiftKey,rect:element('rect',{x,y,width:0,height:0,fill:'#168465','fill-opacity':.14,stroke:'#168465','stroke-width':1/scale(),'data-marquee':''})};return;}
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
      if(d.mode==='create'){
        p=snap(p);
        const s=d.shape;
        if(d.style){
          const a=[d.point.x,d.point.y],b=shapes.endpoint(a,p,s.kind==='circle'||event.shiftKey&&['rectangle','roundRect','ellipse','rightAngle'].includes(s.kind),paper);
          d.extent=Math.hypot(a[0]-b[0],a[1]-b[1]);s.points=art.points(s.kind,a,b,d.style.sides);
          overlay.innerHTML=art.svg(s);return;
        }
        s.points[1]=shapes.endpoint(s.points[0],p,event.shiftKey&&['rectangle','ellipse'].includes(s.shape),paper);
        overlay.innerHTML=shapes.svg(s);return;
      }
      if(d.mode==='vertex'){
        p=snap(p);d.next={...d.original,points:d.original.points.map((q,i)=>i===d.index?[p.x,p.y]:q)};
        node(d.original.id).setAttribute('visibility','hidden');overlay.innerHTML=art.svg(d.next);return;
      }
      if(d.mode==='marquee'){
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
      if(s.tool==='image')return QuantumInkImages.validate({...s,x:s.x*sx+dx,y:s.y*sy+dy,width:s.width*sx,height:s.height*sy},paper);
      return {...s,...(uniform?{widthMm:clamp(s.widthMm*sx,.1,25),...(s.captureScale?{captureScale:clamp(s.captureScale/sx,.01,100)}:{})}:{}),points:s.points.map(([x,y])=>[clamp(x*sx+dx,0,paper.width),clamp(y*sy+dy,0,paper.height)])};
    }
    function finish(commit){
      if(!drag)return;
      const d=drag;drag=null;cancelFrame();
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
          selected=expand(intersect(d.point.x,d.point.y,d.end.x,d.end.y));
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
        const obj=s.tool==='shape'?art.art(s):s;
        const points=obj.points.map(rotate);
        if(points.some(([x,y])=>x<0||x>paper.width||y<0||y>paper.height))throw Error('Для поворота сместите выделение к центру листа');
        return {...obj,points,...(obj.angle===undefined?{}:{angle:((obj.angle+value)%360+360)%360})};
      }
      replace(new Map(list.map(s=>[s.id,apply(s)])));handles();
    }
    function change(key,value){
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
    return {get marquee(){return drag?.mode==='marquee'},bounds,clone,begin,move,finish,clear,remove,duplicate,change,items,reorder,selectIds,refresh:handles,all(){selected=new Set(page().strokes.map(s=>s.id));handles();}};
  }
  globalThis.QuantumInkShapeSurface={bind};
})();
