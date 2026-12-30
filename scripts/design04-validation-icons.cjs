/* Static callable commands and icon source inventory. Rendering/semantics must also be assessed in the actual browser's controls.json. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function scan(folder=root){
 const read=s=>fs.readFileSync(path.join(folder,s),'utf8'),ctx=vm.createContext({});
 const catalog=vm.runInContext(read('src/core/workspace-icons.js')+';({keys:[...new Set([...Object.keys(QO_WORKSPACE_ICONS),...Object.keys(QO_LUCIDE),...Object.keys(icons)])].sort(),labels:QO_ICON_LABELS})',ctx);
 const entries=[],literals=new Map(),unresolved=new Map();const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(path.join(p,f.name)):path.join(p,f.name));
 for(const file of walk(path.join(folder,'src')).filter(x=>/\.(js|html)$/.test(x)&&!x.includes(path.sep+'vendor'+path.sep))){
  const relative=path.relative(folder,file).split(path.sep).join('/'),body=fs.readFileSync(file,'utf8'),rows=body.split(/\r?\n/);
  rows.forEach((s,i)=>{
   const at=relative+':'+(i+1);
   for(const m of s.matchAll(/\b(data-(?:action|ms|qd-action|qw-action|il-action|hub-action|tool|sheet-op))\s*=\s*["']([^"'<>]{1,130})["']/g)){
    const dynamic=/[+$\\{}]/.test(m[2]);entries.push({source:at,handler:m[1],key:m[2],dynamic});
   }
   for(const rx of [/\bqoWorkIcon\(\s*['"]([^'"]+)['"]/g,/\bqo(?:WorkButton|PhotoElement)\(\s*['"][^'"]*['"]\s*,\s*['"][^'"]*['"]\s*,\s*['"]([^'"]+)['"]/g,/\bqoPhoto(?:Button|SideButton)\(\s*['"][^'"]*['"]\s*,\s*['"]([^'"]+)['"]/g]){
    for(const m of s.matchAll(rx)){const group=catalog.keys.includes(m[1])?literals:unresolved;if(!group.has(m[1]))group.set(m[1],[]);group.get(m[1]).push(at);}
   }
  });
 }
 return {staticOnly:true,unscanned:'Generated runtime keys and CSS/printed-math glyphs are not inferred from literal calls. Browser controls.json is reported separately.',catalog:catalog.keys.map(key=>({key,label:catalog.labels[key]})),commandOccurrences:entries.length,distinctLiteralCommands:new Set(entries.filter(x=>!x.dynamic).map(x=>x.handler+'='+x.key)).size,entries,iconSources:Object.fromEntries(literals),unresolved:Object.fromEntries(unresolved)};
}
module.exports={scan};if(require.main===module){const out=process.argv[2];if(!out)throw Error('Provide a fresh output directory for the inventory');const result=scan();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'icon-source-inventory.json'),JSON.stringify(result,null,2),{flag:'wx'});console.log(result.catalog.length+' icon keys, '+result.distinctLiteralCommands+' literal commands, '+Object.keys(result.unresolved).length+' unresolved icon names');}
