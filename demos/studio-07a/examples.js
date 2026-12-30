// Synthetic, editable pen trajectories. These fixtures never enter the product bundle.
async function studioInkExamples(){
 const navy='#183356',blue='#2167ca',teal='#008573',red='#d34a36',gold='#ffd76b',pale='#b9eedf';
 const glyph={
 'Ч':'M1 0Q0 8 8 4M8 0V10','ё':'M1 7Q8 6 6 4C3 1 -1 8 3 10Q5 11 7 8M2 1L2 1.1M6 1L6 1.1',
 'а':'M6 4Q2 1 1 6T6 6M6 3L6 9Q6 10 8 9','б':'M7 0Q1 1 1 5Q0 11 5 9Q9 5 5 4Q2 4 1 7',
 'в':'M1 9C-1 0 7 0 6 4Q5 6 1 6Q8 4 7 8Q5 11 1 9','г':'M1 10L1 3L7 3',
 'д':'M0 9Q3 7 3 3L7 3L7 9M0 12L0 9L9 9L9 12','е':'M1 7Q8 6 6 4C3 1 -1 8 3 10Q5 11 7 8',
 'ж':'M1 3L9 10M5 3V10M9 3L1 10','з':'M1 4C6 0 9 5 3 6C10 6 6 13 1 9',
 'и':'M1 3Q0 17 7 3Q6 10 8 10','й':'M1 3Q0 17 7 3Q6 10 8 10M3 0Q5 3 7 0',
 'к':'M1 3V10M7 3L1 7L7 10','л':'M0 10Q2 9 3 3L5 3L7 10','м':'M0 10L1 3L4 8L7 3L8 10',
 'н':'M1 3V10M7 3V10M1 7L7 6','о':'M5 3C0 2 -1 11 4 10C8 10 9 3 5 3','п':'M1 10V3L7 3V10',
 'р':'M1 3V13M1 6C4 -1 11 5 6 9Q4 11 1 9','с':'M7 4C4 0 -1 7 2 9Q4 11 7 9',
 'т':'M0 3L8 3M4 3L4 10','у':'M1 3Q1 15 7 3C7 9 5 16 0 12','ф':'M5 0L5 13M5 4C0 1 -1 11 5 9C11 11 11 2 5 4',
 'х':'M1 3L7 10M7 3L1 10','ц':'M1 3V10H7V3M7 10H9V13','ч':'M1 3Q0 9 7 6M7 3V10',
 'ш':'M1 3V10H9V3M5 3V10','щ':'M1 3V10H9V3M5 3V10M9 10H11V13','ы':'M1 3L1 10Q6 10 5 7Q4 6 1 6M8 3V10',
 'ь':'M1 3L1 10Q8 10 6 7Q5 6 1 6','я':'M7 10V3Q0 3 2 6Q3 7 7 7M5 7L1 10','э':'M1 4C8 0 9 12 1 9M3 6H6',
 'С':'M8 1C2 -3 -3 11 5 10L8 9','Р':'M1 10V0Q9 -1 8 3Q7 6 1 6','Т':'M0 0H9M5 0V10','К':'M1 0V10M8 0L1 6L8 10',
 'Н':'M1 0V10M8 0V10M1 5H8','П':'M1 10V0H8V10','Б':'M8 0H1V10C10 11 10 4 1 5','Г':'M1 10V0H8',
 'З':'M1 1C7 -2 10 3 4 5C11 5 7 13 1 9','М':'M0 10L1 0L5 7L8 0L9 10','Д':'M0 9Q3 8 3 0H7V9M0 12V9H9V12',
 'В':'M1 10V0Q9 -1 7 3Q6 5 1 5Q9 4 8 8Q7 11 1 10','О':'M5 0C0 0 -1 10 4 10C9 10 11 0 5 0',
 'А':'M0 10L4 0L8 10M2 6H6','У':'M0 0L5 7M9 0L3 10','И':'M1 0V10L8 0V10',
 'F':'M1 10V0H8M1 5H6','N':'M1 10V0L8 10V0','m':'M1 3V10Q3 -3 5 10Q8 -3 9 10','g':'M7 4C1 0 -2 11 4 9L7 6M7 3Q8 16 1 12',
 'v':'M1 3L3 10Q7 5 7 3','t':'M3 0Q1 13 6 9M0 4H6','a':'M6 4Q2 1 1 6T6 6M6 3L6 9Q6 10 8 9',
 'b':'M1 0V10C10 10 8 0 1 5','c':'M7 4C4 0 -1 7 2 9Q4 11 7 9','x':'M1 3L7 10M7 3L1 10','Δ':'M0 10L4 0L9 10Z',
 '0':'M5 0C0 0 -1 10 4 10C9 10 10 0 5 0','1':'M1 3L5 0V10','2':'M1 3C2 -3 13 0 1 10H8','3':'M1 1C7 -2 10 3 4 5C11 5 7 13 1 9',
 '4':'M5 0L0 7H8M6 3V10','5':'M8 0H2L1 5C9 1 10 13 1 9','6':'M7 0C0 1 -1 12 5 10C10 8 6 2 1 6',
 '8':'M4 5C-3 1 9 -3 7 2C6 5 1 5 1 8C1 12 12 10 4 5','9':'M7 4C8 -2 0 -1 1 4Q2 8 7 4L4 10',
 '+':'M1 5H8M4 2V9','−':'M1 5H8','=':'M1 4H8M1 7H8','/':'M1 11L7 0','²':'M3 1Q7 -2 6 1L3 4H7',
 '·':'M3 5L3.2 5.2',',':'M2 9L1 12','.':'M2 9L2.3 9.2',':':'M2 4L2.2 4M2 9L2.2 9',
 '?':'M1 2C3 -2 10 0 6 4L4 6V7M4 10L4.1 10','→':'M0 5H10M7 2L10 5L7 8'
 };
 let item,page;
 function start(title,topic,tags,orientation='landscape'){
  const doc=materialNew('handwriting',orientation);Object.assign(doc,{title,topic,tags});
  item=doc.blocks[0].items[0];page=item.model.pages[0];return doc;
 }
 const push=o=>page.strokes.push({id:materialId(),...o});
 const pen=(points,color,widthMm,highlight=false)=>push({points,color,widthMm,captureScale:4,tool:highlight?'marker':'pen',profile:highlight?'shared-smooth-centerline-v1':'adaptive-pen-v1',...(highlight?{opacity:.55}:{})});
 const mark=(x,y,w,c=gold,h=8)=>pen([[x,y],[x+w*.48,y+.3],[x+w,y-.6]],c,h,true);
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 function text(str,x,y,w,color=navy,h=7){
  const advance=ch=>'.,:·'.includes(ch)?4:ch===' '?5:'шщжфmΔ→'.includes(ch)?11:9;
  const scale=w/[...str].reduce((n,ch)=>n+advance(ch),0);
  for(const [i,ch] of [...str].entries()){
   if(ch!==' '){
    if(!glyph[ch])throw Error('Нет буквы '+ch);
    for(const line of glyph[ch].split('M').slice(1)){
     path.setAttribute('d','M'+line);const length=path.getTotalLength(),count=Math.ceil(length/1.05),points=[];
     for(let j=0;j<=count;j++){
      const p=path.getPointAtLength(j*length/count);
      points.push([+(x+scale*(p.x+.16*(10-p.y))).toFixed(2),+(y+h*(p.y*.1+.025*Math.sin(i*2))).toFixed(2)]);
     }
     pen(points,color,Math.max(.5,h*.087));
    }
   }
   x+=advance(ch)*scale;
  }
 }
 const shape=(shape,x,y,u,v,color,widthMm=.7,fill=null)=>push({tool:'shape',shape,points:[[x,y],[u,v]],color,widthMm,fill});
 const line=(x,y,u,v,c=teal)=>shape('line',x,y,u,v,c,.55);
 function insert(entry,x,y,width){
  item.resources.push(entry);const resource=entry.ref;
  push({tool:'image',resource,x,y,width,height:width*resource.height/resource.width,rotation:0,crop:{left:0,top:0,right:1,bottom:1}});
 }
 const obj=(kind,x,y,x2,y2,stroke,fill='none',width=3)=>({kind,x,y,x2,y2,label:'',style:{stroke,fill,width}});
 function head(n,label,title,w){
  text(n,15,10,9,teal,5);line(29,13,39,13);text(label,44,10,53,teal,5);
  mark(18,34,w*.57,gold,9);text(title,15,23,w,navy,12);
 }
 const forces=start('Силы в механике','Второй закон Ньютона',['физика','динамика']);
 head('01','Механика','Силы в механике',118);
 text('Брусок скользит вправо',16,49,109,blue,6.6);
 const block=[obj('line',18,198,500,198,navy),obj('rect',176,119,330,197,blue,'#cee5fc')];
 for(let i=30;i<500;i+=23)block.push(obj('line',i,201,i-12,214,'#7992af',undefined,1.8));
 insert(await inkStageVector('diagram',block),9,64,142);
 const arrow=(x,y,u,v,c)=>shape('arrow',x,y,u,v,c,1.05);
 arrow(78,107,78,73,teal);arrow(78,107,78,141,red);arrow(78,107,133,107,blue);arrow(78,107,47,107,red);
 text('N',82,72,8,teal,8);text('mg',82,135,13,red,7);text('F',127,94,7,blue,8);
 text('F',35,94,6,red,7);text('тр',41,99,8,red,4);
 text('Что действует?',165,50,88,teal,8);
 for(const [i,l,t,c] of [[0,'N','реакция опоры',teal],[1,'mg','сила тяжести',red],[2,'F','сила тяги',blue],[3,'Fтр','сила трения',red]]){
  const y=70+i*18;if(i===3){text('F',165,y,6,c);text('тр',172,y+5,9,c,4);}else text(l,165,y,l.length*6,c);text(t,194,y,t.length*5.25);
 }
 line(165,141,274,141);text('По вертикали',165,148,62,navy,6);text('N = mg',233,148,40,teal,7);
 mark(18,178,111,pale,14);text('ma = F − F',17,171,87,navy,10);text('тр',105,178,13,navy,5);
 text('Ось x направим вправо',161,173,110,blue,6.5);arrow(161,187,269,187,blue);
 page={id:materialId(),grid:true,strokes:[]};item.model.pages.push(page);
 head('02','Механика','Как найти ускорение?',168);
 text('Дано',16,52,30,teal,8);text('m = 2 кг',16,72,52);text('F = 8 Н',16,90,44,blue);text('F',16,108,7,red);text('тр',23,113,9,red,4);text('= 2 Н',36,108,36,red);
 line(16,125,83,125);text('a = ?',16,136,35);
 text('Проекции сил на ось x',109,52,121,teal,8);
 arrow(138,87,242,87,blue);arrow(138,87,112,87,red);text('8 Н',213,71,20,blue);text('2 Н',108,71,19,red);
 text('ma = 8 Н − 2 Н = 6 Н',110,103,136);
 mark(112,139,145);text('a = 6 Н / 2 кг = 3 м/с²',109,131,160,navy,10);
 text('Скорость растёт',110,166,89,teal,7);
 const math=start('Теорема Пифагора','Прямоугольный треугольник',['геометрия','построение']);
 head('01','Геометрия','Теорема Пифагора',140);
 const triangle=[obj('rightTriangle',80,35,440,305,blue,'#dfecfd',4),obj('dashed',80,305,209.6,132.2,teal)];
 insert(await inkStageVector('diagram',triangle),8,49,142);
 text('a = 3',9,89,19,blue,5.5);text('b = 4',61,141,32,blue);text('c',93,77,8,red,8);
 text('Катеты',165,55,43,teal,8);text('a = 3 см',166,74,56,blue);text('b = 4 см',166,90,56,blue);
 text('Гипотенуза',165,111,72,red,8);text('c² = a² + b²',166,131,89);
 text('c² = 9 + 16 = 25',166,149,101);
 mark(166,179,73,pale,14);text('c = 5 см',166,171,69,teal,10);
 mark(19,177,106,gold,14);text('a² + b² = c²',17,170,102,navy,10);
 const mix=start('Равномерное движение','Координата и время',['физика','график','опыт']);
 head('01','Кинематика','Равномерное движение',170);
 text('Снимки через 1 с',16,48,90,teal,7);
 const canvas=document.createElement('canvas');canvas.width=1560;canvas.height=300;
 const ctx=canvas.getContext('2d'),bg=ctx.createLinearGradient(0,0,0,300);
 bg.addColorStop(0,'#0c294d');bg.addColorStop(1,'#244e78');ctx.fillStyle=bg;ctx.fillRect(0,0,1560,300);
 ctx.fillStyle='#92c6e7';ctx.fillRect(70,170,1420,3);
 for(let i=0;i<5;i++){
  const x=140+320*i,ball=ctx.createRadialGradient(x-15,102,3,x,122,48);
  ball.addColorStop(0,'#fffada');ball.addColorStop(.4,'#ffcb5c');ball.addColorStop(1,'#c45b1b');
  ctx.fillStyle=ball;ctx.beginPath();ctx.arc(x,122,48,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#def1ff';ctx.font='36px Arial';ctx.textAlign='center';ctx.fillText(2*i+' м',x,249);
  ctx.fillRect(x-1,174,3,22);
 }
 insert(await inkStageRasterResource(await new Promise(resolve=>canvas.toBlob(resolve))),15,61,267);
 insert(await inkStageVector('graph',{...qwGraphDefault(),xmax:5,ymax:9,ylabel:'x, м',points:[0,1,2,3,4].map(x=>({x,y:2*x}))}),12,117,127);
 text('За 4 с пройдено 8 м',153,126,112);text('v = Δx / Δt',154,147,83,blue,9);
 mark(155,181,114,pale,12);text('v = 8 / 4 = 2 м/с',153,174,118,teal,9);
 for(const doc of [forces,math,mix])await materialCheckImages(materialValidate(doc));
 return [forces,math,mix,qoIllustrationDocument('diagram',block,{title:'Брусок на опоре'})];
}
