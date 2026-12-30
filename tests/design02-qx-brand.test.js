import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {inflateSync} from 'node:zlib';import {createHash} from 'node:crypto';import vm from 'node:vm';
import {stageQxNativeIcon} from '../scripts/native-icon.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url)),kit=p=>read('brand/qx/'+p),cfg=JSON.parse(kit('identity.json'));
test('QX: six original vector constructions; artwork independent of network, stock clipart or installed fonts',()=>{
 for(const entry of kit('SHA256SUMS').toString().trim().split('\n')){const [sha,p]=entry.split('  ');assert.equal(createHash('sha256').update(kit(p)).digest('hex'),sha,p);}
 const svgs=cfg.concepts.map(([id])=>kit('concepts/'+id+'.svg').toString());assert.equal(svgs.length,6);assert.equal(new Set(svgs.map(s=>s.replace(/<title>.*?<\/title>/,''))).size,6);
 for(const dir of ['concepts','masters','family'])for(const n of readdirSync(new URL('../brand/qx/'+dir,import.meta.url)).filter(n=>n.endsWith('.svg'))){const s=kit(dir+'/'+n).toString();assert.doesNotMatch(s,/<(?:script|image|use|text|foreignObject|linearGradient)\b|(?:href|src)\s*=/i);assert.match(s,/viewBox="/);}
 for(const key of ['office','studio','ink','writer','sheets','slides'])assert.ok(kit('family/'+key+'.svg').toString().includes(cfg.field));
 for(const filename of ['mono','reverse']){const s=kit('masters/qx-'+filename+'.svg').toString();assert.equal(new Set([...s.matchAll(/ fill="([^"]+)"/g)].map(m=>m[1])).size,1);assert.ok(!s.includes(cfg.field));}
});
test('QX: bundled shell mark matches master geometry and remains decorative inside the named Home control',()=>{
 const source=read('src/core/workspace-icons.js').toString(),box=vm.createContext({});vm.runInContext(source,box);const mark=box.qoQxBrandMark();
 for(const path of [cfg.field,cfg.q,cfg.tail,cfg.x]){assert.ok(mark.includes('d="'+path+'"'));assert.ok(kit('masters/qx-primary.svg').toString().includes('d="'+path+'"'));}
 assert.match(mark,/aria-hidden="true"/);assert.match(mark,/focusable="false"/);assert.doesNotMatch(mark,/<title|gradient|href/i);
 const style=read('src/styles/workspace-icons.css').toString();assert.match(style,/data-qo-theme="dark".*\.qx-ink/);assert.match(style,/forced-colors:active[\s\S]*\.qx-field\s*\{\s*fill:CanvasText/);
 const build=read('scripts/build.mjs').toString();assert.match(build,/brand\/qx\/masters\/qx-primary\.svg/);assert.match(build,/image\/svg\+xml;base64/);
});
function png16(bytes){
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(bytes.readUInt32BE(16),16);assert.equal(bytes.readUInt32BE(20),16);assert.equal(bytes[24],8);assert.equal(bytes[25],6);
 const chunks=[];for(let i=8;i<bytes.length;){const n=bytes.readUInt32BE(i);if(bytes.toString('ascii',i+4,i+8)==='IDAT')chunks.push(bytes.subarray(i+8,i+8+n));i+=12+n;}
 const raw=inflateSync(Buffer.concat(chunks)),out=Buffer.alloc(1024);
 const paeth=(a,b,c)=>{const p=a+b-c,aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c);return aa<=bb&&aa<=cc?a:bb<=cc?b:c;};
 for(let y=0;y<16;y++){const f=raw[y*65];assert.ok(f<=4);for(let x=0;x<64;x++){const i=y*64+x,a=x>=4?out[i-4]:0,b=y?out[i-64]:0,c=x>=4&&y?out[i-68]:0;out[i]=(raw[y*65+1+x]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][f])&255;}}
 return (x,y)=>Array.from(out.subarray((y*16+x)*4,(y*16+x+1)*4));
}
test('QX: actual 16 px PNG retains a Q counter, opaque left stem, diagonal X crossing, and transparent corner',()=>{
 const pixel=png16(kit('png/qx-office-16.png'));assert.equal(pixel(0,0)[3],0);
 for(const [x,y] of [[3,6],[4,6],[3,7],[4,7]]){const [r,g,b,a]=pixel(x,y);assert.ok(r<65&&g<110&&b<105&&a===255,'dark interior counter at '+[x,y]);}
 const stem=pixel(1,7),cross=pixel(11,7);assert.ok(stem[0]>185&&stem[3]===255);assert.ok(cross[1]>150&&cross[1]>cross[0]+30);
 for(const n of [16,20,24,32,48,64,128,256,512,1024]){const data=kit('png/qx-office-'+n+'.png');assert.equal(data.readUInt32BE(16),n);assert.equal(data.readUInt32BE(20),n);}
});
test('QX: all Windows ICO entries match the actual shipped PNGs; offline staging copies that exact icon',()=>{
 const ico=kit('windows/Quantum-Office.ico'),sizes=[16,20,24,32,48,64,128,256];assert.equal(ico.readUInt16LE(0),0);assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),sizes.length);
 let end=6+sizes.length*16;for(const [i,n] of sizes.entries()){const e=6+i*16,w=ico[e]||256,h=ico[e+1]||256,len=ico.readUInt32LE(e+8),off=ico.readUInt32LE(e+12);assert.equal(w,n);assert.equal(h,n);assert.equal(ico.readUInt16LE(e+6),32);assert.equal(off,end);assert.deepEqual(ico.subarray(off,off+len),kit('png/qx-office-'+n+'.png'));end+=len;}assert.equal(end,ico.length);
 const temp=mkdtempSync(join(tmpdir(),'qx-native-icon-'));try{const target=join(temp,'test','icon.ico');assert.equal(stageQxNativeIcon(target),target);assert.deepEqual(readFileSync(target),ico);}finally{rmSync(temp,{recursive:true,force:true});}
});
