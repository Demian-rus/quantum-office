// A historical document retains its exact font names even on a runner without Windows fonts.
// Acknowledge only the real missing-font dialog, and verify all expected names before continuing.
const assert=require('node:assert/strict');
module.exports=async function openStudioFixture(page,file,model){
 const missing=await page.evaluate(strokes=>psTypeLoadFor(strokes),model.strokes);
 await page.locator('#qo-photo-file').setInputFiles(file);
 if(missing.length){
  const dialog=page.locator('dialog.ps-dialog:modal').filter({has:page.locator('button[value=view]')});
  await dialog.waitFor();
  const message=await dialog.textContent();for(const name of missing)assert.ok(message.includes(name),'Missing font warning must name '+name);
  await dialog.locator('button[value=view]').click();await dialog.waitFor({state:'detached'});
  console.log('Confirmed preview-only missing fonts: '+missing.join(', '));
 }
 await page.waitForFunction(v=>JSON.stringify(qoPhotoState())===JSON.stringify(v),model);
 assert.deepEqual(await page.evaluate(()=>qoPhotoState()),model);
};
