/* Quantum Ink. Coordinates and line widths are millimetres. No DOM or storage dependency. */
(() => {
  'use strict';
  const board = globalThis.QuantumInkBoard;
  const profiles = {pen: 'adaptive-pen-v1', marker: 'shared-smooth-centerline-v1'};
  const id = () => crypto.randomUUID();
  const validNumber = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const newPage = (grid = true) => ({id: id(), grid, strokes: []});

  function validateStroke(s, paper) {
    if (!s || (s.opacity!==undefined && (s.tool!=='marker'||!validNumber(s.opacity,.05,1))) || !Object.hasOwn(profiles, s.tool) || s.profile !== profiles[s.tool] ||
        !/^#[0-9a-f]{6}$/i.test(s.color) || !validNumber(s.widthMm, 0.1, 25) ||
        !validNumber(s.captureScale, 0.01, 100) || !Array.isArray(s.points) || !s.points.length ||
        s.points.some(p => !Array.isArray(p) || p.length !== 2 ||
          !validNumber(p[0], 0, paper.width) || !validNumber(p[1], 0, paper.height))) {
      throw Error('Некорректный штрих Ink');
    }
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
      const paper=base.studio?QuantumInkPaper.checkPage(page,base):base;
      checkId(page.id);
      if (typeof page.grid !== 'boolean' || !Array.isArray(page.strokes)) throw Error('Некорректная страница Ink');
      for (const stroke of page.strokes) {
        checkId(stroke.id);
        if (stroke.groupId!==undefined&&(model.version!==3||typeof stroke.groupId!=='string'||!/^[\w-]{1,100}$/.test(stroke.groupId)))throw Error('Некорректная группа Ink');
        if (model.version===3&&(globalThis.QuantumInkAppearance?.tools.includes(stroke.tool)||stroke.tool==='shape'&&stroke.shape==='art'))QuantumInkAppearance.validate(stroke,paper);
        else if (model.version >= 2 && stroke.tool === 'shape') QuantumInkShapes.validate(stroke, paper);
        else if (model.version === 3 && stroke.tool === 'image') globalThis.QuantumInkImages.validate(stroke, paper);
        else validateStroke(stroke, paper);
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
    reset(points) {
      const scale = this.style.captureScale;
      if(this.pro)this.pressure=[points[0].pressure??(this.style.tool==='brush'?.8:.35)];
      this.input = new board.DirectCanonicalStrokeInput(points[0], {
        zoom: scale, minimumDistanceCss: this.style.tool === 'marker' ? board.HIGHLIGHTER_DIRECT_MINIMUM_DISTANCE_CSS : 0
      });
      this.builder = this.style.tool === 'pen' ? new board.AdaptivePenCenterline({scale: 1 / scale}) : null;
      this.builder?.appendConfirmed([points[0].x, points[0].y]);
      for (const p of points.slice(1)) this.append(p);
    }
    append(p) {
      if (this.input.append(p)) {
        const last = this.input.points.at(-1);
        if(this.pro){
          const i=this.input.points.length-1,prev=this.input.points[Math.max(0,i-1)];
          this.pressure[i]=p.pressure??(this.style.tool==='brush'?.8:Math.max(.35,.91-.07*Math.hypot(last.x-prev.x,last.y-prev.y)));
        }
        this.builder?.appendConfirmed([last.x, last.y]);
      }
    }
    move(p, {shiftKey = false, altKey = false} = {}) {
      if (shiftKey || altKey) {
        this.line = true;
        this.end = board.penLineEndpoint(this.start, p, shiftKey);
      } else {
        if (this.line) this.reset([this.start, this.end]);
        this.line = false;
        this.append(p);
      }
    }
    points() {
      const pts = this.line ? [this.start, this.end] : this.input.points;
      const bounded = pts.map(p => [Math.max(0, Math.min(this.paper.width, p.x)), Math.max(0, Math.min(this.paper.height, p.y))]);
      return bounded.length === 2 && bounded[0].every((v,i) => v === bounded[1][i]) ? bounded.slice(0,1) : bounded;
    }
    preview() { return trace(this.points(), this.style.tool, this.style.captureScale, this.builder); }
    finish() {
      const points=this.points(),s={...this.style,points};
      if(this.pro)s.pressure=this.line?points.map(()=>this.start.pressure??.75):this.pressure.slice(0,points.length);
      return s;
    }
  }

  const paths = new WeakMap();
  function commands(stroke) {
    if (!paths.has(stroke)) paths.set(stroke, trace(stroke.points, stroke.tool, stroke.captureScale));
    return paths.get(stroke);
  }
  function strokeSVG(stroke, path) {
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
  function hitStroke(stroke, from, to, radius) {
    if (!polylines.has(stroke)) polylines.set(stroke, flatten(commands(stroke)));
    const points = polylines.get(stroke);
    return points.some((p,i) => board.distanceBetweenSegmentsSquared(from,to,points[Math.max(0,i-1)],p) <= (radius + stroke.widthMm/2)**2);
  }

  // Publication consumes one stroke at a time; retaining every command stream
  // in the editing cache unnecessarily keeps the entire expanded document alive.
  function publishStroke(stroke) {
    if (stroke.tool === 'shape') return QuantumInkShapes.svg(stroke);
    if (stroke.tool === 'image') throw Error('Для публикации изображения требуется ресурс Ink');
    if(globalThis.QuantumInkAppearance?.modern(stroke))return strokeSVG(stroke);
    return strokeSVG(stroke, trace(stroke.points,stroke.tool,stroke.captureScale));
  }
  globalThis.QuantumInk = Object.freeze({Notebook, Gesture, commands, strokeSVG, publishStroke, strokeInRect, hitStroke, validateModel, restoreModel});
})();
