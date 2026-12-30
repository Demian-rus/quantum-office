import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {inkRasterHeader} from '../src/core/ink/image-staging.js';import {Module} from 'node:module';import {qwCheckEquation} from '../src/core/work-content.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),mod=new Module('jszip');mod._compile(read('src/vendor/jszip.min.js'),'jszip.cjs');
const JSZip=mod.exports,NS='http://schemas.openxmlformats.org/officeDocument/2006/math';
const text=s=>({nodeType:3,nodeValue:s,textContent:s});
function el(name,attrs={},children=[]){return {nodeType:1,tagName:name.toUpperCase(),localName:name,namespaceURI:null,style:{},childNodes:children,children:children.filter(c=>c.nodeType===1),getAttribute:k=>attrs[k]??null,hasAttribute:k=>Object.hasOwn(attrs,k),textContent:children.map(x=>x.textContent).join(''),querySelectorAll(k){return children.flatMap(c=>[c.localName===k?c:null,...(c.querySelectorAll?.(k)||[])].filter(Boolean));}};}
const M=(n,children=[],attrs={})=>({...el(n,attrs,children),namespaceURI:NS,getAttributeNS:(_s,k)=>attrs['m:'+k]??null});
const run=s=>M('r',[M('t',[text(s)])]);
function harness(content,codec=null){const root=el('div',{},content);
 const ctx=vm.createContext({document:{createElement:t=>t==='canvas'&&codec?codec.canvas:root},createImageBitmap:codec?.bitmap,inkRasterHeader,JSZip,Blob,TextDecoder,TextEncoder,Uint8Array,DataView,atob,btoa,ArrayBuffer,qwCheckEquation,console});
 vm.runInContext(read('src/core/writer-docx.js').replace(/^export .*$/gm,''),ctx);
 return {zip:async()=>JSZip.loadAsync(await (await vm.runInContext('qoDocxExport("source",{},"test")',ctx)).arrayBuffer()),fn:name=>vm.runInContext(name,ctx)};
}
test('QO-014: DOCX archive includes an editable fraction, not bare concatenated digits',async()=>{
 const formula=el('span',{'data-qo-equation':'\\frac{1}{2}'},[el('math',{},[el('mfrac',{},[el('mn',{},[text('1')]),el('mn',{},[text('2')])])])]);
 const zip=await harness([el('p',{},[formula])]).zip(),xml=await zip.file('word/document.xml').async('string');
 assert.match(xml,/<m:oMath[\s>]/);assert.match(xml,/<m:f>[\s\S]*<m:num>[\s\S]*<m:t[^>]*>1<\/m:t>[\s\S]*<m:den>[\s\S]*<m:t[^>]*>2<\/m:t>/);
});
test('QO-014: supported external OMML imports as structure; unsupported math explicitly rejects',()=>{
 const f=harness([]).fn('qoDocxMathSource');const n=M('oMath',[M('f',[M('num',[run('5')]),M('den',[run('7')])])]);const s=f(n),tree=qwCheckEquation(s);assert.equal(tree.list[0].t,'frac');assert.match(s,/5/);assert.match(s,/7/);
 assert.throws(()=>f(M('oMath',[M('unknownMath',[run('x')])])),/OMML|формул/i);
});
test('QO-015: WebP is converted to a supported image or explicitly refuses export without a decoder',async()=>{
 const webp='data:image/webp;base64,'+fs.readFileSync(new URL('./fixtures/global-repair-portrait.webp',import.meta.url)).toString('base64');
 await assert.rejects(harness([el('p',{},[el('img',{src:webp})])]).zip(),/WebP|WEBP|изображ/i);
});
test('QO-028: portrait PNG uses intrinsic 90:180 in both DrawingML extents',async()=>{
 const png=fs.readFileSync(new URL('./fixtures/global-repair-portrait.png',import.meta.url));const im=el('img',{src:'data:image/png;base64,'+png.toString('base64')});im.style.width='75%';
 const xml=await (await harness([el('p',{},[im])]).zip()).file('word/document.xml').async('string');
 for(const n of ['wp:extent','a:ext']){const m=xml.match(new RegExp('<'+n+' cx="(\\d+)" cy="(\\d+)"'));assert.ok(m);assert.ok(Math.abs(+m[1]/+m[2]-.5)<1e-5);}
});
test('QO-015: WebP decoder result is packaged as PNG, with matching type, relationship, aspect and cleanup',async()=>{
 const input=fs.readFileSync(new URL('./fixtures/global-repair-portrait.webp',import.meta.url));
 const png=fs.readFileSync(new URL('./fixtures/global-repair-portrait.png',import.meta.url));
 let painted=false,closed=false;
 const canvas={getContext:()=>({drawImage:()=>{painted=true;}}),toDataURL:()=>('data:image/png;base64,'+png.toString('base64'))};
 const codec={canvas,bitmap:async blob=>{assert.equal(blob.type,'image/webp');assert.deepEqual(Buffer.from(await blob.arrayBuffer()),input);
   return {width:90,height:180,close:()=>{closed=true;}};}};
 const zip=await harness([el('p',{},[el('img',{src:'data:image/webp;base64,'+input.toString('base64')})])],codec).zip();
 assert.ok(painted&&closed);assert.deepEqual([canvas.width,canvas.height],[90,180]);
 assert.deepEqual(await zip.file('word/media/image1.png').async('nodebuffer'),png);
 assert.match(await zip.file('word/_rels/document.xml.rels').async('string'),/image1\.png/);
 assert.match(await zip.file('[Content_Types].xml').async('string'),/ContentType="image\/png"/);
});
test('QO-014: external roots, scripts, fences and limits reconstruct semantic slots; unavailable accents refuse rather than flatten',()=>{
 const f=harness([]).fn('qoDocxMathSource'),slot=(k,...n)=>M(k,n),v=(k,s)=>M(k,[],{'m:val':s});
 const frac=slot('f',slot('num',run('a')),slot('den',run('b'))),root=slot('rad',slot('deg',run('3')),slot('e',frac));
 const sup=slot('sSubSup',slot('e',run('x')),slot('sub',run('i')),slot('sup',root));
 const tree=qwCheckEquation(f(slot('oMath',sup))).list[0];assert.equal(tree.t,'subsup');assert.equal(tree.c.list[0].t,'root');assert.equal(tree.c.list[0].a.list[0].t,'frac');
 const nary=slot('nary',slot('naryPr',v('chr','∑')),slot('sub',run('1')),slot('sup',run('n')),slot('e',run('x')));
 assert.match(f(slot('oMath',nary)),/∑_\{1\}\^\{n\}/);
 const mat=slot('m',slot('mr',slot('e',run('1')),slot('e',run('2'))));assert.throws(()=>f(slot('oMath',mat)),/OMML/);
 assert.throws(()=>f(slot('oMath',slot('acc',slot('accPr',v('chr','~')),slot('e',run('x'))))),/OMML/);
 assert.throws(()=>f(slot('oMath',slot('f',slot('num',run('1')),slot('num',run('2')),slot('den',run('3'))))),/OMML/);
});
