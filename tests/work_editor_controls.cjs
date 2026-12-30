const assert = require('node:assert/strict');

// Historical single-figure exercises edit the existing prompt figure in place.
async function editPromptFigure(page, kind) {
  const modal = page.locator('dialog.qw-bank-edit-dialog[open]');
  const panel = await modal.count() ? modal : page.locator('#qw-task-editor');
  const source = panel.locator('[data-bank-source]');
  if (await source.getAttribute('aria-pressed') === 'true') await source.click();
  const list = panel.locator('[data-picture-list]');
  const label = { graph: 'График', diagram: 'Схема' }[kind];
  const option = list.locator('option').filter({ hasText: new RegExp('^1\\. ' + label + '$') });
  assert.equal(await option.count(), 1, 'Expected the original ' + label + ' in the active section');
  await list.selectOption(await option.getAttribute('value'));
  await panel.locator('[data-ill-action="edit"]').click();
  await page.locator('#qw-visual-stage svg').waitFor();
}

async function toolbarControl(panel, selector) {
  const control = panel.locator(selector);
  if(!await control.isVisible()){
    const disclosure=panel.locator('.di02-type-tools').filter({has:control});
    if(await disclosure.count()&&!await disclosure.evaluate(e=>e.open))await disclosure.locator(':scope > summary').click();
    else await panel.getByRole('button',{name:'Ещё ▾',exact:true}).click();
  }
  return control;
}

async function selectDiagramObject(page, index) {
  const section = page.locator('.qw-objects-section');
  if (await section.getAttribute('open') === null) await section.locator('summary').click();
  await section.locator('[data-object-select="' + index + '"]').click();
}

async function selectGraphObject(page,index) {
 const item=page.locator(`[data-graph-object="${index}"]`);
 const section=page.locator('.qw-objects-section').filter({has:item});
 if(await section.count()&&!await section.evaluate(e=>e.open))await section.locator('summary').click();
 await item.click();
}
module.exports = { editPromptFigure, toolbarControl, selectDiagramObject, selectGraphObject };
