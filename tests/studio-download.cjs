// Follow the visible Studio File tab before invoking native export controls.
const path=require('node:path');
module.exports=async function download(page,out,action){
 const studio=action==='photo-export'||action==='photo-export-project';
 const modern=studio&&await page.locator('[data-ps-act="save"]:visible').count()>0;
 if(modern){
  let button=page.locator('[data-ps-act="save"]:visible').first();
  if(action==='photo-export'){
   await page.locator('[data-ps-act="export"]:visible').first().click();
   await page.locator('#ps-export-kind').selectOption('png');button=page.locator('#ps-export-dialog button[type=submit]');
  }
  const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);
  const target=path.join(out,file.suggestedFilename());await file.saveAs(target);return target;
 }
 if(studio)await page.locator('[data-action="workspace-tab"][data-editor="photo"][data-tab="file"]').click();
 try{
  const [file]=await Promise.all([
   page.waitForEvent('download'),
   page.locator(`[data-action="${action}"]:visible`).first().click()
  ]);
  const target=path.join(out,file.suggestedFilename());await file.saveAs(target);return target;
 }finally{
  if(studio)await page.locator('[data-action="workspace-tab"][data-editor="photo"][data-tab="home"]').click();
 }
};
