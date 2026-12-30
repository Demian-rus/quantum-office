
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {wf01HistoricalTest} from './wf01-baseline-witness.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
test('WF01 explicitly witnesses every adapted baseline test and preserves historical pins',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('./fixtures/wf01-test-migrations.json',import.meta.url),'utf8'));
 const files=['design01-independent','design02-independent','design02-office-workflows','design04-shell','design04-validation','design05-shell-accessibility','global-repair-writer-create','quantum-design-office','repair_sheet_persistence','task146_expanded','task1664_export'].map(n=>'tests/'+n+'.test.js');
 assert.deepEqual(Object.keys(manifest.files).sort(),files.sort());
 for(const file of files){const e=manifest.files[file];assert.notEqual(e.originalSha256,e.adaptedSha256);assert.ok(e.reason.length>20);assert.ok(wf01HistoricalTest(root,file).length>0);}
});
