import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const lib=vm.runInNewContext(read('src/core/workspace-icons.js')+';({std:QO_WORKSPACE_ICONS,render:qoWorkIcon})');
const main=read('src/main.js');
test('Writer: index controls keep distinct names, contextual titles and the two real formatting commands',()=>{
 for(const [cmd,label] of [['superscript','Надстрочный текст'],['subscript','Подстрочный текст']]){
  const m=main.match(new RegExp('<button[^>]+data-command="'+cmd+'"[^>]*>[^<]*</button>'));
  assert.ok(m,cmd);assert.ok(m[0].includes('aria-label="'+label+'"'));assert.match(m[0],/title="[^"]+"/);
  assert.ok(m[0].includes('data-action="writer-cmd"')&&m[0].includes("qoWorkIcon('"+cmd+"',20)"));assert.match(m[0],/aria-pressed=/);
 }
});
test('index optical contract: same x, same numeral, different vertical positions; neither SVG supplies its accessible name',()=>{
 const first=lib.std.superscript,second=lib.std.subscript;const base=p=>p.match(/<path data-base-stroke="" d="([^"]+)"/)[1],index=p=>p.match(/<path data-index-stroke=""[^>]* d="([^"]+)"/)[1];
 assert.equal(base(first),base(second));assert.equal(index(first),index(second));assert.doesNotMatch(first,/translate/);assert.match(second,/translate\(0 11\)/);
 for(const cmd of ['superscript','subscript']){const svg=lib.render(cmd,20);assert.match(svg,/aria-hidden="true"/);assert.match(svg,/focusable="false"/);assert.match(svg,/currentColor/);assert.doesNotMatch(svg,/missing-icon|<text\b|<title\b/);}
});

test('slide stack controls: bring-to-front rises and send-backwards falls; same axis as Photo',()=>{
 assert.match(lib.std.front,/data-stack-direction="up" d="M19.5 19V5/); assert.match(lib.std.back,/data-stack-direction="down" d="M19.5 5v14/);
 assert.ok(main.includes("qoWorkButton('slides-front','На передний план','front'")); assert.ok(main.includes("qoWorkButton('slides-back','На задний план','back'"));
});

test('linked 90-degree construction shows its references; free marker is still a plain corner',()=>{
 const w=read('src/core/work-builder.js');const symbol=k=>w.match(new RegExp(k+":'(<path[^']+)'"))[1];
 assert.doesNotMatch(symbol('freeRight'),/<circle/);assert.equal((symbol('rightAngleMark').match(/<circle/g)||[]).length,2);assert.equal((symbol('rightAngleMark').match(/<path/g)||[]).length,2);
});
