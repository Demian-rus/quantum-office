import test from 'node:test';
import assert from 'node:assert/strict';
import {qwFromDiagnostic,qwValidate,qwProject} from '../src/core/work-model.js';

test('SR01 keeps a diagnostic key and marking information separate from pupil content through QWORK',()=>{
 const source={id:'src1',type:'numeric',prompt:'ρ = m/V',answer:'Пояснение',criteria:'Единицы',numericAnswer:'2,025',tolerance:0.01,hint:'Только диагностика',points:4};
 const before=structuredClone(source),t=qwFromDiagnostic(source,{id:'saved1',grade:'5–6',subject:'physics',topic:'Плотность',difficulty:'hard'}),d=qwValidate({...qwProject(),tasks:[t]});
 const a=d.tasks[0];assert.equal(a.prompt,source.prompt);assert.equal(a.answer,'2,025');assert.equal(a.comment,'Пояснение');assert.match(a.criteria,/Единицы\nДопустимая погрешность: ±0.01/);
 assert.equal(a.points,4);assert.equal(a.grade,'5,6');assert.equal(a.topic,'Плотность');assert.deepEqual(a.source,{kind:'diagnostic',id:'saved1',subject:'physics',difficulty:'high'});assert.equal(JSON.stringify(a).includes('Только диагностика'),false);assert.deepEqual(source,before);
});
test('SR01 copies multiple choices and numbered key independently; partial drafts do not invent choices',()=>{
 const source={id:'test1',type:'multiple',prompt:'Формулы',answer:'Объяснение',choices:[{text:'F = ma',correct:true},{text:'v = 0',correct:false},{text:'p = F/S',correct:true}]};
 const t=qwValidate({...qwProject(),tasks:[qwFromDiagnostic(source)]}).tasks[0];assert.equal(t.type,'choice');assert.deepEqual(t.choices,['F = ma','v = 0','p = F/S']);assert.equal(t.answer,'1, 3');assert.equal(t.comment,'Объяснение');assert.equal(t.prompt,'Формулы');
 t.choices[0]='Другая копия';assert.equal(source.choices[0].text,'F = ma');
 const partial=qwFromDiagnostic({...source,choices:[{text:'Вариант А',correct:false},{text:'',correct:false}]});assert.equal(partial.type,'short');assert.match(partial.prompt,/Вариант А/);assert.equal(partial.answer,'Объяснение');assert.equal(partial.choices,undefined);
});