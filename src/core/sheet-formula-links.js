/** Read-only navigation for direct arithmetic references in the active sheet.
 * Never writes a document, clipboard, or preferences. The existing address box
 * is the single authority on allowed destinations (including hidden cells). */
import {parseCell} from './formulas.js';
import {LIMITS} from './workbook.js';

export function simpleSheetFormulaLinks(value) {
  if(typeof value!=='string'||value.length>10000||!value.startsWith('='))return [];
  const tokens=/\s+|\$?[A-Za-z]{1,3}\$?[1-9]\d{0,6}|(?:\d+(?:\.\d+)?|\.\d+)(?:[Ee][+-]?\d+)?|[()+*/-]/y;
  const found=new Set();let pos=1,n=0,depth=0,needOperand=true;
  while(pos<value.length){
    tokens.lastIndex=pos;const match=tokens.exec(value);if(!match)return [];
    const token=match[0];pos=tokens.lastIndex;
    if(/^\s/.test(token))continue;
    if(++n>2000)return [];
    if(token==='('){if(!needOperand||++depth>80)return [];continue;}
    if(token===')'){if(needOperand||!depth)return [];depth--;continue;}
    if(/^[+*/-]$/.test(token)){if(needOperand&&token!=='+'&&token!=='-')return [];needOperand=true;continue;}
    if(!needOperand)return [];
    needOperand=false;
    if(/^[A-Za-z$]/.test(token)){
      const address=token.replace(/\$/g,'').toUpperCase(),cell=parseCell(address);
      if(!cell||cell.row>=LIMITS.rows||cell.col>=LIMITS.columns)return [];
      found.add(address);
    }
  }
  return !needOperand&&!depth?[...found]:[];
}

export function installSheetFormulaLinks(app) {
  if(!app?.ownerDocument||app.dataset.sheetLinksInstalled==='true')return;
  const doc=app.ownerDocument,win=doc.defaultView;
  // Archived experimental builds retain their original presentation.
  if(doc.documentElement.hasAttribute('data-qo-art-direction'))return;
  app.dataset.sheetLinksInstalled='true';
  const states=new WeakMap();let frame=0;
  const el=(tag,cls,label)=>{const e=doc.createElement(tag);e.className=cls;if(label)e.textContent=label;return e;};
  function address(main){return (main.querySelector('#name-box')?.value||'').trim().toUpperCase();}
  function editing(main){return ['formula-input','name-box'].includes(doc.activeElement?.id)||!!main.querySelector('.cell-editor');}
  function jump(main,to){
    const box=main.querySelector('#name-box');if(!box||editing(main)||!main.isConnected)return false;
    const before=box.value;box.focus({preventScroll:true});box.value=to;
    box.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
    if(doc.activeElement===box){box.value=before;box.blur();return false;}
    return true;
  }
  function mount(main,bar) {
    const d=el('details','qo-formula-links'),summary=el('summary','qo-links-toggle');
    d.setAttribute('aria-label','Связи формулы');
    summary.title='Показать ячейки из арифметической формулы';
    const badge=el('span','qo-links-count');summary.append(doc.createTextNode('Связи '),badge);
    const panel=el('div','qo-links-panel'),line=el('code','qo-links-expression'),list=el('div','qo-links-addresses'),back=el('button','qo-links-back');
    back.type='button';panel.append(el('strong','','Связи формулы'),line,list,back);d.append(summary,panel);bar.append(d);
    const st={d,summary,badge,line,list,back,returnTo:'',key:null};states.set(bar,st);
    list.addEventListener('click',e=>{const b=e.target.closest('button[data-sheet-reference]');if(!b)return;
      const from=address(main);if(jump(main,b.dataset.sheetReference))st.returnTo=from===address(main)?'':from;
      sync();if(!st.d.hidden)st.summary.focus({preventScroll:true});});
    back.addEventListener('click',()=>{if(st.returnTo&&jump(main,st.returnTo))st.returnTo='';sync();if(!st.d.hidden)st.summary.focus({preventScroll:true});});
    // Native details and buttons handle Enter/Space/Tab; keep grid shortcuts
    // (especially Delete, Ctrl+X and typing) off the active cell while in the panel.
    d.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();d.open=false;summary.focus({preventScroll:true});}});
    return st;
  }
  function sync(){
    const main=app.querySelector('main.sheet-page'),bar=main?.querySelector('.formula-line'),field=bar?.querySelector('#formula-input');
    if(!field)return;
    const st=states.get(bar)||mount(main,bar);
    if(editing(main)){st.key=null;st.d.open=false;st.d.hidden=true;return;}
    const addr=address(main),value=field.value,key=[addr,value,st.returnTo].join('\0');
    if(st.key===key)return;st.key=key;
    if(!/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(addr)){st.d.open=false;st.d.hidden=true;return;}
    const links=simpleSheetFormulaLinks(value);
    st.d.hidden=!links.length&&!st.returnTo;if(st.d.hidden){st.d.open=false;return;}
    st.badge.textContent=String(links.length);st.line.textContent=value.startsWith('=')?value:'Ячейка '+addr;
    st.list.replaceChildren(...links.map(ref=>{const b=el('button','',ref);b.type='button';b.dataset.sheetReference=ref;b.title='Перейти к '+ref;return b;}));
    st.back.hidden=!st.returnTo;st.back.textContent=st.returnTo?'Вернуться к '+st.returnTo:'';
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;sync();});}
  // The Office shell swaps its top-level children when changing sheet/workbook.
  // A new toolbar gets new navigation state. No observation of grid painting.
  new win.MutationObserver(schedule).observe(app,{childList:true});
  for(const name of ['click','input','change','keyup','pointerup','focusin','focusout'])app.addEventListener(name,e=>{
    if(e.target.closest?.('main.sheet-page'))schedule();
    if(name==='click'&&!e.composedPath().some(node=>node.classList?.contains('qo-formula-links'))){
      const open=app.querySelector('.qo-formula-links[open]');if(open)open.open=false;
    }
  },{passive:true});
  schedule();
}