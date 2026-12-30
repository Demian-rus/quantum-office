/* Replay the targeted geometry gate on measured JSON, not a blanket claim about every control. */
'use strict';
const A=require('node:assert/strict');
function gate(r){
 const failures=[];let checks=0;const ck=(b,tag)=>{checks++;if(!b)failures.push(tag)};
 for(const s of r.states){const root=s.kind+' '+s.width+': ',keys=s.kind==='ink'?['grip','collapse',...(s.width>=1366?['width']:[]),'ink-title']:s.kind.startsWith('illustration')?['Навигация','Рисование','Фигуры','Подписи','Обработка','Слои']:s.kind.startsWith('formula')?['Исходный код LaTeX']:s.kind==='graph'?['Исследование функций']:s.kind==='diagram'?['Объекты (0)']:s.kind==='atlas'?['Сохранение и экспорт']:['data-qa-action=close','data-qa-action=choose'];
 for(const key of keys){const c=s.rows.find(x=>x.key===key);ck(!!c,root+key+' visible');if(!c)continue;
 ck(c.rect[3]>=24,root+key+' height>=24');if(s.kind==='atlas'){ck(c.hits[0],root+key+' center')}else ck(c.hits.every(Boolean),root+key+' five inset hit points');
 if(key==='ink-title'){ck(c.name.startsWith('SD01 · проверка вложенных редакторов'),root+'full title')}
 else ck(c.ownOverflow<=1.1,root+key+' own text bounds');
 }
 if(s.kind==='atlas'){const x=s.keyboardReveal;ck(x&&x.start.focus&&x.toggle.open!==x.start.open&&x.end.open===x.start.open,root+'native Enter toggle and restore');ck(x&&x.start.hit.every(Boolean),root+'after local scroll all 3 Y hits');}
 }
 r.contract={checks,failures};A.equal(failures.length,0,failures.slice(0,12).join('; '));return r.contract;
}
module.exports=gate;
if(require.main===module){const fs=require('node:fs');const r=JSON.parse(fs.readFileSync(process.argv[2]));try{gate(r)}catch(e){console.error(e.message);process.exitCode=1}console.log(JSON.stringify(r.contract));}

