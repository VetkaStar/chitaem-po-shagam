import assert from 'node:assert/strict';
import path from 'node:path';
import { harness, settle } from './task-card-layout-browser.mjs';

// Use the full app and its actual storage barrier. No injected lesson model.
const run = await harness('practice-continuity');
try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    const page = await run.page({ ...viewport, unit: 0, textFlow: 'manual' });
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('reading-steps-v3')));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const next = page.getByRole('button', { name: /Дальше.*Enter/ });
    const ready = async () => {
      await page.waitForFunction(() => !document.querySelector('.free-material[aria-busy="true"]'));
      await settle(page);
    };
    try {
      await page.locator('#home-trainers').getByText('Слова', { exact: true }).click();
      await page.locator('.portal-grid').getByRole('button', { name: 'Целое слово' }).click();
      await page.getByRole('tab', { name: 'Пишу' }).click();
      const input = page.getByLabel('Твой ответ', { exact: true });
      await input.waitFor();
      await ready();
      assert.deepEqual((await state()).recentWords, ['МАМА']);
      assert(await input.evaluate((el) => el === document.activeElement));
      const original = await page.locator('.task-card').boundingBox();
      await button('Пропустить').click();
      await button('Повторить пропущенное').waitFor();
      assert.equal(await page.locator('.lesson-bars').getAttribute('aria-valuenow'), '0');
      assert.match(await page.locator('.completion').innerText(), /Выполнено 0 из 1/);
      assert.equal(await page.getByText('Можно идти дальше').count(), 0);
      assert(await page.locator('.task-card-body').evaluate((el) => el.scrollHeight <= el.clientHeight + 1));
      assert.equal((await state()).stars, 0);
      await page.screenshot({ path: path.join(run.output, `skip-${viewport.width}.png`) });
      await button('Повторить пропущенное').click();
      await input.waitFor();
      await ready();
      assert.equal((await state()).settings.unit, 0);
      assert.deepEqual(await page.locator('.task-card').boundingBox(), original);
      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt) await button('Повторить задание').click();
        await input.fill('МАМА');
        await input.press('Enter');
        await next.waitFor();
        await ready();
        assert.equal((await state()).stars, 1);
        assert.equal(await page.locator('.success-badge').getByText('+1 звезда').count(), attempt ? 0 : 1);
      }
      await page.keyboard.press('Enter');
      await button('Следующее занятие').click();
      await input.waitFor();
      await ready();
      assert((await state()).settings.unit > 0);
      assert.equal((await state()).recentWords.length, 2);
      await page.locator('.app-brand').click();
      await page.locator('#home-trainers').getByText('Предложения', { exact: true }).click();
      await page.locator('.portal-grid').getByRole('button', { name: 'Предложение', exact: true }).click();
      await page.locator('.text-exercise').waitFor();
      const menu = page.locator('summary').filter({ hasText: 'Выбрать текст' });
      await menu.click();
      const choices = page.locator('[data-text-id]');
      await choices.first().waitFor();
      const titles = await choices.allTextContents();
      assert(titles.length > 1);
      await choices.last().click();
      await ready();
      assert.equal((await page.locator('.text-exercise h2').textContent()).trim(), titles.at(-1));
      await page.locator('.text-exercise summary').filter({ hasText: 'Проверить вместе со взрослым' }).click();
      await button('Строка прочитана верно').click();
      await button('Завершить →').click();
      await button('Следующий текст →').click();
      await ready();
      assert.equal((await page.locator('.text-exercise h2').textContent()).trim(), titles[0]);
      assert.equal(await page.locator('.lesson-bars').getAttribute('aria-valuenow'), '1');
      assert.equal((await state()).stars, 2);
      run.report.cases.push({ ...viewport, failures: [] });
    } catch (error) {
      await page.screenshot({ path: path.join(run.output, `failure-${viewport.width}.png`) });
      run.report.cases.push({ ...viewport, failures: [error.message] });
      console.error(error);
    } finally {
      await page.close();
    }
  }
} finally {
  await run.close();
}
