/* Curated acceptance bank for SW04; the native atlas exists separately.
 * All ready tasks reference actual editable .qmaterial model files. */
import fs from 'node:fs/promises';import {join,basename} from 'node:path';
const dir=import.meta.dirname, read=async r=>JSON.parse((await fs.readFile(join(dir,r),'utf8')).replace(/^\uFEFF/,''));
const normalizeGrade=g=>{const s=String(g||'10,11').trim(),r=/^(\d+)[–—-](\d+)$/.exec(s);return r?Array.from({length:Number(r[2])-Number(r[1])+1},(_,i)=>Number(r[1])+i).join(','):s.replace(/\s/g,'');};
const prev=await read('../scientific03/demo-manifest.json');
const ready=prev.filter(x=>x.file).map(e=>({...e,file:'../scientific03/'+e.file}));
try{await fs.access(join(dir,'geometry/01-inscribed-triangle.qmaterial'));ready[0].file='geometry/01-inscribed-triangle.qmaterial';}catch{throw Error('Missing reviewed first illustration');}
for(const pair of [['05-polar.qmaterial','library/sw03-05-polar.qmaterial'],['07-parametric.qmaterial','library/sw03-07-parametric.qmaterial']]){const r=ready.find(x=>x.file.endsWith(pair[0]));if(r)r.file=pair[1];}
async function from(file,section,subject,topic,guide,scenario){
 const doc=await read(file);const txt=doc.blocks.flatMap(b=>b.items||[]).filter(i=>i.kind==='text');
 if(!doc.blocks.flatMap(b=>b.items||[]).some(i=>['diagram','graph'].includes(i.kind)&&i.model))throw Error('No editable vector '+file);
 return{file,title:doc.title,section,subject,grade:normalizeGrade(doc.grade),topic,prompt:txt[0]?.source||doc.title,answer:txt.slice(1).map(x=>x.source).join('\n'),guide,...(scenario?{scenario}:{})};
}
const simulations=await Promise.all([
 ['fall04','Свободное падение','Запусти движение, поставь паузу в середине, сравни v и y на графике.','physics'],
 ['horizontal04','Горизонтальный бросок','Измени начальную высоту и горизонтальную скорость; по времени сравни проекции.'],
 ['flight04','Бросок под углом','Запусти, замедли время; на вершине сравни компоненты скорости.'],
 ['ramp04','Движение по наклонной','Измени угол и параметры, останови на промежуточном положении.'],
 ['pendulum04','Математический маятник','Запусти малые колебания, останови у края или равновесия.'],
 ['oscillator04','Пружинный маятник','При разных фазах сравни скорость, силу и энергию.'],
 ['orbit04','Равномерное движение по окружности','Проиграй движение, при паузе исследуй направления скорости и ускорения.'],
 ['wave04','Механическая волна','Управляй временем, частотой и положением фазы.'],
 ['interference04','Интерференция волн','Поставь паузу и сравни фазы, амплитуду и узоры интерференции.'],
 ['rc04','Заряд конденсатора','Запусти заряд, поставь паузу и проверь изменение напряжения и тока.']
].map(([key,topic,guide,scenario])=>from('physics/'+key+'.qmaterial','Симуляции','physics',topic,'В редакторе схем воспользуйся панелью времени. '+guide,scenario)));
const allFiles=await fs.readdir(join(dir,'library'),{recursive:true});let math=[];
for(const [id,topic,guide] of [
 ['pythagoras','Теорема Пифагора','Изучи прямоугольный треугольник и квадраты на сторонах; изменить подписи или стиль.'],
 ['vector-projections','Проекции вектора','Измени исходные элементы, сравни декомпозицию по двум осям.'],
 ['trig-circle','Тригонометрическая окружность','Используй опорную окружность и точки, объясни синус и косинус.']
]){
 const f=allFiles.find(x=>x.endsWith('.qmaterial')&&basename(x).toLowerCase().includes(id));if(!f)throw Error('Missing catalog lesson '+id);
 math.push(await from('library/'+f.replaceAll('\\','/'),'Математика','geometry',topic,guide));
}
const starter=await from('stereo/section-practice.qmaterial','Стереометрия','geometry','Создание сечения','Выбери куб и задай секущую плоскость по трём точкам. Включи её отображение; меняй точки и смотри, как изменяется сечение.','stereo');
const sections=await Promise.all([
 ['cylinder-oblique','Наклонное сечение цилиндра','Измени плоскость и поворачивай камеру; эллиптическая граница вычисляется.'],
 ['cone-axial','Осевое сечение конуса','Посмотри действительную треугольную границу в осевой плоскости.'],
 ['sphere-offset','Сечение сферы','Меняй смещение плоскости; радиус окружности сечения пересчитывается.']
].map(([key,topic,guide])=>from('stereo/'+key+'.qmaterial','Стереометрия','geometry',topic,guide)));
const blank=[
 {title:'Практика 1 — Вписанный треугольник с нуля',section:'Практика',subject:'geometry',grade:'8,9',topic:'Геометрия с нуля',prompt:'Построй окружность и вписанный треугольник из трёх связанных точек. Измени радиус и перенеси одну вершину.',answer:'Все три точки остаются на окружности; стороны треугольника пересчитываются.',guide:'Пройди встроенное обучение: окружность, вершины, треугольник, изменение радиуса.',scenario:'geometry'},
 {title:'Практика 2 — Научный атлас',section:'Практика',subject:'geometry',grade:'8,9',topic:'Библиотека с нуля',prompt:'Вставь из встроенного Научного атласа иллюстрацию. Измени параметр, подпись, стиль или цвет и сохрани собственную копию.',answer:'Новая копия редактируема; исходный образец не меняется.',guide:'Научные инструменты → Научный атлас. Выбери модель, вставь её, затем открой для редактирования.',scenario:'library'},
 {title:'Практика 5 — Научный лист решения',section:'Практика',subject:'physics',grade:'9,10',topic:'Экспорт с нуля',prompt:'Нарисуй от руки решение: построение стрелки или чертежа, подписи и формула. Сохрани в PNG или PDF.',answer:'Получен файл решения с читаемыми линиями, текстом и выбранным оформлением.',guide:'Перо → научный объект → экспорт. Сохранение и повторное открытие.',scenario:'export'},
 {title:'Практика — График с нуля',section:'Практика',subject:'algebra',grade:'10,11',topic:'График с нуля',prompt:'Построй y=a·sin(bx+c)+d. Измени параметры и сравни преобразования.',answer:'a меняет амплитуду, b — период, c — фазу, d — вертикальное смещение.',guide:'Выбери график, вырази функцию, настрой параметры, вставь.'}
];
const manifest=[...ready,...simulations,...math,starter,...sections,...blank];
const scenarios=manifest.filter(x=>x.scenario).map(x=>x.scenario).sort().join(',');if(scenarios!=='export,geometry,library,physics,stereo')throw Error('Five real scenario entries required');
await fs.writeFile(join(dir,'demo-manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(manifest.map((x,i)=>String(i+1).padStart(2,'0')+' '+x.title+(x.scenario?' [scenario:'+x.scenario+']':'')).join('\n'));
