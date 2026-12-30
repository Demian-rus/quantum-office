// QUANTUM DESIGN 02: exercise production view commands with isolated adapters; not a browser/DPI certificate.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const range=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,a);return src.slice(i,j);};
const run=(s,g)=>vm.runInNewContext(s,g);
const esc=s=>String(s).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
test('home resumes the exact current book; never substitutes a new document and names are escaped',()=>{
 const b={id:'a"><x>',name:'Механика & задачи',sheets:[{}],updated:4};
 const g={workspace:{books:[b]},book:()=>b,qoWriter:{name:'A<script>'},qoSlides:{name:'B'},qoPhotoFile:'C',qoEducationView:{},officeBackupScope:'архив',niceDate:()=>'',esc,launcherIcon:()=>'',qoHeaderIcon:()=>''};
 run(range('function homepage(){','// TASK089:'),g);let html=g.homepage(),link=html.match(/<button[^>]+class="qx-resume-book"[^>]+>/)?.[0];
 assert.ok(link);assert.match(link,/data-action="open" data-id="a&quot;&gt;&lt;x&gt;"/);assert.match(link,/Механика &amp; задачи/);assert.match(html,/A&lt;script&gt;/);
 g.book=()=>null;assert.doesNotMatch(g.homepage(),/class="qx-resume-book"/);
 for(const a of ['template-create','launcher-writer-open','launcher-photo-open','launcher-work','launcher-bank'])assert.ok(html.includes('data-action="'+a+'"'));
});
test('Writer focus hides only the ribbon in place; structure has a keyboard destination and editor selection survives the view toggle',()=>{
 const controls={},paper={focused:0,focus(){this.focused++}},tab={focused:0,focus(){this.focused++}},main={dataset:{}},tools={hidden:false},button={closest:()=>main,setAttribute:(k,v)=>{controls[k]=v}};
 const g={qoWriterNavVisible:false,qoWriterNavMode:'find',document:{querySelector:()=>tab,getElementById:id=>id==='qx-writer-tools'?tools:paper},qoWriterNavToggle(open,mode){g.qoWriterNavVisible=open;g.qoWriterNavMode=mode;}};
 run(range('let qxWriterFocus=','function qoWriterPage(){'),g);
 g.qxWriterViewCommand('writer-focus-toggle',button);assert.equal(tools.hidden,true);assert.equal(paper.focused,1);assert.equal(controls['aria-pressed'],'true');
 g.qxWriterViewCommand('writer-focus-toggle',button);assert.equal(tools.hidden,false);assert.equal(controls['aria-pressed'],'false');
 g.qxWriterViewCommand('writer-map-toggle',button);assert.equal(g.qoWriterNavVisible,true);assert.equal(g.qoWriterNavMode,'outline');assert.equal(tab.focused,1);
 g.qxWriterViewCommand('writer-map-toggle',button);assert.equal(g.qoWriterNavVisible,false);assert.equal(tab.focused,1);
});
test('Sheets Esc restores original raw formula before focus/blur; Enter submits existing edit and IME keeps native behavior',()=>{
 let field={value:'draft'},commits=[],cells={'B4':'=1+1'};
 const g={sheet:()=>cells,activeCell:'B4',getCell:(s,k)=>({value:s[k]}),document:{getElementById:()=>({focus:()=>{commits.push(field.value)}})}};
 run(range('function qxSheetFormulaKey(','function sheetpage(){'),g);
 const fire=(key,extra={})=>{let prevented=false;g.qxSheetFormulaKey({key,target:field,preventDefault(){prevented=true},stopPropagation(){},...extra});return prevented};
 assert.ok(fire('Escape'));assert.deepEqual(commits,['=1+1']);field.value='=4+3';assert.ok(fire('Enter'));assert.equal(commits.at(-1),'=4+3');
 for(const k of ['isComposing','altKey','ctrlKey','metaKey'])assert.equal(fire('Enter',{[k]:true}),false);assert.equal(fire('x'),false);assert.equal(commits.length,2);
 assert.match(src,/t\.id==='formula-input'\)\{if\(t\.value===getCell\(sheet\(\),activeCell\)\.value\)return;try\{transact/);
});
test('Slides rehearsal starts on the selected slide, clamps at each end, restores its exact editing trigger and never writes to the model',()=>{
 const state={active:1,selected:'obj',slides:[{id:'one'},{id:'two'},{id:'three'}]},before=JSON.stringify(state);
 let opened=0,closed=0,returnFocus=0,firstFocus=0;
 const props=()=>({setAttribute(k,v){this[k]=v}}),prev=props(),next=props(),exit={focus:()=>firstFocus++},out={},frame={};
 const parts={'[data-action="slides-exit"]':exit,'[data-action="slides-next"]':next,'[data-action="slides-prev"]':prev,'output':out,'.qo-slide-frame':frame};
 const overlay={hidden:true,dataset:{},querySelector:k=>parts[k],showModal(){opened++},close(){closed++},replaceChildren(){this.innerHTML=''}};
 const trigger={isConnected:true,focus:()=>returnFocus++},g={qoSlides:state,qoSlide:()=>state.slides[state.active],qoWorkIcon:()=>'',qoSlidePreview:s=>s.id,document:{getElementById:()=>overlay}};
 run(range('let qxShowTrigger=','let qoSlideDrag='),g);g.qoSlidesPresent(trigger);assert.equal(opened,1);assert.equal(firstFocus,1);assert.equal(out.textContent,'2 / 3');g.qoSlidesPresent(trigger);assert.equal(opened,1);
 g.qxShowStep(1);g.qxShowStep(1);assert.equal(overlay.dataset.cursor,'2');assert.equal(frame.outerHTML,'three');assert.equal(next['aria-disabled'],'true');
 g.qxShowStep(-1);g.qxShowStep(-1);g.qxShowStep(-1);assert.equal(prev['aria-disabled'],'true');assert.equal(frame.outerHTML,'one');
 let prevented=0;overlay.oncancel({preventDefault:()=>prevented++});assert.equal(prevented,1);assert.equal(closed,1);assert.equal(overlay.hidden,true);assert.equal(returnFocus,1);assert.equal(JSON.stringify(state),before);
});
test('slide strip names use meaningful text, can recover after a cleared title and give honest empty-slide alternatives',()=>{
 const g={};run(range('function qxSlideCaption(','function qoSlidesPage(){'),g);
 assert.equal(g.qxSlideCaption({items:[{kind:'text',text:' второе '},{kind:'text',id:'title',text:' Заголовок\n урока  '}]}),'Заголовок урока');
 assert.equal(g.qxSlideCaption({items:[{kind:'text',id:'title',text:' '},{kind:'text',text:'Повторение'}]}),'Повторение');
 assert.equal(g.qxSlideCaption({items:[{kind:'image'}]}),'Без заголовка');assert.equal(g.qxSlideCaption({items:[]}),'Пустой слайд');
 assert.ok(g.qxSlideCaption({items:[{kind:'text',text:'x'.repeat(3000)}]}).length<=90);
});
test('raster result exposes both editable QSTUDIO and flattened whole canvas PNG only inside the image inspector; corresponding existing export handlers remain',()=>{
 const g={document:{querySelectorAll:()=>[]},PHOTO_DEFAULTS:{},qoPhotoOpenSections:new Set(),qoPhotoTool:'select',qoPhotoCompare:false,qoPhotoButton:(a,i,l,attr='')=>'<button data-action="photo-'+a+'" '+attr+'>'+l+'</button>',qoPhotoAdjustControl:()=>''};
 run(range('function qoPhotoImageInspector(','const qoTextLayouts='),g);
 const html=g.qoPhotoImageInspector({kind:'image',locked:true});assert.match(html,/data-action="photo-flip-x" disabled/);assert.match(html,/data-action="photo-flip-y" disabled/);
 assert.match(html,/class="qx-photo-delivery"[^]*photo-export-project[^]*QSTUDIO[^]*photo-export[^]*Весь холст · PNG/);
 assert.match(src,/if\(action==='photo-export-project'\)\{qoOfficeSave\(\)/);assert.match(src,/if\(action==='photo-export'\)\{qoPhotoExport\(\)/);
});
test('success of local writes is not announced as a file save and repeated writes leave identical text alone',()=>{
 let text='',writes=0;const n={dataset:{},get textContent(){return text},set textContent(v){writes++;text=v},title:''},g={};
 run(range('function qxLocalIndicator(','function updateSaveIndicator()'),g);
 g.qxLocalIndicator(n,true,'Черновик','Не записан','Сохраните файл');g.qxLocalIndicator(n,true,'Черновик','Не записан','Сохраните файл');assert.equal(writes,1);assert.equal(n.dataset.qxWrite,'draft');assert.equal(n.textContent,'Черновик');
 g.qxLocalIndicator(n,false,'Черновик','Не записан','Сохраните файл');assert.equal(writes,2);assert.equal(n.dataset.qxWrite,'error');assert.equal(n.title,'Сохраните файл');
});
test('photo comparison flips only the held control and paints once; never rebuilds focused inspector or mutates project',()=>{
 const g={qoPhotoCompare:false,paints:0,qoPhotoRender(){g.paints++}},label={},attrs={},button={querySelector:s=>s==='span'?label:null,setAttribute:(k,v)=>attrs[k]=v};
 run(range("function qoPhotoExtraAction(","let qoPhotoPan="),g);
 assert.ok(g.qoPhotoExtraAction('photo-compare',button));assert.equal(attrs['aria-pressed'],'true');assert.equal(label.textContent,'Вернуть коррекцию');
 assert.ok(g.qoPhotoExtraAction('photo-compare',button));assert.equal(attrs['aria-pressed'],'false');assert.equal(label.textContent,'До / После');assert.equal(g.paints,2);
});

test('integrated home button uses the actual local Coordinate SVG once without a second spoken name',()=>{
 const g={book:()=>null,page:'home',QO_RELEASE_VERSION:'0.4.17',officeBackupScope:'Архив',esc,qoGlobalTheme:'light'};
 run(readFileSync(new URL('../src/core/workspace-icons.js',import.meta.url),'utf8'),g);
 run(range('function wfSaveName(','function updateSaveIndicator()'),g);run(range('function qoShellCurrent(','function launcherIcon('),g);
 const button=g.topbar().match(/<button class="logo"[^>]+>[\s\S]*?<\/button>/)?.[0];
 assert.ok(button);assert.match(button,/aria-label="Quantum Office: на главную"/);
 assert.equal((button.match(/data-qx-mark="datum-v1"/g)||[]).length,1);assert.match(button,/class="[^"]*qo-qx-brand[^"]*"/);
 assert.match(button,/<span class="logo-mark" aria-hidden="true">/);assert.doesNotMatch(button,/<linearGradient|<title>|qoBrandUnified/);
});

test('Photo start routes precisely to an editable layer or to the original background/project picker; blocked navigation opens neither',()=>{
 const clicks=[],g={page:'home',route(k){g.page=k},document:{getElementById:id=>({click:()=>clicks.push(id)})}};
 run(range('function qxPhotoLauncherInput(','function homepage(){'),g);
 g.qxPhotoLauncherInput(true);g.qxPhotoLauncherInput(false);assert.deepEqual(clicks,['qs-image-file','qo-photo-file']);g.page='home';g.route=()=>{};
 g.qxPhotoLauncherInput(true);assert.equal(clicks.length,2);
});
