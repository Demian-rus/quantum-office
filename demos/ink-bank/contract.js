/* Versioned, editor-independent bank attachment. Canonical bytes are shared with SQLite. */
(() => {
  'use strict';
  const canonical = value => {
    // Flush small fragments in batches: dense numeric point arrays are written
    // natively, without retaining a separate character tree for every stroke.
    const blocks=[], pending=[];
    function append(text){pending.push(text);if(pending.length>=2048){blocks.push(pending.join(''));pending.length=0;}}
    function write(v){
      if(v===null || typeof v==='boolean' || typeof v==='string' || Number.isFinite(v)){append(JSON.stringify(v));return;}
      if(Array.isArray(v)){
        if(v.length && Array.isArray(v[0]) && v.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]))){
          append(JSON.stringify(v));return;
        }
        append('[');v.forEach((entry,i)=>{if(i)append(',');write(entry);});append(']');return;
      }
      if(typeof v!=='object')throw Error('Недопустимое значение в контракте Ink');
      append('{');Object.keys(v).sort().forEach((key,i)=>{if(i)append(',');append(JSON.stringify(key));append(':');write(v[key]);});append('}');
    }
    write(value);blocks.push(pending.join(''));return blocks.join('');
  };
  async function digest(value) {
    const bytes=new TextEncoder().encode(canonical(value));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  function condition(task) {
    // Whitelist the same inputs that influence the publisher's student task body.
    const result={};
    for (const key of ['id','type','prompt','choices','matching','figure','position','figureWidth','figureWidthMode','graph','diagram','image','publishing']) {
      if (task[key]!==undefined) result[key]=structuredClone(task[key]);
    }
    if (result.publishing?.tables) result.publishing.tables={prompt:result.publishing.tables.prompt||[]};
    if (task.illustrations) result.illustrations=structuredClone(task.illustrations.filter(a=>['prompt','matching'].includes(a.part)));
    return result;
  }
  function valid(record) {
    if(record?.kind!=='quantum-ink-attachment'||![1,2,3].includes(record.version)||record.unit!=='mm'||record.paper!=='A4-portrait'||!Number.isSafeInteger(record.revision)||record.revision<1||
      !record.bankId||!record.taskId||!record.born||!record.source||!Array.isArray(record.layout)||!record.layout.length||
      record.layout.length>record.ink.pages.length||record.ink.pages.length>100)throw Error('Повреждено вложение Ink');
    if(record.version>=2 && (typeof record.generation!=='string'||!record.generation||record.generation.length>100))throw Error('Недопустимое поколение задания');
    if(![record.bankId,record.taskId,record.born].every(x=>typeof x==='string' && x.length>0 && x.length<=100))throw Error('Некорректная идентичность задания');
    for(const [i,page] of record.layout.entries()){
      if(page.pageId!==record.ink.pages[i].id||typeof page.markup!=='string'||!Array.isArray(page.boxes)||!Array.isArray(page.lines)||
        !/^[a-f0-9]{64}$/.test(page.cssHash)||page.lines.some(line=>line.length!==4||!line.every(Number.isFinite))||
        page.boxes.some(box=>box.length!==5||typeof box[0]!=='string'||!box.slice(1).every(Number.isFinite)))throw Error('Повреждена раскладка страницы');
    }
    QuantumInk.validateModel(record.ink);
    if((record.ink.version===3)!==(record.version===3))throw Error('Несовместимая версия вложения Ink');
    if(record.version===3)QuantumInkImages.refs([record.ink]);
  }
  async function attachment(identity, revision, source, layout, ink) {
    const record={kind:'quantum-ink-attachment',version:ink.version===3?3:identity.generation?2:1,unit:'mm',paper:'A4-portrait',...identity,revision,source,sourceHash:await digest(source),layout:layout.map((p,i)=>({...p,pageId:ink.pages[i].id})),ink};
    valid(record);return {...record,sha256:await digest(record)};
  }
  async function verify(input) {
    const {sha256,...body}=input;
    valid(body);
    if(await digest(body)!==sha256||await digest(body.source)!==body.sourceHash)throw Error('Контрольная сумма вложения Ink не совпала');
    return input;
  }
  // An old reader must reject the outer package. The legacy payload remains independently readable.
  async function pack(bankId,format,legacy,attachments) {
    if(!['QWORK','QWBANK','QBACKUP'].includes(format))throw Error('Неизвестный контейнер');
    const body={kind:'quantum-ink-transfer',version:1,bankId,format,legacy,attachments};
    return {...body,sha256:await digest(body)};
  }
  async function unpack(data,bankId,validateLegacy) {
    const {sha256,...body}=data;
    if(body.bankId!==bankId||!['QWORK','QWBANK','QBACKUP'].includes(body.format)||body.kind!=='quantum-ink-transfer'||body.version!==1||!Array.isArray(body.attachments)||await digest(body)!==sha256)throw Error('Повреждён пакет переноса');
    const identities=await validateLegacy(body.format,body.legacy);
    const used=new Set();
    for(const a of body.attachments) {
      await verify(a);
      const key=canonical([a.bankId,a.taskId,a.born]);
      if(used.has(key)||!identities.some(i=>i.bankId===a.bankId&&i.taskId===a.taskId&&i.born===a.born))throw Error('Нет однозначной связи с заданием');
      used.add(key);
    }
    return body;
  }
  globalThis.InkContract=Object.freeze({canonical,digest,condition,attachment,verify,pack,unpack});
})();
