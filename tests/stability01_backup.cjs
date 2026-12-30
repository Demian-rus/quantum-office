const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    const files = [];
    page.on('download', file => files.push(file.suggestedFilename()));
    await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
    await page.locator('.d06-backup-scope > summary').click();assert.match(await page.locator('.d06-backup-scope').innerText(), /QBACKUP[\s\S]*QMCATALOG/);
    const officeFile = page.waitForEvent('download');
    await page.locator('.d06-backup [data-action=backup]').click();
    const office = JSON.parse(await fs.readFile(await (await officeFile).path(), 'utf8'));
    assert.equal(office.version, 3);
    assert.deepEqual(Object.keys(office.office).sort(), ['createdAt','format','slides','studio','workspace','writer']);
    assert.equal(office.bank.version, 3);
    await page.locator('.global-bar [data-target=studio]').click();
    await page.locator('[data-ms=list]').waitFor();
    // Size three UTF-8 documents plus the directory, separators and signed envelope to exactly 128 MiB.
    const lastId = await page.evaluate(async () => {
      const documents = [materialNew('mini'), materialNew('mini'), materialNew('mini')];
      const body = { format: 'quantum-office-material-catalog', version: 2, createdAt: new Date().toISOString(),
        documents, directory: materialEmptyDirectory() };
      const total = materialArchiveFileBytes(body, materialArchiveSize(documents));
      const extra = MATERIAL_ARCHIVE_LIMIT - total;
      documents.forEach((doc, i) => {
        doc.blocks[0].items[0].source = 'x'.repeat(Math.floor(extra / 3) + (i === 2 ? extra % 3 : 0));
      });
      // The digest byte count itself grows from three digits to nine.
      const excess = materialArchiveFileBytes(body, materialArchiveSize(documents)) - MATERIAL_ARCHIVE_LIMIT;
      if (excess > 0) documents[2].blocks[0].items[0].source = documents[2].blocks[0].items[0].source.slice(0, -excess);
      for (const doc of documents) await materialStore('put', {id: doc.id, doc, revision: 0});
      return documents[2].id;
    });
    const warning = page.waitForEvent('dialog').then(async dialog => {
      const message = dialog.message();
      await dialog.dismiss();
      return message;
    });
    await page.locator('[data-ms=archive]').click();
    await page.locator('[data-ms=backup]').click();
    assert.match(await warning, /128[.,]0 МиБ из 128 МиБ/);
    await page.waitForFunction(() => !materialSession.busy);
    assert.equal(files.length, 1, 'declining leaves only the previous QBACKUP download');
    const exact = await page.evaluate(async () => {
      const raw = await materialMakeArchive(() => true);
      const file = new Blob([raw]);
      const restored = await materialReadArchive(file);
      return [file.size, restored.documents.length];
    });
    assert.deepEqual(exact, [128 * 1024 * 1024, 3]);
    const overflow = await page.evaluate(async id => {
      const {doc, revision} = await materialStore('get', {id});
      doc.blocks[0].items[0].source += 'x';
      await materialStore('put', {id, doc, revision});
      try { await materialMakeArchive(); } catch (error) { return error.message; }
    }, lastId);
    assert.match(overflow, /128 МиБ.*QMATERIAL/);
    assert.equal(await page.evaluate(async () => (await materialStore('list')).length), 3);
    console.log('PASS QBACKUP contents, cancel near limit, exact 128 MiB QMCATALOG round trip and rejection at +1 byte');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
