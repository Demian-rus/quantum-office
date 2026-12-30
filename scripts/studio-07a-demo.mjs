// Run after npm run build. Only the acceptance copy seeds synthetic examples.
// Use dedicated database names so opening it cannot replace production data.
import {readFileSync,writeFileSync} from 'node:fs';
const source=readFileSync('Quantum-Office.html','utf8');
const fixtures=readFileSync('demos/studio-07a/examples.js','utf8');
const start='s.mounting=(async()=>{';
if(source.split(start).length!==2)throw Error('Studio entry point changed');
const html=source.replaceAll('quantum-office-materials','quantum-studio-07a-demo')
 .replaceAll("'quantum-office-bank'","'quantum-studio-07a-bank'")
 .replaceAll('quantum-office.education-session.v1','quantum-studio-07a.view')
 .replace(start,()=>start+'\n'+fixtures+`
 if(!localStorage.getItem('studio-07a.seeded')){
  if(!(await materialStore('list',{scope:'all'})).length)await materialStore('restore',{documents:await studioInkExamples()});
  localStorage.setItem('studio-07a.seeded','1');
 }
 `);
const end=html.lastIndexOf('</body>');
writeFileSync('dist/Quantum-Office-STUDIO-07A.html',html.slice(0,end)+'<script>route("studio")</script>'+html.slice(end));
