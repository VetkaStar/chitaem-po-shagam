/** Exercise the real menus in a Pages build and check layout across breakpoints. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_PACKAGE
  ? await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')))
  : createRequire(import.meta.url)('playwright');
const server = process.env.PRODUCTION_URL ? null : await preview({
  configFile: path.resolve('vite.pages.config.ts'), logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0 },
});
const base = process.env.PRODUCTION_URL || 'http://127.0.0.1:' + server.httpServer.address().port + '/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const sizes = [[2555,1303],[1366,768],[1024,768],[820,1180],[720,900],[390,844],[320,640],[320,568]];
const groups = [
  ['letters','Буквы',null,4],
  ['syllables','Слоги','Слог',4],
  ['words','Слова','Целое слово',4],
  ['pictures','Картинки',null,2],
  ['syllable-parts','Слоги','Состав слога',2],
  ['word-parts','Слова','Состав слова',4],
  ['meaning','Слова','Читаем и понимаем',3],
  ['sentences','Предложения','Предложение',3],
  ['sentence-parts','Предложения','Состав предложения',1],
  ['stories','Тексты','Рассказы',3],
  ['poems','Тексты','Стихи',3],
  ['text-parts','Тексты','Состав текста',1],
];
const folder = path.resolve('.local/all-trainers',process.env.QA_PHASE || 'check');
fs.mkdirSync(folder,{recursive:true});
const errors = [], report = [];
function layout() {
  const box = el => {
    const {x,y,width,height} = el.getBoundingClientRect();
    return [x,y,width,height].map(Math.round);
  };
  const button = el => (el.textContent || el.getAttribute('aria-label') || el.className).trim().slice(0,40);
  const card = document.querySelector('.task-card');
  const body = card?.querySelector('.task-card-body');
  const actions = card?.querySelector('.task-card-actions');
  const problems = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page overflow');
  if (card && card.getBoundingClientRect().right > innerWidth + 1) problems.push('card overflow');
  if (body && body.scrollWidth > body.clientWidth + 1) problems.push('content overflow');
  const buttons = [...document.querySelectorAll('.lesson button,.lesson input,.lesson summary')];
  for (const el of buttons) {
    const r = el.getBoundingClientRect();
    if (r.width < 5 || r.height < 5 || !el.checkVisibility({visibilityProperty:true}) ||
      (el.closest('details:not([open])') && !el.closest('summary'))) continue;
    if (el.closest('.mode-list') && !el.contains(document.elementFromPoint(r.right-5,r.top+r.height/2)))
      problems.push('mode blocked ' + button(el));
    if (r.left < -1 || r.right > innerWidth + 1) problems.push('outside ' + button(el));
    if (el.closest('.task-card-actions') || el.matches('button[type="submit"],.main-action')) {
      const hit = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      if (hit && !el.contains(hit) && !el.disabled) problems.push('covered '+button(el)+' by '+hit.className);
      if (r.bottom > innerHeight + 1) problems.push('below '+button(el));
    }
  }
  if (innerWidth >= 700 && innerWidth < 1100 && document.querySelector('.app-nav-submenu:not([hidden])'))
    problems.push('submenu covers lesson');
  return {
    card: card && box(card), body: body && box(body), actions: actions && box(actions),
    scroll: body ? body.scrollHeight-body.clientHeight : null,
    page: document.documentElement.scrollHeight-innerHeight,
    heading: card?.querySelector('h2')?.innerText || card?.innerText.slice(0,38),
    problems,
  };
}
try {
  for (const [id,section,item,minimum] of groups) {
    if (process.env.QA_GROUP && !new RegExp(process.env.QA_GROUP).test(id)) continue;
    const page = await browser.newPage({ viewport: {width:1366,height:768} });
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(id+': '+e.message));
    page.on('response', r => { if (r.status()>=400) errors.push(id+': '+r.status()+' '+r.url()); });
    await page.addInitScript(layout => {
      localStorage.setItem('reading-profile-v1',JSON.stringify({name:'Проверка',age:'8',start:'letters'}));
      localStorage.setItem('reading-steps-v3',JSON.stringify({settings:{styleChosen:true,unit:12,curriculumVersion:2,sound:true,autoSpeech:false,motion:true,autoAdvance:false,length:5,breakEvery:5,layout,look:'plain',interfaceScale:100},stars:0,history:[]}));
    }, process.env.QA_LAYOUT || 'order');
    try {
      await page.goto(base);
      const grid = page.locator('.portal-grid');
      await grid.getByRole('button',{name:new RegExp('ШАГ [0-9] '+section)}).click();
      if (item) await grid.getByRole('button',{name:item,exact:true}).click();
      const modes = page.locator('.lesson .mode-list button');
      await modes.nth(minimum-1).waitFor();
      const settle = async () => {
        await page.waitForFunction(() => document.querySelector('.task-card-body,.empty-topic') && !document.querySelector('.free-material.is-pending,.task-card[aria-busy="true"]'));
        await page.evaluate(() => document.fonts.ready);
      };
      await settle();
      const labels = await modes.allInnerTexts();
      console.log(id,labels.join(' / '));
      for (let i=0;i<labels.length;i++) {
        const mode = modes.nth(i);
        await page.setViewportSize({width:1366,height:768});
        if (!await mode.evaluate(el=>el.matches('[aria-selected="true"],[aria-pressed="true"]'))) await mode.click();
        await settle();
        for (const [width,height] of sizes) {
          if (process.env.QA_WIDTHS && !process.env.QA_WIDTHS.split(',').includes(String(width))) continue;
          await page.setViewportSize({width,height});
          await page.evaluate(async () => {
            await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          });
          const file = id+'-'+i+'-'+width+'x'+height+'.png';
          const row = {id,section,item,mode:labels[i],width,height,file,...await page.evaluate(layout)};
          report.push(row);
          if (row.problems.length) errors.push([file,...row.problems]);
          if (process.env.QA_SHOTS) await page.screenshot({path:path.join(folder,file)});
        }
      }
    } catch (e) {
      errors.push([id,String(e).slice(0,240)]);
      console.log(id,String(e).slice(0,150),(await page.locator('body').innerText()).slice(-400));
    } finally {
      fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
      await page.close();
    }
  }
  console.log(report.length+' layouts, '+errors.length+' errors');
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server?.close();
}
