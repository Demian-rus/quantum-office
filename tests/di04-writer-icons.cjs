/* DI04: real Office entry; measure the *ink* of the exponent/index and operate native commands.
   node tests/di04-writer-icons.cjs NORMAL_HTML EVIDENCE_DIR [--expect-red] */
'use strict';
const qaField=require('./di05-appearance-field.cjs');

const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const [file,out]=process.argv.slice(2,4).map(n=>P.resolve(n)),expectRed=process.argv.includes('--expect-red');
async function settled(p){await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})}
function inspect(){
 const nodes=[...document.querySelectorAll('button[data-command=superscript],button[data-command=subscript]')];if(nodes.length!==2)throw Error('Missing buttons');
 const r2=x=>Math.round(x*100)/100,shape=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(r2)};
 return nodes.map(b=>{const c=b.getBoundingClientRect(),svg=b.querySelector('svg'),index=svg?.querySelector('[data-index-stroke]')||b.querySelector('sup,sub');if(!index)throw Error('Missing index glyph');
 const r=index.getBoundingClientRect(),base=svg?.querySelector('[data-base-stroke]')||b.firstChild,rr=base.nodeType===3?(()=>{const range=document.createRange();range.selectNodeContents(base);return range.getBoundingClientRect()})():base.getBoundingClientRect();
 return {cmd:b.dataset.command,name:b.getAttribute('aria-label'),title:b.title,rect:shape(b),indexCenter:r2(r.y+r.height/2-c.y),baseCenter:r2(rr.y+rr.height/2-c.y),indexShift:r2(r.y+r.height/2-rr.y-rr.height/2),icon:svg?.dataset.qoIcon||null,paint:svg?.getAttribute('stroke'),decorative:svg?.getAttribute('aria-hidden'),content:b.innerHTML};});
}
function bars(){
 const visible=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0;
 const r=e=>{const b=e.getBoundingClientRect(),cs=getComputedStyle(e);return {w:+b.width.toFixed(2),h:+b.height.toFixed(2),font:cs.fontSize,weight:cs.fontWeight,line:cs.lineHeight,alignment:cs.alignItems,gap:cs.gap}};
 const all=[...document.querySelectorAll('button')].filter(visible),icons=all.filter(b=>b.querySelector('svg')&&!b.innerText.trim());return {visibleButtons:all.length,icons:icons.length,unnamed:icons.filter(b=>!(b.title||b.getAttribute('aria-label')||b.getAttribute('aria-labelledby'))).map(b=>b.outerHTML.slice(0,200)),missing:[...document.querySelectorAll('[data-qo-icon=missing-icon]')].filter(visible).length,compact:[...document.querySelectorAll('.qo-office-toolbar button,.ribbon-group button')].filter(visible).slice(0,15).map(r),fields:[...document.querySelectorAll('.qo-office-toolbar select,.ribbon-group select')].filter(visible).slice(0,15).map(r)};
}
(async()=>{await fs.mkdir(out,{recursive:true});const report={htmlHash:createHash('sha256').update(await fs.readFile(file)).digest('hex'),expectRed,rows:[],pageErrors:[]};
 const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 try{for(const dims of [[1366,768],[2047,746]]){const [w,h]=dims,ctx=await browser.newContext({offline:true,viewport:{width:w,height:h}}),p=await ctx.newPage();p.on('pageerror',e=>report.pageErrors.push(e.message));p.setDefaultTimeout(9000);
 try{
 await p.goto(pathToFileURL(file).href);const clickModule=async key=>p.locator('.global-bar .modules [data-target="'+key+'"]').click();await clickModule('writer');
 const paper=p.locator('#qo-writer-page'),sup=p.locator('[data-action=writer-cmd][data-command=superscript]'),sub=p.locator('[data-action=writer-cmd][data-command=subscript]');
 await paper.fill('Диаграмма процесса: x2 и H2O'); await sup.waitFor();await settled(p);
 const byNameSup=p.getByRole('button',{name:'Надстрочный текст',exact:true}),byNameSub=p.getByRole('button',{name:'Подстрочный текст',exact:true});A.equal(await byNameSup.count(),1);A.equal(await byNameSub.count(),1);const ax=[await byNameSup.ariaSnapshot(),await byNameSub.ariaSnapshot()];
 const glyphs=await p.evaluate(inspect),writerBar=await p.evaluate(bars);await p.screenshot({path:P.join(out,w+'-writer.png')});await sup.locator('..').screenshot({path:P.join(out,w+'-indices-detail.png')});
 const offset=glyphs[1].indexShift-glyphs[0].indexShift;A.ok(expectRed?Math.abs(offset)<1:offset>=5,'index vertical differential = '+offset);
 A.equal(glyphs[0].name,'Надстрочный текст');A.equal(glyphs[1].name,'Подстрочный текст');
 if(!expectRed){A.ok(glyphs[0].indexShift<=-2.5&&glyphs[1].indexShift>=2.5,'number is above or below the common X axis');A.ok(glyphs.every(g=>g.decorative==='true'&&g.paint==='currentColor'));A.notEqual(glyphs[0].icon,glyphs[1].icon)}
 const selectTerm=async term=>paper.evaluate((e,term)=>{e.focus();const walk=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);for(let n;(n=walk.nextNode());){const a=n.data.indexOf(term);if(a>=0){const range=document.createRange();range.setStart(n,a+1);range.setEnd(n,a+2);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);e.dispatchEvent(new Event('mouseup',{bubbles:true}));return;}}throw Error(term)},term);
 await selectTerm('x2');await sup.click();A.equal(await paper.locator('sup').innerText(),'2');A.equal(await sup.getAttribute('aria-pressed'),'true');
 await selectTerm('H2O');await sub.click();A.equal(await paper.locator('sub').innerText(),'2');A.equal(await sub.getAttribute('aria-pressed'),'true');A.equal(await sup.getAttribute('aria-pressed'),'false');
 A.ok(await paper.locator('sup').innerText()==='2');await clickModule('sheet');await p.locator('#formula-input').waitFor();await settled(p);const sheetBar=await p.evaluate(bars);await p.screenshot({path:P.join(out,w+'-sheet.png')});await clickModule('writer');await paper.waitFor();A.equal(await paper.locator('sup').innerText(),'2');A.equal(await paper.locator('sub').innerText(),'2');
 let forcedColors=null;
 if(!expectRed&&w===1366){await p.locator('.qo-theme-toggle').click();await (await qaField(p.locator('#qa-choice'))).selectOption('dark');await p.keyboard.press('Escape');await p.evaluate(()=>qoAppearanceController.edit('accent','#78623F'));await p.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});await sup.focus();await p.keyboard.press('Tab');A.ok(await sub.evaluate(e=>document.activeElement===e&&e.matches(':focus-visible')));
 const paints=()=>sub.evaluate(b=>({button:getComputedStyle(b).color,glyph:getComputedStyle(b.querySelector('path')).stroke}));const enabled=await paints();A.equal(enabled.glyph,enabled.button,'Enabled SVG must inherit actual system ButtonText rather than an author accent');await sup.locator('..').screenshot({path:P.join(out,'indices-forced-colors.png')});await sub.evaluate(b=>b.disabled=true);const disabled=await paints();A.equal(disabled.glyph,disabled.button,'Disabled SVG must inherit actual system GrayText');A.notEqual(enabled.button,disabled.button);forcedColors={enabled,disabled};}
 report.rows.push({w,h,glyphs,offset,ax,writerBar,sheetBar,forcedColors,doc:'x[sup]2 and H[sub]2O after switching sheets and returning'});}
 finally{await ctx.close()}}
 A.deepEqual(report.pageErrors,[]);console.log(JSON.stringify(report.rows.map(x=>[x.w,x.offset,x.writerBar.unnamed,x.sheetBar.unnamed])));
 }finally{await browser.close();await fs.writeFile(P.join(out,'results.json'),JSON.stringify(report,null,2))}})().catch(e=>{console.error(e);process.exitCode=1});
