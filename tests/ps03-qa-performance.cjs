/* Sequential AB/BA offline comparison. Node test fixture, no real user content. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {launch,goPhoto,waitPaint,procMetrics,hash}=require('./ps01-qa-harness.cjs');const {openStock}=require('./ps01-qa-templates.cjs');
const [before,after,folder]=process.argv.slice(2);if(!before||!after||!folder)throw Error('Usage: baseline.html candidate.html evidence-directory');
async function run(){
 fs.mkdirSync(folder,{recursive:true});const b=await launch(),series={before:[],after:[]},assets={before,after},report={method:'One headless Edge process, isolated new profile context per run; two unmeasured warmup contexts; five measured profiles each, alternating AB/BA pair order. File load + two rAF; Photo open via visible controls. Fresh context HTTP(S) blocked. Local disk/OS and process caches warm; not process launch or OS RSS. No enforced timing threshold.',browser:b.version(),platform:process.platform,assets:{},series};
 for(const [k,v]of Object.entries(assets))report.assets[k]={sha:hash(fs.readFileSync(v)),bytes:fs.statSync(v).size};
 async function sample(k){const ctx=await b.newContext({offline:true,viewport:{width:1366,height:768},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce'}),p=await ctx.newPage(),net=[],errs=[];
 try{p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>{if(/^https?:/i.test(r.url()))net.push(r.url())});
 const t0=performance.now();await p.goto(pathToFileURL(assets[k]).href,{waitUntil:'load'});await waitPaint(p);const home=performance.now()-t0,hmem=await procMetrics(p);
 const t1=performance.now();await goPhoto(p);const photo=performance.now()-t1,pmem=await procMetrics(p);
 const t2=performance.now();await openStock(p,'kitchen');const kitchen=performance.now()-t2,kmem=await procMetrics(p);
 A.deepEqual(net,[]);A.deepEqual(errs,[]);return {homeMs:+home.toFixed(2),galleryMs:+photo.toFixed(2),kitchenMs:+kitchen.toFixed(2),homeHeap:hmem.JSHeapUsedSize,galleryHeap:pmem.JSHeapUsedSize,kitchenHeap:kmem.JSHeapUsedSize,externalRequests:net.length,pageErrors:errs.length};}finally{await ctx.close();}}
 try{await sample('before');await sample('after');for(let i=0;i<5;i++){for(const k of (i%2?['after','before']:['before','after']))series[k].push(await sample(k));}
 const metric=(rows,field)=>rows.map(r=>r[field]).sort((a,b)=>a-b)[2];report.median=Object.fromEntries(Object.entries(series).map(([k,rows])=>[k,Object.fromEntries(['homeMs','galleryMs','kitchenMs','homeHeap','galleryHeap','kitchenHeap'].map(n=>[n,metric(rows,n)]))]));report.pass=true;
 }catch(e){report.error=e.message;process.exitCode=1;}finally{await b.close();fs.writeFileSync(path.join(folder,'matched-performance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({pass:!!report.pass,error:report.error,median:report.median}));}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
