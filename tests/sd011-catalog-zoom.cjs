/* Real tab zoom matrix. Launch new headless isolated Edge with extension; never operate owner tabs. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url'),{createHash}=require('crypto');
const [file,output]=process.argv.slice(2,4).map(x=>path.resolve(x));fs.mkdirSync(output,{recursive:true});assert.equal(fs.readdirSync(output).length,0);
const ext=path.join(output,'_extension');fs.mkdirSync(ext);fs.writeFileSync(path.join(ext,'manifest.json'),JSON.stringify({name:'SD01.1 isolated true tab zoom',version:'1.0',manifest_version:3,permissions:['tabs'],background:{service_worker:'zoom.js'}}));fs.writeFileSync(path.join(ext,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
const out={hash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),mode:'chrome.tabs.setZoom/getZoom; physical bounds via CDP Browser.setWindowBounds',frames:[],checks:[],errors:[],external:[]};
const check=(name,v)=>out.checks.push({name,pass:!!v});
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',url=pathToFileURL(file).href;
async function snapshot(p){return p.evaluate(()=>{
 const q=s=>document.querySelector(s),box=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return{x:b.x,y:b.y,w:b.width,h:b.height,bottom:b.bottom,right:b.right,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,scrollTop:e.scrollTop,overflowY:s.overflowY,flex:s.flex,borderTop:parseFloat(s.borderTopWidth),borderBottom:parseFloat(s.borderBottomWidth),display:s.display}};
 const H=q('.di-studio-columns'),L=q('.ms-directory-list'),R=q('.ms-directory-results'),main=q('.ms-directory-main'),first=L.querySelector('[data-material-id]'),header=box(H),list=box(L);
 const columns=[...H.children].map(e=>{let b=box(e),r=document.createRange();r.selectNodeContents(e);return{...b,text:e.textContent,range:[...r.getClientRects()].map(t=>({x:t.x,y:t.y,w:t.width,h:t.height,bottom:t.bottom,right:t.right}))}});
 const cells=first?[...first.children].map(box):[];
 return {w:innerWidth,h:innerHeight,outerWidth,outerHeight,dpr:devicePixelRatio,count:L.querySelectorAll('[data-material-id]').length,theme:document.documentElement.dataset.qoTheme,scale:document.documentElement.dataset.qoUiScale,header,list,register:box(R),main:box(main),filters:box(q('.ms-filters')),columns,cells,
     textToList:columns.map(c=>list.y-c.bottom),headerToList:list.y-header.bottom,delta:cells.length?columns.map((c,i)=>Math.abs(c.x-cells[i].x)):[],
     scrollable:list.scrollHeight>list.clientHeight+1,rangeInHeader:columns.every(c=>c.range.length&&c.range.every(r=>r.y>=header.y+header.borderTop-.5&&r.bottom<=header.bottom-header.borderBottom+.5&&r.x>=header.x-.5&&r.right<=header.right+.5)),
     rangeInViewport:columns.every(c=>c.range.length&&c.range.every(r=>r.y>=Math.max(0,main.getBoundingClientRect().top)-.5&&r.bottom<=Math.min(innerHeight,main.getBoundingClientRect().bottom)+.5&&r.x>=0&&r.right<=innerWidth+.5)),
     typeVisible:cells.length?cells[1].w>0&&cells[1].h>0:false,dateVisible:cells.length?cells[2].w>0&&cells[2].h>0:false,documentWidth:document.documentElement.scrollWidth};
})}
(async()=>{let ctx;try{
 ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,offline:true,viewport:null,executablePath:edge,args:['--window-size=1366,856','--disable-features=DisableLoadExtensionCommandLineSwitch,ExtensionManifestV2Unsupported','--disable-extensions-except='+ext,'--load-extension='+ext]});
 const p=ctx.pages()[0],z=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000}),cdp=await ctx.newCDPSession(p);
 p.on('pageerror',e=>out.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});
 await p.goto(url);await p.locator('.global-bar [data-target="studio"]').click();await p.waitForFunction(()=>materialSession.ready);
 const {windowId}=await cdp.send('Browser.getWindowForTarget');
 const zoom=async k=>{const ack=await z.evaluate(async({url,k})=>{const t=(await chrome.tabs.query({})).find(t=>t.url===url);await chrome.tabs.setZoom(t.id,k);return chrome.tabs.getZoom(t.id)},{url,k});assert.equal(ack,k);await p.waitForTimeout(140);return ack};
 const seed=async count=>{await p.evaluate(async count=>{const docs=Array.from({length:count},(_,i)=>{const d=materialNew(Object.keys(MATERIAL_TYPES)[i%5]);d.id='sd011-z-'+String(i).padStart(3,'0');d.title=i===0?'Ускоренное движение тела по наклонной плоскости с учётом силы трения':i===1?'ОченьДлинноеНазвание'.repeat(12):'Материал № '+String(i).padStart(3,'0');d.updatedAt=new Date(Date.UTC(2026,0,1,1,0,105-i)).toISOString();d.tags=i<5?['short-five']:['long-register'];return d});await materialStore('restore',{documents:docs});materialSession.rows=await materialStore('list');materialCatalogScreen(materialRoot())},count);await p.waitForFunction(()=>materialSession.ready&&!materialSession.busy)};
 await seed(105);
 for(const [w,h] of [[1366,768],[2048,750]]){
  await zoom(1);await cdp.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal',width:w,height:h+88}});await p.waitForTimeout(180);
  let phys=await p.evaluate(()=>[innerWidth,innerHeight]);
  // Edge's actual chrome dimensions differ per version; calibrate at 100%, then leave physical bounds unchanged for the zoom sweep.
  let bw=w,bh=h+88;for(let i=0;i<3&&(Math.abs(phys[0]-w)>1||Math.abs(phys[1]-h)>1);i++){bw+=w-phys[0];bh+=h-phys[1];await cdp.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal',width:bw,height:bh}});await p.waitForTimeout(140);phys=await p.evaluate(()=>[innerWidth,innerHeight]);}
  check('Physical viewport size approximate '+w,Math.abs(phys[0]-w)<=1&&Math.abs(phys[1]-h)<=1);
  for(const [tab,scale] of [[1.25,100],[1.5,100],[1,130],[1.25,130],[1.5,130]]){
   const ack=await zoom(tab);
   for(const theme of ['classic','dark']){
    await p.evaluate(({theme,scale})=>{qoAppearanceController.choose(theme);qoAppearanceController.save({...qoAppearanceController.state,scale})},{theme,scale});
    await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(100);
    // Outer page may scroll to show gallery on very short viewports. Bring results into view once, then only scroll list.
    await p.evaluate(()=>{const main=document.querySelector('.ms-directory-main'),f=document.querySelector('.ms-filters'),h=document.querySelector('.di-studio-columns');main.scrollTop=0;const top=h.getBoundingClientRect().top||f.getBoundingClientRect().top;const r=main.getBoundingClientRect();const l=document.querySelector('.ms-directory-list').getBoundingClientRect();if(l.bottom>r.bottom&&top>r.top+8)main.scrollTop=Math.min(main.scrollHeight-main.clientHeight,Math.max(0,f.getBoundingClientRect().top-r.top-6));document.querySelector('.ms-directory-list').scrollTop=0});
    const label=w+'x'+h+'-tab'+tab+'-office'+scale+'-'+theme;
    for(const pos of ['top','middle','end']){
     await p.evaluate(pos=>{const l=document.querySelector('.ms-directory-list');l.scrollTop=pos==='top'?0:pos==='middle'?(l.scrollHeight-l.clientHeight)/2:l.scrollHeight},pos);
     const m=await snapshot(p);out.frames.push({label,pos,ack,physical:phys,...m});
     await p.screenshot({path:path.join(output,label+'-'+pos+'.png'),animations:'disabled'});
     check(label+' '+pos+' list scrollable',m.scrollable&&(pos==='top'?m.list.scrollTop===0:m.list.scrollTop>0));
     check(label+' '+pos+' scale and theme',m.scale===String(scale)&&m.theme===(theme==='dark'?'dark':'light'));
     if(m.header.display!=='none'){
      check(label+' '+pos+' text clear and visible',m.rangeInHeader&&m.rangeInViewport&&m.columns[2].text.toUpperCase().includes('Ё'));
      check(label+' '+pos+' separated with no header scroll',m.headerToList>=0&&m.textToList.every(d=>d>=0)&&m.header.scrollTop===0&&m.header.scrollHeight<=m.header.clientHeight+1);
      check(label+' '+pos+' X alignment',m.delta.every(v=>v<1));
     }else check(label+' '+pos+' compact type/date',m.typeVisible&&m.dateVisible);
     check(label+' '+pos+' document no horizontal overflow',m.documentWidth<=m.w+1);
    }
   }
  }
 }
 check('No app page errors',out.errors.length===0);check('Offline requests absent',out.external.length===0);
 }catch(e){out.failure=e.stack;console.error(e);process.exitCode=1}finally{await ctx?.close();fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(out,null,2));const fail=out.checks.filter(c=>!c.pass);console.log(JSON.stringify({total:out.checks.length,failed:fail,frames:out.frames.filter(r=>r.pos==='top').map(r=>({label:r.label,w:r.w,h:r.h,scale:r.scale,theme:r.theme,header:r.header.h,list:r.list.h,mainScroll:r.main.scrollTop,range:r.rangeInViewport,delta:r.delta,gap:r.textToList}))}));if(fail.length)process.exitCode=1}
})();
