const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch();
 try{const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1480,height:940}});p.setDefaultTimeout(5000);
 await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
 await p.evaluate(async()=>{
  const repo=await qwBankOpen();for(let i=0;i<34;i++)await repo.createTask({id:'s'+i,subject:'physics',grade:'8,9',topic:'Движение',subtopic:i%2?'Скорость':'Путь',task:{...qwTask(i===0?'graph':'short'),prompt:'Тест статистики '+i,comment:i<2?'Решение':''}});
  const before=await repo.organization();await repo.saveOrganization(before,{...before,taxonomy:['Скорость','Путь','Ускорение'].map(subtopic=>({section:'Механика',subject:'physics',topic:'Движение',subtopic}))});route('bank');
 });
 await p.locator('[data-bank-stat]').click();const panel=p.locator('.qw-bank-statistics');
 await panel.locator('.qw-stat-metrics strong').first().waitFor();
 assert.deepEqual(await panel.locator('.qw-stat-metrics strong').allTextContents().then(x=>x.map(Number)),[34,1,2,0,0,0]);
 await panel.locator('summary').filter({hasText:'Механика'}).click();await panel.locator('summary').filter({hasText:'Движение'}).click();
 const empty=panel.locator('[data-drill]').filter({hasText:'Ускорение'});assert.match(await empty.innerText(),/0/);
 assert.equal(await empty.locator('i').evaluate(e=>e.style.getPropertyValue('--share')),'0%');
 assert.equal(await panel.locator('[data-drill]').filter({hasText:'Скорость'}).locator('i').evaluate(e=>e.style.getPropertyValue('--share')),'50%');
 const out=process.env.QW_EVIDENCE||'evidence/bank-06';fs.mkdirSync(out,{recursive:true});await p.screenshot({path:out+'/statistics.png'});
 await empty.click();await p.waitForFunction(()=>document.querySelector('#qw-bank-count')?.textContent==='Найдено: 0 / 34');
 await p.locator('[data-bank-stat]').click();await panel.locator('summary').filter({hasText:'Механика'}).click();await panel.locator('summary').filter({hasText:'Движение'}).click();
 await panel.locator('[data-drill]').filter({hasText:'Скорость'}).click();await p.waitForFunction(()=>document.querySelector('#qw-bank-count')?.textContent==='Найдено: 17 / 34');
 console.log('PASS statistics over 34 tasks, registered empty topic and two drilldowns');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
