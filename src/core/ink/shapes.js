/* A4 vector geometry. Box shapes and open arrowheads follow Quantum Board
 * src/utils/shapeRenderer.js (02d1a514); Board's CSS pixels convert to mm. */
(() => {
  'use strict';
  const kinds = ['line','arrow','doubleArrow','rectangle','ellipse','triangle','rightTriangle'];
  const closed = kind => kinds.indexOf(kind) >= 3;
  const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  const clamp = (n, low, high) => Math.min(high, Math.max(low,n));
  function validate(s, paper={width:210,height:297}) {
    if ((s.lineStyle!==undefined&&!['solid','dash','dot'].includes(s.lineStyle)) || !kinds.includes(s.shape) || !color(s.color) || !(s.fill === null || (closed(s.shape) && color(s.fill))) ||
        !Number.isFinite(s.widthMm) || s.widthMm < .1 || s.widthMm > 25 ||
        !Array.isArray(s.points) || s.points.length !== 2 ||
        s.points.some(p => !Array.isArray(p) || p.length !== 2 ||
          p.some((v,i) => !Number.isFinite(v) || v < 0 || v > [paper.width,paper.height][i]))) throw Error('Некорректная фигура Ink');
  }
  function endpoint(origin, point, square, paper={width:210,height:297}) {
    if (!square) return [point.x,point.y];
    const [x,y] = origin, dx = point.x-x, dy = point.y-y;
    const size = Math.min(Math.max(Math.abs(dx),Math.abs(dy)),dx<0?x:paper.width-x,dy<0?y:paper.height-y);
    return [x+(dx<0?-size:size),y+(dy<0?-size:size)];
  }
  function translate(s, dx, dy) {
    const [[x,y],[u,v]] = s.points;
    dx = clamp(dx,-Math.min(x,u),210-Math.max(x,u));
    dy = clamp(dy,-Math.min(y,v),297-Math.max(y,v));
    return {...s,points:[[x+dx,y+dy],[u+dx,v+dy]]};
  }
  function path(s) {
    const [[x,y],[u,v]] = s.points;
    const left=Math.min(x,u), right=Math.max(x,u), top=Math.min(y,v), bottom=Math.max(y,v);
    const mid=(left+right)/2;
    switch(s.shape) {
      case 'rectangle': return `M${left} ${top}H${right}V${bottom}H${left}Z`;
      case 'triangle':
      case 'rightTriangle': return `M${s.shape==='triangle'?mid:left} ${top}L${right} ${bottom}H${left}Z`;
      case 'ellipse': {
        const arc=`A${(right-left)/2} ${(bottom-top)/2} 0 0 1 `;
        return `M${mid} ${top}${arc}${mid} ${bottom}${arc}${mid} ${top}Z`;
      }
      default: {
        let d=`M${x} ${y}L${u} ${v}`;
        if(s.shape==='line')return d;
        const length=Math.hypot(u-x,v-y), angle=Math.atan2(v-y,u-x), mm=25.4/96;
        const head=Math.min(Math.max(12*mm,s.widthMm*4.5),Math.max(6*mm,length*.28),length);
        function tip(a,b,dir) {
          for(const spread of [-Math.PI/6,Math.PI/6])
            d+=`M${a} ${b}L${a-head*Math.cos(dir+spread)} ${b-head*Math.sin(dir+spread)}`;
        }
        tip(u,v,angle);
        if(s.shape==='doubleArrow')tip(x,y,angle+Math.PI);
        return d;
      }
    }
  }
  function svg(s) {
    if(s.shape==='art')return QuantumInkAppearance.svg(s);
    const dash=s.lineStyle==='dash'?[4*s.widthMm,3*s.widthMm]:s.lineStyle==='dot'?[.01*s.widthMm,2.4*s.widthMm]:null;
    const pattern=dash?' stroke-dasharray="'+dash.join(' ')+'"':'';
    return `<path${pattern} data-ink-shape="${s.shape}" d="${path(s)}" stroke="${s.color}" stroke-width="${s.widthMm}" fill="${s.fill||'none'}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  globalThis.QuantumInkShapes=Object.freeze({kinds,closed,validate,endpoint,translate,path,svg});
})();
