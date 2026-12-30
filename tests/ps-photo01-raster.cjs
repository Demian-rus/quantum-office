/* Real Chromium + isolated synthetic files. Does not read an installed profile or the network. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const br=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});try{
 const page=await br.newPage();await page.route('http://ps-photo.invalid/**',async r=>{const n=new URL(r.request().url()).pathname;
 if(n==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>PS01 offline raster acceptance</title>'});
 if(!['/studio-photo.js','/ps-photo-editor.js'].includes(n))return r.abort();await r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.resolve(__dirname,'../src/core',n.slice(1)))});});
 await page.goto('http://ps-photo.invalid/');const r=await page.evaluate(async()=>{
  const E=await import('./ps-photo-editor.js'),K=await import('./studio-photo.js');
  const C=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;},load=async src=>{const i=new Image();i.src=src;await i.decode();return i;},pix=(c,x,y)=>Array.from(c.getContext('2d').getImageData(x,y,1,1).data);
  // Distinct blocks in a half-transparent checker provide local, color and edge controls.
  const source=C(96,64),sg=source.getContext('2d');sg.fillStyle='rgba(64,100,150,.50)';sg.fillRect(0,0,96,64);sg.fillStyle='#ff3311';sg.fillRect(0,0,12,12);
  const pngFile=new File([await new Promise(ok=>source.toBlob(ok))],'synthetic.png',{type:'image/png'}),i=await K.psDecodePhoto(pngFile),data=source.toDataURL(),crop={x:0,y:0,w:1,h:1};
  const paint=(o,{w=96,h=64,screen=false,selected=false,compare=false}={})=>{const a=C(w,h),g=a.getContext('2d');g.scale(w/96,h/64);E.psDrawPhotoLayer(g,{id:'fx',psPhoto:true,...o},i.img,crop,0,0,96,64,screen,selected,compare);return a;};
  const stroke={mode:'add',radius:.22,softness:0,opacity:1,points:[[.5,.5]]},m={version:1,invert:false,amount:100,effect:'light',strokes:[stroke]},center=(c)=>pix(c,c.width>>1,c.height>>1);
  const plain=paint({}),light=paint({localMasks:[m]}),cut=paint({localMasks:[{...m,effect:'cutout'}]}),inverted=paint({localMasks:[{...m,effect:'cutout',invert:true}]}),restored=paint({localMasks:[{...m,effect:'cutout',strokes:[stroke,{...stroke,mode:'erase'}]}]});
  const sep=paint({adjust:{saturation:0},localMasks:[m]}),screenBefore=paint({adjust:{saturation:0}},{screen:true,selected:true,compare:true}),exportAfter=paint({adjust:{saturation:0}},{screen:false,selected:true,compare:true});
  const blurred=paint({localMasks:[{...m,effect:'blur',invert:true,strokes:[]}]});
  const striped=C(1800,1500),gx=striped.getContext('2d');gx.fillStyle='#192d63';gx.fillRect(0,0,1800,1500);gx.fillStyle='#ecba49';for(let x=0;x<1800;x+=2)gx.fillRect(x,0,1,1500);
  const stripes=await load(striped.toDataURL());function neutralEdge(masks){const c=C(1800,1500);E.psDrawPhotoLayer(c.getContext('2d'),{id:'zero',psPhoto:true,localMasks:masks},stripes,crop,0,0,1800,1500,false,false,false);return [pix(c,900,750),pix(c,901,750)];}
  const zeroReference=neutralEdge([]),zeroBlur=neutralEdge([{...m,effect:'blur',amount:0,invert:true,strokes:[]}]);
  const white=C(32,16),wg=white.getContext('2d');wg.fillStyle='white';wg.fillRect(0,0,32,16);
  const jpg=new Uint8Array(await (await new Promise(ok=>white.toBlob(ok,'image/jpeg'))).arrayBuffer());
  const exifAPP1=Uint8Array.of(255,225,0,34,69,120,105,102,0,0,73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,6,0,0,0,0,0,0,0);
  const rotatedFile=new File([jpg.slice(0,2),exifAPP1,jpg.slice(2)],'rotate.jpeg',{type:'image/jpeg'}),oriented=await K.psDecodePhoto(rotatedFile);
  const bad={};for(const f of [new File(['bad'],'bad.png',{type:'image/png'}),new File(['x'],'bad.svg',{type:'image/svg+xml'})]){try{await K.psDecodePhoto(f);bad[f.name]=false;}catch{bad[f.name]=true;}}
  const whiteImg=await load(white.toDataURL()),fill=C(137,101),fc=fill.getContext('2d');E.psDrawPhotoLayer(fc,{psPhoto:true,id:'fo',straighten:19},whiteImg,crop,0,0,137,101,false,false,false);
  // Create original at native 4000x3000 with one-pixel alternating lines; a 1000px preview upsample loses all detail.
  const big=C(4000,3000),bg=big.getContext('2d');bg.fillStyle='#1f2b39';bg.fillRect(0,0,4000,3000);bg.fillStyle='#c7cbd4';for(let x=0;x<4000;x+=2)bg.fillRect(x,0,1,3000);
  const bigImg=await load(big.toDataURL()),orig=bigImg.src,full=C(4000,3000),fg=full.getContext('2d'),t=performance.now();fg.scale(4,4);
  E.psDrawPhotoLayer(fg,{psPhoto:true,id:'native',adjust:{exposure:.1}},bigImg,crop,0,0,1000,750,false,false,false);
  const ms=Math.round(performance.now()-t),detail=[pix(full,1998,1500),pix(full,1999,1500)],blob=await new Promise(ok=>full.toBlob(ok,'image/png')),decoded=await createImageBitmap(blob);
  return {zeroReference,zeroBlur,plain:center(plain),light:center(light),outside:pix(light,85,32),cut:center(cut),inverted:center(inverted),inverseOutside:pix(inverted,85,32),restored:center(restored),sep:center(sep),screenBefore:center(screenBefore),exportAfter:center(exportAfter),blurEdge:pix(blurred,0,63),sourceRetained:i.src===data,oriented:[oriented.width,oriented.height],bad,corners:[[0,0],[0,100],[136,0],[136,100]].map(p=>pix(fill,...p)),native:{w:decoded.width,h:decoded.height,detail,unchanged:bigImg.src===orig,ms}};
 });
 assert.deepEqual(r.zeroBlur,r.zeroReference,'a local blur strength of zero must preserve every sample');assert.deepEqual(r.plain,r.screenBefore);assert.deepEqual(r.plain,r.outside);assert.deepEqual(r.plain,r.restored);assert.deepEqual(r.plain,r.inverted);assert.equal(r.cut[3],0);assert.equal(r.inverseOutside[3],0);
 assert.ok(r.light[0]>r.plain[0]+45&&Math.abs(r.light[3]-r.plain[3])<=1);assert.ok(Math.abs(r.sep[0]-r.sep[1])<=2&&Math.abs(r.exportAfter[0]-r.exportAfter[2])<=2);assert.ok(r.sourceRetained);
 assert.deepEqual(r.oriented,[16,32]);assert.deepEqual(r.bad,{'bad.png':true,'bad.svg':true});assert.ok(r.corners.every(c=>c[3]>=250));assert.ok(r.blurEdge[3]>=125&&r.blurEdge[3]<=131);
 assert.equal(r.native.w,4000);assert.equal(r.native.h,3000);assert.ok(r.native.unchanged);assert.ok(r.native.detail[0][0]-r.native.detail[1][0]>140);
 console.log('PASS actual Chromium raster / source identity / before-export separation / exact alpha / add-erase-invert / EXIF / invalid images / 12MP detail',JSON.stringify(r));
 if(process.env.PS_PHOTO_EVIDENCE){fs.mkdirSync(process.env.PS_PHOTO_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.PS_PHOTO_EVIDENCE,'raster.json'),JSON.stringify(r,null,2));}
 }finally{await br.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

