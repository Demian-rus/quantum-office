// Run after npm run build. Only the acceptance copy seeds synthetic examples.
// Use dedicated database names so opening it cannot replace production data.
import {readFileSync,writeFileSync} from 'node:fs';
const source=readFileSync('Quantum-Office.html','utf8');
const common=readFileSync('demos/studio-07a/examples.js','utf8').split(' const forces=start(');
if(common.length!==2)throw Error('Shared example helpers changed');
const fixtures=common[0]+readFileSync('demos/studio-07b/examples.js','utf8')+'\nreturn professionalExamples();\n}';
const start='s.mounting=(async()=>{';
if(source.split(start).length!==2)throw Error('Studio entry point changed');
const html=source.replaceAll('quantum-ink.tools.v2','quantum-studio-07b.tools').replaceAll('quantum-office-materials','quantum-studio-07b-demo')
 .replaceAll("'quantum-office-bank'","'quantum-studio-07b-bank'")
 .replaceAll('quantum-office.education-session.v1','quantum-studio-07b.view')
 .replace(start,()=>start+'\n'+fixtures+`
 if(!localStorage.getItem('studio-07b.seeded')){
  if(!(await materialStore('list',{scope:'all'})).length)await materialStore('restore',{documents:await studioInkExamples()});
  localStorage.setItem('studio-07b.seeded','1');
 }
 `);
const end=html.lastIndexOf('</body>');
writeFileSync('dist/Quantum-Office-STUDIO-07B.html',html.slice(0,end)+'<script>route("studio")</script>'+html.slice(end));
