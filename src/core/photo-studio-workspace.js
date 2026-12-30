/** PHOTO STUDIO 01: presentation and page geometry; no document persistence here. */
import {PS03_THUMB_DATA} from './ps03-art-previews.js';
function ps03ImmediateThumb(id){const a=typeof PS03_THUMB_DATA==='undefined'?null:PS03_THUMB_DATA[id];return a?'<img class="ps03-first-art" src="'+a[2]+'" width="'+a[0]+'" height="'+a[1]+'" alt="" decoding="sync" aria-hidden="true">':'';}
const psEsc = v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const psIcon = (fn,key)=> key&&typeof fn==='function'?fn(key,17):'';
export function psUiCommand(action,label,{icon,role='command',attr='',short=false}={},icons){
 return '<button type="button" class="ps-action" data-qo-command="'+role+'" data-ps-act="'+action+'" aria-label="'+psEsc(label)+'" title="'+psEsc(label)+'" '+attr+'>'+psIcon(icons,icon||'')+(short?'':'<span>'+psEsc(label)+'</span>')+'</button>';
}
/* Editable title regions authored against real stock artwork, not a heuristic for arbitrary text.
   [page width, page height, original heading layer number, available width, available height, original size].
   No original text or render changes until its owner explicitly replaces the heading. */
const ps04TitleRegions=Object.freeze({
 calculator:[1280,720,4,660,217,96],error:[1280,720,4,642,254,105],kitchen:[1280,720,4,424,202,80],task12:[1280,720,3,510,260,100],
 timer:[1080,1920,3,916,370,100],myth:[1080,1920,3,927,251,165],'formula-day':[1080,1920,3,927,143,100],'find-error':[1080,1920,3,926,424,162],
 force:[1000,1000,2,878,113,86],journey:[1000,1250,2,874,246,86],trig:[1000,1000,4,877,251,94],function:[1000,1250,2,877,202,79],
 practice:[840,1188,3,739,83,64],memo:[840,1188,5,608,96,72],poster:[840,1188,3,752,126,98],certificate:[840,1188,12,651,91,72],
 webinar:[1280,720,3,721,247,79],group:[1000,1250,2,523,332,130],schedule:[1000,1250,2,879,142,83],card:[1200,720,4,746,248,90],
 portrait:[1000,1250,7,481,245,83],collage:[1000,1000,16,480,195,55],diptych:[1280,860,2,1174,122,79],object:[1000,1250,30,894,180,67],
 'qx-step':[1280,720,7,559,227,111],'qx-tension':[1080,1350,3,974,143,114],'qx-wave':[1080,1350,4,962,231,198],
 'qx-problem':[1080,1350,4,949,148,123],'qx-hour':[1080,1080,3,960,139,99],'qx-ledger':[1080,1350,3,954,144,111],
 'qx-review':[1080,1080,5,958,125,87],'qx-erratum':[1080,1920,3,950,155,135],'qx-myth':[1080,1350,5,960,146,105],
 'qx-fold':[1080,1350,7,962,153,94],'qx-gothic':[840,1188,22,724,108,76],'qx-hand':[1080,1350,30,827,111,73]
});
export function ps04TitleSlot(page,o){
 const id=page?.templateId,r=Object.hasOwn(ps04TitleRegions,id)?ps04TitleRegions[id]:null;if(!r||!o||o.tool!=='text'||o.brandRole!=='heading'||o.id!==id+'-'+String(r[2]).padStart(3,'0')||!o.points?.length)return null;
 const x=Number(o.points[0][0]),y=Number(o.points[0][1])-Number(o.size),sx=Number(page.width)/r[0],sy=Number(page.height)/r[1],s=Math.min(sx,sy);
 return {width:Math.max(1,Math.min(Number(o.textBox?.width)||r[3]*sx,page.width-x)),height:Math.max(1,Math.min(Number(o.textBox?.height)||r[4]*sy,page.height-y)),maxSize:r[5]*s};
}
const ps04Formats=[['Обложка',0,'16:9','cover'],['Публикация',3,'4:5','post'],['История',2,'9:16','story'],['Квадрат',4,'1:1','square'],['Лист A4',6,'210 × 297 мм','paper'],['Баннер',5,'3:1','banner'],['Коллаж','collage','4 кадра','collage']];
const ps04Glyphs={
 cover:'<rect x="3" y="6" width="32" height="22" rx="3"/><path d="m8 23 7-8 5 5 4-4 6 7Z"/><circle cx="27" cy="12" r="2"/>',
 post:'<rect x="8" y="2" width="23" height="29" rx="2"/><circle cx="21" cy="12" r="5"/><path d="M12 23h13m-13 4h8"/>',
 story:'<rect x="11" y="1" width="17" height="32" rx="4"/><path d="M15 5h9m-8 23h7m-6-15 6 4-6 4z"/>',
 square:'<rect x="5" y="2" width="29" height="29" rx="2"/><path d="M5 19 18 2m-5 29 21-23M6 24l5 6"/><circle cx="25" cy="22" r="4"/>',
 paper:'<path d="M9 2h15l6 6v23H9z"/><path d="M23 2v7h7m-17 4h12m-12 5h12m-12 5h8"/>',
 collage:'<rect x="4" y="2" width="31" height="29" rx="3"/><path d="M17 2v29m1-15h17M4 23h13"/><circle cx="25" cy="8" r="2"/>',
 banner:'<rect x="1" y="9" width="36" height="15" rx="2"/><path d="M7 14h12m-12 5h7m7 4 9-14m-4 14 9-14"/>'};
export function psStudioGallery(rows,ui,icons,toolbar){
 const cmd=(a,l,i,r='command')=>psUiCommand(a,l,{icon:i,role:r},icons);
 const nav=(v,label,icon)=>'<button type="button" class="ps04-nav-item" data-qo-command="mode" data-ps-act="view-'+v+'" aria-pressed="'+((ui.view||'all')===v)+'">'+psIcon(icons,icon)+'<span>'+label+'</span></button>';
 const formats=ps04Formats.map(([n,i,fmt,k])=>'<button type="button" class="ps04-format ps04-f-'+k+'" data-qo-command="launch" '+(k==='collage'?'data-ps-act="start-collage"':'data-ps03-format="'+i+'"')+' data-ps03-name="'+n+'" aria-label="'+n+' · '+fmt+'. Создать проект"><span class="ps04-format-icon"><svg viewBox="0 0 38 34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+ps04Glyphs[k]+'</svg></span><strong>'+n+'</strong><small>'+fmt+'</small></button>').join('');
 const cats=[...new Map(rows.map(r=>[r.categoryId||r.category,r.category])).entries()];
 return '<main class="ps-home ps04-home" aria-label="Фотостудия Quantum Creative"><nav class="ps04-nav" aria-label="Разделы фотостудии"><div class="ps04-studio-mark" aria-hidden="true">'+psIcon(icons,'image')+'</div>'+nav('all','Обзор','layout-template')+nav('projects','Проекты','folder-open')+nav('templates','Шаблоны','image')+nav('stars','Избранное','star')+'</nav><div class="ps04-library"><header class="ps04-head"><h1>Фотостудия</h1><label class="ps04-search">'+psIcon(icons,'search')+'<input type="search" data-ps-query value="'+psEsc(ui.query)+'" aria-label="Найти проект или шаблон" placeholder="Найти проект или шаблон"></label><button class="ps04-continue" data-ps-act="continue" data-qo-command="command">'+psIcon(icons,'arrow-right')+'К холсту</button></header>'+
 '<section class="ps04-create" aria-label="Новый дизайн"><div class="ps04-commands">'+cmd('blank','Создать','plus','primary')+cmd('load','Загрузить фото','upload')+cmd('file','Открыть проект','folder-open')+'<button type="button" data-ps03-format="-1" data-ps03-name="" data-qo-command="command">'+psIcon(icons,'crop')+'Свой размер</button></div><div class="ps04-formats" aria-label="Готовые форматы">'+formats+'</div></section>'+
 '<section class="ps04-projects" hidden><div class="ps04-heading"><h2>Недавние проекты</h2><button type="button" data-ps-act="view-projects" data-qo-command="command" data-ps04-all-projects hidden>Все проекты '+psIcon(icons,'arrow-right')+'</button></div><div data-ps-recent-list aria-live="polite"></div><p data-ps04-empty-projects hidden>Здесь появятся сохранённые на этом устройстве проекты.</p></section>'+
 '<section class="ps04-templates"><div class="ps04-heading"><h2>Шаблоны</h2><label class="ps04-category"><span>Категория</span><select data-ps-category><option value="">Все категории</option>'+cats.map(([id,n])=>'<option value="'+psEsc(id)+'" '+(ui.cat===id?'selected':'')+'>'+psEsc(n)+'</option>').join('')+'</select></label></div>'+psTemplateLibrary(rows,ui,icons,true)+'</section><p class="ps04-nomatch" role="status" hidden>Ничего не найдено. Измени запрос или выбери другую категорию.</p></div>'+psUiFileInputs()+'</main>';
}
export function psUiFileInputs(){return '<input type="file" id="qo-photo-file" hidden accept=".qstudio,image/png,image/jpeg,image/webp,application/json"><input type="file" id="qs-image-file" hidden accept="image/png,image/jpeg,image/webp"><input type="file" id="ps-replace-image" hidden accept="image/png,image/jpeg,image/webp">';}
export function psTemplateLibrary(rows,ui,icons,home=false){
 const priority='qx-fold qx-step qx-wave qx-tension qx-hand qx-gothic kitchen qx-problem'.split(' ');rows=[...rows].sort((a,b)=>{const ia=priority.indexOf(a.id),ib=priority.indexOf(b.id);return (ia<0?100:ia)-(ib<0?100:ib);});
 const cat=[...new Map(rows.map(r=>[r.categoryId||r.category,r.category])).entries()],favorites=ui.favorites instanceof Set?ui.favorites:new Set();
 const filters=home?'':'<div class="ps-catalog-filters"><label class="ps-search"><span>Поиск шаблонов</span><input type="search" data-ps-query value="'+psEsc(ui.query)+'"></label><label>Категория<select data-ps-category><option value="">Все категории</option>'+cat.map(([id,n])=>'<option value="'+psEsc(id)+'" '+(ui.cat===id?'selected':'')+'>'+psEsc(n)+'</option>').join('')+'</select></label><button data-ps-act="only-stars" data-qo-command="mode" aria-label="Только избранные" aria-pressed="'+!!ui.onlyFav+'">'+psIcon(icons,'star')+'</button></div>';
 return '<div class="ps-catalog">'+filters+'<div class="ps-card-grid">'+rows.map(r=>{const fav=favorites.has(r.id),rid=psEsc(r.id),name=psEsc(r.title),ratio=Number(r.width)/Number(r.height)||1;return '<article class="ps-card" data-ps-card="'+rid+'" data-ps-cat="'+psEsc(r.categoryId||r.category)+'" data-ps-search="'+psEsc([r.title,r.category,r.format,r.summary,r.design].filter(Boolean).join(' '))+'" style="--ps04-ratio:'+ratio+'"><button class="ps-card-open" data-qo-command="launch" data-qo-lift="none" data-ps-template="'+rid+'" data-ps03-detail="'+rid+'" type="button" aria-label="Просмотр шаблона: '+name+'"><span class="ps-card-art">'+ps03ImmediateThumb(r.id)+'<canvas aria-hidden="true" data-ps-preview="'+rid+'"></canvas></span><span class="ps-card-label"><strong>'+name+'</strong></span></button><button type="button" class="ps-card-star" data-qo-command="mode" data-qo-lift="none" data-ps-star="'+rid+'" aria-label="'+(fav?'Убрать из избранного: ':'В избранное: ')+name+'" aria-pressed="'+fav+'">'+psIcon(icons,'star')+'</button><button type="button" class="ps04-more" data-qo-command="command" data-ps04-menu="'+rid+'" aria-haspopup="dialog" aria-label="Действия: '+name+'">'+psIcon(icons,'ellipsis')+'</button></article>';}).join('')+'</div><p data-ps-no-results hidden>Подходящих шаблонов нет.</p></div>';
}
export function psFilterTemplateGrid(root,ui){
 if(!root)return;const q=String(ui.query||'').trim().toLocaleLowerCase('ru'),home=root.querySelector('.ps04-home'),view=home?(ui.view||'all'):'all';let shown=0;for(const c of root.querySelectorAll('[data-ps-card]')){c.hidden=Boolean(q&&!c.dataset.psSearch.toLocaleLowerCase('ru').includes(q)||ui.cat&&c.dataset.psCat!==ui.cat||(view==='stars'||ui.onlyFav)&&!ui.favorites.has(c.dataset.psCard));if(!c.hidden)shown++;}
 const empty=root.querySelector('[data-ps-no-results]');if(empty)empty.hidden=home?true:shown!==0;if(!home)return;
 const list=home.querySelector('[data-ps-recent-list]'),recent=Array.from(list.querySelectorAll('[data-ps-recent]'));let count=0;for(const c of recent){const hits=!q||c.dataset.psSearch.toLocaleLowerCase('ru').includes(q);c.hidden=!hits||(view==='all'&&!q&&count>=6);if(hits)count++;}
 const projects=home.querySelector('.ps04-projects'),templates=home.querySelector('.ps04-templates');projects.hidden=view==='templates'||view==='stars'||(!list.dataset.error&&view!=='projects'&&count===0);templates.hidden=view==='projects'||(!shown&&!!q);
 home.querySelector('[data-ps04-empty-projects]').hidden=Boolean(list.dataset.error)||view!=='projects'||count>0||!!q;
 home.querySelector('[data-ps04-all-projects]').hidden=view==='projects'||count<=6;
 home.querySelector('.ps04-formats').hidden=view!=='all'||Boolean(q);
 home.querySelector('.ps04-nomatch').hidden=!((!shown||view==='projects')&&(!count||view==='templates'||view==='stars')&&(q||view==='stars'||ui.cat));
 for(const b of home.querySelectorAll('.ps04-nav-item'))b.setAttribute('aria-pressed',String(b.dataset.psAct==='view-'+view));
}
export function psPageStrip(pages,active,icons){const cmd=(a,l,i,disabled=false)=>psUiCommand(a,l,{icon:i,role:'command',attr:disabled?'disabled':''},icons);let idx=pages.findIndex(x=>x.id===active);return '<nav class="ps-pages" aria-label="Страницы проекта"><div class="ps-tabs">'+pages.map((p,i)=>'<button data-qo-command="mode" data-qo-lift="none" data-ps-page="'+psEsc(p.id)+'" type="button" aria-current="'+(p.id===active?'page':'false')+'" title="'+psEsc(p.name)+'"><canvas data-ps-page-thumb="'+psEsc(p.id)+'" aria-hidden="true"></canvas><span>'+String(i+1).padStart(2,'0')+'</span></button>').join('')+'</div>'+psUiCommand('add','Добавить страницу',{icon:'plus',role:'command'},icons)+'<button class="ps04-page-menu" type="button" data-qo-command="tool" aria-label="Другие действия со страницей" title="Другие действия со страницей" popovertarget="ps04-page-options"><svg viewBox="0 0 20 20" fill="currentColor" width="17" height="17" aria-hidden="true"><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/></svg></button><div class="ps04-page-options" id="ps04-page-options" role="group" aria-label="Действия со страницей" popover>'+cmd('duplicate','Дублировать страницу','copy')+cmd('rename','Переименовать страницу','pencil')+cmd('up','Переместить страницу назад','arrow-left',idx<=0)+cmd('down','Переместить страницу вперёд','arrow-right',idx>=pages.length-1)+cmd('delete','Удалить страницу','trash',pages.length<2)+'</div></nav>';}
export function psNewPageDimensions(width,height,unit='px',dpi=300){let w=Number(width),h=Number(height),d=Number(dpi);if(![w,h,d].every(Number.isFinite)||d<36||d>1200)throw Error('Разрешение: от 36 до 1200 dpi');if(!['px','mm'].includes(unit))throw Error('Единицы: px или мм');const px=n=>Math.round(unit==='mm'?n*d/25.4:n),x=px(w),y=px(h);if(x<64||y<64||x>4096||y>4096)throw Error('Стороны холста: от 64 до 4096 px');return {width:x,height:y,dpi:d,unit,...(unit==='mm'?{physicalWidthMM:w,physicalHeightMM:h}:{})};}
export function psAdaptPage(source,dimensions,uid){
 const p=structuredClone(source),w=dimensions.width,h=dimensions.height,sc=Math.min(w/p.width,h/p.height),sx=w/p.width,sy=h/p.height;
 const edge=(x,extent,scale,factor,newExtent)=>x<=extent*.16?x*scale:x>=extent*.84?newExtent-(extent-x)*scale:x*factor;
 const overflow=[];const groups=new Map();
 for(const o of p.strokes){if(!o.points?.length)continue;const framed=o.tool==='image'||o.tool==='text';const bx=o.points.map(k=>k[0]),by=o.points.map(k=>k[1]),x0=Math.min(...bx),y0=Math.min(...by),x1=framed?x0+(o.w||o.textBox?.width||1):Math.max(...bx),y1=framed?y0+(o.h||o.textBox?.height||o.size||1):Math.max(...by),b={x:x0,y:y0,r:x1,b:y1};const key=o.groupId||o.id;if(!groups.has(key))groups.set(key,b);else{const g=groups.get(key);g.x=Math.min(g.x,b.x);g.y=Math.min(g.y,b.y);g.r=Math.max(g.r,b.r);g.b=Math.max(g.b,b.b);}}
 for(const o of p.strokes){const b=groups.get(o.groupId||o.id);if(!b)continue;let ax=(b.x+b.r)/2,ay=(b.y+b.b)/2,nx=edge(ax,p.width,sc,sx,w),ny=edge(ay,p.height,sc,sy,h);const fullX=b.x<=p.width*.025&&b.r>=p.width*.975,fullY=b.y<=p.height*.025&&b.b>=p.height*.975;
 let fx=sc,fy=sc;if(o.tool==='rect'&&fullX&&!o.groupId)fx=sx;if(o.tool==='rect'&&fullY&&!o.groupId)fy=sy;
 o.points=o.points.map(([x,y])=>[nx+(x-ax)*fx,ny+(y-ay)*fy]);if(o.size)o.size=Math.max(.1,o.size*sc);
 if(o.tool==='image'){o.w=Math.max(1,o.w*sc);o.h=Math.max(1,o.h*sc);}
 if(o.tool==='text'&&o.textBox){o.textBox.width=Math.max(16,Math.min(w-8,o.textBox.width*sc));o.textBox.height=Math.max(8,o.textBox.height*sc);o.spacing=(o.spacing||0)*sc;}
 if(o.points.some(([x,y])=>x<-.01||y<-.01||x>w+.01||y>h+.01))overflow.push(o.name||o.text||o.tool);
 }
 const thickness=['top','right','bottom','left'];if(p.safeMargins)for(const k of thickness) if(Number.isFinite(p.safeMargins[k]))p.safeMargins[k]=Math.round(p.safeMargins[k]*sc);
 p.id=uid;p.name=(source.name||'Страница')+' · '+w+'×'+h;for(const k of ['physical','physicalWidthMM','physicalHeightMM','exportWidth','exportHeight'])delete p[k];Object.assign(p,dimensions);return {page:p,overflow};
}
const psShelfDB=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('quantum-photo-user-designs-01',1);r.onupgradeneeded=()=>r.result.createObjectStore('templates',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Каталог занят другим окном'));});
export async function psUserDesigns(mode,value){const db=await psShelfDB();return new Promise((resolve,reject)=>{const tx=db.transaction('templates',mode==='save'?'readwrite':'readonly'),s=tx.objectStore('templates'),r=mode==='save'?s.put(value):mode==='get'?s.get(value):s.openCursor();const rows=[];if(mode==='list')r.onsuccess=()=>{const c=r.result;if(c){const {id,title,summary,width,height,category,categoryId}=c.value;rows.push({id,title,summary,width,height,category,categoryId});c.continue();}};tx.oncomplete=()=>{db.close();resolve(mode==='list'?rows:r.result);};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Не удалось записать каталог'));};});}
