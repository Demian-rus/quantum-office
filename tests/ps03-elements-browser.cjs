/* Independent browser route for native, nested Photo Studio geometry. */
const A=require('node:assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
const source=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),negative=process.argv.includes('--expect-red');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const report={sha:crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),checks:[],errors:[],fails:[]};
 const check=async(n,f)=>{try{report.checks.push([n,await f()??true]);}catch(e){report.fails.push([n,e.stack]);}};
 const shot=(p,n)=>p.screenshot({path:path.join(out,n+'.png')});
 const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const open=async(p)=>{await p.goto(pathToFileURL(source).href);await p.locator('[data-action=route][data-target=photo]').first().click();await p.locator('.ps-home [data-ps-template=kitchen]').first().click();await require('./ps04-preview-fixture.cjs').ps04AcceptTemplatePreview(p);await p.locator('#qs-stage').waitFor();await p.locator('[data-action=photo-fit]').first().click();await settle(p);
 if(!await p.locator('.qs-sidebar').isVisible()||await p.locator('.ps02-lib').getAttribute('data-ps02-section')!=='elements')await p.locator('.qs-nav [data-panel=elements]').click();await settle(p);};
 const state=p=>p.evaluate(()=>({document:JSON.stringify(psCurrentProject()),undo:qoPhotoHistory.length,redo:qoPhotoRedo.length,ids:qoPhotoSelection().map(o=>o.id)}));
 const thumb=async(t)=>{await t.scrollIntoViewIfNeeded();await t.evaluate(e=>new Promise((res,rej)=>{const end=Date.now()+10000;function ck(){if(e.dataset.ps02Ready==='true'){const d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let pixels=0;for(let i=3;i<d.length;i+=4)if(d[i])pixels++;pixels>5?res():rej(Error('blank '+e.dataset.ps02ElementThumb));return;}if(Date.now()>end)return rej(Error('timeout '+e.dataset.ps02ElementThumb));setTimeout(ck,25);}ck();}));};
 const go=async(p,id)=>{await p.locator('[data-ps03-cat="'+id+'"]').click();await settle(p);};
 const back=async p=>{await p.locator('[data-ps03-back]').click();await settle(p);};
 try{
  const c=await b.newContext({viewport:{width:2047,height:746},offline:true,locale:'ru-RU',reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>report.errors.push(e.message));await open(p);
  if(negative){A.equal(await p.locator('[data-ps03-cat=fig]').count(),0,'PS02 must fail nested path');report.checks.push(['RED confirmed: no nested Figures category',true]);await shot(p,'red-ps02');return;}
  await check('root categories real, no document mutation, expected ten',async()=>{A.equal(await p.locator('[data-ps03-cat]').count(),10);const before=await state(p);await shot(p,'overview-2047');await go(p,'fig');A.deepEqual(await state(p),before);A.equal(await p.locator('[data-ps03-group]').count(),9);await shot(p,'figures-2047');const noMissing=await p.locator('.ps03-elements [data-qo-icon=missing-icon]').count();A.equal(noMissing,0);});
  await check('nested stars route: all 12 visible and nonempty; back remembers scroll & collapses',async()=>{
   await p.locator('[data-ps03-collapse=basic]').click();const sc=p.locator('.qs-sidebar-scroll');await p.locator('[data-ps03-all=stars]').scrollIntoViewIfNeeded();const top=await sc.evaluate(e=>e.scrollTop);await p.locator('[data-ps03-all=stars]').click();await settle(p);
   const stars=p.locator('canvas[data-ps02-element-thumb^=shape-star]');A.equal(await stars.count(),12);for(let i=0;i<await stars.count();i++)await thumb(stars.nth(i));await shot(p,'stars-full');
   await back(p);A.equal(await p.locator('[data-ps03-collapse=basic]').getAttribute('aria-expanded'),'false');const actual=await sc.evaluate(e=>e.scrollTop);A.ok(Math.abs(top-actual)<6,top+' != '+actual);await p.locator('[data-ps03-collapse=basic]').click();
  });
  await check('all 98 shape specimens and 11 legacy figures paint; groups are actual nested grids',async()=>{
   const ids=new Set();
   for(const g of ['lines','basic','polygons','stars','arrows','flow','speech','marks','legacy']){
    await p.locator('[data-ps03-all="'+g+'"]').click();await settle(p);const thumbs=p.locator('canvas[data-ps02-element-thumb]');
    for(let i=0;i<await thumbs.count();i++){const el=thumbs.nth(i);await thumb(el);const id=await el.getAttribute('data-ps02-element-thumb');A.ok(!ids.has(id),'duplicate '+id);ids.add(id);}
    await shot(p,'group-'+g);await back(p);}
   A.equal([...ids].filter(x=>x.startsWith('shape-')).length,98);return {total:ids.size,native:[...ids].filter(x=>x.startsWith('shape-')).length};
  });
  await check('star favorite is nonmutating, insertion and parameter editing use real controls',async()=>{
   await p.locator('[data-ps03-all=stars]').click();await p.locator('[data-ps-element=shape-star-5]').scrollIntoViewIfNeeded();const before=await state(p),star=p.locator('[data-ps02-star=element][data-ps02-key=shape-star-5]');
   await star.locator('..').hover();await star.click();A.deepEqual(await state(p),before);A.equal(await star.getAttribute('aria-pressed'),'true');
   await p.locator('[data-ps02-scope=favorites]').click();A.equal(await p.locator('[data-ps-element=shape-star-5]').count(),1);
   await p.locator('[data-ps-element=shape-star-5]').click();await settle(p);
   A.equal(await p.evaluate(()=>qoPhotoObject()?.psShape?.id),'shape-star-5');
   const n=await p.evaluate(()=>qoPhotoHistory.length),img=await p.evaluate(()=>psRenderPage(psLivePage()).then(c=>c.toDataURL()));
   if(!await p.locator('[data-ps03-shape-param=rays]').isVisible())await p.locator('.ps02-context [data-action=photo-toggle-right]').click();
   await p.locator('[data-ps03-shape-param=rays]').fill('11');await p.locator('[data-ps03-shape-param=rays]').press('Tab');A.equal(await p.evaluate(()=>qoPhotoObject().psShape.params.rays),11);A.equal(await p.evaluate(()=>qoPhotoHistory.length),n+1);
   await p.locator('[data-ps03-shape-param=inner]').fill('0.35');await p.locator('[data-ps03-shape-param=inner]').press('Tab');A.equal(await p.evaluate(()=>qoPhotoObject().psShape.params.inner),.35);
   const mutated=await p.evaluate(()=>psRenderPage(psLivePage()).then(c=>c.toDataURL()));A.notEqual(img,mutated);
   await p.locator('[data-ps03-shape-fill]').click();A.equal(await p.evaluate(()=>qoPhotoObject().fill),false);
   await p.locator('[data-ps03-shape-stroke]').fill('#ba2d22');await p.locator('[data-ps03-shape-stroke]').dispatchEvent('change');A.equal(await p.evaluate(()=>qoPhotoObject().strokeColor),'#ba2d22');
   await p.locator('.ps03-context-tools [data-ps03-ctx=geometry]').click();A.equal(await p.evaluate(()=>document.activeElement?.dataset.ps03ShapeParam),'rays');
   await p.locator('#qs-object-rotation').fill('37');await p.locator('#qs-object-rotation').press('Tab');A.equal(await p.evaluate(()=>qoPhotoObject().rotation),37);
   await p.locator('#qs-object-w').fill('242');await p.locator('#qs-object-w').press('Tab');A.ok(Math.abs(await p.evaluate(()=>qoPhotoBounds(qoPhotoObject()).w)-242)<1);
   await p.locator('#qs-object-size').fill('12');await p.locator('#qs-object-size').press('Tab');A.equal(await p.evaluate(()=>qoPhotoObject().size),12);
   await p.locator('#qs-object-color').fill('#1682bb');await p.locator('#qs-object-color').dispatchEvent('change');A.equal(await p.evaluate(()=>qoPhotoObject().color),'#1682bb');
   await p.locator('[data-ps03-shape-fill]').click();A.equal(await p.evaluate(()=>qoPhotoObject().fill),true);
   await shot(p,'star-edited');
   const saved=await p.evaluate(()=>JSON.stringify(psCurrentProject()));await p.locator('[data-action=photo-undo]:visible').first().click();A.notEqual(await p.evaluate(()=>JSON.stringify(psCurrentProject())),saved);await p.locator('[data-action=photo-redo]:visible').first().click();A.equal(await p.evaluate(()=>JSON.stringify(psCurrentProject())),saved);
  });
  await check('drag-to-canvas inserts editable figure at drop point, search synonyms retained',async()=>{
   await p.locator('[data-ps02-scope=all]').click();await back(p);await back(p);
   const search=p.locator('[data-ps02-search]');await search.fill('пентаграмма');A.ok(await p.locator('[data-ps-element=shape-star-5]').count());
   await p.locator('[data-ps02-search]').fill('кольцо');A.ok(await p.locator('[data-ps-element=shape-ring]').count());await p.locator('.qs-nav [data-panel=templates]').click();await p.locator('.qs-nav [data-panel=elements]').click();A.equal(await search.inputValue(),'кольцо');
   const target=p.locator('[data-ps-element=shape-ring]'),canvas=p.locator('#qo-photo-canvas'),r=await canvas.boundingBox(),before=await p.evaluate(()=>qoPhotoStrokes.length);
   await target.dragTo(canvas,{targetPosition:{x:r.width*.73,y:r.height*.71}});await settle(p);A.equal(await p.evaluate(()=>qoPhotoStrokes.length),before+1);
   const got=await p.evaluate(()=>{const o=qoPhotoObject(),b=qoPhotoBounds(o);return {id:o.psShape.id,u:(b.x+b.w/2)/qoPhotoCanvasW,v:(b.y+b.h/2)/qoPhotoCanvasH}});A.equal(got.id,'shape-ring');A.ok(Math.abs(got.u-.73)<.02&&Math.abs(got.v-.71)<.02,JSON.stringify(got));
   await search.fill('');
  });
  await check('nonfigure categories expose old usable native objects; thumbnails paint',async()=>{
   for(const id of ['graphic','frame','collage','icon','label','decor','scheme','science','mine']){await go(p,id);const els=p.locator('canvas[data-ps02-element-thumb]');if(id!=='mine')A.ok(await els.count()>0,id);for(let i=0;i<await els.count();i++)await thumb(els.nth(i));await back(p);}
  });
  await check('width control changes panel and preserves project selection',async()=>{
   const old=await state(p),h=p.locator('[data-ps03-resize]'),w=await p.locator('.qs-sidebar').evaluate(e=>e.offsetWidth);await h.focus();await h.press('ArrowRight');await settle(p);A.ok(await p.locator('.qs-sidebar').evaluate(e=>e.offsetWidth)>w);A.deepEqual(await state(p),old);
  });
  await c.close();
  for(const w of [1366,1024])await check('narrow panels at '+w+' final sample not clipped',async()=>{
   const c=await b.newContext({viewport:{width:w,height:768},offline:true,locale:'ru-RU'}),p=await c.newPage();p.on('pageerror',e=>report.errors.push(e.message));p.setDefaultTimeout(25000);await open(p);await go(p,'fig');await shot(p,'figures-'+w);
   await p.locator('[data-ps03-all=stars]').click();await settle(p);const last=p.locator('[data-ps-element^=shape-star-]').last();await last.scrollIntoViewIfNeeded();await settle(p);
   const widths=await p.locator('.ps03-elements').evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth}));A.ok(widths.scroll<=widths.client+1,JSON.stringify(widths));
   const visible=await last.evaluate(e=>{const r=e.getBoundingClientRect(),side=e.closest('.qs-sidebar-scroll').getBoundingClientRect(),head=e.closest('.ps03-elements').querySelector('.ps03-lib-head').getBoundingClientRect();return r.left>=side.left-1&&r.right<=side.right+1&&r.bottom<=side.bottom+1&&r.top>=head.bottom-1});A.ok(visible,'last not inside panel viewport');await shot(p,'stars-last-'+w);await c.close();return widths;
  });
 }catch(e){report.fails.push(['harness',e.stack]);}
 finally{await b.close();fs.writeFileSync(path.join(out,'nested-geometry.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks,fails:report.fails,errors:report.errors}));if(report.fails.length||report.errors.length)process.exitCode=1;}
})().catch(err=>{console.error(err);process.exit(1)});
