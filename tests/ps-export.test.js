import test from 'node:test';import assert from 'node:assert/strict';import {psExportSize,psExportNames,psRasterDensity} from '../src/core/ps-export.js';
test('A4 raster and PDF dimensions derive from physical dimensions, not preview',()=>{let x=psExportSize({width:794,height:1123,unit:'mm',physicalWidthMM:210,physicalHeightMM:297,dpi:300});assert.equal(x.width,2480);assert.equal(x.height,3508);assert.ok(Math.abs(x.pointsWidth-595.2756)<.01);assert.ok(Math.abs(x.pointsHeight-841.8898)<.01);});
test('thumbnail bounds preserve ratio and high-size export fails safely',()=>{assert.equal(psExportSize({width:1080,height:1920,dpi:96},320).height,320);assert.throws(()=>psExportSize({width:10000,height:10000}));});
test('export names are ordered, inert and retain extension',()=>{assert.deepEqual(psExportNames('Урок.qstudio',2,'png'),['Урок-01.png','Урок-02.png']);assert.equal(psExportNames('A:B',1,'pdf')[0],'A-B.pdf');});
test('original-resolution export dimensions and 300 DPI raster metadata',()=>{
 assert.equal(psExportSize({width:4096,height:2731,exportWidth:6000,exportHeight:4000}).width,6000);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgAB48ooJwAAAABJRU5ErkJggg==','base64');
 const d=psRasterDensity(png,'image/png',300),v=new DataView(d.buffer);assert.equal(v.getUint32(37),0x70485973);assert.equal(v.getUint32(41),11811);assert.equal(v.getUint32(45),11811);assert.equal(d[49],1);
 const jpg=psRasterDensity(Uint8Array.from([255,216,255,217]),'image/jpeg',300);assert.equal(jpg[13],1);assert.equal((jpg[14]<<8)|jpg[15],300);assert.equal((jpg[16]<<8)|jpg[17],300);
});
