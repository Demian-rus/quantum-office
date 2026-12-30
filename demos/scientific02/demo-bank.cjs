/* Synthetic author-created teaching bank. No owner data. Run with a normal local HTML in disposable Chromium. */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const tasks=[
 ['algebra','8','Уравнения','Решите уравнение 3(2x − 5) = 2(x + 7) + 7.','9','6x-15=2x+21|4x=36|x=9'],
 ['geometry','8','Планиметрия','В прямоугольном треугольнике катеты равны 9 и 12 см. Найдите гипотенузу и площадь.','15 см; 54 см²','c^2=9^2+12^2=225|c=15|S=9*12/2=54'],
 ['geometry','9','Теорема Фалеса','AB — диаметр окружности, C — точка на окружности. Угол A равен 38°. Найдите угол B.','52°','C=90|B=180-90-38|B=52','thales',38],
 ['geometry','10','Стереометрия','Прямоугольный параллелепипед имеет рёбра 6, 8 и 24 см. Найдите длину пространственной диагонали.','26 см','d^2=6^2+8^2+24^2|d^2=676|d=26'],
 ['algebra','9','Графики функций','Для функции y = x² − 4 найдите нули и координаты вершины параболы.','−2; 2; (0; −4)','x^2-4=0|x=-2; x=2|V=(0;-4)','graph',['x^2-4']],
 ['physics','9','Кинематика','Скорость велосипедиста возрастает от 2 до 10 м/с за 4 с равномерно. Найдите ускорение и пройденный путь.','2 м/с²; 24 м','a=(10-2)/4=2|s=(2+10)*4/2|s=24','velocity'],
 ['physics','10','Динамика','Тело массой 2 кг на гладкой наклонной плоскости под углом 30°. Найдите модуль ускорения вдоль плоскости. g = 10 м/с².','5 м/с²','ma=mg*sin(30)|a=10/2|a=5','incline',30],
 ['physics','8','Электрические цепи','К источнику напряжения 9 В последовательно подключены резисторы 3 и 6 кОм. Найдите ток и напряжение на втором резисторе.','1 мА; 6 В','R=3+6=9|I=9/9=1|U=1*6=6'],
 ['physics','11','Оптика','Предмет находится на расстоянии 30 см от собирающей линзы с фокусным расстоянием 12 см. Найдите расстояние от линзы до действительного изображения.','20 см','1/f=1/d+1/b|1/b=1/12-1/30|b=20','lens',2.5],
 ['physics','11','Колебания','Груз массой 0,25 кг колеблется на пружине жёсткостью 100 Н/м. Найдите циклическую частоту.','20 рад/с','w^2=k/m=100/0.25|w^2=400|w=20'],
 ['physics','8','Тепловые явления','Воду массой 0,5 кг нагревают от 20 до 60 °C. Сколько теплоты получает вода? c = 4200 Дж/(кг·°C).','84 кДж','Q=c*m*dT|Q=4200*0.5*40|Q=84000'],
 ['algebra','11','Исследование функций','Найдите точки пересечения графиков y = 1/x и y = x. Укажите допустимые значения x.','(−1; −1), (1; 1); x ≠ 0','1/x=x|x^2=1; x!=0|x=-1; x=1','graph',['1/x','x']],
 ['algebra','8','Квадратные уравнения','Произведение двух последовательных положительных целых чисел равно 182. Найдите эти числа.','13 и 14'],
 ['algebra','9','Системы уравнений','Сумма двух чисел равна 17, а разность их квадратов равна 51. Найдите числа.','10 и 7'],
 ['geometry','8','Медианы и высоты','В равнобедренном треугольнике основание 18 см, боковая сторона 15 см. Найдите высоту к основанию и площадь.','12 см; 108 см²'],
 ['geometry','9','Окружности','Из точки вне окружности проведена касательная длиной 12 см. Расстояние от точки до центра окружности 13 см. Найдите радиус.','5 см'],
 ['geometry','11','Стереометрия','Высота правильной четырёхугольной пирамиды 12 см, сторона основания 10 см. Найдите апофему и объём.','13 см; 400 см³'],
 ['algebra','11','Параметры и графики','Для каких значений a прямая y = a касается параболы y = (x − 2)² − 3? Найдите точку касания.','a = −3; (2; −3)',null,'graph',['(x-2)^2-3']],
 ['physics','9','Кинематика','Автомобиль тормозит с постоянным ускорением по модулю 3 м/с². Начальная скорость 18 м/с. Определите время до остановки и тормозной путь.','6 с; 54 м'],
 ['physics','10','Блоки и нити','Через идеальный неподвижный блок перекинута невесомая нить. На её концах грузы 2 и 3 кг. Найдите ускорение системы и натяжение нити. g = 10 м/с².','2 м/с²; 24 Н'],
 ['physics','8','Параллельное соединение','Резисторы 6 и 12 Ом подключены параллельно к источнику 12 В. Найдите ток в каждой ветви и общий ток.','2 А; 1 А; 3 А'],
 ['physics','11','Оптика','Луч в воздухе падает на стекло (n = 1,5) под углом 30° к нормали. Найдите синус угла преломления.','1/3'],
 ['physics','10','Гидростатика','В воду полностью погружено тело объёмом 400 см³. Найдите архимедову силу. Плотность воды 1000 кг/м³, g = 10 м/с².','4 Н'],
 ['physics','11','Волны','По струне распространяется гармоническая волна частотой 5 Гц со скоростью 3 м/с. Найдите длину волны и период.','0,6 м; 0,2 с']
];
// Deliberately separate editable strokes, not raster lettering or a handwritten font.
const glyph={
 '0':[[[.25,0],[.8,0],[1,.3],[.95,.8],[.65,1],[.12,.85],[0,.4],[.25,0]]],
 '1':[[[.15,.25],[.5,0],[.5,1]]], '2':[[[0,.2],[.25,0],[.78,0],[1,.22],[.8,.47],[0,1],[1,1]]],
 '3':[[[0,0],[1,0],[.46,.47],[.85,.5],[1,.76],[.8,1],[.12,.97]]],
 '4':[[[.65,0],[0,.65],[1,.65]],[[.76,.18],[.76,1]]],
 '5':[[[1,0],[.12,0],[.05,.48],[.75,.45],[1,.66],[.82,1],[.1,1]]],
 '6':[[[.95,0],[.42,.05],[0,.61],[.07,.91],[.53,1],[.94,.84],[.92,.55],[.55,.47],[0,.61]]],
 '7':[[[0,0],[1,0],[.3,1]]],'8':[[[.5,.5],[.05,.25],[.18,.03],[.82,.02],[1,.25],[.5,.5],[.04,.76],[.2,1],[.83,.98],[1,.75],[.5,.5]]],
 '9':[[[.9,.45],[.5,.54],[.06,.35],[.12,.08],[.64,0],[.96,.14],[.9,.45],[.65,.93],[.26,1]]],
 'x':[[[0,.26],[1,.98]],[[.99,.23],[0,.99]]], 'a':[[[.8,.4],[.25,.25],[0,.6],[.14,.91],[.65,.92],[.86,.42],[.83,.98]]],
 'b':[[[.1,0],[.1,1],[.7,.93],[1,.61],[.79,.34],[.12,.49]]], 'c':[[[1,.32],[.55,.2],[.12,.43],[.06,.8],[.5,.98],[1,.8]]],
 'd':[[[.88,.42],[.42,.27],[.05,.58],[.25,.96],[.7,.9],[.9,.5],[.9,0],[.9,.99]]],
 'e':[[[.12,.61],[.96,.51],[.72,.24],[.24,.29],[.03,.58],[.25,.88],[.67,.98],[.98,.83]]],
 'f':[[[.75,.03],[.51,0],[.35,.17],[.35,.98]],[[0,.46],[.82,.46]]],
 'g':[[[.9,.39],[.45,.25],[.03,.56],[.19,.85],[.67,.84],[.9,.4],[.84,1.22],[.37,1.34],[.03,1.14]]],
 'i':[[[.5,.31],[.46,.99]],[[.5,.05],[.52,.1]]],
 'k':[[[.1,0],[.1,1]],[[.95,.28],[.1,.64],[.94,.98]]],
 'm':[[[0,.29],[0,.99],[.15,.34],[.43,.28],[.5,.99],[.58,.36],[.83,.27],[.95,.91]]],
 'n':[[[0,.31],[0,1],[.2,.35],[.67,.27],[.94,.56],[.94,1]]],
 's':[[[.97,.34],[.65,.24],[.14,.32],[.04,.49],[.89,.72],[.94,.86],[.69,1],[.04,.96]]],
 'w':[[[0,.28],[.22,.99],[.51,.45],[.73,1],[1,.28]]],
 'R':[[[0,1],[0,0],[.75,0],[.99,.28],[.74,.5],[0,.5]],[[.48,.5],[1,1]]],
 'I':[[[.5,0],[.5,1]],[[.17,0],[.83,0]],[[.17,1],[.83,1]]],
 'U':[[[0,0],[0,.8],[.25,1],[.78,1],[1,.8],[1,0]]],
 'S':[[[1,.1],[.65,0],[.14,.07],[0,.33],[.92,.66],[1,.85],[.7,1],[0,.89]]],
 'Q':[[[.5,0],[.95,.19],[1,.71],[.75,1],[.18,.95],[0,.62],[.1,.15],[.5,0]],[[.61,.71],[1.08,1.15]]],
 'B':[[[0,0],[0,1],[.74,1],[1,.77],[.76,.52],[0,.52],[.75,.52],[.93,.27],[.73,0],[0,0]]],
 'C':[[[1,.15],[.58,0],[.14,.14],[0,.5],[.18,.88],[.58,1],[1,.86]]],
 'T':[[[0,0],[1,0]],[[.52,0],[.48,1]]],
 'V':[[[0,0],[.53,1],[1,0]]],
 '=':[[[0,.38],[1,.38]],[[0,.67],[1,.67]]], '+':[[[0,.53],[1,.53]],[[.5,.16],[.5,.9]]],
 '-':[[[0,.54],[1,.54]]], '/':[[[.98,0],[0,1]]], '*':[[[.5,.26],[.5,.76]],[[.13,.37],[.87,.65]],[[.1,.67],[.9,.34]]],
 '^':[[[0,.45],[.5,0],[1,.45]]], '(': [[[.7,0],[.28,.25],[.15,.56],[.3,.82],[.72,1]]], ')':[[[.3,0],[.72,.25],[.85,.56],[.7,.82],[.28,1]]],
 '.':[[[.5,.96],[.51,1]]], ';':[[[.5,.5],[.51,.52]],[[.55,.83],[.33,1.05]]], '!':[[[.52,0],[.48,.72]],[[.48,.94],[.49,1]]]
};
function pen(lines,y,id){let serial=0;const strokes=[];for(let i=0;i<lines.length;i++){let x=16;const size=lines[i].length>23?4.5:5.5;for(const ch of lines[i]){if(ch===' '){x+=size*.6;continue;}const paths=glyph[ch];if(!paths)throw Error('Missing handwritten glyph: '+ch);for(const pts of paths){const color=i===lines.length-1?'#087d74':'#24394d';strokes.push({id:id+'-s'+(++serial),tool:'pen',profile:'adaptive-pen-v1',color,widthMm:.53,captureScale:1,points:pts.map(([u,v])=>[+(x+u*size*.72+v*.45).toFixed(3),+(y+i*12+v*size).toFixed(3)])});}x+=size*.92;}assert.ok(x<198,'writing fits');}return strokes;}
(async()=>{const html=path.resolve(process.argv[2]||'Quantum-Office.html'),out=path.resolve(process.argv[3]||'.');await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});try{
 const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:950}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(pathToFileURL(html).href);
 const rows=await p.evaluate(async tasks=>{const bank=await qwBankOpen(),rows=[];for(let i=0;i<tasks.length;i++){
  const [subject,grade,topic,prompt,answer,solution,kind,param]=tasks[i],id='sci02-demo-'+String(i+1).padStart(2,'0'),t=qwTask('extended');
  Object.assign(t,{id:'task-'+id,grade,topic,prompt,answer,comment:solution?solution.replaceAll('|','\n'):'',tags:['Демонстрационный банк','Scientific Workspace 02',topic,grade+' класс'],figure:'none',solutionHeight:100,solutionStyle:'grid'});
  if(['thales','incline','lens'].includes(kind)){t.figure='diagram';t.diagram=qwScientificConstruction(kind,param);t.position='below';t.figureWidth=145;}
  if(kind==='graph'){t.figure='graph';t.position='below';t.figureWidth=145;t.graph={...qwGraphDefault(),xmin:-5,xmax:5,ymin:-6,ymax:8,xlabel:'x',ylabel:'y',coordinateMode:'math',study:{v:1,functions:param.map(expr=>({expr})),zeros:true,crossings:true,tangent:false}};}
  if(kind==='velocity'){t.figure='graph';t.position='below';t.figureWidth=145;t.graph={...qwGraphDefault(),xmin:0,xmax:5,ymin:0,ymax:12,step:1,points:[{x:0,y:2},{x:4,y:10}]};}
  await bank.createTask({id,subject,grade,topic,origin:'original',year:'2026',difficulty:'basic',task:t});rows.push(await bank.readInk(id));
 }return rows;},tasks);
 await p.evaluate(async first=>{await qwOpenInk({id:first});},rows[0].task.id);
 const f=p.frames().find(f=>f.parentFrame()===p.mainFrame());assert.ok(f);await f.locator('#publication').waitFor();
 for(let i=0;i<12;i++){
  const row=await p.evaluate(id=>qwBankRepository.readInk(id),rows[i].task.id);
  const proof=await f.evaluate(async row=>{const source=InkContract.condition(row.task.task);const x=await InkPublisher.prepared(source,null,4,row.task.number);return {source,layout:x.layout};},row);
  assert.equal(proof.layout.length,1,'expected one sheet');
  const end=Math.max(0,...proof.layout[0].boxes.map(b=>b[2]+b[4]),...proof.layout[0].lines.map(l=>l[1]+l[3]));
  const y=Math.ceil((end+12)/5)*5;assert.ok(y+42<289,'solution fits on sheet');
  const ink={version:1,pages:[{id:row.task.id+'-page1',grid:true,strokes:pen(tasks[i][5].split('|'),y,row.task.id)}]};
  const record=await f.evaluate(async ({row,proof,ink})=>InkContract.attachment({bankId:row.bank,taskId:row.task.id,born:row.task.born,generation:row.task.generation},1,proof.source,proof.layout,ink),{row,proof,ink});
  await p.evaluate(async ({record,row})=>qwBankRepository.saveInk(record,row.task.revision,null,[]),{record,row});console.log('saved editable Ink',i+1,record.ink.pages[0].strokes.length,'y',y);
 }
 const result=await p.evaluate(async()=>{const bank=await qwBankOpen();const archive=await bank.createVerifiedBackup();const bankfile=await bank.exportBank();const verify=await verifyBankBackupV3(archive);return {archive,bankfile,count:verify.count,ink:archive.records.filter(r=>r.inkGeneration).length};});
 assert.equal(result.count,24);assert.equal(result.ink,12);assert.deepEqual(errors,[]);
 await fs.writeFile(path.join(out,'Scientific02-Demonstration.qwbank'),JSON.stringify(result.bankfile,null,2));
 await fs.writeFile(path.join(out,'Scientific02-Demonstration.qbackup'),JSON.stringify(result.archive,null,2));
 console.log('Verified 24 records, 12 editable manuscripts. QWBANK & QBACKUP.');
 await ctx.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});