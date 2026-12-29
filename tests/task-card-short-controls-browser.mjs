import path from 'node:path';
import { harness, settle } from './task-card-layout-browser.mjs';

process.env.QA_PHASE = process.env.QA_PHASE || 'v4-controls';
const h = await harness('controls', 'tests/fixtures/task-card-layout.tsx');
const ready = async p => {
  await p.waitForFunction(() => !document.querySelector('.free-material.is-pending'));
  await p.evaluate(() => document.fonts.ready);
  await settle(p);
};
try {
  for (const [width,height] of [[1280,720],[390,844],[320,568],[2555,1303]]) for (const layout of ['order','focus']) {
    const p=await h.page({width,height,layout,look:'plain',interfaceScale:100,unit:12});
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.getByRole('button',{name:'Начать занятие →',exact:true}).click();await ready(p);
    for (const stage of ['letters','syllables','words','pictures-free','pictures-letters'])
    for (const picture of stage.startsWith('pictures') ? ['ЛИСА', 'ГРИБ'] : [null]) {
      const c={name:[layout,width,stage,picture].filter(Boolean).join('-'),failures:[]};h.report.cases.push(c);
      try {
        await p.evaluate(({stage,picture})=>{
          window.qaLesson.update('motion',true);
          if(stage.startsWith('pictures'))window.qaLesson.update('pictureMode',stage.endsWith('letters')?'letters':'free');
          window.qaLesson.navigate(picture?'pictures':stage,picture?'type':'fly',picture?[picture]:[]);
        },{stage,picture});await ready(p);
        if (picture) {
          await p.waitForFunction(word=>window.qaLesson.target===word,picture);
          await p.locator('.task-card .reviewed-illustration').evaluate(img=>img.decode());
        }
        // Initial visibility must hold without relying on autofocus scrolling.
        await p.locator('.task-card-body').evaluate(e=>{e.scrollTop=0;});
        c.geometry=await p.locator('.task-card-body').evaluate(body=>{
          const b=body.getBoundingClientRect();
          const controls=[...body.querySelectorAll('input, .illustration-navigation button')].filter(e=>e.checkVisibility());
          return {height:body.clientHeight,scrollHeight:body.scrollHeight,
            controls:controls.map(e=>{const r=e.getBoundingClientRect();return {label:e.getAttribute('aria-label')||e.textContent,
              visible:r.top>=b.top-1&&r.bottom<=b.bottom+1&&r.left>=b.left-1&&r.right<=b.right+1,
              hit:[[r.x+r.width/2,r.y+3],[r.right-3,r.y+r.height/2],[r.x+r.width/2,r.bottom-3],[r.x+3,r.y+r.height/2]].every(([x,y])=>e.contains(document.elementFromPoint(x,y)))}})};
        });
        if(c.geometry.scrollHeight>c.geometry.height+2)c.failures.push('short task needs scrolling');
        if(c.geometry.controls.some(e=>!e.visible||!e.hit))c.failures.push('input or picture navigation clipped/covered');
        if(!stage.startsWith('pictures')) {
          const token=p.locator('.catch-token:not(.caught)').first();
          const before=await token.boundingBox();
          await p.waitForTimeout(800);
          const after=await token.boundingBox();
          c.motion={before,after};
          if(!before||!after||Math.abs(after.x-before.x)<2)c.failures.push('catch token does not move');
          if(await p.locator('.catch-token').count()!==3)c.failures.push('three lanes missing');
          const target=await token.getAttribute('data-token');
          await p.getByRole('textbox',{name:'Твой ответ',exact:true}).fill(target);
          await p.locator('.task-card-actions .primary').click();
          await p.locator('.catch-token.caught').first().waitFor();
        }else if(picture==='ЛИСА'){
          await p.getByRole('button',{name:'Посмотреть другую картинку',exact:true}).click();await ready(p);
          if(!(await p.locator('.illustration-position').textContent()).includes('2 из 3'))c.failures.push('picture navigation did not advance');
        }else if(await p.locator('.illustration-navigation').count()){
          c.failures.push('single picture must not show navigation');
        }
        await p.screenshot({path:path.join(h.output,c.name+'.png')});
      }catch(e){c.failures.push(e.message);}
    }
    // Cyrillic descenders need clearance above the input even when both
    // DOM rectangles fit. Check the actual font's ink, including Д and Щ.
    await p.emulateMedia({reducedMotion:'reduce'});
    for (const [letterMode, target] of [
      ['alphabet', 'Ъ'], ['alphabet', 'Й'], ['sounds', 'Ь'],
      ['sounds', 'Ъ'], ['sounds', 'М'], ['sounds', 'Ё'],
    ]) {
      const c={name:[layout,width,'read',letterMode,target].join('-'),failures:[]};
      h.report.cases.push(c);
      try {
        await p.evaluate(({letterMode,target})=>{
          window.qaLesson.update('letterMode',letterMode);
          window.qaLesson.update('letterCase','both');
          window.qaLesson.update('sound',true);
          window.qaLesson.navigate('letters','read',[target]);
        },{letterMode,target});
        await p.waitForFunction(t=>window.qaLesson.target===t,target);
        await ready(p);
        const body = p.locator('.task-card-body');
        const bounds = await body.evaluate(el=>{
          const b=el.getBoundingClientRect();
          const r=el.querySelector('.feedback').getBoundingClientRect();
          return {height:el.clientHeight,scrollHeight:el.scrollHeight,bottom:b.bottom-r.bottom};
        });
        if(bounds.scrollHeight>bounds.height+2 || bounds.bottom < -1)
          c.failures.push('letter feedback clipped: '+JSON.stringify(bounds));
        if (target==='Ъ' || target==='Ь') {
          if (!(await body.locator('.reading').textContent()).includes(target) ||
            !(await body.innerText()).includes('Назови знак') ||
            !(await body.innerText()).includes('Послушать название'))
            c.failures.push('sign treated as a sound');
        } else if (letterMode==='sounds' && !(await body.innerText()).includes('Послушать пример'))
          c.failures.push('no sound example');
        if(c.failures.length || target==='Ъ' || target==='Ё')
          await p.screenshot({path:path.join(h.output,c.name+'.png')});
      }catch(e){c.failures.push(e.message);}
    }
    await p.evaluate(()=>window.qaLesson.update('letterMode','alphabet'));
    {
      const c={name:[layout,width,'type-retry-Ё'].join('-'),failures:[]};
      h.report.cases.push(c);
      try {
        await p.evaluate(()=>window.qaLesson.navigate('letters','type',['Ё']));
        await p.waitForFunction(()=>window.qaLesson.target==='Ё');
        await ready(p);
        const answer=p.getByRole('textbox',{name:'Твой ответ'});
        const main=p.locator('.task-card-actions .primary');
        const before=await main.boundingBox();
        const skip=p.locator('.task-card-actions .skip-link');
        const skipY=(await skip.boundingBox()).y;
        const stars=await p.evaluate(()=>window.qaLesson.stars);
        await answer.fill('е');
        await answer.press('Enter');
        await ready(p);
        if(await p.evaluate(()=>window.qaLesson.stars)!==stars)
          throw Error('Е accepted as Ё');
        if(!await main.isEnabled() || (await main.innerText()).trim()!=='Скрыть подсказку')
          throw Error('no way back to answer');
        if(!(await p.locator('.hint-box').innerText()).includes('две точки'))c.failures.push('missing Ё hint');
        const during=await main.boundingBox();
        if(!before||!during||Math.abs(before.y-during.y)>1)c.failures.push('hint moved main button');
        if(Math.abs(skipY-(await skip.boundingBox()).y)>1)c.failures.push('hint moved skip to a different row');
        await p.screenshot({path:path.join(h.output,c.name+'.png')});
        await main.click();
        await ready(p);
        if(await answer.inputValue()!=='е' || !await answer.evaluate(e=>e===document.activeElement))
          c.failures.push('lost input or keyboard focus');
        if(await p.evaluate(()=>window.qaLesson.mistakes)!==1)c.failures.push('hint counted as a second mistake');
        await p.keyboard.insertText('ё');
        await p.keyboard.press('Enter');
        await ready(p);
        if(await p.evaluate(()=>window.qaLesson.stars)!==stars+1)c.failures.push('corrected answer not credited');
      }catch(e){c.failures.push(e.message);}
    }
    const samples = width < 500 ? [['letters','Ъ']] : width > 2000 ? [['words','ЛОШАДЬ'],['syllables','ЩА']] : [];
    for (const [stage,word] of samples) {
      const c={name:[layout,width,stage,word].join('-'),failures:[]};
      h.report.cases.push(c);
      try {
        await p.evaluate(({stage,word})=>{
          window.qaLesson.update('sound',true);
          window.qaLesson.navigate(stage,'type',[word]);
        },{stage,word});
        await p.waitForFunction(value=>window.qaLesson.target===value,word);
        await ready(p);
        if(stage==='letters') {
          const input=p.getByRole('textbox',{name:'Твой ответ'});
          await input.fill(word);
          await input.press('Enter');
          await p.locator('.feedback.success').waitFor();
          await ready(p);
          const reward=await p.locator('.success-badge').boundingBox();
          const title=await p.locator('.task-line').boundingBox();
          const box=await p.locator('.task-card-body').boundingBox();
          if(!reward||!title||!box || title.y+title.height>reward.y+1 ||
            Math.abs(title.x+title.width/2-box.x-box.width/2)>2)c.failures.push('letter success title misaligned');
        }else{
          c.gap=await p.evaluate(()=>{
            const letter=document.querySelector('.reading .consonant')||document.querySelector('.reading');
            const marker=document.createElement('span');
            marker.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';
            letter.append(marker);
            const baseline=marker.getBoundingClientRect().bottom;
            marker.remove();
            const ctx=document.createElement('canvas').getContext('2d');
            const font=getComputedStyle(letter);
            ctx.font=font.fontWeight+' '+font.fontSize+' '+font.fontFamily;
            const bottom=baseline+ctx.measureText(document.querySelector('.reading').textContent).actualBoundingBoxDescent;
            return document.querySelector('.answer-form input').getBoundingClientRect().top-bottom;
          });
          if(c.gap<9)c.failures.push('ink too close to input: '+c.gap);
        }
        if(await p.locator('.task-card-body').evaluate(e=>e.scrollHeight>e.clientHeight+2))c.failures.push('short task needs scrolling');
        await p.screenshot({path:path.join(h.output,c.name+'.png')});
      }catch(e){c.failures.push(e.message);}
    }
    await p.close();
  }
}finally{await h.close();}
if(h.report.errors.length||h.report.sourcesChanged||h.report.cases.some(c=>c.failures.length))process.exitCode=1;
