/** Exercise both shipped galleries from an in-progress lesson, including
 * actual clicks in the iframe, menu, map, pause, mute and Back. */
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';
import { playGuide } from './game-guide.mjs';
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
const url =
  process.env.PRODUCTION_URL ||
  'http://127.0.0.1:' + server.httpServer.address().port + '/';
const output = path.resolve(
  '.local/game-adventures',
  server ? 'local' : 'public',
);
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
});
const ids = [
  'jump',
  'isles',
  'rail',
  'robot',
  'lemon',
  'shape',
  'cargo',
  'factory',
];
const results = [];
const issues = [];
async function run(width, height) {
  const touch = width <= 844;
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    reducedMotion: 'reduce',
  });
  const errors = [],
    requests = [];
  const muted = width !== 1280;
  const scale = width === 1800 ? 160 : width === 1920 ? 140 : 100;
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (req) => {
    if (req.url().includes('/games/')) requests.push(req.url());
  });
  page.on('response', (resp) => {
    if (resp.status() >= 400) errors.push(resp.status() + ' ' + resp.url());
  });
  const shot = async (label) => {
    await page.waitForTimeout(100);
    await page.screenshot({
      path: path.join(output, width + '-' + label + '.png'),
    });
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const frame = page.locator(
    'iframe[title="Приключения лисёнка"][data-ready="true"]',
  );
  const game = frame.contentFrame();
  const click = async (selector) => {
    const b = game.locator(selector);
    await b.waitFor();
    if (touch) return b.tap();
    if (scale === 100) return b.click();
    // Chromium's CSS zoom applies to the host frame, not the child document.
    await b.evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
    const screen = await frame.boundingBox();
    const [x, y] = await b.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [
        (r.left + r.width / 2) / innerWidth,
        (r.top + r.height / 2) / innerHeight,
      ];
    });
    assert.ok(x > 0 && x < 1 && y > 0 && y < 1, selector);
    await page.mouse.click(
      screen.x + x * screen.width,
      screen.y + y * screen.height,
    );
  };
  const stable = async () => {
    await game.locator('#stage').waitFor();
    await game.locator('body').evaluate(async (el) => {
      await el.ownerDocument.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
  };
  const inspect = async (name) => {
    await stable();
    const stats = await game.locator('body').evaluate((el) => {
      const d = el.ownerDocument,
        panel = d.querySelector('.panel').getBoundingClientRect();
      const bounds = d.querySelector('canvas').getBoundingClientRect();
      const bad = [];
      if (
        d.documentElement.scrollWidth > innerWidth + 1 ||
        d.documentElement.scrollHeight > innerHeight + 1
      )
        bad.push('document');
      if (panel.right > innerWidth + 1 || panel.bottom > innerHeight + 1)
        bad.push('panel');
      for (const b of d.querySelectorAll(
        'header button,main button,main select',
      )) {
        const r = b.getBoundingClientRect();
        if (
          !r.width ||
          !r.height ||
          !b.checkVisibility({ checkVisibilityCSS: true })
        )
          continue;
        if (
          r.top < -1 ||
          r.left < -1 ||
          r.bottom > innerHeight + 1 ||
          r.right > innerWidth + 1
        )
          bad.push(b.id || b.textContent.slice(0, 20));
      }
      return {
        w: innerWidth,
        h: innerHeight,
        game: [bounds.width, bounds.height],
        bad,
      };
    });
    results.push({ name, width, ...stats });
    if (stats.bad.length || stats.game[0] < 180 || stats.game[1] < 140)
      issues.push([width, name, stats]);
    if ([320, 390, 667, 844, 1280].includes(width) || stats.bad.length)
      await shot(name);
  };
  try {
    await page.addInitScript(
      ({ muted, scale }) => {
        if (window !== window.top || localStorage.getItem('reading-profile-v1'))
          return;
        localStorage.setItem(
          'reading-profile-v1',
          JSON.stringify({ name: 'Даня', age: '8', start: 'letters' }),
        );
        localStorage.setItem(
          'reading-steps-v3',
          JSON.stringify({
            settings: {
              styleChosen: true,
              sound: !muted,
              autoSpeech: false,
              motion: false,
              layout: 'order',
              interfaceScale: scale,
            },
            stars: 0,
            history: [],
          }),
        );
      },
      { muted, scale },
    );
    await page.goto(url);
    await button('Начать занятие →').click();
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('reading-steps-v3')).cards?.length,
    );
    const state = () =>
      page.evaluate(() => {
        const { stars, history, cards } = JSON.parse(
          localStorage.getItem('reading-steps-v3'),
        );
        return { stars, history, cards };
      });
    const initial = await state();
    const open = async () => {
      if (await button('Открыть меню').isVisible())
        await button('Открыть меню').click();
      await button('Игротека').click();
      await page
        .locator('iframe[title="Игры и альбом наклеек"][data-ready="true"]')
        .waitFor();
      await button('Ещё 8 игр').waitFor();
    };
    await open();
    assert.ok(
      !requests.some((r) => r.includes('/adventures/')),
      'Do not preload the second gallery',
    );
    await shot('first');
    await button('Ещё 8 игр').click();
    await button('Ещё 6 игр').waitFor();
    await game.locator('#album').waitFor();
    assert.equal(await page.locator('iframe').count(), 1);
    assert.deepEqual(
      await game
        .locator('[data-game]')
        .evaluateAll((list) => list.map((b) => b.dataset.game)),
      ids,
    );
    assert.equal(await game.locator('#volume').isDisabled(), muted);
    assert.equal(
      await game
        .locator('html')
        .evaluate((el) => el.scrollWidth > innerWidth + 1),
      false,
    );
    const tools = await page
      .locator('.games-toolbar button:visible')
      .evaluateAll((list) =>
        list.map((el) => {
          const r = el.getBoundingClientRect();
          return [
            r.left >= 0 &&
              r.right <= innerWidth + 0.5 &&
              r.bottom <= innerHeight + 0.5 &&
              el.contains(
                document.elementFromPoint(
                  r.left + r.width / 2,
                  r.top + r.height / 2,
                ),
              ),
            r.height,
          ];
        }),
      );
    assert.ok(
      tools.length === 3 && tools.every(([hit, h]) => hit && h >= 43),
      'Gallery buttons ' + width + ' ' + JSON.stringify(tools),
    );
    await shot('index');
    const dailyLabel = await game
      .locator('#today span')
      .evaluate(async (el) => {
        await el.ownerDocument.fonts.ready;
        const bounds = el.closest('button').getBoundingClientRect();
        const text = el.ownerDocument.createRange();
        text.selectNodeContents(el);
        const ink = text.getBoundingClientRect();
        return (
          el.textContent.trim() === 'Задание дня' &&
          ink.width > 0 &&
          el.scrollWidth <= el.clientWidth + 1 &&
          ink.left >= bounds.left - 1 &&
          ink.right <= bounds.right + 1
        );
      });
    assert.ok(dailyLabel, 'Daily task label must be fully visible at ' + width);
    await click('#album');
    assert.equal(await game.locator('dialog[open] [data-open]').count(), 8);
    await click('#dismiss');
    await click('#today');
    assert.equal(await game.locator('dialog[open] [data-day]').count(), 3);
    await click('#dismiss');
    let count = 0;
    for (const id of ids) {
      await click('[data-game="' + id + '"]');
      await playGuide({ game, id, click, shot, width });
      await inspect(id);
      await button('Ещё 6 игр').waitFor({ state: 'hidden' });
      await click('#rules');
      await click('#confirm');
      if (id === 'robot' && (width === 390 || width === 1280)) {
        // The default warehouse now has a crate in the middle. Run into it,
        // remove just the highlighted command and deliver via the upper aisle.
        for (const command of [4, 1, 1]) await click('#add' + command);
        await click('#launch');
        await click('#program .wrong');
        assert.equal(await game.locator('#program button').count(), 1);
        for (const command of [0, 1, 1, 0, 1, 1, 4])
          await click('#add' + command);
        await click('#launch');
        await game.locator('dialog.victory[open] .ribbon').waitFor();
        await shot('reward');
        await click('#exit');
        assert.equal(await game.locator('#album b').innerText(), '1');
        await click('[data-game="robot"]');
        await stable();
        assert.match(
          await game.locator('#map').innerText(),
          /(?:^|\s)2\s*\/\s*12$/,
        );
      }
      await click('#map');
      const levels = await game.locator('[data-level]').count();
      assert.ok(levels > 1, id);
      count += levels;
      assert.equal(await game.locator('[data-mode]').count(), 3);
      if (width === 390 || width === 1280) {
        await click('[data-mode="2"]');
        await click('[data-level="' + (levels - 1) + '"]');
        await inspect(id + '-last');
      } else await click('#dismiss');
      await click('#pause');
      await click('#resume');
      await click('#home');
      await button('Ещё 6 игр').waitFor();
    }
    assert.equal(count, 86);
    assert.ok(!requests.some((r) => r.includes('profile=')));
    const audio = requests.filter((u) => u.includes('.mp3'));
    assert.equal(
      new Set(audio.map((u) => u.split('?')[0])).size,
      muted ? 0 : 8,
    );
    await button('Ещё 6 игр').click();
    await button('Ещё 8 игр').waitFor();
    await page
      .locator('iframe[title="Игры и альбом наклеек"][data-ready="true"]')
      .contentFrame()
      .locator('.cover')
      .first()
      .waitFor();
    await button('Ещё 8 игр').click();
    if (width === 390 || width === 1280) {
      assert.equal(await game.locator('#album b').innerText(), '1');
    }
    await click('[data-game="robot"]');
    await stable();
    assert.equal(await game.locator('dialog.fox-guide[open]').count(), 0);
    if (width === 390 || width === 1280)
      assert.match(
        await game.locator('#map').innerText(),
        /(?:^|\s)12\s*\/\s*12$/,
      );
    await page.goBack();
    await page.locator('iframe').waitFor({ state: 'detached' });
    await page.locator('.exercise').first().waitFor();
    assert.deepEqual(await state(), initial);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      width,
      '8 games, 86 map entries, 3 modes per game, album, daily goal, audio, pause, return to lesson',
    );
  } catch (error) {
    await shot('failed').catch(() => {});
    console.error(width, error.message.slice(0, 620), errors.slice(0, 4));
    issues.push([width, error.message.slice(0, 400), errors.slice(0, 4)]);
  } finally {
    fs.writeFileSync(
      path.join(output, 'report.json'),
      JSON.stringify({ results, issues }, null, 2),
    );
    await page.context().close();
  }
}
try {
  for (const [w, h] of [
    [320, 568],
    [667, 375],
    [844, 390],
    [390, 844],
    [1280, 800],
    [820, 1024],
    [1800, 900],
    [1920, 1080],
  ]) {
    if (!process.argv[2] || process.argv.slice(2).includes(String(w)))
      await run(w, h);
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
  await server?.close();
}
