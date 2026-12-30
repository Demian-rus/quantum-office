/* SD01 Studio catalog inspection. Isolated headless session, synthetic content only.
 * node tests/sd01-catalog.cjs <ordinary.html> <new_evidence_dir> [--baseline] */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url'),{createHash}=require('crypto');
const [file,output]=process.argv.slice(2,4).map(x=>path.resolve(x)),baseline=process.argv.includes('--baseline');
fs.mkdirSync(output,{recursive:true});assert.equal(fs.readdirSync(output).length,0,'Choose empty evidence directory');
const out={hash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),baseline,checks:[],frames:[],pageerrors:[],external:[]};
const check=(name,value)=>{out.checks.push({name,pass:!!value});assert.ok(value,name)};
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
(async()=>{const browser=await chromium.launch({executablePath:edge,headless:true});out.browser=browser.version();
try{const ctx=await browser.newContext({viewport:{width:1366,height:768},locale:'ru-RU',offline:true,serviceWorkers:'block'}),p=await ctx.newPage();
p.setDefaultTimeout(7500);p.on('pageerror',e=>out.pageerrors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});
let promptValue='',confirmNext=true;
p.on('dialog',async d=>{if(d.type()==='confirm'&&!confirmNext){confirmNext=true;await d.dismiss()}else await d.accept(d.type()==='prompt'?promptValue:undefined)});
const MS=key=>p.locator('[data-ms="'+key+'"]'),idle=()=>p.waitForFunction(()=>materialSession.ready&&!materialSession.busy&&!materialSession.pending);
const shot=async n=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(output,n+'.png'),animations:'disabled'})};
await p.goto(pathToFileURL(file).href);await p.locator('.global-bar [data-target="studio"]').click();await MS('list').waitFor();
await idle();await shot('01-empty-templates');check('Empty catalog contains three real template actions',await p.locator('[data-q5-lesson]').count()===3);
const gallery=await p.locator('[data-q5-lessons]').innerText();out.gallery=gallery;
for(const sz of [[1366,768],[1024,768],[2048,750]]){
 await p.setViewportSize({width:sz[0],height:sz[1]}); await shot('02-empty-'+sz.join('x'));
 out.frames.push(await p.evaluate(()=>({state:'empty',w:innerWidth,h:innerHeight,height:document.querySelector('[data-q5-lessons]').getBoundingClientRect().height,thumbs:[...document.querySelectorAll('[data-q5-lesson]')].map(e=>({art:!!e.querySelector('svg'),subject:e.querySelector('.qo-sample-subject').textContent,items:e.querySelector('.qo-sample-art').innerHTML.length})),listHeight:document.querySelector('[data-ms=list]').getBoundingClientRect().height})));
}
await p.setViewportSize({width:1366,height:768});await MS('new').click();await shot('03-create');const typeOpts=await MS('newtype').locator('option').allTextContents();check('All five native material types available',typeOpts.length===5);
await MS('newtype').selectOption('handwriting');check('A4 orientation available only on handwriting',await MS('orientation').isVisible());await p.keyboard.press('Escape');await idle();
await p.evaluate(async()=>{const docs=Array.from({length:105},(_,i)=>{const d=materialNew(Object.keys(MATERIAL_TYPES)[i%5]);d.id='sd01-a-'+String(i).padStart(3,'0');d.title=i===0?'Равноускоренное движение тела по наклонной плоскости с учётом силы трения':i===1?'ЁЙДЦЩфу'.repeat(30):i===2||i===3?'Одинаковое название':'Материал № '+String(i).padStart(3,'0');d.updatedAt=new Date(Date.UTC(2026,0,1,1,0,105-i)).toISOString();d.tags=['Физика','Практика'];return d});await materialStore('restore',{documents:docs});materialSession.rows=await materialStore('list');materialCatalogScreen(materialRoot())});
check('105 materials in five types populated',await p.locator('[data-material-id]').count()===105);
const folder=async(name,parent)=>{promptValue=name;if(!parent)await p.getByRole('button',{name:'Создать папку',exact:true}).click();
else{const s=p.getByLabel('Команды папки '+parent,{exact:true});await s.click();await s.locator('..').getByRole('button',{name:'Создать подпапку',exact:true}).click()}await idle()};
await folder('Физика');await folder('Механика','Физика');await folder('Кинематика','Механика');
check('Third-level folder is reachable',await p.getByRole('button',{name:'Кинематика',exact:true}).isVisible());
for(const [w,h] of [[1024,768],[1366,768],[1440,900],[1920,1080],[2048,750]]){
 await p.setViewportSize({width:w,height:h});await p.mouse.move(1,1);await shot('04-register-'+w+'x'+h);
 let m=await p.evaluate(()=>{const q=s=>document.querySelector(s),box=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height}},first=q('.ms-catalog-row'),cols=[...q('.di-studio-columns').children].map(box),cells=[...first.querySelector('[data-material-id]').children].map(box);
 return{state:'populated',w:innerWidth,h:innerHeight,cols,cells,delta:cols.map((c,i)=>Math.abs(c.x-cells[i].x)),header:box(q('.di-studio-columns')),textToList:cols.map(c=>q('[data-ms=list]').getBoundingClientRect().y-(c.y+c.h)),headerClient:q('.di-studio-columns').clientHeight,headerScroll:q('.di-studio-columns').scrollHeight,menuOpacity:getComputedStyle(first.querySelector('summary')).opacity,list:box(q('[data-ms=list]')),main:box(q('.ms-directory-main')),register:box(q('.ms-directory-results')),documentWidth:document.documentElement.scrollWidth,first:box(first),last:box(q('[data-material-id="sd01-a-104"]')),icons:first.querySelectorAll('svg').length}});
 out.frames.push(m);
}
if(!baseline){
 const floorByWidth={1024:335,1366:345,1440:450,1920:600,2048:300};
 for(const m of out.frames.filter(x=>x.state==='populated')){
  check('Header/data grid columns aligned at '+m.w,m.delta.every(d=>d<1));
  check('Header/data vertical gap and intact header at '+m.w,m.textToList.every(d=>d>=0)&&m.headerScroll<=m.headerClient+1&&Math.abs(m.list.y-(m.header.y+m.header.h)-7)<1);
  check('Visible menu at rest, three native icons '+m.w,m.menuOpacity==='1'&&m.icons>=3);
  check('Useful list height preserved '+m.w,m.list.h>=floorByWidth[m.w]);
 }
}
await p.setViewportSize({width:1366,height:768});
for(const id of ['000','001','104']){
 const row=p.locator('[data-material-id="sd01-a-'+id+'"]').locator('..');
 await row.scrollIntoViewIfNeeded();
 const metrics=await row.evaluate(el=>[el.querySelector('[data-material-id]'),el.querySelector('[data-row-action=favorite]'),el.querySelector('summary')].map(e=>{
  const r=e.getBoundingClientRect();const points=[[r.x+r.width/2,r.y+r.height/2],[r.left+3,r.y+r.height/2],[r.right-3,r.y+r.height/2],[r.x+r.width/2,r.top+3],[r.x+r.width/2,r.bottom-3]];
  const label=e.getAttribute('aria-label')||e.title||e.textContent;return {label,rect:[r.x,r.y,r.width,r.height],points:points.map(([x,y])=>e.contains(document.elementFromPoint(x,y)))}
 }));
 out.frames.push({state:'pointer',id,metrics});
 if(!baseline)check('First, long or last row: three targets at five points, '+id,metrics.every(m=>m.points.every(Boolean)));
}
await p.locator('[data-material-id="sd01-a-000"]').scrollIntoViewIfNeeded();
let first=p.locator('[data-material-id="sd01-a-000"]'),row=first.locator('..');await row.locator('[data-row-action=favorite]').click();await idle();
await p.getByRole('button',{name:'Избранное',exact:true}).first().click();check('Favorites isolates exactly one record',await p.locator('[data-material-id]').count()===1);
await p.getByRole('button',{name:'Все материалы',exact:true}).click();await row.locator('summary').click();await row.locator('[data-row-action=move]').click();
await p.locator('#qw-dialog select').selectOption({label:'Физика / Механика / Кинематика'});await p.locator('[data-ms-move]').click();await idle();
await p.getByRole('button',{name:'Кинематика',exact:true}).click();check('Move to third nested folder retains identity',await p.locator('[data-material-id]').count()===1&&await first.isVisible());
await MS('scope').selectOption('all');await MS('search').fill('Одинаковое название');check('Two same-title objects retain independent identities',await p.locator('[data-material-id]').count()===2);
await MS('search').fill('несуществующий материал 777');check('Search empty state is explicit',await p.locator('[data-ms=list]').getByText('Ничего не найдено').isVisible());
await p.getByRole('button',{name:'Все материалы',exact:true}).click();await MS('search').fill('');await MS('filter').selectOption('script');check('Type filter returns expected script records',await p.locator('[data-material-id]').count()===21);await MS('filter').selectOption('');
const last=p.locator('[data-material-id="sd01-a-104"]').locator('..');await last.scrollIntoViewIfNeeded();await last.locator('[data-material-id]').click({button:'right'});await shot('05-last-context');
check('Last row context menu accessible above bottom edge',await last.getByRole('button',{name:'Удалить',exact:true}).isVisible());
await p.keyboard.press('Escape');check('Escape restores context trigger',await last.locator('summary').evaluate(e=>e===document.activeElement));
if(!baseline){
 const control=key=>first.locator('..').locator('[data-row-action="'+key+'"]'),openMenu=async()=>{await first.locator('..').locator('summary').click()};
 await MS('sort').selectOption('title');check('Alphabetical sort yields a new ordered register',await p.locator('[data-material-id]').first().getAttribute('data-material-id')!=='sd01-a-000');await MS('sort').selectOption('recent');
 await first.scrollIntoViewIfNeeded();const menu=first.locator('..').locator('summary');
 const rowGeometry=()=>first.evaluate(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});const before=await rowGeometry();
 await menu.hover();await p.waitForTimeout(210);await shot('06-hover-first-menu');check('Hover does not shift adjacent material title cell',JSON.stringify(await rowGeometry())===JSON.stringify(before));await p.mouse.move(1,1);
 await openMenu();await control('duplicate').click();await idle();const copyId=await p.evaluate(()=>materialSession.doc.id);
 check('Real duplicate: independent ID in same catalog',copyId!=='sd01-a-000'&&await p.locator('[data-material-id]').count()===106);
 const copy=p.locator('[data-material-id="'+copyId+'"]').locator('..'),action=async k=>{await copy.locator('summary').click();await copy.locator('[data-row-action="'+k+'"]').click();await idle()};
 promptValue='Временная редактируемая копия';await action('rename');check('Right record renamed; source did not change',await copy.getByText(promptValue,{exact:true}).isVisible()&&!(await first.innerText()).includes(promptValue));
 confirmNext=false;await action('delete');check('Delete cancellation preserves copy',await copy.count()===1);
 await action('delete');check('Confirmed delete of copy retains source and expected 105 records',await copy.count()===0&&await first.count()===1&&await p.locator('[data-material-id]').count()===105);
 const toggle=p.getByRole('button',{name:'Вложенные папки Физика',exact:true});await toggle.click();check('Folder collapse hides nested item only',!(await p.getByRole('button',{name:'Кинематика',exact:true}).isVisible())&&await first.count()===1);await toggle.click();
 promptValue='Временная';await p.getByRole('button',{name:'Создать папку',exact:true}).click();await idle();const folderAction=async(name,command)=>{const t=p.getByLabel('Команды папки '+name,{exact:true});await t.click();await t.locator('..').getByRole('button',{name:command,exact:true}).click();await idle()};
 promptValue='Переименованная';await folderAction('Временная','Переименовать');check('Folder rename visible and retained',await p.getByRole('button',{name:'Переименованная',exact:true}).isVisible());
 await folderAction('Переименованная','Переместить');const fdlg=p.getByRole('dialog',{name:'Переместить',exact:true});await fdlg.getByRole('combobox').selectOption({label:'Физика'});await fdlg.getByRole('button',{name:'Переместить',exact:true}).click();await idle();check('Folder move retains full hierarchical path',await p.getByRole('button',{name:'Переименованная',exact:true}).getAttribute('title')==='Физика / Переименованная');
 confirmNext=false;await folderAction('Переименованная','Удалить папку');check('Cancel folder deletion preserves hierarchy',await p.getByRole('button',{name:'Переименованная',exact:true}).count()===1);
 await folderAction('Переименованная','Удалить папку');check('Confirmed empty-folder delete leaves other contents intact',await p.getByRole('button',{name:'Переименованная',exact:true}).count()===0&&await first.count()===1);
 const sep=p.getByRole('separator',{name:'Ширина панели папок'});await sep.focus();await sep.press('Home');const lo=await sep.getAttribute('aria-valuenow');await sep.press('End');const hi=await sep.getAttribute('aria-valuenow');await sep.press('ArrowLeft');const dec=await sep.getAttribute('aria-valuenow');check('Keyboard divider minimum, maximum and step',lo==='180'&&hi==='520'&&dec==='504');
}
await p.locator('#material-file').setInputFiles({name:'ошибка.qmaterial',mimeType:'application/json',buffer:Buffer.from('{}')});await p.waitForFunction(()=>materialSession.error);check('Malformed import preserves 105 entries',await p.locator('[data-material-id]').count()===105);
check('No runtime JS errors',out.pageerrors.length===0);check('Offline: no external request attempted',out.external.length===0);
}finally{await browser.close();fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(out,null,2));console.log(JSON.stringify({checks:out.checks,frames:out.frames.map(x=>({w:x.w,state:x.state,delta:x.delta,menuOpacity:x.menuOpacity,list:x.list?.h})),errors:out.pageerrors}));}})().catch(e=>{console.error(e);process.exitCode=1});