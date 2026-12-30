/* Run twice using the same two immutable inputs and baseline output as evidence. */
const {fs,path,assert,source,out,hash,launch,fresh,waitPaint,goPhoto}=require('./ps01-qa-harness.cjs');const {exportUI,qstudio,visibleModel}=require('./ps01-qa-templates.cjs');
async function run(){
 const ref=process.env.QO_QA_REFERENCE, files=[['v1',path.resolve('tests/fixtures/task097-legacy.qstudio')],['v2',process.env.QO_QA_OLD_V2]];assert.ok(files[1][1],'Set QO_QA_OLD_V2 to isolated synthetic historical v2 lesson fixture.');
 fs.mkdirSync(out,{recursive:true});const b=await launch(),report={sha:hash(fs.readFileSync(source)),engine:b.version(),inputs:[],pass:false};
 try{for(const[name,file]of files){const base=JSON.parse(fs.readFileSync(file,'utf8'));const rec={case:name,input:hash(fs.readFileSync(file)),schema:base.version};report.inputs.push(rec);const r=await fresh(b,{width:1366,height:900}),p=r.p;p.setDefaultTimeout(7500);await goPhoto(p);
 // File input is shared between image and project import; use the QSTUDIO project file input.
 const field=p.locator('#qo-photo-project-file, #qo-photo-file[accept*="qstudio" i],input[type=file][accept*=".qstudio" i]').first();await field.setInputFiles(file);
 await p.locator('#qo-photo-canvas').waitFor({state:'visible'});await p.evaluate(()=>document.fonts.ready);await waitPaint(p);
 const d=await p.evaluate(()=>{const d=psCurrentProject();return {pages:d.pages.map(({id,...v})=>v),count:d.pages.length};});rec.pageCount=d.count;
 const expected=base.version===1?1:base.pages.length;assert.equal(d.count,expected);const expectedStrokes=base.version===1?base.strokes:base.pages.find(pg=>pg.id===base.activePageId)?.strokes||base.pages[0].strokes;
 const actual=await visibleModel(p);assert.ok(d.pages.flatMap(pg=>pg.strokes).some(s=>s.id===expectedStrokes[0].id),'original stroke ID must remain');rec.layerCounts=d.pages.map(pg=>pg.strokes.length);rec.pages=hash(Buffer.from(JSON.stringify(d.pages)));rec.pageSize=[actual.width,actual.height];
 const png=path.join(out,name+'.png');await exportUI(p,'png',png);rec.png=hash(fs.readFileSync(png));const project=path.join(out,name+'.qstudio');await qstudio(p,project);const disk=JSON.parse(fs.readFileSync(project,'utf8'));assert.equal(disk.version,base.version,'historical one-page v1 and multi-page v2 formats preserved');assert.equal(disk.pages?.length||(disk.strokes?1:0),expected);
 assert.deepEqual(r.errors,[]);assert.deepEqual(r.network,[]);if(ref){const saved=JSON.parse(fs.readFileSync(path.join(ref,'legacy.json'),'utf8')).inputs.find(x=>x.case===name);for(const k of ['input','pages','png','pageCount'])assert.equal(rec[k],saved[k],name+' '+k+' changed vs exact old ordinary');}await r.ctx.close();}report.pass=true;
 }catch(e){report.error=e.message;process.exitCode=1;}finally{await b.close();fs.writeFileSync(path.join(out,'legacy.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
