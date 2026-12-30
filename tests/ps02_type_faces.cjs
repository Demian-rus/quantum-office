/* Check the compositor's actual glyph providers, not document.fonts.check() alone.
 * args: standalone file or --css (pre-integration), evidence directory */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{const file=process.argv[2]||'Quantum-Office.html',dir=path.resolve(process.argv[3]||'evidence/ps02-type');fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch({executablePath:process.env.QO_TEST_BROWSER||undefined,headless:true,args:['--disable-background-networking','--no-default-browser-check']});
try{const p=await b.newPage({viewport:{width:1500,height:1750},deviceScaleFactor:1}),network=[];await p.route(/^https?:/,r=>{network.push(r.request().url());return r.abort()});let names;
if(file==='--css'){await p.setContent('<style>'+fs.readFileSync('src/styles/ps01-typefaces.css','utf8')+'</style>');names=Object.values(JSON.parse(fs.readFileSync('docs/licenses/photo-fonts/fontsource-lock.json','utf8'))).map(m=>m.name);}
else{await p.goto(pathToFileURL(path.resolve(file)).href);names=Object.values(JSON.parse(fs.readFileSync('docs/licenses/photo-fonts/fontsource-lock.json','utf8'))).map(x=>x.name);const registered=await p.evaluate(()=>PS_TYPE_FAMILIES.map(f=>f.name));for(const name of names)assert.ok(registered.includes(name));}
assert.equal(new Set(names).size,30);const base='Съешь ещё этих мягких французских булок',test='Й, Ё, Щ, Ж, №, 123';
const meta=await p.evaluate(async({names,base,test})=>{document.body.innerHTML='';document.body.style='overflow:auto;display:block;margin:0;padding:0;background:#f4f3ec;color:#162d28;font:15px Arial';
const h=document.createElement('header');h.style='padding:30px 34px 16px;font:35px Georgia;color:#12382d';h.textContent='Кириллица · 30 встроенных семейств';document.body.append(h);
const host=document.createElement('section');host.id='specimen';host.style='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 20px;margin:0 34px;padding-bottom:24px';document.body.append(host);
const out=[];for(const [i,name] of names.entries()){
 const el=document.createElement('div');el.style='border-top:1px solid #aec5b9;padding:12px 0 11px;min-height:110px';
 const label=document.createElement('b');label.style='font:600 13px Arial;color:#427564';label.textContent=(i+1).toString().padStart(2,'0')+'   '+name;el.append(label);
 const probe=document.createElement('div');probe.id='face'+i;probe.style.fontFamily='"QXPS '+name+'"';const a=document.createElement('div'),c=document.createElement('div');a.style='font-size:21px;line-height:1.28;margin:5px 0';c.style='font-size:16px;line-height:1.1';a.textContent=base;c.textContent=test;probe.append(a,c);el.append(probe);host.append(el);
 const loaded=await document.fonts.load('20px "QXPS '+name+'"',base+test);out.push({name,faces:loaded.length,actual:[]});}
await document.fonts.ready;return out;},{names,base,test});
const c=await p.context().newCDPSession(p);await c.send('DOM.enable');await c.send('CSS.enable');const dom=(await c.send('DOM.getDocument')).root.nodeId;
for(const [i,row] of meta.entries()){for(const sub of ['first-child','last-child']){const {nodeId}=await c.send('DOM.querySelector',{nodeId:dom,selector:'#face'+i+'>:'+sub});row.actual.push((await c.send('CSS.getPlatformFontsForNode',{nodeId})).fonts);}}
await p.screenshot({path:path.join(dir,'cyrillic-contact-sheet.png'),fullPage:true});fs.writeFileSync(path.join(dir,'actual-glyph-providers.json'),JSON.stringify({file,names,base,test,meta,network},null,2));
const bad=meta.filter(r=>!r.faces||!r.actual.every(part=>part.length&&part.every(f=>f.isCustomFont&&f.glyphCount>0)));assert.deepEqual(bad,[],'A fallback face rendered Russian or numerals: '+JSON.stringify(bad));
assert.equal(new Set(meta.map(r=>r.actual[0].map(f=>f.familyName).sort().join('/'))).size,30);assert.equal(network.length,0);console.log('PASS 30 distinct embedded faces; both Russian samples rendered entirely by custom fonts; zero network.');}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
