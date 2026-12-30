import {wf01HistoricalTest} from './wf01-baseline-witness.mjs';
// Frozen GLOBAL REPAIR source test inventory and essential UI contracts; no browser claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(path.join(root,p),'utf8');
const manifest=JSON.parse(read('tests/fixtures/design-01-baseline.json'));
function walk(dir){return readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(dir+'/'+x.name):[dir+'/'+x.name]);}
const ui=walk('src').filter(x=>x.endsWith('.js')&&!x.includes('/vendor/')).map(read).join('\n');
test('DESIGN-01 retains original test witnesses and pins explicit WF01 harness migrations',()=>{
 assert.equal(manifest.tree,'1f2bfad2254c65e7c7ec93289c270da4a4b70104');
 assert.ok(manifest.files.length>120);
 const h=createHash('sha256');for(const file of manifest.files)h.update(file+'\0').update(wf01HistoricalTest(root,file)).update('\0');assert.equal(h.digest('hex'),manifest.testDigest);
});
test('DESIGN-01 retains stable interaction IDs and main keyboard paths',()=>{
 for(const id of ['qo-about-version','qo-writer-page','qo-writer-title','qo-writer-file','qo-slides-title','qo-photo-canvas','grid-scroll','formula-input','name-box','material-studio','qo-illustration-library'])assert.ok(ui.includes(id),'missing UI identity: '+id);
 for(const a of ['writer-export-qdoc','slides-add','photo-select-tool','workspace-tab','theme-toggle','help-open','sheet','writer','photo','illustrations','diagnostics'])assert.ok(ui.includes(a),'missing action: '+a);
 assert.match(ui,/addEventListener\(['"]keydown['"]/);for(const key of ['Escape','Tab','ArrowLeft','ArrowRight'])assert.ok(ui.includes(key),'missing key: '+key);
 for(const name of ['aria-label','aria-haspopup','role="dialog"','aria-modal','aria-selected'])assert.ok(ui.includes(name),'missing semantic: '+name);
});
test('DESIGN-01 visual harness enumerates physical dimensions + DPI independently of themes',()=>{
 const code=read('scripts/design-visual.cjs');
 for(const wh of ['1280,720','1366,768','1920,1080','2560,1440','3840,2160','1,1.25,1.5,2'])assert.ok(code.includes(wh));
 assert.ok(code.includes('getFullAXTree')&&code.includes('deviceScaleFactor:k')&&code.includes('setViewportSize')&&code.includes('p.screenshot('));
 assert.ok(code.includes('r.abort()')&&code.includes('127.0.0.1')&&!code.includes('launchPersistentContext'));
});
