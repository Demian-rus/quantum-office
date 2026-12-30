import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=n=>fs.readFileSync(new URL('../src/core/'+n+'.js',import.meta.url),'utf8');
const esc=v=>String(v??'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
function getfn(s,k){const a=s.indexOf('function '+k+'(');assert.ok(a>=0,k);const end=s.slice(a+1).search(/^(?:async )?function |^(?:const |let |document\.|window\.)/m);return s.slice(a,end<0?undefined:a+1+end);}
function diag(){
 const c=vm.createContext({structuredClone,console,innerWidth:1366,qoWriter:{},qoPersistWriter(){},localStorage:{getItem(){return null},setItem(){}}});
 for(const n of ['diagnostic-presets','workspace-icons','diagnostics','diagnostic-workbench'])vm.runInContext(src(n),c);
 return {c,run:code=>vm.runInContext(code,c)};
}
test('education 04 student canvas uses permitted question fields only; type, answer, scoring and names are not mixed',()=>{
 const {run,c}=diag();run("qdApplyTemplate(qdDoc(),'physics8');qdMode='run';");
 c.qdMediaSafe=x=>x?.id?x:null;
 const html=run(`qdProjectionPage({type:'single',section:'Физика',prompt:'Сколько?',id:'q',promptMedia:{id:'p',caption:'Зелёный график'},choices:[{text:'Три',correct:false},{text:'<пять>',correct:true}],answer:'СЕКРЕТ-ЭТАЛОН',hint:'СКРЫТАЯ-ПОДСКАЗКА',answerMedia:{id:'KEY-IMAGE',caption:'ЭТАЛОН-ИЗОБРАЖЕНИЕ'},numericAnswer:'SECRET-NUMBER',criteria:'БАЛЛЫ-СЕКРЕТ'},2,6)`);
 assert.match(html,/ВОПРОС 3 \/ 6/);assert.match(html,/Сколько/);assert.match(html,/Зелёный график/);assert.match(html,/&lt;пять&gt;/);assert.match(html,/Три/);assert.doesNotMatch(html,/СЕКРЕТ|СКРЫТАЯ|correct|KEY-IMAGE|SECRET-NUMBER|ЭТАЛОН|data-qd-field/);
 assert.match(run('qdRun()'),/data-qd-action="student-project"/);
});
test('education 04 projection browse and close do not advance teacher, mark a learner, export data or lose the launch control',()=>{
 const {c}=diag(),m={a:1},doc={display:{activeId:'q1'},session:{student:'private',marks:m},history:[{student:'private'}]},items=[{id:'q1',type:'question',section:'K',prompt:'One'},{id:'q2',type:'question',section:'K',prompt:'Two'}];let dlg,focused=false;
 const mk=()=>({dataset:{},setAttribute(){},querySelector(){return null}}),article=mk(),controls={'article':article,'output':mk(),'[data-proj=prev]':mk(),'[data-proj=next]':mk()};
 c.document={querySelector(){return null},createElement(){const el=mk();el.querySelector=k=>controls[k];el.showModal=()=>{};el.close=()=>el.onclose();el.remove=()=>el.removed=true;return el},body:{append(el){dlg=el}}};
 c.qdQuestionList=()=>items;c.qdCurrentIndex=()=>0;c.qdMediaSafe=()=>null;const before=JSON.stringify(doc),opener={isConnected:true,focus(){focused=true}};
 c.qdPresentQuestion(doc,opener);assert.match(article.innerHTML,/One/);dlg.onkeydown({key:'ArrowRight',stopPropagation(){},preventDefault(){}});assert.match(article.innerHTML,/Two/);assert.equal(controls['[data-proj=next]'].disabled,true);dlg.close();assert.ok(dlg.removed&&focused);assert.equal(JSON.stringify(doc),before);
});
test('illustration tray uses selection insertion order, retains filtered choices, escapes labels and does not read image bytes',()=>{
 const c=vm.createContext({qwEsc:esc,QO_IL_NAMES:{graph:'График',diagram:'Схема'}});
 for(const k of ['qoIllustrationTrayModel','qoIllustrationTrayHTML'])vm.runInContext(getfn(src('illustration-library'),k),c);
 const row=(id,topic='')=>({id,title:'<'+id+'>',kind:'diagram',topic,tags:['A&B'],library:{source:'manual'},get data(){throw Error('metadata-only')}});
 const a=row('a'),b=row('b','Механика'),dead=row('old');dead.library.deleted=true;const rows=new Map([a,b,dead].map(v=>[v.id,v])),sel=new Set(['b','old','lost','a']);
 const result=c.qoIllustrationTrayModel(rows,sel,[a]);assert.deepEqual(Array.from(result,r=>r.id),['b','a']);assert.deepEqual(Array.from(result,r=>r.visible),[false,true]);assert.deepEqual([...sel],['b','old','lost','a']);
 assert.match(c.qoIllustrationTrayHTML(result),/Вне фильтра/);const single=c.qoIllustrationTrayHTML([result[0]]);assert.match(single,/&lt;b&gt;/);assert.match(single,/A&amp;B/);assert.match(single,/Механика/);assert.match(c.qoIllustrationTrayHTML([]),/Выберите рисунок/);
});
