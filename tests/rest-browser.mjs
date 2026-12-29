import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { playGuide } from './game-guide.mjs';
const require = createRequire(import.meta.url);
const { chromium } = process.env.PLAYWRIGHT_PACKAGE
  ? await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')))
  : require('playwright');
const server = process.env.PRODUCTION_URL ? null : await createServer({configFile:path.resolve('vite.pages.config.ts'),server:{host:'127.0.0.1',port:0,hmr:false,forwardConsole:false},logLevel:'error'});
await server?.listen();
const browser = await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL || 'msedge'});
// Check the first painted frames, not just the layout after a rotation settles.
// The dialog's default width and height transitions can put Return off screen.
async function checkGameRotation(page, width, height) {
  await page.evaluate(({width, height}) => {
    const pane = document.querySelector('.games-dialog');
    const back = pane.querySelector('.games-toolbar button');
    window.rotationFrames = [];
    function sample() {
      if (innerWidth === width && innerHeight === height) {
        const r = pane.getBoundingClientRect();
        const b = back.getBoundingClientRect();
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        window.rotationFrames.push({
          left: r.left, top: r.top, width: r.width, height: r.height, bottom: b.bottom,
          reachable: back.contains(hit),
        });
      }
      if (window.rotationFrames.length < 10) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, {width, height});
  await page.setViewportSize({width, height});
  await page.waitForFunction(() => window.rotationFrames.length === 10);
  for (const r of await page.evaluate(() => window.rotationFrames)) {
    assert.ok(Math.abs(r.left) <= 1 && Math.abs(r.top) <= 1 &&
      Math.abs(r.width - width) <= 1 && Math.abs(r.height - height) <= 1 &&
      r.bottom <= height + 1 && r.reachable, 'Game moved on rotation: ' + JSON.stringify(r));
  }
}
try {
  const out=path.resolve(process.env.PRODUCTION_URL ? '.local/game-room-live' : '.local/game-room');
  fs.mkdirSync(out,{recursive:true});
  for (const [width,height] of [[320,568],[667,375],[844,390],[1800,900],[1920,1080],[390,844],[820,1024],[1280,800]]) {
    if (process.argv[2] && !process.argv.slice(2).includes(String(width))) continue;
    const page = await browser.newPage({viewport:{width,height},hasTouch:width<=844,isMobile:width===390});
    page.setDefaultTimeout(25000);
    page.setDefaultNavigationTimeout(60000);
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    const requests=[];
    page.on('request',r=>{if(r.url().includes('/games/')) requests.push(r.url())});
    page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())});
    await page.addInitScript(({width}) => {
      if(window.top!==window.self)return;
      localStorage.setItem('reading-profile-v1',JSON.stringify({name:'Игры',age:'8',start:'letters'}));
      localStorage.setItem('reading-steps-v3',JSON.stringify({settings:{styleChosen:true,sound:width!==390,autoSpeech:false,layout:'order',motion:false,interfaceScale:width===1800?160:width===1920?140:100},stars:0,history:[]}));
    }, {width});
    await page.goto(process.env.PRODUCTION_URL || 'http://127.0.0.1:' + server.httpServer.address().port);
    await page.getByRole('heading',{name:'Все тренажёры',exact:true}).waitFor();
    const menu = page.getByRole('button',{name:'Открыть меню',exact:true});
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button',{name:'Разминка',exact:true}).click();
    const dialog = page.getByRole('dialog');
    assert.equal(requests.length,0,'game resources must stay out of initial navigation');
    const shot=async label=>{await page.waitForTimeout(140);await page.screenshot({path:path.join(out,width+'-'+label+'.png')})};
    await shot('move');
    const initial = await dialog.locator('.movement h3').textContent();
    await dialog.getByRole('button',{name:/Другое движение/}).click();
    assert.notEqual(await dialog.locator('.movement h3').textContent(),initial);
    await dialog.getByRole('button',{name:/Игротека лисёнка/}).click();
    // The cards can already exist inside a hidden frame while the loading
    // screen still covers it. Only hit-test the gallery a learner can see.
    const frame=page.locator('iframe[title="Игры и альбом наклеек"][data-ready="true"]');
    const game=frame.contentFrame();
    // At 140–160% Playwright's frame-relative click does not account for the
    // page's CSS zoom. Hit the visible centre in physical page coordinates.
    async function press(selector) {
      const b=game.locator(selector);
      if(width<=844) return b.tap();
      if(width<1800) return b.click();
      await b.waitFor();
      await b.evaluate(el=>el.scrollIntoView({block:'nearest',behavior:'instant'}));
      const screen=await frame.boundingBox();
      const {x,y}=await b.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return {x:(r.x+r.width/2)/innerWidth,y:(r.y+r.height/2)/innerHeight};
      });
      assert.ok(x>0 && x<1 && y>0 && y<1,selector);
      await page.mouse.click(screen.x + x*screen.width, screen.y + y*screen.height);
    }
    await game.locator('.cover').first().waitFor();
    assert.equal(await game.locator('.cover').count(),6);
    assert.ok(await game.locator('body.still').count(),'parent reduced motion should be respected');
    assert.equal(await game.locator('#album strong').innerText(),'0');
    assert.ok(await frame.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1),'Game clipped at right edge');
    assert.ok(requests.length>0 && requests.every(url=>!url.includes('profile=')));
    assert.equal(await game.locator('#sound').isDisabled(),width===390);
    await shot('index');
    for (const id of ['trail','river','sky','pairs','bubbles','music']) {
      await press('[data-game="'+id+'"]');
      if (width === 390 && id === 'pairs') {
        await game.locator('#skip-lesson').waitFor();
        await checkGameRotation(page, height, width);
        await shot('pairs-rotated');
        await checkGameRotation(page, width, height);
        await game.locator('#skip-lesson').waitFor();
      }
      await playGuide({game,id,click:press,shot,width});
      await game.locator('#rules').waitFor();
      await game.locator('body').evaluate(async el=>{
        await el.ownerDocument.fonts.ready;
        await Promise.all([...el.querySelectorAll('img')].map(img=>img.decode()));
      });
      assert.equal(await game.locator('html').evaluate(el=>el.scrollWidth>el.clientWidth+1),false,width+' overflow '+id);
      if(width===320) {
        const hidden = await game.locator('button:visible').evaluateAll(nodes=>nodes.filter(el=>{
          const r=el.getBoundingClientRect();
          return r.bottom>innerHeight+1||r.top< -1;
        }).map(el=>el.textContent.trim() || el.id || el.className));
        assert.deepEqual(hidden,[],width+' hidden controls '+id+' '+JSON.stringify(hidden));
      }
      if (id === 'music') {
        assert.equal(await game.locator('.song-title option').count(), 12);
        assert.equal(await game.locator('button.note').count(), 8);
        const songs=game.locator('.song-title');
        await songs.selectOption({index:11});
        assert.equal(await songs.inputValue(),'11');
        await songs.selectOption({index:0});
      }
      if ([390,1280,667,844,320].includes(width)) await shot(id);
      await press('#rules');
      await press('dialog[open] #close');
      if (width === 320 || width === 667) {
        await press('#options');
        const apply = game.locator('dialog[open] #apply');
        await apply.waitFor();
        await shot(id + '-settings');
        if (id === 'pairs' || id === 'music') {
          const checkDescription = async () => {
            const clipped = await game.locator('#description').evaluate(el => {
              const parent = el.closest('.settings').getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(el);
              const r = range.getBoundingClientRect();
              return !el.textContent.trim() || r.top < parent.top - 1 || r.bottom > parent.bottom + 1;
            });
            assert.ok(!clipped, width + ' ' + id + ' cut settings hint');
          };
          await checkDescription();
          const choices = id === 'music' ? '[data-index="0"]' : '[data-index="2"]';
          await press(choices + '[data-choice="2"]');
          await checkDescription();
          await press(choices + '[data-choice="0"]');
          await checkDescription();
        }
        assert.ok(await apply.evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight + 1 &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }), width + ' ' + id + ' start button hidden by settings');
        await press('#apply');
        await apply.waitFor({state:'hidden'});
      }
      await press('#back');
    }
    await press('#album');
    await press('dialog[open] #close');
    assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1),'dialog must not overflow');
    await dialog.getByRole('button',{name:'Разминка',exact:true}).click();
    await dialog.getByRole('button',{name:/Вернуться назад/}).click();
    await page.getByRole('heading',{name:'Все тренажёры',exact:true}).waitFor();
    await dialog.waitFor({state:'hidden'});
    await page.waitForFunction(()=>!history.state?.rest);
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button',{name:'Игротека',exact:true}).click();
    await game.locator('.cover').first().waitFor();
    await dialog.getByRole('button',{name:'Вернуться',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.locator('iframe').count(),0);
    if(width===390 || width===1280) {
      await page.getByRole('button',{name:'Начать занятие →'}).click();
      const lesson=page.locator('.exercise').first();
      await lesson.waitFor();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('reading-steps-v3')).cards?.length);
      const progress=()=>page.evaluate(()=>{
        const {cards,history,stars}=JSON.parse(localStorage.getItem('reading-steps-v3'));
        return {cards,history,stars};
      });
      const before=await progress();
      const enter=async()=>{
        if(await menu.isVisible())await menu.click();
        await page.getByRole('button',{name:'Игротека',exact:true}).click();
        await game.locator('.cover').first().waitFor();
      };
      await enter();
      for (let i=0;i<2;i++) {
        await dialog.getByRole('button',{name:'Разминка',exact:true}).click();
        await dialog.getByRole('button',{name:/Вернуться назад/}).click();
        await page.waitForFunction(()=>!history.state?.rest);
        assert.equal(await page.locator('.rest-snooze').count(),0,'Switching activities is not a skipped break');
        await enter();
      }
      await press('[data-game="pairs"]');
      assert.equal(await game.locator('dialog.fox-guide[open]').count(),0);
      const cards=game.locator('.memory-card');
      const keys=await cards.evaluateAll(els=>els.map(el=>el.querySelector('.face img')?.src || el.querySelector('.face').innerText));
      const distinct = new Set(keys);
      assert.ok(distinct.size>=3);
      for (const key of distinct) {
        await cards.nth(keys.indexOf(key)).click();
        await cards.nth(keys.lastIndexOf(key)).click();
      }
      await game.locator('dialog #again').waitFor();
      await shot('reward');
      await page.goBack();
      await dialog.waitFor({state:'hidden'});
      await lesson.waitFor();
      assert.equal(await page.locator('iframe').count(),0);
      assert.deepEqual(await progress(),before,'Do not score games as reading or change a lesson on Back');
      await enter();
      assert.equal(await game.locator('#album strong').innerText(),'1');
      await dialog.getByRole('button',{name:'Вернуться',exact:true}).click();
      await dialog.waitFor({state:'hidden'});
      await lesson.waitFor();
      assert.deepEqual(await progress(),before);
      await page.waitForFunction(()=>!history.state?.rest);
      await page.goBack();
      await page.getByRole('heading',{name:'Все тренажёры',exact:true}).waitFor();
      assert.equal(await page.locator('iframe').count(),0);
      console.log('PASS pair game win, sticker saved, return to same lesson via Back, normal history at '+width);
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(`PASS movement, 6 games, rules, album, return and direct launch at ${width}px`);
  }
} finally { await browser.close(); await server?.close(); }
