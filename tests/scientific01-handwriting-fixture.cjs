/* Synthetic authoring fixture: the production Ink renderer and validators are used,
 * never an imported backup or an owner profile. Run only on a fresh context. */
module.exports=async function makeNotebook() {
 const D='#223955',A='#146e66',B='#a45225',L='#aec4c5';
 const doc=materialNew('handwriting');doc.id='qx-sci01-sensors';doc.title='Кольцевая шкала: два пути';doc.topic='Среднее арифметическое на цикле';doc.subject='Математика';doc.tags=['Дискретная математика','Среднее арифметическое','Разбор','Шкала'];
 const item=doc.blocks[0].items[0],pages=[0,1].map(n=>({id:'sensors-page-'+n,grid:false,strokes:[]}));
 let seq=0;const rs=new Map(),add=(p,o)=>pages[p].strokes.push({id:'sensors-obj-'+(++seq),...o});
 function pen(p,coords,col=D,wd=.65){add(p,{tool:'pen',profile:'adaptive-pen-v1',color:col,widthMm:wd,captureScale:3.78,points:coords});}
 function line(p,x,y,u,v,col=L,wd=.34,kind='line'){add(p,{tool:'shape',shape:kind,color:col,widthMm:wd,fill:null,points:[[x,y],[u,v]]});}
 async function obj(p,kind,data,x,y,h,mw=171){const r=await inkStageVector(kind,data);rs.set(r.ref.key,r);const w=Math.min(mw,h*r.ref.width/r.ref.height);add(p,{tool:'image',resource:r.ref,x,y,width:w,height:w*r.ref.height/r.ref.width,rotation:0,crop:{left:0,top:0,right:1,bottom:1}});}
 function txt(p,x,y,s,h=5,color=D,mw=174){return obj(p,'diagram',[{kind:'text',x:10,y:30,x2:10,y2:30,label:s,labelSize:24,canvasFrame:'ink',style:{text:color}}],x,y,h,mw);}
 function eq(p,x,y,s,h=11,color=D,mw=171){return obj(p,'equation',{version:3,source:s,color},x,y,h,mw);}
 const curve=(q)=>{const a=[];for(let i=0;i<q.length-1;i++){const p0=q[Math.max(0,i-1)],p1=q[i],p2=q[i+1],p3=q[Math.min(q.length-1,i+2)];for(let j=0;j<5;j++){const t=j/5;a.push([0,1].map(k=>+(0.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t)).toFixed(3)));}}return [...a,q.at(-1)];};
 const glyph={
 '0':[[[.7,0],[.15,.22],[.04,.75],[.29,1],[.68,.74],[.85,.29],[.7,0]]],'1':[[[.05,.32],[.55,.02],[.45,.95]]],
 '2':[[[0,.21],[.29,.02],[.7,.06],[.72,.35],[.37,.64],[.01,.92],[.75,.95]]],
 '3':[[[.03,.13],[.52,.04],[.72,.24],[.31,.48],[.67,.49],[.71,.76],[.41,.99],[.05,.89]]],
 '4':[[[.56,.04],[.02,.58],[.72,.56]],[[.65,.23],[.54,.99]]],
 '5':[[[.74,.06],[.15,.07],[.08,.44],[.52,.42],[.73,.65],[.54,.93],[.14,.99],[0,.86]]],
 '6':[[[.78,.07],[.39,.13],[.1,.55],[.13,.91],[.41,.99],[.69,.75],[.59,.48],[.23,.52],[.08,.72]]],
 '7':[[[.07,.08],[.76,.08],[.54,.45],[.27,1]],[[.22,.54],[.66,.52]]],
 '8':[[[.36,.51],[.72,.2],[.53,.04],[.15,.13],[.13,.35],[.62,.65],[.57,.91],[.22,.98],[.04,.81],[.14,.63],[.36,.51]]],
 '9':[[[.65,.27],[.56,.05],[.21,.08],[.03,.37],[.18,.54],[.47,.49],[.68,.17],[.62,.53],[.31,.97]]],
 '=':[[[.06,.39],[.76,.35]],[[.04,.61],[.72,.58]]], '+':[[[.05,.51],[.72,.48]],[[.45,.15],[.34,.83]]],
 '-':[[[.08,.54],[.71,.5]]],'/':[[[.75,.05],[.04,.99]]],',':[[[.25,.84],[.28,.97],[.12,1.15]]],
 'd':[[[.68,.55],[.48,.46],[.18,.59],[.04,.85],[.20,.95],[.49,.78],[.82,-.20],[.59,.67],[.57,.94],[.78,.81]]],
 'x':[[[.04,.45],[.29,.53],[.49,.88],[.67,.94]],[[.77,.41],[.57,.48],[.14,.99]]]};
 function write(p,x,y,s,ht=7,col=D){let i=0;for(const c of s){if(c!==' '){const gg=glyph[c];if(!gg)throw Error('glyph '+c);for(const q of gg)pen(p,curve(q.map(([a,b])=>[+(x+(.87*i+a)*ht).toFixed(3),+(y+(b+.016*Math.sin(i*1.72))*ht).toFixed(3)])),col,.56);}i++;}}
 const topo=[[0,-1],[.951,-.309],[.588,.809],[-.588,.809],[-.951,-.309]].map(([x,y])=>[102+23*x,63+23*y]);
 const arc=(p,col,pts)=>{for(let i=1;i<pts.length;i++)line(p,...topo[pts[i-1]],...topo[pts[i]],col,.7);};
 await txt(0,17,12,'01   /   КОЛЬЦЕВАЯ ШКАЛА',7,A);await txt(0,17,24,'Как найти разность без пяти уравнений?',7,D);
 arc(0,A,[0,1,2]);arc(0,B,[0,4,3,2]);
 for(let i=0;i<5;i++){const [x,y]=topo[i];add(0,{tool:'shape',shape:'ellipse',color:D,widthMm:.42,fill:'#ffffff',points:[[x-4,y-4],[x+4,y+4]]});write(0,x-1.6,y-2.5,String(i),4.8);}
 await txt(0,17,88,'Вершины 1, 3 и 4 дают среднее двух соседей.',5.3);
 await txt(0,17,96,'Число 0 выше полусуммы на 5, число 2 ниже на 5.',5.3);
 await txt(0,17,104,'Найти разность чисел 0 и 2. Что изменит общий сдвиг?',5.3);
 line(0,17,116,193,116);const start=pages[0].strokes.length;
 await txt(0,17,124,'01   /   Две цепочки, две длины',6.6,A);
 await txt(0,17,138,'Между особыми вершинами каждый шаг одинаков.',5.6);
 await eq(0,17,151,'d=x_0-x_2',9,A);
 await txt(0,17,169,'По короткой цепочке два шага:',5.6);
 await eq(0,23,180,'x_0-x_1=\\frac{d}{2}',12,D);
 await txt(0,17,205,'По длинной цепочке три шага:',5.6);
 await eq(0,23,217,'x_0-x_4=\\frac{d}{3}',12,B);
 pen(0,curve([[22,246],[40,246.6],[57,245.8],[77,246.2]]),A,.4);
 await txt(0,17,256,'Дальше достаточно одного условия в вершине 0.',5.4,D);
 await txt(1,17,12,'02   /   РАЗНОСТЬ И ПРОВЕРКА',7,A);
 await txt(1,17,27,'В вершине 0 отклонение от среднего равно пяти.',5.6);
 await eq(1,20,40,'2x_0-x_1-x_4=10',9);
 await eq(1,20,56,'\\frac{d}{2}+\\frac{d}{3}=10',14);
 write(1,23,84,'5d=60',7,A);write(1,23,99,'d=60/5=12',7,A);
 line(1,17,120,193,120);
 await txt(1,17,130,'Проверка на удобном примере: полагаем x₂ = 0.',5.8);
 await txt(1,17,144,'Числа в порядке номеров ячеек:',5.5);
 const V=[12,6,0,4,8],points=V.map((y,x)=>({x,y}));
 const G=qwGraphDefault();Object.assign(G,{xmin:0,xmax:4,ymin:0,ymax:14,step:2,xlabel:'номер',ylabel:'число',points,connected:false,grid:true,coordinateMode:'custom'});
 await obj(1,'graph',G,19,157,53,100);
 await eq(1,119,164,'x_1=6',6.4);await eq(1,119,178,'x_3=4',6.4);await eq(1,119,192,'x_4=8',6.4);
 await txt(1,17,222,'И в вершине 2 среднее соседей равно 5:',5.6);
 await eq(1,24,235,'\\frac{6+4}{2}-5=0',10);
 await txt(1,17,258,'Общая добавка c сокращается в разности.',5.5);
 await eq(1,24,270,'(x_0+c)-(x_2+c)=d',7.4,A);
 item.model={version:3,pages};item.resources=[...rs.values()];materialValidate(doc);await materialInkVerify(item);
 const condition=qwTask('diagram');condition.prompt='На кольцевой шкале отмечены пять ячеек 0–4. В ячейках 1, 3 и 4 число равно полусумме чисел соседних ячеек. В ячейке 0 число превышает полусумму соседей на 5, в ячейке 2 оно на 5 меньше. Вычислите разность x₀ − x₂. Что произойдёт с разностью при общем сдвиге шкалы?';
 condition.position='below';condition.figureWidth=235;condition.answer='12; не изменится.';condition.answerVisible=false;
 const diagram=[],o=(kind,x,y,x2,y2,extra={})=>({kind,x,y,x2,y2,label:'',...extra});
 const pts=topo.map(([x,y])=>[(x-102)*4+260,(y-63)*4+150]);
 for(let i=0;i<5;i++)diagram.push(o('line',...pts[i],...pts[(i+1)%5],{style:{stroke:i<2?A:B,width:2}}));
 for(const [i,[x,y]] of pts.entries()){diagram.push(o('point',x,y,x,y,{label:String(i),style:{stroke:D,text:D}}));}
 condition.diagram=diagram;
 const bankModel=structuredClone(item.model);bankModel.pages[0].strokes=bankModel.pages[0].strokes.slice(start);bankModel.pages[0].grid=true;bankModel.pages[1].grid=true;
 const subset=QuantumInkImages.refs([bankModel]);const bankResources=item.resources.filter(e=>subset.has(e.ref.key));
 return {doc,condition,bankModel,bankResources,math:V};
};