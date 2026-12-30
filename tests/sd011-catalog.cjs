/* SD01.1 regression: isolated, actual browser layout, no clamp of measured rectangles.
 * node tests/sd011-catalog.cjs ordinary.html evidence-dir [--red] */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url'),{createHash}=require('crypto');
const [file,output]=process.argv.slice(2,4).map(x=>path.resolve(x)),red=process.argv.includes('--red');
fs.mkdirSync(output,{recursive:true});assert.equal(fs.readdirSync(output).length,0,'Choose empty evidence directory');
const out={hash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),red,checks:[],frames:[],pageerrors:[],external:[]};
const check=(name,value)=>{out.checks.push({name,pass:!!value});return !!value};
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sizes=[[1024,768],[1366,768],[1440,900],[1920,1080],[2048,750]];
async function metrics(p){return p.evaluate(()=>{
 const q=s=>document.querySelector(s),box=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return{x:b.x,y:b.y,w:b.width,h:b.height,bottom:b.bottom,right:b.right,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,scrollTop:e.scrollTop,overflowY:s.overflowY,flex:s.flex,borderTop:parseFloat(s.borderTopWidth),borderBottom:parseFloat(s.borderBottomWidth),display:s.display}};
 const H=q('.di-studio-columns'),L=q('.ms-directory-list'),R=q('.ms-directory-results'),first=L.querySelector('[data-material-id]'),header=box(H),list=box(L);
 const columns=[...H.children].map(e=>{let b=box(e),r=document.createRange();r.selectNodeContents(e);return{...b,text:e.textContent,range:[...r.getClientRects()].map(t=>({x:t.x,y:t.y,w:t.width,h:t.height,bottom:t.bottom,right:t.right}))}});
 const cells=first?[...first.children].map(box):[];
 return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,count:L.querySelectorAll('[data-material-id]').length,header,list,register:box(R),filters:box(q('.ms-filters')),columns,cells,
     textToList:columns.map(c=>list.y-c.bottom),headerToList:list.y-header.bottom,delta:cells.length?columns.map((c,i)=>Math.abs(c.x-cells[i].x)):[],
     scrollable:list.scrollHeight>list.clientHeight+1,rangeInHeader:columns.every(c=>c.range.length&&c.range.every(r=>r.y>=header.y+header.borderTop-.5&&r.bottom<=header.bottom-header.borderBottom+.5&&r.x>=header.x-.5&&r.right<=header.right+.5)),
     typeVisible:cells.length?cells[1].w>0&&cells[1].h>0:false,dateVisible:cells.length?cells[2].w>0&&cells[2].h>0:false,documentWidth:document.documentElement.scrollWidth};
})}
function evaluate(frame,label,standard=true){
 const m=frame;
 if(m.header.display!=='none'){
  check(label+' all three text ranges visible including Ё',m.columns.length===3&&m.columns[2].text.toUpperCase().includes('Ё')&&m.rangeInHeader);
  check(label+' no header clipping/scroll',m.header.scrollHeight<=m.header.clientHeight+1&&m.header.scrollTop===0);
  check(label+' header and list separated',m.textToList.every(d=>d>=0)&&m.headerToList>=0&&m.filters.bottom<=m.header.y+.5);
  if(standard)check(label+' preserve ~7 CSS px gap',Math.abs(m.headerToList-7)<1);
  if(m.count)check(label+' X alignment <1px',m.delta.length===3&&m.delta.every(d=>d<1));
 }else if(m.count){check(label+' compact row contains type/date',m.typeVisible&&m.dateVisible)}
 check(label+' no horizontal document overflow',m.documentWidth<=m.w+1);
}
(async()=>{let browser;
try{
 browser=await chromium.launch({executablePath:edge,headless:true});out.browser=browser.version();
 const ctx=await browser.newContext({viewport:{width:1366,height:768},locale:'ru-RU',offline:true,serviceWorkers:'block'}),p=await ctx.newPage();p.setDefaultTimeout(7500);
 p.on('pageerror',e=>out.pageerrors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});
 const ms=k=>p.locator('[data-ms="'+k+'"]'),idle=()=>p.waitForFunction(()=>materialSession.ready&&!materialSession.busy&&!materialSession.pending);
 await p.goto(pathToFileURL(file).href);await p.locator('.global-bar [data-target="studio"]').click();await ms('list').waitFor();await idle();
 const shot=async label=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(output,label+'.png'),animations:'disabled'})};
 const seed=async count=>{await p.evaluate(async count=>{const docs=Array.from({length:count},(_,i)=>{const d=materialNew(Object.keys(MATERIAL_TYPES)[i%5]);d.id='sd011-d-'+String(i).padStart(3,'0');d.title=i===0?'Ускоренное движение тела по наклонной плоскости с учётом силы трения':i===1?'ОченьДлинноеНазвание'.repeat(12):'Материал № '+String(i).padStart(3,'0');d.updatedAt=new Date(Date.UTC(2026,0,1,1,0,105-i)).toISOString();d.tags=i<5?['short-five']:['long-register'];return d});await materialStore('restore',{documents:docs});materialSession.rows=await materialStore('list');materialCatalogScreen(materialRoot())},count);await idle()};
 const capture=async (label,standard=true)=>{await shot(label);const m=await metrics(p);out.frames.push({label,...m});evaluate(m,label,standard);return m};
 for(const n of [0,5,105]){
  if(n)await seed(n);
  for(const [w,h] of sizes){await p.setViewportSize({width:w,height:h});await p.mouse.move(1,1);const m=await capture(n+'-'+w+'x'+h);check('Visible count '+n+' '+w,m.count===n);if(n===105)check('List alone scrolls '+w,m.scrollable);}
 }
 if(!red){
  await p.setViewportSize({width:1366,height:768});
  for(const [key,value] of [['search','short-five'],['search','']]){await ms(key).fill(value);const m=await capture('filter-'+(value||'cleared'));check('Filter scroll transitions '+(value||'cleared'),value?m.count===5&&!m.scrollable:m.count===105&&m.scrollable)}
  const shelf=p.locator('[data-q5-lessons] summary'); if(await shelf.count()){for(let i=0;i<2;i++){await shelf.click();await capture('shelf-'+i)}}else check('Sample shelf toggle exists',false);
  for(const y of ['middle','end']){await ms('list').evaluate((e,y)=>e.scrollTop=y==='middle'?e.scrollHeight*.5:e.scrollHeight,y);const m=await capture('scroll-'+y);check('List scroll movement '+y,m.list.scrollTop>0)}
  await ms('sort').selectOption('title');await capture('sort-title');await ms('sort').selectOption('recent');
  const sep=p.getByRole('separator',{name:'Ширина панели папок'});await sep.focus();await sep.press('Home');await capture('divider-min');await sep.press('End');await capture('divider-max');await sep.press('ArrowLeft');await capture('divider-step');
  // Physical window unchanged; compact breakpoint also exercised by width and pane combination.
  await p.setViewportSize({width:1024,height:768});await capture('compact-divider-max');
  await p.setViewportSize({width:1366,height:768});await sep.focus();await sep.press('Home');await ms('list').evaluate(e=>e.scrollTop=0);
  const first=p.locator('[data-material-id]').first().locator('..'),last=p.locator('[data-material-id]').last().locator('..');
  for(const [label,row] of [['first',first],['last',last]]){await row.scrollIntoViewIfNeeded();const star=row.locator('[data-row-action=favorite]'),menu=row.locator('summary');await star.click();await idle();check(label+' star click',await star.getAttribute('aria-pressed')==='true');await menu.click();check(label+' menu click',await row.locator('[data-row-action=move]').isVisible());await p.keyboard.press('Escape');await capture('interaction-'+label)}
 }
 check('No runtime JS errors',out.pageerrors.length===0);check('Offline: no external request attempted',out.external.length===0);
} catch(e){out.failure=e.stack;process.exitCode=1;console.error(e)}finally{await browser?.close();fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(out,null,2));const fail=out.checks.filter(c=>!c.pass);console.log(JSON.stringify({checks:out.checks.length,failed:fail,frames:out.frames.map(m=>({label:m.label,header:m.header.h,list:m.list.h,range:m.rangeInHeader,gap:m.headerToList,textToList:m.textToList,scrollable:m.scrollable,x:m.delta}))}));if(fail.length)process.exitCode=1;}
})();
