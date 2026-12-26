import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const { chromium } = await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')));
const out = path.join(root, '.local/text-responsive-20261113/transitions');
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: path.join(root, 'vite.pages.config.ts'), server: { host: '127.0.0.1', port: 0, hmr: false, forwardConsole: false }, logLevel: 'error' });
let browser;
const reports = [];
try {
  await server.listen();
  const fixture = path.join(root, 'tests/fixtures/text-reading-layout.tsx').replaceAll('\\', '/');
  const service = path.join(root, 'features/free-practice/service.ts').replaceAll('\\', '/');
  const html = await server.transformIndexHtml('/__transition.html', `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/@fs/${fixture}"></script></body></html>`);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const config of [
    { name: 'phone-motion', width: 390, height: 844, motion: true, reducedMotion: 'no-preference' },
    { name: 'phone-reduced', width: 390, height: 844, motion: true, reducedMotion: 'reduce' },
    { name: 'phone-disabled', width: 390, height: 844, motion: false, reducedMotion: 'no-preference' },
    { name: 'tablet-pages', width: 820, height: 1180, motion: true, reducedMotion: 'no-preference', pages: true },
  ]) {
    const p = await browser.newPage({ viewport: { width: config.width, height: config.height }, reducedMotion: config.reducedMotion });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on('pageerror', error => { if (!errors.includes(error.message)) errors.push(error.message); });
    await p.addInitScript(config => {
      window.qaText = { material: { id: 'pilot-story-catfish-v1', kind: 'stories', title: 'Сом',
        lines: config.pages ? Array.from({ length: 20 }, () => 'У нас сом. Сом плавает в аквариуме.') : ['У нас сом.', 'У сома усы.'],
        question: 'У кого усы?', options: ['У сома', 'У осы'], answer: 'У сома', hint: 'Прочитай вторую строку.' } };
      localStorage.setItem('reading-profile-v1', JSON.stringify({ name: 'Проверка', age: '8', start: 'syllables' }));
      localStorage.setItem('reading-steps-v3', JSON.stringify({ settings: { styleChosen: true, unit: 12, curriculumVersion: 2,
        sound: false, autoSpeech: false, motion: config.motion, autoAdvance: false, textFlow: 'manual', showFullText: true,
        micConsent: true, breakEvery: 0, breakMinutes: 0, layout: 'order', look: 'plain',
        textPresentation: config.pages ? 'pages' : 'scroll', textFontSize: config.pages ? 40 : 28, interfaceScale: 100 }, stars: 0, history: [] }));
      window.qaTransitions = [];
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = callback => {
        const record = { done: false };
        window.qaTransitions.push(record);
        const transition = start(callback);
        transition.ready.then(() => {
          record.rootAnimation = getComputedStyle(document.documentElement, '::view-transition-old(root)').animationName;
          record.duration = getComputedStyle(document.documentElement, '::view-transition-group(text-picture-reading)').animationDuration;
        }, error => { record.error = String(error); });
        transition.finished.then(() => { record.done = true; }, error => { record.done = true; record.error = String(error); });
        return transition;
      };
    }, config);
    await p.route('**/__transition.html', r => r.fulfill({ contentType: 'text/html', body: html }));
    await p.route(/\/lib\/topic-texts\.ts(?:\?.*)?$/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function textsForTopic(kind){return kind === "stories" ? [window.qaText.material] : [];}' }));
    await p.route(/\/features\/free-practice\/service\.(?:js|ts)(?:\?.*)?$/, r => r.request().url().includes('qa-real=1') ? r.continue() : r.fulfill({ contentType: 'text/javascript', body: `
      import {recordFreeExposure as record,waitForFreeExposure as wait} from '/@fs/${service}?qa-real=1';
      export async function recordFreeExposure(input){const q=window.qaText;q.requested.push(input);if(q.hold)await new Promise((resolve,reject)=>{q.waiters.push(resolve);q.rejects.push(reject);});await record(input);q.committed.push(input);}
      export async function waitForFreeExposure(){await wait();}` }));
    await p.route(/\/lib\/local-speech\.ts(?:\?.*)?$/, r => r.fulfill({ contentType: 'text/javascript', body: `
      const sessions=[];window.qaSpeech={active(){return sessions.some(s=>s.active);}};
      export function startLocalSpeech(callbacks){const session={active:true};sessions.push(session);queueMicrotask(()=>{if(session.active)callbacks.onReady?.();});return {abort(){session.active=false;},setEnabled(value){session.active=value;}};}` }));
    const ready = () => p.waitForFunction(() => document.querySelector('.full-reading-text') && ![...document.querySelectorAll('.retained-text-frame[aria-busy="true"]')].some(el => el.checkVisibility()));
    const settled = () => p.waitForFunction(() => window.qaTransitions.every(t => t.done) && !document.documentElement.dataset.textPictureTransition);
    await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/__transition.html`);
    await p.locator('.portal-grid').getByRole('button', { name: /ШАГ 6 Тексты/ }).click();
    await p.locator('.portal-grid').getByRole('button', { name: 'Рассказы', exact: true }).click();
    await ready();
    const summary = p.locator('.text-illustration > summary');
    const cardBefore = await p.locator('.text-exercise').boundingBox();
    await p.getByRole('button', { name: 'Начать чтение с микрофоном', exact: true }).click();
    await p.waitForFunction(() => window.qaSpeech.active());
    await p.evaluate(() => { window.qaText.hold = true; window.qaText.requested = []; });
    await summary.focus();
    await summary.press('Enter');
    await p.waitForFunction(() => window.qaText.requested.some(x => x.promptedTexts?.length));
    await settled();
    assert.equal(await p.locator('.text-illustration img').count(), 0, 'picture leaked before commit');
    assert(await summary.evaluate(el => el === document.activeElement), 'keyboard focus lost');
    const microphoneDuringSave = await p.evaluate(() => window.qaSpeech.active());
    await p.evaluate(() => window.qaText.fail());
    await p.getByRole('button', { name: 'Повторить попытку', exact: true }).first().waitFor();
    assert.equal(await p.locator('.text-illustration img').count(), 0, 'picture leaked after rejected commit');
    assert.equal(await p.locator('.text-reading-viewport').getAttribute('data-active-line'), '0');
    for (let i = 0; i < 8; i++) {
      const retry = p.getByRole('button', { name: 'Повторить попытку', exact: true });
      if (!await retry.count()) break;
      await retry.first().click();
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    }
    await ready();
    await p.locator('.text-illustration img').waitFor();
    assert.deepEqual(await p.locator('.text-exercise').boundingBox(), cardBefore);
    const stopMic = p.getByRole('button', { name: 'Выключить микрофон', exact: true });
    if (await stopMic.count()) await stopMic.click();
    await p.getByRole('button', { name: 'Начать чтение с микрофоном', exact: true }).click();
    await p.waitForFunction(() => window.qaSpeech.active());
    await p.getByRole('button', { name: 'Выключить микрофон', exact: true }).click();
    if (config.pages) {
      await p.getByRole('button', { name: 'Следующая страница', exact: true }).click();
      await ready();
      assert.equal(await p.locator('.text-reading-viewport').getAttribute('data-active-line'), '0');
      await p.getByRole('button', { name: 'Предыдущая страница', exact: true }).click();
      await ready();
    }
    await p.screenshot({ path: path.join(out, config.name + '.png') });
    await summary.focus();
    await summary.press('Enter');
    await settled();
    await ready();
    assert(await summary.evaluate(el => el === document.activeElement), 'focus lost after closing');
    assert.equal(await p.locator('.text-illustration img').count(), 0);
    const transitions = await p.evaluate(() => window.qaTransitions);
    assert.equal(transitions.length, config.motion && config.reducedMotion !== 'reduce' ? 2 : 0);
    for (const transition of transitions) {
      assert.equal(transition.error, undefined);
      assert.equal(transition.rootAnimation, 'none');
      assert.equal(transition.duration, '0.22s');
    }
    assert.deepEqual(errors, []);
    reports.push({ name: config.name, status: 'PASS', microphoneDuringSave, transitions });
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(reports, null, 2));
    console.log('PASS ' + config.name);
    await p.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
