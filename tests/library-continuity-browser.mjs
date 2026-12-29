import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

// Real library, storage and content. Reading is confirmed through the adult controls.
const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, '.local', 'library-journeys', process.env.QA_PHASE || 'review');
fs.mkdirSync(output, { recursive: true });
const server = await createServer({
  configFile: path.join(root, 'vite.pages.config.ts'),
  cacheDir: path.join(root, '.local', 'library-vite'),
  server: { host: '127.0.0.1', port: 0, hmr: false, forwardConsole: false },
  logLevel: 'error',
});
const report = [];
const { chromium } = await import(process.env.PLAYWRIGHT_PACKAGE ?
  pathToFileURL(path.join(process.env.PLAYWRIGHT_PACKAGE, 'index.mjs')) : 'playwright');
let browser;
try {
  await server.listen();
  const { textsForTopic } = await server.ssrLoadModule(path.join(root, 'lib/topic-texts.ts'));
  browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true});
  const settings = [
    [390, 844, 'order'], [1280, 720, 'order'], [2555, 1303, 'order'],
    [320, 568, 'order'], [390, 844, 'focus'], [1280, 720, 'focus'],
  ];
  const { levels } = await server.ssrLoadModule(path.join(root,'lib/learning.ts'));
  const kinds = [
    ['stories', 'Рассказы', 'story-boat', levels.length - 1],
    ['sentences', 'Предложение', 'sentence-ball', levels.length - 1],
    ['poems', 'Стихи', 'poem-cat', levels.length - 1],
    ['stories', 'Рассказы', 'topic-story-echo', 0],
  ];
  for (const [width, height, layout] of settings) for (const [kind, label, id, unit] of kinds) {
    const name = [layout,width,id].join('-');
    if (process.env.QA_CASE && !new RegExp(process.env.QA_CASE).test(name)) continue;
    const item = textsForTopic(kind,unit).find(t => t.id === id);
    const config = {width,height,layout,unit};
    const test = {name,config,states:[],failures:[]};
    report.push(test);
    const p = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    p.setDefaultTimeout(5000);
    p.on('pageerror', e => test.failures.push(String(e)));
    await p.addInitScript(({layout, unit}) => {
      localStorage.setItem('reading-profile-v1', JSON.stringify({name:'Лена',age:'8',start:'syllables'}));
      localStorage.setItem('reading-steps-v3', JSON.stringify({settings:{layout,unit,
        styleChosen:true,curriculumVersion:3,sound:true,motion:false,textFlow:'manual',
        autoAdvance:false,autoSpeech:false,breakEvery:0,breakMinutes:0,showFullText:true},
        stars:0,history:[]}));
    },config);
    const byButton = name => p.getByRole('button',{name,exact:true});
    const tab = name => p.locator('.text-mode-list').getByRole('button',{name,exact:true});
    const menu = name => p.locator('.lesson-controls > details > summary').filter({hasText:name});
    const ready = async () => {
      await p.waitForFunction(() => document.querySelector('.text-exercise') &&
        ![...document.querySelectorAll('.retained-text-frame[aria-busy=true]')].some(n => n.checkVisibility()));
      await p.evaluate(()=>new Promise(r => requestAnimationFrame(()=>requestAnimationFrame(r))));
    };
    const title = p.locator('.text-title-row .spoken-heading > span');
    async function record(state,shot=false) {
      await ready();
      const m = await p.evaluate(state => {
        const card = document.querySelector('.text-exercise');
        const rect = el => {
          if(!el || !el.checkVisibility())return null;
          const {x,y,width,height,bottom,right} = el.getBoundingClientRect();
          return {x,y,width,height,bottom,right};
        };
        const read = card.querySelector('.text-reading-scroll');
        const body = card.querySelector('.task-card-body');
        const primary = rect(card.querySelector('.task-card-primary'));
        const blocked = [];
        const needsScroll = [];
        const origin = body.scrollTop;
        for(const el of card.querySelectorAll('button,textarea,summary')) {
          let r = rect(el);
          if(!r || el.closest('.text-reading-scroll,.text-reading-measure,[hidden]') || el.disabled)continue;
          if(el.closest('[inert]') && state === 'page2' && document.querySelector('.text-page-controls')) continue;
          const b = rect(body);
          if(innerWidth <= 320 && body.contains(el) && !el.closest('.task-card-primary') &&
              body.scrollHeight > body.clientHeight && getComputedStyle(body).overflowY === 'auto' &&
              (r.bottom > b.bottom || r.y < b.y)) {
            needsScroll.push(el.getAttribute('aria-label')||el.textContent.trim());
            body.scrollTop += r.bottom > b.bottom ? r.bottom-b.bottom : r.y-b.y;
            r = rect(el);
          }
          const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          if(!el.contains(hit)) blocked.push(el.getAttribute('aria-label')||el.textContent.trim());
          body.scrollTop = origin;
        }
        return {card:rect(card), primary, body:rect(body), blocked, needsScroll,
          excess:body.scrollHeight-body.clientHeight, xOverflow:document.documentElement.scrollWidth-innerWidth,
          text:rect(read), pageExcess:read && read.scrollHeight-read.clientHeight,
          feedback:rect(card.querySelector('.spoken-feedback')),
          image:rect(card.querySelector('img')), heading:rect(card.querySelector('.spoken-heading'))};
      }, state);
      test.states.push({state,...m});
      if(m.xOverflow>1 || m.card.right>width+1)test.failures.push(state+' horizontal overflow');
      if(m.blocked.length)test.failures.push(state+' inaccessible '+m.blocked.join(', '));
      if (shot || m.blocked.length) await p.screenshot({path:path.join(output,name+'-'+state+'.png')});
    }
    async function trace(action,state) {
      await p.evaluate(() => {
        window.cardTrace = [];
        const tick = () => {
          if (!window.cardTrace) return;
          const node = document.querySelector('.text-exercise');
          const bounds = node?.getBoundingClientRect();
          window.cardTrace.push(bounds && [bounds.x,bounds.y,bounds.width,bounds.height]);
          requestAnimationFrame(tick);
        };
        tick();
      });
      await action();
      await ready();
      const trace = await p.evaluate(() => {
        const result = window.cardTrace;
        window.cardTrace = null;
        return result;
      });
      test[state] = {frames:trace.length,empty:trace.filter(r=>!r).length,rects:[...new Set(trace.map(JSON.stringify))]};
      if (test[state].empty) test.failures.push(state+' lost card');
      if (test[state].rects.length > 1) test.failures.push(state+' unstable card');
    }
    try {
      await p.goto('http://127.0.0.1:'+server.httpServer.address().port,{timeout:40000});
      await p.locator('#home-trainers').getByText(kind==='sentences'?'Предложения':'Тексты',{exact:true}).click();
      await p.locator('.portal-grid').getByRole('button',{name:label,exact:true}).click();
      await title.waitFor();
      await ready();
      await menu('Выбрать текст').click();
      await p.locator('[data-text-id="'+id+'"]').click();
      await p.waitForFunction(t=>document.querySelector('.text-title-row h2 span')?.textContent===t,item.title);
      await record('read',true);
      const settings = menu('Настройки');
      await settings.click();
      await p.getByLabel('Показать весь текст').uncheck();
      await settings.click();await record('singleLine');
      await settings.click();
      await p.getByLabel('Показать весь текст').check();
      await p.getByLabel('Размер текста').selectOption('40');
      await p.getByLabel('Длинный текст').selectOption('pages');
      await p.getByLabel('Выбор части для чтения').selectOption('syllable');
      await settings.click();
      await record('pages',true);
      if(await byButton('Следующая страница').isEnabled()){
        await byButton('Следующая страница').click();await record('page2');
        await byButton('Предыдущая страница').click();await ready();
      }
      await settings.click();
      await p.getByLabel('Размер текста').selectOption('28');
      await p.getByLabel('Длинный текст').selectOption('scroll');
      await p.getByLabel('Выбор части для чтения').selectOption('word');
      await settings.click();
      const picture = p.locator('.text-illustration > summary');
      if(await picture.count()){
        await picture.click();await p.locator('.text-illustration img').first().waitFor();
        await record('picture',true);await picture.click();await ready();
      }
      const adult = p.locator('.text-task-controls summary').filter({hasText:'Проверить вместе'});
      await adult.click();await record('adult');
      await byButton('Строка прочитана верно').click();await record('accepted');
      await p.locator('.task-card-primary').click();await record('advanced');
      await tab('Пишу').click();await record('write',true);
      const input=p.getByLabel('Твоя строка');
      await input.fill('ЖЖЖ');await input.press('Enter');
      await p.locator('.spoken-feedback').waitFor();
      await record('typo',true);
      await input.fill(item.lines[0]);await input.press('Enter');await record('correct');
      await p.locator('.task-card-primary').click();await record('writeNext');
      await trace(()=>tab('Отвечаю').click(),'questionsTransition');
      await p.locator('.text-options').waitFor();
      await record('questions',true);
      const answer = value => p.locator('.text-options').getByRole('button',{name:value,exact:true});
      await answer(item.options.find(x=>x!==item.answer)).click();
      await p.locator('.spoken-feedback').waitFor();await record('hint',true);
      await answer(item.answer).click();
      await p.locator('.text-success').waitFor();await record('done',true);
      await trace(async()=>{await byButton('Следующий текст →').click();await title.waitFor();},'nextText');
      await record('changed');
    } catch(e) {
      test.failures.push(e.message.split('\n')[0]+' '+e.stack.split('library-continuity-browser.mjs:').at(-1).slice(0,8));
      await p.screenshot({path:path.join(output,name+'-error.png')}).catch(()=>{});
    } finally {
      console.log(name,test.states.length,test.failures);
      fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
      await p.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
if(!report.length || report.some(t=>t.failures.length))process.exitCode=1;
