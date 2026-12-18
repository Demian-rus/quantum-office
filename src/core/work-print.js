/* Portable PDF: paginated A4 canvases rendered at 180 dpi, embedded by pdf-lib.
   Student output never traverses answer/criteria/comment strings. */
import {qwFigurePosition,QW_SUBJECTS} from './work-model.js';
import {qwMathBox,qwTokens,qwLegacyFormula,qwHasRichSyntax} from './work-content.js';
function qwPrintTokens(source){
 const text=String(source);
 const tokens=qwTokens(text);
 if(text.includes('\x60\x60\x60')||tokens.some(t=>t.t==='math'&&t.v.includes('\n')))return tokens;
 const marked=text.split('\n').map(line=>{
  const prefix=line.match(/^[ \t]*(?:\d{1,3}[.)][ \t]+)?/)[0],body=line.slice(prefix.length);
  const formula=qwLegacyFormula(body);
  return formula?prefix+'\\('+formula+'\\)':line;
 }).join('\n');
 return qwTokens(marked);
}
async function qwImage(source){const img=new Image();img.src=source;await img.decode();return img;}
async function qwFigureImage(q){
 if(q.figure==='image'&&q.image)return qwImage(q.image);
 const source=q.figure==='graph'?qwGraphSVG(q.graph,false,{axisFont:22,titleFont:24}):q.figure==='diagram'?qwDiagramSVG(q.diagram):'';if(!source)return null;
 const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:520px;visibility:hidden';host.innerHTML=source;document.body.append(host);
 let svg;try{await document.fonts.ready;const node=host.querySelector('svg'),box=qwMeasureSVGInk(node);node.setAttribute('viewBox',[box.x,box.y,box.width,box.height].join(' '));node.setAttribute('width',box.width);node.setAttribute('height',box.height);svg=new XMLSerializer().serializeToString(node);}finally{host.remove();}
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));try{return await qwImage(url);}finally{URL.revokeObjectURL(url);}
}
async function qwRenderPages(project,teacher=false,options={answers:true,criteria:true,comments:true}){
 if(teacher||['compact','practice'].includes(project.layout)||options.format==='answers')throw Error('Используйте векторный PDF из предпросмотра; ответы экспортируются отдельным ключом.');
 // Inline math already has a measured canvas representation. Only exclude its
 // presentation marker from the rich-layout guard. Blocks still require vector print.
 const requiresLayout=source=>qwHasRichSyntax(String(source??'').replace(/\[\[eq:\d{2,3}:inline(?::3)?\]\](?=\\\()/g,''));
 if(project.tasks?.some(task=>requiresLayout(task.prompt)||task.choices?.some(requiresLayout)))
  throw Error('Оформленные задания печатаются через векторный PDF в окне макета.');
 if(project.tasks?.some(t=>[t.prompt,...(t.choices||[])].some(s=>s?.includes(':inline:3]]')))){
  qwStudyFonts();
  await Promise.all(['QO STIX','QO STIX Input'].map(face=>document.fonts.load('16px "'+face+'"','x')));
 }
 const d=qwValidate(project);if(!d.tasks.length)throw Error('Добавьте задания в работу');const pages=[],W=595.28,H=841.89,M=43,bottom=H-40;let ctx,y=0,page,activeTask=0;
 function newPage(){if(pages.length>=QW_LIMITS.pages)throw Error('Максимальный размер одного PDF — '+QW_LIMITS.pages+' страниц. Разделите документ на несколько частей.');page=document.createElement('canvas');page.width=Math.round(W*2.5);page.height=Math.round(H*2.5);ctx=page.getContext('2d');ctx.scale(2.5,2.5);ctx.fillStyle='white';ctx.fillRect(0,0,W,H);ctx.fillStyle='#111';ctx.strokeStyle='#222';ctx.font='bold 13px Arial';const titleLines=[];let line='';for(const word of d.title.split(/\s+/)){if(ctx.measureText(line+' '+word).width>W-2*M&&line){titleLines.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)titleLines.push(line);titleLines.forEach((l,i)=>ctx.fillText(l,M,28+i*16));const header=28+(titleLines.length-1)*16;ctx.font='9px Arial';ctx.fillText(QW_SUBJECTS[d.subject]+' · '+d.grade+' класс · Вариант '+d.variant,M,header+17);ctx.strokeStyle='#aaa';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(M,header+25);ctx.lineTo(W-M,header+25);ctx.stroke();ctx.strokeStyle='#222';y=header+43;if(activeTask){ctx.font='bold 9px Arial';ctx.fillText('Задание '+activeTask+' (продолжение)',M,y+9);y+=23;}pages.push(page);}
 function ensure(h){if(y+h>bottom)newPage();}
 function mathBox(token,base){
  const em=base*(token.format?.size??100)/100;
  if(!token.format)return qwMathBox(ctx,token.ast,em);
  ctx.mathRoot=em;
  ctx.stix=token.format.version===3;
  try{return qwMathBox(ctx,token.ast,em);}
  finally{delete ctx.stix;delete ctx.mathRoot;}
 }
 function textWidth(s,size=11,bold=false){ctx.font=(bold?'bold ':'')+size+'px Arial';return ctx.measureText(s).width;}
 function text(s,x,baseline,size=11,bold=false){ctx.fillStyle='#111';ctx.font=(bold?'bold ':'')+size+'px Arial';ctx.fillText(s,x,baseline);}
 function flow(source,figure=null,size=11,bold=false){
  const parts=[];for(const token of qwPrintTokens(source)){if(token.t==='error')throw Error('Формула: '+token.error);if(token.t==='text')for(const t of token.v.split(/(\n|[ \t]+)/).filter(Boolean))parts.push({t:'text',v:t});else parts.push(token);}
  let row=[],rowWidth=0;
  const bounds=()=>{const around=figure&&figure.page===pages.length&&y<figure.end&&y>=figure.start;return {x:around&&figure.position==='left'?M+figure.w+12:M,width:W-2*M-(around?figure.w+12:0)};};
  function flush(){if(!row.length){y+=size*1.5;return;}const metrics=row.map(t=>t.t==='math'?mathBox(t,size):{w:t.t==='blank'?t.size*6:textWidth(t.v,size,bold),a:size*.8,d:size*.24}),a=Math.max(...metrics.map(m=>m.a)),desc=Math.max(...metrics.map(m=>m.d));ensure(a+desc+6);const b=bounds();let x=b.x;row.forEach((t,i)=>{const m=metrics[i];if(t.t==='math'){ctx.fillStyle='#111';m.draw(x,y+a);}else if(t.t==='blank'){ctx.beginPath();ctx.lineWidth=.65;ctx.moveTo(x,y+a+2);ctx.lineTo(x+m.w,y+a+2);ctx.stroke();}else text(t.v,x,y+a,size,bold);x+=m.w;});y+=Math.max(size*1.5,a+desc+5);row=[];rowWidth=0;}
  for(let t of parts){if(t.t==='text'&&t.v==='\n'){flush();continue;}let w=t.t==='math'?mathBox(t,size).w:t.t==='blank'?t.size*6:textWidth(t.v,size,bold);if(t.t==='text'&&/^\s+$/.test(t.v)&&!row.length)continue;
   if(w>bounds().width&&t.t==='text'){for(const char of t.v){const cw=textWidth(char,size,bold);if(rowWidth+cw>bounds().width)flush();row.push({t:'text',v:char});rowWidth+=cw;}continue;}
   if(w>W-2*M&&t.t==='math')throw Error('Слишком широкая формула: разделите выражение');
   if(rowWidth+w>bounds().width&&row.length)flush();row.push(t);rowWidth+=w;
  }if(row.length)flush();
 }
 function area(height,style){let remaining=height;while(remaining>0){ensure(28);const h=Math.min(remaining,bottom-y);ctx.strokeStyle='#ccc';ctx.lineWidth=.4;if(style==='blank')ctx.strokeRect(M,y,W-2*M,h);else{for(let yy=y+12;yy<=y+h;yy+=style==='grid'?12:18){ctx.beginPath();ctx.moveTo(M,yy);ctx.lineTo(W-M,yy);ctx.stroke();}if(style==='grid')for(let xx=M;xx<=W-M;xx+=12){ctx.beginPath();ctx.moveTo(xx,y);ctx.lineTo(xx,y+h);ctx.stroke();}}ctx.strokeStyle='#222';y+=h;remaining-=h;if(remaining>0)newPage();}}
 function answerLine(q,figure=null){
  ensure(20);const side=figure&&figure.page===pages.length&&figure.position!=='below',x=side&&figure.position==='left'?M+figure.w+12:M,width=side?W-2*M-figure.w-12:W-2*M;
  text('Ответ:',x,y+10,10);
  if(q.answerStyle==='line'){ctx.beginPath();ctx.moveTo(x+43,y+14);ctx.lineTo(x+width,y+14);ctx.stroke();}
  else{const count=q.answerStyle==='box'?1:q.boxes,sz=q.answerStyle==='box'?Math.min(180,width-50):Math.min(22,(width-50)/count);for(let j=0;j<count;j++)ctx.strokeRect(x+44+j*sz,y,sz,22);}y+=21;
 }
 newPage();if(d.topic){flow(d.topic,null,11,true);y+=6;}/* Online-first work: no mandatory personal-data fields in published PDF. */if(d.instructions){flow(d.instructions,null,10);y+=12;}
 let part='';for(let i=0;i<d.tasks.length;i++){
  activeTask=0;const q=d.tasks[i];if(!q.prompt.trim())throw Error('Заполните условие задания '+(i+1));const image=q.figure!=='none'?await qwFigureImage(q):null;let position=qwFigurePosition(q,d.printSettings),requested=q.figureWidth*(q.figureWidthMode==='manual'?0.75:1),imageW=Math.min(requested,position==='below'?W-2*M:184);if(q.figureWidthMode==='manual'&&requested>184){position='below';imageW=Math.min(requested,W-2*M);}
  if(image&&position!=='below'&&qwPrintTokens(q.prompt).some(t=>t.t==='math'&&mathBox(t,11).w>W-2*M-imageW-12)){position='below';imageW=Math.min(requested,W-2*M);}
  let imageH=image?imageW*image.height/image.width:0;const maxH=position==='below'?300:108;if(imageH>maxH){imageW*=maxH/imageH;imageH=maxH;}if(q.pageBreak&&i>0)newPage();ensure(20+Math.max(22,imageH)+(q.answerVisible?20:0));if(q.part&&q.part!==part){flow(q.part,null,12,true);y+=7;part=q.part;}
  const heading=(i+1)+'.',headingWidth=textWidth(heading,10,true)+12;
  const inlineTokens=qwPrintTokens(q.prompt),inline=!image&&!q.solutionVisible&&!q.prompt.includes('\n')&&inlineTokens.reduce((sum,t)=>sum+(t.t==='math'?mathBox(t,11).w:t.t==='blank'?t.size*6:textWidth(t.v||'',11)),0)<W-2*M-headingWidth;
  const inlineAscent=Math.max(8.8,...inlineTokens.filter(t=>t.t==='math').map(t=>mathBox(t,11).a));
  text(heading,M,y+(inline?inlineAscent:10),10,true);if(!inline)y+=18;activeTask=i+1;
  let fig=null;if(q.figure!=='none'){if(image){const w=imageW,h=imageH;if(position!=='below'){const x=position==='left'?M:W-M-w;ctx.drawImage(image,x,y,w,h);fig={position,w,start:y,end:y+h,page:pages.length};}else fig={position:'below',image,w,h};}}
  flow((q.prompt||'Условие не заполнено')+(q.type==='choice'?'\n'+q.choices.map((c,i)=>(i+1)+'. '+c).join('\n'):''),inline?{position:'left',w:headingWidth-12,start:y,end:y+30,page:pages.length}:fig?.position==='below'?null:fig);
  let answerDrawn=false;
  if(fig&&fig.position!=='below'&&fig.page===pages.length){
   if(q.answerVisible&&q.answerStyle==='line'){y+=3;answerLine(q,fig);answerDrawn=true;}
  }
  if(fig){if(fig.position==='below'){ensure(fig.h+10);ctx.drawImage(fig.image,M,y,fig.w,fig.h);y+=fig.h+8;}else if(fig.page===pages.length)y=Math.max(y,fig.end);}y+=inline?2:4;
  if(q.answerVisible&&!answerDrawn)answerLine(q);
  if(q.solutionVisible){ensure(34);text('Решение:',M,y+11,10);y+=20;area(q.solutionHeight,q.solutionStyle);y+=8;}
  activeTask=0;if(inline)y+=4;else{ensure(12);ctx.strokeStyle='#ccc';ctx.beginPath();ctx.moveTo(M,y);ctx.lineTo(W-M,y);ctx.stroke();ctx.strokeStyle='#222';y+=7;}
 }
 pages.forEach((c,i)=>{const x=c.getContext('2d');x.save();x.font='9px Arial';x.fillStyle='#555';x.fillText((i+1)+' / '+pages.length,W-M-32,H-19);x.restore();});return pages;
}
async function qwPDFBytes(project,teacher=false,options){
 const pages=await qwRenderPages(project,teacher,options),pdf=await PDFLib.PDFDocument.create();pdf.setTitle(project.title);pdf.setSubject(teacher?'Вариант для преподавателя':'Вариант для ученика');pdf.setCreator('Quantum Office');
 for(const canvas of pages){const image=await pdf.embedJpg(canvas.toDataURL('image/jpeg',.95));const p=pdf.addPage([595.28,841.89]);p.drawImage(image,{x:0,y:0,width:595.28,height:841.89});}
 return pdf.save();
}
