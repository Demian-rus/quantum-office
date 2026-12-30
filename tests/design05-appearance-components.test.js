import test from 'node:test';
import assert from 'node:assert/strict';
import {qaLabSpecimen} from '../src/core/appearance-settings.js';
test('Art-direction laboratory: no specimen in regular build or unknown mode',()=>{
 for(const mode of [undefined,null,'','unknown','__proto__','constructor'])assert.equal(qaLabSpecimen(mode),'');
});
test('Appearance lab: every direction has a labelled fixed document, not a document editor',()=>{
 const layouts=new Set();
 for(const kind of ['editorial','precision','professional']){
  const html=qaLabSpecimen(kind);
  assert.match(html,/Маятник/);assert.match(html,/не открытый файл/);assert.match(html,/0,50 м/);
  assert.match(html,/<figure[^>]+aria-labelledby="q5-preview-title"/);
  assert.doesNotMatch(html,/<(?:script|iframe|img|input|button)|contenteditable\s*=|(?:href|src)\s*=/i);
  layouts.add(html.match(/<h3 id="q5-preview-title">(.*?)<\/h3>/)[1]);
 }
 assert.equal(layouts.size,3);
});
