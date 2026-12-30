/* Curate named, actual material files. The explicit order matches the teaching brief. */
import fs from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
const dir=import.meta.dirname;
const read=async r=>JSON.parse((await fs.readFile(join(dir,r),'utf8')).replace(/^\uFEFF/,''));
const normalizeGrade=g=>{const s=String(g||'10,11').trim(),r=/^(\d+)[–—-](\d+)$/.exec(s);return r?Array.from({length:Number(r[2])-Number(r[1])+1},(_,i)=>Number(r[1])+i).join(','):s.replace(/\s/g,'');};
const geometry=(await read('geometry/geometry-manifest.json')).map(e=>({...e,grade:normalizeGrade(e.grade),section:'Планиметрия',subject:'geometry'}));
if(geometry.length!==6)throw Error('Expected six geometry examples');
const make=async(file,section,subject,topic,guide)=>{
 const doc=await read(file);const txt=doc.blocks.flatMap(b=>b.items||[]).filter(i=>i.kind==='text');
 if(!txt[0]?.source||!doc.blocks.flatMap(b=>b.items||[]).some(i=>['diagram','graph'].includes(i.kind)&&i.model))throw Error('Not a real editable lesson: '+file);
 return {file,title:doc.title,section,subject,grade:normalizeGrade(doc.grade),topic,prompt:txt[0].source,answer:txt.slice(1).map(x=>x.source).join('\n'),guide};
};
const graphs=await Promise.all([
 ['graph/01-parabola.qmaterial','Преобразования параболы','Измени коэффициенты a, b, c и проследи за вершиной и нулями.'],
 ['graph/02-sine.qmaterial','Преобразования синусоиды','Меняй a, b, c, d по одному и сравни амплитуду, период, фазу и смещение. Запусти анимацию параметра.'],
 ['graph/03-tangent-normal.qmaterial','Производная, касательная и нормаль','Перемещай связанную точку на графике и наблюдай касательную и нормаль.'],
 ['graph/04-integral.qmaterial','Площадь под графиком','Измени границы выделенной области и сравни численное приближение интеграла.']
].map(([file,topic,guide])=>make(file,'Графики','algebra',topic,guide)));
const physics=await Promise.all([
 ['11-ball03','Полёт тела под углом','Меняй скорость, угол и долю времени полёта; наблюдай траекторию и векторы.'],
 ['12-slope03','Наклонная плоскость','Измени угол, массу и μ; проследи порог скольжения и разложение сил.'],
 ['13-spring03','Колебания пружинного маятника','Меняй m, k, A и время — координата, сила и скорость пересчитываются.'],
 ['14-lever03','Рычаг и моменты сил','Подбери силы и плечи для нулевого суммарного момента.'],
 ['15-block03','Система блоков','Меняй обе массы и долю хода, сравни натяжение и ускорение.'],
 ['16-lens03','Построение изображения в линзе','Измени тип линзы, фокус, положение и высоту предмета.'],
 ['17-tir03','Полное внутреннее отражение','Увеличь угол с 30° до 50° в стекле и проследи, когда исчезает проходящий луч.'],
 ['18-mixed03','Смешанная электрическая цепь','Включай/выключай ключ, меняй ЭДС и сопротивления, сравни токи и напряжения.']
].map(([file,topic,guide])=>make('physics/'+file+'.qmaterial','Физика','physics',topic,'В решении выбери схему → «Изменить график / схему». '+guide)));
let stereo=[];
if(!process.argv.includes('--no-stereo')){
 const m=await read('stereo/stereo-manifest.json');
 stereo=await Promise.all(m.map(x=>make(x.file,'Стереометрия','geometry',x.topic,x.guide)));
 if(stereo.length<2)throw Error('Two verified stereo lessons expected');
}
const extras=await Promise.all([
 ['graph/05-polar.qmaterial','Полярные координаты','Измени параметр полярной кривой; проверь симметрию.'],
 ['graph/06-piecewise.qmaterial','Кусочные функции','Изменяй границы ветвей и следи за открытыми/закрытыми точками.'],
 ['graph/07-parametric.qmaterial','Параметрические кривые','Изменяй полуоси параметрического эллипса и рассматривай траекторию.']
].map(([file,topic,guide])=>make(file,'Графики','algebra',topic,guide)));
const blanks=[
 {title:'Практика: геометрия с нуля',section:'Практика',subject:'geometry',grade:'8,9',topic:'Геометрия с нуля',prompt:'Построй окружность, затем вписанный треугольник ABC, вершины которого связаны с окружностью. Измени радиус и перемести одну вершину.',answer:'Все три вершины остаются на окружности независимо от радиуса и центра.',guide:'Начни с чистого листа. Научные инструменты → Геометрия и физика → Связанные построения. Выбери окружность; затем треугольник и три точки на ободе.'},
 {title:'Практика: свои функции',section:'Практика',subject:'algebra',grade:'10,11',topic:'График с нуля',prompt:'Построй y = a·sin(bx + c) + d, изменяй четыре параметра. Сохрани график и открой его заново.',answer:'a меняет амплитуду, b — период, c — фазу, d — вертикальное смещение.',guide:'Научные инструменты → График функции. Введи формулу и настрой ползунки. Вставь график в решение.'},
 {title:'Практика: физическая схема и Ink',section:'Практика',subject:'physics',grade:'9,10',topic:'Физика с нуля',prompt:'Создай схему сил на наклонной плоскости. Измени угол и массу, затем добавь собственные стрелки и рукописные пояснения.',answer:'Вдоль плоскости mg sin α, перпендикулярно ей mg cos α.',guide:'Научные инструменты → Геометрия и физика → физические построения. Выбери наклонную плоскость, настрой параметры; допиши ответ пером.'}
];
const manifest=[...geometry,...graphs,...physics,...stereo,...extras,...blanks];if(manifest.filter(x=>x.file).length<20)throw Error('At least 20 real editable materials required');
await fs.writeFile(join(dir,'demo-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(manifest.map((x,i)=>String(i+1).padStart(2,'0')+' '+x.title).join('\n'));
