// Isolated acceptance build, synthetic material only. No seeds in production.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const proof=process.argv.includes('--typography');
const out=proof?'evidence/formula-readability':'evidence/formula-quality';
const source=readFileSync('Quantum-Office.html','utf8');
const common=readFileSync('demos/studio-07a/examples.js','utf8').split(' const forces=start(');
async function examples(typography=false){

 const doc=start('Формулы на листе','Механика и алгебра',['формулы','рукопись']);
 const formula=async(source,x,y,w,color=navy)=>{
  const entry=await inkStageVector('equation',{version:typography?3:1,source,color});
  insert(entry,x,y,w);
 };
 const sheet=(x,y,width,height,background)=>{
  const P=QuantumInkPaper;
  page.sheet={version:1,format:'A4',orientation:'landscape',style:P.preset('blank'),
   regions:[{id:materialId(),x,y,width,height,style:{...P.preset('color'),background}}]};
 };
 sheet(14,150,269,45,'#e1f6ef');
 head('01','физика','Кинематика',101);
 text('Ускорение',17,57,54,teal,7);
 text('Проекция',159,57,51,teal,7);
 line(145,52,145,137,'#afc8dc');
 await formula('\\vec{a}=\\frac{\\vec{v}-\\vec{v}_{0}}{t}',17,76,103);
 await formula('v_{x}=v_{0x}+a_{x}t',159,81,109,blue);
 text('Скорость меняется равномерно',160,122,109,navy,5);
 text('Пример',20,166,35,teal,6.8);
 await formula('a_{x}=\\frac{12-4}{4}\\,\\mathrm{м/с^{2}}=2\\,\\mathrm{м/с^{2}}',74,155,167,teal);
 page={id:materialId(),grid:false,strokes:[]};item.model.pages.push(page);
 sheet(14,147,269,50,'#eaf2ff');head('02','Математика','Алгебра',86);
 text('Система',16,51,46,teal,7);text('Корни и дроби',154,51,80,teal,7);
 await formula('\\begin{cases}x+y=7\\\\x-y=1\\end{cases}',16,72,91);
 await formula('\\sqrt{1+\\frac{1}{1+\\frac{1}{x}}}',150,67,86,blue);
 await formula('\\log_{2}8=3',22,160,79,blue);
 await formula('\\sin^{2}α+\\cos^{2}α=1',131,161,136,navy);
 const lecture=materialNew('lecture');
 lecture.title='Школьные формулы';lecture.tags=['математика','физика'];
 function chapter(title,lines){
  const block=materialBlock();block.title=title;block.items=lines.map(source=>({...materialText(),source}));return block;
 }
 lecture.blocks=[
  chapter('Движение с постоянным ускорением',[
   'Проекция скорости \\(v_x=v_{0x}+a_xt\\) меняется линейно. При \\(a_x=2\\,\\mathrm{м/с^{2}}\\) за каждую секунду она увеличивается на \\(2\\,\\mathrm{м/с}\\).',
   '$$\n\\vec{r}=\\vec{r}_0+\\vec{v}_0t+\\frac{\\vec{a}t^2}{2}\n$$']),
  chapter('Алгебра и тригонометрия',[
   'При \\(x>0\\) верно равенство \\(\\sqrt{1+\\frac{1}{1+\\frac{1}{x}}}=\\sqrt{\\frac{2x+1}{x+1}}\\).',
   'Если \\(0<α<90°\\), то \\(\\tg α=\\frac{\\sin α}{\\cos α}\\) и \\(\\ctg α=\\frac{1}{\\tg α}\\).',
   'Логарифм \\(\\log_{2}8=3\\). Число сочетаний \\(C_n^k=\\frac{n!}{k!(n-k)!}\\).']),
  chapter('Анализ',[
   '$$\n\\lim_{x→0}\\frac{\\sin x}{x}=1\n$$',
   '$$\n\\int_{0}^{1}x^2\\mathrm{d}x=\\frac{1}{3}\n$$']),
  chapter('Геометрия', ['В прямоугольном треугольнике \\(△ABC\\) катеты \\(AC\\) и \\(BC\\) перпендикулярны.'])
 ];
 const triangle=[obj('line',90,250,410,250,navy),obj('line',90,250,90,54,teal),obj('line',90,54,410,250,blue)];
 triangle[0].label='\\(b\\)';triangle[1].label='\\(a\\)';triangle[2].label='\\(c=\\sqrt{a^2+b^2}\\)';
 lecture.blocks[3].items.push({id:materialId(),kind:'diagram',model:qwValidateDiagram(triangle),width:58,align:'center'});
 lecture.blocks[0].items.push({id:materialId(),kind:'graph',width:54,align:'center',model:qwValidateGraph({...qwGraphDefault(),xlabel:'\\(t\\), с',ylabel:'\\(v_x\\), м/с',points:[{x:0,y:2},{x:3,y:8}]})});
 const script=materialNew('script');script.title='Как читать график скорости';
 script.blocks=[chapter('00–10 с · Вопрос',['Что означает наклон графика \\(v_x(t)\\)?']),chapter('10–30 с · Расчёт',['Выберем две точки на прямой. Проекция ускорения равна \\(a_x=\\frac{v_{2x}-v_{1x}}{t_2-t_1}\\).']),chapter('30–40 с · Вывод',['Чем больше модуль наклона при одинаковом масштабе, тем больше \\(|a_x|\\).'])];
 if(typography){
  const notes=materialNew('lecture');
  notes.title='Математика и физика · Размер формул';
  const lines=[
   ['Тригонометрия','\\tg α=\\frac{\\sin α}{\\cos α}','при \\(\\cos α≠0\\).',125],
   ['Вложенная дробь','1+\\frac{1}{1+\\frac{1}{x}}','при \\(x>0\\).',150],
   ['Маятник','T=2π\\sqrt{\\frac{l}{g}}','при малых углах отклонения.',110],
   ['Изменение скорости','Δ\\vec{v}=\\vec{v}_{2}-\\vec{v}_{1}','за промежуток времени.',100],
   ['Корни квадратного уравнения','x_{1,2}=\\frac{-b±\\sqrt{b^2-4ac}}{2a}','при \\(a≠0\\) и \\(D≥0\\).',125],
   ['Логарифм','\\log_{2}8=3','поскольку \\(2^3=8\\).',175],
   ['Система уравнений','\\begin{cases}x+y=7\\\\x-y=1\\end{cases}','с решением \\((4;3)\\).',125],
   ['Производная','f′(x)=2x','для \\(f(x)=x^2\\).',75],
   ['Определённый интеграл','\\int_{0}^{1}x^2\\,\\mathrm{d}x=\\frac{1}{3}','даёт площадь под параболой.',137],
   ['Ускорение','a_x=\\frac{12-4}{4}\\,\\mathrm{м/с^{2}}=2\\,\\mathrm{м/с^{2}}','при равномерном изменении проекции скорости.',200]
  ];
  notes.blocks=lines.map(([title,source,tail,size],i)=>{
   const eq=(n,mode)=>qwEquationSource(source,{size:n,mode});
   return chapter(title,[
    'В строке · '+Math.max(size,100)+' % — '+eq(Math.max(size,100),'inline')+' '+tail.replace(/\\\((.+?)\\\)/g,(_,s)=>qwEquationSource(s,{size:100,mode:'inline'})),
    eq(size,['center','left','right'][i%3])
   ]);
  });
  // Mark only synthetic examples. Archived documents are never rewritten.
  for(const sample of [lecture,script])for(const block of sample.blocks)for(const item of block.items){
   if(item.kind==='diagram')for(const shape of item.model)shape.mathVersion=3;
   if(item.kind==='graph')item.model.xlabelMath=item.model.ylabelMath=3;
   if(item.source)item.source=item.source.replace(/\\\((.+?)\\\)/g,(_,s)=>qwEquationSource(s,{size:100,mode:'inline'}))
    .replace(/^\$\$\n(.+)\n\$\$$/,(_,s)=>qwEquationSource(s,{size:100,mode:'center'}));
  }
  return [notes,doc,lecture,script].map(materialValidate);
 }
 return [doc,lecture,script].map(materialValidate);
}
if(common.length!==2)throw Error('Missing fixture helpers');
const seed=common[0]+examples.toString()+'\nreturn examples('+proof+');\n}';
const entry='s.mounting=(async()=>{';
if(source.split(entry).length!==2)throw Error('Missing Studio entry');
const html=source.replaceAll('quantum-ink.tools.v2','qo-fq01.tools').replaceAll('quantum-office-materials','qo-fq01-materials')
 .replaceAll("'quantum-office-bank'","'qo-fq01-bank'").replaceAll('quantum-office.education-session.v1','qo-fq01.view')
 .replaceAll('qo.formula.palette.v1','qo-fq01-palette')
 .replace(entry,()=>entry+'\n'+seed+'\nif(!localStorage.getItem("qo-fq01-seeded")){if(!(await materialStore("list",{scope:"all"})).length)await materialStore("restore",{documents:await studioInkExamples()});localStorage.setItem("qo-fq01-seeded","1")}\n');
const end=html.lastIndexOf('</body>');
mkdirSync(out,{recursive:true});
const result=html.slice(0,end)+'<script>route("studio")</script>'+html.slice(end);
writeFileSync(out+'/Quantum-Office-FORMULA-QUALITY-01'+(proof?'.2':'')+'.html',proof?result.replaceAll('qo-fq01-','qo-fq012-').replaceAll('qo-fq01.','qo-fq012.').replaceAll('qo.formula.percent.v1','qo-fq012.percent'):result);
