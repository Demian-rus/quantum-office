'use strict';
/* Raster alignment: the oracle is independent browser geometry + original authored pixels. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
(async()=>{const file=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),url=pathToFileURL(file).href,rows=[],errors=[];fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
const near=(x,y,n)=>A.ok(Math.abs(x-y)<=1.01,n+' '+x+' vs '+y);
try{for(const dims of [[128,96],[3200,1800]]){
 const c=await b.newContext({viewport:{width:1440,height:950}}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));try{
 await p.goto(url);await p.locator('[data-action=route][data-target=photo]').first().click();const data=await p.evaluate(([w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#748795';g.fillRect(0,0,w,h);g.fillStyle='#fd9540';g.fillRect(w*.20,h*.23,w*.32,h*.3);return c.toDataURL();},dims);await p.locator('#qo-photo-file').setInputFiles({name:'Raster calibration.png',mimeType:'image/png',buffer:Buffer.from(data.split(',')[1],'base64')});await p.locator('#qo-photo-canvas').waitFor();
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const point=async(u,v)=>p.evaluate(([u,v])=>{const r=document.querySelector('#qo-photo-canvas').getBoundingClientRect();return {x:Math.round(r.left+r.width*u),y:Math.round(r.top+r.height*v),w:r.width,h:r.height,u,v};},[u,v]);
 const action=async id=>{const el=p.locator('[data-action="'+id+'"]').first();await el.evaluate(o=>{for(let a=o.parentElement;a;a=a.parentElement){if(a.localName==='details')a.open=true;}});await el.click();};
 await p.locator('[data-action=photo-fit]').click();await settle();
 const sizes=await p.evaluate(()=>{const a=document.querySelector('#qo-photo-canvas'),s=document.querySelector('#qs-stage'),r=a.getBoundingClientRect(),t=s.getBoundingClientRect();return {w:a.width,h:a.height,cx:r.x+r.width/2,cy:r.y+r.height/2,sx:t.x+t.width/2,sy:t.y+t.height/2,id:qoPhotoObject()?.id};});A.deepEqual([sizes.w,sizes.h],dims);near(sizes.cx,sizes.sx,'fit X');near(sizes.cy,sizes.sy,'fit Y');A.ok(sizes.id);
 const z=dims[0]===128?2:.35;await p.evaluate(z=>qoPhotoZoomTo(z),z);await settle();const mid=await point(.49,.53);await p.mouse.click(mid.x,mid.y);A.equal(await p.evaluate(()=>qoPhotoObject()?.id),sizes.id);
 const scene=await p.evaluate(()=>JSON.stringify(qoPhotoState()));const renderHash=async()=>createHash('sha256').update(Buffer.from((await p.evaluate(async()=>{const c=await psRenderPage(psCurrentPage());return c.toDataURL();})).split(',')[1],'base64')).digest('hex');
 const clean=await renderHash();await action('photo-rulers');await action('photo-screen-grid');
 const safe=p.locator('[data-ps-act=safe]').first();await safe.click();A.equal(await renderHash(),clean,'same decoded PNG with grid + safe margins + rulers');A.equal(await p.evaluate(()=>JSON.stringify(qoPhotoState())),scene);
 await action('photo-crop-start');const ratio=p.locator('#qs-crop-ratio');await ratio.waitFor();await ratio.selectOption('1');await ratio.selectOption('free');const g=await p.evaluate(()=>({crop:{...qoCropSession.crop},full:{...qoCropSession.full},g:qoPhotoCropGeometry().handles.find(h=>h.key==='e').point}));const edge=await point(g.g[0]/dims[0],g.g[1]/dims[1]);
 // Bring this edge into the live viewport rather than targeting a control behind an inspector.
 await p.evaluate(([u,v])=>{const s=document.querySelector('#qs-stage');s.scrollLeft=s.scrollWidth*u-s.clientWidth*u;s.scrollTop=s.scrollHeight*v-s.clientHeight*v;},[g.g[0]/dims[0],g.g[1]/dims[1]]);await settle();const start=await point(g.g[0]/dims[0],g.g[1]/dims[1]),delta=Math.round(Math.min(50,start.w*.10));A.ok(await p.evaluate(pt=>document.elementFromPoint(pt.x,pt.y)?.id==='qo-photo-canvas',start));
 await p.mouse.move(start.x,start.y);await p.mouse.down();await p.mouse.move(start.x-delta,start.y,{steps:5});await p.mouse.up();const changed=await p.evaluate(()=>({...qoCropSession.crop}));near((g.crop.w-changed.w)*start.w,delta,'actual crop handle displacement');await action('photo-crop-cancel');
 // Recenter original for an independent two-point mask stroke. Authored layer covers the original document.
 await p.locator('[data-action=photo-fit]').click();await p.evaluate(z=>qoPhotoZoomTo(z),z);await settle();await action('photo-ps-mask-add');
 const p0=await point(.48,.49),p1=await point(.52,.51);await p.mouse.move(p0.x,p0.y);await p.mouse.down();await p.mouse.move(p1.x,p1.y,{steps:7});await p.mouse.up();
 const stroke=await p.evaluate(()=>qoPhotoObject()?.localMasks?.[0]?.strokes?.[0]?.points);A.ok(stroke?.length>=2,'real selected photo recorded local mask');const end=stroke.at(-1),first=stroke[0];
 const report=await p.evaluate(()=>{const r=document.querySelector('#qo-photo-canvas').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});for(const [pt,m] of [[p0,first],[p1,end]]){near(report.x+report.w*m[0],pt.x,'mask x');near(report.y+report.h*m[1],pt.y,'mask y');}
 rows.push({dims,z,source:clean,cropDelta:delta,maskSamples:stroke.length,maskEndpoints:[first,end],center:sizes});
 }finally{await c.close();}
 }
 A.deepEqual(errors,[]);console.log('PASS original pixels, click, crop drag, two-point mask and chrome-free canonical PNG',rows.map(x=>x.dims));
}finally{await b.close();fs.writeFileSync(path.join(out,'raster-alignment.json'),JSON.stringify({sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),rows,errors},null,2));}
})().catch(err=>{console.error(err);process.exitCode=1;});
