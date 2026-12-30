/* DI04 browser gate, exact local HTML artifacts, no production data.
 * Usage: npm run test:visual:di04 -- normal.html demo.html isolated-evidence-dir
 * A child failure is recorded and never converted into PASS.
 */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),H=require('node:crypto'),{spawnSync}=require('node:child_process');
(async()=>{const [normal,demo,out]=process.argv.slice(2).map(x=>P.resolve(x));
if(!normal||!demo||!out)throw Error('Use normal.html demo.html evidence-dir');await fs.mkdir(out,{recursive:true});
const sha=async f=>H.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const specs=[
 ['zoom','di04-component-zoom.cjs',demo,['--full','--all-hosts','--mutation']],
 ['zoom-contexts','di04-component-contexts.cjs',normal,[]],
 ['forced-colors','di04-component-forced-focus.cjs',demo,[]],
 ['ink-theme-1366','di04-ink-theme.cjs',demo,['after','1366']],
 ['ink-theme-2047','di04-ink-theme.cjs',demo,['after','2047']],
 ['writer-icons','di04-writer-icons.cjs',normal,[]],
 ['slide-icons','di04-slide-stack-icons.cjs',normal,['after']],
 ['angle-icons','di04-science-angle-icons.cjs',normal,['after']],
 ['panels','di04-teaching-panels.cjs',demo,['after']],
 ['panel-edges','di04-teaching-edges.cjs',demo,[]],
 ['students','di04-teaching-hub.cjs',normal,['after']],
 ['ribbons','di04-editors-ribbons.cjs',normal,['after']],
 ['font-menu','di04-editors-menu.cjs',normal,['after']],
 ['nested','di04-editors-nested.cjs',normal,['after']],
 ['ink-real-zoom','di04-ink-real-zoom.cjs',normal,[]],
 ['file-roundtrip','di04-editors-file-roundtrip.cjs',normal,[]],
 ['studio-ink','di04-studio-ink.cjs',normal,[]],
 ['shell','di04-shell.cjs',normal,['after']],
 ['demo-entry','di04-demo-entry.cjs',demo,[]],
 ['creative','di03-component-buttons.cjs',normal,[]]
];
const result={normalSHA:await sha(normal),demoSHA:await sha(demo),runs:[]};
for(const [name,script,input,flags] of specs){const evidence=P.join(out,name);await fs.mkdir(evidence,{recursive:true});const t=Date.now();const run=spawnSync(process.execPath,[P.join(__dirname,script),input,evidence,...flags],{encoding:'utf8',timeout:240000,maxBuffer:8*1024*1024,windowsHide:true});await fs.writeFile(P.join(evidence,'gate.log'),(run.stdout||'')+'\n'+(run.stderr||'')+'\n'+(run.error?.message||''));const state={name,script,flags,status:run.status,signal:run.signal,ms:Date.now()-t};result.runs.push(state);console.log(JSON.stringify(state));await fs.writeFile(P.join(out,'gate.json'),JSON.stringify(result,null,2));if(run.status!==0)process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1});
