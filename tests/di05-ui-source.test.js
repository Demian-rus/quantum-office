import test from 'node:test';import assert from 'node:assert/strict';import {uiChangedSourceReport,uiNewControlIssues} from '../scripts/ui-change-contract.mjs';
test('DI05: new and changed UI sources declare component styling hooks',()=>{const r=uiChangedSourceReport();assert.deepEqual(r.issues,[],r.issues.join('\n'));});
test('DI05: bare nested button and global motion fail; authored content and common real button pass',()=>{
 assert.equal(uiNewControlIssues('','<section role="menu"><button data-action="unregistered">Action</button></section>','src/new-dialog.js').length,1);
 assert.deepEqual(uiNewControlIssues('','<button type="button" data-qo-command="command">Action</button>','src/new-dialog.js'),[]);
 assert.equal(uiNewControlIssues('','button:hover {transform:translateY(-2px);transition: all .2s}','src/new.css').length,2);
 assert.deepEqual(uiNewControlIssues('','.author-page{color:#acf418}','src/example.css'),[]);
});
