import test from 'node:test';
import assert from 'node:assert/strict';
import {psCreateDocument,psEncodeProject,psUnpackProject,psPackProject} from '../src/core/studio-project.js';
import {psLibReadPortable,psLibCapture,psLibPortable,psLibCopyRecord} from '../src/core/ps02-library.js';
import {ps03MakeShape} from '../src/core/ps03-shapes.js';
function setup(){const [star]=ps03MakeShape('shape-star-5',1280,720);star.strokeColor='#887766';star.color='#226644';star.fill=false;star.rotation=-25.5;star.psShape.params.rays=11;star.psShape.params.inner=.38;const doc=psCreateDocument({version:1,width:1280,height:720,bg:'#ffffff',imageSrc:'',strokes:[star]},'Тест звезды');return {star,doc};}
const cleanFields={format:'QX-PHOTO-TEMPLATE',version:2,id:'u-ps03-star',title:'Звезда',kind:'project',fields:{}};
test('editable n-point star: geometry, path descriptor, colors, rotation and ID survive QSTUDIO and personal template round trip',()=>{
 const {star,doc}=setup(),raw=JSON.parse(psEncodeProject(doc));assert.deepEqual(psUnpackProject(raw).pages[0].strokes[0],star);
 const record={...cleanFields,payload:psLibCapture(doc,'project')};for(const includeImages of [true,false]){const transported=psLibPortable(record,includeImages);const restored=psLibCopyRecord(psLibReadPortable(JSON.parse(JSON.stringify(transported))));assert.deepEqual(restored.pages[0].strokes[0],star);assert.notEqual(restored.id,doc.id);}
});
test('bad shape payload fails validation before import and never changes the active project',()=>{
 const {doc}=setup(),before=psEncodeProject(doc);for(const mutate of [s=>s.psShape=null,s=>s.psShape.id='unavailable-shape',s=>s.psShape.params.inner=0,s=>s.psShape.params.rays=11.2,s=>s.psShape.params.extra='not accepted',s=>s.psShape.params={},s=>s.strokeColor='rgb(1 2 3)',s=>s.fill=7,s=>s.points.push([4,8]),s=>s.tool='rect']){const raw=psPackProject(doc);mutate(raw.pages[0].strokes[0]);assert.throws(()=>psUnpackProject(raw),/фигуры|QSTUDIO/i);assert.equal(psEncodeProject(doc),before);}
});
