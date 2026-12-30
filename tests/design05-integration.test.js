import test from 'node:test';
import assert from 'node:assert/strict';
import {qoCreateLayoutPrefs,QO_LAYOUT_KEY} from '../src/core/workspace-layout.js';
const mem=(raw=null)=>({getItem:k=>k===QO_LAYOUT_KEY?raw:null,setItem(k,v){if(k===QO_LAYOUT_KEY)raw=v;}});
test('DESIGN05: direction changes only new-session navigation defaults',()=>{
 for(const direction of ['horizontal','vertical']){
  const storage=mem();const make=()=>qoCreateLayoutPrefs({storage:()=>storage,defaultNavigation:direction});
  const a=make();assert.equal(a.get('global','navigation'),direction);
  const other=direction==='vertical'?'horizontal':'vertical';assert.equal(a.set('global','navigation',other),true);
  assert.equal(make().get('global','navigation'),other);
  a.reset('global');assert.equal(make().get('global','navigation'),direction);
 }
 assert.equal(qoCreateLayoutPrefs({storage:()=>mem(),defaultNavigation:'unknown'}).get('global','navigation'),'horizontal');
});
test('DESIGN05: prior explicit nav preferences remain authoritative across directions',()=>{
 const s=mem(JSON.stringify({v:1,nav:'horizontal',work:{writer:{leftWidth:199}}}));
 const a=qoCreateLayoutPrefs({storage:()=>s,defaultNavigation:'vertical'});
 assert.equal(a.get('global','navigation'),'horizontal');assert.equal(a.get('writer','leftWidth'),199);
});
