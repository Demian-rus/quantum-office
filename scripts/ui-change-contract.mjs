/* Incremental authoring gate. A control added to any UI template (not only a DEMO
 * route) must not arrive as a bare system button. Theme colours in documents are
 * intentionally outside the gate. The companion browser gate checks dynamic DOM.
 * The pinned DI04 source snapshot stores only hashes of exact normalized button
 * tags and CSS lines. It enables the identical comparison in a public checkout
 * where the restored local source history is not available. */
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
const baseDefault='83a690338d4c93f137bce7ce079007ae44efd892';
const snapshotDigest='e45bc2541ad6120214f03125628e3056652db0e223270c37ba1a558616818a30';
const sourcePath=p=>/^(src\/|demos\/(ink|ink-bank)\/)/.test(p)&&/\.(js|mjs|css|html)$/.test(p)&&!p.includes('/vendor/');
const hash=t=>createHash('sha256').update(t).digest('hex');
const tags=t=>[...t.matchAll(/<button\b[^>]{0,1350}>/gi)].map(m=>m[0].replace(/\s+/g,' '));
const oldSnapshot=(before,file)=>{const buttons={};for(const t of tags(before)){const h=hash(t);buttons[h]=(buttons[h]||0)+1;}return {sourceHash:hash(before.replace(/\r\n/g,'\n')),buttons,cssLines:file.endsWith('.css')?[...new Set(before.split(/\r?\n/).map(x=>hash(x.trim())))]:[]};};
function issuesFromSnapshot(old,after,file){
 const counts=new Map(Object.entries(old.buttons));
 const issues=[];for(const t of tags(after)){const h=hash(t);if(counts.get(h)>0){counts.set(h,counts.get(h)-1);continue;}
 if(!/\b(?:data-qo-command|class|id)\s*=/.test(t)&&!t.includes('${')&&!/[+][\s\S]*[+]/.test(t))issues.push(file+': new button without a component or source-owned styling hook: '+t.slice(0,200));
 }
 const prev=new Set(old.cssLines);
 if(file.endsWith('.css'))for(const line of after.split(/\r?\n/)){if(prev.has(hash(line.trim())))continue;
 if(/transition\s*:\s*all\b/i.test(line))issues.push(file+': transition: all on changed UI styling');
 if(/(?:^|})\s*button\s*(?::hover\s*)?\{[^}]*\b(?:transform|translate)\s*:/i.test(line))issues.push(file+': global motion on real button geometry');}
 return [...new Set(issues)];
}
export function uiNewControlIssues(before,after,file){return issuesFromSnapshot(oldSnapshot(before,file),after,file);}
export function uiChangedSourceReport(root=process.cwd(),base=process.env.QO_UI_BASE||baseDefault){
 const git=args=>execFileSync('git',['-c','safe.directory='+root.replace(/\\/g,'/'),'-C',root,...args],{encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true,stdio:['ignore','pipe','pipe']});
 let available=true;try{git(['cat-file','-e',base+'^{commit}']);}catch{available=false;}
 if(available){
 const files=[...new Set((git(['diff','--name-only','--diff-filter=ACMR','-z',base])+'\0'+git(['ls-files','--others','--exclude-standard','-z'])).split('\0').filter(sourcePath))];
 const issues=[];for(const f of files){let old='';try{old=git(['show',base+':'+f]);}catch{}const fp=path.join(root,f);if(fs.existsSync(fp))issues.push(...uiNewControlIssues(old,fs.readFileSync(fp,'utf8'),f));}return {base,files,issues};
 }
 if(base!==baseDefault)throw Error('Explicit UI base is unavailable: '+base);
 const raw=fs.readFileSync(path.join(root,'tests/fixtures/di04-ui-baseline-signatures.json'),'utf8');
 if(hash(raw)!==snapshotDigest)throw Error('Pinned DI04 UI signature fixture checksum mismatch');
 const snapshot=JSON.parse(raw);if(snapshot.base!==baseDefault)throw Error('Unexpected DI04 UI baseline identity');
 const files=[],issues=[];for(const f of new Set((git(['ls-files','-z'])+'\0'+git(['ls-files','--others','--exclude-standard','-z'])).split('\0').filter(sourcePath))){
  const fp=path.join(root,f);if(!fs.existsSync(fp))continue;const after=fs.readFileSync(fp,'utf8'),old=snapshot.files[f]||oldSnapshot('',f);
  if(old.sourceHash===hash(after.replace(/\r\n/g,'\n')))continue;files.push(f);issues.push(...issuesFromSnapshot(old,after,f));
 }
 return {base,files,issues};
}

