/* Optical desk / DESIGN 05. Reorders existing launcher controls; never creates a
   second route, reads a document, or interpolates author content into markup. */
const design05Directions = new Set(['precision','editorial','professional']);
const design05Plate = `<svg viewBox="0 0 360 128" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" class="q5-science-plate">
 <g fill="none" stroke="currentColor" stroke-width=".7" opacity=".23">
  <path d="M12 109H351M26 117V9M70 111V105M122 111V105M174 111V105M226 111V105M278 111V105M330 111V105"/>
  <path stroke-dasharray="3 5" d="M174 110V26M26 27H174M100 110V48M248 110V48"/>
 </g>
 <path d="M26 109Q174 -55 322 109" fill="none" stroke="currentColor" stroke-width="2.1"/>
 <g fill="currentColor"><circle cx="26" cy="109" r="3.1"/><circle cx="100" cy="47.5" r="3"/><circle cx="174" cy="27" r="4.3"/><circle cx="248" cy="47.5" r="3"/><circle cx="322" cy="109" r="3.1"/></g>
 <g fill="none" stroke="currentColor" stroke-width="1.3"><path d="M174 27h47l-6-3m6 3-6 3"/><circle cx="174" cy="27" r="8" opacity=".65"/></g>
 </svg>`;
export function design05HomeMarkup(html,direction){
 if(!design05Directions.has(direction)||typeof document==='undefined')return html;
 const tpl=document.createElement('template');tpl.innerHTML=html;
 const home=tpl.content.querySelector('.office-launcher');
 const editors=home?.querySelector('.qo-home-editors'), tools=editors?.querySelector('.qo-education-launcher'), studio=tools?.querySelector('button[data-target="studio"]'), heading=tools?.previousElementSibling;
 if(!studio||heading?.tagName!=='H2')return html;
 // Move entire education grid, not its actions; DOM order agrees with visual and tab order.
 editors.prepend(heading,tools);tools.prepend(studio);home.classList.add('q5-editorial-desk');
 const name=studio.querySelector('.launcher-name');if(name)name.textContent='Студия материалов';
 const art=studio.querySelector('.launcher-art');if(art){art.classList.add('q5-science-art');art.innerHTML=design05Plate;}
 const kicker=document.createElement('span');kicker.className='q5-lead-kicker';kicker.textContent='Мастерская автора';
 const enter=document.createElement('span');enter.className='q5-lead-enter';enter.textContent='Открыть студию';enter.setAttribute('aria-hidden','true');
 studio.prepend(kicker);studio.append(enter);studio.classList.add('q5-lead-studio');studio.setAttribute('aria-label','Студия материалов: лекции, сценарии и публикации');
 const headers=editors.querySelectorAll(':scope > h2');
 for(const [i,h] of [...headers].entries()){h.setAttribute('data-q5-section',String(i+1).padStart(2,'0'));}
 const library=home.querySelector('.qo-home-library .qo-launcher-heading');if(library){library.textContent='Библиотека книг';library.setAttribute('data-q5-section','03');}
 const masthead=home.querySelector('.qx-office-desk p');if(masthead)masthead.textContent='Quantum Office / мастерская преподавателя';
 return tpl.innerHTML;
}
