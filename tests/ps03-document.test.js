import test from 'node:test';
import assert from 'node:assert/strict';
import {psCreateDocument,psEncodeProject,psUnpackProject,psSnapshotDocument,psPackProject} from '../src/core/studio-project.js';
import {psLibReadPortable,psLibCapture,psLibPortable,psLibCopyRecord} from '../src/core/ps02-library.js';
const title={id:'title',tool:'text',name:'Заголовок',text:'Физика на кухне',points:[[20,85]],size:34,font:'Manrope',runs:[{start:0,end:6,bold:true,color:'#223344'},{start:10,end:15,font:'Tektur',italic:true}]};
function setup(){return psCreateDocument({version:1,width:400,height:230,bg:'#ffffff',imageSrc:'',strokes:[structuredClone(title)]},'Кухня');}
function record(d){return {format:'QX-PHOTO-TEMPLATE',version:2,id:'u-ps03-proof',title:'Примерка',kind:'project',fields:{},payload:psLibCapture(d,'project')};}
test('PS03 old v1/v2 and exact styled word survive QSTUDIO, two revisions and QSTEMPLATE transport',()=>{
 const d=setup(),snapshot=psSnapshotDocument(d),encoded=psEncodeProject(d),direct=psUnpackProject(JSON.parse(encoded));
 assert.deepEqual(direct.pages[0].strokes,[title]);assert.deepEqual(psUnpackProject(d.pages[0]).pages[0].strokes,[title]);
 const p=d.pages[0],w=p.strokes[0];w.runs[1].font='Caveat';const next=psSnapshotDocument(d,snapshot);
 assert.equal(snapshot.pages[0].strokes[0].runs[1].font,'Tektur');assert.equal(next.pages[0].strokes[0].runs[1].font,'Caveat');assert.equal(next.pages[0].strokes[0].runs[0].bold,true);
 const r=record(d);for(const photos of [false,true]){const e=psLibPortable(r,photos),copied=psLibCopyRecord(psLibReadPortable(e));assert.deepEqual(copied.pages[0].strokes[0].runs,w.runs);assert.notEqual(copied.id,d.id);}
});
test('PS03 partial-font data checked before new or old document can open; no current model mutated',()=>{
 const d=setup(),r=psPackProject(d),encoded=psEncodeProject(d);for(const font of [false,null,{},[],3,'','  ','B'.repeat(101),'bad\nname','\u007f','data:font/ttf;base64,abc','blob:abc']){const raw=structuredClone(r);raw.pages[0].strokes[0].runs[1].font=font;assert.throws(()=>psUnpackProject(raw),/QSTUDIO/,JSON.stringify(font));assert.equal(psEncodeProject(d),encoded);}
});
test('PS03 legacy run without font and missing, but legitimate, local family name survive transport',()=>{
 const d=setup();d.pages[0].strokes[0].runs=[{start:0,end:4,underline:true},{start:10,end:15,font:'Local Гарнитура № 2'}];
 const exported=psLibPortable(record(d),false),r=psUnpackProject(exported.payload);assert.deepEqual(r.pages[0].strokes[0].runs,d.pages[0].strokes[0].runs);
});
