import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=n=>fs.readFileSync(new URL('../src/core/'+n+'.js',import.meta.url),'utf8');
function from(name,keys,ctx={}){const s=src(name);const f=keys.map(k=>{const start=s.indexOf('function '+k+'(');assert.ok(start>=0,k);const end=s.slice(start+1).search(/^(?:async )?function |^(?:const |let |document\.|window\.)/m);return s.slice(start,end<0?undefined:start+1+end);}).join('\n');return vm.runInNewContext(f+'\n;({'+keys.join(',')+'});',ctx);}
class E{
 constructor(tag,data={}){this.tag=tag;this.children=[];this.dataset=data;this.attrs={};this.isConnected=true;this.className='';this.classList={contains:k=>this.className.split(' ').includes(k)};}
 append(...nodes){for(const node of nodes){node.remove();this.children.push(node);node.parent=this;}}
 remove(){if(this.parent){const i=this.parent.children.indexOf(this);if(i>=0)this.parent.children.splice(i,1);this.parent=null;}}
 before(node){const p=this.parent,i=p.children.indexOf(this);node.remove();p.children.splice(i,0,node);node.parent=p;}
 setAttribute(k,v){this.attrs[k]=v;}
 all(){return this.children.flatMap(n=>[n,...n.all()]);}
 querySelectorAll(q){return this.all().filter(n=>q.split(',').some(s=>s[0]==='.'?n.classList.contains(s.slice(1)):Object.entries(n.dataset).some(([k,v])=>{const key=k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());return s==='[data-'+key+']'||s==='[data-'+key+'="'+v+'"]';})));}
 querySelector(q){return this.querySelectorAll(q)[0];}
}
const document={createElement:k=>new E(k)};
test('QDIAG: moving the two live fields and their actual media and rich commands keeps every node exactly once; compact cards are unchanged',()=>{
 const card=new E('article'),tools=new E('div');tools.className='qd-rich-actions';const nodes={};
 for(const k of ['prompt','answer']){const field=new E('textarea',{qdField:k}),label=new E('label'),media=new E('section',{qdMediaSlot:k}),action=new E('button',{kind:k});label.className='qd-'+k+'-field';label.append(field);card.append(label,media);tools.append(action);nodes[k]={field,label,media,action};}card.append(tools);
 const {qdComposeFocusedQuestion:compose}=from('diagnostic-workbench',['qdComposeFocusedQuestion'],{document});
 card.className='is-compact';compose(card);assert.equal(card.querySelector('.qd-focus-spread'),undefined);
 card.className='';compose(card);compose(card);
 const cols=card.querySelectorAll('.qd-focus-side');assert.equal(cols.length,2);
 for(const [i,k] of ['prompt','answer'].entries()){for(const original of Object.values(nodes[k])){assert.ok(cols[i].all().includes(original));assert.equal(card.all().filter(x=>x===original).length,1);}}
 assert.equal(tools.parent,null);assert.equal(cols[1].attrs['aria-label'],'Эталон преподавателя');
});
test('QWORK: group real controls without replacing a node, move scores before taxonomy, retain per-mode disclosure state',()=>{
 const prefs={work:{catalog:false},bank:{}};const {qwArrangeProperties:arrange}=from('work-builder',['qwPropertyFamily','qwArrangeProperties'],{document,qwPropertyFolders:prefs});
 const parent=new E('div'),fields=new Map();for(const key of ['subject','answerVisible','points','part','pageBreak','type','slot']){const wrap=new E('label'),el=new E('input',{qwField:key});el.value=key+'-live';el.oninput=()=>el.value;wrap.append(el);fields.set(key,el);parent.append(wrap);}
 arrange(parent,'work');arrange(parent,'work');const [task,print,catalog]=parent.children;assert.deepEqual(parent.children.map(x=>x.dataset.propertyFolder),['task','print','catalog']);assert.equal(catalog.open,false);assert.equal(task.open,true);
 for(const [group,keys] of [[task,['points','part','type']],[print,['answerVisible','pageBreak']],[catalog,['subject','slot']]])for(const key of keys){const el=group.querySelector('[data-qw-field="'+key+'"]');assert.equal(el,fields.get(key));assert.equal(el.oninput(),key+'-live');}
 catalog.open=true;catalog.ontoggle();assert.equal(prefs.work.catalog,true);assert.equal(prefs.bank.catalog,undefined);
});
test('Bank query facets represent only the active criteria; their identifiers are independent of labels',()=>{
 const {qwActiveQueryBadges:badges}=from('work-builder',['qwActiveQueryBadges']);const values={grade:'8',topic:'all',subject:'physics'},labels={grade:'Класс: 8',subject:'Предмет: Физика'};
 const rows=badges(Object.keys(values),k=>values[k],k=>labels[k],' <x> ',['проекция','вектор'],'Механика');
 assert.deepEqual(Array.from(rows,r=>Array.from(r)),[['__scope','Раздел: Механика'],['__search','Поиск: <x>'],['grade','Класс: 8'],['subject','Предмет: Физика'],['__tags','Теги: проекция, вектор']]);assert.equal(badges(['grade'],()=> 'all',()=>{throw Error('unused');},'  ',[],'').length,0);
});
test('QMATERIAL figure index uses matching words and section metadata only, preserves document order including a folded section and never decodes artwork',()=>{
 const {materialFigureList:list}=from('material-sections',['materialFigureList']);
 const doc={blocks:[{id:'one',title:'Законы движения',items:[{id:'secret',kind:'note',get source(){throw Error('private note');}},{id:'a',kind:'graph',caption:'Скорость от времени',get model(){throw Error('geometry');}}]},{id:'two',title:'Чертежи',collapsed:true,items:[{id:'b',kind:'diagram',drawing:'geometry',caption:'Проекция',get model(){throw Error('geometry');}},{id:'c',kind:'image',caption:'<Чертёж>',get data(){throw Error('image bytes');}}]}]};
 assert.deepEqual(Array.from(list(doc),r=>r.id),['a','b','c']);assert.deepEqual(Array.from(list(doc,'чертёж ПРОЕКЦ'),r=>[r.id,r.type,r.collapsed]),[['b','Чертёж',true]]);
 assert.equal(list(doc,'законы скорость')[0].sid,'one');assert.equal(list(doc,'note').length,0);
});
test('Figure navigator reveals a hidden carousel member using its real view command, selects its actual inspector; collapsed targets do not alter the document',()=>{
 const calls=[];let folded=false,wrap={hidden:true,closest(){return {qoRevealMember(id){calls.push('reveal:'+id);wrap.hidden=false;}};}},fig={closest(){return wrap},click(){calls.push('inspect')},focus(){calls.push('focus')},scrollIntoView(){calls.push('scroll')}},toggle={focus(){calls.push('focus-toggle');},scrollIntoView(){calls.push('scroll-toggle');},click(){throw Error('must not unfold');}};
 const section={querySelector(q){return q.includes('collapse')?toggle:folded?null:fig;}},ctx={materialRoot:()=>({querySelector:()=>section}),CSS:{escape:x=>x},status:()=>calls.push('status')};
 const {materialLocateFigure:locate}=from('material-sections',['materialLocateFigure'],ctx);locate({sid:'s',id:'f',collapsed:false});assert.deepEqual(calls,['reveal:f','inspect','focus','scroll']);calls.length=0;folded=true;locate({sid:'s',id:'f',collapsed:true});assert.deepEqual(calls,['focus-toggle','scroll-toggle','status']);
});
test('Global layout and native dock separators cooperate without overriding untouched legacy geometry, hidden state or unrelated routes',()=>{
 const state={work:{leftWidth:215}},calls=[],style=new Map(),api={get:(r,k,f)=>state[r]?.[k]??f,set:(r,k,v)=>{state[r][k]=v;calls.push([r,k,v]);}};
 const {qwDockLayoutBridge:bridge}=from('work-builder',['qwDockLayoutBridge'],{qoLayoutPrefs:api});const root={style:{setProperty:(k,v)=>style.set(k,v),removeProperty:k=>style.delete(k)}},dock=bridge('work',root);
 assert.equal(dock.size('left',150),160);assert.equal(dock.size('left',460),420);dock.preview('left',211);assert.equal(style.get('--qo-layout-left'),'211px');dock.commit('left',211);assert.equal(style.size,0);assert.deepEqual(calls,[['work','leftWidth',211]]);
 assert.equal(dock.size('right',460),440);dock.commit('right',420);bridge('pdf',root).commit('left',420);assert.equal(calls.length,1);
});
