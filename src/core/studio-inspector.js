/* Group the single selection's existing controls, never the source artwork. */
export function studioGroupInspectorMarkup(html, doc=globalThis.document) {
  // Document tools, multiple selections and headless serializers retain their original contract.
  if (!doc?.createElement || !html.includes('id="qs-object-rotation"')) return html;
  const t=doc.createElement('template'); t.innerHTML=html;
  const body=t.content.querySelector('.qs-inspector-body');
  if (!body || !body.querySelector('#qs-object-rotation') || body.querySelector('[data-property-set]')) return html;
  const groups=new Map(), first=[], other=[];
  function append(key,label,node) {
    let section=groups.get(key);
    if(!section){section=doc.createElement('section');section.className='qs-property-set';section.dataset.propertySet=key;
      section.setAttribute('aria-label',label);const heading=doc.createElement('h4');heading.textContent=label;section.append(heading);groups.set(key,section);}
    section.append(node);
  }
  for(const node of [...body.children]){
    if(node.matches('.qs-text-properties,.qs-photo-properties')) first.push(node);
    else if(node.matches('.qs-dual')||node.querySelector('#qs-object-rotation')) append('geometry','Положение и размер',node);
    else if(node.matches('.qs-inspector-tools')) append('layer','Действия со слоем',node);
    else if(node.matches('.qs-inspector-label,.qs-toggle,.qs-color-palette')) append('paint','Оформление',node);
    else other.push(node);
  }
  body.replaceChildren(...first,...['geometry','paint','layer'].map(k=>groups.get(k)).filter(Boolean),...other);
  return t.innerHTML;
}