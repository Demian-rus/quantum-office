/* From the WF01 checkout: node tests/wf01-education.cjs <HTML> <OUTPUT> [baseline] */
const {chromium}=require('playwright'),fs=require('fs'),p=require('path'),assert=require('assert/strict'),u=require('url'),crypto=require('crypto');
const file=p.resolve(process.argv[2]),out=p.resolve(process.argv[3]),red=process.argv[4]==='baseline',r={sha:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),results:[],errors:[]};fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
 const ctx=await b.newContext({offline:true,viewport:{width:1366,height:768},acceptDownloads:true});const page=await ctx.newPage();page.setDefaultTimeout(9000);page.on('pageerror',e=>r.errors.push(e.message));page.on('dialog',d=>d.dismiss());
 await page.goto(u.pathToFileURL(file).href);const click=sel=>page.locator(sel).first().click(),go=target=>click('.global-bar [data-target="'+target+'"]'),shot=name=>page.screenshot({path:p.join(out,name+'.png')});
 const ck=(name,ok,details)=>{r.results.push({name,ok,details});if(!red)assert.ok(ok,name+': '+JSON.stringify(details));};
 await page.evaluate(async()=>{const repo=await qwBankOpen();if((await repo.getStatistics()).count)throw Error('fresh profile required');
 for(let i=1;i<=3;i++){const t=qwTask('short');t.prompt='WF synthetic '+i+' PUBLIC-HINT-'+i;t.answer='PRIVATE-ANSWER-'+i;t.criteria='PRIVATE-CRITERIA-'+i;t.comment='PRIVATE-COMMENT-'+i;
 await repo.createTask({id:'wf-fixture-'+i,subject:'physics',topic:'WF fixture',task:t});
 const model=qwGraphDefault();model.xmax=20+i;const doc=qoIllustrationDocument('graph',model,{title:'WF graph '+i});await materialStore('put',{id:doc.id,revision:0,doc});}
 });
 await go('illustrations');let root=page.locator('[data-il-ready=true]');await root.waitFor();const cards=root.locator('[data-il-id]');await cards.first().waitFor();
 const mark=i=>cards.nth(i).locator('[data-il-select]').check();await mark(0);await mark(1);
 const titles=await cards.locator('.qo-il-card-info strong').allTextContents();await cards.nth(2).locator('[data-il-card=preview]').click();
 const count=()=>root.locator('[data-il-select]:checked').count();const checked=await count();await shot('01-two-marks-third-inspected');
 ck('Viewing third illustration does not change marks',checked===2,{checked,titles});await root.locator('[data-il-search]').fill(titles[2]);await shot('02-filtered-set');const use=root.locator('[data-il-action=use]');ck('Hidden marks do not silently insert behind filter',await use.isDisabled(),await root.locator('[data-il-count]').innerText());await go('bank');await page.locator('[data-bank-ink]').first().waitFor();await shot('03-bank-card');
 const answer=page.locator('[data-bank-author-answer]');ck('Author can reveal saved answer without entering editor',await answer.count()===1,await page.locator('.qw-bank-preview-actions').innerText());
 if(!red){await answer.click();await page.getByText('PRIVATE-ANSWER-1',{exact:true}).or(page.getByText('PRIVATE-ANSWER-2',{exact:true})).or(page.getByText('PRIVATE-ANSWER-3',{exact:true})).first().waitFor();await click('[data-bank-paper]');ck('Paper view hides author answer',!await page.locator('[data-wf-answer-display]').isVisible());await click('[data-bank-paper]');}
 await go('work');await page.locator('[data-qw-action=example]').first().click();await page.locator('.qw-nav-task').first().waitFor();
 await click('[data-action=work-preview]');await page.locator('#qw-print-preview-frame[data-ready]').waitFor();const labels=await page.locator('.qw-print-preview-dialog footer').innerText();await shot('04-student-preview');ck('Key action describes preview rather than immediate PDF download',!labels.includes('Скачать ответы PDF'),labels);
 await click('[data-qw-action=preview-answers]');await page.locator('#qw-print-preview-frame[data-ready]').waitFor();const kl=await page.locator('.qw-print-preview-dialog footer').innerText();ck('Key action describes system print',kl.includes('Печать'),kl);await shot('05-teacher-key');
 }catch(e){r.error=String(e.stack||e);process.exitCode=1;}finally{fs.writeFileSync(p.join(out,'result.json'),JSON.stringify(r,null,2));await b.close();console.log(JSON.stringify(r));}})();