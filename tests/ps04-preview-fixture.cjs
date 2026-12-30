'use strict';
// A template tile now opens a real preview before creating an editable copy.
// Keep the original routes executable against both release generations.
exports.ps04AcceptTemplatePreview=async p=>{await p.waitForFunction(()=>document.querySelector('#qs-stage,dialog[open] [value=copy]'));const copy=p.locator('dialog[open] [value=copy]');if(await copy.isVisible())await copy.click();await p.locator('#qs-stage').waitFor();};
