/* Quantum Ink. Coordinates and line widths are millimetres. No DOM or storage dependency. */
(() => {
  'use strict';
  const board = globalThis.QuantumInkBoard;
  const profiles = {pen: 'adaptive-pen-v1', marker: 'shared-smooth-centerline-v1'};
  const id = () => crypto.randomUUID();
  const validNumber = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const newPage = (grid = true) => ({id: id(), grid, strokes: []});

  function validateStroke(s, paper) {
    if (!s || (s.opacity!==undefined && (s.tool!=='marker'||!validNumber(s.opacity,.05,1))) || !Object.hasOwn(profiles, s.tool) || s.profile !== profiles[s.tool]&&!exactProfile(s) ||
        !/^#[0-9a-f]{6}$/i.test(s.color) || !validNumber(s.widthMm, 0.1, 25) ||
        !validNumber(s.captureScale, 0.01, 100) || !Array.isArray(s.points) || !s.points.length ||
        s.points.some(p => !Array.isArray(p) || p.length !== 2 ||
          !validNumber(p[0], 0, paper.width) || !validNumber(p[1], 0, paper.height))) {
      throw Error('Некорректный штрих Ink');
    }
    if(exactProfile(s)&&(s.profile==='pressure-pen-v1'&&s.pressure===undefined||s.pressure!==undefined&&(!Array.isArray(s.pressure)||s.pressure.length!==s.points.length||s.pressure.some(v=>!validNumber(v,0,1)))))throw Error('Некорректный нажим ручки Ink');
  }

  function validateModel(model, base = {width:210,height:297}) {
    if (![1,2,3].includes(model?.version) || !Array.isArray(model.pages) || !model.pages.length) throw Error('Некорректный документ Ink');
    const ids = new Set();
    function checkId(value) {
      if (typeof value !== 'string' || !/^[\w-]{1,100}$/.test(value) || ids.has(value)) throw Error('Некорректный ID');
      ids.add(value);
    }
    if(model.newSheet!==undefined||model.printPaper!==undefined){
      if(!base.studio||model.version!==3||model.printPaper!==undefined&&typeof model.printPaper!=='boolean')throw Error('Неверные параметры документа Studio');
      if(model.newSheet!==undefined)QuantumInkPaper.validate(model.newSheet,true);
    }
    for (const page of model.pages) {
      if(page.sheet!==undefined&&(!base.studio||model.version!==3))throw Error('Неверный тип листа');
      if(page.inkPaperStyle!==undefined){if(base.studio)throw Error('Неверная бумага листа банка');QuantumInkPaper.validateStyle(page.inkPaperStyle);}
      const paper=base.studio?QuantumInkPaper.checkPage(page,base):base;
      checkId(page.id);
      if (typeof page.grid !== 'boolean' || !Array.isArray(page.strokes)) throw Error('Некорректная страница Ink');
      for (const stroke of page.strokes) {
        checkId(stroke.id);
        if (stroke.groupId!==undefined&&(model.version!==3||typeof stroke.groupId!=='string'||!/^[\w-]{1,100}$/.test(stroke.groupId)))throw Error('Некорректная группа Ink');
        if (model.version===3&&(globalThis.QuantumInkAppearance?.tools.includes(stroke.tool)||stroke.tool==='shape'&&stroke.shape==='art'))QuantumInkAppearance.validate(stroke,paper);
        else if (model.version >= 2 && stroke.tool === 'shape') QuantumInkShapes.validate(stroke, paper);
        else if (model.version === 3 && stroke.tool === 'image') globalThis.QuantumInkImages.validate(stroke, paper);
        else {if(exactProfile(stroke)&&model.version!==3)throw Error('Неверная версия профиля ручки Ink');validateStroke(stroke, paper);}
      }
    }
    return model;
  }

  function restoreModel(json) { return validateModel(JSON.parse(json)); }

  // Revisions share unchanged pages and strokes. A gesture publishes exactly one revision.
  class Notebook {
    constructor(paper = {width:210,height:297}) {
      this.paper = paper;
      this.model = {version: 1, pages: [newPage()]};
      this.past = [];
      this.future = [];
    }
    commit(model) {
      this.past.push(this.model);
      if (this.past.length > 100) this.past.shift();
      this.future.length = 0;
      this.model = model;
    }
    editPage(pageId, change, version = this.model.version) {
      const page = this.model.pages.find(p => p.id === pageId);
      if (!page) throw Error('Страница не найдена');
      const next = change(page);
      if (next !== page) this.commit({...this.model, version:Math.max(version,this.model.version), pages: this.model.pages.map(p => p === page ? next : p)});
    }
    addPage(grid) {
      const page = newPage(grid);
      this.commit({...this.model, pages: [...this.model.pages, page]});
      return page.id;
    }
    removePage(id) {
      if (this.model.pages.length<=1||!this.model.pages.some(p=>p.id===id))return false;
      this.commit({...this.model,pages:this.model.pages.filter(p=>p.id!==id)});return true;
    }
    undo() {
      if (!this.past.length) return;
      this.future.push(this.model);
      this.model = this.past.pop();
    }
    redo() {
      if (!this.future.length) return;
      this.past.push(this.model);
      this.model = this.future.pop();
    }
    serialize() { return JSON.stringify(this.model); }
    restore(json) { this.commit(restoreModel(json)); }
  }

  function recorder() {
    const commands = [];
    return {
      commands,
      moveTo: (...xy) => commands.push(['M', ...xy]),
      lineTo: (...xy) => commands.push(['L', ...xy]),
      quadraticCurveTo: (...xy) => commands.push(['Q', ...xy]),
      bezierCurveTo: (...xy) => commands.push(['C', ...xy])
    };
  }

  function trace(points, tool, scale, builder) {
    const path = recorder();
    if (points.length <= 2) {
      path.moveTo(...points[0]);
      if (points.length === 2) path.lineTo(...points[1]);
    } else if (tool === 'pen'||tool==='inkPen') {
      if (!builder) {
        builder = new board.AdaptivePenCenterline({scale: 1 / scale});
        for (const point of points) builder.appendConfirmed(point);
      }
      const view = builder.view();
      board.appendAdaptivePenRange(path, view.pointCount, view.pointAt, {moveToStart: true});
    } else {
      const nodes = board.markerPoints(points, scale);
      board.appendSmoothCenterlineRange(path, nodes.length, i => nodes[i], {moveToStart: true, finishAtEndpoint: true});
    }
    return path.commands;
  }

  // Formula capture: fixed screen-space support independent of packet count.
  // Only a short tail is provisional. The tip is always the last real sample.
  class FormulaInkInput {
    constructor(first,scale){this.scale=scale;this.raw=[];this.arc=[];this.sealed=[];this.add(first);}
    add(p){
      if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y))return;
      const prev=this.raw.at(-1),d=prev?Math.hypot(p.x-prev.x,p.y-prev.y)*this.scale:0;
      const pressure=Number.isFinite(p.pressure)?Math.max(0,Math.min(1,p.pressure)):(prev?.pressure??.65);
      if(prev&&d<1e-10)return;
      this.raw.push({x:p.x,y:p.y,t:Number.isFinite(p.time)?p.time:undefined,pressure});
      this.arc.push((this.arc.at(-1)||0)+d);
    }
    sample(s){
      if(s<=0)return this.raw[0];if(s>=this.arc.at(-1))return this.raw.at(-1);
      let lo=1,hi=this.arc.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(this.arc[mid]<s)lo=mid+1;else hi=mid;}
      const a=this.raw[lo-1],b=this.raw[lo],t=(s-this.arc[lo-1])/(this.arc[lo]-this.arc[lo-1]);
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    }
    resolve(i){
      const p=this.raw[i],n=this.raw.length,S=this.arc[i],T=this.arc.at(-1);
      if(i===0||i===n-1||T<3.2)return p;
      const prev=this.raw[i-1],next=this.raw[i+1],elapsed=Number.isFinite(prev.t)&&Number.isFinite(next.t)?next.t-prev.t:16;
      const speed=(this.arc[i+1]-this.arc[i-1])/Math.max(2,elapsed>0?elapsed:16);
      // Alternating digitizer chatter is not a corner: only suppress it if
      // several consecutive samples cross a narrow, forward-running lane.
      // Pair means reject the alternating component without pulling the tip
      // back along the stroke. Endpoints remain real contact coordinates.
      const raw=this.raw,k=this.scale,mid=(a,b)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5});
      const a0=i<3?raw[0]:mid(raw[i-2],raw[i-1]);
      const b0=i+3>=n?raw[n-1]:mid(raw[i+1],raw[i+2]);
      const dx=b0.x-a0.x,dy=b0.y-a0.y,l=Math.hypot(dx,dy);
      if(l*k>2.8){
        const nx=-dy/l,ny=dx/l,tx=dx/l,ty=dy/l,limit=1.55,eps=.015;
        let lastSign=0,flips=0,ok=true,lastU=-Infinity,previousTurn=0;
        for(let j=Math.max(0,i-3);j<=Math.min(n-1,i+3);j++){
          const q=raw[j],x=(q.x-a0.x)*k,y=(q.y-a0.y)*k,u=x*tx+y*ty,r=x*nx+y*ny;
          if(u<lastU-.002||Math.abs(r)>limit){ok=false;break;}lastU=u;
          const sign=Math.abs(r)<eps?0:Math.sign(r);
          if(sign){if(lastSign&&lastSign!==sign)flips++;else if(lastSign===sign)previousTurn++; lastSign=sign;}
        }
        if(ok&&flips>=2&&previousTurn===0){
          const d=(p.x-a0.x)*nx+(p.y-a0.y)*ny;
          return {...p,x:p.x-nx*d,y:p.y-ny*d};
        }
      }
      // A wider spatial fit is safe only while advancing through a narrow
      // corridor whose transverse noise reverses several times; a sustained
      // bend or short corner keeps the fine support. Widths here are CSS px.
      let window=4.8;
      const span=11/(1+.85*speed);
      if(S>=span&&T-S>=span&&span>4.8){
        const a=this.sample(S-span),b=this.sample(S+span),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
        if(len*k>span*1.3){
          const nx=-dy/len,ny=dx/len;let lastSign=0,reversals=0,monotone=true,lastU=-Infinity,peak=0,trend=0;
          for(let j=-4;j<=4;j++){
            const q=this.sample(S+span*j/4),x=(q.x-a.x)*k,y=(q.y-a.y)*k,u=(x*dx+y*dy)/len,d=x*nx+y*ny;
            if(u<lastU-.01)monotone=false;lastU=u;peak=Math.max(peak,Math.abs(d));
            const delta=d-trend,sign=Math.abs(delta)>.08?Math.sign(delta):0;
            if(sign){if(lastSign&&sign!==lastSign)reversals++;lastSign=sign;}trend=d;
          }
          if(monotone&&reversals>=2&&peak<2.5)window=11;
        }
      }
      const support=Math.min(window/(1+.85*speed),S,T-S);
      if(support<.65)return p;
      const a=this.sample(S-support),b=this.sample(S+support);
      const ax=(p.x-a.x)*this.scale,ay=(p.y-a.y)*this.scale,bx=(b.x-p.x)*this.scale,by=(b.y-p.y)*this.scale;
      const la=Math.hypot(ax,ay),lb=Math.hypot(bx,by),X=ax+bx,Y=ay+by,L=Math.hypot(X,Y);
      if(L<support*.35||Math.min(la,lb)<.10)return p; // reversals and tight loops
      const cos=(ax*bx+ay*by)/(la*lb);
      // A real corner survives spatial support as well as a local turn.
      const ux=(p.x-prev.x)*this.scale,uy=(p.y-prev.y)*this.scale,vx=(next.x-p.x)*this.scale,vy=(next.y-p.y)*this.scale;
      const local=(ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy)||1);
      if(cos<.54&&local<.87&&Math.min(la,lb)>support*.55)return p;
      const curveWeight=cos<.76?.35:cos<.9?.65:1,nx=-Y/L,ny=X/L;
      let total=0,weight=0;
      for(let j=-5;j<=5;j++){
        const w=Math.exp(-.5*(j/2.5)**2),q=this.sample(S+j*support/5);
        total+=w*((q.x-p.x)*nx+(q.y-p.y)*ny)*this.scale;weight+=w;
      }
      const cap=1.35/(1+.75*speed),correction=Math.max(-cap,Math.min(cap,total/weight*.98*curveWeight));
      return {...p,x:p.x+nx*correction/this.scale,y:p.y+ny*correction/this.scale};
    }
    view(){
      // Immutable prefix; preview and finish use exactly the same evaluator.
      const stop=this.arc.at(-1)-11;
      while(this.sealed.length<this.raw.length-3&&this.arc[this.sealed.length]<=stop)this.sealed.push(this.resolve(this.sealed.length));
      const tail=[];for(let i=this.sealed.length;i<this.raw.length;i++)tail.push(this.resolve(i));
      return this.sealed.concat(tail);
    }
  }
  const exactProfile=s=>s?.tool==='pen'&&['formula-pen-v1','pressure-pen-v1'].includes(s.profile);
  const exactCommands=pts=>pts.map((p,i)=>[i?'L':'M',...p]);
  // One nonzero-filled sweep for an opt-in pressure pen, preserving corners.
  function pressurePen(stroke){
    const {points,pressure,color,widthMm:w}=stroke,rad=i=>w/2*(.4+.6*pressure[i]),fmt=n=>Math.round(n*1e5)/1e5;
    const xy=(x,y)=>fmt(x)+' '+fmt(y);let d='';
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],r=rad(i);
      d+='M'+xy(x+r,y)+'A'+fmt(r)+' '+fmt(r)+' 0 1 1 '+xy(x-r,y)+'A'+fmt(r)+' '+fmt(r)+' 0 1 1 '+xy(x+r,y)+'Z';
      if(i){const [a,b]=points[i-1],u=x-a,v=y-b,L=Math.hypot(u,v),r0=rad(i-1);if(L>1e-10){
        const nx=-v/L,ny=u/L;
        d+='M'+xy(a-nx*r0,b-ny*r0)+'L'+xy(x-nx*r,y-ny*r)+'L'+xy(x+nx*r,y+ny*r)+'L'+xy(a+nx*r0,b+ny*r0)+'Z';
      }}
    }
    return '<path d="'+d+'" fill="'+color+'" fill-rule="nonzero"/>';
  }
  class Gesture {
    constructor(tool, color, widthMm, captureScale, start, paper = {width:210,height:297}) {
      this.paper = paper;
      this.style = {id: id(), tool, profile: profiles[tool], color, widthMm, captureScale};
      this.pro=globalThis.QuantumInkAppearance?.tools.includes(tool);
      if(this.pro)Object.assign(this.style,{profile:tool+(['brush','nib'].includes(tool)?'-v2':'-v1'),opacity:1,angle:45});
      this.start = start;
      this.line = false;
      this.reset([start]);
    }
    configure({stabilization=0,pressureCurve='flat',pressureSource=false}={}){
      this.stabilization=stabilization;this.usePressure=this.style.tool==='pen'&&pressureSource&&pressureCurve!=='flat';
      if(this.usePressure)this.pressure=[this.start.pressure??.65];
      this.ensureFormula();return this;
    }
    ensureFormula(){
      if(this.formula||this.stabilization!==3&&!this.usePressure)return;
      if(this.style.tool==='pen'){this.style.profile=this.stabilization===3?'formula-pen-v1':'pressure-pen-v1';this.version=3;}
      if(this.stabilization===3)this.formula=new FormulaInkInput(this.start,this.style.captureScale);
    }
    reset(points) {
      const scale = this.style.captureScale;
      if(this.pro||this.usePressure)this.pressure=[points[0].pressure??(this.pro?(this.style.tool==='brush'?.8:.35):.65)];
      if(this.formula)this.formula=new FormulaInkInput(points[0],scale);
      this.input = new board.DirectCanonicalStrokeInput(points[0], {
        zoom: scale, minimumDistanceCss: this.style.tool === 'marker' ? board.HIGHLIGHTER_DIRECT_MINIMUM_DISTANCE_CSS : 0
      });
      this.builder = this.style.tool === 'pen' ? new board.AdaptivePenCenterline({scale: 1 / scale}) : null;
      this.builder?.appendConfirmed([points[0].x, points[0].y]);
      for (const p of points.slice(1)) this.append(p);
    }
    append(p) {
      if(this.formula){this.formula.add(p);return;}
      if (this.input.append(p)) {
        const last = this.input.points.at(-1);
        if(this.pro||this.usePressure){
          const i=this.input.points.length-1,prev=this.input.points[Math.max(0,i-1)];
          if(!this.pressure)this.pressure=[this.start.pressure??.65];
          this.pressure[i]=p.pressure??(this.pro?(this.style.tool==='brush'?.8:Math.max(.35,.91-.07*Math.hypot(last.x-prev.x,last.y-prev.y))):(this.pressure[i-1]??.65));
        }
        this.builder?.appendConfirmed([last.x, last.y]);
      }
    }
    // Optional capture-only damping. Its error is bounded in screen pixels and
    // decays for long movements; nothing waits on a timer or changes old strokes.
    stabilize(p,terminal) {
      const strength=this.stabilization;
      if(!strength||strength===3)return p;
      const prev=this.filtered||this.start,k=this.style.captureScale;
      if(terminal){this.filtered=p;return p;}
      const dx=p.x-prev.x,dy=p.y-prev.y,d=Math.hypot(dx,dy)*k;
      if(!d)return p;
      const cap=strength===2?2.3:1.15;
      const lag=Math.min(cap,d*(strength===2?.70:.47))/(1+(d/7)**2);
      return this.filtered={...p,x:p.x-dx*lag/d,y:p.y-dy*lag/d};
    }
    move(p, {shiftKey = false, altKey = false, terminal = false} = {}) {
      this.ensureFormula();
      if (shiftKey || altKey) {
        this.line = true;this.filtered=p;
        this.end = board.penLineEndpoint(this.start, p, shiftKey);
      } else {
        if (this.line) this.reset([this.start, this.end]);
        this.line = false;
        this.append(this.stabilize(p,terminal));
      }
    }
    points() {
      const pts = this.line ? [this.start, this.end] : this.formula?this.formula.view():this.input.points;
      const bounded = pts.map(p => [Math.max(0, Math.min(this.paper.width, p.x)), Math.max(0, Math.min(this.paper.height, p.y))]);
      return bounded.length === 2 && bounded[0].every((v,i) => v === bounded[1][i]) ? bounded.slice(0,1) : bounded;
    }
    preview() { return exactProfile(this.style)?exactCommands(this.points()):trace(this.points(),this.style.tool,this.style.captureScale,this.formula?null:this.builder); }
    finish() {
      const points=this.points(),s={...this.style,points};
      if(this.pro||this.usePressure)s.pressure=this.line?points.map(()=>this.start.pressure??.65):this.formula?this.formula.view().slice(0,points.length).map(p=>p.pressure):(this.pressure||[this.start.pressure??.65]).slice(0,points.length);
      return s;
    }
  }

  const paths = new WeakMap();
  function commands(stroke) {
    if (!paths.has(stroke)) paths.set(stroke, exactProfile(stroke)?exactCommands(stroke.points):trace(stroke.points, stroke.tool, stroke.captureScale));
    return paths.get(stroke);
  }
  function strokeSVG(stroke, path) {
    if(exactProfile(stroke)&&stroke.pressure)return pressurePen(stroke);
    if(globalThis.QuantumInkAppearance?.modern(stroke))return QuantumInkAppearance.stroke(stroke);
    path??=commands(stroke);
    if(globalThis.QuantumInkAppearance?.tools.includes(stroke.tool))return QuantumInkAppearance.stroke(stroke,path);
    const marker = stroke.tool === 'marker' ? ' opacity="'+(stroke.opacity??.5)+'" style="mix-blend-mode:multiply"' : '';
    if (path.length === 1) {
      return '<circle cx="'+path[0][1]+'" cy="'+path[0][2]+'" r="'+stroke.widthMm/2+'" fill="'+stroke.color+'"'+marker+'/>';
    }
    return '<path d="'+path.map(cmd => cmd.join(' ')).join(' ')+'" stroke="'+stroke.color+'" stroke-width="'+stroke.widthMm+
      '" stroke-linecap="round" stroke-linejoin="round" fill="none"'+marker+'/>';
  }

  // Subdivide Béziers until their control polygon fits a 0.02 mm corridor.
  // Hit testing then follows the painted curve, including its round caps.
  const polylines = new WeakMap();
  function flatten(path) {
    const result = [];
    function subdivide(polygon) {
      const start = polygon[0], end = polygon.at(-1);
      const flat = polygon.slice(1,-1).every(p => board.distanceBetweenSegmentsSquared(p,p,start,end) <= 0.02 ** 2);
      if (flat) { result.push(end); return; }
      const left = [start], right = [end];
      let row = polygon;
      while (row.length > 1) {
        row = row.slice(1).map((p,i) => ({x:(p.x+row[i].x)/2, y:(p.y+row[i].y)/2}));
        left.push(row[0]); right.push(row.at(-1));
      }
      subdivide(left); subdivide(right.reverse());
    }
    for (const [op,...coords] of path) {
      const points = [];
      for (let i=0; i<coords.length; i+=2) points.push({x:coords[i], y:coords[i+1]});
      if (op === 'M' || op === 'L') result.push(points[0]);
      else subdivide([result.at(-1), ...points]);
    }
    return result;
  }
  function strokeInRect(stroke,rect){
    if (!polylines.has(stroke)) polylines.set(stroke, flatten(commands(stroke)));
    const points=polylines.get(stroke);
    const inside=p=>p.x>=rect.x&&p.x<=rect.u&&p.y>=rect.y&&p.y<=rect.v;
    if(points.some(inside))return true;
    const corners=[{x:rect.x,y:rect.y},{x:rect.u,y:rect.y},{x:rect.u,y:rect.v},{x:rect.x,y:rect.v}];
    const radius=stroke.widthMm/2+.02;
    return points.some((p,i)=>{
      const q=points[Math.max(0,i-1)];
      if(Math.max(p.x,q.x)+radius<rect.x||Math.min(p.x,q.x)-radius>rect.u||
         Math.max(p.y,q.y)+radius<rect.y||Math.min(p.y,q.y)-radius>rect.v)return false;
      return corners.some((a,j)=>board.distanceBetweenSegmentsSquared(p,q,a,corners[(j+1)%4])<=radius*radius);
    });
  }
  // Ordinary adaptive-pen coordinates stay in the raw support envelope:
  // AdaptivePenCenterline._point clamps to it; PCHIP derivatives are monotone
  // per coordinate. Reject only a separated swept AABB, including round caps.
  // Other profiles do not inherit that proof; retain their exact old hit path.
  const penEnvelopes=new WeakMap();
  function penOutsideSweep(stroke,from,to,radius){
    if(stroke.tool!=='pen'&&stroke.tool!=='inkPen')return false;
    let box=penEnvelopes.get(stroke);
    if(!box){
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(const [x,y] of stroke.points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
      box={l,r,t,b};penEnvelopes.set(stroke,box);
    }
    const pad=radius+stroke.widthMm/2+1e-6;
    return Math.max(from.x,to.x)+pad<box.l||Math.min(from.x,to.x)-pad>box.r||
      Math.max(from.y,to.y)+pad<box.t||Math.min(from.y,to.y)-pad>box.b;
  }
  function hitStroke(stroke, from, to, radius) {
    if(penOutsideSweep(stroke,from,to,radius))return false;
    if (!polylines.has(stroke)) polylines.set(stroke, flatten(commands(stroke)));
    const points = polylines.get(stroke);
    return points.some((p,i) => board.distanceBetweenSegmentsSquared(from,to,points[Math.max(0,i-1)],p) <= (radius + stroke.widthMm/2)**2);
  }

  // Publication consumes one stroke at a time; retaining every command stream
  // in the editing cache unnecessarily keeps the entire expanded document alive.
  // Carve the swept eraser capsule out of recorded handwriting, not out of the
  // document's SVG. Split pieces keep their editable tool, pressure and group.
  // This is centreline editing with allowance for the nominal pen radius,
  // not raster masking of the pressure-dependent edge.
  const eraseBounds=new WeakMap();
  function clipHandwriting(stroke,a,b,radius,pressureAware=false){
    const pts=stroke.points;if(!pts?.length)return null;
    const r=radius+stroke.widthMm/2;
    let box=eraseBounds.get(stroke);
    if(!box){let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity;for(const [i,j] of pts){x=Math.min(x,i);u=Math.max(u,i);y=Math.min(y,j);v=Math.max(v,j);}eraseBounds.set(stroke,box={x,y,u,v});}
    if(Math.max(a.x,b.x)+r<box.x||Math.min(a.x,b.x)-r>box.u||Math.max(a.y,b.y)+r<box.y||Math.min(a.y,b.y)-r>box.v)return null;
    const ex=b.x-a.x,ey=b.y-a.y,len=Math.hypot(ex,ey),nx=len?ex/len:0,ny=len?ey/len:0;
    function segment(p,q){
      const x=p[0],y=p[1],dx=q[0]-x,dy=q[1]-y,d=dx*dx+dy*dy;
      if(d<1e-18){
        const h=Math.min(len,Math.max(0,(x-a.x)*nx+(y-a.y)*ny));
        return Math.hypot(x-a.x-nx*h,y-a.y-ny*h)<=r?[0,1]:null;
      }
      let lo=2,hi=-1;
      const take=(m,n)=>{m=Math.max(0,m);n=Math.min(1,n);if(n-m>1e-9){lo=Math.min(lo,m);hi=Math.max(hi,n);}};
      function disk(c){
        const ox=x-c.x,oy=y-c.y,t=-(ox*dx+oy*dy)/d,cross=ox*dy-oy*dx,dt2=(r*r-cross*cross/d)/d;
        if(dt2>0){const dt=Math.sqrt(dt2);take(t-dt,t+dt);}
      }
      disk(a);
      if(len){
        disk(b);let m=0,n=1;
        const slab=(origin,dir,min,max)=>{
          if(Math.abs(dir)<1e-12){if(origin<min||origin>max)n=-1;return;}
          const u=(min-origin)/dir,v=(max-origin)/dir;m=Math.max(m,Math.min(u,v));n=Math.min(n,Math.max(u,v));
        };
        slab((x-a.x)*nx+(y-a.y)*ny,dx*nx+dy*ny,0,len);
        slab(-(x-a.x)*ny+(y-a.y)*nx,-dx*ny+dy*nx,-r,r);take(m,n);
      }
      return hi>=lo?[lo,hi]:null;
    }
    function pressureSegment(p,q,p0,p1){
      // A varying brush radius along a capture segment. Split at the capsule's caps,
      // then solve distance(t)^2 - (eraser + interpolated brush radius)^2 = 0.
      // No division by a tiny pressure slope or dense uniform resampling.
      const x=p[0]-a.x,y=p[1]-a.y,dx=q[0]-p[0],dy=q[1]-p[1];
      const base=exactProfile(stroke)?.4:.1,span=1-base,R=radius+stroke.widthMm*.5*(base+span*p0),slope=stroke.widthMm*.5*span*(p1-p0);
      const k=x*nx+y*ny,h=dx*nx+dy*ny,breaks=[0,1];
      if(len&&Math.abs(h)>1e-12)for(const e of [0,len]){const v=(e-k)/h;if(v>0&&v<1)breaks.push(v);}
      breaks.sort((i,j)=>i-j);let lo=2,hi=-1;
      for(let i=1;i<breaks.length;i++){
        const m=breaks[i-1],n=breaks[i],mid=(m+n)/2,projection=k+h*mid;
        let X=x,Y=y,U=dx,V=dy;
        if(len&&projection>=len){X-=b.x-a.x;Y-=b.y-a.y;}
        else if(len&&projection>=0){X-=k*nx;Y-=k*ny;U-=h*nx;V-=h*ny;}
        const A=U*U+V*V-slope*slope,B=2*(X*U+Y*V-R*slope),C=X*X+Y*Y-R*R,roots=[m,n];
        if(Math.abs(A)<1e-12){if(Math.abs(B)>1e-12)roots.push(-C/B);}
        else{const delta=B*B-4*A*C;if(delta>=0){const v=-.5*(B+(B<0?-1:1)*Math.sqrt(delta));if(Math.abs(v)>1e-15)roots.push(v/A,C/v);else roots.push(-B/(2*A));}}
        const knots=roots.filter(t=>t>=m&&t<=n).sort((a,b)=>a-b);
        for(let j=1;j<knots.length;j++){const start=knots[j-1],end=knots[j],t=(start+end)/2;if(end-start>1e-9&&(A*t+B)*t+C<=0){lo=Math.min(lo,start);hi=Math.max(hi,end);}}
      }
      return hi>=lo?[lo,hi]:null;
    }
    const profile=pressureAware&&(stroke.profile==='brush-v2'||exactProfile(stroke))&&Array.isArray(stroke.pressure);
    const cutAt=(i,j)=>profile&&(stroke.pressure[i]!==1||stroke.pressure[j]!==1)?pressureSegment(pts[i],pts[j],stroke.pressure[i],stroke.pressure[j]):segment(pts[i],pts[j]);
    if(pts.length===1)return cutAt(0,0)?[]:null;
    const intervals=[];let cut=false;
    for(let i=1;i<pts.length;i++){const hit=cutAt(i-1,i);intervals.push(hit);if(hit)cut=true;}
    if(!cut)return null;
    const result=[];let path=[],pressure=[];
    function point(i,t){
      const p=pts[i],q=pts[i+1],v=t===0?p:t===1?q:[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
      if(path.length&&path.at(-1)[0]===v[0]&&path.at(-1)[1]===v[1])return;
      path.push(v);if(stroke.pressure){const k=stroke.pressure;pressure.push(k[i]+(k[i+1]-k[i])*t);}
    }
    function finishPart(){
      if(path.length)result.push({...stroke,id:result.length?id():stroke.id,points:path,...(stroke.pressure?{pressure}:{})});
      path=[];pressure=[];
    }
    intervals.forEach((v,i)=>{
      if(!v){point(i,0);point(i,1);return;}
      if(v[0]>1e-9){point(i,0);point(i,v[0]);}finishPart();
      if(v[1]<1-1e-9){point(i,v[1]);point(i,1);}
    });
    finishPart();return result;
  }
  // Classify only an explicit selection on request. Never rewrite handwriting during capture.
  // Resample in arc length so tablet event frequency cannot determine the recognised shape.
  // One open stroke can describe an arrow by tracing shaft, wing, tip, other wing.
  function recognizeHandwriting(s){
    if(!['pen','inkPen','pencil','brush','nib','marker','flat'].includes(s?.tool)||!s.points?.length)return null;
    const raw=s.points,D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),seg=(p,a,b)=>{
      const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);};
    let len=0;const marks=[0];for(let i=1;i<raw.length;i++){len+=D(raw[i-1],raw[i]);marks.push(len);}
    if(len<5||len>2400)return null;
    let j=1;const pts=Array.from({length:97},(_,i)=>{if(!i)return raw[0];if(i===96)return raw.at(-1);
      const d=len*i/96;while(j<marks.length-1&&marks[j]<d)j++;const t=(d-marks[j-1])/(marks[j]-marks[j-1]||1);
      return raw[j].map((n,k)=>raw[j-1][k]+(n-raw[j-1][k])*t);});
    const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]),l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y),span=Math.hypot(r-l,b-t);
    if(span<4)return null;
    const shape=(kind,points)=>({...QuantumInkAppearance.defaults,opacity:s.opacity??1,id:s.id,tool:'shape',shape:'art',kind,color:s.color,widthMm:s.widthMm,lineStyle:'solid',fill:null,points,...(s.groupId?{groupId:s.groupId}:{})});
    const a=pts[0],z=pts.at(-1);
    if(D(a,z)>.94*len&&pts.every(p=>seg(p,a,z)<Math.max(.35,span*.035)))return shape('line',[a,z]);
    const simplify=(arr,eps)=>{
      if(arr.length<3)return arr;let d=eps,k=-1;for(let i=1;i<arr.length-1;i++){const v=seg(arr[i],arr[0],arr.at(-1));if(v>d){k=i;d=v;}}
      return k<0?[arr[0],arr.at(-1)]:simplify(arr.slice(0,k+1),eps).slice(0,-1).concat(simplify(arr.slice(k),eps));
    };
    if(D(a,z)>span*.14){
      const p=simplify(pts,Math.max(.5,.04*span));if(p.length!==5)return null;
      const [u,h,w,h2,v]=p,L=D(u,h);if(L<span*.72||D(h,h2)>.10*L)return null;
      const ax=(h[0]-u[0])/L,ay=(h[1]-u[1])/L;
      const wings=[w,v].map(q=>[(q[0]-h[0])*ax+(q[1]-h[1])*ay,-(q[0]-h[0])*ay+(q[1]-h[1])*ax]);
      if(wings.some(([along,across])=>along>-.05*L||along<-.55*L||Math.abs(across)<.04*L||Math.abs(across)>.35*L)||wings[0][1]*wings[1][1]>=0)return null;
      return shape('arrow',[u,h]);
    }
    const cx=(l+r)/2,cy=(t+b)/2,rad=(r-l+b-t)/4;
    if(Math.min(r-l,b-t)/Math.max(r-l,b-t)>.85&&len/(2*Math.PI*rad)>.87&&len/(2*Math.PI*rad)<1.14&&
       pts.every(p=>Math.abs(D(p,[cx,cy])-rad)<.105*rad)){
      return shape('circle',[[cx-rad,cy-rad],[cx+rad,cy-rad],[cx+rad,cy+rad],[cx-rad,cy+rad]]);
    }
    // Split a closed ring at distant support points before simplifying both arcs.
    const ring=pts.slice(0,-1),far=i=>ring.reduce((m,p,j)=>D(p,ring[i])>D(ring[m],ring[i])?j:m,0);
    let i=far(0),k=far(i);if(i>k)[i,k]=[k,i];
    const eps=Math.max(.6,.045*span),corners=simplify(ring.slice(i,k+1),eps).slice(0,-1).concat(simplify([...ring.slice(k),...ring.slice(0,i+1)],eps).slice(0,-1));
    if(![3,4].includes(corners.length))return null;
    const edge=corners.map((p,j)=>D(p,corners[(j+1)%corners.length])),perim=edge.reduce((m,n)=>m+n,0);
    if(Math.min(...edge)<.12*span||Math.abs(len/perim-1)>.14)return null;
    let area=0;for(let j=0;j<corners.length;j++){const p=corners[j],q=corners[(j+1)%corners.length];area+=p[0]*q[1]-p[1]*q[0];}
    if(Math.abs(area)<.12*span*span)return null;
    if(corners.length===3)return shape('triangle',corners);
    for(let n=0;n<4;n++){const p=corners[n],q=corners[(n+1)%4],v=corners[(n+2)%4];if(Math.abs((p[0]-q[0])*(v[0]-q[0])+(p[1]-q[1])*(v[1]-q[1]))>.23*edge[n]*edge[(n+1)%4])return null;}
    const [p,q,h,v]=corners,ux=q[0]-p[0]+h[0]-v[0],uy=q[1]-p[1]+h[1]-v[1],norm=Math.hypot(ux,uy);
    if(norm<1)return null;
    const C=ux/norm,S=uy/norm,sg=Math.sign(area),X=corners.reduce((m,n)=>m+n[0]/4,0),Y=corners.reduce((m,n)=>m+n[1]/4,0),w=(edge[0]+edge[2])/4,H=(edge[1]+edge[3])/4;
    return shape('rectangle',[[-w,-H],[w,-H],[w,H],[-w,H]].map(([i,j])=>[X+C*i-S*sg*j,Y+S*i+C*sg*j]));
  }
  function publishStroke(stroke) {
    if (stroke.tool === 'shape') return QuantumInkShapes.svg(stroke);
    if (stroke.tool === 'image') throw Error('Для публикации изображения требуется ресурс Ink');
    if(exactProfile(stroke)||globalThis.QuantumInkAppearance?.modern(stroke))return strokeSVG(stroke);
    return strokeSVG(stroke, trace(stroke.points,stroke.tool,stroke.captureScale));
  }
  globalThis.QuantumInk = Object.freeze({Notebook, Gesture, commands, strokeSVG, publishStroke, strokeInRect, hitStroke, clipHandwriting, recognizeHandwriting, validateModel, restoreModel});
})();
