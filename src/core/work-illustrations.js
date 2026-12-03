/* Supplementary task figures use the same validated models as the primary figure. */
function qwGalleryInk(item,print=false){
 if(item.kind==='graph')return qwGraphSVG(item.model,false,{publishing:true,...(print?{axisFont:21,titleFont:22}:{})});
 if(item.kind==='diagram')return qwDiagramSVG(item.model);
 return '<img alt="Иллюстрация задания" src="'+qwEsc(item.data)+'">';
}
function qwGalleryItem(item,index){
 const label=[item.numbered?'Рис. '+(index+1):'',item.caption].filter(Boolean).join('. ');
 return '<div class="qw-gallery-item" data-layout="'+item.layout+'" data-align="'+item.align+'" style="--fig-width:'+item.width+'%"><div class="qw-gallery-ink">'+qwGalleryInk(item,true)+'</div>'+(label?'<div class="qw-gallery-caption">'+qwEsc(label)+'</div>':'')+'</div>';
}
function qwIllustratedField(task,key,html){
 const part=key==='prompt'?'prompt':key==='comment'?'solution':'';
 const items=task.illustrations?.filter(a=>a.part===part);if(!items?.length)return html;
 let floats='',below='',row='';
 const flush=()=>{if(row){below+='<div class="qw-gallery-row">'+row+'</div>';row='';}};
 items.forEach((a,i)=>{const fig=qwGalleryItem(a,i);
  if(a.layout==='row'){row+=fig;return;}flush();
  if(['left','right'].includes(a.layout))floats+=fig;else below+=fig;
 });flush();return floats+html+below;
}
function qwBindIllustrations(host,task,changed,openScience,onError){
 let selected=0;
 const options=(pairs,key)=>qwOptions(pairs,key);
 const button=(key,title)=>'<button type="button" data-ill-action="'+key+'">'+title+'</button>';
 function render(){
  const items=task.illustrations||[];selected=Math.max(0,Math.min(selected,items.length-1));const a=items[selected];
  host.innerHTML='<summary>Иллюстрации'+(items.length?' · '+items.length:'')+'</summary><div class="qw-ill-tools">'+
   button('graph','+ График')+button('diagram','+ Схема')+button('image','+ Изображение')+(task.figure!=='none'?button('primary','Включить основной рисунок в список'):'')+'</div>'+
   '<input type="file" accept="image/png,image/jpeg,image/webp" data-ill-file hidden>'+
   (a?'<label>Рисунок<select data-ill-index>'+options(items.map((o,i)=>[i,(i+1)+'. '+(o.caption||({graph:'График',diagram:'Схема',image:'Изображение'}[o.kind]))]),selected)+'</select></label>'+
    '<div class="qw-ill-preview">'+qwGalleryInk(a)+'</div><div class="qw-ill-tools">'+button('edit','Редактировать')+button('copy','Копия')+button('up','Выше')+button('down','Ниже')+button('delete','Удалить')+'</div>'+
    '<div class="qw-ill-settings">'+[['part','Часть',[['prompt','Условие'],['solution','Решение'],['matching','Соответствие']]],['layout','Размещение',[['below','Отдельной строкой'],['row','В общей строке'],['left','Слева от текста'],['right','Справа от текста']]],['align','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа']]]].map(([k,t,values])=>'<label>'+t+'<select data-ill-field="'+k+'">'+options(values,a[k])+'</select></label>').join('')+
    '<label>Ширина, %<input type="number" min="10" max="100" data-ill-field="width" value="'+a.width+'"></label><label>Подпись<input maxlength="300" data-ill-field="caption" value="'+qwEsc(a.caption)+'"></label><label><input type="checkbox" data-ill-field="numbered" '+(a.numbered?'checked':'')+'> Номер рисунка</label></div>':'');
 }
 const finish=()=>{changed();render();};
 function insert(item){const items=task.illustrations||[];if(items.length>=32)throw Error('До 32 иллюстраций');
  task.illustrations=[...items,item];selected=items.length;finish();}
 function newItem(kind){return {id:qwId(),kind,part:'prompt',layout:'below',align:'center',width:46,caption:'',numbered:false};}
 let fileTarget=null;
 host.onclick=e=>{
  const op=e.target.closest('[data-ill-action]')?.dataset.illAction;if(!op)return;
  const items=task.illustrations||[],a=items[selected];
  try{
   if(op==='primary'){const kind=task.figure,entry=newItem(kind);if(items.length>=32)throw Error('До 32 иллюстраций');if(kind==='image')entry.data=task.image;else entry.model=structuredClone(task[kind]);entry.layout=['left','right'].includes(task.position)?task.position:'below';entry.width=task.publishing?.figure?.width||46;task.figure='none';insert(entry);return;}
   if(op==='image'||op==='edit'&&a.kind==='image'){fileTarget=op==='edit'?a.id:null;host.querySelector('[data-ill-file]').click();return;}
   if(op==='graph'||op==='diagram'||op==='edit'){const editing=op==='edit',kind=editing?a.kind:op,item=editing?a:newItem(kind);
    openScience(kind,editing?a.model:kind==='graph'?qwGraphDefault():[],model=>{item.model=model;if(editing)finish();else insert(item);});return;}
   if(op==='copy'){insert({...structuredClone(a),id:qwId()});return;}
   if(op==='delete'){if(task.matching&&[...task.matching.left,...task.matching.right].some(row=>row.figure===a.id))throw Error('Сначала снимите ссылку в списке соответствий');items.splice(selected,1);if(!items.length)delete task.illustrations;}
   if(op==='up'||op==='down'){const dest=selected+(op==='up'?-1:1);if(dest<0||dest>=items.length)return;items.splice(dest,0,items.splice(selected,1)[0]);selected=dest;}
   finish();
  }catch(err){onError(err.message);}
 };
 host.onchange=async e=>{
  const el=e.target,a=task.illustrations?.[selected];
  try{
   if(el.hasAttribute('data-ill-file')){const file=el.files[0];if(!file)return;if(file.size>4000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('PNG/JPEG/WebP, до 4 МБ');
    const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Ошибка чтения изображения'));r.readAsDataURL(file);});await qwImage(data);
    if(!host.isConnected)return;if(fileTarget){const target=task.illustrations.find(o=>o.id===fileTarget);if(target){target.data=data;finish();}}else insert({...newItem('image'),data});return;}
   if(el.hasAttribute('data-ill-index')){selected=Number(el.value);render();return;}
   const k=el.dataset.illField;if(!k)return;
   if(k==='width'&&!el.checkValidity()){el.reportValidity();return;}
   a[k]=el.type==='checkbox'?el.checked:k==='width'?Number(el.value):el.value;finish();
  }catch(err){onError(err.message);}
 };render();
}
