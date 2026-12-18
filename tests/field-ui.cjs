'use strict';

// Local/browser-only field regression.  The target is the only CLI argument:
//   node tests/field-ui.cjs index.html
//   node tests/field-ui.cjs http://127.0.0.1:4173/studio.html
// No real material is used; the CSV below is made in this file.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, webkit } = require('playwright-core');

const targetArg = process.argv[2];
if (!targetArg) throw new Error('usage: node tests/field-ui.cjs <html-file|http(s)-url>');
const browserName = process.env.BROWSER || 'chromium';
assert(['chromium', 'webkit'].includes(browserName), 'BROWSER must be chromium or webkit');
const browserType = browserName === 'webkit' ? webkit : chromium;
const executablePath = process.env[browserName === 'webkit' ? 'PW_WEBKIT' : 'PW_CHROMIUM'];
assert(executablePath, `Set browser path (missing PW_${browserName.toUpperCase()})`);

const online = /^https?:\/\//i.test(targetArg);
const base = online ? targetArg : pathToFileURL(path.resolve(targetArg)).href;
const header = ['id', 'label', 'value', 'version', 'page', 'quote', 'draft', 'draft_version', 'draft_page'];
const csvCell = value => `"${String(value).replaceAll('"', '""')}"`;
const makeCSV = (normal = false) => {
  const rows = [
    ['N1', '输出电压', '5 V', 'FIELD-1', '1', normal ? 'Output voltage: 5 V.' : 'Output voltage: 9 V.', '5 V', 'FIELD-1', '1'],
    ['N2', '输出电流', '2 A', 'FIELD-1', '2', 'Output current: 2 A.', '2 A', 'FIELD-1', '2']
  ];
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
};

function targetFor(language) {
  if (online) {
    const u = new URL(base);
    u.hash = language === 'en' ? 'en' : '';
    return u.href;
  }
  return `${base}${language === 'en' ? '#en' : ''}`;
}

async function downloadText(page, selector, filename) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  assert.equal(download.suggestedFilename(), filename);
  return fs.readFileSync(await download.path(), 'utf8');
}

async function importSheet(page, normal) {
  await page.locator('#importCSV').click();
  await page.locator('#importDialog').waitFor({ state: 'visible' });
  await page.locator('#csv').fill(makeCSV(normal));
  await page.locator('#checkCSV').click();
  assert.equal(await page.locator('#applyCSV').isDisabled(), false, 'self-made CSV must be accepted');
  await page.locator('#applyCSV').click();
  await page.locator('#importDialog').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('[data-v="custom"]').count(), 1, 'custom sheet must be active');
}

async function assertNumericReview(page, normal) {
  await page.locator('#toParagraph').click();
  await page.locator('#toReview').click();
  const risk = page.locator('[data-risk="numeric"]');
  assert.equal(await risk.count(),normal ? 0 : 1);
  if(!normal) assert(await risk.isVisible());
  await page.locator('#toCorrect').click();
  // A future numeric-specific inspection may mark N1 open. Resolve every row
  // through the real UI, while leaving the source value (5 V) intact.
  for (const id of ['N1', 'N2']) {
    const adopt = page.locator(`.adopt[data-id="${id}"]`);
    if (await adopt.count() && !(await adopt.isDisabled())) await adopt.click();
  }
  await page.locator('#toExport').click();
  assert.equal(await page.locator('#download').isDisabled(), false, 'cleaned draft should be downloadable');
  await page.locator('#toGate').click();
}

async function inspectConflictGate(page) {
  assert.doesNotMatch(await page.locator('body').innerText(), /undefined/i, 'conflict copy must not contain undefined');
  const check = page.locator('[data-check="N1"]');
  assert.equal(await check.count(), 1, 'numeric claim must reach sign-off');
  await check.click();
  await page.locator('#reviewer').fill('Field QA');
  await page.locator('#reason').fill('原句为 9 V，标准值为 5 V。 numeric conflict');
  assert.equal(await page.locator('#approve').isDisabled(), true, 'numeric conflict must disable approval');
  assert.doesNotMatch(await page.locator('#sheet').innerText(), /undefined/i, 'modal conflict copy must not contain undefined');
  await page.locator('#reject').click();
  assert.equal(await page.locator('#memo').isDisabled(), true, 'summary must remain locked after rejection');
  const decision = JSON.parse(await downloadText(page, '#record', 'decision.json'));
  assert.deepEqual(decision.evidence,[{id:'N1',reason:'numeric'}]);

}

async function inspectNormalGate(page) {
  assert.doesNotMatch(await page.locator('body').innerText(), /undefined/i);
  for (const id of ['N1', 'N2']) {
    await page.locator(`[data-check="${id}"]`).click();
    await page.locator('#reviewer').fill('Field QA');
    await page.locator('#reason').fill('原句与标准值一致。 normal value');
    assert.equal(await page.locator('#approve').isDisabled(), false, `${id} normal value should allow approval`);
    await page.locator('#approve').click();
  }
  assert.equal(await page.locator('#memo').isDisabled(), false, 'summary should unlock when all checks pass');
}

async function run(browser, width, language, normal) {
  const context = await browser.newContext({
    viewport: { width, height: width <= 500 ? 850 : 960 },
    acceptDownloads: true,
    offline: !online
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', request => {
    if (/^https?:/i.test(request.url()) && (!online || !request.url().startsWith(base))) errors.push(`unexpected request ${request.url()}`);
  });
  page.setDefaultTimeout(6000);
  await page.goto(targetFor(language), { waitUntil: 'load' });
  assert.equal(await page.getAttribute('html', 'lang'), language === 'en' ? 'en' : 'zh-CN');

  // Same-page language switch must retain the local app and its state.
  await page.locator('#lang').click();
  assert.equal(await page.getAttribute('html', 'lang'), language === 'en' ? 'zh-CN' : 'en');
  await page.locator('#lang').click();
  assert.equal(await page.getAttribute('html', 'lang'), language === 'en' ? 'en' : 'zh-CN');

  await importSheet(page, normal);
  if (normal) await assertNumericReview(page, normal).then(() => inspectNormalGate(page));
  else { await assertNumericReview(page, normal); await inspectConflictGate(page); }
  assert.deepEqual(errors, [], `${browserName} ${width} ${language} console/page errors`);
  await context.close();
  console.log(`${browserName} ${width} ${language} ${normal ? 'normal' : 'numeric-conflict'} PASS`);
}

(async () => {
  const browser = await browserType.launch({ executablePath });
  try {
    for (const [width, language] of [[390, 'zh'], [390, 'en'], [1280, 'zh'], [1280, 'en']]) {
      await run(browser, width, language, false);
    }
    await run(browser, 1280, 'zh', true);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
