import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,extname} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const files=['index.html','app.js','professional.js','tools.js','publisher.js','store.js','contract.js','bank.css','publisher-profile.js','transfer.js'].map(f=>'demos/ink-bank/'+f);
files.push('Quantum-Office.html','demos/ink/cursor.js','demos/ink/ink.css','src/core/work-solids.js','src/styles/ink01-insert.css','src/styles/ink01-workspace.css','src/styles/command-motion.css','demos/ink-bank/bank-science.css',
  ...['board-geometry','image-model','image-view','image-geometry','paper','appearance','ink','shapes','shape-surface','surface','solids','ink01-geometry2d','ink01-insert','ink01-workspace','paper-editor','creative','bank-science','scientific-export'].map(f=>'src/core/ink/'+f+'.js'));
const routes=new Map(files.map(f=>['/'+f,f]));
routes.set('/','demos/ink-bank/index.html');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const port=process.argv[2]===undefined?41765:Number(process.argv[2]);
const server=createServer(async(req,res)=>{
  const file=routes.get(req.url);
  if(req.headers.host!=='127.0.0.1:'+server.address().port||req.method!=='GET'||!file){res.writeHead(404).end();return;}
  try{let content=await readFile(resolve(root,file),'utf8');
    if(file==='src/core/work-solids.js')content=content.replace(/^export \{[^\n]*\};?\r?\n/gm,'');
    if(file==='Quantum-Office.html')content=content.replace('<head>','<head><script src="/demos/ink-bank/publisher-profile.js"></script>');
    res.writeHead(200,{'Content-Type':types[extname(file)]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(content);}
  catch{res.writeHead(500).end('Missing lab file');}
});
server.listen(port,'127.0.0.1',()=>console.log('Quantum Ink: http://127.0.0.1:'+server.address().port+'/'));
