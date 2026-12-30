// Isolated acceptance copy. Reuse 07B's editable handwriting and the library example.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const source=readFileSync('Quantum-Office.html','utf8');
const common=readFileSync('demos/studio-07a/examples.js','utf8').split(' const forces=start(');
const pro=readFileSync('demos/studio-07b/examples.js','utf8');
if(common.length!==2||!pro.includes('return [forces,math,mix,'))throw Error('Example helpers changed');
function notebook(){
 const P=QuantumInkPaper,doc=start('Скорость и путь','Читаем график скорости',['кинематика','полотно']);
 const area=(x,y,width,height,kind,background)=>({id:materialId(),x,y,width,height,style:{...P.preset(kind),background}});
 function layout(format,orientation,kind,regions=[]){
  const next=P.apply(page,{version:1,format,orientation,style:P.preset(kind),regions});
  item.model.pages[item.model.pages.indexOf(page)]=page=next;
 }
 function more(){page={id:materialId(),grid:false,strokes:[]};item.model.pages.push(page)}
 function script(str,x,y,w,c,h,profile='brush'){
  const n=page.strokes.length;write(str,x,y,w,c,h);
  for(const s of page.strokes.slice(n))Object.assign(s,{tool:profile,profile:profile+'-v2',widthMm:h*.15,opacity:1,angle:42,pressure:s.points.map((_,i)=>.54+.34*Math.sin(i*Math.PI/s.points.length))});
 }
 layout('A4','landscape','blank',[area(14,64,117,86,'grid','#f4faff'),area(142,64,141,86,'millimetre','#fffaf2'),area(14,161,269,35,'color','#dff6ed')]);
 script('Скорость и путь',14,12,138,navy,12);
 write('01',262,14,16,teal,8);line(14,32,283,32,teal);
 write('Тело движется равномерно.',14,41,134,navy,6.6);
 write('Найдём путь за 4 с.',158,41,100,blue,6.6);
 write('Дано',23,72,31,teal,7.5);write('v = 3 м/с',24,91,67,navy,8);
 write('t = 4 с',24,108,52,navy,8);line(23,124,111,124,blue);write('S = ?',24,131,38,blue,8);
 draw('rectangle',[[163,85],[243,85],[243,133],[163,133]],blue,'#65c5dc',{fillAlpha:.36,widthMm:.35});
 arrow(163,133,271,133,navy,.6);arrow(163,133,163,72,navy,.6);
 line(163,85,263,85,blue);dash(243,85,243,133,blue);
 write('v, м/с',170,70,30,blue,5.4);write('t, с',259,137,19,navy,5);
 write('0',155,135,4,navy,5);write('3',154,82,5,blue,5.5);write('4',240,136,5,blue,5.5);
 script('S',196,101,12,teal,11,'nib');
 script('S = vt = 12 м',23,172,99,teal,9);write('Путь равен площади под графиком.',133,174,142,navy,5.6);
 more();layout('A5','portrait','ruled');
 script('Два участка',12,13,104,blue,11,'nib');write('Первые 4 с',13,39,62,navy,6.5);
 write('v = 3 м/с',13,55,61,teal,7);write('Затем ещё 2 с',13,79,80,navy,6.5);
 write('v = 6 м/с',13,95,61,teal,7);
 write('Сложим пути',13,119,72,navy,6.5);write('S = 3 · 4 + 6 · 2',13,136,104,blue,7);
 flat(12,172,95,gold,12);script('S = 24 м',14,163,80,teal,10);
 more();layout('A3','landscape','dots');
 script('Средняя скорость',20,17,210,navy,16);write('03',378,20,19,teal,10);
 write('Сравним площади двух прямоугольников.',20,55,245,blue,9);
 for(const [x,w,h,c] of [[48,160,63,'#7cbee7'],[208,80,126,'#87cfb1']])
  draw('rectangle',[[x,219-h],[x+w,219-h],[x+w,219],[x,219]],navy,c,{fillAlpha:.58});
 arrow(48,219,334,219,navy,1);arrow(48,219,48,80,navy,1);
 write('v, м/с',60,87,46,navy,8);write('t, с',322,227,29,navy,8);
 write('3',30,152,8,navy,8);write('6',30,89,8,navy,8);write('4',204,226,8,navy,8);write('6',284,226,8,navy,8);
 write('12 м',97,179,50,navy,10);write('12 м',224,151,47,navy,10);
 dash(48,135,314,135,red);write('4 м/с',321,129,54,red,10);
 flat(20,271,193,pale,14);script('24 м / 6 с = 4 м/с',21,260,190,teal,12);
 return doc;
}
const fixtures=common[0]+pro.replace('return [forces,math,mix,',()=>notebook.toString()+'\n return [notebook(),forces,math,mix,')+'\nreturn professionalExamples();\n}';
const start='s.mounting=(async()=>{';
if(source.split(start).length!==2)throw Error('Studio entry point changed');
const html=source.replaceAll('quantum-ink.tools.v2','quantum-studio-07b1.tools').replaceAll('quantum-office-materials','quantum-studio-07b1-demo')
 .replaceAll("'quantum-office-bank'","'quantum-studio-07b1-bank'")
 .replaceAll('quantum-office.education-session.v1','quantum-studio-07b1.view')
 .replace(start,()=>start+'\n'+fixtures+`
 if(!localStorage.getItem('studio-07b1.seeded')){
  if(!(await materialStore('list',{scope:'all'})).length)await materialStore('restore',{documents:await studioInkExamples()});
  localStorage.setItem('studio-07b1.seeded','1');
 }
 `);
const end=html.lastIndexOf('</body>'),out='evidence/studio07b1';
mkdirSync(out,{recursive:true});
writeFileSync(out+'/Quantum-Office-STUDIO-07B.1.html',html.slice(0,end)+'<script>route("studio")</script>'+html.slice(end));
copyFileSync('docs/STUDIO-07B.1.md',out+'/START.md');
