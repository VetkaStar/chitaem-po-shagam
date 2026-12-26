import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const { chromium } = await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')));
const phase = process.env.QA_PHASE || 'after';
const out = path.join(root, '.local/text-responsive-20261113/controls', phase);
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: path.join(root, 'vite.pages.config.ts'), server: { host: '127.0.0.1', port: 0, hmr: false, forwardConsole: false }, logLevel: 'error' });
let browser;
const report = [];
try {
  await server.listen();
  const fixture = path.join(root, 'tests/fixtures/content-pilot.tsx').replaceAll('\\', '/');
  const html = await server.transformIndexHtml('/__controls.html', `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/@fs/${fixture}"></script></body></html>`);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const layout of ['order', 'focus']) for (const [width, height] of [[390, 844], [820, 1180], [1280, 720], [2560, 1440]]) {
    const name = `${layout}-${width}x${height}`;
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    await p.addInitScript(layout => {
      localStorage.setItem('reading-profile-v1', JSON.stringify({ name: 'Проверка', age: '8', start: 'syllables' }));
      localStorage.setItem('reading-steps-v3', JSON.stringify({ settings: { styleChosen: true, unit: 12, curriculumVersion: 2,
        sound: false, autoSpeech: false, motion: false, autoAdvance: false, textFlow: 'manual', showFullText: true,
        breakEvery: 0, breakMinutes: 0, interfaceScale: 100, layout, look: 'plain' }, stars: 0, history: [] }));
    }, layout);
    await p.route('**/__controls.html', r => r.fulfill({ contentType: 'text/html', body: html }));
    const ready = async () => {
      await p.waitForFunction(() => window.qaPilot?.model?.ready && !document.querySelector('.free-material.is-pending,.retained-text-frame[aria-busy="true"]'));
      await p.evaluate(() => document.fonts.ready);
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/__controls.html`);
    await ready();
    await p.locator('.portal-grid').getByRole('button', { name: /ШАГ 6 Тексты/ }).click();
    await p.locator('.portal-grid').getByRole('button', { name: 'Рассказы', exact: true }).click();
    await ready();
    const picker = p.locator('.lesson-controls > details').filter({ has: p.locator('summary', { hasText: 'Выбрать текст' }) });
    await picker.locator('summary').click();
    await p.locator('[data-text-id="pilot-story-catfish-v1"]').click();
    await ready();
    if (await picker.evaluate(el => el.open)) await picker.locator('summary').click();
    assert.equal(await p.locator('[data-text-preparation="pilot-story-catfish-v1"]').count(), 1);
    const capture = async state => {
      const controls = await p.locator('.lesson-controls .text-mode-list > button, .lesson-controls > details > summary, .text-exercise .task-card-primary, .text-exercise .task-card-actions button').evaluateAll(elements => elements.filter(el => el.checkVisibility()).map(el => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { label: el.textContent.trim(), x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, hit: !!hit && el.contains(hit) };
      }));
      await p.screenshot({ path: path.join(out, `${name}-${state}.png`) });
      const failures = controls.filter(c => c.x < -1 || c.right > width + 1 || c.y < -1 || c.bottom > height + 1 || !c.hit);
      report.push({ name, state, controls, failures });
      fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
      if (phase !== 'before') assert.deepEqual(failures, [], `${name}/${state}: controls outside viewport or covered`);
    };
    await capture('closed');
    if (phase !== 'before') {
      for (const menu of await p.locator('.lesson-controls > details').all()) {
        await menu.locator(':scope > summary').click();
        await ready();
        assert(await menu.evaluate(el => el.open));
        const panel = await menu.locator(':scope > .practice-menu-panel').boundingBox();
        assert(panel && panel.x >= -1 && panel.x + panel.width <= width + 1, `${name}: menu outside viewport`);
        await menu.locator(':scope > summary').click();
        await ready();
      }
      await p.locator('.text-illustration > summary').click();
      await ready();
      await capture('picture');
      await p.locator('.text-illustration > summary').click();
      await ready();
      assert.deepEqual(errors, []);
    }
    console.log(`${phase === 'before' ? 'BASELINE' : 'PASS'} ${name}`);
    await p.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
