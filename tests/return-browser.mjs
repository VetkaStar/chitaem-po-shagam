/** Regression for resuming and rewards in the emitted site, including two real local profiles. */
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';
const { chromium } = await import(
  process.env.PLAYWRIGHT_PACKAGE
    ? pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs'))
    : 'playwright'
);
const server = process.env.PRODUCTION_URL
  ? null
  : await preview({
      configFile: path.resolve('vite.pages.config.ts'),
      logLevel: 'error',
      preview: { host: '127.0.0.1', port: 0 },
    });
const base =
  process.env.PRODUCTION_URL ||
  'http://127.0.0.1:' + server.httpServer.address().port + '/';
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
});
const output = path.resolve(
  '.local/release/return',
  server ? 'local' : 'public',
);
fs.mkdirSync(output, { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  const b = (name) => page.getByRole('button', { name, exact: true });
  const t = (name) => page.getByRole('tab', { name, exact: true });
  const home = () => page.locator('.app-brand').click();
  const shot = async (label) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: path.join(output, label + '.png'),
      fullPage: true,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'layout ' + label,
    );
  };
  const progress = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('reading-steps-v3')));
  const menu = async () => {
    if (await b('Открыть меню').isVisible()) await b('Открыть меню').click();
  };
  const logout = async () => {
    await menu();
    await b('Мой кабинет').click();
    await b('Выйти из профиля').click();
    await b('Создать новый профиль').waitFor();
  };
  const resume = async () => {
    await page.reload();
    await b('Продолжить занятие →').click();
  };
  const game = page
    .locator('iframe[title="Игры и альбом наклеек"][data-ready="true"]')
    .contentFrame();
  const games = async () => {
    await menu();
    await b('Игротека').click();
    await game.locator('.cover').first().waitFor();
    assert.equal(await game.locator('.cover').count(), 6);
    return game.locator('#album strong').innerText();
  };
  const second = page
    .locator('iframe[title="Приключения лисёнка"][data-ready="true"]')
    .contentFrame();
  const adventureAlbum = async () => {
    await b('Ещё 8 игр').click();
    await second.locator('[data-game="robot"]').waitFor();
    return second.locator('#album b').count();
  };
  try {
    await page.addInitScript(() => {
      if (
        window.top !== window.self ||
        localStorage.getItem('reading-profile-v1')
      )
        return;
      localStorage.setItem(
        'reading-profile-v1',
        JSON.stringify({ name: 'Лера', age: '7', start: 'syllables' }),
      );
      localStorage.setItem(
        'reading-steps-v3',
        JSON.stringify({
          settings: {
            unit: 7,
            curriculumVersion: 3,
            styleChosen: true,
            motion: false,
            autoSpeech: false,
            sound: false,
            autoAdvance: false,
            length: 3,
            breakEvery: 0,
            layout: 'order',
            textFlow: 'manual',
          },
          stars: 0,
          history: [],
        }),
      );
    });
    await page.goto(base);
    await b('Начать занятие →').click();
    await t('Пишу').click();
    const input = page.getByLabel('Твой ответ', { exact: true });
    const next = page.getByRole('button', { name: /Дальше.*Enter/ });
    const active = async () => {
      await input.waitFor();
      await page.waitForFunction(
        () => !document.querySelector('.free-material.is-pending'),
      );
      return (await progress()).cards.find(
        (c) => c.stage === 'syllables' && c.mode === 'type',
      );
    };
    const first = await active();
    assert.equal(new Set(first.cards).size, 3);
    await input.fill(first.cards[0]);
    await input.press('Enter');
    await next.waitFor();
    assert.equal((await progress()).stars, 1);
    await resume();
    await next.waitFor();
    assert.equal((await progress()).stars, 1, 'return does not award twice');
    await shot('01-answered');
    await next.click();
    assert.equal((await active()).count, 1);
    await b('Пропустить').click();
    assert.equal((await active()).count, 2);
    await home();
    await b('Мой кабинет').click();
    await shot('02-cabinet');
    await b('Продолжить занятие').click();
    const resumed = await active();
    assert.deepEqual(resumed.cards, first.cards);
    assert.deepEqual(resumed.skipped, [first.cards[1]]);
    assert.equal(resumed.count, 2);
    await input.fill(first.cards[2]);
    await input.press('Enter');
    await next.click();
    await b('Повторить пропущенное').waitFor();
    await resume();
    await b('Повторить пропущенное').click();
    assert.deepEqual((await active()).cards, [first.cards[1]]);
    assert.equal((await progress()).stars, 2);
    console.log(
      'PASS saved answer, deck, counter, skip, summary and replay without duplicate credit',
    );

    assert.equal(await games(), '0');
    await game.locator('[data-game="pairs"]').click();
    await game.locator('dialog[data-lesson="pairs"] #skip-lesson').click();
    const cards = game.locator('.memory-card');
    await cards.first().waitFor();
    const keys = await cards.evaluateAll((els) =>
      els.map(
        (el) =>
          el.querySelector('.face img')?.src ||
          el.querySelector('.face').innerText,
      ),
    );
    for (const key of new Set(keys)) {
      await cards.nth(keys.indexOf(key)).click();
      await cards.nth(keys.lastIndexOf(key)).click();
    }
    await game.locator('dialog #again').waitFor();
    await shot('03-sticker');
    await page.goBack();
    assert.deepEqual((await active()).cards, [first.cards[1]]);
    assert.equal(await games(), '1');
    assert.equal(await adventureAlbum(), 0);
    await second.locator('[data-game="robot"]').click();
    await second.locator('dialog[data-lesson="robot"] #skip-lesson').click();
    for (const command of [4, 0, 1, 1, 0, 1, 1, 4])
      await second.locator('#add' + command).click();
    await second.locator('#launch').click();
    await second.locator('dialog.victory[open] .ribbon').waitFor();
    await second.locator('#exit').click();
    assert.equal(await second.locator('#album b').innerText(), '1');
    await page.goBack();
    assert.deepEqual((await active()).cards, [first.cards[1]]);
    assert.equal((await progress()).stars, 2);
    await logout();
    await b('Создать новый профиль').click();
    await page.getByLabel('Как тебя называть?').fill('Лёва');
    await page.getByLabel('Сколько тебе лет?').selectOption('9');
    await b('Сразу к тренажёрам').click();
    await b('Начать занятие →').waitFor();
    assert.equal(await games(), '0');
    assert.equal(await adventureAlbum(), 0);
    await second.locator('[data-game="robot"]').click();
    const guide = second.locator('dialog[open][data-lesson="robot"]');
    await guide.locator('[data-pick="box"]').click();
    assert.equal(await guide.getAttribute('data-part'), '1');
    await b('Вернуться').click();
    await page.locator('iframe').waitFor({ state: 'detached' });
    await page.waitForFunction(() => !history.state.rest);
    assert.equal(await games(), '0');
    assert.equal(await adventureAlbum(), 0);
    await second.locator('[data-game="robot"]').click();
    await guide.waitFor();
    assert.equal(await guide.getAttribute('data-part'), '1');
    await b('Вернуться').click();
    await page.locator('iframe').waitFor({ state: 'detached' });
    await page.waitForFunction(() => !history.state.rest);
    await b('Учебные программы').click();
    await page.getByRole('button', { name: /^По шагам от слогов/ }).click();
    await b('Начать занятие').click();
    await b('Продолжить').click();
    await b('Продолжить').click();
    await b('Ответить').waitFor();
    const formal = await page.locator('.curriculum-step').innerText();
    await home();
    await resume();
    await b('Ответить').waitFor();
    assert.equal(await page.locator('.curriculum-step').innerText(), formal);
    await shot('04-program');
    await logout();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('05-picker');
    await page
      .locator('.profile-options button')
      .filter({ hasText: 'Лера' })
      .click();
    await b('Продолжить занятие →').waitFor();
    await shot('06-home');
    await b('Продолжить занятие →').click();
    assert.deepEqual((await active()).cards, [first.cards[1]]);
    assert.equal(await games(), '1');
    assert.equal(await adventureAlbum(), 1);
    assert.equal(await second.locator('#album b').innerText(), '1');
    await second.locator('[data-game="robot"]').click();
    await second.locator('#map').waitFor();
    assert.equal(
      await guide.count(),
      0,
      'tutorial progress must be profile-specific',
    );
    await b('Вернуться').click();
    await page.locator('iframe').waitFor({ state: 'detached' });
    await page.waitForFunction(() => !history.state.rest);
    console.log(
      'PASS two profiles, independent albums in both galleries, reading stars and exact program screen',
    );

    await home();
    await page
      .locator('#home-trainers')
      .getByText('Тексты', { exact: true })
      .click();
    await b('Рассказы').click();
    await page.locator('.text-exercise').waitFor();
    const story = await page.locator('.text-exercise h2').innerText();
    await page
      .locator('summary')
      .filter({ hasText: 'Проверить вместе со взрослым' })
      .click();
    await b('Строка прочитана верно').click();
    await b('Следующая строка →').click();
    await page
      .getByText(/Строка 2 из/)
      .first()
      .waitFor();
    await resume();
    await page
      .getByText(/Строка 2 из/)
      .first()
      .waitFor();
    assert.equal(await page.locator('.text-exercise h2').innerText(), story);
    await shot('07-story');
    await home();
    await page
      .locator('#home-trainers')
      .getByText('Слова', { exact: true })
      .click();
    await b('Состав слова').click();
    await t('Меняем').click();
    await page.locator('.task-card:not([aria-busy="true"])').waitFor();
    await resume();
    await page.locator('.task-card:not([aria-busy="true"])').waitFor();
    assert.equal(await t('Меняем').getAttribute('aria-selected'), 'true');
    await shot('08-transform');
    assert.deepEqual(errors, []);
    console.log(
      'PASS story line and selected word analysis tab on a mobile viewport',
    );
  } catch (error) {
    await shot('failed').catch(() => {});
    console.log(
      'Page',
      (await page.locator('body').innerText()).slice(-900),
      errors,
    );
    throw error;
  }
} finally {
  await browser.close();
  await server?.close();
}
