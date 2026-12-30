import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('DI04: both Ink hosts share scoped appearance binding; author color and sheet stay untouched',()=>{
 const s=source('src/core/ink/creative.js'),c={CSS:{supports:(key,v)=>key==='color'&&/^#[a-f\d]{6}$/i.test(v)}};
 vm.runInNewContext(s.slice(s.indexOf('function inkApplyCreativeChrome'),s.indexOf('// Studio supplies')),c);
 const e=()=>{const v={};return {v,dataset:{},style:{setProperty:(k,x)=>v[k]=x,removeProperty:k=>delete v[k]}}};
 const body=e(),space=e(),paper=Object.freeze({stroke:'#f00',grid:false}),host={theme:'light',currentTheme:()=>'dark',appearance:()=>({'--qo-accent-fill':'#93214a','--qo-focus':'#122334','--qo-icon-sm':'21px','--paper':'#abcdef','--qo-type-body':'url(https://invalid)','--qo-fake':'#ffffff'})};
 c.inkBindOfficeChrome(host,body,space);assert.equal(body.dataset.theme,'dark');assert.equal(body.v['--qo-accent-fill'],'#93214a');assert.equal(body.v['--qo-icon-sm'],'21px');assert.equal(body.v['--paper'],undefined);assert.equal(body.v['--qo-type-body'],undefined);assert.equal(body.v['--qo-fake'],undefined);
 host.updateTheme('light');host.updateAppearance({'--qo-accent-fill':'#113355'});assert.equal(body.v['--qo-accent-fill'],'#113355');assert.equal(body.v['--qo-icon-sm'],undefined);assert.equal(space.dataset.theme,'light');assert.deepEqual(paper,{stroke:'#f00',grid:false});
 const hostSource=source('src/core/work-ink.js');assert.match(hostSource,/addEventListener\('qo-appearance-change',appearance\)/);assert.match(hostSource,/removeEventListener\('qo-appearance-change',appearance\)/);
 assert.match(source('demos/ink-bank/app.js'),/inkBindOfficeChrome\(host,document.body,\$\('workspace'\)\)/);
});
