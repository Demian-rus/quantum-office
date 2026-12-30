/* DI05 exact artifacts: no mocks and no approved-image update. */
const P=require('node:path'),F=require('node:fs/promises'),{spawn}=require('node:child_process'),{createHash}=require('node:crypto');
const [normal,demo,out,previous,archive]=process.argv.slice(2).map(x=>P.resolve(x));
const specs=[
 ['demo-routes','di05-demo-entry.cjs',demo],
 ['editor-tabs','di05-editor-states.cjs',normal],
 ['appearance','di05-appearance.cjs',normal,'OUT','after',previous],
 ['appearance-contexts','di05-appearance-contexts.cjs',normal],
 ['ink','di05-ink-workspace.cjs',demo],
 ['ink-witness','di05-ink-zoom-witness.cjs',previous,normal,archive,'OUT'],
 ['editor-detail','di05-editor-details.cjs',normal,'after'],
 ['ui-contract','di05-ui-contract.cjs',normal],
 ['cube','di02-component-cube.cjs',demo,normal,'OUT','--negative'],
 ['zoom','di04-component-zoom.cjs',demo,'--full','--all-hosts','--mutation'],
 ['zoom-contexts','di04-component-contexts.cjs',normal],
 ['forced-colors','di04-component-forced-focus.cjs',demo],
 ['ink-theme1366','di04-ink-theme.cjs',demo,'after','1366'],
 ['ink-theme2047','di04-ink-theme.cjs',demo,'after','2047'],
 ['panels','di04-teaching-panels.cjs',demo,'after'],
 ['panel-edges','di04-teaching-edges.cjs',demo],
 ['writer-icons','di04-writer-icons.cjs',normal],
 ['slide-icons','di04-slide-stack-icons.cjs',normal,'after'],
 ['angles','di04-science-angle-icons.cjs',normal,'after'],
 ['nested','di04-editors-nested.cjs',normal,'after'],
 ['files','di04-editors-file-roundtrip.cjs',normal],
 ['creative','di03-component-buttons.cjs',normal],
 ['global-ui','global-ui-quality01-gate.cjs','--html',normal,'--out','OUT'],
 ['cold','di05-cold.cjs',previous,normal,demo,archive,'OUT'],
 ['templates','di05-templates.cjs',normal,'after'],
 ['template-areas','di05-template-areas.cjs',normal],
 ['template-zoom','di05-template-zoom.cjs',normal],
 ['bank','di05-teaching-bank.cjs',demo,'after'],
 ['bank-normal','di05-teaching-bank.cjs',normal,'after'],
 ['bank-zoom','di05-teaching-bank-zoom.cjs',normal],
 ['studio-ink','di04-studio-ink.cjs',normal],
 ['atlas','di05-atlas-hidden-selection.cjs',normal],
 ['science-inventory','di05-science-atlas-inventory.cjs',normal]
];
(async()=>{await F.mkdir(out,{recursive:true});const hash=async p=>createHash('sha256').update(await F.readFile(p)).digest('hex');const r={normalSHA:await hash(normal),demoSHA:await hash(demo),runs:[]};let next=0;
 const run=async()=>{while(next<specs.length){const [name,script,input,...flags]=specs[next++],d=P.join(out,name);await F.mkdir(d,{recursive:true});let args=[P.join(__dirname,script),input,...(flags.includes('OUT')?flags.map(x=>x==='OUT'?d:x):[d,...flags])];let start=Date.now();const [status,log]=await new Promise(resolve=>{let log='';const p=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});p.stdout.on('data',x=>log+=x);p.stderr.on('data',x=>log+=x);p.on('error',e=>resolve([null,log+'\n'+e.message]));p.on('close',code=>resolve([code,log]));});await F.writeFile(P.join(d,'gate.log'),log);let row={name,script,status,ms:Date.now()-start};r.runs.push(row);console.log(JSON.stringify(row));if(status!==0)process.exitCode=1;}}
 await Promise.all(Array.from({length:3},run));await F.writeFile(P.join(out,'gate.json'),JSON.stringify(r,null,2));})().catch(e=>{console.error(e);process.exitCode=1});
