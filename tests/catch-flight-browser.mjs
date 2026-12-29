/** Scrub real CSS flights to the exit, then submit before/after replacement. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { harness, settle } from './task-card-layout-browser.mjs';

process.env.QA_PHASE ||= 'flight';
const h = await harness('flight', 'tests/fixtures/task-card-layout.tsx');
try {
  for (const [width, height] of [[1366,768],[390,844],[320,568]]) {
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
      if(stage==='words') {
        const clipped=await tokens.first().evaluate(token=>{
          const sample=token.cloneNode(true);
          sample.style.visibility='hidden';
          sample.style.animation='none';
          token.parentElement.append(sample);
          const issues=[];
          for(const word of window.qaLesson.pool) {
            sample.querySelector('span').textContent=word;
            sample.dataset.long=String(word.length>7);
            if(sample.scrollWidth>sample.clientWidth+1)issues.push(word);
          }
          sample.remove();
          return issues;
        });
        assert.deepEqual(clipped,[], 'clipped words at '+width+': '+clipped.join(', '));
      }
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
    // At the first topic, replacing МАМА by another МАМА immediately would
    // let the pupil submit a missed word after it had already gone off screen.
    await page.evaluate(()=>window.qaLesson.update('unit',0));
    const only=page.locator('.catch-token[data-token="МАМА"]');
    await only.waitFor();
    await ready();
    assert.equal(await page.locator('.catch-token').count(),1);
    const lane=await page.locator('.catch-lane').boundingBox();
    const track=await page.locator('.catch-game').boundingBox();
    assert(Math.abs(lane.y+lane.height/2-track.y-track.height/2)<=2,'single lane must be centred');
    assert(lane.width-(await only.boundingBox()).width>45,'no space for a moving word');
    assert.equal(await page.getByRole('button',{name:'Другие карточки'}).count(),0);
    const field=page.getByRole('textbox',{name:'Твой ответ'});
    const stars=()=>page.evaluate(()=>window.qaLesson.stars);
    const score=await stars();
    const before=await page.locator('.task-card-actions .primary').boundingBox();
    await field.fill('МАМА');
    await only.evaluate(el=>el.getAnimations()[0].finish());
    await page.locator('.catch-lane.missed').waitFor();
    await ready();
    assert.equal(await only.count(),0);
    assert.equal(await field.inputValue(),'');
    assert.equal(await field.isEnabled(),false);
    assert.equal(await stars(),score);
    const repeat=page.getByRole('button',{name:'Повторить задание',exact:true});
    assert(Math.abs((await repeat.boundingBox()).y-before.y)<1);
    await page.screenshot({path:path.join(h.output,'missed-'+width+'.png')});
    await repeat.click();
    await only.waitFor();
    await ready();
    assert.equal(await stars(),score);
    await field.fill('МАМА');
    await field.press('Enter');
    await page.locator('.completion').waitFor();
    assert.equal(await stars(),score+1);
    h.report.cases.push({name:'one-word-'+width,failures:[]});
    console.log('PASS missed single word requires a fresh attempt at',width);
    await page.close();
  }
} finally {
  await h.close();
}
