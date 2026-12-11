(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const book = new QuantumInk.Notebook();
  let activeId = book.model.pages[0].id;
  let tool = 'pen', snapshot = null;
  const styles = {
    pen:{color:'#183648',widthMm:0.6}, marker:{color:'#f4cc43',widthMm:5}, eraser:{eraserPx:24}
  };
  const views = new Map();
  const colors = [['#183648','Графит'],['#246da8','Синий'],['#19805e','Зелёный'],
    ['#bf4f40','Красный'],['#f4cc43','Жёлтый']];
  const currentPage = () => book.model.pages.find(p => p.id === activeId);
  function message(text) { $('status').textContent = text; }

  // The statement is a fixed, offline vector background. The ink layer can span the whole sheet.
  function background(index, grid) {
    const top = index === 0 ? 110 : 28;
    const gridLines = [];
    if (grid) {
      for (let x=16; x<=194; x+=5) gridLines.push('M'+x+' '+top+' V281');
      for (let y=top; y<=281; y+=5) gridLines.push('M16 '+y+' H194');
    }
    const condition = `
      <text x="16" y="34" font-family="Georgia,serif" font-size="8" fill="#192f40">Движение по наклонной плоскости</text>
      <text x="16" y="46" font-size="3.85">Брусок начинает скользить без начальной скорости по гладкой наклонной</text>
      <text x="16" y="52" font-size="3.85">плоскости длиной 2 м. Найдите ускорение и скорость бруска у основания.</text>
      <rect x="16" y="59" width="178" height="32" rx="1.5" fill="#f3f7f6"/>
      <text x="21" y="68" font-size="3.5" fill="#385a52">Дано</text>
      <text x="21" y="78" font-size="5" font-family="Georgia,serif" font-style="italic">ℓ = 2 м<tspan dx="4">α = 30°</tspan><tspan dx="4">g = 9,8 м/с²</tspan></text>
      <text x="21" y="85" font-size="3.5">Трением пренебречь.<tspan dx="4" font-family="Georgia,serif" font-style="italic">F∥ = mg sin α</tspan></text>
      <g stroke="#365962" stroke-width=".55" fill="none">
        <path d="M136 85 L177.57 85 L177.57 61 Z" fill="#e1ebe7"/>
        <path d="M147 85 A11 11 0 0 0 145.53 79.5"/>
        <g transform="translate(159 71.72) rotate(-30)"><rect x="-4" y="-4.2" width="8" height="4.2" fill="#548473"/></g>
      </g><text x="148" y="83" font-size="3.8" font-style="italic">α</text>
      <text x="16" y="104" fill="#243f47" font-size="5.2" font-family="Georgia,serif">Решение</text>`;
    return `<rect width="210" height="297" fill="#fff"/><g fill="#233d46" font-family="Arial,sans-serif">
      <text x="16" y="16" fill="#286854" font-size="3.35" font-weight="bold">ФИЗИКА · МЕХАНИКА</text>
      <text x="194" y="16" text-anchor="end" fill="#536975" font-size="3.35">Лист ${index+1}</text>
      <path d="M16 20 H194" stroke="#73a28d" stroke-width=".42"/>
      ${index === 0 ? condition : ''}
      ${grid ? '<path d="'+gridLines.join(' ')+'" fill="none" stroke="#d4e2dd" stroke-width=".15"/>' : ''}
      </g>`;
  }

  function focusPage(pageId) {
    activeId = pageId;
    $('page').value = pageId;
    $('grid').checked = currentPage().grid;
  }
  function syncHistory() {
    $('undo').disabled = !book.past.length;
    $('redo').disabled = !book.future.length;
  }
  function render() {
    for (const view of views.values()) view.binding.destroy();
    views.clear(); $('desk').replaceChildren(); $('page').replaceChildren();
    book.model.pages.forEach((page,index) => {
      const svg = document.createElementNS(ns,'svg');
      svg.setAttribute('viewBox','0 0 210 297');
      svg.setAttribute('aria-label','Лист '+(index+1));
      svg.setAttribute('class','sheet');
      svg.setAttribute('tabindex','-1');
      svg.innerHTML = background(index,page.grid);
      $('desk').append(svg);
      const binding = QuantumInkSurface.bindSurface(svg,{
        notebook:book,pageId:page.id,settings:()=>({tool,...styles[tool]}),
        onCommit:syncHistory,onFocus:id=>{focusPage(id);svg.focus({preventScroll:true});}
      });
      views.set(page.id,{svg,binding});
      $('page').add(new Option(String(index+1)+' / '+book.model.pages.length,page.id));
    });
    focusPage(views.has(activeId) ? activeId : book.model.pages.at(-1).id);
    syncHistory();
  }
  const jump = () => views.get(activeId).svg.scrollIntoView({block:'start',inline:'nearest'});
  function cancel() { for (const view of views.values()) view.binding.cancel(); }
  function refreshTools() {
    document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
    const eraser = tool==='eraser', style=styles[tool];
    $('custom-color').disabled = eraser;
    if (!eraser) $('custom-color').value = style.color;
    for (const button of $('palette').querySelectorAll('button')) {
      button.disabled = eraser;
      button.setAttribute('aria-pressed',String(!eraser && button.dataset.color===style.color));
    }
    if (eraser) {
      const diameter = style.eraserPx, side = diameter + 4, center = side/2;
      const cursor = '<svg xmlns="http://www.w3.org/2000/svg" width="'+side+'" height="'+side+'"><circle cx="'+center+'" cy="'+center+'" r="'+diameter/2+'" fill="none" stroke="white" stroke-width="3"/><circle cx="'+center+'" cy="'+center+'" r="'+diameter/2+'" fill="none" stroke="#345564"/></svg>';
      document.documentElement.style.setProperty('--ink-cursor','url("data:image/svg+xml,'+encodeURIComponent(cursor)+'") '+Math.round(center)+' '+Math.round(center)+', crosshair');
    } else document.documentElement.style.removeProperty('--ink-cursor');
    const slider=$('width');
    slider.min=eraser?'4':'0.2'; slider.max=eraser?'100':tool==='marker'?'15':'4';
    slider.step=eraser?'1':'0.1'; slider.value=eraser?style.eraserPx:style.widthMm;
    $('width-label').textContent=eraser?'Диаметр':'Толщина';
    $('width-value').textContent=Number(slider.value).toLocaleString('ru')+(eraser?' px':' мм');
  }
  for (const [color,title] of colors) {
    const b=document.createElement('button'); b.className='swatch'; b.dataset.color=color;
    b.setAttribute('aria-label',title); b.title=title; b.style.backgroundColor=color;
    b.onclick=()=>{styles[tool].color=color;refreshTools();}; $('palette').insertBefore(b,$('custom-color'));
  }
  $('tools').onclick=e=>{
    const button=e.target.closest('[data-tool]');
    if (button) {cancel();tool=button.dataset.tool;refreshTools();}
  };
  $('custom-color').oninput=e=>{styles[tool].color=e.target.value;refreshTools();};
  $('width').oninput=e=>{styles[tool][tool==='eraser'?'eraserPx':'widthMm']=Number(e.target.value);refreshTools();};
  function undoRedo(action) { cancel();book[action]();render(); }
  $('undo').onclick=()=>undoRedo('undo'); $('redo').onclick=()=>undoRedo('redo');
  window.addEventListener('keydown',e=>{
    if (!(e.ctrlKey||e.metaKey) || e.altKey || /^(INPUT|SELECT)$/.test(e.target.tagName)) return;
    const key=e.code;
    if (key==='KeyZ'||key==='KeyY') {e.preventDefault();undoRedo(key==='KeyY'||e.shiftKey?'redo':'undo');}
  });
  $('page').onchange=e=>{cancel();focusPage(e.target.value);jump();};
  $('grid').onchange=e=>{
    cancel();book.editPage(activeId,p=>({...p,grid:e.target.checked}));render();
  };
  $('add').onclick=()=>{cancel();activeId=book.addPage(currentPage().grid);render();jump();};
  function zoom() {cancel();document.documentElement.style.setProperty('--paper-width',(210*Number($('zoom').value))+'mm');}
  $('zoom').onchange=()=>{
    const desk=$('desk'), area=desk.getBoundingClientRect();
    const cx=area.left+desk.clientWidth/2, cy=area.top+desk.clientHeight/2;
    const sheets=[...views.entries()];
    const anchor=sheets.find(([,view])=>{
      const r=view.svg.getBoundingClientRect();return cy>=r.top && cy<=r.bottom;
    }) || [activeId,views.get(activeId)];
    const svg=anchor[1].svg;
    const local=new DOMPoint(cx,cy).matrixTransform(svg.getScreenCTM().inverse());
    zoom();
    const after=local.matrixTransform(svg.getScreenCTM());
    desk.scrollBy(after.x-cx,after.y-cy);
    focusPage(anchor[0]);
  };
  $('desk').addEventListener('scrollend',()=>{
    const area=$('desk').getBoundingClientRect(), middle=(area.top+area.bottom)/2;
    for (const [id,{svg}] of views) {
      const r=svg.getBoundingClientRect();
      if (r.top<=middle && r.bottom>=middle) {focusPage(id);break;}
    }
  });
  $('snapshot').onclick=()=>{
    cancel(); snapshot=book.serialize();$('restore').disabled=false;$('file').open=false;
    message('Снимок документа сохранён до закрытия вкладки');
  };
  $('restore').onclick=()=>{
    cancel();book.restore(snapshot);render();$('file').open=false;
    message('Снимок восстановлен. Действие можно отменить');
  };
  $('svg-export').onclick=()=>{
    cancel();
    const svg=views.get(activeId).svg.cloneNode(true);
    svg.removeAttribute('class'); svg.setAttribute('width','210mm');svg.setAttribute('height','297mm');
    svg.querySelector('.ink-preview').remove();
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
    const a=document.createElement('a');a.href=url;a.download='Quantum-Ink-'+($('page').selectedIndex+1)+'.svg';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);$('file').open=false;
  };
  window.addEventListener('beforeprint',cancel);
  $('pdf').onclick=()=>{cancel();$('file').open=false;window.print();};
  render();refreshTools();
  if (innerWidth < 830) $('zoom').value=innerWidth < 680?'0.65':'0.85';
  zoom();
})();
