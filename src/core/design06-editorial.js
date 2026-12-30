/* Scientific Editorial: real Studio entry on the cover and a working index opposite.
 * The engraved surface is ruled twice; the two straight-line families lie on x²+y²−z²=1.
 * Cover illustration is geometry, not an external asset or a sample user document. */
function d06EdPlate(){
 const turn=2*Math.PI, R=v=>v.toFixed(2);
 const face=(x,y,z)=>{const a=.08, b=-.18, h=x*62, v=(.34*y-.96*z)*67;return [150+h*Math.cos(b)-v*Math.sin(b),96+h*Math.sin(b)+v*Math.cos(b)+a*y];};
 const point=(theta,t,sign)=>{const x=Math.cos(theta)-sign*t*Math.sin(theta),y=Math.sin(theta)+sign*t*Math.cos(theta);return face(x,y,t);};
 const coords=p=>p.map(R).join(' ');
 const band=(t,start=0,end=turn)=>{const radius=Math.sqrt(1+t*t);let d='';for(let i=0;i<=72;i++){const u=start+(end-start)*i/72;d+=(i?'L':'M')+coords(face(radius*Math.cos(u),radius*Math.sin(u),t));}return d;};
 let mesh='',rings='';for(const sign of [-1,1]) for(let i=0;i<38;i++){const u=i*turn/38;const op=.24+.50*(.5+.5*Math.sin(u));mesh+='<path stroke-opacity="'+R(op)+'" stroke-width="'+(sign<0?'.68':'.90')+'" d="M'+coords(point(u,-1,sign))+'L'+coords(point(u,1,sign))+'"/>';}
 for(const t of [-1,-.75,-.5,-.25,0,.25,.5,.75,1])rings+='<path stroke-opacity="'+(Math.abs(t)===1?'.94':'.32')+'" stroke-width="'+(Math.abs(t)===1?'1.36':'.56')+'" d="'+band(t)+'"/>';
 return '<svg class="d06-ed-engraving" viewBox="0 0 310 192" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><g class="d06-ed-construct" stroke="currentColor" stroke-width=".58"><path d="M18 146h35m-18-8v16M255 32h35m-17-8v16M20 171h55m200-146h22M124 2l53 188" stroke-dasharray="2.6 3.2" opacity=".58"/><path d="M18 131v38h37M292 22v38m-38-38h38" opacity=".6"/></g><g stroke="currentColor">'+mesh+rings+'</g></svg>';
}
export function design06EditorialMarkup(ctx){
 const tmpl=source=>{const t=document.createElement('template');t.innerHTML=source||'';return t.content;};
 const edu=tmpl(ctx.education), studio=edu.querySelector('button[data-target="studio"]');if(studio)studio.remove();
 const editors=tmpl(ctx.editors);
 for(const entry of editors.querySelectorAll('.launcher-editor')){
  const actions=[...entry.querySelectorAll('.launcher-insets button,.launcher-template-actions button')];
  if(!actions.length)continue;
  const more=document.createElement('details');more.className='d06-ed-options';
  const trigger=document.createElement('summary');trigger.textContent='Действия';trigger.setAttribute('aria-label','Действия: '+(entry.getAttribute('aria-label')||'редактор'));
  const commands=document.createElement('div');commands.className='d06-ed-commands';commands.append(...actions);more.append(trigger,commands);
  entry.querySelectorAll('.launcher-insets,.launcher-template-actions').forEach(el=>el.remove());entry.append(more);
 }
 const serialize=fragment=>{const t=document.createElement('div');t.append(fragment);return t.innerHTML;};
 if(studio){
  studio.className='d06-ed-enter';studio.removeAttribute('title');studio.setAttribute('aria-label','Открыть Студию материалов');
  studio.innerHTML='Открыть студию <span aria-hidden="true">↗</span>';
 }
 const head=(no,title)=>'<h2 class="d06-ed-h"><span aria-hidden="true">'+no+'</span>'+title+'</h2>';
 return '<main class="home-main office-launcher d06-home d06-editorial" data-d06-initial-limit="4" aria-label="Рабочий атлас Quantum Office"><div class="d06-ed-spread">'
 +'<header class="d06-ed-mast"><div class="d06-ed-imprint"><i aria-hidden="true"></i>Quantum Office <span>/</span> Мастерская преподавателя</div><h1>Рабочий <em>атлас</em></h1></header>'
 +'<div class="d06-ed-grid"><div class="d06-ed-left"><section class="d06-ed-cover" aria-label="Студия материалов"><div class="d06-ed-cover-label"><i aria-hidden="true"></i> Образовательная редакция</div><div class="d06-ed-cover-copy"><h2>Студия<br><em>материалов</em></h2><p>Лекции, сценарии и публикации</p>'+(studio?studio.outerHTML:'')+'</div><figure class="d06-ed-figure">'+d06EdPlate()+'<figcaption><span>Фиг. 01</span> Однополостный гиперболоид</figcaption></figure></section>'
 +'<div class="d06-ed-indices"><section>'+head('I','Офисные редакторы')+'<div class="d06-ed-editors">'+serialize(editors)+'</div></section><section>'+head('II','Для занятий')+'<div class="d06-ed-edu">'+serialize(edu)+'</div></section></div>'
 +'<footer class="d06-ed-colophon"><section><h3>Коллекция шаблонов</h3>'+(ctx.templates||'')+'</section><section><h3>Резервная копия</h3>'+(ctx.backup||'')+'</section>'+(ctx.reset||'')+'</footer></div>'
 +'<aside class="d06-ed-journal" aria-label="Библиотека и рабочие проекты">'+head('III','Рабочий журнал')+'<div class="d06-ed-resume">'+(ctx.resume||'')+'</div>'+(ctx.documents||'')+'<section class="d06-ed-file-actions"><h3>Открыть с диска</h3>'+(ctx.open||'')+'</section><section class="d06-ed-project">'+head('IV','Проекты преподавателя')+(ctx.projects||'')+'</section></aside></div></div></main>';
}