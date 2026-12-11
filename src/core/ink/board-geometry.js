// Geometry extracted from Quantum Board 02d1a5148534. Units are supplied by the host.
(() => {
"use strict";

// core/StrokeInputPipeline.js
const STROKE_DIRECT_MINIMUM_DISTANCE_CSS = 0.45;
const HIGHLIGHTER_DIRECT_MINIMUM_DISTANCE_CSS = 0.7;

// core/StrokeInputPipeline.js
const STROKE_DIRECT_CORNER_COSINE_THRESHOLD = 0.72;
const STROKE_SHARED_VISUAL_SPACING_CSS = 1.5;
const STROKE_SHARED_CALM_SUPPORT_CSS = 9;
const STROKE_SHARED_MAX_DISPLACEMENT_CSS = 0.57;
const STROKE_SHARED_CALM_CORNER_COSINE = 0.7;
const STROKE_SHARED_CALM_MAXIMUM_RESIDUAL_CSS = 1.5;
const STROKE_CONSTANT_PRESSURE = 0.5;

// core/StrokeInputPipeline.js
function clampFinite(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.min(maximum, Math.max(minimum, number))
    : fallback;
}

// core/StrokeInputPipeline.js
function normalizeStrokeInputPoint(point) {
  const x = Number(point?.x);
  const y = Number(point?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    x,
    y,
    pressure: STROKE_CONSTANT_PRESSURE
  };
}

function directScreenPoint(point, captureScale) {
  const screenX = Number(point?.screenX);
  const screenY = Number(point?.screenY);
  if (Number.isFinite(screenX) && Number.isFinite(screenY)) {
    return { x: screenX, y: screenY };
  }
  return {
    x: Number(point?.x) * captureScale,
    y: Number(point?.y) * captureScale
  };
}

// core/StrokeInputPipeline.js
class DirectCanonicalStrokeInput {
  constructor(firstPoint, {
    zoom = 1,
    minimumDistanceCss = STROKE_DIRECT_MINIMUM_DISTANCE_CSS
  } = {}) {
    const first = normalizeStrokeInputPoint(firstPoint);
    if (!first) throw new TypeError('Direct stroke input requires a finite start point');
    this.captureScale = clampFinite(zoom, 0.01, 100, 1);
    this.minimumDistanceCss = clampFinite(
      minimumDistanceCss,
      0,
      4,
      STROKE_DIRECT_MINIMUM_DISTANCE_CSS
    );
    const firstScreen = directScreenPoint(firstPoint, this.captureScale);
    this._origin = Object.freeze({
      worldX: first.x,
      worldY: first.y,
      screenX: firstScreen.x,
      screenY: firstScreen.y
    });
    this.points = [first];
    this.screenPoints = [firstScreen];
    this.confirmedCount = 1;
    this._hasMutableEndpoint = false;
    this.stats = {
      inputSamples: 1,
      acceptedSamples: 1,
      exactDuplicates: 0,
      rejectedSubpixelSamples: 0,
      replacedSubpixelEndpoints: 0,
      historicalRewrites: 0,
      maximumHistoricalDriftCss: 0,
      maximumMutableTailPoints: 0,
      syntheticCanonicalPoints: 0,
      curveFits: 0,
      projections: 0
    };
  }

  get provisionalCount() {
    return Math.max(0, this.points.length - this.confirmedCount);
  }

  _worldPoint(screen) {
    return {
      x: this._origin.worldX
        + (screen.x - this._origin.screenX) / this.captureScale,
      y: this._origin.worldY
        + (screen.y - this._origin.screenY) / this.captureScale,
      pressure: STROKE_CONSTANT_PRESSURE
    };
  }

  append(point) {
    this.stats.inputSamples += 1;
    const normalized = normalizeStrokeInputPoint(point);
    if (!normalized) return false;
    const screen = directScreenPoint(point, this.captureScale);
    const previousEndpoint = this.screenPoints.at(-1);
    if (
      previousEndpoint
      && screen.x === previousEndpoint.x
      && screen.y === previousEndpoint.y
    ) {
      this.stats.exactDuplicates += 1;
      return false;
    }

    const anchorIndex = this._hasMutableEndpoint
      ? Math.max(0, this.screenPoints.length - 2)
      : Math.max(0, this.screenPoints.length - 1);
    const anchor = this.screenPoints[anchorIndex];
    const distanceCss = anchor
      ? Math.hypot(screen.x - anchor.x, screen.y - anchor.y)
      : Number.POSITIVE_INFINITY;
    const worldPoint = this._worldPoint(screen);
    if (distanceCss < this.minimumDistanceCss) {
      this.stats.rejectedSubpixelSamples += 1;
      if (this._hasMutableEndpoint) {
        this.screenPoints[this.screenPoints.length - 1] = screen;
        this.points[this.points.length - 1] = worldPoint;
      } else {
        this.screenPoints.push(screen);
        this.points.push(worldPoint);
        this._hasMutableEndpoint = true;
      }
      this.confirmedCount = Math.max(1, this.points.length - 1);
      this.stats.replacedSubpixelEndpoints += 1;
      this.stats.acceptedSamples = this.points.length;
      this.stats.maximumMutableTailPoints = 1;
      return true;
    }

    if (this._hasMutableEndpoint) {
      this.screenPoints[this.screenPoints.length - 1] = screen;
      this.points[this.points.length - 1] = worldPoint;
    } else {
      this.screenPoints.push(screen);
      this.points.push(worldPoint);
    }
    this._hasMutableEndpoint = false;
    this.confirmedCount = this.points.length;
    this.stats.acceptedSamples = this.points.length;
    this.stats.maximumMutableTailPoints = 1;
    return true;
  }

  finalize() {
    this.confirmedCount = this.points.length;
    this._hasMutableEndpoint = false;
    return this.points;
  }
}

// core/AdaptivePenCenterline.js
// Versioned v6 visual preparation. Canonical device samples remain untouched.
// Distances below are capture CSS pixels, independent of later camera zoom.
// Prepared nodes are [x, y, pressure, significantCorner, arcLengthCss]. These
// visual-only fields never replace or enter the stored device samples.
const STEP = 1;
const CORNER_SUPPORT = 3;
const PEAK_SUPPORT = 1.5;
const MAX_SUPPORT = 7.5;
const LOOKAHEAD = CORNER_SUPPORT + PEAK_SUPPORT + MAX_SUPPORT + 2 * STEP;
const EPS = 1e-8;
const WEIGHTS = Object.freeze(Array.from({length:19},(_,i)=>Math.exp(-.5*((i-9)/3)**2)));
const WEIGHT_TOTAL = WEIGHTS.reduce((a,b)=>a+b,0);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function lowerBound(count,at,s) {
  let lo=0,hi=count;
  while(lo<hi){const m=(lo+hi)>>>1;if(at(m)<s)lo=m+1;else hi=m;}
  return lo;
}

class AdaptivePenCenterline {
  constructor({scale=1}={}) {
    this.scale=Math.max(1e-6,Number(scale)||1);
    this.origin=null;this.raw=[];this.arc=[];this.features=[];this.featureCursor=1;
    this.prepared=[];
    this.stats={rawSamples:0,preparedPoints:0,featureTests:0};
  }
  appendConfirmed(point) {
    const x=Number(point?.[0]),y=Number(point?.[1]);
    if(!Number.isFinite(x)||!Number.isFinite(y))return false;
    if(!this.origin)this.origin=[x,y];
    const p=[(x-this.origin[0])/this.scale,(y-this.origin[1])/this.scale];
    const last=this.raw.at(-1);
    if(last&&last[0]===p[0]&&last[1]===p[1])return false;
    this.raw.push(p);this.arc.push(last?this.arc.at(-1)+distance(last,p):0);
    this.stats.rawSamples++;
    if(!this.prepared.length)this.prepared.push([x,y,.5,1,0]);
    return true;
  }
  _sample(s) {
    if(s<=0)return this.raw[0];
    if(s>=this.arc.at(-1))return this.raw.at(-1);
    const i=lowerBound(this.arc.length,j=>this.arc[j],s),a=this.raw[i-1],b=this.raw[i];
    const t=(s-this.arc[i-1])/(this.arc[i]-this.arc[i-1]);
    return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  }
  _cornerScore(s) {
    const radius=Math.min(CORNER_SUPPORT,s,this.arc.at(-1)-s);
    if(radius<1.8)return 0;
    const p=this._sample(s),a=this._sample(s-radius),b=this._sample(s+radius);
    const ax=p[0]-a[0],ay=p[1]-a[1],bx=b[0]-p[0],by=b[1]-p[1];
    const al=Math.hypot(ax,ay),bl=Math.hypot(bx,by);
    if(Math.min(al,bl)<radius*.88)return 0;
    const cosine=clamp((ax*bx+ay*by)/(al*bl),-1,1);
    // A feature must survive a spatial neighbourhood, not just one noisy triplet.
    if(cosine>.5)return 0;
    return 1-cosine;
  }
  _isCorner(i) {
    this.stats.featureTests++;
    const s=this.arc[i],score=this._cornerScore(s);
    if(score<=0||score<.12+Math.max(this._cornerScore(s-PEAK_SUPPORT),this._cornerScore(s+PEAK_SUPPORT)))return false;
    // Reject the slopes of a peak before scanning its neighbourhood. Very
    // dense stylus input otherwise repeats the same range search at every vertex.
    for(const j of [i-1,i+1]) {
      if(j<0||j>=this.raw.length||Math.abs(this.arc[j]-s)>PEAK_SUPPORT)continue;
      const neighbour=this._cornerScore(this.arc[j]);
      if(neighbour>score+EPS||(j<i&&Math.abs(neighbour-score)<=EPS))return false;
    }
    // Select one actual vertex per spatial peak, regardless of event density.
    const first=lowerBound(this.arc.length,j=>this.arc[j],s-PEAK_SUPPORT);
    for(let j=first;j<this.raw.length&&this.arc[j]<=s+PEAK_SUPPORT;j++) {
      if(j===i)continue;
      const neighbour=this._cornerScore(this.arc[j]);
      if(neighbour>score+EPS||(j<i&&Math.abs(neighbour-score)<=EPS))return false;
    }
    return true;
  }
  _featureView(tail) {
    const n=this.features.length;
    return {length:n+tail.length,at:i=>i<n?this.features[i]:tail[i-n]};
  }
  _bounds(s,features) {
    const i=lowerBound(features.length,j=>features.at(j),s);
    const exact=i<features.length&&Math.abs(features.at(i)-s)<EPS;
    return {exact,left:i>0?features.at(i-1):0,right:i<features.length?features.at(i):this.arc.at(-1)};
  }
  _reflected(s,left,right) {
    const width=right-left;
    if(width<EPS)return this._sample(left);
    // Beyond a feature use the continuation of its own side, never the next leg.
    if(s<left) {
      const p=this._sample(left),q=this._sample(Math.min(right,left+(left-s)));
      const factor=(left-s)/Math.max(EPS,Math.min(width,left-s));
      return [p[0]+(p[0]-q[0])*factor,p[1]+(p[1]-q[1])*factor];
    }
    if(s>right) {
      const p=this._sample(right),q=this._sample(Math.max(left,right-(s-right)));
      const factor=(s-right)/Math.max(EPS,Math.min(width,s-right));
      return [p[0]+(p[0]-q[0])*factor,p[1]+(p[1]-q[1])*factor];
    }
    return this._sample(s);
  }
  _point(s,features) {
    const total=this.arc.at(-1),bounds=this._bounds(s,features),raw=this._sample(s);
    if(s<EPS||total-s<EPS||bounds.exact) {
      return [this.origin[0]+raw[0]*this.scale,this.origin[1]+raw[1]*this.scale,.5,1,s];
    }
    const {left,right}=bounds;
    const signedTurn=at=>{
      const current=this._reflected(at,left,right),before=this._reflected(at-CORNER_SUPPORT,left,right),after=this._reflected(at+CORNER_SUPPORT,left,right);
      const ax=current[0]-before[0],ay=current[1]-before[1],bx=after[0]-current[0],by=after[1]-current[1];
      return Math.atan2(ax*by-ay*bx,ax*bx+ay*by);
    };
    const turns=[signedTurn(s-CORNER_SUPPORT),signedTurn(s),signedTurn(s+CORNER_SUPPORT)];
    // A quantized staircase bends both ways locally. Only persistent curvature
    // should shrink the kernel; alternating device noise should receive smoothing.
    const coherent=turns.every(t=>t>0)||turns.every(t=>t<0);
    const turn=coherent?Math.min(...turns.map(Math.abs)):0;
    // Calm spans get a useful noise kernel; tight curves use a smaller support.
    const support=2+5.5/(1+(turn/.25)**2);
    let x=0,y=0,minX=raw[0],maxX=raw[0],minY=raw[1],maxY=raw[1];
    for(let i=0;i<WEIGHTS.length;i++) {
      const at=s+(i-9)*support/9,p=this._reflected(at,left,right),real=this._sample(clamp(at,left,right));
      x+=p[0]*WEIGHTS[i];y+=p[1]*WEIGHTS[i];
      minX=Math.min(minX,real[0]);maxX=Math.max(maxX,real[0]);
      minY=Math.min(minY,real[1]);maxY=Math.max(maxY,real[1]);
    }
    // Reflection fixes endpoint bias; the real support envelope rules out new extrema.
    return [this.origin[0]+clamp(x/WEIGHT_TOTAL,minX,maxX)*this.scale,
      this.origin[1]+clamp(y/WEIGHT_TOTAL,minY,maxY)*this.scale,.5,0,s];
  }
  *_events(from,to,features) {
    let grid=Math.floor((from+EPS)/STEP)+1;
    let feature=lowerBound(features.length,i=>features.at(i),from+EPS);
    while(true) {
      const gs=grid*STEP,fs=feature<features.length?features.at(feature):Infinity;
      const s=Math.abs(gs-fs)<=EPS?fs:Math.min(gs,fs);
      if(s>to+EPS)break;
      yield Math.min(to,s);
      if(gs<=s+EPS)grid++;
      if(fs<=s+EPS)feature++;
    }
  }
  *prepare() {
    if(!this.raw.length)return {confirmedCount:0,pointCount:0,pointAt:()=>null};
    const total=this.arc.at(-1),featureLimit=total-CORNER_SUPPORT-PEAK_SUPPORT;
    while(this.featureCursor<this.raw.length-1&&this.arc[this.featureCursor]<=featureLimit) {
      if(this._isCorner(this.featureCursor))this.features.push(this.arc[this.featureCursor]);
      this.featureCursor++;yield 'feature';
    }
    const tentative=[];
    for(let i=this.featureCursor;i<this.raw.length-1;i++) {
      if(this._isCorner(i))tentative.push(this.arc[i]);
      yield 'feature-tail';
    }
    const features=this._featureView(tentative),cutoff=Math.max(0,total-LOOKAHEAD);
    for(const s of this._events(this.prepared.at(-1)[4],cutoff,features)) {
      this.prepared.push(this._point(s,features));this.stats.preparedPoints++;yield 'smooth';
    }
    const tail=[];
    for(const s of this._events(this.prepared.at(-1)[4],total,features)) {
      tail.push(this._point(s,features));yield 'smooth-tail';
    }
    const previous=tail.at(-1)||this.prepared.at(-1);
    if(total-previous[4]>EPS)tail.push(this._point(total,features));
    const confirmedCount=this.prepared.length;
    return {confirmedCount,pointCount:confirmedCount+tail.length,
      pointAt:i=>i<confirmedCount?this.prepared[i]:tail[i-confirmedCount]};
  }
  view() {
    const task=this.prepare();let step=task.next();while(!step.done)step=task.next();return step.value;
  }
}


// core/AdaptivePenCenterline.js
function slope(a,b,h,axis){return h>EPS?(b[axis]-a[axis])/h:0;}
function derivative(count,at,i,axis,side) {
  const p=at(i);
  if(i===0)return slope(p,at(1),distance(p,at(1)),axis);
  if(i===count-1)return slope(at(i-1),p,distance(at(i-1),p),axis);
  const previous=at(i-1),next=at(i+1),a=distance(previous,p),b=distance(p,next);
  const incoming=slope(previous,p,a,axis),outgoing=slope(p,next,b,axis);
  if(p[3]===1)return side==='in'?incoming:outgoing;
  if(incoming*outgoing<=0)return 0;
  // PCHIP harmonic derivatives: shared tangents without coordinate overshoot.
  const w1=2*b+a,w2=b+2*a;
  return (w1+w2)/(w1/incoming+w2/outgoing);
}
function appendAdaptivePenRange(path,count,at,{moveToStart=false,firstSegment=0,lastSegment=count-2}={}) {
  if(count<1)return false;
  if(moveToStart){const p=at(0);path.moveTo(p[0],p[1]);}
  for(let i=Math.max(0,firstSegment);i<=Math.min(count-2,lastSegment);i++) {
    const a=at(i),b=at(i+1),h=distance(a,b);
    if(h<=EPS){path.lineTo(b[0],b[1]);continue;}
    const dx0=derivative(count,at,i,0,'out'),dy0=derivative(count,at,i,1,'out');
    const dx1=derivative(count,at,i+1,0,'in'),dy1=derivative(count,at,i+1,1,'in');
    path.bezierCurveTo(a[0]+h*dx0/3,a[1]+h*dy0/3,b[0]-h*dx1/3,b[1]-h*dy1/3,b[0],b[1]);
  }
  return true;
}

// core/StrokeGeometry.js
const SMOOTH_CENTERLINE_PARAMETERS = Object.freeze({
  minimumDistanceCss: 1.5,
  localSmoothingBlend: 0.25
});

function normalizeCenterlinePoint(point) {
  const x = Number(Array.isArray(point) ? point[0] : point?.x);
  const y = Number(Array.isArray(point) ? point[1] : point?.y);
  const pressure = Number(Array.isArray(point) ? point[2] : point?.pressure);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return [x, y, Number.isFinite(pressure) ? pressure : 0.5];
}

function centerlineDistance(first, second) {
  return Math.hypot(second[0] - first[0], second[1] - first[1]);
}

/**
 * Deterministically samples a raw polyline by coordinate-space arc length.
 * The first and last real endpoints are exact; intermediate controls no longer
 * depend on whether the provider emitted sparse mouse or dense stylus events.
 */
function resampleScreenCenterlinePoints(points, spacing) {
  const source = (Array.isArray(points) ? points : [])
    .map(normalizeCenterlinePoint)
    .filter(Boolean);
  if (source.length <= 1) return source;
  const step = Math.max(1e-4, Number(spacing) || 0);
  if (!(step > 0)) return source.map((point) => [...point]);

  const result = [[...source[0]]];
  let distanceSinceControl = 0;
  for (let sourceIndex = 1; sourceIndex < source.length; sourceIndex += 1) {
    let start = source[sourceIndex - 1];
    const endpoint = source[sourceIndex];
    let segmentLength = centerlineDistance(start, endpoint);
    if (segmentLength <= 1e-12) continue;
    let distanceToNext = step - distanceSinceControl;
    while (segmentLength + 1e-12 >= distanceToNext) {
      const amount = Math.min(1, distanceToNext / segmentLength);
      const control = [
        start[0] + (endpoint[0] - start[0]) * amount,
        start[1] + (endpoint[1] - start[1]) * amount,
        0.5
      ];
      const previous = result.at(-1);
      if (previous[0] !== control[0] || previous[1] !== control[1]) result.push(control);
      start = control;
      segmentLength = centerlineDistance(start, endpoint);
      distanceSinceControl = 0;
      distanceToNext = step;
      if (segmentLength <= 1e-12) break;
    }
    distanceSinceControl += segmentLength;
  }
  const finalPoint = source.at(-1);
  const last = result.at(-1);
  if (last[0] === finalPoint[0] && last[1] === finalPoint[1]) {
    last[2] = finalPoint[2];
  } else {
    result.push([...finalPoint]);
  }
  return result;
}

const localQuadraticWeightCache = new Map();

function localConvexWeights(radius) {
  const key = `convex:${radius}`;
  if (!localQuadraticWeightCache.has(key)) {
    localQuadraticWeightCache.set(key, Object.freeze(Array.from(
      { length: radius * 2 + 1 }, (_, index) => radius + 1 - Math.abs(index - radius)
    )));
  }
  return localQuadraticWeightCache.get(key);
}

// Center coefficient of a symmetric degree-2 least-squares fit. This is the
// distance-domain Savitzky-Golay form allowed by the P7 contract: it preserves
// a calm arc's local quadratic shape while removing alternating device noise.
function localQuadraticWeights(radius) {
  const boundedRadius = Math.max(1, Math.min(12, Math.trunc(radius)));
  if (localQuadraticWeightCache.has(boundedRadius)) {
    return localQuadraticWeightCache.get(boundedRadius);
  }
  const count = boundedRadius * 2 + 1;
  let sumSquares = 0;
  let sumFourthPowers = 0;
  for (let offset = -boundedRadius; offset <= boundedRadius; offset += 1) {
    sumSquares += offset * offset;
    sumFourthPowers += offset ** 4;
  }
  const denominator = count * sumFourthPowers - sumSquares ** 2;
  const weights = Array.from({ length: count }, (_, index) => {
    const offset = index - boundedRadius;
    return (sumFourthPowers - sumSquares * offset * offset) / denominator;
  });
  const frozen = Object.freeze(weights);
  localQuadraticWeightCache.set(boundedRadius, frozen);
  return frozen;
}

function pointToChordDistance(point, first, second) {
  const dx = second[0] - first[0];
  const dy = second[1] - first[1];
  const lengthSquared = dx * dx + dy * dy;
  const amount = lengthSquared > 1e-12
    ? Math.max(0, Math.min(1, (
        (point[0] - first[0]) * dx + (point[1] - first[1]) * dy
      ) / lengthSquared))
    : 0;
  return Math.hypot(
    point[0] - (first[0] + dx * amount),
    point[1] - (first[1] + dy * amount)
  );
}

function smoothstep01(value) {
  const bounded = Math.max(0, Math.min(1, Number(value) || 0));
  return bounded * bounded * (3 - bounded * 2);
}

function cornerAwareSmoothingMultiplier(
  previous,
  current,
  following,
  cosineThreshold = STROKE_DIRECT_CORNER_COSINE_THRESHOLD
) {
  const incomingX = current[0] - previous[0];
  const incomingY = current[1] - previous[1];
  const outgoingX = following[0] - current[0];
  const outgoingY = following[1] - current[1];
  const incomingLength = Math.hypot(incomingX, incomingY);
  const outgoingLength = Math.hypot(outgoingX, outgoingY);
  if (incomingLength <= 1e-9 || outgoingLength <= 1e-9) return 0;
  const cosine = Math.max(-1, Math.min(1, (
    incomingX * outgoingX + incomingY * outgoingY
  ) / (incomingLength * outgoingLength)));
  const threshold = Math.max(-0.95, Math.min(0.99, Number(cosineThreshold) || 0));
  if (cosine <= threshold) return 0;
  const normalized = (cosine - threshold) / (1 - threshold);
  // Squaring keeps nearly-straight jitter filtering useful while rapidly
  // releasing intentional corners from the low-pass pull.
  return normalized * normalized;
}

/**
 * Shared visual centerline preparation. New V4 pen/highlighter/laser profiles
 * enter here as direct canonical samples and are regularized exactly once.
 *
 * The input is already expressed in the coordinate space whose pixels define
 * `minimumDistance`. Legacy v2/v3 profiles retain their historical parameters;
 * V4 enables distance-domain resampling and a bounded calm-span kernel.
 * Endpoints are never averaged or discarded.
 */
function filterScreenCenterlinePoints(points, {
  minimumDistance = SMOOTH_CENTERLINE_PARAMETERS.minimumDistanceCss,
  smoothingBlend = SMOOTH_CENTERLINE_PARAMETERS.localSmoothingBlend,
  maximumDisplacement = Number.POSITIVE_INFINITY,
  cornerAware = false,
  cornerCosineThreshold = STROKE_DIRECT_CORNER_COSINE_THRESHOLD,
  uniformSpacing = 0,
  calmSupportRadius = 0,
  calmCornerCosineThreshold = STROKE_SHARED_CALM_CORNER_COSINE,
  calmMaximumResidual = STROKE_SHARED_CALM_MAXIMUM_RESIDUAL_CSS,
  calmFilter = 'quadratic'
} = {}) {
  const source = [];
  for (const point of Array.isArray(points) ? points : []) {
    const normalized = normalizeCenterlinePoint(point);
    if (!normalized) continue;
    const previous = source[source.length - 1];
    if (previous && previous[0] === normalized[0] && previous[1] === normalized[1]) {
      previous[2] = normalized[2];
    } else {
      source.push(normalized);
    }
  }
  // The retained live builder resamples a two-sample pen immediately. Give
  // its committed successor the same controls, including the terminal cap.
  // Historical profiles keep their two-point primitive unchanged.
  if (source.length <= 1 || (source.length === 2 && calmFilter !== 'convex-calm-v1')) return source;

  const threshold = Math.max(0, Number(minimumDistance) || 0);
  const filtered = [source[0]];
  for (let index = 1; index < source.length - 1; index += 1) {
    const point = source[index];
    const previous = filtered[filtered.length - 1];
    if (
      threshold === 0
      || Math.hypot(point[0] - previous[0], point[1] - previous[1]) >= threshold
    ) {
      filtered.push(point);
    }
  }
  const endpoint = source[source.length - 1];
  const lastFiltered = filtered[filtered.length - 1];
  if (lastFiltered[0] === endpoint[0] && lastFiltered[1] === endpoint[1]) {
    lastFiltered[2] = endpoint[2];
  } else {
    filtered.push(endpoint);
  }
  const spacing = Math.max(0, Number(uniformSpacing) || 0);
  const prepared = spacing > 0
    ? resampleScreenCenterlinePoints(filtered, spacing)
    : filtered;
  if (prepared.length <= 2) return prepared;
  return prepared.map((_, index) => smoothCenterlinePointAt(
    prepared.length,
    (pointIndex) => prepared[pointIndex],
    index,
    smoothingBlend,
    maximumDisplacement,
    cornerAware,
    cornerCosineThreshold,
    spacing,
    calmSupportRadius,
    calmCornerCosineThreshold,
    calmMaximumResidual,
    calmFilter
  ));
}

function smoothCenterlinePointAt(
  pointCount,
  pointAt,
  index,
  smoothingBlend = SMOOTH_CENTERLINE_PARAMETERS.localSmoothingBlend,
  maximumDisplacement = Number.POSITIVE_INFINITY,
  cornerAware = false,
  cornerCosineThreshold = STROKE_DIRECT_CORNER_COSINE_THRESHOLD,
  uniformSpacing = 0,
  calmSupportRadius = 0,
  calmCornerCosineThreshold = STROKE_SHARED_CALM_CORNER_COSINE,
  calmMaximumResidual = STROKE_SHARED_CALM_MAXIMUM_RESIDUAL_CSS,
  calmFilter = 'quadratic'
) {
  const count = Math.max(0, Math.trunc(Number(pointCount) || 0));
  const current = normalizeCenterlinePoint(pointAt?.(index));
  if (!current || index <= 0 || index >= count - 1) return current;
  const previous = normalizeCenterlinePoint(pointAt(index - 1));
  const following = normalizeCenterlinePoint(pointAt(index + 1));
  if (!previous || !following) return current;
  const blend = Math.min(0.49, Math.max(0, Number(smoothingBlend) || 0));
  const localBlend = blend * (cornerAware
    ? cornerAwareSmoothingMultiplier(
        previous,
        current,
        following,
        cornerCosineThreshold
      )
    : 1);
  let dx = (
    previous[0] * localBlend
    + current[0] * (1 - localBlend * 2)
    + following[0] * localBlend
  ) - current[0];
  let dy = (
    previous[1] * localBlend
    + current[1] * (1 - localBlend * 2)
    + following[1] * localBlend
  ) - current[1];
  const displacementLimit = Number.isFinite(Number(maximumDisplacement))
    ? Math.max(0, Number(maximumDisplacement))
    : Number.POSITIVE_INFINITY;
  const displacement = Math.hypot(dx, dy);
  if (displacement > displacementLimit && displacement > 0) {
    const scale = displacementLimit / displacement;
    dx *= scale;
    dy *= scale;
  }
  const baseline = [
    current[0] + dx,
    current[1] + dy,
    current[2]
  ];

  const spacing = Math.max(0, Number(uniformSpacing) || 0);
  const support = Math.max(0, Number(calmSupportRadius) || 0);
  if (!(spacing > 0) || !(support > spacing)) return baseline;
  const requestedRadius = Math.max(1, Math.round(support / spacing));
  const radius = Math.min(requestedRadius, index, count - 1 - index);
  if (radius < 1) return baseline;
  const before = normalizeCenterlinePoint(pointAt(index - radius));
  const after = normalizeCenterlinePoint(pointAt(index + radius));
  if (!before || !after) return baseline;
  const incomingX = current[0] - before[0];
  const incomingY = current[1] - before[1];
  const outgoingX = after[0] - current[0];
  const outgoingY = after[1] - current[1];
  const legProduct = Math.hypot(incomingX, incomingY) * Math.hypot(outgoingX, outgoingY);
  const calmCosine = legProduct > 1e-12
    ? Math.max(-1, Math.min(1, (
        incomingX * outgoingX + incomingY * outgoingY
      ) / legProduct))
    : -1;
  const residual = pointToChordDistance(current, before, after);
  const cosineThreshold = Math.max(
    -0.95,
    Math.min(0.99, Number(calmCornerCosineThreshold) || 0)
  );
  const maximumResidual = Math.max(0, Number(calmMaximumResidual) || 0);
  if (calmCosine <= cosineThreshold || residual >= maximumResidual) return baseline;
  const cosineWeight = smoothstep01(
    (calmCosine - cosineThreshold) / Math.max(1e-6, 1 - cosineThreshold)
  );
  // Classification fades over distance scale instead of switching a single
  // control between two filters. That transition itself must not manufacture
  // an isolated tangent spike at a calm/feature boundary.
  const residualWeight = smoothstep01(
    (maximumResidual - residual) / Math.max(1e-6, maximumResidual * 0.35)
  );
  const supportWeight = smoothstep01(radius / requestedRadius);
  const calmWeight = cosineWeight * residualWeight * supportWeight;
  if (calmWeight <= 1e-6) return baseline;

  // New pen profiles use positive distance weights. Negative quadratic-fit
  // lobes create a wave before/after an otherwise monotone shallow transition.
  // Persisted profiles retain the exact historical quadratic kernel.
  const weights = calmFilter === 'convex-calm-v1'
    ? localConvexWeights(radius)
    : localQuadraticWeights(radius);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  let averageX = 0;
  let averageY = 0;
  for (let offset = -radius; offset <= radius; offset += 1) {
    const point = normalizeCenterlinePoint(pointAt(index + offset));
    if (!point) return baseline;
    const weight = weights[offset + radius];
    averageX += point[0] * weight;
    averageY += point[1] * weight;
  }
  averageX /= weightTotal;
  averageY /= weightTotal;
  let calmDx = (
    baseline[0] + (averageX - baseline[0]) * calmWeight
  ) - current[0];
  let calmDy = (
    baseline[1] + (averageY - baseline[1]) * calmWeight
  ) - current[1];
  const calmDisplacement = Math.hypot(calmDx, calmDy);
  if (calmDisplacement > displacementLimit && calmDisplacement > 0) {
    const scale = displacementLimit / calmDisplacement;
    calmDx *= scale;
    calmDy *= scale;
  }
  return [current[0] + calmDx, current[1] + calmDy, current[2]];
}

// core/StrokeGeometry.js
function finiteCenterlinePoint(point) {
  if (!Array.isArray(point)) return null;
  const x = Number(point[0]);
  const y = Number(point[1]);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

// core/StrokeGeometry.js
function appendSmoothCenterlineRange(
  path,
  pointCount,
  pointAt,
  {
    moveToStart = false,
    firstControlIndex = 1,
    lastControlIndex = pointCount - 2,
    finishAtEndpoint = false
  } = {}
) {
  if (
    !path
    || typeof pointAt !== 'function'
    || !Number.isFinite(Number(pointCount))
    || pointCount <= 0
  ) return false;
  const count = Math.max(0, Math.trunc(pointCount));
  if (moveToStart) {
    const first = finiteCenterlinePoint(pointAt(0));
    if (!first) return false;
    path.moveTo(first[0], first[1]);
  }

  const controlStart = Math.max(1, Math.trunc(firstControlIndex));
  const controlEnd = Math.min(count - 2, Math.trunc(lastControlIndex));
  for (let index = controlStart; index <= controlEnd; index += 1) {
    const current = finiteCenterlinePoint(pointAt(index));
    const following = finiteCenterlinePoint(pointAt(index + 1));
    if (!current || !following) return false;
    path.quadraticCurveTo(
      current[0],
      current[1],
      (current[0] + following[0]) * 0.5,
      (current[1] + following[1]) * 0.5
    );
  }

  if (finishAtEndpoint && count > 1) {
    const last = finiteCenterlinePoint(pointAt(count - 1));
    if (!last) return false;
    // This is the sole terminal line of the midpoint construction. It follows
    // the final quadratic tangent and lands on the exact real pointer endpoint;
    // v2 never connects its accepted knots with a lineTo polyline.
    path.lineTo(last[0], last[1]);
  }
  return true;
}

// utils/geometry.js
function dist2(v, w) {
  const dx = v.x - w.x;
  const dy = v.y - w.y;
  return dx * dx + dy * dy;
}

function distanceToSegmentSquared(p, v, w) {
  const l2 = dist2(v, w);
  if (l2 === 0) return dist2(p, v);
  let t =
    ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const proj = {
    x: v.x + t * (w.x - v.x),
    y: v.y + t * (w.y - v.y)
  };
  return dist2(p, proj);
}

function orientation(a, b, c) {
  const value = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
  if (Math.abs(value) < 1e-9) return 0;
  return value > 0 ? 1 : 2;
}

function pointOnSegment(point, start, end) {
  return point.x <= Math.max(start.x, end.x) + 1e-9 &&
    point.x >= Math.min(start.x, end.x) - 1e-9 &&
    point.y <= Math.max(start.y, end.y) + 1e-9 &&
    point.y >= Math.min(start.y, end.y) - 1e-9;
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && pointOnSegment(c, a, b)) return true;
  if (o2 === 0 && pointOnSegment(d, a, b)) return true;
  if (o3 === 0 && pointOnSegment(a, c, d)) return true;
  return o4 === 0 && pointOnSegment(b, c, d);
}

function distanceBetweenSegmentsSquared(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    distanceToSegmentSquared(a, c, d),
    distanceToSegmentSquared(b, c, d),
    distanceToSegmentSquared(c, a, b),
    distanceToSegmentSquared(d, a, b)
  );
}

// core/InputManager.js
function normalizePointerSamples(event, activePointerId = null) {
  if (!event) return [];
  let coalesced = [];
  try {
    const samples = typeof event.getCoalescedEvents === 'function'
      ? event.getCoalescedEvents()
      : [];
    if (Array.isArray(samples)) coalesced = samples;
  } catch {
    coalesced = [];
  }
  // Pointer coalescing already returns chronological device samples. Preserve
  // that provider order exactly and append the dispatched event as the real
  // endpoint; timestamp sorting can reorder equal or non-monotonic hardware
  // timestamps and therefore change the handwritten trajectory.
  const source = coalesced.length ? [...coalesced, event] : [event];
  const expectedPointerId = activePointerId ?? event.pointerId ?? null;
  const normalized = [];

  for (const sample of source) {
    if (!sample) continue;
    if (
      expectedPointerId !== null
      && sample.pointerId !== undefined
      && sample.pointerId !== expectedPointerId
    ) continue;
    const x = Number(sample.clientX);
    const y = Number(sample.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const previous = normalized[normalized.length - 1];
    if (previous && Number(previous.clientX) === x && Number(previous.clientY) === y) {
      // Keep the most recent pressure/time for one screen coordinate without
      // sending a zero-length segment into the stroke tangent calculation.
      normalized[normalized.length - 1] = sample;
    } else {
      normalized.push(sample);
    }
  }

  return normalized;
}

// tools/PenTool.js
// Shift takes precedence over Alt, including on the diagonal boundary.
function penLineEndpoint(start, point, shift) {
  if (!shift || !start) return point;
  return Math.abs(point.x - start.x) > Math.abs(point.y - start.y)
    ? { x: point.x, y: start.y }
    : { x: start.x, y: point.y };
}

function markerPoints(points, scale) {
  return filterScreenCenterlinePoints(points, {
    minimumDistance: 0, cornerAware: true,
    uniformSpacing: STROKE_SHARED_VISUAL_SPACING_CSS / scale,
    calmSupportRadius: STROKE_SHARED_CALM_SUPPORT_CSS / scale,
    maximumDisplacement: STROKE_SHARED_MAX_DISPLACEMENT_CSS / scale,
    calmMaximumResidual: STROKE_SHARED_CALM_MAXIMUM_RESIDUAL_CSS / scale
  });
}
globalThis.QuantumInkBoard = Object.freeze({
  AdaptivePenCenterline, appendAdaptivePenRange, appendSmoothCenterlineRange, markerPoints,
  DirectCanonicalStrokeInput, HIGHLIGHTER_DIRECT_MINIMUM_DISTANCE_CSS, penLineEndpoint,
  normalizePointerSamples, distanceBetweenSegmentsSquared
});
})();
