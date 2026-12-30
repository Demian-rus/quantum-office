// Only navigation metadata is portable between sessions of this profile.
const QO_EDUCATION_SESSION='quantum-office.education-session.v1';
const qoEducationAreas=['bank','work','studio','illustrations'];
let qoEducationView={},qoEducationTimer=0;
const qoViewOffset=n=>Number.isFinite(n)?Math.max(0,n):0;
const qoViewId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
function qoReadEducationView(){
 try{
  const value=JSON.parse(localStorage.getItem(QO_EDUCATION_SESSION));
  if(value?.version!==1)return;
  qoEducationView={version:1,area:qoEducationAreas.includes(value.area)?value.area:null};
  if(value.bank&&typeof value.bank==='object'){
   const bank={};
   for(const k of ['search','subject','grade','exam','topic','subtopic','year','examYear','part','slot','difficulty','type','origin','olympiad','tagMode','__scope','__sort','__view']){
    if(typeof value.bank[k]==='string')bank[k]=value.bank[k].slice(0,512);
   }
   for(const k of ['__offset','__scroll','__navScroll','__previewTop','__zoom'])bank[k]=qoViewOffset(value.bank[k]);
   bank.__fit=['page','width'].includes(value.bank.__fit)?value.bank.__fit:'';
   bank.__advanced=value.bank.__advanced===true;
   bank.tags=Array.isArray(value.bank.tags)?value.bank.tags.filter(t=>typeof t==='string').slice(0,32):[];
   bank.__selected=Array.isArray(value.bank.__selected)?value.bank.__selected.filter(id=>typeof id==='string'&&id.length<=100).slice(0,20000):[];
   qoEducationView.bank=qwBankViewState=bank;
  }
  if(value.work?.id===qwDoc.id){
   qoEducationView.work=value.work;
   if(qwDoc.tasks.some(t=>t.id===value.work.task))qwSelected=value.work.task;
   if(Number.isFinite(value.work.zoom?.percent))qwWorkZoom={percent:Math.min(200,Math.max(50,value.work.zoom.percent)),fit:['width','page'].includes(value.work.zoom.fit)?value.work.zoom.fit:''};
  }else if(qoEducationView.area==='work')qoEducationView.area='bank';
  if(value.studio&&typeof value.studio==='object')qoEducationView.studio=value.studio;
  if(value.illustrations&&typeof value.illustrations==='object'){
   const v=value.illustrations;
   Object.assign(qoIllustrationView,{query:typeof v.query==='string'?v.query.slice(0,512):'',kind:['graph','diagram'].includes(v.kind)?v.kind:'',
    focus:typeof v.focus==='string'&&/^il-[a-f0-9]{64}$/.test(v.focus)?v.focus:'',favorites:v.favorites===true,top:qoViewOffset(v.top),size:qoIllustrationSize(v.size),selected:Array.isArray(v.selected)?v.selected.filter(id=>typeof id==='string'&&/^il-[a-f0-9]{64}$/.test(id)).slice(0,32):[]});
  }
 }catch{/* An unreadable preference must not block opening documents. */}
}
function qoRememberEducationView(){
 clearTimeout(qoEducationTimer);
 if(!qoEducationAreas.includes(page)&&!qoEducationView.version)return;
 const state=qoEducationView;state.version=1;state.area=qoEducationAreas.includes(page)?page:null;
 if(page==='bank'){
  qwRememberBankView();state.bank=qwBankViewState;
 }else if(page==='work'){
  const scroll=document.querySelector('#qw-task-editor .qw-edit-scroll'),preview=document.querySelector('.qw-print-preview-dialog');
  state.work={id:qwDoc.id,task:qwSelected,zoom:{...qwWorkZoom},top:scroll?.scrollTop||0,
   tab:document.querySelector('#qw-task-editor [data-bank-tab][aria-selected=true]')?.dataset.bankTab,
   list:document.querySelector('#qo-work-root .qw-left')?.scrollTop||0};
  if(state.work.tab&&state.work.tab!=='prompt')state.work.tab='prompt';
  if(preview?.qwView){const v=preview.qwView();if(v.output==='tasks'&&!preview.querySelector('[data-publication-mode=teacher][aria-pressed=true]'))state.work.preview={output:'tasks',top:v.top,fit:v.fit,percent:v.percent};}
 }else if(page==='illustrations'){
  state.illustrations=structuredClone(qoIllustrationView);
 }else if(page==='studio'&&materialSession.ready){
  const s=materialSession,position=materialPosition()||materialPositions.get(s.doc?.id);
  state.studio={id:s.doc?.id,screen:s.screen,query:s.query,filter:s.filter,sort:s.sort,globalSearch:s.globalSearch,
   collection:s.collection,folder:s.folder,top:s.catalogTop};
  if(position)state.studio.position={docId:position.docId,top:position.top,active:position.active,
   candidates:position.candidates.slice(0,5).map(({id,header,y})=>({id,header,y}))};
 }
 try{
  const json=JSON.stringify(state);
  if(json!==localStorage.getItem(QO_EDUCATION_SESSION))localStorage.setItem(QO_EDUCATION_SESSION,json);
 }catch(error){console.warn('Рабочее место не сохранено:',error);}
}
function qoScheduleEducationView(){
 if(!qoEducationAreas.includes(page))return;
 clearTimeout(qoEducationTimer);qoEducationTimer=setTimeout(qoRememberEducationView,350);
}
function qoRestoreWorkView(){
 const work=qoEducationView.work;
 if(!work||work.id!==qwDoc.id)return;
 const editor=document.querySelector('#qw-task-editor');
 for(const button of editor?.querySelectorAll('[data-bank-tab]')||[])if(button.dataset.bankTab==='prompt'&&work.tab)button.click();
 const scroll=editor?.querySelector('.qw-edit-scroll'),list=document.querySelector('#qo-work-root .qw-left');
 if(scroll)scroll.scrollTop=qoViewOffset(work.top);
 if(list)list.scrollTop=qoViewOffset(work.list);
 if(work.preview?.output==='tasks'&&qwDoc.tasks.length)void qwPreview('tasks',{output:'tasks',fit:work.preview.fit,percent:work.preview.percent,top:qoViewOffset(work.preview.top)});
}
async function qoRestoreStudioView(){
 const view=qoEducationView.studio,s=materialSession;
 if(!view)return;
 s.query=typeof view.query==='string'?view.query.slice(0,512):'';
 s.filter=Object.hasOwn(MATERIAL_TYPES,view.filter)?view.filter:'';
 s.sort=['recent','created','old','title'].includes(view.sort)?view.sort:'recent';
 s.globalSearch=view.globalSearch===true;s.catalogTop=qoViewOffset(view.top);
 s.folder=s.directory.data.folders.some(f=>f.id===view.folder)?view.folder:null;
 s.collection=s.folder?'folder':['all','root','favorites','recent'].includes(view.collection)?view.collection:'all';
 if(!qoViewId(view.id)||!s.rows.some(row=>row.id===view.id))return;
 const pos=view.position;
 if(pos?.docId===view.id&&Array.isArray(pos.candidates)){
  materialPositions.set(view.id,{docId:view.id,top:qoViewOffset(pos.top),active:qoViewId(pos.active)?pos.active:null,
   candidates:pos.candidates.slice(0,5).filter(c=>c&&qoViewId(c.id)&&Number.isFinite(c.y))});
 }
 if(view.screen==='editor'){
  try{await materialOpen(view.id);s.screen='editor';}
  catch(error){s.screen='catalog';s.error='Не удалось открыть прежний материал. '+error.message;}
 }
}
function qoResetEducationView(){
 // This command is on the launcher so no document or child transaction is active.
 if(!confirm('Сбросить положение, выбор и фильтры учебных инструментов? Задания, материалы и документы сохранятся.'))return;
 clearTimeout(qoEducationTimer);
 try{localStorage.removeItem(QO_EDUCATION_SESSION);}catch(error){status(error.message,true);return;}
 qoEducationView={};qwBankViewState={};qwBankWorkReturn=null;qwSelected=qwDoc.tasks[0]?.id||'';qwWorkZoom={percent:100,fit:''};
 Object.assign(qoIllustrationView,{query:'',kind:'',favorites:false,focus:'',top:0,size:QO_IL_THUMB_DEFAULT,selected:[]});
 materialPositions.clear();Object.assign(materialSession,{screen:'catalog',query:'',filter:'',sort:'recent',catalogTop:0,collection:'all',folder:null,globalSearch:false});
 render();status('Рабочее место сброшено. Материалы и задания сохранены.');
}
