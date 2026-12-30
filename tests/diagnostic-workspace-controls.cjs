// Reuse the public diagnostic authoring controls without changing the model.
async function revealPane(page, name) {
 const pane=page.locator(`[data-qd-pane="${name}"]`);
 if(await pane.count() && !await pane.evaluate(e=>e.open))await pane.locator(':scope > summary').click();
}
async function listCards(page) {
 const button=page.locator('.qd-precision-header [data-qd-action="precision-view"]');
 if(await button.count() && await button.getAttribute('aria-pressed')==='false')await button.click();
}
async function diagnosticSample(page, kind='sample') {
 await revealPane(page,'precision-settings');
 await page.locator(`[data-qd-action="${kind}"]`).click();
 await listCards(page);
 // A sample may rerender the builder; ensure the current view is shown.
 await page.locator('.qd-precision-header [data-qd-action="precision-view"]').waitFor();
 await listCards(page);
}
async function fieldsInCard(page) {
 const toggle=page.locator('.qd-inspector-toggle[data-qd-action="properties"]');
 if(await toggle.count()&&await toggle.getAttribute('aria-expanded')==='true')await toggle.click();
}
async function openBuilderMenu(page) {
 const menu=page.locator('.qd-command-menu');
 if(await menu.count()&&!await menu.evaluate(e=>e.open))await menu.locator(':scope > summary').click();
}
module.exports={revealPane,listCards,diagnosticSample,fieldsInCard,openBuilderMenu};
