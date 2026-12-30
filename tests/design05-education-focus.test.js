import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),hub=read('src/core/student-hub.js'),work=read('src/core/work-builder.js');
const fn=(source,name)=>{const a=source.indexOf('function '+name+'(');if(a<0)return '';const b=source.indexOf('\nfunction ',a+10);return source.slice(a,b<0?undefined:b);};
test('work dialog derives its accessible name from the visible heading; modal closure returns focus when the browser did not',()=>{
 const seen=[],opener={isConnected:true,focus:()=>seen.push('restore')},body={append(d){d.isConnected=true;}},attrs={};let close,actualSelected;
 const d={setAttribute:(k,v)=>attrs[k]=v,querySelector:s=>s==='header>strong'?{textContent:'Формула № 2'}:{},addEventListener:(k,cb)=>{if(k==='close')close=cb;},remove(){this.isConnected=false},showModal(){seen.push('modal')}};
 const document={body,activeElement:opener,getElementById:()=>null,createElement:()=>d};
 const g=vm.createContext({document,qwReleaseMode(){},qoWorkIcon:()=>''});vm.runInContext(fn(work,'qwDialog'),g);actualSelected=g.qwDialog('Формула № 2','<input>');assert.equal(actualSelected,d);assert.equal(d.id,'qw-dialog');assert.equal(attrs['aria-label'],'Формула № 2');document.activeElement=body;close();assert.deepEqual(seen,['modal','restore']);
});
test('student panel exposes expanded state; keyboard open and close choose a predictable focus target',()=>{
 const seen=[],trigger={focus:()=>seen.push('trigger')},close={focus:()=>seen.push('close')};
 const g=vm.createContext({qoHubOpen:false,qoHubDecorate:()=>seen.push('draw'),document:{querySelector:s=>s.includes('sheet-panel')?close:trigger}});
 vm.runInContext(fn(hub,'qoHubCloseSheetPanel')+fn(hub,'qoHubOnClick').split("\napp.addEventListener")[0].split("\ndocument.addEventListener")[0],g);
 const click=(action,detail)=>g.qoHubOnClick({detail,target:{closest:()=>({dataset:{hubAction:action}})},preventDefault(){},stopImmediatePropagation(){}});
 click('toggle',0);assert.equal(g.qoHubOpen,true);assert.deepEqual(seen,['draw','close']);click('close',0);assert.equal(g.qoHubOpen,false);assert.deepEqual(seen,['draw','close','draw','trigger']);
 assert.match(fn(hub,'qoHubSheetDecorate'),/setAttribute\('aria-expanded',String\(qoHubOpen\)\)/);assert.match(fn(hub,'qoHubSheetDecorate'),/aria-controls="qo-hub-sheet-panel"/);
});
