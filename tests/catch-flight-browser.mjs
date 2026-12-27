/** Scrub real CSS flights to the exit, then submit before/after replacement. */
import assert from 'node:assert/strict';
import { harness, settle } from './task-card-layout-browser.mjs';

process.env.QA_PHASE ||= 'flight';
const h = await harness('flight', 'tests/fixtures/task-card-layout.tsx');
try {
  for (const [width, height] of [[1366,768],[390,844]]) {
    const page = await h.page({ width,height,layout:'order',look:'plain',unit:12,motion:true });
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.getByRole('button',{name:'Начать занятие →'}).click();
    const ready = async () => {
      await page.waitForFunction(()=>!document.querySelector('.free-material.is-pending'));
      await settle(page);
    };
    await ready();
    for (const stage of ['letters','syllables','words']) {
      const row = {name:stage+'-'+width,failures:[]};
      h.report.cases.push(row);
      await page.evaluate(stage=>window.qaLesson.navigate(stage,'fly'),stage);
      await page.waitForSelector('[data-mode="fly"] .catch-token');
      await ready();
      const tokens = page.locator('.catch-token');
      const fields = page.getByRole('textbox',{name:'Твой ответ'});
      const words = () => tokens.evaluateAll(els=>els.map(el=>el.dataset.token));
      const first = await words();
      assert.equal(new Set(first).size,3);
      const exits = await tokens.evaluateAll(els=>els.map(el=>{
        const { duration,delay,iterations } = el.getAnimations()[0].effect.getTiming();
        return (duration+delay)*iterations;
      }));
      assert.equal(new Set(exits).size,3,'initial cards must not leave the track together');
      assert(exits.every(Number.isFinite));
      const x = await tokens.first().evaluate(el => {
        const a = el.getAnimations()[0];
        const d = a.effect.getTiming().duration;
        return [0,.5,.9,.99].map(k=>{
          a.currentTime = d*k;
          return el.getBoundingClientRect().left;
        });
      });
      assert(x.every((n,i)=>i===0 || n>x[i-1]),'card reversed');
      const score = () => page.evaluate(()=>[window.qaLesson.stars,window.qaLesson.count]);
      const start = await score();
      await fields.fill(first[0]);
      await tokens.first().evaluate(el=>el.getAnimations()[0].finish());
      await page.waitForFunction(old=>document.querySelector('.catch-token').dataset.token!==old,first[0]);
      await ready();
      const next = await words();
      assert(!next.includes(first[0]));
      assert.deepEqual(next.slice(1),first.slice(1));
      assert.equal(await fields.inputValue(),'');
      await fields.fill(first[0]);
      await fields.press('Enter');
      await ready();
      assert.deepEqual(await score(),start);
      assert.equal(await tokens.first().evaluate(el=>el.getAnimations()[0].animationName),'catch-arrive');
      await fields.fill(next[1]);
      await fields.press('Enter');
      await page.locator('.catch-token.caught').waitFor();
      assert.deepEqual(await score(),start.map(n=>n+1));
      await page.locator('.catch-token.caught').waitFor({state:'detached'});
      await ready();
      const current = await words();
      const seen = new Set([...first,next[0],current[1]]);
      assert.equal(seen.size,5,'missed or caught card returned on another lane');
      await tokens.evaluateAll(els=>els.forEach(el=>el.getAnimations()[0].finish()));
      await page.waitForFunction(old=>[...document.querySelectorAll('.catch-token')].every(el=>!old.includes(el.dataset.token)),current);
      await ready();
      for (const word of await words()) {
        assert(!seen.has(word),'missed card recycled early: '+word);
        seen.add(word);
      }
      await page.evaluate(()=>window.qaLesson.update('flySpeed',2));
      await ready();
      await page.waitForFunction(()=>document.querySelector('.catch-token').getAnimations()[0]?.playbackRate===2);
      await page.evaluate(()=>window.qaLesson.setParent(true));
      await settle(page);
      assert.equal(await tokens.first().evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
      await page.evaluate(()=>window.qaLesson.setParent(false));
      await ready();
      await page.emulateMedia({reducedMotion:'reduce'});
      await settle(page);
      assert.equal(await tokens.first().evaluate(el=>el.getAnimations().length),0);
      await page.emulateMedia({reducedMotion:'no-preference'});
      console.log('PASS',stage,width,first,'→',next);
    }
    await page.close();
  }
} finally {
  await h.close();
}
