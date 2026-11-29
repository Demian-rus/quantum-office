// Classification is shared by QWORK, QWBANK and both catalogue adapters.
const QW_TAG_COUNT=32,QW_TAG_LENGTH=64;
function qwTagKey(value){return value.trim().replace(/\s+/gu,' ').toLowerCase();}
function qwTags(values){
 if(!Array.isArray(values))throw Error('Теги должны быть массивом строк');
 const tags=new Map();
 for(const raw of values){
  if(typeof raw!=='string')throw Error('Название тега должно быть строкой');
  const tag=raw.trim().replace(/\s+/gu,' ');
  if(tag.length>QW_TAG_LENGTH)throw Error('Название тега длиннее 64 символов');
  if(tag&&!tags.has(qwTagKey(tag)))tags.set(qwTagKey(tag),tag);
 }
 if(tags.size>QW_TAG_COUNT)throw Error('У задания может быть до 32 тегов');
 return [...tags.values()];
}
function qwGradeList(value){
 const text=String(value??'').trim();
 if(!text)return [];
 const list=text.split(',').map(v=>v.trim());
 if(!list.every(v=>/^(?:[1-9]|10|11)$/.test(v)))return [text]; // historical free-text grade
 return [...new Set(list)].sort((a,b)=>Number(a)-Number(b));
}
function qwClassified(record,filters){
 if(filters.olympiad==='yes'&&!record.task.olympiad||filters.olympiad==='no'&&record.task.olympiad)return false;
 if(filters.grade&&filters.grade!=='all'&&!qwGradeList(record.grade).includes(String(filters.grade)))return false;
 const wanted=filters.tags;
 if(!wanted?.length)return true;
 const keys=new Set((record.task.tags||[]).map(qwTagKey));
 const matches=tag=>keys.has(qwTagKey(tag));
 return filters.tagMode==='any'?wanted.some(matches):wanted.every(matches);
}
function qwClassChange(record,mode,values){
 const task={...record.task},next={...record,task};
 if(mode==='grades'){
  if(!Array.isArray(values)||!values.every(v=>Number.isInteger(v)&&v>=1&&v<=11))throw Error('Допустимы классы с 1 по 11');
  next.grade=task.grade=qwGradeList(values.join(',')).join(',');
 }else if(mode==='olympiad')task.olympiad=true;
 else{
  const tags=qwTags(values);
  if(!tags.length||!['add','remove'].includes(mode))throw Error('Выберите операцию и введите теги');
  const keys=new Set(tags.map(qwTagKey)),old=task.tags||[];
  const updated=mode==='add'?qwTags([...old,...tags]):old.filter(tag=>!keys.has(qwTagKey(tag)));
  if(updated.length)task.tags=updated;else delete task.tags;
 }
 return next;
}
// Old verified archives retain original tag spelling, whitespace and order on restore.
function qwComparableTask(task){
 const copy={...task};if(typeof copy.grade==='string')copy.grade=qwGradeList(copy.grade).join(',');if(copy.tags){const tags=qwTags(copy.tags);if(tags.length)copy.tags=tags;else delete copy.tags;}
 return copy;
}
export {qwTagKey,qwTags,qwGradeList,qwClassified,qwClassChange,qwComparableTask};
