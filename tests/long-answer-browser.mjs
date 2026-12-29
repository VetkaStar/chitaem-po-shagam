import assert from 'node:assert/strict';
import path from 'node:path';
import { harness, settle } from './task-card-layout-browser.mjs';

// Start from an actual saved custom route. Keep the renderer, choice order,
// persisted submissions and the student's navigation identical to free practice.
const run = await harness('long-answer');
try {
  const { items } = await run.loadBank();
  const word = (text) =>
    Object.values(items).find(
      (i) =>
        i.kind === 'choice' &&
        i.freeTrainerVisible &&
        i.learnerText === text &&
        i.options.some((o) => o.text.length > 14),
    );
  const tasks = ['МОНИТОР И КЛАВИАТУРА', 'СПАЛ'].map(word);
  assert(tasks.every(Boolean));
  const page = await run.page({
    width: 1280,
    height: 720,
    sound: true,
    unit: 20,
    curriculumVersion: 3,
    layout: 'order',
  });
  const launch = async () => {
    await page
      .locator('#home-trainers')
      .getByText('Слова', { exact: true })
      .click();
    await page
      .locator('.portal-grid')
      .getByRole('button', { name: 'Целое слово', exact: true })
      .click();
    await page.getByRole('tab', { name: 'Отвечаю', exact: true }).click();
    await page.locator('.answer-exercise[aria-busy="false"]').waitFor();
  };
  await launch();
  await page.locator('.app-brand').click();
  await page.locator('#home-trainers').waitFor();
  await page.evaluate(
    (ids) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('reading-platform-v1');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('state', 'readwrite');
          const store = tx.objectStore('state');
          const read = store.get('local');
          read.onsuccess = () => {
            const saved = read.result;
            const id = 'answer:words:12:' + crypto.randomUUID();
            saved.customRoutes[id] = {
              source: 'custom',
              routeId: id,
              version: 1,
              position: 0,
              suspendedInstance: null,
              steps: ids.map((itemId, index) => ({
                id: id + ':' + index,
                itemId,
                mode: 'read',
              })),
            };
            store.put(saved, 'local');
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    tasks.map((t) => t.id),
  );
  await page.reload();
  await launch();
  const material = page.locator('.answer-material');
  for (const [i, task] of tasks.entries()) {
    await material.waitFor();
    assert.equal(await material.innerText(), task.learnerText);
    for (const [width, height] of [
      [1280, 720],
      [1366, 800],
      [1920, 1080],
      [820, 1024],
      [390, 844],
      [360, 740],
      [320, 568],
    ]) {
      const name = i + '-' + width;
      await page.setViewportSize({ width, height });
      await settle(page);
      const failures = await page
        .locator('.answer-exercise')
        .evaluate((card) => {
          const issues = [];
          const body = card.querySelector('.task-card-body');
          const text = card.querySelector('.answer-material');
          const r = text.getBoundingClientRect();
          const overlap = (other) => {
            const b = other.getBoundingClientRect();
            return (
              Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 &&
              Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1
            );
          };
          for (const other of card.querySelectorAll(
            '.task-line,.task-instruction,.sample,.curriculum-option-row,.task-card-actions',
          )) {
            if (other.checkVisibility() && overlap(other))
              issues.push('overlap: ' + other.className);
          }
          if (
            text.scrollWidth > text.clientWidth + 1 ||
            body.scrollWidth > body.clientWidth + 1 ||
            document.documentElement.scrollWidth > innerWidth
          )
            issues.push('horizontal overflow');
          if (body.scrollHeight > body.clientHeight + 1)
            issues.push(
              'body scroll: ' + (body.scrollHeight - body.clientHeight),
            );
          for (const option of card.querySelectorAll('.curriculum-option')) {
            const b = option.getBoundingClientRect();
            if (
              !option.contains(
                document.elementFromPoint(
                  b.x + b.width / 2,
                  b.y + b.height / 2,
                ),
              )
            )
              issues.push('covered answer: ' + option.textContent);
          }
          return issues;
        });
      await page.screenshot({ path: path.join(run.output, name + '.png') });
      run.report.cases.push({ name, failures });
      if (failures.length) console.log(name, failures);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    const correct = task.options.find((o) =>
      task.answer.correctOptionIds.includes(o.id),
    );
    await page
      .locator('.curriculum-option')
      .getByText(correct.text, { exact: true })
      .or(page.locator('.curriculum-option').filter({ hasText: correct.text }))
      .first()
      .click();
    await page.locator('.curriculum-answer-form button[type=submit]').click();
    await page.locator('.answer-result').waitFor();
    if (i === 0) await page.locator('.answer-result .primary').click();
  }
} finally {
  await run.close();
}
