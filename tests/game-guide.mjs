import assert from 'node:assert/strict';

// Follow the child's controls in the embedded game. The two albums share the
// guide UI, but each game has its own example and per-learner checkpoint.
const answers = {
  trail: ['К', 'О', 'Т'],
  river: ['twist', 'star'],
  sky: ['up', 'down'],
  pairs: ['twist', 'third'],
  bubbles: ['pink', 'pink'],
  music: ['do', 're', 'mi'],
  jump: ['right', 'up', 'lift'],
  isles: ['key', 'bridge', 'wood'],
  rail: ['star', 'up', 'go'],
  robot: ['box', 'right', 'box'],
  lemon: ['press', 'fill', 'go'],
  shape: ['dye', 'belt', 'go'],
  cargo: ['belt', 'pipe', 'water'],
  factory: ['gear', 'twist', 'go'],
};

export async function playGuide({ game, id, click, shot, width }) {
  const panel = game.locator(
    'dialog.fox-guide[open][data-lesson="' + id + '"]',
  );
  await panel.waitFor();
  const check = async (step) => {
    const issues = await panel.evaluate(async (el) => {
      await el.ownerDocument.fonts.ready;
      const clipped = [];
      const frame = el.getBoundingClientRect();
      if (
        el.scrollWidth > el.clientWidth + 1 ||
        el.scrollHeight > el.clientHeight + 1
      )
        clipped.push('scroll');
      for (const b of el.querySelectorAll(
        'button, h2, .guide-ask, .guide-head span',
      )) {
        const r = b.getBoundingClientRect();
        const inside =
          r.left >= frame.left - 1 &&
          r.right <= frame.right + 1 &&
          r.top >= -1 &&
          r.bottom <= innerHeight + 1;
        const hit =
          b.tagName !== 'BUTTON' ||
          b.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          );
        if (
          !inside ||
          !hit ||
          b.scrollWidth > b.clientWidth + 1 ||
          b.scrollHeight > b.clientHeight + 1
        )
          clipped.push(b.innerText);
      }
      return clipped;
    });
    assert.deepEqual(issues, [], [width, id, step, ...issues].join(' '));
  };
  await check('start');
  assert.equal(await panel.getAttribute('data-part'), '0');
  if ([320, 390, 667, 844, 1280].includes(width)) await shot(id + '-guide');
  if ([320, 390, 1280].includes(width)) {
    let missed = false;
    for (const [part, pick] of answers[id].entries()) {
      const match = '[data-pick="' + pick + '"]';
      assert.equal(await panel.getAttribute('data-part'), String(part));
      if (!missed && width === 390) {
        const options = panel.locator('[data-pick]:not(' + match + ')');
        const other = (await options.count())
          ? await options.first().getAttribute('data-pick')
          : null;
        if (other) {
          await click('dialog[open] [data-pick="' + other + '"]');
          assert.equal(await panel.getAttribute('data-part'), String(part));
          assert.equal(await panel.locator(match + '.guide-tip').count(), 1);
          await check('retry');
          missed = true;
        }
      }
      await click('dialog[open] ' + match);
      await check(part);
    }
    if (width === 390) assert.ok(missed, id + ' should offer a retry');
    if (id === 'isles' || id === 'trail') await shot(id + '-trained');
    await click('#start-after-lesson');
  } else {
    await click('#skip-lesson');
  }
  await panel.waitFor({ state: 'hidden' });
  if (width === 390) {
    await click('#rules');
    await click('#learn-again');
    await panel.waitFor();
    assert.equal(await panel.getAttribute('data-part'), '0');
    await click('#skip-lesson');
    await panel.waitFor({ state: 'hidden' });
  }
}
