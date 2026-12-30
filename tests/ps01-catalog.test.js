import {test} from 'node:test';
import assert from 'node:assert/strict';
import {psTemplateCatalog,psTemplatePage,PS_BACKGROUNDS,psBackdrop,PS_ELEMENTS,psMakeElement,PS_PALETTES,psApplyPalette} from '../src/core/ps-catalog.js';
import {psExportSize} from '../src/core/ps-export.js';
test('the 24 stock designs are six groups of four independent, editable compositions',()=>{
 const all=psTemplateCatalog(),old='calculator error kitchen task12 timer myth formula-day find-error force journey trig function practice memo poster certificate webinar group schedule card portrait collage diptych object'.split(' '),expected='qx-step qx-tension qx-wave qx-problem qx-hour qx-ledger qx-review qx-erratum qx-myth qx-fold qx-gothic qx-hand'.split(' ');const rows=all.slice(0,24),groups=new Map(),geometries=new Set();assert.deepEqual(rows.map(x=>x.id),old);assert.deepEqual(all.map(x=>x.id).filter(k=>!old.includes(k)).sort(),expected.sort());assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 for (const m of all){
  if(old.includes(m.id))groups.set(m.categoryId,1+(groups.get(m.categoryId)||0));const a=psTemplatePage(m.id),b=psTemplatePage(m.id);
  assert.notStrictEqual(a.strokes,b.strokes);assert.deepEqual(a,b);assert.equal(a.name,m.title);
  assert.ok(a.strokes.filter(x=>x.tool==='text').length>=2);assert.equal(new Set(a.strokes.map(x=>x.id)).size,a.strokes.length);
  for (const s of a.strokes){assert.ok(s.points.flat().every(Number.isFinite));if(s.tool==='image'){assert.match(s.src,/^data:image\//);assert.equal(s.sourceRole,'photo-frame');assert.ok(s.crop.x+s.crop.w<=1+1e-10&&s.crop.y+s.crop.h<=1+1e-10);}}
  const signature=JSON.stringify(a.strokes.map(o=>[o.tool,o.points.map(([x,y])=>[+(x/a.width).toFixed(4),+(y/a.height).toFixed(4)])]));
  assert.ok(!geometries.has(signature),m.id+' only recolor/retype/resize');geometries.add(signature);
  a.strokes[0].name='edited';assert.notEqual(psTemplatePage(m.id).strokes[0].name,'edited');}
 assert.deepEqual([...groups.values()],[4,4,4,4,4,4]);
});
test('all four A4 stock designs export as physical 210 × 297 mm at 300 ppi',()=>{
 for(const id of ['practice','memo','poster','certificate','qx-gothic']){const d=psTemplatePage(id),s=psExportSize(d);assert.equal(d.unit,'mm');assert.equal(d.physicalWidthMM,210);assert.equal(d.physicalHeightMM,297);assert.equal(s.width,2480);assert.equal(s.height,3508);assert.ok(Math.abs(s.pointsWidth-595.28)<.01&&Math.abs(s.pointsHeight-841.89)<.01);}
});
test('art presets, elements, photo framing, protected scientific colors and local brand roles',()=>{
 assert.ok(PS_BACKGROUNDS.length>=20);assert.equal(new Set(PS_BACKGROUNDS.map(x=>x.id)).size,PS_BACKGROUNDS.length);const b1=psBackdrop('aurora'),b2=psBackdrop('aurora');b1.stops[0].color='#ff0000';assert.notDeepEqual(b1,b2);
 assert.ok(PS_ELEMENTS.every(m=>psMakeElement(m.id).length>0));assert.ok(PS_PALETTES.length>2);
 const f=psTemplatePage('force'),science=f.strokes.filter(x=>x.styleRole==='science');assert.ok(science.length>=9);
 const palette=psApplyPalette(f.strokes,'cobalt');for(const s of science)assert.deepEqual(s,palette.find(o=>o.id===s.id));
 const photos=psTemplatePage('diptych').strokes.filter(o=>o.tool==='image');assert.equal(photos.length,2);assert.equal(photos[0].src,photos[1].src);assert.deepEqual(photos[0].crop,photos[1].crop);assert.equal(photos[1].adjust.saturation,0);assert.deepEqual(psApplyPalette(photos,'nightlab'),photos);
 for(const id of ['portrait','collage','calculator','object','kitchen'])assert.ok(psTemplatePage(id).strokes.some(s=>s.tool==='image'&&s.w>0&&s.h>0));
});