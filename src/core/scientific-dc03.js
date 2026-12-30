/* Native terminal network. No geometry proximity guesses; crossings are not nodes.
 * Modified nodal analysis, one ideal independent voltage source, ideal meters. */
const qc3Active=['cell','battery','resistor','switchOpen','switchClosed','voltmeter','ammeter','junction','wireOrth','capacitor','inductor','lamp','rheostat'];
export function qc3Solve(model){
 try{
  const c=model.filter(o=>qc3Active.includes(o.kind));if(!c.length)throw Error('Добавьте источник, резистор и проводники.');
  if(c.some(o=>['capacitor','inductor','lamp','rheostat'].includes(o.kind)))throw Error('Расчёт поддерживает только линейные резисторы, ключи, идеальные приборы и один источник.');
  const sources=c.filter(o=>o.kind==='cell'||o.kind==='battery');if(sources.length!==1)throw Error('Для расчёта нужен ровно один идеальный источник.');
  const parent=new Map(),parts=new Map(),port=(id,t)=>id+'/'+t;
  function root(k){while(parent.get(k)!==k){k=parent.get(k);}return k;}
  function unite(a,b){const x=root(a),y=root(b);if(x!==y)parent.set(y,x);}
  for(const o of c.filter(o=>o.kind!=='wireOrth')){if(!o.id||parts.has(o.id))throw Error('Компонент без уникального идентификатора.');parts.set(o.id,o);for(const t of o.kind==='junction'?['L','R','U','D']:['L','R'])parent.set(port(o.id,t),port(o.id,t));}
  for(const o of parts.values())if(o.kind==='junction'||o.kind==='switchClosed'){for(const t of o.kind==='junction'?['R','U','D']:['R'])unite(port(o.id,'L'),port(o.id,t));}
  for(const w of c.filter(o=>o.kind==='wireOrth')){const a=w.links?.start,b=w.links?.end;if(!a||!b||!parent.has(port(a.id,a.port))||!parent.has(port(b.id,b.port)))throw Error('Привяжите оба конца проводника к контактам.');unite(port(a.id,a.port),port(b.id,b.port));}
  if([...parts.values()].some(o=>['resistor','cell','battery'].includes(o.kind)&&!Number.isFinite(o.electricValue)))throw Error('Выберите источник и каждый резистор, затем задайте номиналы. Подпись рисунка не заменяет числовое значение.');
  const E=sources[0],value=o=>o.electricValue,gnd=root(port(E.id,'R')),plus=root(port(E.id,'L'));
  if(gnd===plus)throw Error('Короткое замыкание идеального источника: конечного тока нет.');
  const nodes=[...new Set([...parent.keys()].map(root))].filter(n=>n!==gnd),ns=new Map(nodes.map((n,i)=>[n,i])),ideal=[E,...c.filter(o=>o.kind==='ammeter')],N=nodes.length+ideal.length;
  const M=Array.from({length:N},()=>Array(N+1).fill(0));
  const idx=(o,t)=>ns.get(root(port(o.id,t)))??-1,stamp=(i,j,v)=>{if(i>=0&&j>=0)M[i][j]+=v;};
  for(const o of parts.values())if(o.kind==='resistor'){const R=value(o),a=idx(o,'L'),b=idx(o,'R');if(!(R>=.01&&R<=1e5))throw Error('Сопротивление вне диапазона.');stamp(a,a,1/R);stamp(b,b,1/R);stamp(a,b,-1/R);stamp(b,a,-1/R);}
  ideal.forEach((o,j)=>{const a=idx(o,'L'),b=idx(o,'R'),i=nodes.length+j;stamp(a,i,1);stamp(b,i,-1);stamp(i,a,1);stamp(i,b,-1);M[i][N]=o===E?value(E):0;});
  for(let col=0;col<N;col++){let k=col;for(let i=col+1;i<N;i++)if(Math.abs(M[i][col])>Math.abs(M[k][col]))k=i;
   if(Math.abs(M[k][col])<1e-11)throw Error('Схема не определена: проверьте изолированные узлы и контуры идеальных приборов.');
   [M[k],M[col]]=[M[col],M[k]];const q=M[col][col];for(let j=col;j<=N;j++)M[col][j]/=q;
   for(let i=0;i<N;i++)if(i!==col){const f=M[i][col];for(let j=col;j<=N;j++)M[i][j]-=f*M[col][j];}
  }
  const voltage=i=>i<0?0:M[i][N],items=Object.create(null);for(const o of parts.values()){
   const U=voltage(idx(o,'L'))-voltage(idx(o,'R'));let I=null;if(o.kind==='resistor')I=U/value(o);if(o.kind==='switchOpen'||o.kind==='voltmeter')I=0;const j=ideal.indexOf(o);if(j>=0)I=M[nodes.length+j][N];
   items[o.id]={kind:o.kind,U,I};
  }
  const total=-items[E.id].I;return {ok:true,total:Math.abs(total)<1e-12?0:total,R:Math.abs(total)<1e-12?null:value(E)/total,items};
 }catch(e){return {ok:false,reason:e.message};}
}
const qc3Num=v=>Number(v.toFixed(3)).toLocaleString('ru-RU',{useGrouping:false});
export function qc3Panel(rows,sel){
 if(rows.some(o=>o.physicsRecipe?.key==='rc04'))return '<section class="qw-inspector-section" data-qc3-panel><h3>Переходный процесс RC</h3><small>Параметры R, C и источника задаются в «Точных построениях». Шкала времени под схемой показывает первые пять постоянных времени.</small></section>';
 if(!rows.some(o=>qc3Active.includes(o.kind)))return '';
 const r=qc3Solve(rows),o=rows[sel],edit=o&&['resistor','cell','battery'].includes(o.kind),sw=o&&o.kind.startsWith('switch');
 const panel=r.ok?'<strong>I источника: '+qc3Num(r.total)+' А; R: '+(r.R===null?'разрыв':qc3Num(r.R)+' Ом')+'</strong>'+rows.filter(o=>['ammeter','voltmeter'].includes(o.kind)).map((o,i)=>'<div>'+(o.kind==='ammeter'?'Амперметр':'Вольтметр')+' '+(i+1)+': '+qc3Num(Math.abs(r.items[o.id][o.kind==='ammeter'?'I':'U']))+(o.kind==='ammeter'?' А':' В')+'</div>').join(''):'<small>'+r.reason+'</small>';
 const control=edit?'<label>'+(o.kind==='resistor'?'Сопротивление, Ом':'ЭДС, В')+'<input data-qc3-number type="number" step="any" min="0.01" max="100000" value="'+(o.electricValue??'')+'"></label>':sw?'<button type="button" data-qc3-switch>'+ (o.kind==='switchOpen'?'Замкнуть ключ':'Разомкнуть ключ')+'</button>':'';
 return '<section class="qw-inspector-section" data-qc3-panel><h3>Расчёт цепи</h3>'+control+panel+'<small>Один источник постоянного напряжения. Соединения определяют привязанные контакты, не пересечения линий. Задайте номиналы у каждого элемента. Показания приборов по модулю.</small></section>';
}
export function qc3Refresh(rows){
 const rc='lab3-rc04-',rcOwner=rows.find(o=>o.id===rc+'section');
 if(rcOwner?.physicsRecipe?.key==='rc04'){
  const by=new Map(rows.map(o=>[o.id,o])),end=(k,s,sp,e,ep)=>{const a=by.get(rc+k)?.links;return a?.start?.id===rc+s&&a.start.port===sp&&a?.end?.id===rc+e&&a.end.port===ep;};
  if(rows.filter(o=>qc3Active.includes(o.kind)).length!==6||by.get(rc+'source')?.kind!=='cell'||by.get(rc+'resistor')?.kind!=='resistor'||by.get(rc+'capacitor')?.kind!=='capacitor'||!end('left','source','L','resistor','L')||!end('series','resistor','R','capacitor','L')||!end('right','capacitor','R','source','R')){
   delete rcOwner.physicsRecipe;for(const [id,label] of [['model','Топология изменена. Временная модель RC отключена.'],['readout','Изменённая цепь: автоматический расчёт недоступен.'],['sample','График: сохранённый снимок исходной модели.']]){const e=by.get(rc+id);if(e)e.label=label;}
  }
 }
 const prefix='lab3-mixed03-',owner=rows.find(o=>o.id===prefix+'section');if(!owner)return rows;
 const p=owner.physicsRecipe?.key==='mixed03'?{...owner.physicsRecipe.parameters}:null,by=new Map(rows.map(o=>[o.id,o])),o=n=>by.get(prefix+n),text=(n,s)=>{if(o(n))o(n).label=s;};
 // Older v2 study materials may not have per-symbol ratings yet.
 for(const [name,field] of [['source','U'],['r1','r1'],['r2','r2'],['r3','r3']]){const e=o(name);if(e&&e.electricValue===undefined&&p)e.electricValue=p[field];}
 if(p){
  const w=(id,sa,sb,ea,eb)=>{const a=o(id)?.links;return a?.start?.id===prefix+sa&&a.start.port===sb&&a?.end?.id===prefix+ea&&a.end.port===eb;};
  const fixed=[['wa','source','L','r1','L'],['wb','r1','R','L','L'],['wc','L','U','r2','L'],['wd','r2','R','R','U'],['we','L','D','switch','L'],['wf','switch','R','r3','L'],['wg','r3','R','R','D'],['wh','R','D','A','R'],['wi','A','L','source','R'],['wv1','L','D','V','L'],['wv2','V','R','R','D']];
  if(rows.filter(e=>qc3Active.includes(e.kind)).length!==20||!fixed.every(a=>w(...a))||o('source')?.kind!=='cell'||[1,2,3].some(n=>o('r'+n)?.kind!=='resistor'))delete owner.physicsRecipe;
  else{p.U=o('source').electricValue;for(const k of ['r1','r2','r3'])p[k]=o(k).electricValue;p.closed=Number(o('switch').kind==='switchClosed');
   if(p.U<1||p.U>24||['r1','r2','r3'].some(k=>p[k]<1||p[k]>30))delete owner.physicsRecipe;else owner.physicsRecipe={v:2,key:'mixed03',parameters:p};}
 }
 if(!owner.physicsRecipe)text('note','Пользовательская топология. Расчёт по связям контактов идеальных элементов.');
 const r=qc3Solve(rows),v=(n,unit)=>qc3Num(n)+' '+unit;
 if(!r.ok){text('result','Расчёт недоступен: проверьте соединения');text('note',r.reason);text('readA','—');text('readV','—');return rows;}
 for(const n of [1,2,3])if(o('r'+n))text('r'+n+'label','R'+['','₁','₂','₃'][n]+' '+v(o('r'+n).electricValue,'Ом'));
 if(o('source'))text('sourceValue',v(o('source').electricValue,'В'));
 const meter=(id,field)=>r.items[prefix+id]?.[field];
 text('readA',meter('A','I')==null?'—':v(Math.abs(meter('A','I')),'А'));text('readV',meter('V','U')==null?'—':v(Math.abs(meter('V','U')),'В'));
 text('result','R = '+(r.R===null?'∞':v(r.R,'Ом'))+'   ·   I₂ = '+(meter('r2','I')==null?'—':v(Math.abs(meter('r2','I')),'А'))+'   ·   I₃ = '+(meter('r3','I')==null?'—':v(Math.abs(meter('r3','I')),'А')));
 return rows;
}
