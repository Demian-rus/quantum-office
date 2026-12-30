/* PHOTO STUDIO 01: synthetic QSTUDIO only. Ordinary built file, clean/no-network context. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{const file=path.resolve(process.argv[2]||'Quantum-Office.html'),dir=path.resolve(process.argv[3]||'evidence/ps01-typography');fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.QO_TEST_BROWSER||undefined,headless:true});
try{const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
await p.goto(pathToFileURL(file).href);
const initial=await p.evaluate(async()=>{
 route('photo');qoPsEnterEditor();qoPhotoCanvasW=800;qoPhotoCanvasH=600;qoPhotoBG='#ffffff';qoPhotoTransparent=false;qoPhotoStrokes=[];qoPhotoImage=null;qoPhotoImageSrc='';
 const measurements=[];
 for(const [w,h] of [[85,290],[76,68],[1080,1920],[1920,1080]]){
 qoPhotoCanvasW=w;qoPhotoCanvasH=h;
 for(const spec of psTypeSpecs){qoPhotoStrokes=[];await psTypeAddComposition(spec.key);const boxes=qoPhotoStrokes.map(o=>o.tool==='text'?qoPhotoTextLayout(o).bounds:{x:o.points[0][0],y:o.points[0][1],w:o.w,h:o.h});
 const minGap=Math.min(...boxes.slice(1).map((b,i)=>b.y-boxes[i].y-boxes[i].h));const bottom=Math.max(...boxes.map(b=>b.y+b.h));if(minGap<0||bottom>h+.5)throw Error('Clipped composition '+spec.key+' @ '+w+'x'+h+': gap '+minGap+', bottom '+bottom);measurements.push({type:spec.key,w,h,minGap,bottom});}
 }qoPhotoCanvasW=800;qoPhotoCanvasH=600;qoPhotoStrokes=[];const specs=[];
 for(const spec of psTypeSpecs){const n=qoPhotoStrokes.length;await psTypeAddComposition(spec.key);const a=qoPhotoStrokes.slice(n),g=a[0].groupId;specs.push({key:spec.key,n:a.length,allGrouped:!!g&&a.every(v=>v.groupId===g),edit:a.map(v=>v.psEquation?'equation':v.tool)});if(spec.key==='comparison'){qoPhotoGroupSelection(false);if(a.some(v=>v.groupId))throw Error('Ungroup failed');}}
 const h=qoPhotoStrokes.find(v=>v.brandRole==='heading'),b=qoPhotoStrokes.find(v=>v.brandRole==='body'),eq=qoPhotoStrokes.find(v=>v.psEquation);
 qoPhotoSetSelection([h.id,b.id]);const pair=PS_TYPE_PAIRS.find(v=>v.heading==='Oswald'&&v.body==='Manrope');psTypeApplyPair(pair.name);
 if(h.font!==pair.heading||b.font!==pair.body)throw Error('Role based pair failed');
 const m={...h,text:'Очень длинный заголовок с врезкой, единицами Ёж, Й, № 12, 45°, −3,5 м/с²',points:[[20,80]],size:34,textBox:{width:150,height:46},runs:[{start:6,end:13,bold:true,color:'#823329'}]};const wrap=qoPhotoTextLayout(m);if(!wrap.frameOverflow||wrap.lines.length<4||!psTypeWarning(m).includes('рамки'))throw Error('Overflow not reported');
 const asset=qoPhotoImages.get(eq.src);const tmp=document.createElement('canvas');tmp.width=asset.naturalWidth;tmp.height=asset.naturalHeight;const ctx=tmp.getContext('2d');ctx.drawImage(asset,0,0);const data=ctx.getImageData(0,0,tmp.width,tmp.height).data,alpha=data.filter((_,i)=>i%4===3);if(!alpha.some(x=>x>200)||!alpha.some(x=>x===0))throw Error('Opaque or blank formula');
 qoPhotoSetSelection([eq.id]);qoPhotoRightOpen=true;qoPhotoRefresh();
 return {specs,measurements,pairs:PS_TYPE_PAIRS.length,formula:{id:eq.id,source:eq.psEquation.source,dimensions:[tmp.width,tmp.height]},wrapLines:wrap.lines.length,fonts:[h.font,b.font]};
});
assert.equal(initial.specs.length,6);assert.ok(initial.specs.every(v=>v.n>=2&&v.allGrouped));assert.ok(initial.pairs>=8);
const btn=p.locator('[data-ps-type="equation-edit"]').first();await btn.waitFor({timeout:4000});await btn.click();
const d=p.locator('dialog[open]').last();await d.waitFor({timeout:5000});
await d.locator('[data-eq-code] > summary').click();const code=d.locator('textarea').first();await code.focus();await code.press('Control+a');await p.keyboard.insertText('F_{x} = ma_{x}');
await d.screenshot({path:path.join(dir,'editable-equation.png')});await d.locator('[data-eq-apply]').click();
await p.waitForFunction(()=>qoPhotoStrokes.some(o=>o.psEquation?.source==='F_{x} = ma_{x}'),{},{timeout:5000});
// Tiny, self-authored CFF/OFL-free test fixture: a single triangle glyph; real TTF uses Office's licensed local vendor font.
const formats={otf:'T1RUTwAJAIAAAwAQQ0ZGIKbhxZ8AAAJ0AAAAa09TLzJFIUQ1AAABAAAAAGBjbWFwAAwAlAAAAiAAAAA0aGVhZDAcIdIAAACcAAAANmhoZWEFUgH2AAAA1AAAACRobXR4ApQAPAAAAuAAAAAGbWF4cAACUAAAAAD4AAAABm5hbWV4XBqMAAABYAAAAMBwb3N0AAMAAAAAAlQAAAAgAAEAAAABAACt9qzOXw889QADA+gAAAAA51bvGwAAAADnVu8bAFAAAAIIArwAAAADAAIAAAAAAAAAAQAAAyD/OAAAAlgAPABkAfQAAQAAAAAAAAAAAAAAAAAAAAEAAFAAAAIAAAADAlgBkAAFAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAA/Pz8/AAAAQQBBAyD/OAAAAyAAyAAAAAAAAAAAAAAAAAAAACAAAAAAAAgAZgABAAAAAAABAAgAAAABAAAAAAACAAcACAABAAAAAAAEAAgAAAABAAAAAAAGAA8ADwADAAEECQABABAAHgADAAEECQACAA4ALgADAAEECQAEABAAHgADAAEECQAGAB4APFFYIFByb2JlUmVndWxhclFYUHJvYmUtUmVndWxhcgBRAFgAIABQAHIAbwBiAGUAUgBlAGcAdQBsAGEAcgBRAFgAUAByAG8AYgBlAC0AUgBlAGcAdQBsAGEAcgAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAABAAAAQf//AAAAQf///8AAAQAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEABAEAAQEBEFFYUHJvYmUtUmVndWxhcgABAQEY+BwC+BwD+BgE24v4nPlQBdMPi/YS1hEAAgEBBQ10ZXN0UVggUHJvYmUAAAABhwACAQEOG/js2xb4TAb7cPlQBQ747NsW+EwG+3D5UAUOAAJYADwAPAAA',ttf:fs.readFileSync(path.resolve(__dirname,'../src/vendor/fonts/DejaVuMathTeXGyre.ttf')).toString('base64')};
const more=await p.evaluate(async(formats)=>{
 const layer=qoPhotoStrokes.find(x=>x.psEquation);const doc=psCreateDocument(psLivePage(),'Проба формулы'),packed=psPackProject(doc),restored=psUnpackProject(packed);const eq=restored.pages[0].strokes.find(v=>v.psEquation);if(!eq||eq.src!==layer.src||eq.psEquation.source!==layer.psEquation.source)throw Error('Equation metadata failed round-trip');
 const fontData=[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n').match(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/);if(!fontData)throw Error('Embedded WOFF2 input unavailable');
 const bytes=Uint8Array.from(atob(fontData[1]),s=>s.charCodeAt(0)),name=await psTypeImportFont(new File([bytes],'Свой шрифт.woff2',{type:'font/woff2'}));
 if(!psTypeStatus(name)||!psTypeKnownFonts().includes(name))throw Error('Local font missing');
 const again=await psTypeImportFont(new File([bytes],'Свой шрифт.woff2',{type:'font/woff2'}));if(again!==name)throw Error('Local face ID changed');
 const signatures={};for(const [ext,encoded] of Object.entries(formats)){const buf=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),n=await psTypeImportFont(new File([buf],'QX '+ext+'.'+ext));if(!psTypeStatus(n)||(await document.fonts.load('20px "'+n+'"','A')).length!==1)throw Error('Local '+ext+' did not load');signatures[ext]=n;}
 let bad=false;try{await psTypeImportFont(new File(['not a font'],'bad.woff2'))}catch{bad=true}if(!bad)throw Error('Invalid font accepted');
 psTypeSearch='prata';psTypeFilter='all';const holder=document.createElement('div');holder.innerHTML=psTypeFontRows();if(holder.querySelectorAll('[data-ps-type=face]').length!==1)throw Error('Font search not selective');
 psTypeSearch='';const prefs=psTypePrefs();prefs.fav=[name];psTypeRecent(name);psTypeFilter='fav';holder.innerHTML=psTypeFontRows();if(holder.querySelector('[data-ps-type=face]')?.dataset.typeValue!==name)throw Error('Favorites filter');
 psTypeFilter='recent';holder.innerHTML=psTypeFontRows();if(holder.querySelector('[data-ps-type=face]')?.dataset.typeValue!==name)throw Error('Recent filter');
 psTypeFilter='all';return {equationSource:eq.psEquation.source,equationColor:eq.psEquation.color,portableRasterBytes:eq.src.length,fonts:{imported:name,formats:signatures,invalidRejected:bad,substringSearch:true,favorites:true,recent:true}};
},formats);
const openMissing=async()=>p.evaluate(()=>{const project=psCreateDocument(psLivePage(),'Проба переноса');const target=project.pages[0].strokes.find(v=>v.tool==='text');target.font='Local Missing Classroom 12';target.text='Недоступный шрифт';window.typeOpenDone=false;window.typeOpenError=null;qoPhotoFileLoad(new File([psEncodeProject(project)],'Тест.qstudio',{type:'application/json'})).then(()=>window.typeOpenDone=true,err=>{window.typeOpenError=err.message;window.typeOpenDone=true});});
const liveId=await p.evaluate(()=>psProjectActiveId());await openMissing();let warning=p.getByRole('dialog',{name:'Не хватает шрифтов'});await warning.waitFor({timeout:4000});assert.match(await warning.innerText(),/Segoe UI/);assert.equal(await p.evaluate(()=>psProjectActiveId()),liveId);await warning.getByRole('button',{name:'Отмена',exact:true}).click();await p.waitForFunction(()=>window.typeOpenDone);assert.equal(await p.evaluate(()=>psProjectActiveId()),liveId);
await openMissing();await warning.getByRole('button',{name:'Открыть с заменой'}).click();await p.waitForFunction(()=>window.typeOpenDone);const fallback=await p.evaluate(async()=>{if(window.typeOpenError)throw Error(window.typeOpenError);const font=qoPhotoStrokes.find(v=>v.text==='Недоступный шрифт')?.font;let blocked=false;try{await psRenderPage(psLivePage())}catch(e){if(!e.message.includes('Недоступный шрифт'))throw e;blocked=true;}return {font,blocked};});assert.equal(fallback.font,'Local Missing Classroom 12');assert.ok(fallback.blocked);
assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);const out={initial,more,fallback,errors,requests};fs.writeFileSync(path.join(dir,'composition-formula.json'),JSON.stringify(out,null,2));console.log('PASS six grouped template types, ungroup, 9 pairs, rich wrap/overflow, Office equation editor, re-edit, alpha + native QSTUDIO round trip, offline local WOFF2, favorites, recent, search.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
