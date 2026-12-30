/* Art review: load real native design project through the ordinary Office input.
 * Export the author's canvas, never snapshot a separately generated thumbnail. */
const P=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{const {psTemplateCatalog,psTemplatePage}=await import('../src/core/ps-catalog.js');
const [file,out,limitId]=process.argv.slice(2);if(!file||!out)throw Error('Office.html output-folder [id]');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
try{const c=await browser.newContext({offline:true,viewport:{width:1366,height:768},acceptDownloads:true});const p=await c.newPage();await p.goto(pathToFileURL(P.resolve(file)).href);await p.locator('.global-bar [data-target="photo"]').first().click();const checks=[];
for(const m of psTemplateCatalog().filter(x=>!limitId||x.id===limitId)){const doc=psTemplatePage(m.id);
await p.locator('#qo-photo-file').setInputFiles({name:m.id+'.qstudio',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
await p.waitForFunction(id=>typeof qoPhotoStrokes!=='undefined'&&qoPhotoStrokes.some(x=>x.id.startsWith(id+'-')),m.id,{timeout:10000});
const r=await p.evaluate(async()=>{if(typeof psTypeLoadFor==='function')await psTypeLoadFor(qoPhotoStrokes);await document.fonts.ready;await qoPhotoWaitImages();const cv=document.createElement('canvas');cv.width=qoPhotoCanvasW;cv.height=qoPhotoCanvasH;qoPhotoPaint(cv.getContext('2d'),false);return {png:cv.toDataURL('image/png').split(',')[1],width:cv.width,height:cv.height,layers:qoPhotoStrokes.length,textBounds:qoPhotoStrokes.filter(o=>o.tool==='text').map(o=>({name:o.text,...qoPhotoTextBounds(o)})),fonts:[...new Set(qoPhotoStrokes.filter(o=>o.tool==='text').map(o=>o.font))]};});fs.writeFileSync(P.join(out,m.id+'.png'),Buffer.from(r.png,'base64'));delete r.png;checks.push({...m,...r});}
fs.writeFileSync(P.join(out,'art-checks.json'),JSON.stringify(checks,null,2));await c.close();console.log(checks.map(x=>[x.id,x.layers,x.width,x.height]));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
