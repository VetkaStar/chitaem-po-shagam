/** Test the signed-out picker in isolated local profiles without switching any real account. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, '.local/profile-picker-browser');
fs.mkdirSync(output, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_PACKAGE
  ? pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')).href
  : 'playwright');
const server = await createServer({
  configFile: path.join(root, 'vite.pages.config.ts'),
  server: { host: '127.0.0.1', port: 0, hmr: false, forwardConsole: false, fs: { allow: [root] } },
  logLevel: 'error',
});
const report = [], errors = [];
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || 'msedge' });
  for (const count of [1, 2, 11]) {
    const names = ['Анна', 'Ш'.repeat(30), 'Александра Александровна',
      ...Array.from({ length: 8 }, (_, i) => 'Ученик ' + (i + 1))].slice(0, count);
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    await context.addInitScript((names) => {
      sessionStorage.setItem('reading-active-profile-v1', 'signed-out');
      for (const name of names) {
        localStorage.setItem('reading-profile-record-v1:' + crypto.randomUUID(),
          JSON.stringify({ name, age: '8', start: 'letters' }));
      }
    }, names);
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port);
    const picker = page.locator('main.profile-picker');
    await picker.getByRole('heading', { name: 'Кто будет заниматься?', exact: true }).waitFor();
    const cards = picker.locator('.portal-card');
    assert.equal(await cards.count(), count);
    for (const name of names)
      assert.equal(await cards.filter({ hasText: name }).count(), 1);
    const create = picker.locator('.profile-create');
    await create.waitFor();
    assert.match(await create.innerText(), /Создать новый профиль/);
    for (const [width, height] of [[320, 640], [390, 844], [2549, 1183]]) {
      const label = count + '-profiles-' + width;
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({ path: path.join(output, label + '.png'), fullPage: true });
      const metrics = await picker.evaluate((root) => {
        const controls = [...root.querySelectorAll('.portal-card, .profile-create')];
        const rects = controls.map((node) => node.getBoundingClientRect());
        const gaps = rects.flatMap((a, i) => rects.slice(i + 1).map((b) =>
          Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom)));
        const clipped = [root, root.querySelector('h1'), ...controls].filter((node) => {
          const box = node.getBoundingClientRect();
          return box.left < -1 || box.right > document.documentElement.clientWidth + 1 ||
            box.top < -1 || node.scrollWidth > node.clientWidth + 1 ||
            (node !== root && node.scrollHeight > node.clientHeight + 1);
        });
        return {
          documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          clipped: clipped.map((node) => node.className || node.tagName),
          minGap: Math.min(...gaps),
          minHeight: Math.min(...rects.map((box) => box.height)),
        };
      });
      report.push({ label, ...metrics });
      assert.ok(metrics.documentOverflow <= 1, label + ' horizontal overflow');
      assert.deepEqual(metrics.clipped, [], label + ' clipped content');
      assert.ok(metrics.minGap >= 8, label + ' button gap ' + metrics.minGap);
      assert.ok(metrics.minHeight >= 44, label + ' small tap target');
      // Vertical scrolling is expected with many profiles. Each button must remain reachable.
      for (const button of [...await cards.all(), create])
        await button.click({ trial: true, timeout: 3000 });
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS profile picker:', report.length, 'layouts');
} finally {
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ report, errors }, null, 2));
  await browser?.close();
  await server.close();
}
