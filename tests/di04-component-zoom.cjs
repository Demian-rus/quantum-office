/* DI04. Actual work and bank-original controls; no CSS mock. See reports for exact coverage.
  node tests/di04-component-zoom.cjs DEMO.html evidenceDir [--red] [--mutation] [--full] */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const [file,out,...args]=process.argv.slice(2),red=args.includes('--red'),mutate=args.includes('--mutation'),full=args.includes('--full');
const geometry=e=>{
 const round=x=>Math.round(x*100)/100, rect=r=>({x:round(r.x),y:round(r.y),w:round(r.width),h:round(r.height),right:round(r.right),bottom:round(r.bottom)});
 const cols=n=>{const s=getComputedStyle(n); return Object.fromEntries(['display','width','minInlineSize','maxInlineSize','flex','flexShrink','whiteSpace','gap','gridTemplateColumns','overflow'].map(k=>[k,s[k]]))};
 const details=[...e.querySelectorAll('button,select')].filter(n=>n.checkVisibility()).map(n=>{
  const r=n.getBoundingClientRect();const ra=document.createRange();ra.selectNodeContents(n);const ranges=n.localName==='select'?[]:[...ra.getClientRects()].filter(a=>a.width>0&&a.height>0).map(rect);
  const pts=n.hasAttribute('data-publish-fit')?[...ranges.map(a=>[a.x+a.w/2,a.y+a.h/2]),...[.13,.5,.87].map(f=>[r.x+r.width*f,r.y+r.height/2])]:[[r.x+r.width/2,r.y+r.height/2]];
  return {role:n.dataset.publishFit||n.dataset.zoomStep||n.localName,label:n.title||n.getAttribute('aria-label')||n.innerText,selected:n.getAttribute('aria-pressed'),rect:rect(r),ranges,css:cols(n),hits:pts.map(([x,y])=>{const t=document.elementFromPoint(x,y);return {self:t===n||n.contains(t),target:t?.outerHTML.slice(0,200)}})};
 });
 const parents=[];for(let n=e;n&&parents.length<5;n=n.parentElement)parents.push({tag:n.tagName,id:n.id,cls:n.className,rect:rect(n.getBoundingClientRect()),css:cols(n)});
 const fits=details.filter(x=>['width','page'].includes(x.role));
 if(fits.length!==2||!fits.every(f=>f.ranges.length))throw Error('missing real nonempty text ranges');
 const overlap=(a,b)=>a.x<b.right-.25&&b.x<a.right-.25&&a.y<b.bottom-.25&&b.y<a.bottom-.25;
 const intersect=fits[0].ranges.some(a=>fits[1].ranges.some(b=>overlap(a,b))),outside=fits.some(f=>f.ranges.some(r=>r.x<f.rect.x-.5||r.right>f.rect.right+.5||r.y<f.rect.y-.5||r.bottom>f.rect.bottom+.5)),wrongHit=fits.some(f=>f.hits.some(h=>!h.self));
 return {parents,details,intersect,outside,wrongHit,controlSpan:Math.max(...details.map(a=>a.rect.right))-Math.min(...details.map(a=>a.rect.x)),sheet:[...document.querySelectorAll('.qw-edit-scroll,.qw-origin-sheet,.qw-bank-rich-editor,.qw-live-paper,#qw-pages')].filter(n=>n.checkVisibility()).map(n=>({cls:n.className,id:n.id,r:rect(n.getBoundingClientRect())}))};
};
const settle=p=>p.evaluate(async()=>{await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
module.exports={geometry,settle};
if(require.main===module)(async()=>{
 A.ok(file&&out);await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const res={file:P.basename(file),sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),browser:b.version(),expected:red?'RED':'GREEN',tests:[],mutations:[],errors:[]};
 try{for(const route of (args.includes('--all-hosts')?['work','arrangement','work-print','bank-large','work-sheet']:['work','arrangement'])){
 const ctx=await b.newContext({offline:true,viewport:{width:1366,height:768},deviceScaleFactor:1});
 try{const p=await ctx.newPage();p.on('pageerror',err=>res.errors.push(err.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(18000);
 await p.goto(pathToFileURL(P.resolve(file)).href);await p.locator('html[data-qo-demo-ready=true]').waitFor();if(await p.locator('#qo-di05-shortcuts').count()){await p.locator('#qo-appearance-menu[open]').waitFor();await p.locator('[data-qa=close]').click();}
 const menu=p.locator('details[id$="shortcuts"]').first();await menu.locator('summary').click(); const select=menu.locator('select').first();
 await select.selectOption({'work-print':'work','bank-large':'list','work-sheet':'work'}[route]||route);await menu.locator('button[id$="-open"]').click(); if(route==='work-print'){await p.locator('[data-action=work-preview]').first().click();await p.locator('#qw-print-preview-frame').waitFor();}if(route==='bank-large'){await p.locator('[data-bank-enlarge]:visible').first().click();}if(route==='work-sheet'){await p.locator('[data-bank-publish-toggle]:visible').first().click();await p.locator('[data-bank-publish-frame]').waitFor();}const ui=p.locator((route==='work-print'?'#qw-dialog ':route==='bank-large'?'.qw-bank-expanded ':'')+'.qw-zoom:visible').first();await ui.waitFor();if(route==='arrangement')await p.locator('[data-ill-editor] [data-ill-field="numbered"]').first().waitFor();await settle(p);
 const grid=full?[[1366,768],[2047,746],[1024,768],[1736,885],[1920,1080],[849,768],[851,768],[659,768],[661,768]]:[[1366,768]];
 for(const [w,h] of grid){await p.setViewportSize({width:w,height:h});await settle(p);const g=await ui.evaluate(geometry);const row={route,width:w,height:h,...g};res.tests.push(row);
 if(!red&&route==='work'&&w===1366){const sep=p.locator('#qo-work-root [data-qw-dock-resize=right]:visible');const inspector=p.locator('#qo-work-root .qw-bank-edit-side:visible');const i=await inspector.boundingBox(),h=await sep.boundingBox(),z=await ui.boundingBox();A.ok(h.y>=i.y-.75&&h.y>=z.y+z.height-.75,'resize strip intercepts command band');await sep.focus();await sep.press('ArrowLeft');const wider=await inspector.boundingBox();A.ok(wider.width>i.width+2,'resizer still works');await sep.press('ArrowRight');row.divider={before:i,after:wider,handle:h};}
 if(w===1366||w===2047){await p.screenshot({path:P.join(out,route+'-'+w+'.png')}); const box=await ui.boundingBox(),x=Math.max(0,Math.floor(box.x)-10),y=Math.max(0,Math.floor(box.y)-8);await p.screenshot({clip:{x,y,width:Math.min(w-x,Math.ceil(Math.max(box.width,row.controlSpan)+24)),height:Math.min(h-y,Math.ceil(box.height+16))},path:P.join(out,route+'-'+w+'-detail.png')});}
 if(!red){A.ok(!g.intersect&&!g.outside&&!g.wrongHit,route+' '+w+' : '+JSON.stringify([g.intersect,g.outside,g.wrongHit]));
 const group=ui.locator('[data-publish-fit]');for(const mode of ['width','page']){const field=ui.locator('[data-publish-fit='+mode+']');await field.click();await settle(p);A.equal(await field.getAttribute('aria-pressed'),'true');A.equal(await group.evaluateAll(bs=>bs.filter(b=>b.getAttribute('aria-pressed')==='true').length),1);row['fit-'+mode]=await ui.locator('select').inputValue();}
 if(w===1366){const f=ui.locator('[data-publish-fit=width]');await f.focus();await p.keyboard.press('Space');A.equal(await f.getAttribute('aria-pressed'),'true');await p.keyboard.press('Tab');A.equal(await ui.locator('[data-publish-fit=page]').evaluate(e=>e===document.activeElement),true);await p.keyboard.press('Enter');A.equal(await ui.locator('[data-publish-fit=page]').getAttribute('aria-pressed'),'true');row.keyboard=true;const z=ui.locator('select');await z.selectOption('200');await settle(p);row.percent200=await z.evaluate(n=>{const s=getComputedStyle(n),c=document.createElement('canvas').getContext('2d');c.font=s.font;return {value:n.value,size:n.getBoundingClientRect().width,available:n.clientWidth-parseFloat(s.paddingInlineStart)-parseFloat(s.paddingInlineEnd)-18,text:c.measureText(n.selectedOptions[0].textContent).width}});A.equal(row.percent200.value,'200');A.ok(row.percent200.text<=row.percent200.available+1,'clipped percentage value');await z.selectOption('100');}
 }
 }
 if(mutate&&['work','arrangement'].includes(route)){await p.setViewportSize({width:1366,height:768});await ui.evaluate(e=>{for(const child of [...e.children])if(child.matches('.qw-zoom-scale,.qw-zoom-fit'))child.replaceWith(...child.childNodes);});const s=await p.addStyleTag({content:'.qw-zoom {display:flex;align-items:center;gap:4px;white-space:nowrap;flex-wrap:nowrap;font-variant-numeric:tabular-nums}'});await settle(p);const g=await ui.evaluate(geometry);res.mutations.push({route,g});A.ok(g.intersect||g.outside||g.wrongHit,'mutation undetected');await s.evaluate(e=>e.remove());}
 }finally{await ctx.close();}
 }if(red){A.ok(res.tests.every(v=>v.intersect||v.outside||v.wrongHit),'expected actual RED geometry in both contexts');}A.deepEqual(res.errors,[]);res.result='PASS';
 }finally{await b.close();await fs.writeFile(P.join(out,'zoom.json'),JSON.stringify(res,null,2)); console.log('Zoom checks',res.result,res.tests.map(g=>[g.route,g.width,g.intersect,g.outside,g.wrongHit]));}
})().catch(e=>{console.error(e);process.exitCode=1;});
