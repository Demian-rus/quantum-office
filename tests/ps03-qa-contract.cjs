/* Runs the PS03 interaction contract on the ordinary offline HTML.
 * Usage: node tests/ps03-qa-contract.cjs [ordinary.html] [evidence-directory]
 * Browser: QO_CHROME or QO_CHROME_BIN; Windows default installed Edge if present,
 * otherwise the Playwright-managed browser. Never attaches to existing browser.
 */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),file=path.resolve(process.argv[2]||process.env.QO_HTML||path.join(root,'Quantum-Office.html'));
if(!fs.existsSync(file))throw Error('Missing ordinary build: '+file);
const evidence=process.argv[3]||process.env.QO_QA_OUT;const out=evidence?path.resolve(evidence):fs.mkdtempSync(path.join(os.tmpdir(),'qo-ps03-contract-'));
const candidates=[process.env.QO_CHROME,process.env.QO_CHROME_BIN,process.platform==='win32'?path.join(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)','Microsoft','Edge','Application','msedge.exe'):null];const executable=candidates.find(v=>v&&fs.existsSync(v));
const args=[path.join(__dirname,'ps03-qa-word.cjs')];const run=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit',env:{...process.env,QO_HTML:file,QO_QA_FULL:'1',QO_QA_OUT:out,...(executable?{QO_CHROME:executable}:{})}});
console.log('PS03 contract evidence: '+out);if(run.error)throw run.error;process.exitCode=run.status??1;
