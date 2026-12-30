/* DESIGN 06 Professional. A local document workbench; never fabricates document names or counts. */
const escLabel = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* The angle, staggered tabs and offset spine deliberately echo a set of real file dividers.
   The plate carries no document data: the adjacent resume action is always the application’s. */
const filePlate = `<svg class="dp-file-plate" viewBox="0 0 202 118" fill="none" focusable="false" aria-hidden="true">
 <g stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
 <path class="dp-plate-base" d="M25 92 97 55l80 20-72 38z" fill="currentColor" opacity=".14" stroke="none"/>
 <path d="m25 59 54-28 15 3 10-9 13-7 54 14-70 39z" class="dp-layer-back"/>
 <path d="m25 59 76 12v28L28 81z" class="dp-layer-back"/>
 <path d="m40 65 1-28 14-7 17 4 9-10 15-8 71 18-68 38z" class="dp-layer-back"/>
 <path d="m49 69 1-27 14-7 16 4 9-10 14-8 69 18-66 37z" class="dp-layer-back"/>
 <path d="m60 72 1-25 16-8 17 4 7-10 13-7 63 17-64 36z" class="dp-layer-mid"/>
 <path d="m64 66 44 11 59-31M68 61l34 9m-29-12 37 9" opacity=".55"/>
 <path d="m28 66 12-6 62 16 16-13 57-30-10 45-61 34-71-18z" class="dp-layer-front"/>
 <path d="m35 70 67 18 18-13 51-28m-70 42 3 23" opacity=".7"/>
 <path d="m44 80 20 5m-20-2 14 4" opacity=".8"/>
 </g></svg>`;

/* Preserve Office's live primary actions, openers and template commands. Make secondary
   choices native disclosure controls instead of a wall of equally weighted buttons. */
function editorBar(source) {
 if (typeof document === 'undefined') return source;
 const box=document.createElement('template'); box.innerHTML=source||'';
 for (const section of box.content.querySelectorAll('section.launcher-editor')) {
  const title=section.querySelector('.launcher-name')?.textContent?.trim()||section.getAttribute('aria-label')||'Редактор';
  const actions=[...section.children].filter(el=>!el.classList.contains('launcher-tile'));
  if (!actions.some(el=>el.querySelector('button'))) continue;
  const more=document.createElement('details'); more.className='dp-editor-menu';
  const summary=document.createElement('summary'); summary.setAttribute('aria-label','Действия: '+title); summary.setAttribute('title','Действия: '+title);
  summary.innerHTML='<span aria-hidden="true">⌄</span>';
  const items=document.createElement('div'); items.className='dp-menu-body';
  for (const el of actions) items.append(el);
  more.append(summary,items); section.append(more);
 }
 return box.innerHTML;
}
function disclose(text,body,cls='',art=''){
 return (!body||!body.trim())?'':`<details class="dp-disclosure ${cls}"><summary>${art}<span>${escLabel(text)}</span><i aria-hidden="true"></i></summary><div class="dp-disclosure-body">${body}</div></details>`;
}

export function design06ProfessionalMarkup(ctx){
 const icon=typeof ctx.icon==='function'?ctx.icon:()=>'', empty=!ctx.resume||!ctx.resume.trim();
 return `<main class="home-main office-launcher d06-home d06-professional"><div class="dp-shell">
 <header class="dp-head">
  <div class="dp-heading"><p class="dp-overline">QUANTUM OFFICE <span aria-hidden="true">/</span> Документы</p><h1>Рабочий стол</h1></div>
  ${disclose('Открыть файл',ctx.open,'dp-open-menu',icon('open'))}
 </header>
 <div class="dp-layout">
 <div class="dp-work">
  <section class="dp-continuation" aria-label="Продолжение работы">
   <div class="dp-resume-copy"><div class="dp-inverse-kicker"><span aria-hidden="true"></span><b class="dp-label-active">Продолжение работы</b><b class="dp-label-blank">Начало работы</b></div>
    ${empty?'<div class="d06-resume"><span class="d06-resume-empty">Пока нечего продолжить</span></div>':ctx.resume}
    <div class="dp-start"><h2>Чистый лист</h2><button type="button" class="dp-start-action" data-action="template-create" data-template="writer-blank">Создать текстовый документ <span aria-hidden="true">→</span></button></div>
   </div><div class="dp-plate-wrap">${filePlate}</div>
  </section>
  <section class="dp-editor-block" aria-label="Офисные редакторы"><h2 class="dp-section-label">Редакторы</h2><div class="dp-editors">${editorBar(ctx.editors)}</div></section>
  <section class="dp-ledger" aria-labelledby="d06-pro-docs-h"><header class="dp-section-head"><h2 id="d06-pro-docs-h">Мои документы</h2></header>${ctx.documents}
    <div class="dp-starters"><p class="dp-section-label">Начать с шаблона</p><div>
     <button type="button" data-action="template-create" data-template="schedule">${icon('sheet')}<span>Расписание занятий</span></button>
     <button type="button" data-action="template-create" data-template="writer-lesson">${icon('writer')}<span>Конспект урока</span></button>
     <button type="button" data-action="template-create" data-template="slides-lesson">${icon('slides')}<span>Учебные слайды</span></button>
    </div></div></section>
 </div>
 <aside class="dp-sidebar" aria-label="Инструменты и проекты">
  <div class="dp-side-head"><p class="dp-section-label">Рабочие инструменты</p><h2>Преподавателю</h2></div>
  <div class="dp-education">${ctx.education}</div>
  <div class="dp-side-commands">
   ${disclose('Шаблоны',ctx.templates,'',icon('writer'))}
   ${disclose('Проекты преподавателя',ctx.projects,'',icon('open'))}
   ${disclose('Резервная копия',ctx.backup,'',icon('archive'))}
  </div>
  ${ctx.reset?'<div class="dp-reset">'+ctx.reset+'</div>':''}
 </aside>
 </div></div></main>`;
}

