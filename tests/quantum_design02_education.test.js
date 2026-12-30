import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=name=>fs.readFileSync(new URL('../src/core/'+name+'.js',import.meta.url),'utf8');

function harness(width=1366){
 const c=vm.createContext({structuredClone,console,innerWidth:width,qoWriter:{},qoPersistWriter(){},localStorage:{getItem(){return null;},setItem(){}}});
 vm.runInContext(['diagnostic-presets','workspace-icons','diagnostics','diagnostic-workbench'].map(source).join('\n'),c);
 const run=script=>vm.runInContext(script,c);
 run("qdApplyTemplate(qdDoc(),'physics8');qdMode='builder';");
 return {run,c};
}
const articles=html=>(html.match(/<article class="qd-card qd-edit-card/g)||[]).length;

test('QX·02: actual 20-question preset opens one live editor; all questions and properties remain accessible',()=>{
 const {run}=harness();
 assert.equal(run('qdQuestionList().length'),20);
 const editor=run('qdBuilder()'),tree=run('qdDeskOutline(qdDoc())');
 assert.equal(articles(editor),1);
 assert.equal((tree.match(/class="qd-outline-question"/g)||[]).length,20);
 const id=run('qdDoc().sections[0].questions[0].id');
 assert.equal(run('qdDesk.question'),id);
 assert.ok(tree.includes('data-qid="'+id+'" aria-current="true"'));
 assert.ok(run('qdDeskInspector(qdDoc())').includes(run('qdDoc().sections[0].questions[0].prompt')));
 assert.match(editor,/data-qd-field="prompt"/);
 assert.match(editor,/data-qd-pane="precision-settings"\s*>/);
 assert.ok(editor.indexOf('data-qd-field="prompt"')<editor.indexOf('qd-batch-mode-note'));
 assert.match(editor,/data-qd-action="builder-quick-save"/);
 assert.match(editor,/data-qd-action="preview"/);
});

test('QX·02: one/all view projections preserve document, scores, and stable selected ID',()=>{
 const {run}=harness();
 run('qdBuilder();');
 const before=run('JSON.stringify(qdDoc())'),id=run('qdDoc().sections[1].questions[1].id');
 run('const desired=qdDoc().sections[1].questions[1]; qdPrecisionChoose(qdDoc().sections[1].id,desired.id);');
 assert.equal(articles(run('qdBuilder()')),1);
 assert.equal(run('qdDesk.question'),id);
 run("qdPrecision.view='list';");
 assert.equal(articles(run('qdBuilder()')),20);
 assert.equal(run('JSON.stringify(qdDoc())'),before);
 run("qdPrecision.view='focus';qdDoc().sections.reverse();qdDoc().sections.find(s=>s.id===qdPrecision.section).questions.reverse();qdBuilder();");
 assert.equal(run('qdDesk.question'),id);
 run('const owner=qdDoc().sections.find(s=>s.id===qdPrecision.section);owner.questions=owner.questions.filter(q=>q.id!==desired.id);qdBuilder();');
 assert.equal(run('qdDesk.question'),run('owner.questions[0].id'));
});

test('QX·02: selected section does not accidentally expose another question and stale IDs choose first real material',()=>{
 const {run}=harness();
 run("qdDoc().sections.unshift({id:'empty',title:'Пустой раздел',questions:[]});qdDesk.question='old-id';qdPrecision.section='old-section';qdBuilder();");
 assert.equal(run('qdDesk.question'),run('qdDoc().sections[1].questions[0].id'));
 run("qdPrecisionChoose('empty');");
 const empty=run('qdBuilder()');
 assert.equal(articles(empty),0);assert.match(empty,/В этом разделе пока нет заданий/);
 assert.match(run('qdDeskInspector(qdDoc())'),/aria-label="Свойства раздела"/);
 run('qdPrecisionChoose(qdDoc().sections[1].id);');
 assert.match(run('qdBuilder()'),/class="qd-section-index"/);
 assert.equal(run('qdDesk.question'),'');
});

test('QX·02: phone selection closes the navigation drawer and focuses the actual prompt, not the inspector',()=>{
 const {run}=harness(720);
 run("qdRefresh=()=>{};qdJumpToEdit=id=>globalThis.focused=id;qdDesk.navigation=true;qdDesk.properties=true;qdDesk.inspector=true;qdPrecision.view='list';const second=qdQuestionList()[1].id;qdDeskSelect(second);");
 assert.equal(run('focused'),run('second'));
 assert.equal(run('qdDesk.properties||qdDesk.navigation||qdDesk.inspector'),false);
 assert.equal(run('qdPrecision.view'),'focus');
 assert.equal(run('qdDesk.question'),run('second'));
});

test('QX·02: outline search handles Russian spelling, zero hits, and restores folded state without touching selection',()=>{
 const {run,c}=harness();run('qdBuilder()');const before=run('qdDesk.question');
 const docs=[['axes','Оси и векторы',['Проекция','Полёт шара']],['heat','Теплота',['Молекула']]].map(([sid,title,values])=>{
  const topic={textContent:title,dataset:{sid}},rows=values.map(textContent=>({textContent,hidden:false}));
  return {rows,hidden:false,querySelector:()=>topic,querySelectorAll:()=>rows};
 });
 const status={textContent:''},list={querySelectorAll:()=>docs,querySelector:()=>status};c.root={querySelector:()=>list};
 run("qdCollapsedSections.add('axes');qdPrecisionTreeFilter(root,'ПОЛЕТ');");
 assert.deepEqual(docs.map(g=>g.rows.map(r=>r.hidden)),[[true,false],[true]]);
 assert.match(status.textContent,/1/);
 run("qdPrecisionTreeFilter(root,'нет-совпадений');");assert.ok(docs.every(g=>g.hidden));
 run("qdPrecisionTreeFilter(root,'');");
 assert.deepEqual(docs.map(g=>g.rows.map(r=>r.hidden)),[[true,true],[false]]);
 assert.equal(run('qdDesk.question'),before);
});

test('QX·02: work outline filters by part or title without altering task order',()=>{
 const work=source('work-builder'),a=work.indexOf('function qwStructureFilter('),b=work.indexOf('function qwBindStructureSearch(');
 assert.ok(a>=0&&b>a);const filter=vm.runInNewContext('('+work.slice(a,b).trim()+')');
 const node=(part,t)=>({dataset:part?{taskPart:t}:{},textContent:t,matches:s=>s===(part?'[data-task-part]':'[data-task-row]')});
 const nav={children:[node(true,'Первый раздел'),node(false,'Вектор'),node(false,'Полёт'),node(true,'Теплота'),node(false,'Газ')]};
 const identity=[...nav.children];
 assert.equal(filter(nav,'полет'),1);assert.deepEqual(nav.children.map(n=>n.hidden),[false,true,false,true,true]);
 assert.equal(filter(nav,'первый раздел'),2);assert.equal(filter(nav,'пусто'),0);
 assert.equal(filter(nav,''),3);assert.ok(nav.children.every((n,i)=>n===identity[i]&&!n.hidden));
});

test('QX·02: list-only bulk, drag and compact operations are available on request, never misleading in focus',()=>{
 const {run}=harness();
 run('qdCompact=true;qdSelected.add(qdQuestionList()[0].id);');
 let html=run('qdBuilder()');
 for(const k of ['data-qd-select data-qid','data-qd-drag=','data-qd-action="card-expand"'])assert.ok(!html.includes(k));
 assert.match(html,/data-qd-action="question-up"/);
 run("qdPrecision.view='list'");html=run('qdBuilder()');
 for(const k of ['data-qd-select data-qid','data-qd-drag=','data-qd-action="card-expand"'])assert.ok(html.includes(k));
 assert.equal(run('qdSelected.size'),1);
});

test('QX·02: downloading a QDIAG uses the existing exporter, not a local template write',()=>{
 const {run,c}=harness();let saved;c.download=(name,json,mime)=>{saved={name,json,mime};};
 const html=run('qdBuilder()');
 assert.match(html,/data-qd-action="export"[^>]+>Скачать файл \.qdiag</);
 assert.match(html,/data-qd-action="builder-quick-save"[^>]+>Сохранить шаблон</);
 run('qdExport();');assert.match(saved.name,/\.qdiag$/);
 assert.equal(JSON.stringify(JSON.parse(saved.json)),run('JSON.stringify(qdWorkingDoc())'));
});
