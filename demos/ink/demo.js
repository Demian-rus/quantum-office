(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const book = new QuantumInk.Notebook();
  let activeId = book.model.pages[0].id;
  let tool = 'pen', snapshot = null;
  const styles = {
    pen:{color:'#000000',widthMm:0.6}, marker:{color:'#f4cc43',widthMm:5}, eraser:{eraserPx:24}
  };
  const views = new Map();
  const colors = [['#000000','Чёрный'],['#246da8','Синий'],['#19805e','Зелёный'],
    ['#bf4f40','Красный'],['#f4cc43','Жёлтый']];
  const currentPage = () => book.model.pages.find(p => p.id === activeId);
  function message(text) { $('status').textContent = text; }

  // The statement is a fixed, offline vector background. The ink layer can span the whole sheet.
  function background(index, grid) {
    const top = index === 0 ? 66 : 8;
    const gridLines = [];
    for (let x=10; x<=200; x+=5) gridLines.push('M'+x+' '+top+' V289');
    for (let y=top; y<=289; y+=5) gridLines.push('M10 '+y+' H200');
    const condition = `
      <text x="10" y="13" font-size="4"><tspan font-weight="bold">1.</tspan> Брусок начинает скользить без начальной скорости по гладкой наклонной</text>
      <text x="10" y="20" font-size="4">плоскости длиной 2 м. Найдите ускорение и скорость бруска у основания.</text>
      <text x="10" y="30" font-size="4">ℓ = 2 м, α = 30°, g = 9,8 м/с². Трением пренебречь.</text>
      <g stroke="black" stroke-width=".5" fill="none"><path d="M12 61 L64 61 L64 31 Z"/>
      <rect x="-4" y="-4" width="8" height="4" transform="translate(40 44.84) rotate(-30)"/></g>`;
    return `<rect width="210" height="297" fill="white"/><g fill="black" font-family="Arial,sans-serif">
      ${index === 0 ? condition : ''}
      <path class="ink-grid${grid?'':' off'}" d="${gridLines.join(' ')}" fill="none" stroke="#d4e2dd" stroke-width=".15"/>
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
    document.documentElement.style.setProperty('--ink-cursor',QuantumInkCursor(tool,style,Number($('zoom').value)));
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
  function zoom() {cancel();document.documentElement.style.setProperty('--paper-width',(210*Number($('zoom').value))+'mm');refreshTools();}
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
    if (!$('print-grid').checked) svg.querySelector('.ink-grid')?.remove();
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
    const a=document.createElement('a');a.href=url;a.download='Quantum-Ink-'+($('page').selectedIndex+1)+'.svg';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);$('file').open=false;
  };
  $('print-grid').onchange=e=>document.body.classList.toggle('print-grid',e.target.checked);
  window.addEventListener('beforeprint',cancel);
  $('pdf').onclick=()=>{cancel();$('file').open=false;window.print();};
  render();refreshTools();
  if (innerWidth < 830) $('zoom').value=innerWidth < 680?'0.65':'0.85';
  zoom();
})();
