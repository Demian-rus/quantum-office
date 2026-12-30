import fs from 'node:fs/promises';
import {qs3Node,qs2NewNode} from '../../../src/core/scientific-geometry.js';
import {qwValidateDiagram} from '../../../src/core/work-model.js';
const green='#197872',blue='#315e93',ink='#294357',rust='#a7532e',plum='#795181',faint='#7d8b94',date='2026-12-25T00:00:00.000Z';
const d=(op,id,refs=[],opts={},color=ink)=>{const o=qs3Node(op,id,refs,opts);o.style={...o.style,stroke:color};return o;};
const P=(id,x,y,label=id)=>d('freePoint',id,[],{x,y,label},green);
const on=(id,deg,label=id)=>d('onCircle',id,['circ'],{t:Math.PI*deg/180,label},green);
const aux=(kind,ref,id,i=0,color=rust,label='')=>({...qs2NewNode(kind,ref,id,i),label,style:{stroke:color,width:1.75,fill:'none'}});
const line=(id,a,b,color=ink)=>d('segment2',id,[a,b],{},color);
const T=(id,refs,color=ink)=>d('triangle3',id,refs,{},color);
const O=P('O',258,158),circ=d('circleRadius','circ',['O'],{radius:106},blue),u={unit:'см',pxPerUnit:34};
const triPoints=[P('A',192,52),P('B',117,238),P('C',385,228)];
const records=[
 ['01-inscribed-triangle','Треугольник на окружности','Окружность и вписанный треугольник','Двигайте A, B и C вдоль окружности. Можно ли сделать угол ABC прямым, не меняя радиус?','Да: A и C должны оказаться концами диаметра, B не совпадает с ними.','Выберите окружность и измените радиус; A, B и C остаются на ней. Перемещая любую вершину, следите за углом ABC.',[circ,T('tri',['A','B','C']),{...d('angle3','beta',['A','B','C'],{},rust),measurement:u},O,on('A',-112),on('B',139),on('C',26)]],
 ['02-thales','Теорема Фалеса: равные отрезки','Теорема Фалеса','На одной стороне угла OA = AB. Из A и B проведены параллели до второй стороны в C и D. Сохранится ли OC = CD, если перемещать A или C?','Да, из параллельности AC и BD следует OA/OB = OC/OD = 1/2.','Перетащите A или C. B получается гомотетией с коэффициентом 2, а D является пересечением второго луча с параллелью через B.',[
  d('ray2','upper',['O','A'],{},faint),d('ray2','lower',['O','C'],{},faint),line('ac','A','C',blue),
  d('parallelThrough','bd',['ac','B'],{},blue),P('O',68,216),P('A',195,151),P('C',182,232),
  d('homothetyPoint','B',['A','O'],{factor:2,label:'B'},rust),d('intersection','D',['lower','bd'],{label:'D'},rust)
 ]],
 ['03-cevians','Три линии из вершины','Высота, медиана и биссектриса','Как расположить A относительно BC, чтобы высота AH, медиана AM и биссектриса AL совпали?','В невырожденном треугольнике это происходит тогда и только тогда, когда AB = AC.','Проверьте это перемещением зелёной вершины A. Синяя линия идёт к середине, медная перпендикулярна основанию, фиолетовая делит угол.',[
  T('tri',['A','B','C']),aux('median','tri','am',0,blue),aux('altitude','tri','ah',0,rust),aux('internalBisector','tri','al',0,plum),aux('sideMidpoint','tri','m',0,blue,'M'),aux('altitudeFoot','tri','h',0,rust,'H'),...triPoints
 ]],
 ['04-two-circles','Два центра треугольника','Вписанная и описанная окружности','Центр O описанной окружности и центр I вписанной окружности находятся внутри треугольника. Всегда ли это останется верно?','I всегда внутри невырожденного треугольника. O в тупоугольном треугольнике снаружи, в прямоугольном лежит на середине гипотенузы.','Потяните вершину так, чтобы один угол стал тупым. Синяя окружность проходит через все вершины, зелёная касается сторон.',[
  aux('circumcircle','tri','circ',0,blue),aux('incircle','tri','inc',0,green),T('tri',['A','B','C']),aux('circumcenter','tri','o',0,blue,'O'),aux('incenter','tri','i',0,green,'I'),...triPoints
 ]],
 ['05-tangent-secant','Касательная и секущая','Хорда, секущая и касательная','Передвигайте секущую через S и T относительно окружности. Сколько общих точек может быть у прямой и окружности?','Две, одна или ни одной. Касательная в K перпендикулярна радиусу OK.','У секущей SТ редактируются оба конца. Красная касательная следует за K по окружности. Вне пересечения точки X, Y скрываются, а не остаются на старом месте.',[
  circ,d('line2','sec',['S','T'],{},blue),line('rad','O','K',green),d('tangentAt','tan',['circ','K'],{},rust),
  d('intersection','X',['sec','circ'],{branch:0,label:'X'},blue),d('intersection','Y',['sec','circ'],{branch:1,label:'Y'},blue),
  O,on('K',-60),P('S',69,198),P('T',444,193)
 ]],
 ['06-similarity','Подобие с поворотом','Подобие треугольников','Треугольник KLM получен поворотом ABC вокруг O и гомотетией с коэффициентом 1,6. Во сколько раз изменилась площадь?','Площадь увеличилась в 1,6² = 2,56 раза. Углы остались равными, а длины выросли в 1,6 раза.','Потяните A, B или C. Для обеих фигур установлен один масштаб. Коэффициент и угол одинаковы у всех трёх вершин образа.',[
  {...T('tri',['A','B','C']),measurement:u},{...T('image',['K','L','M'],blue),measurement:u},
  P('O',181,209),P('A',210,104),P('B',195,177),P('C',264,182),
  ...['K','L','M'].map((id,i)=>d('similarPoint',id,[['A','B','C'][i],'O'],{factor:1.6,angle:-65,label:id},blue))
 ]]
];
const manifest=[];
for(const [id,title,topic,prompt,answer,guide,raw] of records){
 const file=id+'.qmaterial',model=qwValidateDiagram(raw),recordId='sw3-'+id;
 if(model.some(o=>o.geometryValid===false))throw Error('Undefined authored shape: '+id);
 await fs.writeFile(new URL(file,import.meta.url),JSON.stringify({format:'quantum-office-material',version:1,id:recordId,type:'mini',title,tags:['Динамическая геометрия',topic],subject:'Геометрия',grade:'8–9',topic,createdAt:date,updatedAt:date,blocks:[{id:recordId+'-b',title:'Исследование',items:[{id:recordId+'-p',kind:'text',source:prompt},{id:recordId+'-d',kind:'diagram',model,caption:guide,width:94,align:'center',drawing:'geometry'}]},{id:recordId+'-solution',title:'Вывод',items:[{kind:'text',id:recordId+'-r',source:answer}]}]},null,2)+'\n');
 manifest.push({file:'geometry/'+file,title,grade:'8–9',topic,prompt,answer,guide});
}
await fs.writeFile(new URL('geometry-manifest.json',import.meta.url),JSON.stringify(manifest,null,2)+'\n');
