import test from 'node:test';
import assert from 'node:assert/strict';
import {makeOfflineZip} from '../scripts/offline-zip.mjs';

test('standalone archive preserves astral math glyphs across JSZip string-stream boundaries',async()=>{
 for(const boundary of [16383,32767,65535]){
  const html='x'.repeat(boundary)+'𝘖𝛼𝑥'+ 'z'.repeat(11),expected=Buffer.from(html,'utf8');
  const archive=await makeOfflineZip(html),zip=await globalThis.JSZip.loadAsync(archive,{checkCRC32:true});
  assert.deepEqual(Object.keys(zip.files),['Quantum-Office.html']);
  assert.deepEqual(await zip.file('Quantum-Office.html').async('nodebuffer'),expected);
 }
});
