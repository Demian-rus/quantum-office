/* Actual six-role state interactions in ordinary Office and public theme preferences.
   Uses keyboard Tab/Enter, native disabled semantics, and existing dialogs. No snapshot approval. */
'use strict';
const fs=require('node:fs/promises'),p=require('node:path'),A=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{inspect,ids}=require('./di03-component-buttons.cjs');
const settle=page=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
const lumin=s=>s.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),diff=(x,y)=>(Math.max(lumin(x),lumin(y))+.05)/(Math.min(lumin(x),lumin(y))+.05);
const meta=el=>el.evaluate(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect(),ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});const rgba=v=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=v;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data);};const mix=(t,b)=>t.slice(0,3).map((v,i)=>v*t[3]/255+b[i]*(1-t[3]/255));const chain=[];for(let e=n;e;e=e.parentElement)chain.unshift(e);const effective=chain.reduce((c,e)=>mix(rgba(getComputedStyle(e).backgroundColor),c),[255,255,255]);return {face:effective,text:mix(rgba(s.color),effective),role:n.dataset.qoCommand,class:n.className,tag:n.tagName,name:n.getAttribute('aria-label')||n.innerText,selected:n.getAttribute('aria-current')||n.getAttribute('aria-selected')||n.getAttribute('aria-pressed'),disabled:n.matches(':disabled,[aria-disabled="true"]'),focused:n.matches(':focus-visible'),outline:[s.outlineStyle,s.outlineWidth,s.outlineOffset],background:s.backgroundColor,color:s.color,mark:s.boxShadow,weight:s.fontWeight,rect:[r.x,r.y,r.width,r.height],svg:!!n.querySelector('svg')};});
async function run(){
 const [name,outArg]=process.argv.slice(2);A.ok(name&&outArg,'<normal.html> <evidence directory>');const file=p.resolve(name),out=p.resolve(outArg),report={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),scenes:[],failures:[]};
 await fs.mkdir(out,{recursive:true});const {qaDefault,qaPalette,QA_STORE}=await import('../src/core/appearance.js');
 const edge=process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';const b=await chromium.launch({executablePath:edge,headless:true});
 try {
 for(const theme of ['classic','dark','custom']){
  const s=qaDefault();s.choice=theme;if(theme==='custom'){s.custom={...qaPalette('mineral'),accent:'#634895',secondary:'#805533',hover:'#E3DDEB',pressed:'#D8CFE2'};s.density='compact';}const row={theme};report.scenes.push(row);
  const ctx=await b.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,offline:true});try{
    await ctx.addInitScript(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:QA_STORE,state:s});const pg=await ctx.newPage();await pg.goto(pathToFileURL(file).href);
    const home=pg.locator('.dc-editors');await home.waitFor();await settle(pg);
    const btn=home.locator('[data-action="launcher-writer-open"]'),probe=()=>pg.evaluate(inspect,ids).then(d=>d.rows[1].data.find(x=>x.itemId==='launcher-writer-open'));
    await btn.scrollIntoViewIfNeeded();const rest=await probe();await btn.hover();await settle(pg);const hover=await probe();
    await pg.mouse.down();await settle(pg);const pressed=await probe();await pg.mouse.move(0,0);await pg.mouse.up();await btn.focus();await pg.keyboard.press('Shift+Tab');await pg.keyboard.press('Tab');const focus=await probe();
    const discoverable=await btn.evaluate(b=>b===document.activeElement&&b.matches(':focus-visible'));
    row.launch={rest,hover,pressed,focus,discoverable,hoverDelta:diff(rest.compositedFillRGB,hover.compositedFillRGB),pressDelta:diff(hover.compositedFillRGB,pressed.compositedFillRGB)};
    const strokeUnderHover=await (async()=>{await btn.hover();const v=await btn.evaluate(n=>[n,...n.children].some(el=>getComputedStyle(el).textDecorationLine.includes('underline')));await pg.mouse.move(0,0);return v;})();
    A.ok(row.launch.hoverDelta>=1.12||strokeUnderHover,'Hover must be perceptible on actual parent (not 1 RGB unit).');
    A.ok(discoverable&&parseFloat(focus.outline[1])>=2,'keyboard focus visible');A.ok([rest,hover,pressed,focus].every(x=>x.contrast>=4.5),'foreground under states');
    const nav=pg.locator('.modules'),writer=nav.locator('[data-target="writer"]'),homeTab=nav.locator('[data-target="home"]');
    row.navRest=await meta(homeTab);row.navBefore=await meta(writer);
    A.equal(row.navRest.selected,'page');A.equal(row.navRest.role,'mode');A.notEqual(row.navBefore.selected,'page');
    // Native disabled should neither navigate nor synthesize a click or focus.
    const save=pg.locator('.global-right button[data-qo-command="primary"]').first();row.disabled=await meta(save);
    A.ok(row.disabled.disabled);const blocked=await save.evaluate(n=>{let count=0;const cb=()=>count++;n.addEventListener('click',cb);n.click();n.focus();n.removeEventListener('click',cb);return count===0&&document.activeElement!==n;});A.ok(blocked);
    await writer.focus();await pg.keyboard.press('Enter');await pg.locator('.qo-document-workspace').waitFor();await settle(pg);row.navSelected=await meta(writer);
    A.equal(row.navSelected.selected,'page');A.equal(await nav.locator('[aria-current="page"]').count(),1);A.ok(row.navSelected.mark!=='none'||row.navSelected.background!==row.navBefore.background,'painted selection');
    await writer.hover();await settle(pg);row.navSelectedHover=await meta(writer);await pg.mouse.down();await settle(pg);row.navSelectedDown=await meta(writer);await pg.mouse.move(0,0);await pg.mouse.up();
    for(const entry of [row.navSelected,row.navSelectedHover,row.navSelectedDown]){A.ok(diff(entry.text,entry.face)>=4.5,'legible active nav in '+theme);A.deepEqual(entry.rect,row.navSelected.rect,'selected navigation geometry stable');}
    const themeTool=pg.locator('.global-right [data-action="theme-toggle"]');row.tool=await meta(themeTool);A.ok(row.tool.svg&&row.tool.name&&row.tool.role==='tool');
    await themeTool.focus();await pg.keyboard.press('Space');await pg.waitForFunction(()=>!!document.querySelector(':modal,[role="dialog"],.qa-settings'));await pg.keyboard.press('Escape');
    await homeTab.click();await home.waitFor();row.routeBack='home';
  }catch(e){row.error=e.message;report.failures.push(theme+': '+e.message)}finally{await ctx.close();}
 }
 }finally{await b.close();await fs.writeFile(p.join(out,'component-states.json'),JSON.stringify(report,null,2));}
 console.log(report.scenes.map(s=>[s.theme,s.launch?.hoverDelta,s.routeBack,s.error]).map(a=>a.join(' ')).join('\n'));if(report.failures.length)process.exitCode=1;
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
