import '../src/vendor/jszip.min.js';

// JSZip's string stream can split a UTF-16 surrogate pair at a chunk boundary.
// Encode the whole HTML once; compare the extracted bytes, not a decoded string.
export async function makeOfflineZip(html){
 if(typeof html!=='string')throw new TypeError('Expected standalone HTML text');
 const bytes=Buffer.from(html,'utf8');
 const zip=new globalThis.JSZip();
 zip.file('Quantum-Office.html',bytes,{date:new Date(Date.UTC(1980,0,1))});
 const zipped=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:6}});
 const verified=await globalThis.JSZip.loadAsync(zipped,{checkCRC32:true});
 if(Object.keys(verified.files).length!==1||!bytes.equals(await verified.file('Quantum-Office.html').async('nodebuffer')))throw Error('Offline ZIP roundtrip failed');
 return zipped;
}
