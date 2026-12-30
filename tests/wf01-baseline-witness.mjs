
/* WF01 explicitly migrated test harnesses, with immutable pre-WF01 witnesses.
   The historical aggregate hashes remain the same. An arbitrary new change
   to either original or adapted source fails; never refresh a pin to waive a failing test. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const normalize=s=>s.replace(/\r\n/g,'\n');
const digest=s=>createHash('sha256').update(s).digest('hex');
export function wf01HistoricalTest(root,file){
 const rel=file.startsWith('tests/')?file:'tests/'+file;
 const actual=normalize(fs.readFileSync(path.join(root,rel),'utf8'));
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/wf01-test-migrations.json'),'utf8'));
 assert.equal(manifest.base,'243a41f983e2e0750b36423aea440db782437342');
 const entry=manifest.files[rel];
 if(!entry)return actual;
 assert.equal(digest(actual),entry.adaptedSha256,'adapted test changed without an explicit reviewed migration: '+rel);
 const original=normalize(fs.readFileSync(path.join(root,'tests/fixtures/wf01-baseline-source',path.basename(rel)+'.txt'),'utf8'));
 assert.equal(digest(original),entry.originalSha256,'historical test witness changed: '+rel);
 return original;
}
