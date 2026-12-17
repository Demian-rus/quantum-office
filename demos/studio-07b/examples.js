// The acceptance builder provides the same handwritten alphabet as STUDIO-07A.
async function professionalExamples(){
 Object.assign(glyph,{
  'o':glyph['о'],
  'α':'M8 3Q4 14 1 9C-1 4 5 0 6 6Q7 11 9 10','β':'M1 13C0 0 4 -2 7 1Q9 5 4 5C13 6 6 14 2 9',
  's':'M7 4C3 1 -2 6 5 7C10 8 4 12 1 9','i':'M4 3L4 10M4 0L4 0.3','n':'M1 10V3L1 7Q7 -2 7 10',
  'I':'M1 0H7M4 0V10M1 10H7','U':'M1 0Q0 21 8 0','R':'M1 10V0C10 -1 10 5 1 5L8 10','S':'M8 1C3 -3 -3 3 4 5S8 12 1 9',
  '(': 'M6 0Q0 5 6 11',')':'M2 0Q8 5 2 11','°':'M4 0C0 0 0 4 4 4C7 4 7 0 4 0',
  'Л':'M0 10Q2 10 3 0H7V10','Ф':'M4 0V10M4 2C-2 2 -2 8 4 8S10 2 4 2','Э':'M1 1C10 -4 10 14 1 9M3 5H8',
  'Е':'M8 0H1V10H8M1 5H7','Я':'M8 10V0C-2 0 1 6 8 6M5 6L1 10','ю':'M1 3V10M1 6H4M6 3C2 3 2 10 6 10S10 3 6 3',
  'р':'M1 3V13M1 6C4 -1 11 5 6 9Q4 11 1 9','Х':'M1 0L8 10M8 0L1 10','ы':'M1 3L1 10Q6 10 5 7Q4 6 1 6M8 3V10',
  'Ч':'M1 0Q0 8 8 4M8 0V10','З':'M1 1C7 -2 10 3 4 5C11 5 7 13 1 9','Ж':'M1 0L9 10M5 0V10M9 0L1 10','о':'M5 3C0 2 -1 11 4 10C8 10 9 3 5 3'
 });
 const orange='#cb611e',slate='#637694',violet='#7849b4',ice='#ddf2ff',cream='#fff0bb';
 const draw=(kind,points,color=navy,fill=null,opts={})=>push({tool:'shape',shape:'art',...QuantumInkAppearance.defaults,kind,points,color,widthMm:.65,fill,fillAlpha:1,lineStyle:'solid',...opts});
 const box=(x,y,w,h,fill,second=fill)=>draw('roundRect',[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],fill,fill,{paint:'linear',second,widthMm:.2});
 const arrow=(x,y,u,v,c,widthMm=1.1)=>draw('arrow',[[x,y],[u,v]],c,null,{head:'solid',widthMm});
 const dash=(x,y,u,v,c)=>draw('line',[[x,y],[u,v]],c,null,{lineStyle:'dash',widthMm:.45});
 const flat=(x,y,w,c,h=10)=>push({points:[[x,y],[x+w*.55,y-.4],[x+w,y+.25]],color:c,widthMm:h,captureScale:4,tool:'flat',profile:'flat-v1',angle:87,opacity:.6,pressure:[.5,.5,.5]});
 function write(...args){
  const index=page.strokes.length,groupId=materialId();text(...args);
  for(const s of page.strokes.slice(index))s.groupId=groupId;
 }
 function title(num,label,name,w){
  box(14,11,15,10,navy,blue);write(num,17.5,13,8,'#ffffff',5.3);write(label,35,13,label.length*4,teal,5);
  line(35+label.length*4+7,16,282,16,'#bdd6d7');
  flat(14,37,w*.58,gold,7);const index=page.strokes.length;
  write(name,14,26,w,navy,12);
  for(const s of page.strokes.slice(index))Object.assign(s,{tool:'brush',profile:'brush-v1',angle:45,opacity:1,widthMm:1.75,pressure:s.points.map((_,i)=>.49+.45*Math.sin(i*Math.PI/s.points.length))});
 }
 const forces=start('Силы и движение','Ускорение на наклонной плоскости',['динамика','векторы']);
 title('01','Механика','Наклонная плоскость',160);
 write('Трение отсутствует',16,49,85,teal,6);
 draw('triangle',[[19,149],[149,84],[149,149]],navy,'#bddced',{paint:'linear',second:'#f0faff',angle:90});
 draw('triangle',[[19,149],[149,84],[149,149]],navy,blue,{paint:'diagonal',angle:58,spacing:3.3,hatchWidth:.2,fillAlpha:.32});
 draw('arc',[[43,149],[42.36,143.5],[40.46,138.27]],orange,null,{widthMm:.85});
 write('α',46,139,8,orange,7);
 const body=[[65,102],[97,86],[107,106],[75,122]];
 draw('rectangle',body,blue,'#fffada',{paint:'radial',second:'#f6aa37',angle:235,widthMm:.9});
 arrow(86,104,104,68,teal);write('N',108,62,7,teal,8);
 dash(68,113,86,149,violet);dash(104,140,86,149,violet);
 arrow(86,104,68,113,violet,.85);arrow(86,104,104,140,violet,.85);
 arrow(86,104,86,149,red);write('mg',69,138,13,red,7);
 draw('circle',[[84.5,102.5],[87.5,102.5],[87.5,105.5],[84.5,105.5]],navy,navy);
 arrow(59,109,26,125.5,blue);write('a',29,111,8,blue,7);
 write('Куда направим ось?',164,52,109,blue,7);
 write('Вниз вдоль склона.',164,67,92,navy,6);
 write('Силу тяжести разложим',164,86,115,navy,6);
 write('на две составляющие.',164,98,107,navy,6);
 flat(164,121,94,pale,11);write('N = mg cos α',165,115,89,teal,8);
 write('ma = mg sin α',165,136,97,violet,8);
 box(14,163,268,33,'#e0f6f1','#f4faff');
 write('a = g sin α',23,172,80,blue,10);write('Масса не влияет на ускорение.',117,174,151,navy,6.6);
 const math=start('Теорема Пифагора','Доказательство через площади',['геометрия','доказательство']);
 title('02','Геометрия','Теорема Пифагора',143);
 write('Один квадрат, два способа найти площадь',16,48,193,navy,6);
 const A=[28,74],B=[134,74],C=[134,180],D=[28,180],E=[96,74],F=[134,142],G=[66,180],H=[28,112];
 for(const [i,p] of [[A,E,H],[B,F,E],[C,G,F],[D,H,G]].entries()){
  draw('triangle',p,navy,i%2?'#a1dfd3':'#abdbff',{paint:'linear',second:i%2?'#edfff8':'#edf8ff',angle:i*90});
 }
 draw('polygon',[E,F,G,H],violet,'#fff6bb',{paint:'radial',second:'#ffcb68',angle:240,widthMm:.9});
 draw('rightAngle',[[34,74],A,[28,80]],navy);
 draw('rightAngle',[[90.56,77.04],E,[99.04,79.44]],violet);
 dash(28,112,134,142,slate);
 write('a',57,62,7,blue);write('b',111,62,7,teal);write('b',15,87,7,teal);write('a',15,142,7,blue);
 write('c',57,82,7,violet);write('c²',73,111,15,violet,9);
 write('Снаружи',153,69,55,teal,7.5);write('S = (a + b)²',154,84,89,navy,8);
 write('Внутри',153,106,47,teal,7.5);write('S = c² + 4 · ab / 2',154,121,123,navy,8);
 write('Сократим 2ab',153,144,82,blue,7);
 flat(152,174,125,gold,15);write('a² + b² = c²',154,165,115,navy,11);
 write('Острые углы в сумме дают 90°.',20,190,131,slate,5.2);
 const mix=start('Закон Ома','Зависимость силы тока от напряжения',['физика','электричество']);
 title('03','Электричество','Закон Ома для участка цепи',213);
 write('Резистор и амперметр',17,51,98,teal,6);
 write('График при R = 2 Ом',163,51,95,blue,6);
 const wire=(x,y,u,v)=>obj('line',x,y,u,v,navy);
 const circuit=[wire(50,65,112,65),obj('ammeter',112,25,192,105,blue,'none',4),wire(192,65,260,65),
  obj('resistor',260,25,425,105,teal,'#d4f4e8',4),wire(425,65,470,65),wire(470,65,470,255),
  wire(470,255,360,255),obj('battery',160,200,360,310,red,'none',4),wire(160,255,50,255),wire(50,255,50,65)];
 insert(await inkStageVector('diagram',circuit),11,65,137);
 insert(await inkStageVector('graph',{...qwGraphDefault(),xmax:7,ymax:4,xlabel:'U, В',ylabel:'I, А',points:[0,2,4,6].map(x=>({x,y:x/2}))}),153,63,131);
 arrow(24.17,121,24.17,94,red);write('I',29,104,6,red,7);
 write('R',98,69,6,teal,7);write('+',60,121,6,red);write('−',91,121,6,blue);
 write('Ток идёт от + к − по внешней цепи.',16,149,131,slate,5.3);
 write('При 6 В ток равен 3 А.',164,149,107,blue,6);
 box(14,166,268,30,'#ddf4f8','#f4faff');write('I = U / R',23,174,65,teal,9);
 write('Удвоим напряжение → ток удвоится.',100,176,171,navy,6.1);
 for(const doc of [forces,math,mix])await materialCheckImages(materialValidate(doc));
 return [forces,math,mix,qoIllustrationDocument('diagram',circuit,{title:'Цепь с амперметром'})];
}
