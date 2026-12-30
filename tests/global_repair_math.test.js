import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {qwCheckEquation,qwMathML,qwEquationVector} from '../src/core/work-content.js';
import {inkStageVector,inkVerifyResource} from '../src/core/ink/image-resources.js';
import {QW_STIX_GLYPHS} from '../src/core/ink/stix-glyphs.js';
const eq=source=>({version:3,source,color:'#17395d'});
test('QO-016: actual transformed ink on fraction scripts clears the STIX 0.150em minimum',()=>{
 const source=String.raw`x_{\frac{M}{M}}^{\frac{M}{M}}`;
 const {markup}=qwEquationVector(eq(source)),glyph=QW_STIX_GLYPHS.iM;
 const glyphs=[...markup.matchAll(/<path transform="translate\(([^ ]+) ([^)]+)\) scale\(([^ ]+) ([^)]+)\)" d="([^"]*)"\/>/g)].filter(m=>m[5]===glyph[3]);
 assert.equal(glyphs.length,4);
 const top=m=>+m[2]+(+m[4])*glyph[1],bottom=m=>+m[2]-(+m[4])*glyph[2];
 assert.ok(top(glyphs[0])-bottom(glyphs[3])>=32*.15-.002,'sub numerator intersects sup denominator');
});
test('QO-017: supplementary mathematical letters and digits remain single Unicode scalar values',()=>{
 for(const source of ['𝑥','𝟙','𝑥²','a^𝑥','𝑥+𝟙']){
  const ast=qwCheckEquation(source),ml=qwMathML(ast,false,false,1,true),v=qwEquationVector(eq(source));
  assert.ok(ml.isWellFormed()&&v.markup.isWellFormed());assert.ok(!new TextDecoder().decode(new TextEncoder().encode(v.markup)).includes('�'));
  assert.ok(ml.includes([...source].find(c=>c.codePointAt(0)>65535)));
 }
 assert.throws(()=>qwCheckEquation('\ud835'),/Unicode|символ/i);
});
test('before/after: archived reference fixtures from e9d9bb7 verify unchanged',async()=>{
 const entries=JSON.parse(fs.readFileSync(new URL('./fixtures/global-repair-legacy-ink-math.json',import.meta.url)));
 for(const entry of entries){assert.equal(await inkVerifyResource(structuredClone(entry)).then(x=>x.ref.key),entry.ref.key);}
});
test('new affected vectors stage with the dimensions they actually draw and survive reopen',async()=>{
 const m=eq(String.raw`x_{\frac{M}{M}}^{\frac{M}{M}}`),next=await inkStageVector('equation',m);await inkVerifyResource(structuredClone(next));
 assert.notEqual(next.ref.key,'ink-vector:dc226750696510841433a1083d3db60c28b6f55d241383f39f47dea2e02aa0ae');
 const draw=qwEquationVector(JSON.parse(next.data).model);assert.deepEqual(draw.box.slice(2),[next.ref.width,next.ref.height]);
});
test('QO-016/017: new staged shorthand scripts use actual drawn dimensions and invalid UTF-16 refuses',async()=>{
 for(const source of [String.raw`x_{\frac{M}{M}}²`,String.raw`x₁^{\frac{M}{M}}`]){const next=await inkStageVector('equation',eq(source));await inkVerifyResource(structuredClone(next));const drawn=qwEquationVector(JSON.parse(next.data).model);assert.deepEqual(drawn.box.slice(2),[next.ref.width,next.ref.height]);}
 await assert.rejects(inkStageVector('equation',eq('\ud835')),/Unicode/);
});
