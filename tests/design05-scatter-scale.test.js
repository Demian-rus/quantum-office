import test from 'node:test';
import assert from 'node:assert/strict';
import {chartSVG} from '../src/core/charts.js';

test('XY: all five ticks on both axes correspond to the real point scale with or without a side legend', () => {
  const points=[{x:0.3,value:1},{x:0.6,value:3},{x:0.9,value:5}];
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`expected ${a} to coincide with ${b}`);
  for (const legend of ['none','right']) {
    const svg=chartSVG({points,axis:'T²'},'scatter',{legend});
    const marks=[...svg.matchAll(/<circle class="qo-scatter-point" cx="([^"]+)" cy="([^"]+)"/g)].map(m=>[+m[1],+m[2]]);
    assert.equal(marks.length,3);
    const ticks=[...svg.matchAll(/<text x="([^"]+)" y="([^"]+)" font-size="10" text-anchor="(middle|end)" fill="#64748b">([^<]+)<\/text>/g)].map(m=>({x:+m[1],y:+m[2],axis:m[3],number:Number(m[4].replace(',','.'))}));
    for (const [axis,vals] of [['middle',[0.3,0.45,0.6,0.75,0.9]],['end',[5,4,3,2,1]]]) {
      const row=ticks.filter(t=>t.axis===axis);
      assert.equal(row.length,5);
      row.forEach((v,i)=>{
        const fraction=i/4;
        near(v.number,vals[i]);
        if(axis==='middle')near(v.x,marks[0][0]+(marks[2][0]-marks[0][0])*fraction);
        else near(v.y-4,marks[2][1]+(marks[0][1]-marks[2][1])*fraction);
      });
    }
  }
});
