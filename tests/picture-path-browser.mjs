import assert from 'node:assert/strict';
import path from 'node:path';
import { harness, metrics, settle } from './task-card-layout-browser.mjs';

const run = await harness('picture-path');
try {
  for (const [width, height, layout] of [
    [320, 568, 'order'],
    [390, 844, 'focus'],
    [1280, 720, 'order'],
  ]) {
    const config = {
      width,
      height,
      layout,
      unit: 0,
      curriculumVersion: 3,
      sound: true,
    };
    const page = await run.page(config);
    const item = { name: layout + '-' + width, failures: [] };
    run.report.cases.push(item);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const card = page.locator('.task-card[data-stage="pictures"]');
    const ready = async () => {
      await card.waitFor();
      await page.waitForFunction(
        () => !document.querySelector('.free-material[aria-busy="true"]'),
      );
      await settle(page);
    };
    const progress = () =>
      page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('reading-steps-v3'));
        const { unit, pictureMode } = state.settings;
        return {
          ...state.cards.find(
            (c) =>
              c.stage === 'pictures' &&
              c.pictureMode === pictureMode &&
              c.unit === unit,
          ),
          stars: state.stars,
        };
      });
    try {
      await page
        .locator('#home-trainers')
        .getByText('Картинки', { exact: true })
        .click();
      await ready();
      const first = await progress();
      assert.deepEqual(first.cards, ['МАМА']);
      const submit = async (target) => {
        await ready();
        const art = card.locator('.illustration-gallery img').first();
        await art.waitFor();
        await art.evaluate((img) => img.decode());
        const initial = await metrics(page);
        assert(initial.buttonHit.every(Boolean));
        assert(initial.frame.bottom <= height + 1);
        assert.equal(
          await card
            .locator('.task-card-body')
            .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
          true,
        );
        await page.screenshot({
          path: path.join(run.output, width + '-' + target + '.png'),
        });
        await page.getByLabel('Твой ответ', { exact: true }).fill(target);
        await button('Проверить').click();
        await card.locator('.success-badge').waitFor();
        await page.getByRole('button', { name: /Дальше.*Enter/ }).click();
        await ready();
      };
      await submit('МАМА');
      assert.equal((await progress()).stars, 1);
      await button('Следующее занятие').click();
      await ready();
      const early = await progress();
      assert.equal(early.unit, 1);
      assert.deepEqual(new Set(early.cards), new Set(['АУ', 'МАМА', 'МУ']));
      for (const text of early.cards) await submit(text);
      assert.equal((await progress()).stars, 4);
      await page.getByRole('button', { name: /^Выбрать другую тему/ }).click();
      await page.locator('.topic-options button').last().click();
      await ready();
      const advanced = await progress();
      assert.equal(advanced.unit, 20);
      for (const text of advanced.cards) await submit(text);
      await button('К предложениям').click();
      await page.locator('.text-exercise .text-line-status').waitFor();
      if (layout === 'order')
        assert.equal(
          await page.locator('.lesson h1').first().textContent(),
          'Предложения',
        );
      await page.screenshot({
        path: path.join(run.output, width + '-sentences.png'),
      });
      for (const title of ['Рассказы', 'Стихи']) {
        await page.locator('.library .topic-next').click();
        await page.getByRole('heading', { name: title, exact: true }).waitFor();
        await page.locator('.text-exercise .text-line-status').waitFor();
        if (title === 'Рассказы') {
          await page.locator('.practice-menu > summary').filter({ hasText: 'Выбрать текст' }).click();
          await button('Росток').click();
          const toggle = page.locator('.text-illustration > summary');
          await toggle.waitFor();
          await settle(page);
          const height = await page.locator('.text-reading-scroll').evaluate(el=>el.clientHeight);
          assert.ok(height >= 110, 'Too little reading space before opening the picture: ' + height);
          await toggle.click();
          await page.locator('.text-illustration img').first().evaluate(img => img.decode());
          await settle(page);
          await page.screenshot({path: path.join(run.output,width+'-art-open.png')});
          await toggle.click();
        } else {
          await page
            .locator('.practice-menu > summary')
            .filter({ hasText: 'Выбрать текст' })
            .click();
          await button('Коты').click();
          const word = page
            .locator('.active-line .guide-token')
            .filter({ hasText: 'подъезда,' })
            .first();
          await word.waitFor();
          const sameLine = await word.evaluate((el) => {
            const last = el.lastChild;
            const comma = new Range();
            comma.selectNodeContents(last);
            return (
              Math.abs(
                el.querySelector('button').getBoundingClientRect().top -
                  comma.getBoundingClientRect().top,
              ) < 10
            );
          });
          assert.ok(sameLine, 'The comma must stay beside the preceding word');
        }
        await settle(page);
        await page.screenshot({
          path: path.join(run.output, width + '-' + title + '.png'),
        });
        assert.equal((await progress()).unit, 20);
      }
      await page.locator('.library .topic-next').click();
      await page.locator('#home-trainers').waitFor();
      console.log(
        'PASS',
        width,
        'first pictures, new sounds, last topic, sentences, stories, poems and home',
      );
    } catch (error) {
      await page.screenshot({
        path: path.join(run.output, width + '-failure.png'),
      });
      item.failures.push(error.message);
      console.error(
        width,
        error.message.slice(0, 320),
        error.stack?.split('\n').at(-1),
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await run.close();
}
