// Rebuild the two authored examples from ordinary, editable Material/Diagram records.
import fs from 'node:fs/promises';
import {qs2NewNode,qs2TriangleFrame} from '../../../src/core/scientific-geometry.js';
const directory=new URL('./',import.meta.url),ink='#2e475b',teal='#15817a',blue='#3b64a0',orange='#a35430';
const title1='Треугольник: высота, медиана и окружность',title2='Секущая и хорда: что сохраняет середина?';
const vertices=[[192,60,'A'],[137,225,'B'],[350,225,'C']].map(([x,y,label])=>({x,y,label}));
const triangle={id:'sw2-triangle',kind:'triangle',vertices,edgeLabels:['','',''],x:137,y:60,x2:350,y2:225,label:'',style:{stroke:ink,width:2.5,fill:'none'}};
const related=(op,id,label='',style={})=>({...qs2NewNode(op,triangle.id,id),...qs2TriangleFrame(vertices,op),label,style:{stroke:ink,width:1.55,...style},rotation:0});
const tri=[related('circumcircle','sw2-circle','',{stroke:'#588782',width:1.4,fill:'none'}),triangle,related('median','sw2-median','',{stroke:blue,width:2.3}),related('altitude','sw2-altitude','',{stroke:orange,width:2.3}),related('sideMidpoint','sw2-M','M',{stroke:blue,width:2}),related('altitudeFoot','sw2-H','H',{stroke:orange,width:2}),related('circumcenter','sw2-O','O',{stroke:teal,width:2}),{kind:'rightAngleMark',id:'sw2-right',x:192,y:215,x2:202,y2:225,label:'',sideRefs:[{id:'sw2-triangle',edge:1,sign:1},{id:'sw2-altitude',edge:0,sign:-1}],size:10,style:{stroke:orange,width:1.35}}];
const c={id:'sw2-c',kind:'circle',x:142,y:42,x2:382,y2:282,label:'',style:{stroke:teal,width:2,fill:'none'}},l={id:'sw2-l',kind:'line',x:85,y:210,x2:441,y2:210,label:'',style:{stroke:ink,width:1.9}};
const root=Math.sqrt(120**2-48**2),points=[0,1].map((branch)=>({...qs2NewNode('intersection',l.id,branch?'sw2-Q':'sw2-P',0,c.id,branch),label:branch?'Q':'P',x:262+(branch?1:-1)*root,x2:262+(branch?1:-1)*root,y:210,y2:210,rotation:0,style:{stroke:orange,width:2}}));
const sec=[c,l,...points,{...qs2NewNode('circleCenter',c.id,'sw2-centre'),x:262,y:162,x2:262,y2:162,label:'O',rotation:0,style:{stroke:teal,width:2}}];
const put=async(name,id,title,tags,prompt,model,caption,explain)=>{
 const stamp='2026-12-25T00:00:00.000Z',doc={format:'quantum-office-material',version:1,id,type:'mini',title,tags,subject:'Геометрия',grade:'8–9',topic:tags[0],createdAt:stamp,updatedAt:stamp,blocks:[
  {id:id+'-drawing',title:'Построение',items:[{id:id+'-problem',kind:'text',source:prompt},{id:id+'-diagram',kind:'diagram',model,caption,width:94,align:'center',drawing:'geometry'}]},
  {id:id+'-explanation',title:'Проверка',items:[{id:id+'-solution',kind:'text',source:explain}]}]};
 await fs.writeFile(new URL(name,directory),JSON.stringify(doc,null,2)+'\n','utf8');
};
await put('Triangle-laboratory.qmaterial','sw2-triangle-lab',title1,['Планиметрия','Связанные построения','Медиана','Высота','Окружность'],'Синим проведена медиана AM, медным цветом — высота AH. Перемещайте вершину A: когда обе линии совпадут? Может ли точка H выйти за пределы стороны BC?',tri,'Выберите треугольник и потяните кружок вершины. Окружность, её центр O, высота, медиана и их основания зависят от координат треугольника.','Прямая AM перпендикулярна BC тогда и только тогда, когда A принадлежит серединному перпендикуляру к BC: в этом случае AB = AC. Если угол B или C тупой, основание высоты лежит на продолжении стороны. Для вырожденного треугольника описанная окружность не определена.');
await put('Secant-laboratory.qmaterial','sw2-secant-lab',title2,['Пересечения','Хорда','Касательная'],'Секущая пересекает окружность в P и Q. Перемещайте секущую параллельно самой себе и сравнивайте длину хорды с расстоянием от центра O до прямой. Когда P и Q сливаются?',sec,'P и Q связаны с окружностью и отрезком секущей. При касании остаётся одна точка, вне окружности обе точки скрыты.','Пусть R — радиус, d — расстояние от O до прямой. Если отрезок содержит обе точки и d < R, длина хорды равна 2√(R² − d²). При d = R остаётся единственная точка касания; при d > R пересечений нет.');
