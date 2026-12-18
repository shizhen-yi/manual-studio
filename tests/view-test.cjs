'use strict';

// Browser-only acceptance for the single-file evidence reader.  The reader is
// intentionally treated as a black box: this test relies on the public ids,
// not on copy, labels, or the wording of any case.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, webkit } = require('playwright-core');

const target = process.argv[2];
if (!target) {
  console.error('usage: node view-test.cjs web/evidence.html|https://.../evidence.html');
  process.exit(2);
}

const engine = (process.env.BROWSER || 'chromium').toLowerCase();
assert(['chromium', 'webkit'].includes(engine), 'BROWSER must be chromium or webkit');
const api = engine === 'webkit' ? webkit : chromium;
const executablePath = process.env[engine === 'webkit' ? 'PW_WEBKIT' : 'PW_CHROMIUM'];
const remote = /^(?:https?:)\/\//i.test(target);
const pageUrl = remote ? target : pathToFileURL(path.resolve(process.cwd(), target)).href;
const ids = ['T11', 'T22', 'U05', 'U03'];
const allIds = Array.from({ length: 24 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`)
  .concat(Array.from({ length: 16 }, (_, i) => `U${String(i + 1).padStart(2, '0')}`));

function fail(message) {
  throw new Error(`${engine}: ${message}`);
}

async function run(width) {
  const browser = await api.launch({ executablePath });
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    acceptDownloads: true,
    // A file URL can be completely offline. For HTTPS, route() below blocks
    // every request except the page's own origin so the document can load.
    offline: !remote,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  const unexpected = [];
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('request', request => {
    if (/^(?:https?:|ws:|wss:)/i.test(request.url())) {
      const sameOrigin = remote && new URL(request.url()).origin === new URL(pageUrl).origin;
      if (!sameOrigin) unexpected.push(`${request.method()} ${request.url()}`);
    }
  });
  if (remote) {
    const origin = new URL(pageUrl).origin;
    await page.route('**/*', route => {
      try {
        if (new URL(route.request().url()).origin === origin) return route.continue();
      } catch (_) { /* abort malformed/non-http requests below */ }
      return route.abort();
    });
  }

  const checkNoOverflow = async () => {
    const result = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert(result.scrollWidth <= result.innerWidth, `${width}px horizontal overflow: ${JSON.stringify(result)}`);
  };
  const visit = async suffix => {
    await page.goto(`${pageUrl}${suffix}`, { waitUntil: 'domcontentloaded' });
    await page.locator('#case').waitFor();
    await checkNoOverflow();
  };
  const choose = async id => {
    await page.locator('#case').selectOption(id);
    await page.waitForFunction(expected => location.hash === `#${expected}`, id);
    assert.equal(await page.locator('#case').inputValue(), id);
    await checkNoOverflow();
  };
  const nonEmpty = async selector => {
    const value = (await page.locator(selector).textContent() || '').trim();
    assert(value.length > 0, `${selector} is empty`);
  };
  const download = async selector => {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.locator(selector).click(),
    ]);
    const temp = await file.path();
    assert(temp, `${selector} did not produce a download`);
    const bytes = fs.readFileSync(temp);
    assert(bytes.length > 0, `${selector} produced an empty download`);
    return { file, bytes };
  };

  try {
    // Default language and T11 are part of the public deep-link contract.
    await visit('?lang=en#T11');
    assert.equal((await page.locator('html').getAttribute('lang') || '').slice(0, 2), 'en');
    assert.equal(await page.locator('#case option').count(), 40);
    const optionValues = await page.locator('#case option').evaluateAll(options => options.map(option => option.value));
    assert.deepEqual(new Set(optionValues), new Set(allIds), 'case select must contain T01..T24 and U01..U16');
    assert.equal(await page.locator('#case').inputValue(), 'T11');
    await nonEmpty('#claim');
    await nonEmpty('#quote');

    // Both answer actions reveal the previously hidden results panel.
    assert.equal(await page.locator('#results').isHidden(), true);
    await page.locator('#copy').click();
    assert.equal(await page.locator('#results').isHidden(), false);
    // Raw is a details disclosure. Verify it really transitions from closed
    // to open and has content, without asserting model names or prose.
    const raw = page.locator('#raw');
    assert.equal(await raw.evaluate(node => node.tagName.toLowerCase()), 'details');
    assert.equal(await raw.evaluate(node => node.open), false);
    await raw.locator('summary').click();
    assert.equal(await raw.evaluate(node => node.open), true);
    const rawBodyLength = await raw.evaluate(node => {
      const summary = node.querySelector('summary');
      return Array.from(node.childNodes)
        .filter(child => child !== summary)
        .map(child => child.textContent || '')
        .join('')
        .trim().length;
    });
    assert(rawBodyLength > 0, '#raw has no answer content when expanded');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#case').waitFor();
    assert.equal(await page.locator('#results').isHidden(), true);
    await page.locator('#blank').click();
    assert.equal(await page.locator('#results').isHidden(), false);

    // Language switch and the four requested representative cases. U cases
    // still have a claim/quote but must not invent model raw answers.
    await page.goto(`${pageUrl}?lang=zh#T11`, { waitUntil: 'domcontentloaded' });
    await page.locator('#case').waitFor();
    assert.equal((await page.locator('html').getAttribute('lang') || '').slice(0, 2), 'zh');
    await page.locator('#lang').click();
    assert.equal((await page.locator('html').getAttribute('lang') || '').slice(0, 2), 'en');
    await page.locator('#lang').click();
    assert.equal((await page.locator('html').getAttribute('lang') || '').slice(0, 2), 'zh');

    for (const id of ids) {
      await choose(id);
      await nonEmpty('#claim');
      await nonEmpty('#quote');
      await page.locator('#blank').click();
      await checkNoOverflow();
      if (id.startsWith('T')) {
        if (!(await page.locator('#raw').evaluate(node => node.open))) {
          await page.locator('#raw').locator('summary').click();
        }
        assert.equal(await page.locator('#raw').evaluate(node => node.open), true);
      }
      const before = await page.locator('#case').inputValue();
      const csv=await download('#csv');
      assert.equal(csv.bytes.toString('utf8'),require('../eval/evidence/transfer.cjs').run().cases.find(c=>c.q.id===id).csv);
      assert.equal(await page.locator('#case').inputValue(), before, `${id} CSV changed selection`);
    }

    // #next must change the selected question and hash, including at the end
    // of the mixed T/U sequence.
    const beforeNext = await page.locator('#case').inputValue();
    await page.locator('#next').click();
    await page.waitForFunction(previous => location.hash !== `#${previous}`, beforeNext);
    assert.notEqual(await page.locator('#case').inputValue(), beforeNext);
    await checkNoOverflow();
    assert.deepEqual(errors, [], errors.join('\n'));
    assert.deepEqual(unexpected, [], `network requests while offline: ${unexpected.join(', ')}`);
    console.log(`${engine} ${width}px PASS T11/T22/U05/U03 language raw results CSV next offline`);
  } finally {
    await context.close();
    await browser.close();
  }
}

(async () => {
  for (const width of [390, 1280]) await run(width);
  console.log(`${engine} evidence reader PASS`);
})().catch(error => {
  console.error(`${engine} evidence reader FAIL`);
  console.error(error.stack || error);
  process.exitCode = 1;
});
