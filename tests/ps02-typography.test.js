import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createHash} from 'node:crypto';
import {PS_TYPE_FAMILIES as families,PS_TYPE_PAIRS as pairs,psTypeLoadFor} from '../src/core/studio-text.js';
const source=p=>read(new URL('../'+p,import.meta.url),'utf8'),sha=b=>createHash('sha256').update(b).digest('hex');
test('30 non-system families, 18 distinct curated pairs, including PS01 identities',()=>{
 const legacy=Object.values(JSON.parse(source('docs/licenses/photo-fonts/fontsource-lock.json'))).map(x=>x.name),modern=JSON.parse(source('docs/licenses/photo-fonts-03/manifest.json')).map(x=>x.name),names=new Set(families.map(x=>x.name));assert.equal(legacy.length,30);assert.ok(modern.length>=20);assert.deepEqual([...names].sort(),[...legacy,...modern].sort());assert.equal(names.size,families.length);
 for(const n of ['Manrope','Montserrat','Oswald','PT Serif','Lora','IBM Plex Mono','Caveat','Russo One','Unbounded','Prata','Rubik','Literata'])assert.ok(names.has(n));
 assert.equal(pairs.length,18);assert.equal(new Set(pairs.map(p=>p.name)).size,18);assert.equal(new Set(pairs.map(p=>p.heading+'/'+p.body)).size,18);
 for(const p of pairs){assert.ok(names.has(p.heading)&&names.has(p.body));assert.notEqual(p.heading,p.body);}
});
test('all embedded WOFF2 assets match the reviewed manifest; special Prata № explicitly identified, not counted',()=>{
 const css=source('src/styles/ps01-typefaces.css'),manifest=JSON.parse(source('docs/licenses/photo-fonts/fontsource-lock.json')),wanted=new Map(Object.values(manifest).map(s=>[s.name,new Set(Object.values(s.files))]));assert.equal(wanted.size,30);
 let count=0;for(const m of css.matchAll(/@font-face\{font-family:"QXPS ([^"]+)";[^}]*?src:url\(data:font\/woff2;base64,([^)]*)\)/g)){const b=Buffer.from(m[2],'base64');assert.equal(b.subarray(0,4).toString(),'wOF2');assert.ok(wanted.get(m[1]).delete(sha(b)),m[1]);count++;}
 assert.equal(count,193);assert.ok([...wanted.values()].every(set=>!set.size));for(const slug of Object.keys(manifest))assert.match(source('docs/licenses/photo-fonts/'+slug+'.txt'),/OPEN FONT LICENSE|PT FONTS/i);
 const patch=JSON.parse(source('docs/licenses/photo-fonts/QX-Numero-Ink.json'));assert.equal(patch.countAsFamily,false);assert.equal(patch.subset,'U+2116 only');assert.equal(sha(Buffer.from(css.match(/src:url\(data:font\/ttf;base64,([^)]*)\)/)[1],'base64')),patch.assetSHA256);
});
test('missing registered face fails closed; document.fonts.load fulfillment with empty set alone is not proof',async()=>{
 const saved=Object.getOwnPropertyDescriptor(globalThis,'document');try{
 Object.defineProperty(globalThis,'document',{configurable:true,value:{fonts:{load:async()=>[]}}});
 assert.deepEqual(await psTypeLoadFor([{tool:'text',font:'Tektur',text:'Съешь ещё'}]),['Tektur']);
 document.fonts.load=async()=>{throw Error('Transcoder error')};assert.deepEqual(await psTypeLoadFor([{tool:'text',font:'Tektur',text:'Щ'}]),['Tektur']);
 document.fonts.load=async()=>[{}];assert.deepEqual(await psTypeLoadFor([{tool:'text',font:'Tektur',text:'Щ'}]),[]);
 }finally{if(saved)Object.defineProperty(globalThis,'document',saved);else delete globalThis.document;}
});
