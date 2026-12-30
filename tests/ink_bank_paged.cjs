// Acceptance experiment only. Existing Office pagination, Chromium vector print,
// then lossless assembly of the page PDFs with pypdf (QO_PDF_PYTHON or python).
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');

async function trial(url,count,base){
  const dir=path.join(base,String(count));await fs.mkdir(dir);
  const browser=await chromium.launch();
  try{
    const context=await browser.newContext(),host=await context.newPage(),printer=await context.newPage();
    await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await host.goto(url);await host.locator('[data-id=motion] button').click();await host.click('#open-ink');
    let printed=0;
    await host.exposeFunction('printOne',async(html,number)=>{
      assert.equal(number,++printed);
      await printer.setContent(html);await printer.evaluate(()=>document.fonts.ready);
      await printer.pdf({path:path.join(dir,String(number)+'.pdf'),preferCSSPageSize:true,printBackground:true});
      await printer.setContent('<!doctype html><title>Ink</title>');
    });
    const start=Date.now();
    const maxLive=await host.evaluate(async count=>{
      const db=await InkLabStore.open(),row=await InkLabStore.read(db,'motion');db.close();
      const source=InkContract.condition(row.task.task),proof=await InkPublisher.prepared(source);
      const pages=Array.from({length:count},(_,i)=>({id:'p'+i,grid:false,strokes:Array.from({length:40},(_,k)=>({
        id:'s'+i+'-'+k,tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:4,
        points:Array.from({length:128},(_,j)=>[10+j*1.25,10+k*6+Math.round(Math.sin(j*.17+k)*2000)/1000])
      }))}));
      row.ink=await InkContract.attachment({bankId:'test',taskId:'motion',born:row.task.born},1,source,proof.layout,{version:1,pages});
      let max=0;
      await InkPublisher.teacher([row],false,'booklet',async(sheet,n,doc)=>{
        const live=doc.querySelectorAll('main>.qw-print-page').length;max=Math.max(max,live);
        const html=doc.documentElement.cloneNode(false),head=doc.head.cloneNode(true),body=doc.body.cloneNode(false);
        head.querySelectorAll('script').forEach(el=>el.remove());
        const main=doc.querySelector('main').cloneNode(false);
        main.append(sheet.cloneNode(true));body.append(main);html.append(head,body);
        await window.printOne('<!doctype html>'+html.outerHTML,n);
      });
      return max;
    },count);
    assert.equal(maxLive,1);assert.equal(printed,count);
    let largestRendererPeakMiB=null;
    if(process.platform==='win32'){
      const cdp=await browser.newBrowserCDPSession();
      const ids=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer').map(p=>Number(p.id));
      if(ids.length)largestRendererPeakMiB=Number(execFileSync('powershell.exe',['-NoProfile','-Command',
        '[math]::Ceiling(((Get-Process -Id '+ids.join(',')+' | Measure-Object PeakWorkingSet64 -Maximum).Maximum)/1MB)'],{encoding:'utf8'}).trim());
    }
    const script=[
      'from pathlib import Path','from pypdf import PdfReader, PdfWriter','import sys',
      'dest=Path(sys.argv[1]); count=int(sys.argv[2]); writer=PdfWriter()',
      'for n in range(1,count+1):',
      ' page=PdfReader(dest/(str(n)+".pdf")).pages[0]',
      ' assert len(page.images)==0 and b" c" in page.get_contents().get_data()',
      ' writer.add_page(page)',
      'writer.write(dest/"solution.pdf"); writer.close()',
      'out=PdfReader(dest/"solution.pdf"); assert len(out.pages)==count',
      'assert "101" not in out.pages[-1].extract_text() or count==1',
      'assert "Ответ" in out.pages[-1].extract_text()'
    ].join('\n');
    execFileSync(process.env.QO_PDF_PYTHON||'python',['-c',script,dir,String(count)]);
    const bytes=(await fs.stat(path.join(dir,'solution.pdf'))).size;
    console.log(JSON.stringify({pages:count,maxLive,largestRendererPeakMiB,pdfBytes:bytes,ms:Date.now()-start}));
  }finally{await browser.close();}
}
(async()=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'ink-c2-pages-'));console.log(base);
  const server=spawn(process.execPath,['demos/ink-bank/serve.mjs','0'],{stdio:['ignore','pipe','inherit']});
  try{
    const url=await new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(String(d).match(/http:\/\/[^\s]+/)[0]));server.once('error',fail);});
    for(const n of process.argv.length>2?process.argv.slice(2).map(Number):[1,10,50,100])await trial(url,n,base);
  }finally{server.kill();}
})().catch(err=>{console.error(err);process.exitCode=1;});
