/* DESIGN 05 only: organise the UI of the existing inspector, without changing
   the QSTUDIO model, native actions, inline styles or the rendered artwork. */
export function design05PhotoInspectorMarkup(html, direction) {
  if (!['precision','editorial','professional'].includes(direction) || typeof document==='undefined') return html;
  const fragment=document.createElement('template'); fragment.innerHTML=html;
  const inspector=fragment.content.querySelector('.qs-inspector'), body=inspector?.querySelector('.qs-inspector-body');
  if (!body) return html;
  const head=inspector.querySelector('.qs-inspector-head'), label=head?.querySelector('strong'), sub=head?.querySelector('small');
  const sections=new Map(), slots=[];
  const section=(key,title)=>{
    if (!sections.has(key)) {
      const area=document.createElement('section'), h=document.createElement('h4');
      area.className='qs-d5-property-set'; area.dataset.propertySet=key; area.setAttribute('aria-label',title);
      h.className='qs-d5-caption'; h.textContent=title; area.append(h);
      sections.set(key,area);
    } return sections.get(key);
  };
  if(label&&sub) {
    const kicker=document.createElement('span'); kicker.className='qs-d5-eyebrow'; kicker.textContent='Инспектор';
    head.prepend(kicker);
    if (label.textContent==='Выбранный объект' && sub.textContent.trim()) {
      label.textContent=sub.textContent; sub.remove();
    }
  }
  // An unselected document and a multi-selection already have custom
  // structures. Preserve those instead of making them look like one layer.
  if (!body.querySelector('#qs-object-rotation')) return fragment.innerHTML;
  let kind=null, hint=null;
  for (const node of [...body.children]) {
    if (node.matches('.qs-text-properties,.qs-photo-properties')) kind=node;
    else if (node.matches('.qs-dual') || node.querySelector('#qs-object-rotation')) section('geometry','Положение и размер').append(node);
    else if(node.matches('.qs-inspector-tools')) section('layer','Действия со слоем').append(node);
    else if(node.matches('p')) hint=node;
    else if(node.matches('.qs-inspector-label,.qs-toggle,.qs-color-palette')) section('paint','Оформление').append(node);
    else slots.push(node); // unknown future controls must remain reachable
  }
  if(kind?.classList.contains('qs-photo-properties') && label?.textContent==='Фотография') {
    kind.setAttribute('aria-label','Параметры фотографии');
    const repeat=kind.querySelector(':scope > h4'); if(repeat?.textContent==='Фотография') repeat.remove();
  }
  body.classList.add('qs-d5-inspector-body');
  // Keep the most useful controls above the fold: a selected image or
  // text layer starts in its actual editing tools; lines start in geometry.
  body.replaceChildren(...[kind,sections.get('geometry'),sections.get('paint'),sections.get('layer'),...slots,hint].filter(Boolean));
  return fragment.innerHTML;
}
