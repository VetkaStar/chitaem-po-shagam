import assert from 'node:assert/strict';
import path from 'node:path';
import { harness, metrics, settle } from './task-card-layout-browser.mjs';

// Use the full app. Catch the actual visible words and complete real text and skip flows.
const run = await harness('completion');
try {
  for (const viewport of [
    { width: 2555, height: 1303, motion: true },
    { width: 390, height: 844, motion: true },
    { width: 1280, height: 720, motion: false },
    { width: 640, height: 900, motion: false },
    { width: 320, height: 568, motion: false },
  ]) {
    const config = { ...viewport, sound: true, layout: 'order', unit: 0, textFlow: 'manual' };
    const page = await run.page(config);
    const record = { config, failures: [], results: {} };
    run.report.cases.push(record);
    const button = name => page.getByRole('button', { name, exact: true });
    const tab = name => page.getByRole('tab', { name, exact: true });
    const ready = async () => {
      await page.waitForFunction(() => !document.querySelector('.free-material[aria-busy="true"]'));
      await settle(page);
    };
    async function check(name, start, animate) {
      const result = page.locator('.task-card-body > .completion');
      await result.waitFor();
      await ready();
      const state = await metrics(page);
      record.results[name] = state;
      assert.equal(await page.locator('.completion-card,.completion-celebration').count(), 0);
      assert.equal(await result.getByRole('heading').count(), 1);
      assert.equal(await result.locator('.completion-star').count(), name === 'skip' ? 0 : 1);
      if (name !== 'skip') {
        const animation = await result.locator('.completion-star').evaluate(el => getComputedStyle(el).animationName);
        assert.equal(animation !== 'none', animate);
        await result.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
      }
      await page.screenshot({path: path.join(run.output, name + '-' + viewport.width + '.png')});
      assert.deepEqual(state.frame, start.frame, name + ' moved the task card');
      assert.deepEqual(state.button, start.button, name + ' moved the primary button');
      assert(state.buttonHit.every(Boolean), name + ' covered the primary button');
      const rect = await result.boundingBox();
      assert(Math.abs(rect.x + rect.width / 2 - state.frame.x - state.frame.width / 2) < 2);
      assert(await result.evaluate(el => {
        const body = el.parentElement;
        const actions = body.nextElementSibling;
        const primary = actions.querySelector('.primary').getBoundingClientRect();
        const secondary = [...actions.querySelectorAll('.dock-side,.text-button')].filter(el=>el.checkVisibility());
        const boxes = secondary.map(el=>el.getBoundingClientRect());
        const frame = body.parentElement.getBoundingClientRect();
        return body.scrollHeight <= body.clientHeight + 1 &&
          el.getBoundingClientRect().bottom < primary.top &&
          boxes.length > 0 &&
          Math.abs((boxes[0].left + boxes.at(-1).right) / 2 - frame.left - frame.width / 2) < 2 &&
          boxes.every((second, i) => {
            const hit = document.elementFromPoint(second.left + second.width / 2, second.top + second.height / 2);
            return primary.bottom + 5 < second.top && second.bottom + 8 < frame.bottom &&
              (!i || boxes[i-1].right < second.left) && secondary[i].contains(hit);
          });
      }), name + ' clipped or misaligned the result or actions');
      if (name === 'catch') assert.equal(await page.locator('.task-card-actions .dock-side:visible').count(), 2);
    }
    try {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.locator('#home-trainers').getByText('Слова', { exact: true }).click();
      await page.locator('.portal-grid').getByRole('button', { name: 'Целое слово' }).click();
      await tab('Ловлю').click();
      // Three distinct words are available from the second topic.
      await button('Выбрать другую тему').click();
      await page.locator('.topic-options button').nth(1).click();
      const token = page.locator('.catch-token:not(.caught)').first();
      await token.waitFor();
      await ready();
      const start = await metrics(page);
      for (let i = 0; i < 3; i++) {
        await page.getByLabel('Твой ответ').fill(await token.getAttribute('data-token'));
        await button('Поймать').click();
        await ready();
      }
      await check('catch', start, viewport.motion);
      assert.match(await page.locator('.completion').innerText(), /Выполнено 3 из 3/);
      await button('Следующее занятие').waitFor();
      // Return to the first topic, whose only word is МАМА.
      await button('Выбрать другую тему').click();
      await page.locator('.topic-options button').first().click();
      await tab('Пишу').click();
      await button('Пропустить').waitFor();
      await ready();
      const typed = await metrics(page);
      await button('Пропустить').click();
      await check('skip', typed);
      assert.match(await page.locator('.completion').innerText(), /Выполнено 0 из 1/);
      await button('Повторить пропущенное').click();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const answer = page.getByLabel('Твой ответ');
      await answer.fill('МАМА');
      await answer.press('Enter');
      await page.getByRole('button', { name: /Дальше.*Enter/ }).click();
      await check('retry', typed, false);
      await page.locator('.app-brand').click();
      await page.locator('#home-trainers').getByText('Предложения', { exact: true }).click();
      await page.locator('.portal-grid').getByRole('button', { name: 'Предложение', exact: true }).click();
      const adult = page.locator('.text-exercise summary').filter({ hasText: 'Проверить вместе со взрослым' });
      await adult.waitFor();
      await ready();
      const text = await metrics(page);
      await adult.click();
      await button('Строка прочитана верно').click();
      await button('Завершить →').click();
      await check('sentence', text, false);
      await button('Следующий текст →').click();
      await adult.waitFor();
    } catch (error) {
      await page.screenshot({path: path.join(run.output, 'error-' + viewport.width + '.png')});
      record.failures.push(error.message);
      console.error(viewport, error);
    } finally {
      await page.close();
    }
  }
} finally {
  await run.close();
}
