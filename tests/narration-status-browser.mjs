/** Real lesson, controls and writes. Hold Piper phases and mock mic input, never record real speech. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, '.local/narration-status');
fs.mkdirSync(output, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_PACKAGE
  ? pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')).href
  : 'playwright');
const server = await createServer({
  configFile: path.join(root, 'vite.pages.config.ts'),
  server: { host: '127.0.0.1', port: 0, hmr: false, forwardConsole: false },
  logLevel: 'error',
});
const cases = [], errors = [];
let browser;
try {
  await server.listen();
  const url = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || 'msedge' });
  for (const [width, height, layout] of [[2555, 1303, 'order'], [390, 844, 'order'], [1280, 720, 'focus']]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/lib/piper-speech.ts*', route => route.fulfill({
      contentType: 'text/javascript',
      body: `
        export function stopPiperSpeech() { window.pendingSpeech = null; }
        export function speakPiper(text, options) {
          window.pendingSpeech = options;
          options.onStatus('Готовлю озвучку…');
        }`,
    }));
    await page.route('**/lib/local-speech.ts*', route => route.fulfill({
      contentType: 'text/javascript',
      body: `
        export function startLocalSpeech(callbacks) {
          window.micCallbacks = callbacks;
          queueMicrotask(() => callbacks.onStatus('Загружаю русскую модель: 34%'));
          return { abort() {}, setEnabled(enabled) { window.micEnabled = enabled; } };
        }`,
    }));
    await page.addInitScript(layout => {
      localStorage.setItem('reading-profile-v1', JSON.stringify({ name: 'Проверка', age: '8', start: 'words' }));
      localStorage.setItem('reading-steps-v3', JSON.stringify({ settings: {
        styleChosen: true, layout, sound: true, autoSpeech: false, motion: false,
        unit: 12, curriculumVersion: 2, micConsent: true, breakEvery: 0,
      }, stars: 0, history: [] }));
    }, layout);
    const card = page.locator('.task-card');
    const button = name => page.getByRole('button', { name, exact: true });
    const geometry = () => card.evaluate(async card => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const body = card.querySelector('.task-card-body');
      const selectors = '.exercise-top, .lesson-bars, .task-card-body, .task-card-material, .task-line, ' +
        '.task-instruction, .reading, .catch-game, .catch-lane, input, .feedback, .mic-signal, ' +
        '.task-card-actions, .text-reading-viewport, button';
      return {
        scroll: [scrollX, scrollY, body.scrollTop, body.scrollHeight, document.documentElement.scrollWidth],
        elements: [card, ...card.querySelectorAll(selectors)].filter(el => el.checkVisibility()).map(el => {
          const r = el.getBoundingClientRect();
          return [el.className || el.tagName, r.x, r.y, r.width, r.height];
        }),
      };
    });
    async function check(mode, audio, fail = false) {
      const id = width + '-' + mode;
      const capture = state => page.screenshot({ path: path.join(output, id + '-' + state + '.png') });
      await audio.waitFor();
      await page.waitForFunction(() => !document.querySelector('.free-material.is-pending, .task-card[aria-busy=true]'));
      await audio.scrollIntoViewIfNeeded();
      const before = await geometry();
      await capture('before');
      await audio.click();
      const live = page.locator('.voice-status[role="status"]');
      const verify = async (phase, message) => {
        await live.filter({ hasText: message }).waitFor({ state: 'attached' });
        assert.equal(await audio.getAttribute('data-narration'), phase, id);
        assert.equal(await card.locator('.narration-label:visible').count(), 1, id);
        assert.deepEqual(await geometry(), before, id + ' shifted at ' + message);
      };
      await verify('preparing', 'Готовлю озвучку…');
      if (mode === 'mic') assert.equal(await page.evaluate(() => window.micEnabled), false);
      await capture('preparing');
      await page.evaluate(() => window.pendingSpeech.onStatus('Загружаю голос: 10 / 63 МБ'));
      await verify('preparing', '10 / 63 МБ');
      if (fail) {
        await page.evaluate(() => {
          window.failedSpeech = window.pendingSpeech;
          window.pendingSpeech.onError(new Error('Ошибка загрузки'));
        });
        await verify('error', 'Ошибка загрузки');
        await capture('error');
        await audio.click();
        await page.waitForFunction(() => window.pendingSpeech && window.pendingSpeech !== window.failedSpeech);
        await page.evaluate(() => {
          window.failedSpeech.onStatus('Загружаю голос: 3 МБ');
          window.failedSpeech.onError(new Error('Запоздалый ответ'));
        });
        await verify('preparing', 'Готовлю озвучку…');
      }
      await page.evaluate(() => window.pendingSpeech.onStatus('Воспроизведение…'));
      await verify('playing', 'Воспроизведение…');
      await page.evaluate(() => window.pendingSpeech.onEnd());
      await page.waitForFunction(() => !document.querySelector('[data-narration], .narration-label'));
      if (mode === 'mic') await page.waitForFunction(() => window.micEnabled === true);
      assert.equal(await live.textContent(), '');
      assert.deepEqual(await geometry(), before, id + ' shifted after playback');
      await capture('after');
      cases.push(id);
      console.log('PASS ' + id);
    }
    await page.goto(url);
    await button('Начать занятие →').click();
    const tab = name => page.getByRole('tab', { name, exact: true }).click();
    await tab('Ловлю');
    await check('fly', button('Озвучить задание'), true);
    await tab('Пишу');
    await check('type', button('Послушать инструкцию'));
    await tab('Читаю');
    await check('read', button('Послушать образец'));
    const anchors = async () => {
      await geometry();
      return card.evaluate(node => ['.task-line', '.reading', '.material-tools', '.task-card-actions .primary']
        .map(selector => {
          const r = node.querySelector(selector).getBoundingClientRect();
          return [selector, r.x, r.y, r.width, r.height];
        }));
    };
    const read = await anchors();
    await button('Начать урок с микрофоном').click();
    await card.getByText('Готовлю микрофон… 34%').waitFor();
    assert.deepEqual(await anchors(), read, width + ' shifted while preparing mic');
    await page.evaluate(() => window.micCallbacks.onReady());
    await page.waitForFunction(() => window.micEnabled === true);
    assert.deepEqual(await anchors(), read, width + ' shifted while listening');
    await check('mic', button('Озвучить задание'));
    await button('Выключить микрофон').click();
    assert.deepEqual(await anchors(), read, width + ' shifted after mic stopped');
    await tab('Отвечаю');
    await check('answer', button('Послушать слово'));
    for (const [section, trainer, action] of [
      ['Слова', 'Состав слова', 'Послушать образец'],
      ['Тексты', 'Рассказы', 'Послушать название текста'],
    ]) {
      await page.goto(url);
      await page.locator('#home-trainers .portal-card').filter({ has: page.getByText(section, {exact:true}) }).click();
      await page.locator('.portal-grid').getByRole('button', { name: trainer, exact: true }).click();
      await check(section === 'Слова' ? 'trainer' : 'story', button(action));
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ cases, errors }, null, 2));
  await browser?.close();
  await server.close();
}
