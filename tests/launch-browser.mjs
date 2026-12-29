/** Test the emitted application, including real profile storage and the short mobile layout. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_PACKAGE
  ? await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')))
  : createRequire(import.meta.url)('playwright');
const server = process.env.PRODUCTION_URL ? null : await preview({
  configFile: path.resolve('vite.pages.config.ts'), logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0 },
});
const base = process.env.PRODUCTION_URL || 'http://127.0.0.1:' + server.httpServer.address().port + '/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const errors = [];
try {
  for (const [width, height] of [[320, 568], [320, 640], [375, 667], [390, 844], [768, 1024], [1366, 768]]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(20000);
    p.on('pageerror', e => errors.push(e.message));
    p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const button = name => p.getByRole('button', { name, exact: true });
    const fits = async () => {
      await p.evaluate(() => document.fonts.ready);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + width);
    };
    await p.goto(base);
    await p.locator('.first-visit').waitFor();
    assert(await p.locator('.welcome-intro img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
    await fits();
    const startActions = () => p.locator('.first-visit button[type=submit]').evaluateAll(nodes =>
      nodes.map(el => {
        const r = el.getBoundingClientRect();
        return { y: r.y + scrollY, height: r.height, bottom: r.bottom + scrollY };
      }),
    );
    const initialButtons = await startActions();
    assert.equal(initialButtons.length, 2);
    assert(initialButtons.every(r => r.height >= 44 && r.bottom <= height), 'starting route outside the viewport at ' + width);
    await p.getByLabel('Как тебя называть?').fill('Лисёнок');
    await p.getByLabel('Сколько тебе лет?').selectOption('7');
    assert.deepEqual(await startActions(), initialButtons, 'buttons moved on profile input');
    if (width <= 390) {
      await p.setViewportSize({ width, height: height - 220 });
      assert.deepEqual(await startActions(), initialButtons, 'form reflowed when the available height changed');
      await p.setViewportSize({ width: height, height: width });
      await fits();
      assert((await startActions()).every(r => r.height >= 44 && r.bottom <= width), 'starting route outside the rotated viewport at ' + height);
      assert(await p.locator('.welcome-intro img').evaluate(el => el.getBoundingClientRect().bottom + scrollY <= innerHeight + 1), 'mascot cut off after rotation');
      await p.locator('.welcome-options summary').click();
      await fits();
      await p.locator('.welcome-options summary').click();
      await p.setViewportSize({ width, height });
      assert.deepEqual(await startActions(), initialButtons, 'portrait positions did not recover after rotation');
      assert.equal(await p.getByLabel('Сколько тебе лет?').inputValue(), '7');
    }
    await p.locator('.header-about').click();
    await p.locator('.about-return').click();
    assert.equal(await p.getByLabel('Как тебя называть?').inputValue(), 'Лисёнок');
    await p.locator('.welcome-options summary').click();
    await fits();
    await p.locator('.welcome-options summary').click();
    await button('Сразу к тренажёрам').click();
    await p.getByRole('heading', { name: 'Привет, Лисёнок!' }).waitFor();
    await fits();
    await p.reload();
    await button('Начать занятие →').click();
    await p.locator('.task-card .reading').first().waitFor();
    await p.waitForFunction(() => !document.querySelector('.free-material.is-pending'));
    await fits();
    const visible = await p.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const body = rect('.task-card-body'), target = rect('.task-card .reading');
      const next = rect('.task-card-actions .primary');
      return target.y >= body.y - 1 && target.bottom <= body.bottom + 1 &&
        target.bottom <= next.y && next.bottom <= innerHeight;
    });
    assert(visible, 'target or primary action hidden at ' + width);
    if (server && width === 390) {
      const progressKey = await p.evaluate(() =>
        'reading-local:' + sessionStorage.getItem('reading-active-profile-v1') + ':reading-steps-v3');
      await p.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.cards?.length, progressKey);
      const state = () => p.evaluate(key => {
        const { cards, history, stars } = JSON.parse(localStorage.getItem(key));
        return { cards, history, stars };
      }, progressKey);
      const lesson = await state();
      const firstGallery = '**/games/index.html*';
      await p.route(firstGallery, route => route.abort('failed'), { times: 1 });
      await button('Открыть меню').click();
      await button('Игротека').click();
      const retry = button('Попробовать ещё раз');
      await retry.waitFor({ timeout: 5000 });
      await fits();
      await retry.click();
      await button('Ещё 8 игр').waitFor();
      await p.locator('iframe[data-ready="true"]').waitFor();
      await p.route('**/games/adventures/index.html*', route => route.fulfill({
        contentType: 'text/html', body: '<!doctype html><title>Incomplete response</title>',
      }), { times: 1 });
      await button('Ещё 8 игр').click();
      await retry.waitFor({ timeout: 5000 });
      await button('Вернуться').click();
      await p.locator('.games-dialog').waitFor({ state: 'detached' });
      await p.waitForFunction(() => !history.state?.rest);
      assert.deepEqual(await state(), lesson);
      assert.equal(await p.locator('iframe').count(), 0);
      console.log('PASS offline games retry, incomplete response and safe return to the same card');
    }
    await p.locator('.app-brand').click();
    if (width < 700) {
      await button('Открыть меню').click();
      await p.locator('.app-nav-close').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.app-nav-close').waitFor({ state: 'hidden' });
      await button('Открыть меню').click();
    }
    await button('Мой кабинет').click();
    await button('Изменить имя и возраст').click();
    const snapshot = () => p.evaluate(() => JSON.stringify(
      Object.entries(localStorage).sort(([a], [b]) => a.localeCompare(b)),
    ));
    const before = await snapshot();
    await p.locator('.welcome-options summary').click();
    await p.locator('.style-option').filter({ hasText: 'Фокус' }).click();
    await p.getByLabel('Мужской', { exact: true }).check();
    await p.getByLabel('Рассказы', { exact: true }).check();
    await button('Отмена').click();
    await p.locator('.cabinet').waitFor();
    assert.equal(await snapshot(), before);
    await p.close();
    console.log('PASS launch, direct route, reload, exercise and cancel at ' + width + 'x' + height);
  }
  if (server) {
    const p = await browser.newPage();
    await p.route('**/assets/index-*.js', route => route.abort());
    await p.goto(base);
    await p.locator('#startup button').waitFor({ timeout: 5000 });
    await p.unrouteAll();
    await p.locator('#startup button').click();
    await p.locator('.first-visit').waitFor();
    await p.evaluate(() => window.dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: new Error('ABORTED') })));
    assert.equal(await p.locator('#update-notice').count(), 0, 'cancelling narration is not a failed deployment');
    await p.evaluate(() => window.dispatchEvent(new Event('vite:preloadError')));
    await p.getByRole('button', { name: 'Позже' }).click();
    await p.locator('#update-notice').waitFor({ state: 'detached' });
    await p.close();
    console.log('PASS retry on failed launch and dismissible update notice');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
