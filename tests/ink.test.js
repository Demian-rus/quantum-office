import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import '../src/core/ink/board-geometry.js';
import '../src/core/ink/shapes.js';
import '../src/core/ink/ink.js';

const {Gesture, Notebook, commands, strokeSVG, hitStroke} = globalThis.QuantumInk;
const point = (x,y) => ({x,y});
const make = tool => new Gesture(tool, '#123456', 1, 4, point(10,15));
// Reference command streams from Quantum Board 02d1a514, buildStrokeRenderGeometry
// and traceMonolineCenterline. Round to 1e-7 mm for cross-runtime math differences.
const reference = {
  pen: '3f81cce9ae80f0e68d41c136202130dbe077ea39ed38a45a9f6787e1c23c688b',
  marker: '76a11cf0ccc6be195822ef44a368548b91f7fcf94795e30e49621d402a532eb7'
};
for (const tool of ['pen','marker']) test(tool + ' retains Board curves on preview, commit and restore', () => {
  const g = make(tool);
  for (const [x,y] of [[11,16],[12,18],[13,17],[16,18]]) {
    g.move(point(x,y));
    assert.deepEqual(g.preview(),commands(g.finish()));
  }
  const stroke = g.finish(), path = commands(stroke);
  assert.equal(QuantumInk.publishStroke(stroke),strokeSVG(stroke));
  const rounded = path.map(([op,...nums]) => [op,...nums.map(n => +n.toFixed(7))]);
  assert.equal(createHash('sha256').update(JSON.stringify(rounded)).digest('hex'),reference[tool]);
  const book = new Notebook(), original = book.serialize();
  book.editPage(book.model.pages[0].id, p => ({...p, strokes:[stroke]}));
  const copy = new Notebook();
  copy.restore(book.serialize());
  assert.equal(strokeSVG(copy.model.pages[0].strokes[0]),strokeSVG(stroke));
  book.undo(); assert.equal(book.serialize(),original);
  book.redo(); assert.equal(book.serialize(),copy.serialize());
});
test('axis lock takes priority, Alt tracks the pointer, release continues from the preview', () => {
  const g = make('pen');
  g.move(point(15,20),{altKey:true,shiftKey:true});
  assert.deepEqual(g.preview(),[['M',10,15],['L',10,20]]);
  g.move(point(17,19),{shiftKey:true});
  assert.deepEqual(g.finish().points,[[10,15],[17,15]]);
  g.move(point(17,19),{altKey:true});
  assert.deepEqual(g.preview(),[['M',10,15],['L',17,19]]);
  g.move(point(18,19));assert.deepEqual(g.finish().points,[[10,15],[17,19],[18,19]]);
});
test('swept eraser respects line width, dot radius and misses', () => {
  const g = make('marker'), dot = g.finish();
  assert.match(strokeSVG(dot),/circle.*opacity="0.5".*multiply/);
  assert.ok(hitStroke(dot,point(0,15.9),point(20,15.9),0.5));
  assert.equal(hitStroke(dot,point(0,16.1),point(20,16.1),0.5),false);
  g.move(point(20,15));
  assert.ok(hitStroke(g.finish(),point(15,1),point(15,25),0.2));
});
test('failed restore preserves pages and redo; new edit clears redo', () => {
  const book = new Notebook(), first = book.serialize();
  book.addPage(false); book.undo();
  assert.throws(()=>book.restore('{"version":1,"pages":[]}'));
  assert.equal(book.serialize(),first);
  book.redo(); assert.equal(book.model.pages[1].grid,false);
  book.undo(); book.addPage(true); assert.equal(book.future.length,0);
});

test('legacy Ink edits retain revision 1 until a shape is added, then keep order and identity on reopen', () => {
  const legacy={version:1,pages:[{id:'p',grid:true,strokes:[{
    id:'s',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:4,points:[[15,20]]
  }]}]};
  const book=new Notebook();book.restore(JSON.stringify(legacy));
  assert.deepEqual(book.model,legacy);
  const arrow={id:'vector',tool:'shape',shape:'doubleArrow',color:'#2266ab',widthMm:1,fill:null,points:[[20,80],[80,40]]};
  book.editPage('p',p=>({...p,strokes:[...p.strokes,arrow]}),2);
  const saved=book.serialize(),copy=new Notebook();copy.restore(saved);
  assert.deepEqual(copy.model.pages[0].strokes.map(s=>s.id),['s','vector']);
  assert.equal(QuantumInk.publishStroke(copy.model.pages[0].strokes[1]),QuantumInkShapes.svg(arrow));
  book.undo();assert.deepEqual(book.model,legacy);book.redo();assert.equal(book.serialize(),saved);
  for(const bad of [{shape:'invalid'},{color:'red'},{fill:'url(bad)'},{points:[[-1,4],[12,18]]}]){
    const broken=JSON.parse(saved);Object.assign(broken.pages[0].strokes[1],bad);
    assert.throws(()=>copy.restore(JSON.stringify(broken)));assert.equal(copy.serialize(),saved);
  }
  assert.throws(()=>copy.restore(JSON.stringify({...copy.model,version:1})));
});
