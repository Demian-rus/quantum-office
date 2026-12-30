/* TASK120 — shared question bank, curated built-ins plus independent personal questions.
   Does not mutate QDIAG until the teacher explicitly adds a question. */
const QD_BANK_KEY='quantum-office.diagnostic-question-bank.v1';
const QD_BANK_LIMIT=500;
let qdBankOpen=false,qdBankQuery='',qdBankSubject='all',qdBankGrade='all',qdBankType='all',qdBankDifficulty='all',qdBankPage=0;
/* Builder revision state is declared by diagnostics.js to preserve standalone legacy API tests. */

function qdBankSafe(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const prompt=qdText(raw.question?.prompt,1600).trim();
  if(!prompt)return null;
  const normalized=qdNormalize({title:'Банк',sections:[{title:'Тема',questions:[raw.question]}]});
  const question=normalized.sections[0]?.questions[0];
  if(!question)return null;
  const subject=Object.hasOwn(QD_SUBJECTS,raw.subject)?raw.subject:'other';
  const difficulty=['easy','medium','hard'].includes(raw.difficulty)?raw.difficulty:'unknown';
  return {id:qdText(raw.id,65),subject,grade:qdText(raw.grade,18).trim(),
    topic:qdText(raw.topic,120).trim()||'Без темы',difficulty,question};
}
function qdBankRead(){
  try {
    const payload=JSON.parse(localStorage.getItem(QD_BANK_KEY)||'[]');
    return Array.isArray(payload)?payload.slice(0,QD_BANK_LIMIT).map(qdBankSafe).filter(Boolean):[];
  }catch(_){return [];}
}
function qdBankWrite(items){
  try{localStorage.setItem(QD_BANK_KEY,JSON.stringify(items.slice(0,QD_BANK_LIMIT)));return true;}
  catch(_){return false;}
}
function qdBankBuiltins(){
  const result=[],seen=new Set();
  for(const item of QD_PRESETS){
    const preset=qdTemplate(item.id);
    if(!preset)continue;
    for(const section of preset.sections){
      for(const question of section.questions){
        if(!question.prompt.trim())continue;
        const signature=[item.subject,item.grade,qdPromptKey(question.prompt)].join('|');
        if(seen.has(signature))continue;
        seen.add(signature);
        result.push({id:'builtin:'+result.length,source:'built-in',subject:item.subject,grade:item.grade,
          topic:section.title,difficulty:'unknown',question});
      }
    }
  }
  return result;
}
function qdBankItems(){
  return [
    ...qdBankRead().map(x=>({...x,source:'custom'})),
    ...qdBankBuiltins()
  ];
}
function qdBankSignature(q){
  return qdPromptKey(q?.prompt||'');
}
function qdBankSaveQuestion(d,qid,subject,grade,difficulty='unknown'){
  const section=d.sections.find(s=>s.questions.some(q=>q.id===qid));
  const question=section?.questions.find(q=>q.id===qid);
  if(!question?.prompt.trim())return {ok:false,message:'Заполните вопрос перед сохранением в банк'};
  const items=qdBankRead();
  const signature=qdBankSignature(question);
  const existing=items.find(x=>x.subject===subject&&qdBankSignature(x.question)===signature);
  if(existing)return {ok:false,id:existing.id,message:'Такое условие уже есть в личных вопросах. Сохранённая версия не изменена.'};
  if(items.length>=QD_BANK_LIMIT)return {ok:false,message:'Лимит банка — 500 собственных вопросов'};
  const safe=qdBankSafe({id:qdNewId(),subject,grade,topic:section.title,difficulty,question:qdCopyCard(question)});
  if(!safe)return {ok:false,message:'Не удалось подготовить вопрос'};
  if(!qdBankWrite([safe,...items]))return {ok:false,message:'Браузер не смог сохранить банк; экспортируйте работу'};
  return {ok:true,id:safe.id};
}
function qdBankRemove(id){
  const items=qdBankRead();
  if(!items.some(x=>x.id===id))return false;
  return qdBankWrite(items.filter(x=>x.id!==id));
}
function qdBankFiltered(){
  const query=qdPromptKey(qdBankQuery),list=qdBankItems();
  return list.filter(x=>
    (qdBankSubject==='all'||x.subject===qdBankSubject)&&
    (qdBankGrade==='all'||x.grade===qdBankGrade)&&
    (qdBankType==='all'||x.question.type===qdBankType)&&
    (qdBankDifficulty==='all'||x.difficulty===qdBankDifficulty)&&
    (!query||qdPromptKey([x.question.prompt,x.topic,x.question.answer].join(' ')).includes(query))
  );
}
function qdBankAddToDoc(d,entry,targetId=''){
  if(!entry)return {ok:false,message:'Вопрос не найден'};
  if(qdQuestionList(d).length>=QD_LIMITS.questions)
    return {ok:false,message:'Достигнут лимит 240 заданий'};
  const signature=qdBankSignature(entry.question);
  if(qdQuestionList(d).some(q=>qdBankSignature(q)===signature))
    return {ok:false,message:'Вопрос уже есть в текущей диагностике'};
  let section=d.sections.find(s=>s.id===targetId);
  if(!section){
    section=d.sections.find(s=>qdPromptKey(s.title)===qdPromptKey(entry.topic));
    if(!section){
      if(d.sections.length>=QD_LIMITS.sections)return {ok:false,message:'Достигнут лимит 24 разделов'};
      section={id:qdNewId(),title:qdText(entry.topic,120)||'Без темы',questions:[]};
      d.sections.push(section);
    }
  }
  section.questions.push(qdCopyCard(entry.question));
  return {ok:true,section:section.title};
}
function qdShowSavedQuestion(id){
  const item=qdBankRead().find(x=>x.id===id);
  if(!item){status('Личный вопрос не найден',true);return;}
  qdAuthorToolsOpen=true;qdBankOpen=true;qdBankPage=0;qdBankQuery=item.question.prompt.slice(0,120);
  qdBankSubject=item.subject;qdBankGrade=qdBankType=qdBankDifficulty='all';qdRefresh();
  const target=[...document.querySelectorAll('[data-qd-personal-id]')].find(el=>el.dataset.qdPersonalId===id);
  if(target){target.scrollIntoView({block:'center'});target.focus({preventScroll:true});}
}
function qdBankResultsMarkup(){
  const all=qdBankFiltered(),pages=Math.max(1,Math.ceil(all.length/20));
  qdBankPage=Math.max(0,Math.min(qdBankPage,pages-1));
  const segment=all.slice(qdBankPage*20,(qdBankPage+1)*20);
  const d=qdDoc();
  const sectionOptions=d.sections.map(s=>'<option value="'+qdEsc(s.id)+'">'+qdEsc(s.title)+'</option>').join('');
  return '<div class="qd-bank-summary"><strong>'+all.length+' заданий найдено</strong>'+
    '<span>Показаны '+(segment.length?qdBankPage*20+1:0)+'–'+(qdBankPage*20+segment.length)+'</span></div>'+
    '<div class="qd-bank-results">'+(segment.length?segment.map(entry=>{
      const has=qdQuestionList(d).some(q=>qdBankSignature(q)===qdBankSignature(entry.question));
      return '<article class="qd-bank-item"'+(entry.source==='custom'?' data-qd-personal-id="'+qdEsc(entry.id)+'" tabindex="-1"':'')+'><div class="qd-bank-item-main">'+
        '<div class="qd-bank-tags"><span>'+(entry.source==='custom'?'Личный вопрос':'Встроенный')+'</span><span>'+qdEsc(QD_SUBJECTS[entry.subject]||'Другое')+
        '</span>'+(entry.grade?'<span>'+qdEsc(entry.grade)+' класс</span>':'')+'<span>'+qdEsc(entry.topic)+
        '</span><span>'+qdEsc(qdTypeTitle(entry.question.type))+'</span><span>'+qdEsc({easy:'Лёгкая',medium:'Средняя',hard:'Сложная',unknown:'Не размечена'}[entry.difficulty])+'</span></div>'+
        '<p>'+qdEsc(entry.question.prompt)+'</p>'+
        '<details><summary>Ответ преподавателя</summary><p>'+qdEsc(qdReference(entry.question))+'</p></details></div>'+
        '<div class="qd-bank-item-actions"><label>Раздел диагностики<select data-qd-bank-section="'+qdEsc(entry.id)+'">'+
          '<option value="">Тема из банка</option>'+sectionOptions+'</select></label>'+
        '<button type="button" data-qd-action="bank-add" data-bank-id="'+qdEsc(entry.id)+
        '" '+(has?'disabled title="Уже в диагностике"':'')+'>'+(has?'Уже добавлен':'+ В диагностику')+'</button>'+
        (entry.source==='custom'?'<button type="button" data-qo-command="command" data-qd-action="personal-to-work" data-bank-id="'+qdEsc(entry.id)+'">Копию в текущую работу…</button><button type="button" data-qo-command="command" data-qd-action="personal-to-bank" data-bank-id="'+qdEsc(entry.id)+'">Создать задание в Банке…</button>':'')+
        (entry.source==='custom'?'<button type="button" data-qo-command="danger" data-qd-action="bank-remove" data-bank-id="'+qdEsc(entry.id)+'">Удалить из личных вопросов</button>':'')+
        '</div></article>';
    }).join(''):'<p class="qd-hint">Подходящих вопросов нет. Измените фильтры или сохраните вопрос из конструктора.</p>')+'</div>'+
    '<div class="qd-bank-pages"><button type="button" data-qd-action="bank-page-prev" '+(!qdBankPage?'disabled':'')+'>Назад</button>'+
      '<span>Страница '+(qdBankPage+1)+' из '+pages+'</span>'+
      '<button type="button" data-qd-action="bank-page-next" '+(qdBankPage>=pages-1?'disabled':'')+'>Далее</button></div>';
}
function qdBankMarkup(){
  const choices=(items,selected)=>items.map(([key,text])=>
    '<option value="'+qdEsc(key)+'" '+(key===selected?'selected':'')+'>'+qdEsc(text)+'</option>').join('');
  return '<section class="qd-panel qd-bank" id="qd-builder-bank" aria-label="Вопросы диагностики">'+
    '<div class="qd-bank-head"><div><h2>Банк вопросов диагностики</h2>'+
      '<p>Встроенные и личные вопросы. Личная коллекция не создаёт постоянных номеров в Банке заданий.</p></div>'+
      '<button type="button" data-qd-action="bank-toggle" aria-expanded="'+qdBankOpen+'">'+
      (qdBankOpen?'Свернуть вопросы':'Открыть вопросы')+'</button></div>'+
    (qdBankOpen?'<div class="qd-bank-filters"><label>Поиск<input id="qd-bank-search" type="search" maxlength="120" value="'+qdEsc(qdBankQuery)+'" placeholder="Вопрос, тема, ответ"></label>'+
      '<label>Предмет<select id="qd-bank-subject">'+choices([['all','Все предметы'],...Object.entries(QD_SUBJECTS)],qdBankSubject)+'</select></label>'+
      '<label>Класс<select id="qd-bank-grade">'+choices([['all','Все'],...['5–6','7','8','9'].map(x=>[x,x])],qdBankGrade)+'</select></label>'+
      '<label>Тип<select id="qd-bank-type">'+choices([['all','Все типы'],['question','Вопрос'],['practice','Практика'],['single','Один ответ'],['multiple','Несколько'],['numeric','Число']],qdBankType)+'</select></label>'+ 
      '<label>Сложность<select id="qd-bank-difficulty">'+choices([['all','Любая'],['unknown','Не размечена'],['easy','Лёгкая'],['medium','Средняя'],['hard','Сложная']],qdBankDifficulty)+'</select></label>'+
    '</div><div class="qd-bank-portable"><button type="button" data-qd-action="bank-export">Экспорт своих вопросов .qbank</button>'+ 
    '<button type="button" data-qd-action="bank-import">Импорт .qbank</button></div>'+ 
    '<div id="qd-bank-results">'+qdBankResultsMarkup()+'</div>'+
    '<p class="qd-hint">Встроенные задания не изменяются. Личный вопрос сохраняется из его карточки. Копии в работе и Банке заданий независимы. Коллекция на этом устройстве; данные учеников не сохраняются.</p>':'')+'</section>';
}
function qdBankRefresh(){
  const results=document.getElementById('qd-bank-results');
  if(results)results.innerHTML=qdBankResultsMarkup();
}
function qdBankExport(){
  // The browsing fallback can show an empty list after a read failure. An
  // explicit backup must never silently export that fallback as the user's bank.
  try{
    const raw=localStorage.getItem(QD_BANK_KEY),items=raw===null?[]:JSON.parse(raw);
    if(!Array.isArray(items)||items.length>QD_BANK_LIMIT)throw Error('Неверная коллекция');
    const questions=items.map(qdBankSafe);if(questions.some(q=>!q))throw Error('Не удалось прочитать все вопросы');
    return download('QuantumOffice-question-bank.qbank',JSON.stringify({format:'quantum-question-bank',version:1,questions},null,2),'application/json;charset=utf-8');
  }catch(e){status('Файл QBANK не создан: коллекцию вопросов не удалось полностью прочитать. Исходные данные не изменены.',true);return false;}
}
function qdBankImport(raw){
  let data;try{data=JSON.parse(raw);}catch(_){return {ok:false,message:'Повреждённый файл банка'};}
  if(data?.format!=='quantum-question-bank'||data.version!==1||!Array.isArray(data.questions)||
     data.questions.length>QD_BANK_LIMIT)return {ok:false,message:'Неверный формат .qbank'};
  const old=qdBankRead(),next=old.slice(),seen=new Set(old.map(x=>x.subject+'|'+qdBankSignature(x.question)));
  let count=0;
  for(const value of data.questions){
    const x=qdBankSafe(value);
    if(!x)return {ok:false,message:'В файле найден повреждённый вопрос'};
    const key=x.subject+'|'+qdBankSignature(x.question);
    if(seen.has(key))continue;
    if(next.length>=QD_BANK_LIMIT)return {ok:false,message:'Недостаточно места в банке вопросов'};
    x.id=qdNewId();next.push(x);seen.add(key);count++;
  }
  if(!qdBankWrite(next))return {ok:false,message:'Не удалось сохранить импортированный банк'};
  return {ok:true,count};
}
