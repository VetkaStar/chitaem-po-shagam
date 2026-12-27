import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const root = process.cwd(), out = path.join(root, '.local/word-picture-full');
fs.mkdirSync(out, { recursive: true });
const { chromium } = process.env.PLAYWRIGHT_PACKAGE ? await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs'))) : createRequire(import.meta.url)('playwright');
const server = await createServer({ configFile: path.join(root, 'vite.pages.config.ts'), server: { host: '127.0.0.1', port: 0, hmr: false, forwardConsole: false }, logLevel: 'error' });
await server.listen();
const fixture = path.join(root, 'tests/fixtures/word-picture-full.tsx').replaceAll('\\', '/');
const html = await server.transformIndexHtml('/__stability.html', `<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/@fs/${fixture}"></script></body></html>`);
const url = `http://127.0.0.1:${server.httpServer.address().port}/__stability.html`;
const sizes = [{ width: 2555, height: 1303 }, { width: 1440, height: 900 }, { width: 320, height: 640 }, { width: 2560, height: 1440 }, { width: 1280, height: 720 }, { width: 820, height: 1180 }, { width: 390, height: 844 }];
const words = ['ПОМИДОР', 'ЛИСА', 'МАМА', 'БАБОЧКА', 'ВЕЛОСИПЕД'];
const report = { cases: [], errors: [] };
let browser;
try {
  browser = await chromium.launch({ headless: true, channel: 'msedge' });
  for (const viewport of sizes) for (const word of words) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    page.on('pageerror', e => report.errors.push(e.message));
    await page.route('**/__stability.html*', route => route.fulfill({ contentType: 'text/html', body: html }));
    await page.addInitScript(() => { localStorage.setItem('reading-profile-v1', JSON.stringify({ name: 'Проверка', age: '8', start: 'words' })); localStorage.setItem('reading-steps-v3', JSON.stringify({ settings: { styleChosen: true, unit: 12, curriculumVersion: 2, sound: true, autoSpeech: false, motion: true, autoAdvance: false, breakEvery: 0, layout: 'order', look: 'plain', interfaceScale: 100 }, stars: 0, history: [] })); });
    await page.goto(`${url}?word=${encodeURIComponent(word)}`);
    await page.locator('#home-trainers .portal-card').filter({ has: page.locator('b', { hasText: /^Слова$/ }) }).click();
    await page.getByRole('region', { name: 'Тренажёры раздела Слова', exact: true }).getByRole('button', { name: 'Целое слово', exact: true }).click();
    await page.getByRole('button', { name: 'Показать картинку', exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => !document.querySelector('.free-material.is-pending'));
    const slot = page.locator('.word-picture-slot');
    const geometry = () => page.evaluate(() => Object.fromEntries(['.task-card', '.exercise-top', '.task-line', '.material-tools', '.material-tools button[aria-pressed]', '.task-card-actions', '.task-card-material > .reading', '.word-picture-slot'].map(selector => {
      const el = document.querySelector(selector); const r = el?.getBoundingClientRect();
      return [selector, r && { x: r.x, y: r.y, width: r.width, height: r.height }];
    })));
    const before = await geometry();
    const guide = page.locator('.task-card-material .reading-guide');
    const card = before['.task-card'], wordBox = await guide.boundingBox();
    const id = word + '/' + viewport.width;
    assert.ok(Math.abs((wordBox.x + wordBox.width / 2) - (card.x + card.width / 2)) < 1, id + ' word not centred');
    assert.ok(before['.material-tools button[aria-pressed]'].height >= 36, id + ' picture control too small');
    await page.screenshot({ path: path.join(out, `${word}-${viewport.width}-before.png`) });
    await page.getByRole('button', { name: 'Показать картинку', exact: true }).click();
    const src = await slot.locator('img').evaluate(async img => { await img.decode(); return img.currentSrc; });
    assert.match(src, /\.webp(?:\?|$)/);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = await geometry();
    for (const selector of Object.keys(before)) {
      for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before[selector][key] - after[selector][key]) < 1, `${word}/${viewport.width}: ${selector} ${key}`);
    }
    const info = await slot.evaluate(el => {
      const shown = el.firstElementChild, rect = shown.getBoundingClientRect(), reading = document.querySelector('.task-card-material > .reading'), inner = reading.querySelector('.reading-guide') || reading;
      const r = reading.getBoundingClientRect(), i = inner.getBoundingClientRect();
      return { type: shown.className, animation: getComputedStyle(shown).animationName, rect: { x: rect.x, right: rect.right, y: rect.y, bottom: rect.bottom }, reading: { x: r.x, right: r.right, innerX: i.x, innerRight: i.right }, documentWidth: document.documentElement.scrollWidth };
    });
    assert.equal(info.animation, 'none');
    assert.ok(info.documentWidth <= viewport.width + 1);
    assert.ok(info.reading.innerX >= info.reading.x - 1 && info.reading.innerRight <= info.reading.right + 1, `${word}/${viewport.width}: word overflows`);
    if (viewport.width === 2560) assert.ok(info.rect.bottom - info.rect.y >= 240, id + ' picture too small');
    const opened = await guide.boundingBox();
    assert.ok(opened.x + opened.width <= info.rect.x + 1 || opened.y >= info.rect.bottom - 1, id + ' picture overlaps word');
    const body = await page.locator('.task-card-body').boundingBox();
    assert.ok(after['.material-tools'].y + after['.material-tools'].height <= body.y + body.height + 1, id + ' hidden actions');
    assert.ok(opened.y >= body.y - 1 && opened.y + opened.height < after['.material-tools'].y + 1, id + ' word clipped');
    await page.screenshot({ path: path.join(out, `${word}-${viewport.width}-after.png`) });
    await page.getByRole('button', { name: 'Скрыть картинку', exact: true }).click();
    const closed = await geometry();
    assert.deepEqual(closed, before, id + ' layout changed on close');
    if (viewport.width === 390) {
      // Check the first painted frames too. Awaiting all CSS transitions masks a flash of oversized text.
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.setViewportSize({ width: 320, height: 640 });
      const gaps = await page.evaluate(async () => {
        const history = [];
        for (let frame = 0; frame < 14; frame++) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          const rect = selector => document.querySelector(selector).getBoundingClientRect();
          const word = rect('.task-card-material .reading-guide');
          const body = rect('.task-card-body');
          history.push(Math.min(word.left - body.left, body.right - word.right,
            word.top - rect('.task-line').bottom, rect('.material-tools').top - word.bottom));
        }
        return history;
      });
      assert.ok(Math.min(...gaps) >= 3, id + ' word overlapped a control during resize: ' + gaps);
    }
    if (viewport.width === 2560 && word === 'МАМА') {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.getByRole('button', { name: 'Показать картинку', exact: true }).click();
      assert.equal(await slot.locator(':scope > *').evaluate(el => getComputedStyle(el).animationName), 'word-picture-appear');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(await slot.locator(':scope > *').evaluate(el => getComputedStyle(el).animationName), 'none');
    }
    report.cases.push({ viewport, word, before, after, info });
    await page.close();
  }
  assert.deepEqual(report.errors, []);
  console.log(`PASS: ${report.cases.length} word-picture cases`);
} catch (error) { report.errors.push(error.stack); console.error(error); process.exitCode = 1; }
finally { fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2)); await browser?.close(); await server.close(); }
