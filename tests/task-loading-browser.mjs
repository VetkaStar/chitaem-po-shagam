/** Freeze the real lesson's storage boundary and sample the frames between two words. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { harness, settle } from './task-card-layout-browser.mjs';

const run = await harness('task-loading', 'tests/fixtures/task-card-layout.tsx');
try {
  for (const [width, height, layout] of [[2555, 1303, 'order'], [1280, 720, 'order'], [390, 844, 'order'], [820, 1180, 'focus']]) {
    const page = await run.page({ width, height, layout, sound: true, unit: 12 });
    const item = { width, height, layout, failures: [] };
    run.report.cases.push(item);
    const card = page.locator('.task-card');
    const pending = () => page.waitForFunction(() => window.qaExposure.pending > 0);
    const commit = async () => {
      await page.evaluate(() => window.qaExposure.commit());
      await page.waitForFunction(() => !document.querySelector('.free-material.is-pending'));
      await settle(page);
    };
    const shot = name => page.screenshot({path: path.join(run.output, width + '-' + name + '.png')});
    await page.getByRole('button', {name:'Начать занятие →',exact:true}).click();
    await page.waitForFunction(() => window.qaLesson && !document.querySelector('.free-material.is-pending'));
    await page.evaluate(() => {
      window.qaExposure.hold = true;
      window.qaLesson.navigate('words', 'read', ['ЛИСА', 'ДОМ', 'СОВА']);
    });
    await pending();
    await settle(page);
    const notice = page.getByText('Готовим задание…', { exact: true });
    const frame = await card.boundingBox(), label = await notice.boundingBox();
    assert.ok(label && frame);
    for (const [axis, size] of [['x','width'],['y','height']]) {
      assert.ok(Math.abs(frame[axis]+frame[size]/2-label[axis]-label[size]/2) < 1, width + ' off-centre ' + axis);
    }
    const word = card.locator('.reading-guide');
    assert.equal(await word.isVisible(), false);
    await shot('loading');
    await commit();
    assert.equal(await word.textContent(), 'ЛИСА');
    assert.deepEqual(await card.boundingBox(), frame);
    await page.evaluate(() => {
      window.qaExposure.hold = true;
      window.frames = [];
      const sample = () => {
        const word = document.querySelector('.reading-guide');
        const visible = word?.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        window.frames.push(visible ? word.textContent : 'blank');
        window.sampleId = requestAnimationFrame(sample);
      };
      sample();
    });
    await page.getByRole('button', { name:'Пропустить',exact:true }).click();
    await pending();
    await settle(page);
    assert.equal(await notice.isVisible(), false);
    assert.ok(await word.evaluate(el => !!el.closest('[inert]')));
    assert.equal(await word.textContent(), 'ЛИСА');
    assert.equal(await card.getByText('ДОМ', {exact:true}).count(), 0);
    assert.deepEqual(await card.boundingBox(), frame);
    await shot('waiting');
    await commit();
    const seen = await page.evaluate(() => {
      cancelAnimationFrame(window.sampleId);
      return [...new Set(window.frames)];
    });
    assert.deepEqual(seen, ['ЛИСА', 'ДОМ']);
    assert.equal(await word.textContent(), 'ДОМ');
    assert.deepEqual(await card.boundingBox(), frame);
    await shot('next');
    await page.evaluate(() => { window.qaExposure.hold = true; });
    await page.getByRole('button', {name:'Пропустить',exact:true}).click();
    await pending();
    await page.evaluate(() => window.qaExposure.fail());
    const retry = page.getByRole('button', { name:'Повторить попытку',exact:true });
    await retry.waitFor();
    assert.equal(await word.textContent(), 'ДОМ');
    await retry.click();
    await page.waitForFunction(() => !document.querySelector('.free-material.is-pending'));
    assert.equal(await word.textContent(), 'СОВА');
    assert.deepEqual(await card.boundingBox(), frame);
    // Saving a newly opened exercise may finish after the learner opens the topic picker.
    await page.evaluate(() => {
      window.qaExposure.hold = true;
      window.qaLesson.navigate('words', 'fly', ['КОТ', 'ЛУНА', 'РАМА']);
    });
    await pending();
    await page.getByRole('button', {name:/^Выбрать другую тему/}).click();
    const option = page.locator('.topic-options button').nth(1);
    await option.focus();
    await commit();
    assert.ok(await option.evaluate(el => el === document.activeElement), 'Late save stole focus');
    await option.click();
    await page.waitForFunction(() => window.qaLesson.settings.unit === 1);
    Object.assign(item, {frame, label, seen});
    await page.close();
    console.log('PASS centered loading, continuous task transition and retry at ' + width);
  }
} catch (error) {
  run.report.cases.at(-1)?.failures.push(error.message);
  throw error;
} finally {
  await run.close();
}
