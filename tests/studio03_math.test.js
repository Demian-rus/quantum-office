import test from 'node:test';
import assert from 'node:assert/strict';
import {qwDiagramSVG,qwMath} from '../src/core/work-content.js';
import {qwValidateDiagram} from '../src/core/work-model.js';

const examples=[
 String.raw`\vec{v}`,String.raw`\vec{a}`,String.raw`\vec{F}_{\text{тр}}`,String.raw`\vec{N}`,
 String.raw`m\vec{g}`,String.raw`m\vec{g}\cos\alpha`,String.raw`m\vec{g}\sin\alpha`,
 String.raw`\vec{F}_1+\vec{F}_2`,String.raw`v_{0x}`,String.raw`\omega^2`,
 String.raw`\Delta x`,String.raw`\varphi`,String.raw`\mu`
];

test('PRODUCT-UX-03.1C scientific expressions render as standalone SVG notation',()=>{
 const diagram=qwValidateDiagram(examples.map((source,index)=>({
  kind:'arrow',x:20,y:25+index*20,x2:120,y2:25+index*20,label:'\\('+source+'\\)'
 })));
 assert.deepEqual(diagram.map(o=>o.label),examples.map(source=>'\\('+source+'\\)'));
 const svg=qwDiagramSVG(diagram);
 for(const source of examples){
  assert.ok(svg.includes('data-qw-science-math="'+source.replaceAll('&','&amp;').replaceAll('"','&quot;')+'"'),source);
 }
 assert.equal((svg.match(/data-qw-math-rule/g)||[]).length,9,'each vector expression has its own SVG arrow over its selected symbol');
 assert.doesNotMatch(svg,/<math\b|<foreignObject\b/,'SVG export must not depend on embedded HTML or MathML');
 assert.match(svg,/<text\b/,'letters are emitted as native SVG text');
 assert.match(svg,/<path\b[^>]*data-qw-math-rule/,'vector marks and fraction rules are real SVG paths');
});

test('a vector mark in m vec(g) cos(alpha) belongs only to g',()=>{
 const ast=qwMath(String.raw`m\vec{g}\cos\alpha`);
 assert.equal(ast.t,'row');
 assert.equal(ast.list[0].v,'m');
 assert.equal(ast.list[1].t,'vec');
 assert.equal(ast.list[1].a.t,'row');
 assert.equal(ast.list[1].a.list[0].v,'g');
 assert.equal(ast.list[2].t,'upright');
 assert.equal(ast.list[2].a.v,'cos');
});

test('old natural language diagram captions remain unchanged and do not become math',()=>{
 const label='Сила трения действует вдоль наклонной плоскости.';
 const diagram=qwValidateDiagram([{kind:'arrow',x:25,y:100,x2:180,y2:80,label}]);
 assert.equal(diagram[0].label,label);
 const svg=qwDiagramSVG(diagram);
 assert.match(svg,/<text[^>]*>Сила трения действует вдоль наклонной плоскости\.<\/text>/);
 assert.doesNotMatch(svg,/data-qw-science-math=/);
});
