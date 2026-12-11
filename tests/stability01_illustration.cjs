const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function checkExport(browser, mode) {
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  try {
    await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
    await page.locator('.global-bar [data-target=studio]').click();
    const source = await page.evaluate(mode => {
      const doc = materialNew('mini');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#224488';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const group = { id: materialId(), mode };
      const layer = { id: materialId(), tool: 'line', size: 2, opacity: 1,
        color: '#ffffff', points: [[10, 10], [50, 50]] };
      const data = canvas.toDataURL();
      const image = { kind: 'image', data, width: 60, align: 'center', caption: 'Образец',
        layoutGroup: group, illustration: { version: 1, original: data, crop: illustrationFullCrop(), layers: [layer] } };
      doc.blocks[0].items = [1, 2].map(() => ({ ...image, id: materialId() }));
      return materialValidate(doc);
    }, mode);
    async function open(doc) {
      await page.locator('#material-file').setInputFiles({ name: 'image.qmaterial', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(doc)) });
      await page.waitForFunction(id => materialSession.doc?.id === id && !materialSession.busy, doc.id);
    }
    await open(source);
    const original = await page.evaluate(() => structuredClone(materialSession.doc));
    const figure = page.locator('.ms-image-object figure:visible').first();
    await figure.dblclick();
    await page.locator('[data-layer-id]').first().waitFor();
    await page.locator('.ie-export summary').click();
    const download = page.waitForEvent('download', { timeout: 5000 });
    await page.locator('[data-save=project]').click();
    const file = await download.catch(async error => { throw Error(await page.locator('.ie-status').innerText() || error.message); });
    const copy = JSON.parse(await fs.readFile(await file.path(), 'utf8'));
    const [image] = copy.blocks[0].items;
    const member = original.blocks[0].items[0];
    assert.equal(copy.blocks[0].items.length, 1);
    assert.ok(!Object.hasOwn(image, 'layoutGroup'));
    assert.notEqual(image.id, member.id);
    assert.notEqual(image.illustration.layers[0].id, member.illustration.layers[0].id);
    assert.deepEqual(image.illustration, { ...member.illustration, layers: [
      { ...member.illustration.layers[0], id: image.illustration.layers[0].id }
    ] });
    await page.locator('[data-ie=cancel]').click();
    assert.deepEqual(await page.evaluate(() => materialSession.doc), original);
    await open(copy);
    await figure.dblclick();
    await page.locator('[data-layer-id]').first().click();
    await page.locator('[data-layer-action=copy]').click();
    await page.locator('[data-ie=apply]').click();
    await page.evaluate(() => materialFlush());
    await page.reload();
    await figure.dblclick();
    assert.equal(await page.locator('[data-layer-id]').count(), 2);
    assert.deepEqual(await page.evaluate(async id => (await materialStore('get', { id })).doc, original.id), original);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const mode of ['row', 'carousel']) await checkExport(browser, mode);
    console.log('PASS individual editable QMATERIAL from row and carousel');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
