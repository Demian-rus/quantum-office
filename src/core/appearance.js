// Quantum Appearance: only chrome preferences. No document, illustration or export data is accepted.
export const QA_STORE='quantum-office.ui-appearance.v1';
export const QA_FORMAT='quantum-office-appearance';
export const QA_LIMIT=24;
export const QA_MODULES=['writer','sheets','slides','studio','photo','ink','diagnostics','work','bank','illustrations','materials'];
export const QA_NAMES={classic:'Quantum Classic',mineral:'Mineral',precision:'Precision',titanium:'Titanium',light:'Стандартная светлая',dark:'Стандартная тёмная',system:'Системная',custom:'Пользовательская'};
export const QA_LABELS={bg:'Основной фон',workspace:'Рабочая область',panel:'Панели',nav:'Навигация',ribbon:'Ленты инструментов',accent:'Основной акцент',secondary:'Второстепенный акцент',text:'Основной текст',muted:'Второстепенный текст',line:'Границы и разделители',selection:'Выделение',hover:'Кнопка: наведение',pressed:'Кнопка: нажатие',icon:'Иконки'};
const qaRoles=Object.keys(QA_LABELS),qaKeys=[...qaRoles,...QA_MODULES.map(n=>'module-'+n)];
const qaSets={
 classic:'e9eeef edf1f2 ffffff 17272d f4f7f7 17694f 386798 243036 50616a d3dbde e4f2eb e8eeef d8e2e4 45585c',
 mineral:'e9e8e2 e0e2d9 f6f5f0 202b2c f1f0eb 116c60 76513b 1d2a29 53635e c8ccc3 cce4d9 e3e9df d7dfd4 415c51',
 precision:'e6edf6 dae5ef f8fbff 172a41 edf3f9 225a99 5a4d84 192b41 4e6178 b6c7d7 d7e9fc e2edf8 cddff1 345270',
 titanium:'e9e9ea e0e1e3 f8f8f8 292b30 f1f1f2 4e5471 6e535e 26282c 585a64 c7c8ce e1e2ed e7e7ec d8d9e1 474c55',
 light:'f3f4f6 e9eaec ffffff 28303a f8f9fa 245f9f 6e5092 20252b 505a66 c7cdd3 d9e9fa e9f0f8 d9e5f1 415061',
 dark:'171e22 1f272c 242d32 121b1f 293338 93dabb a8c9ff e4ecee b8c5c9 46555b 2c453e 35444a 41525a bbcdd0'
};
const qaModuleColors='60559a 17694f 884a28 235f72 595c62 624b80 296056 765126 405d83 735169 306474'.split(' ');
export function qaColor(value){
 if(typeof value!=='string')return null;const t=value.trim();
 let m=/^#?([a-f0-9]{6}|[a-f0-9]{3})$/i.exec(t);if(m){let h=m[1];if(h.length===3)h=[...h].map(c=>c+c).join('');return '#'+h.toUpperCase();}
 m=/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(t)||/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/.exec(t);if(!m||m.slice(1).some(n=>+n>255))return null;
 return '#'+m.slice(1).map(n=>(+n).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function qaRgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));}
function qaLum(h){return qaRgb(h).map(n=>n/255).map(t=>t<=.04045?t/12.92:((t+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);}
export function qaRatio(a,b){const x=qaLum(a),y=qaLum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function qaMix(h,t,p){const a=qaRgb(h),b=qaRgb(t);return '#'+a.map((v,i)=>Math.round(v+(b[i]-v)*p).toString(16).padStart(2,'0')).join('').toUpperCase();}
function qaInk(bg){return qaRatio('#000000',bg)>qaRatio('#FFFFFF',bg)?'#000000':'#FFFFFF';}
export function qaPalette(id,dark=false,legacy='green'){
 const name=id==='system'?(dark?'dark':'light'):id;if(!Object.hasOwn(qaSets,name))throw Error('Неизвестная палитра');
 const colors=Object.fromEntries(qaSets[name].split(' ').map((v,i)=>[qaRoles[i],'#'+v.toUpperCase()]));
 QA_MODULES.forEach((v,i)=>{const a='#'+qaModuleColors[i].toUpperCase();colors['module-'+v]=name==='dark'?qaMix(a,'#FFFFFF',.56):a;});
 if((name==='classic'||name==='dark'||id==='system')&&['blue','violet','amber'].includes(legacy)){const v={blue:['#2459A7','#A8C9FF','#E6EEFC','#2E405D'],violet:['#6A42A4','#CFB5FF','#F0EAFA','#433653'],amber:['#815307','#EDCA8C','#FCF0D9','#49402F']}[legacy];colors.accent=v[name==='dark'?1:0];colors.selection=v[name==='dark'?3:2];}return colors;
}
function qaCleanName(s){if(typeof s!=='string')throw Error('Введите название темы');const n=s.trim();if(!n||n.length>64||/[\u0000-\u001f\u007f]/.test(n))throw Error('Название: от 1 до 64 печатных символов');return n;}
function qaCopyColors(o){if(!o||Array.isArray(o)||typeof o!=='object'||Object.keys(o).length!==qaKeys.length||Object.keys(o).some(k=>!qaKeys.includes(k)))throw Error('Неверный набор цветов темы');return Object.fromEntries(qaKeys.map(k=>{const h=qaColor(o[k]);if(!h)throw Error('Недопустимый цвет: '+k);return [k,h]}));}
export function qaDefault(oldTheme='',legacy='green'){return {version:1,choice:oldTheme==='dark'?'dark':oldTheme==='system'?'system':'classic',legacy:['green','blue','violet','amber'].includes(legacy)?legacy:'green',density:'standard',scale:100,custom:qaPalette('classic',false,legacy),presets:[]};}
export function qaParseState(raw,previous,legacy){
 const base=qaDefault(previous,legacy);if(!raw)return base;if(typeof raw!=='string'||raw.length>196608)throw Error('Файл настроек слишком велик');let o=JSON.parse(raw);
 if(o?.version!==1||!['compact','standard','comfortable'].includes(o.density)||![85,100,115,130].includes(o.scale)||!Array.isArray(o.presets)||o.presets.length>QA_LIMIT)throw Error('Неверный формат настроек оформления');
 const seen=new Set(),names=new Set(),presets=o.presets.map(p=>{if(!p||!/^p[1-9]\d{0,7}$/.test(p.id)||seen.has(p.id))throw Error('Неверный идентификатор темы');const name=qaCleanName(p.name);if(names.has(name.toLocaleLowerCase('ru')))throw Error('Имена тем повторяются');seen.add(p.id);names.add(name.toLocaleLowerCase('ru'));return {id:p.id,name,colors:qaCopyColors(p.colors)};});
 if(!Object.hasOwn(QA_NAMES,o.choice)&&!seen.has(o.choice))throw Error('Активная тема не найдена');return {...base,choice:o.choice,legacy:['green','blue','violet','amber'].includes(o.legacy)?o.legacy:'green',density:o.density,scale:o.scale,custom:qaCopyColors(o.custom),presets};
}
export function qaColors(s,dark=false){const p=s.presets.find(x=>x.id===s.choice);return p?{...p.colors}:s.choice==='custom'?{...s.custom}:qaPalette(s.choice,dark,s.legacy);}
export function qaEdited(s,key,value,dark=false){const color=qaColor(value);if(!qaKeys.includes(key)||!color)throw Error('Введите #RRGGBB или rgb(0, 0, 0)');const colors=qaColors(s,dark);colors[key]=color;return {...s,choice:'custom',custom:colors};}
export function qaName(s,requested,except=''){const name=qaCleanName(requested);if(s.presets.some(x=>x.id!==except&&x.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')))throw Error('Тема с таким именем уже есть');return name;}
export function qaAdd(s,name,colors){if(s.presets.length>=QA_LIMIT)throw Error('Сохранено 24 темы. Удалите ненужную тему.');name=qaName(s,name);let n=1;while(s.presets.some(p=>p.id==='p'+n))n++;const p={id:'p'+n,name,colors:qaCopyColors(colors)};return {...s,choice:p.id,custom:{...p.colors},presets:[...s.presets,p]};}
export function qaEditPreset(s,id,name,colors){if(!s.presets.some(p=>p.id===id))throw Error('Выберите сохранённую тему');return {...s,presets:s.presets.map(p=>p.id===id?{...p,name:qaName(s,name,id),colors:colors?qaCopyColors(colors):p.colors}:p)};}
export function qaDelete(s,id){const p=s.presets.find(p=>p.id===id);if(!p)throw Error('Выберите сохранённую тему');return {...s,choice:s.choice===id?'custom':s.choice,custom:s.choice===id?{...p.colors}:s.custom,presets:s.presets.filter(x=>x.id!==id)};}
export function qaExport(name,colors){return JSON.stringify({format:QA_FORMAT,version:1,name:qaCleanName(name),colors:qaCopyColors(colors)},null,2);}
export function qaImport(s,raw){if(typeof raw!=='string'||raw.length>32768)throw Error('Тема должна быть меньше 32 КиБ');const o=JSON.parse(raw);if(!o||Array.isArray(o)||Object.keys(o).sort().join(',')!=='colors,format,name,version'||o.format!==QA_FORMAT||o.version!==1)throw Error('Файл не является темой Quantum Appearance v1');const colors=qaCopyColors(o.colors),original=qaCleanName(o.name);let name=original,i=2;while(s.presets.some(p=>p.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')))name=original.slice(0,55)+' ('+(i++)+')';return qaAdd(s,name,colors);}
const qaPairs={text:[4.5,'panel','bg','workspace','ribbon','selection','hover','pressed'],muted:[4.5,'panel','ribbon'],accent:[4.5,'panel'],icon:[3,'panel','ribbon']};
export function qaWarnings(c){return Object.entries(qaPairs).flatMap(([key,[limit,...bgs]])=>bgs.map(bg=>({key,bg,limit,ratio:qaRatio(c[key],c[bg])})).filter(x=>x.ratio<limit));}
function qaToward(input,bg,limit){const score=h=>Math.min(...bg.map(b=>qaRatio(h,b)));if(score(input)>=limit)return input;let best=input,max=score(input);for(let n=1;n<=255;n++)for(const target of ['#000000','#FFFFFF']){const c=qaMix(input,target,n/255),v=score(c);if(v>=limit)return c;if(v>max){best=c;max=v;}}return best;}
export function qaCorrect(c){const out=qaCopyColors(c),surfaces=qaPairs.text.slice(1);out.text=qaToward(out.text,surfaces.map(k=>out[k]),4.5);if(surfaces.some(k=>qaRatio(out.text,out[k])<4.5)){out.text=qaInk(out.panel);for(const k of surfaces)out[k]=qaToward(out[k],[out.text],4.5);}for(const key of ['muted','accent','icon']){const [limit,...bgs]=qaPairs[key];out[key]=qaToward(out[key],bgs.map(k=>out[k]),limit);if(bgs.some(k=>qaRatio(out[key],out[k])<limit))out[key]=out.text;}return out;}
export function qaTokens(s,dark=false){const c=qaColors(s,dark),mode=qaLum(c.panel)<.20?'dark':'light',on=qaInk(c.accent),navInk=qaInk(c.nav);const a={bg:c.bg,'workspace-bg':c.workspace,panel:c.panel,surface:c.panel,'surface-alt':c.ribbon,'surface-raised':c.workspace,ribbon:c.ribbon,text:c.text,muted:c.muted,border:c.line,'border-strong':qaToward(c.line,[c.panel],3),accent:c.accent,'accent-secondary':c.secondary,'accent-fill':c.accent,'accent-fill-hover':qaMix(c.accent,on==='#000000'?'#FFFFFF':'#000000',.09),'accent-fill-pressed':qaMix(c.accent,on==='#000000'?'#FFFFFF':'#000000',.15),'accent-soft':c.selection,selected:c.selection,selection:c.selection,'selected-hover':c.hover,'accent-border':c.accent,'on-accent':on,focus:qaToward(c.accent,[c.panel],3),hover:c.hover,pressed:c.pressed,icon:c.icon,shell:c.nav,'shell-text':navInk,'shell-muted':qaToward(qaMix(navInk,c.nav,.32),[c.nav],4.5),'shell-border':qaMix(c.nav,navInk,.31),'shell-hover':qaMix(c.nav,navInk,.13),'shell-accent':qaToward(c.secondary,[c.nav],4.5)};
 for(const k of QA_MODULES){a['module-'+k]=c['module-'+k];a['module-on-shell-'+k]=qaToward(c['module-'+k],[c.nav],3);}const d={compact:[26,24,3],standard:[32,26,6],comfortable:[40,32,8]}[s.density],px=n=>Math.max(1,Math.round(n*s.scale/100))+'px';Object.assign(a,{control:px(d[0]),'control-compact':px(d[1]),'command-gap':px(d[2]),'type-caption':px(11),'type-label':px(12),'type-body':px(13),'type-heading':px(16),'icon-sm':px(16),'icon-md':px(20),'icon-lg':px(24),'target-min':Math.max(24,parseInt(px(24)))+'px','ui-scale':String(s.scale/100)});return {mode,tokens:Object.fromEntries(Object.entries(a).map(([k,v])=>['--qo-'+k,v]))};}

export function qaQuickAccent(s,id,dark=false){
 if(!['green','blue','violet','amber'].includes(id))throw Error('Неизвестный акцент');
 if(['classic','dark','system'].includes(s.choice))return {...s,legacy:id};
 const c=qaColors(s,dark),set=qaPalette(qaLum(c.panel)<.20?'dark':'classic',false,id);
 return {...s,legacy:id,choice:'custom',custom:{...c,accent:set.accent,selection:set.selection}};
}
export function qaQuickActive(c){const mode=qaLum(c.panel)<.20?'dark':'classic';return ['green','blue','violet','amber'].find(k=>qaPalette(mode,false,k).accent===c.accent)||'';}
