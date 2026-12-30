/* Bank Ink and Studio share the same validated vector models and illustration store.
   Insertion copies a model, never a link into an editable bank record. */
const INK02_ATLAS_SHORTCUTS=Object.freeze({
 'unit-circle':'trig-circle','vector-components':'vector-projections','parabola-vertex':'sw03-01-parabola',
 slope:'sw03-12-slope03',block:'sw03-15-block03',spring:'legacy-hooke',lens:'sw03-16-lens03'
});
function ink02AtlasPreset(key){const id=INK02_ATLAS_SHORTCUTS[key];if(!Object.hasOwn(INK02_ATLAS_SHORTCUTS,key)||!id)throw Error('Неизвестный образец Ink');return qoScientificLibrary04Material(id);}
function ink02AtlasPreview(key){return qoSci04SVG(ink02AtlasPreset(key)).xml;}
async function ink02AtlasStage(key){const item=qoSci04Item(ink02AtlasPreset(key));if(!item)throw Error('Образец не содержит редактируемой модели');return [await inkStageVector(item.kind,structuredClone(item.model))];}
// The picker edits a copy. Both manuscript hosts use the same validated staging path,
// but the receiving frame must still belong to the same live document at resolution.
async function inkPickAtlasForSheet(session,insertLabel,live=()=>session?.isConnected){
 if(!live())return [];
 const docs=await qoScientificLibrary04Open({pick:true,limit:1,session,insertLabel});
 if(!docs?.length||!live())return [];
 const item=qoIllustrationItem(docs[0]),entry=await inkStageVector(item.kind,structuredClone(item.model));
 return live()?[entry]:[];
}
async function qwBankInkScience(type,prior,modeHost,accept){
 if(!modeHost?.isConnected)return [];
 if(typeof type==='string'&&type.startsWith('preset:'))return ink02AtlasStage(type.slice(7));
 if(type==='atlas')return inkPickAtlasForSheet(modeHost,'Вставить в решение');
 if(type==='library'){
  const docs=await qoIllustrationPick(1,{refreshOnOpen:false});
  if(!docs?.length||!modeHost.isConnected)return [];
  const item=qoIllustrationItem(docs[0]);
  return [await inkStageVector(item.kind,structuredClone(item.model))];
 }
 if(type==='save-template'){
  if(!['graph','diagram'].includes(prior?.kind)||!prior?.title?.trim())throw Error('Введите название шаблона');
  const doc=qoIllustrationDocument(prior.kind,structuredClone(prior.model),{title:prior.title,source:'manual',tags:['Научный шаблон']});
  // Insert only. An existing modified model, original ID or tombstone is never overwritten.
  const count=await qoIllustrationCaptureDocuments([doc]);
  return {added:count===1};
 }
 const options=type==='guided-editor'?prior:null;
 if(options){type=options.tool;prior=options.previous||null;}
 const route=type,quick=type==='graph-quick';
 if(quick)type='graph';
 if(['circle','triangle','physics','stereo'].includes(type))type='diagram';
 if(!['graph','diagram','geometry'].includes(type))return [];
 const kind=type==='graph'?'graph':'diagram',value=prior??(kind==='graph'?{...materialScienceDefault(type),xmin:-5,xmax:5,ymin:-5,ymax:5,coordinateMode:'math',xlabel:'x',ylabel:'y'}:materialScienceDefault(type));
 let seed=value;
 if(!prior&&route==='physics')seed=qwScientificConstruction('flight04');
 if(!prior&&route==='stereo')seed=[{kind:'solidCube',...qwSolidFrame(260,157,212),label:'',solid:{...qwSolidDefaults('solidCube'),azimuth:115,elevation:29}}];
 const chosen=await new Promise(resolve=>{
  qwVisualEditor(kind,{[kind]:structuredClone(seed)},async(_,model,context)=>{
   if(!modeHost.isConnected)throw Error('Исходное решение закрыто. Изменения не применены.');
   const entries=[await inkStageVector(kind,model)];
   if(accept){await accept(entries,context);return ()=>resolve(null);}
   return ()=>resolve(entries);
  },()=>resolve(null),null,modeHost);
  const d=modeHost.querySelector('dialog.qw-visual-dialog');
  if(d&&['circle','triangle'].includes(route))d.querySelector('[data-q3-tool="'+(route==='circle'?'circleRadius':'triangle3')+'"]')?.click();

  if(d&&options?.observe){
   const guide=document.createElement('details');guide.className='sci-lesson-guide';
   const summary=document.createElement('summary');summary.textContent='Подсказка урока';summary.title='Показать или скрыть текущий шаг урока';
   const note=document.createElement('p');note.setAttribute('role','status');note.setAttribute('aria-live','polite');note.dataset.scienceCoach='';
   guide.append(summary,note);const head=d.querySelector('header');head?.insertBefore(guide,head.querySelector('.qw-dock-controls')||head.lastElementChild);
   const report=(value,event)=>{if(options.tool==='stereo'&&Array.isArray(value)){const o=value.find(x=>x.kind==='solidCube'&&x.solid?.section);event={...event,selectedCube:!!d.querySelector('.qw-selected-settings [data-solid=section]')&&!!d.querySelector('#qw-visual-stage [data-qw-object].qw-visual-selected')&&value[Number(d.querySelector('#qw-visual-stage [data-qw-object].qw-visual-selected')?.dataset.qwObject)]?.kind==='solidCube',...(o?{sectionArea:qs4PolySection(o.kind,o.solid).area}:{})};}
    const msg=options.observe(value,event);if(msg&&msg!==note.textContent)note.textContent=msg;};
   d.qoScienceObserve=m=>report(m);d.addEventListener('qo-science-transport',e=>report(null,e.detail));report(seed);
  }
  if(quick){const panel=modeHost.querySelector('dialog.qw-visual-graph [data-qg-panel]');if(panel){panel.open=true;panel.querySelector('[data-qg-input]')?.focus();}}
 });
 if(!chosen||!modeHost.isConnected)return [];
 return chosen;
}
