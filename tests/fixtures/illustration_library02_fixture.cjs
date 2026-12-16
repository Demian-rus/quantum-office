/* Only synthetic, deterministic science models; caller must use an empty test profile. */
async function seedIllustrationLibrary02(){
 if((await qoIllustrationList()).length||(await (await qwBankOpen()).getStatistics()).count)
  throw Error('ILLUSTRATION-LIBRARY-02 requires an empty disposable catalogue');
 const docs=[],colors=['#2459a8','#a33c36','#247454','#71479a'];
 const shape=(kind,x,y,x2,y2,label='',extra={})=>({kind,x,y,x2,y2,label,...extra});
 for(let i=0;i<264;i++){
  const n=Math.floor(i/8),v=i%8,color=colors[n%4];
  let model,title,kind='diagram',topic='Механика';
  if(v<2){
   kind='graph';topic=v?'Математика':'Кинематика';
   model={...qwGraphDefault(),xlabel:v?'Координата x, м':'Время t, с',ylabel:v?'Значение функции y':'Скорость v, м/с',
    xmin:v?-5:0,xmax:10,ymin:v?-5:0,ymax:10,coordinateMode:v?'math':'first',grid:n%3!==0,
    points:[{x:0,y:1+n/40,label:'A'},{x:3,y:7-n/50,label:'B'},{x:8,y:4+n/30,label:'C'}],
    smooth:v===1,connected:true,curveFamily:v===1?'quadratic':'points',
    curve:{...qwGraphDefault().curve,a:.08+n/1000,b:.1,c:1-n/50},lineStyle:{stroke:color,width:2}};
   title=v?'Квадратичная функция':'Скорость и время';
  }else if(v===2){
   model=[shape('rightTriangle',120,90,280+n,235,'',{canvasFrame:'full'}),shape('dimension',120,252,280+n,252,'a'),shape('text',293+n,135,293+n,135,'Катет b')];
   title='Треугольник: катеты, гипотенуза и прямой угол';topic='Геометрия';
  }else if(v===3){
   model=[shape('forceVector',85,152,315+n,152,'F',{style:{stroke:color,width:3}}),
    shape('ground',70,190,420,190,''),shape('block',145,111,205+n,185,'m')];
   title='Равнодействующая сил';
  }else if(v===4){
   model=[shape('circle',235,60,282,107,'A'),shape('arrow',258,120,258,245+n,'v',{style:{stroke:color,width:3}}),
    shape('text',273,185,273,185,'g')];title='Вертикальное движение';
  }else if(v===5){
   model=[shape('line',65,155,455,155,''),shape('doubleArrow',70,182,450,182,'L'),
    shape('point',105+n,155,105+n,155,'A'),shape('point',420,155,420,155,'B')];title='Горизонтальный отрезок с размерной линией';topic='Геометрия';
  }else if(v===6){
   model=[shape('regularPolygon',200,95,320+n,225,'',{sides:3+n%8,style:{stroke:color,width:2}}),
    shape('text',170,60,170,60,'Многоугольник')];title='Правильный многоугольник';topic='Геометрия';
  }else{
   model=[shape('rect',225,138,261+n,176,'',{style:{stroke:color,width:2}}),shape('arrow',245,138,245,88,'N'),
    shape('arrow',245,176,245,225,'mg')];title='Схема сил для тела на опоре';
  }
  if(i===263)title='Очень длинное название: компактная научная схема для подробного разбора зависимости и объяснения направления равнодействующей силы на уроке физики. Проверка переноса текста без обрезания';
  const date=new Date(Date.UTC(2026,0,1,0,i)).toISOString();
  const doc=qoIllustrationDocument(kind,model,{title:title+' · '+String(i+1).padStart(3,'0'),topic,tags:['Синтетика',topic,'серия '+v],createdAt:date});
  if(i%11===0)doc.library.favorite=true;
  docs.push(doc);
 }
 // Stable, distinct identities are part of the test, not just 264 clones.
 if(new Set(docs.map(d=>d.id)).size!==264)throw Error('Synthetic models must be distinct');
 for(let i=0;i<docs.length;i+=100)await materialStore('restore',{documents:docs.slice(i,i+100)});
 return docs.map(doc=>({id:doc.id,kind:qoIllustrationItem(doc).kind,title:doc.title,hash:doc.library.modelHash}));
}
module.exports={seedIllustrationLibrary02};
