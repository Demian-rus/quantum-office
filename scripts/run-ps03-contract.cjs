/* Ordinary PS03 contract: real browser, independent temp evidence, no user profiles. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),file=path.join(root,'Quantum-Office.html');
const out=process.env.QO_PS03_CONTRACT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'qo-ps03-contract-all-'));
fs.mkdirSync(out,{recursive:true});
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const env={...process.env,...(!process.env.QO_CHROME&&fs.existsSync(edge)?{QO_CHROME:edge}:{})};
const steps=[
 ['ps03-inspector-browser.cjs',[file,path.join(out,'inspector'),'green'],{}],
 ['ps03-photo-inspector-buttons.cjs',[file,path.join(out,'photo-buttons'),'green'],{}],
 ['ps03-qa-contract.cjs',[file,path.join(out,'full-route')],{}],
 ['ps03_type_scope.cjs',[],{QO_HTML:file,QO_QA_OUT:path.join(out,'selection-scope')}]
];
for(const [script,args,extra] of steps){const r=spawnSync(process.execPath,[path.join(root,'tests',script),...args],{cwd:root,env:{...env,...extra},stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1);}
console.log('PS03 contract evidence:',out);
