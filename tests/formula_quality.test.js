import test from 'node:test';
import assert from 'node:assert/strict';
import {qwEquationCatalogue} from '../src/core/work-equation.js';
import {qwEquationFormat,qwEquationSource,qwTokens,qwPrintFieldHTML,qwEquationVector,qwCheckEquation,qwMathML} from '../src/core/work-content.js';
import {inkStageVector,inkVerifyResource} from '../src/core/ink/image-resources.js';

const model=source=>({version:1,color:'#156a54',source});
test('Every completed school template traverses MathML and the vector renderer',()=>{
 const groups=qwEquationCatalogue();
 assert.equal(Object.keys(groups).length,7);
 for(const [label,,template] of Object.values(groups).flat()){
  const source=template.replaceAll('□','x');
  assert.match(qwMathML(qwCheckEquation(source)),/^<m/,label);
  const {box,markup}=qwEquationVector(model(source));
  assert.ok(box[2]>0&&box[3]>0,label);
  assert.doesNotMatch(markup,/NaN|undefined|<image|foreignObject|data-qw-math-rule /,label);
  if(template.includes('□'))assert.throws(()=>qwCheckEquation(template),/Заполните/,label);
 }
});
test('Preserve school and legacy names and both unit conventions',()=>{
 for(const name of ['sin','cos','tg','ctg','tan','cot','arctg','arcctg','arcsin','arccos']){
  const source='\\'+name+' x';
  assert.ok(qwMathML(qwCheckEquation(source)).includes('<mtext>'+name+'</mtext>'));
  assert.equal(qwEquationVector(model(source)).normalized.source,source);
 }
 for(const source of ['\\mathrm{м/с^{2}}','\\mathrm{m/s^{2}}','\\mathrm{Дж/(кг·°C)}']){
  assert.doesNotMatch(qwMathML(qwCheckEquation(source)),/<mi>/);
 }
});
test('Reject unresolved fields, invalid notation and invalid Ink models',()=>{
 assert.equal(qwCheckEquation('(x+1)^2+[2;4)').list[0].a.t,'fence');
 for(const v of ['x+','(a+b','x)','\\frac{x}{}','{}_{2}','\\sqrt[]{}','\\left(x','\\unknown{y}','x^','\\begin{bad}x\\end{bad}','\\begin{cases}a\\end{cases}','x'.repeat(601)]){
  assert.throws(()=>qwCheckEquation(v),undefined,v);
 }
 for(const override of [{version:4},{color:'red'},{source:'□'}])assert.throws(()=>qwEquationVector({...model('x'),...override}));
});
test('Ink equation is a reproducible immutable resource, including after JSON transport',async()=>{
 const source=String.raw`\begin{cases}\vec{a}_x=\frac{a}{b}\\y=\sqrt[3]{\frac{c}{d}}\end{cases}`;
 const entry=await inkStageVector('equation',model(source));
 assert.deepEqual(entry,await inkStageVector('equation',model(source)));
 assert.equal(JSON.parse(entry.data).model.source,source);
 await inkVerifyResource(JSON.parse(JSON.stringify(entry)));
 assert.ok(qwEquationVector(model(source)).markup.includes('<path'));
 await assert.rejects(inkVerifyResource({...entry,data:entry.data.replace('156a54','156a55')}));
});

test('Formula size and alignment round-trip independently of the expression',()=>{
 const source='\\frac{\\sin\\alpha}{\\cos\\alpha}';
 for(const size of [50,75,100,110,125,137,150,175,200,400]){
  for(const mode of ['inline','left','center','right']){
   const format=qwEquationFormat(size,mode),text=qwEquationSource(source,format);
   const [token]=qwTokens(text);
   assert.equal(token.v,source);
   assert.deepEqual(token.format,format);
   const printed=qwPrintFieldHTML(text);
   assert.ok(printed.includes('data-qw-eq-mode="'+mode+'"')&&printed.includes('font-size:'+size+'%'));
  }
 }
 for(const bad of [49,401,NaN,125.5])assert.throws(()=>qwEquationFormat(bad,'inline'));
 assert.throws(()=>qwEquationFormat(100,'justify'));
});
test('Explicit roman letters keep author spacing before parentheses in EXAM-01',()=>{
 const render=s=>qwMathML(qwCheckEquation(s));
 assert.doesNotMatch(render('A\\mathrm{cos}(x)'),/<mspace/);
 assert.match(render('A\\cos(x)'),/<mspace width="0.14em"/);
});
test('Reopening a V1 Ink fraction preserves its original resource alongside V2',async()=>{
 const v1=model('\\frac{a}{b}'),v2={...v1,version:2};
 const old=await inkStageVector('equation',v1),current=await inkStageVector('equation',v2);
 assert.ok(qwEquationVector(v2).box[3]>qwEquationVector(v1).box[3]);
 for(const entry of [old,current])await inkVerifyResource(JSON.parse(JSON.stringify(entry)));
 assert.deepEqual(old,await inkStageVector('equation',v1));
});

test('Frozen Ink witnesses from 73ea18a and portable STIX glyphs survive round-trip',async()=>{
 const expected=['d23404b017edeadd844567f305bcd5991210ed14733337cbfcff8cfbbe6b16d3',
  '4414165056a0d91a59610eec1ba8948a4036a50009c9cf9ae721ca726ab57a29'];
 for(const version of [1,2,3]){
  const m={...model('\\frac{x+g}{α}'),version};
  const resource=await inkStageVector('equation',m);
  await inkVerifyResource(JSON.parse(JSON.stringify(resource)));
  const data=JSON.parse(resource.data);
  assert.deepEqual(data.model,m);
  if(version<3)assert.equal(data.witness,expected[version-1]);
  else assert.ok(!expected.includes(data.witness));
 }
});
test('STIX covers school templates, Greek variables, Russian units and operators as paths',()=>{
 const expressions=['x+y=gα','αβγΔμρω','a=2\\,\\mathrm{м/с^{2}}','\\mathrm{Дж/(кг·°C)}',
  ...Object.values(qwEquationCatalogue()).flat().map(([, ,t])=>t.replaceAll('□','x'))];
 for(const expr of expressions){
  const {markup}=qwEquationVector({...model(expr),version:3});
  assert.match(markup,/<path /);
  assert.doesNotMatch(markup,/<text|<image|NaN|undefined/,expr);
 }
});
test('Only marked text adopts the new face and explicit legacy sizes stay unmodified',()=>{
 const expr='\\frac{\\sin α}{\\cos α}';
 for(const version of [2,3]){
  const format=qwEquationFormat(137,'right',version);
  const source=qwEquationSource(expr,format);
  const [parsed]=qwTokens(source);
  assert.deepEqual(parsed.format,format);
  assert.equal(qwEquationSource(parsed.v,parsed.format),source);
  assert.equal(qwPrintFieldHTML(source).includes('QO STIX'),version===3);
 }
 assert.doesNotMatch(qwPrintFieldHTML('\\('+expr+'\\)'),/QO STIX/);
});

test('STIX radical is one filled path per root, with the original b9002e7 resource keys',async()=>{
 for(const [source,hash] of [
  [String.raw`\sqrt{x}`,'854516f375f9a6166fd49173946533f09ed8d70822d071980727e8ba6449304c'],
  [String.raw`\sqrt[3]{\frac{x}{\sqrt{y}}}`,'ac42df0d7456ee5fd488f62e0cb0c4b023d554e4b5061fd38b24a604698840cc'],
  [String.raw`\sqrt[n]{\sqrt{1+\frac{a}{b}}}`]
 ]){
  const m={...model(source),version:3},count=source.split('\\sqrt').length-1;
  const entry=await inkStageVector('equation',m);
  if(hash)assert.equal(entry.ref.sha256,hash);
  await inkVerifyResource(structuredClone(entry));
  const {markup,box}=qwEquationVector(m);
  assert.deepEqual(box,qwEquationVector(m,true).box);
  assert.equal((markup.match(/<path data-qw-radical="" d="M[^"]+Z" stroke="none"/g)||[]).length,count);
  assert.equal((markup.match(/data-qw-radical=""[^>]*data-qw-math-rule=""/g)||[]).length,count);
  const html=qwPrintFieldHTML(qwEquationSource(source,{size:100,mode:'inline',version:3}));
  assert.equal((html.match(/class="qw-radical-ink"/g)||[]).length,count);
 }
});
