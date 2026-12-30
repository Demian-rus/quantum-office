/* Actual browser: collect pixel witnesses for stock backgrounds, transparency,
   photo darkening and editable pattern parameters without screenshot mocks. */
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{const [file,out]=process.argv.slice(2);if(!file||!out)throw Error('Office.html evidence.json');
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 try{const c=await b.newContext({offline:true});const p=await c.newPage();await p.goto(pathToFileURL(path.resolve(file)).href);
 const proof=await p.evaluate(async()=>{
  async function sample(spec){
   const cv=document.createElement('canvas');cv.width=240;cv.height=160;const g=cv.getContext('2d',{willReadFrequently:true});let image=null;
   if(spec.photoKey){image=new Image();image.src=psStudioImage(spec.photoKey);await image.decode();}
   psPaintBackdrop(g,spec,240,160,image);const bytes=g.getImageData(0,0,240,160).data;let hash=2166136261,v=0,lo=255,hi=0;for(let i=0;i<bytes.length;i++){hash=Math.imul(hash^bytes[i],16777619)>>>0;if(i%4===0){lo=Math.min(lo,bytes[i]);hi=Math.max(hi,bytes[i]);}if(i%4===3)v+=bytes[i];}return {hash:hash.toString(16),alphaMean:v/(240*160),redRange:hi-lo};}
  const presets=[];for(const spec of PS_BACKGROUNDS)presets.push({id:spec.id,kind:spec.kind,...await sample(spec)});
  const changed=[];for(const id of ['aurora','ultramarine','coffee-bg','dots','paper','sound','iso']){const spec=psBackdrop(id),test={...spec};if(spec.kind==='linear')test.angle+=46;else if(spec.kind==='radial')test.offsetX=.1;else test.opacity=.03;
   changed.push({id,before:(await sample(spec)).hash,after:(await sample(test)).hash});}
  return {presets,changed};
 });assert.ok(proof.presets.length>=20);assert.equal(new Set(proof.presets.map(s=>s.hash)).size,proof.presets.length);
 assert.equal(proof.presets.find(s=>s.id==='clear').alphaMean,0);assert.ok(proof.presets.filter(s=>s.kind!=='solid'&&s.kind!=='transparent').every(s=>s.redRange>0));assert.ok(proof.changed.every(s=>s.before!==s.after));
 fs.writeFileSync(out,JSON.stringify(proof,null,2));console.log(proof.presets.length+' distinct backgrounds; '+proof.changed.length+' editable parameter comparisons; transparent alpha=0.');
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});