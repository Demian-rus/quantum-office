/* SD01.1 demonstration control, included only by the explicit DEMO build flag.
 * Each catalog size has its own persistent namespace; never clear or replace
 * either catalog on a switch. User edits/deletions survive returning to it. */
function sd011Hint(){
 const toggle=document.createElement('button');toggle.type='button';toggle.id='sd011-demo-toggle';toggle.dataset.qoCommand='command';
 toggle.textContent=qoSd011Stress?'Демо: 5 записей':'Демо: 105 записей';
 toggle.title='Переключить независимый тестовый каталог, не удаляя материалы';
 toggle.setAttribute('aria-label',toggle.title+' — '+toggle.textContent);toggle.hidden=true;
 const style=document.createElement('style');style.textContent='#sd011-demo-toggle{position:fixed;left:12px;bottom:12px;z-index:90;min-height:32px;padding:6px 12px;border:1px solid var(--qo-accent,#116c60);background:var(--qo-surface,#fff);color:var(--qo-accent,#116c60);box-shadow:0 2px 6px #0001;border-radius:4px} #sd011-demo-toggle[hidden]{display:none}';
 document.head.append(style);document.body.append(toggle);
 const update=()=>{toggle.hidden=page!=='studio'||materialSession.screen!=='catalog'||!materialRoot()?.querySelector('.ms-directory-main');toggle.disabled=Boolean(materialSession.busy||materialSession.pending||materialSession.dirty)};
 new MutationObserver(update).observe(app,{childList:true,subtree:true});update();
 toggle.onclick=()=>{if(toggle.disabled||materialSession.busy||materialSession.pending||materialSession.dirty)return;location.hash=qoSd011Stress?'sd011-5':'sd011-105';location.reload()};
}
