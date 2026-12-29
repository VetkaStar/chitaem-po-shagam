/** Slow, opt-in. Drives the emitted site through both programs with real
 * controls, synthetic correct answers and explicit companion confirmation.
 * The lesson engine and persistence are never called to advance a step. */
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createServer, preview } from 'vite';
import { appBank } from './app-bank.mjs';

const { chromium } = await import(
  process.env.PLAYWRIGHT_PACKAGE
    ? pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs'))
    : 'playwright'
);
const configFile = path.resolve('vite.pages.config.ts');
const modules = await createServer({
  configFile,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
});
let bank;
try {
  bank = await appBank(modules);
} finally {
  await modules.close();
}
const server = process.env.PRODUCTION_URL
  ? null
  : await preview({
      configFile,
      logLevel: 'error',
      preview: { host: '127.0.0.1', port: 0 },
    });
const url =
  process.env.PRODUCTION_URL ||
  'http://127.0.0.1:' + server.httpServer.address().port + '/';
const output = path.resolve(
  '.local/program-journey',
  server ? 'local' : 'public',
);
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
});

async function play(program, index) {
  const size =
    index === 0 ? { width: 1280, height: 720 } : { width: 390, height: 844 };
  const page = await browser.newPage({
    viewport: size,
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  await page.addInitScript(() => {
    if (window !== window.top || localStorage.getItem('reading-profile-v1'))
      return;
    localStorage.setItem(
      'reading-profile-v1',
      JSON.stringify({ name: 'Саша', age: '8', start: 'letters' }),
    );
    localStorage.setItem(
      'reading-steps-v3',
      JSON.stringify({
        settings: {
          unit: 0,
          styleChosen: true,
          autoSpeech: false,
          sound: false,
          motion: false,
          curriculumVersion: 3,
        },
        stars: 0,
        history: [],
      }),
    );
  });
  const button = (name, root = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const press = async (name, root) => button(name, root).click();
  const session = page.locator('.curriculum-session');
  const idle = async () =>
    page
      .locator(
        '.curriculum-session[aria-busy="false"]:not(:has([aria-busy="true"]))',
      )
      .waitFor();
  const saved = (final = false) =>
    page.evaluate(async (final) => {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('reading-platform-v1');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      try {
        const current = await new Promise((resolve, reject) => {
          const r = db.transaction('state').objectStore('state').get('local');
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
        const p = current.profile,
          position = p.programs[p.currentProgramId];
        return {
          id: p.activeInstance?.itemId,
          level: position.cursor,
          steps: position.completedSteps.length,
          attempts: p.attempts.length,
          details: final
            ? { completed: position.completedSteps, skills: p.confirmedSkills }
            : null,
        };
      } finally {
        db.close();
      }
    }, final);
  const prefix = path.join(output, 'p' + (index + 1) + '-');
  const shot = async (label) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: prefix + label + '.png', fullPage: true });
  };
  async function answer(task) {
    const a = task.answer;
    const options = async (q, root) => {
      for (const id of q.correctOptionIds)
        await press(q.options.find((o) => o.id === id).text, root);
    };
    const read = () => press(/^Взрослый: (прочитано|выполнено) верно$/);
    if (task.kind === 'read') return read();
    const listening =
      task.kind === 'passage' &&
      (await button('Перейти к вопросам').isVisible());
    if (listening) {
      assert.equal(await button('Взрослый: прочитано верно').count(), 0);
      assert.match(await session.innerText(), /Попроси взрослого прочитать/);
      await press('Перейти к вопросам');
    } else if (task.kind === 'passage' || task.kind === 'read_meaning')
      await read();
    if (
      task.kind === 'passage' ||
      task.kind === 'read_meaning' ||
      task.kind === 'choice'
    ) {
      if (!listening) await press('Открыть варианты ответа');
      if (task.kind === 'passage') {
        for (const [n, q] of a.questions.entries()) {
          const form = page
            .locator('.curriculum-question')
            .filter({ has: page.getByText(q.prompt, { exact: true }) });
          const row =
            (await form.count()) === 1
              ? form
              : page.locator('.curriculum-question').nth(n);
          await options(q, row);
          await press('Сохранить ответ', row);
          await idle();
        }
        return;
      }
      await options({ ...a, options: task.options }, session);
    } else if (task.kind === 'compose') {
      for (const part of task.partTokens) {
        const bank = page.locator('.curriculum-token-bank button:enabled');
        await bank
          .filter({
            hasText: new RegExp(
              '^' + part.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$',
            ),
          })
          .first()
          .click();
      }
    } else if (task.kind === 'transform') {
      await page.getByLabel('Напиши, что получилось').fill(a.value);
    } else if (task.kind === 'boundary') {
      for (const pos of a.acceptedBoundaries[0])
        await press('Граница после буквы ' + pos);
    } else if (task.kind === 'find_part') {
      for (const s of a.segments) {
        for (const pos of [s.start + 1, s.end])
          await press(
            new RegExp('^Строка ' + (s.line + 1) + ', знак ' + pos + ':'),
          );
      }
    } else assert.fail(task.kind);
    await press('Ответить');
    if (task.kind === 'transform') {
      await idle();
      await page
        .locator(
          '.curriculum-step .curriculum-companion,.curriculum-session-transition',
        )
        .waitFor();
      if (
        await page.locator('.curriculum-step .curriculum-companion').isVisible()
      )
        await read();
    }
  }
  let recent;
  const seen = new Set();
  let guide = 0,
    visits = 0,
    answers = 0,
    lastLevel = -1;
  try {
    await page.goto(url);
    await press('Учебные программы');
    await press(new RegExp(program.title));
    for (let i = 0; i < 5000; i++) {
      await idle();
      const state = await session.evaluate((el) => ({
        text: el.innerText,
        buttons: [...el.querySelectorAll('button')].map((b) =>
          b.textContent.trim(),
        ),
        task: el.querySelector('.curriculum-step')?.dataset.kind,
        info: !!el.querySelector('.curriculum-example'),
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      assert.ok(state.overflow <= 1, 'overflow ' + state.overflow);
      assert.deepEqual(errors, []);
      if (state.task || state.info) {
        recent = await saved();
        if (recent.level !== lastLevel) {
          console.log(
            program.id,
            'level',
            recent.level + 1,
            'steps',
            recent.steps,
            'attempts',
            recent.attempts,
          );
          lastLevel = recent.level;
          await shot('level-' + String(recent.level + 1).padStart(2, '0'));
        }
        if (state.info) {
          await press('Продолжить', session);
          continue;
        }
        const item = bank.items[recent.id];
        assert.equal(item.kind, state.task);
        if (!seen.has(item.kind)) {
          await shot(item.kind);
          seen.add(item.kind);
        }
        await answer(item);
        await page.locator('.curriculum-session-transition').waitFor();
        const feedback = await page
          .locator('.curriculum-session-transition')
          .innerText();
        assert.match(feedback, /Верно!/, item.id + ' ' + feedback);
        answers++;
        continue;
      }
      const has = (name) => state.buttons.includes(name);
      if (has('Продолжить обычный маршрут')) {
        await press('Продолжить обычный маршрут');
        continue;
      }
      if (has('Продолжить без проверки')) {
        assert.equal(guide++, 0);
        await session.locator('.adult-check summary').click();
        await press('Продолжить без проверки');
        continue;
      }
      if (has('Дальше')) {
        await press('Дальше');
        continue;
      }
      if (has('Завершить занятие')) {
        await press('Завершить занятие');
        continue;
      }
      if (has('Начать занятие')) {
        await session.getByLabel('Длина занятия').selectOption('7');
        await press('Начать занятие');
        visits++;
        continue;
      }
      if (state.text.includes('Все учебные шаги пройдены')) {
        const result = await saved(true);
        assert.equal(result.level, program.defaultPath.length);
        const expected = program.defaultPath.flatMap((n) =>
          bank.nodes[n].episodeIds.flatMap((e) =>
            bank.episodes[e].steps.map((s) =>
              s.optional && s.requiresAvailableTarget
                ? s.id + ':skipped-unavailable-optional'
                : s.id,
            ),
          ),
        );
        assert.deepEqual(result.details.completed, expected);
        assert.deepEqual(result.details.skills, []);
        assert.equal(answers, result.attempts);
        assert.equal(guide, 1);
        await shot('complete');
        assert.ok(await button('К тренажёрам').isVisible());
        await press('Выбрать другую программу');
        await page.getByRole('heading', { name: 'Выбери свой путь' }).waitFor();
        console.log(
          'PASS',
          program.id,
          result.level,
          'levels',
          result.steps,
          'steps',
          answers,
          'answers',
          visits,
          'visits',
          seen.size,
          'task types',
        );
        return;
      }
      assert.fail('Unexpected stop ' + state.text);
    }
    assert.fail('Did not finish');
  } catch (e) {
    await shot('failed').catch(() => {});
    console.log(
      'Current',
      recent,
      (await page.locator('body').innerText()).slice(-660),
    );
    throw e;
  } finally {
    await page.context().close();
  }
}
try {
  for (const [i, p] of bank.programs.entries()) {
    if (!process.argv[2] || process.argv[2] === p.id) await play(p, i);
  }
} finally {
  await browser.close();
  await server?.close();
}
