import {wf01HistoricalTest} from './wf01-baseline-witness.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),root=fileURLToPath(new URL('../',import.meta.url));
const {scan}=require('../scripts/design04-validation-icons.cjs'),{matrix,sceneId}=require('./design04-validation-browser.cjs');
test('the 174 complete baseline test witnesses retain their original digest; explicit WF01 migrations are separately pinned',()=>{
 const pin=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/design04-tests-pin.json'),'utf8')),h=createHash('sha256');assert.equal(pin.source,'6bfed8a171b022962be07a324d8d483b1c5138ea');assert.equal(pin.files.length,174);
 for(const f of pin.files){assert.match(f,/^[\w.-]+\.test\.js$/);h.update(f+'\0'+wf01HistoricalTest(root,f)+'\0');}assert.equal(h.digest('hex'),pin.sha);
});
test('visual matrix pairs all mandatory physical viewport sizes with light/dark/custom and distinguishes simulated high pixel density',()=>{
 const rows=matrix(['light','dark','custom'],'full');assert.equal(new Set(rows.map(sceneId)).size,rows.length);
 for(const [w,h] of [[2047,746],[1920,1080],[1366,768]])for(const t of ['light','dark','custom'])assert.ok(rows.some(x=>x.width===w&&x.height===h&&x.scale===1&&x.theme===t));
 for(const t of ['classic','mineral','precision','titanium','system'])assert.ok(rows.some(x=>x.theme===t));assert.ok(rows.some(x=>x.scale===1.5));
});
test('icon inventory covers feature sources, not just the shell, and every literal renderer key resolves',()=>{
 const r=scan();assert.ok(r.catalog.length>120);assert.ok(r.distinctLiteralCommands>300);assert.deepEqual(r.unresolved,{});for(const n of ['src/main.js','src/core/diagnostics.js','src/core/work-builder.js','src/core/material-studio.js','src/core/illustration-library.js'])assert.ok(r.entries.some(x=>x.source.startsWith(n+':')),n);
 for(const s of r.catalog)assert.match(s.label,/[А-Яа-яЁё]/);
});
test('new QX proposals are isolated review artwork; approval remains on the installed Datum master',()=>{
 const identity=JSON.parse(fs.readFileSync(path.join(root,'brand/qx/identity.json'),'utf8'));assert.equal(identity.selected,'01-datum');
 const proof=fs.readFileSync(path.join(root,'docs/design04-validation/QX-review.svg'),'utf8');assert.match(proof,/Калибр/);assert.match(proof,/Узел/);assert.match(proof,/Орбита/);assert.doesNotMatch(proof,/<script|<image|href=|foreignObject/);
});
