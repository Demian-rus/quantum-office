/* Quantum Office DESIGN 05 | read-only navigation surface for explicit references.
   No access to workbook objects, storage or clipboard. The existing address
   field performs every jump. Unsupported formula syntax is deliberately ignored. */
(function installQ5FormulaLens() {
  const active = /^(precision|editorial|professional)$/;
  const state = new WeakMap();
  let raf = 0;
  function refs(value) {
    if (typeof value !== 'string' || value.length > 12000 || !/^\s*=/.test(value)) return [];
    const tokens = value.replace(/^\s*=/, '').match(/\$?[A-Za-z]{1,3}\$?[1-9]\d{0,6}|(?:\d+(?:\.\d+)?|\.\d+)|\s+|[()+*/-]|./gu) || [];
    if (!tokens.length || tokens.some(s => !/^(?:\$?[A-Za-z]{1,3}\$?[1-9]\d{0,6}|\d+(?:\.\d+)?|\.\d+|\s+|[()+*/-])$/.test(s))) return [];
    return [...new Set(tokens.filter(s => /[A-Za-z]/.test(s)).map(s=>s.replace(/\$/g,'').toUpperCase()))];
  }
  const make = (tag, cls, txt) => {const e=document.createElement(tag);e.className=cls;if(txt)e.textContent=txt;return e};
  function actual(main) {return (main.querySelector('#name-box')?.value || '').trim().toUpperCase()}
  function jump(main, addr) {
    const field=main.querySelector('#name-box');if(main.querySelector('.cell-editor') || document.activeElement?.id==='formula-input')return; const original=field?.value; if (!field || !/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(addr))return;
    field.focus({preventScroll:true});field.value=addr;
    field.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true})); if(document.activeElement===field){field.value=original;field.blur();}
    sync();
  }
  function mount(main,bar) {
    const d=make('details','q5-formula-lens'); d.setAttribute('aria-label','Связи формулы');
    const summary=make('summary','q5-lens-trigger'); summary.title='Показать ячейки, указанные в простой арифметической формуле';
    const title=make('span','','Связи'); const badge=make('span','q5-lens-count');summary.append(title,badge);
    const panel=make('section','q5-lens-panel');const heading=make('strong','q5-lens-heading','Связи формулы');
    const line=make('code','q5-lens-expression');const list=make('div','q5-lens-links');const back=make('button','q5-lens-back');
    back.type='button'; panel.append(heading,line,list,back);d.append(summary,panel);bar.append(d);
    const st={d,summary,badge,line,list,back,last:'',returnTo:null};state.set(bar,st);
    list.addEventListener('click',e=>{const b=e.target.closest('button[data-q5-reference]');if(!b)return;st.returnTo=actual(main);jump(main,b.dataset.q5Reference);});
    back.addEventListener('click',()=>{const addr=st.returnTo;st.returnTo=null;if(addr)jump(main,addr);st.summary.focus();});
    d.addEventListener('keydown',e=>{if(e.key==='Escape'){d.open=false;summary.focus();e.stopPropagation();}});
    return st;
  }
  function sync() {
    if(!active.test(document.documentElement.dataset.qoArtDirection||''))return;
    const main=document.querySelector('main.sheet-page'),bar=main?.querySelector('.formula-line'),field=bar?.querySelector('#formula-input');if(!field)return;
    const st=state.get(bar)||mount(main,bar); if(document.activeElement===field || document.activeElement?.id==='name-box' || main.querySelector('.cell-editor')) {st.last='';st.d.open=false;st.d.hidden=true;return;} const value=field.value || '',all=refs(value),addr=actual(main);
    const key=[addr,value,st.returnTo??''].join('\u0000');if(st.last===key)return;st.last=key;
    st.d.hidden=!all.length&&!st.returnTo;if(st.d.hidden){st.d.open=false;return;}
    st.badge.textContent=String(all.length);st.line.textContent=value.startsWith('=')?value:'Ячейка '+addr;
    st.list.replaceChildren(...all.map(name=>{const b=make('button','',name);b.type='button';b.dataset.q5Reference=name;b.title='Перейти к '+name;return b;}));
    st.back.hidden=!st.returnTo;st.back.textContent=st.returnTo?'Вернуться к '+st.returnTo:'';
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;sync();});}
  function init() {
    const app=document.getElementById('app');if(!app)return;
    new MutationObserver(schedule).observe(app,{childList:true});
    for(const ev of ['click','input','change','keyup','pointerup','focusin','focusout'])app.addEventListener(ev,e=>{
      if(e.target.closest?.('main.sheet-page'))schedule();
      if(ev==='click'&&!e.composedPath().some(node=>node.classList?.contains('q5-formula-lens'))){const open=app.querySelector('.q5-formula-lens[open]');if(open)open.open=false;}
    },{passive:true});
    schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
