import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studioGroupInspectorMarkup} from '../src/core/studio-inspector.js';
import {validateStudioProject} from '../src/core/studio-model.js';
const get=s=>readFileSync(new URL('../'+s,import.meta.url));
test('No selection, multi-selection and DOM-free inspection preserve original markup',()=>{
 const html='<aside><p>Описание проекта</p></aside>';
 assert.equal(studioGroupInspectorMarkup(html,{createElement(){throw Error('must not parse')}}),html);
 const selected='<input id="qs-object-rotation">';assert.equal(studioGroupInspectorMarkup(selected,null),selected);
});
test('Both packaged native optics examples validate and preserve every editable layer after file round-trip',()=>{
 const config=JSON.parse(get('src-tauri/tauri.conf.json'));
 assert.equal(config.bundle.resources['../content/author-kit/'],'content/author-kit/');
 for(const [name,count,photos] of [['optics-thin-lens',41,0],['optics-prism',8,1]]){
  const before=JSON.parse(get('content/author-kit/examples/'+name+'.qstudio'));
  assert.equal(before.strokes.length,count);assert.equal(new Set(before.strokes.map(o=>o.id)).size,count);
  assert.equal(before.strokes.filter(o=>o.tool==='image').length,photos);
  const model=validateStudioProject(before);
  assert.deepEqual(validateStudioProject(JSON.parse(JSON.stringify(model))),model);
 }
});