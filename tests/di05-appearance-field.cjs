/* Public UI re-entry, compatible with DI04's columns and DI05's named tabs.
   No force clicks or application-state writes; assertions target the original controls. */
module.exports=async function qaField(field){
 const owner=await field.evaluate(el=>el.closest('.qa-page[role=tabpanel]')?.getAttribute('aria-labelledby')||'');
 if(owner&&!await field.isVisible())await field.page().locator('[role=tab][id="'+owner+'"]').click();
 return field;
};
