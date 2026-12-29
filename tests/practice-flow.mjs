import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url),
  ts = require('typescript'),
  root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Small hook host: run the real lesson coordinator, not a duplicate of its rules.
const slots = [];
let cursor = 0,
  pending = [],
  dirty = false,
  model,
  now = 0;
const events = new Map();
const intervals = new Map(),
  storage = new Map();
const React = {
  useState(initial) {
    const i = cursor++;
    if (!(i in slots))
      slots[i] = typeof initial === 'function' ? initial() : initial;
    return [
      slots[i],
      (v) => {
        const next = typeof v === 'function' ? v(slots[i]) : v;
        if (!Object.is(next, slots[i])) {
          slots[i] = next;
          dirty = true;
        }
      },
    ];
  },
  useRef(initial) {
    const i = cursor++;
    return slots[i] ?? (slots[i] = { current: initial });
  },
  useMemo(fn, deps) {
    const ref = React.useRef();
    if (!ref.current || deps.some((value, i) => !Object.is(value, ref.current.deps[i])))
      ref.current = { deps, value: fn() };
    return ref.current.value;
  },
  useEffectEvent(fn) {
    const ref = React.useRef(fn);
    ref.current = fn;
    const event = React.useRef((...args) => ref.current(...args));
    return event.current;
  },
  useEffect(fn, deps) {
    const i = cursor++,
      old = slots[i];
    if (!old || !deps || deps.some((x, j) => !Object.is(x, old.deps?.[j]))) {
      slots[i] = { deps, cleanup: old?.cleanup };
      pending.push(() => {
        old?.cleanup?.();
        slots[i].cleanup = fn();
      });
    }
  },
};
const FakeDate = class extends Date {
  static now() {
    return now;
  }
};
let speechOptions;
const globals = {
  console,
  Date: FakeDate,
  Math,
  Set,
  Map,
  AbortController,
  performance: { now: () => now },
  setTimeout,
  clearTimeout,
  setInterval: (fn) => {
    const id = Symbol();
    intervals.set(id, fn);
    return id;
  },
  clearInterval: (id) => intervals.delete(id),
  localStorage: {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
  },
  document: {
    hidden: false,
    addEventListener(name, fn) {
      events.set(name, fn);
    },
    removeEventListener(name) {
      events.delete(name);
    },
  },
  navigator: {
    mediaDevices: {
      getUserMedia() {},
      enumerateDevices: () => Promise.resolve([]),
    },
  },
  window: {
    AudioContext: function () {},
    WebAssembly: {},
    speechSynthesis: { cancel() {} },
  },
};
const cache = {};
function load(file) {
  file = path.resolve(file);
  if (cache[file]) return cache[file];
  const module = { exports: {} };
  cache[file] = module.exports;
  vm.runInNewContext(
    ts.transpile(fs.readFileSync(file, 'utf8'), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    {
      ...globals,
      module,
      exports: module.exports,
      require(p) {
        if (p === 'react') return React;
        if (p.endsWith('local-speech'))
          return {
            startLocalSpeech: (o) => {
              speechOptions = o;
              return { abort() {}, setEnabled() {} };
            },
          };
        return load(
          path.resolve(
            p.startsWith('@/') ? root : path.dirname(file),
            p.replace(/^@\//, ''),
          ) + '.ts',
        );
      },
    },
    { filename: file },
  );
  return module.exports;
}
const useLesson = load(
  path.join(root, 'features/lesson/use-lesson.ts'),
).useLesson;
// Named like a component, so the hook rules see a regular hook call.
function LessonHost() {
  return useLesson();
}
function render() {
  let safety = 0;
  do {
    dirty = false;
    cursor = 0;
    model = LessonHost();
    const effects = pending;
    pending = [];
    effects.forEach((f) => f());
    assert(++safety < 40, 'render loop');
  } while (dirty);
  return model;
}
function act(fn) {
  fn(model);
  return render();
}
render();
// Text preferences use the same owner and durable profile settings as the UI scale.
assert.equal(model.settings.textFontSize, 28);
assert.equal(model.settings.textPresentation, 'scroll');
const textSettingsScale = model.settings.interfaceScale;
for (const size of [24, 28, 32, 40]) {
  for (const presentation of ['scroll', 'pages']) {
    act((m) => {
      m.update('textFontSize', size);
      m.update('textPresentation', presentation);
    });
    const saved = JSON.parse(storage.get('reading-steps-v3'));
    assert.equal(saved.settings.textFontSize, size);
    assert.equal(saved.settings.textPresentation, presentation);
    assert.equal(model.settings.interfaceScale, textSettingsScale);
    assert.equal(saved.settings.interfaceScale, textSettingsScale);
  }
}
const { restoreLessonProgress } = load(path.join(root, 'features/lesson/lesson-storage.ts'));
const savedTextSettings = storage.get('reading-steps-v3');
function restoredTextSettings(settings) {
  storage.set('reading-steps-v3', JSON.stringify({ settings, stars: 7, history: [], recentWords: [] }));
  let restored;
  restoreLessonProgress({
    setSettings: (value) => { restored = value; },
    setRecentWords() {}, setStars(value) { assert.equal(value, 7); }, setHistory() {},
    setStorageWarning(message) { assert.fail(message); },
  });
  return restored;
}
for (const size of [24, 28, 32, 40]) {
  for (const presentation of ['scroll', 'pages']) {
    const restored = restoredTextSettings({ textFontSize: size, textPresentation: presentation, interfaceScale: 140 });
    assert.equal(restored.textFontSize, size);
    assert.equal(restored.textPresentation, presentation);
    assert.equal(restored.interfaceScale, 140);
  }
}
// Old saves and imported malformed fields fall back independently; no coercion.
for (const value of [undefined, null, '40', 0, -1, 25, 28.5, 160, true, {}, []]) {
  const restored = restoredTextSettings({ textFontSize: value, textPresentation: 'pages' });
  assert.equal(restored.textFontSize, 28);
  assert.equal(restored.textPresentation, 'pages');
}
for (const value of [undefined, null, 'auto', 'page', 'PAGES', 40, true, {}, []]) {
  const restored = restoredTextSettings({ textFontSize: 32, textPresentation: value });
  assert.equal(restored.textFontSize, 32);
  assert.equal(restored.textPresentation, 'scroll');
}
const oldTextSettings = restoredTextSettings({ interfaceScale: 120 });
assert.equal(oldTextSettings.textFontSize, 28);
assert.equal(oldTextSettings.textPresentation, 'scroll');
assert.equal(oldTextSettings.interfaceScale, 120);
storage.set('reading-steps-v3', savedTextSettings);
function loadControls(name) {
  const componentModule = { exports: {} };
  vm.runInNewContext(ts.transpileModule(
    fs.readFileSync(path.join(root, 'features/lesson', name + '.tsx'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  ).outputText, { module: componentModule, exports: componentModule.exports, require });
  return componentModule.exports.default;
}
const ReadingGuideControls = loadControls('ReadingGuideControls');
const TextDisplayControls = loadControls('TextDisplayControls');
const { renderToStaticMarkup } = require('react-dom/server');
const guideMarkup = renderToStaticMarkup(TextDisplayControls({ model }));
assert.match(guideMarkup, /Размер текста/);
assert.match(guideMarkup, /Длинный текст/);
assert.match(guideMarkup, /Прокрутка/);
assert.match(guideMarkup, /Страницы/);
const shortGuideMarkup = renderToStaticMarkup(ReadingGuideControls({ model, wordOnly: true }));
assert.doesNotMatch(shortGuideMarkup, /Размер текста|Длинный текст|Прокрутка|Страницы/);
function guideSelects(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(guideSelects);
  return [...(node.type === 'select' ? [node] : []), ...guideSelects(node.props?.children)];
}
const guideFields = guideSelects(TextDisplayControls({ model }));
act(() => guideFields[0].props.onChange({ target: { value: '32' } }));
act(() => guideFields[1].props.onChange({ target: { value: 'pages' } }));
const guideSaved = JSON.parse(storage.get('reading-steps-v3')).settings;
assert.equal(guideSaved.textFontSize, 32);
assert.equal(guideSaved.textPresentation, 'pages');
assert.equal(guideSaved.interfaceScale, textSettingsScale);
console.log('PASS text settings: defaults, real update persistence, validation and independent UI scale');
// Start with a known set where every illustration has a valid alternative.
act((m) => m.update('unit', 1));
act((m) => {
  m.setLessonActive(true);
  m.navigate('pictures', 'type');
});
// Free synonyms really complete a card and award exactly once.
const { synonyms } = load(path.join(root, 'lib/session.ts'));
assert(synonyms[model.target]?.length);
act((m) => m.setAnswer(synonyms[m.target][0]));
const before = model.stars;
act((m) => m.submit());
assert.equal(model.feedback.kind, 'success');
assert.equal(model.stars, before + 1);
act((m) => m.submit());
assert.equal(model.stars, before + 1);
act((m) => m.update('pictureMode', 'letters'));
act((m) => m.next());
for (let n = 1; n <= 4; n++) {
  act((m) => m.setAnswer('ЫЫЫЫ'));
  act((m) => m.submit());
  assert.equal(model.mistakes, n);
  assert.notEqual(model.feedback.kind, 'success');
  assert.equal(model.hint, n >= 4);
  if (n === 1) {
    assert(!model.typo);
    assert(!model.feedback.text.includes(model.target));
    assert(!model.scene);
  }
}
act((m) => m.setAnswer(m.target));
act((m) => m.submit());
assert.equal(model.feedback.kind, 'success');
// In free input the first unrelated answer does not reveal the word or switch images.
act((m) => {
  m.update('pictureMode', 'free');
  m.next();
});
act((m) => m.setAnswer('ЫЫЫЫЫЫ'));
act((m) => m.submit());
assert.equal(model.mistakes, 1);
assert(!model.hint);
assert(!model.scene);
assert(!model.feedback.text.includes(model.target));
act((m) => m.submit());
assert(model.hint);
assert(model.scene);
// One-letter mistakes get immediate letter-level help in BOTH picture modes.
for (const pictureMode of ['free', 'letters']) {
  act((m) => {
    m.update('pictureMode', pictureMode);
    m.navigate('pictures', 'type');
  });
  const misspelled = 'Щ' + model.target.slice(1);
  act((m) => m.setAnswer(misspelled));
  act((m) => m.submit());
  assert(model.typo);
  assert.equal(model.typo.kind, 'replace');
  assert.equal(model.mistakes, 0);
  assert(!model.hint);
  assert.match(model.feedback.text, /Почти/);
}
// New word lessons prefer unseen words within the chosen topic.
act((m) => m.update('unit', 12));
const seen = new Set();
for (let i = 0; i < 10; i++) {
  act((m) => m.navigate('words', 'read'));
  assert(!seen.has(model.target));
  seen.add(model.target);
  act((m) => m.next(true));
}
assert(JSON.parse(storage.get('reading-steps-v3')).recentWords.length >= 10);
act((m) => m.update('wordMode', 'parts'));
const { wordParts } = load(path.join(root, 'content/word-bank.ts'));
for (let i = 0; wordParts(model.target).length < 2 && i < 30; i++)
  act((m) => m.navigate('words', 'read'));
assert(model.showParts);
const wordStars = model.stars;
act((m) => m.success('adult'));
assert.equal(model.stars, wordStars);
assert(model.wholeAgain);
assert(!model.showParts);
assert.match(model.feedback.text, /целиком/);
act((m) => m.success('adult'));
assert.equal(model.stars, wordStars + 1);
// Count rests, repeated quick dismissals and snooze.
act((m) => {
  m.update('length', 8);
  m.update('breakEvery', 3);
});
for (let i = 0; i < 3; i++) act((m) => m.next(true));
assert(model.rest);
act((m) => {
  m.schedule.returned(true);
  m.setRest(false);
});
act((m) => m.schedule.returned(true));
assert.equal(model.schedule.skips, 2);
act((m) => m.schedule.snooze(5));
assert(!model.schedule.shouldRest(3, 8));
now += 300001;
assert(model.schedule.shouldRest(3, 8));
// Time includes active lesson only, not menus or rest.
act((m) => {
  m.update('breakMinutes', 3);
  m.update('breakEvery', 0);
  m.setLessonActive(true);
});
function seconds(n, engaged = false) {
  for (let i = 0; i < n; i++) {
    now += 1000;
    if (engaged && i % 20 === 0) model.schedule.touch();
    [...intervals.values()].forEach((f) => f());
    render();
  }
}
seconds(600);
assert(!model.schedule.due, 'Idle open tab must not start rest timer');
seconds(90, true);
assert(!model.schedule.due);
act((m) => m.setLessonActive(false));
seconds(240);
assert(!model.schedule.due);
act((m) => m.setLessonActive(true));
seconds(90, true);
assert(model.schedule.due);
assert(model.schedule.shouldRest(1, 8));
assert(!model.schedule.shouldRest(8, 8));

// Hiding and reopening the tab must not open the rest dialog.
act((m) => {
  m.setRest(false);
  m.setPaused(false);
});
globals.document.hidden = true;
act(() => events.get('visibilitychange')());
assert(!model.paused);
assert(!model.rest);
globals.document.hidden = false;
act(() => events.get('visibilitychange')());
assert(!model.paused);
assert(!model.rest);

// The alphabet accepts a letter name; sound mode explains rather than accepting it.
act((m) => {
  m.update('breakMinutes', 0);
  m.update('breakEvery', 0);
  m.update('unit', 0);
  m.update('letterMode', 'alphabet');
  m.navigate('letters', 'read');
});
for (let i = 0; model.target !== 'М' && i < 4; i++) act((m) => m.next(true));
assert.equal(model.target, 'М');
act((m) => {
  m.update('micConsent', true);
  m.setLessonMic(true);
});
act(() => speechOptions.onReady());
const letterStars = model.stars;
act(() => speechOptions.onResult({ text: 'эм', result: [{ conf: 1 }] }));
assert.equal(model.stars, letterStars + 1);
act((m) => {
  m.update('letterMode', 'sounds');
  m.navigate('letters', 'read');
});
for (let i = 0; model.target !== 'М' && i < 4; i++) act((m) => m.next(true));
assert.equal(model.target, 'М');
act((m) => m.setLessonMic(true));
act(() => speechOptions.onReady());
const soundStars = model.stars;
act(() => speechOptions.onResult({ text: 'эм', result: [{ conf: 1 }] }));
assert.equal(model.stars, soundStars);
assert.match(model.feedback.text, /назвал букву/);
act(() => speechOptions.onResult({ text: 'м', result: [{ conf: 1 }] }));
assert.equal(model.stars, soundStars + 1);
for (const [sign, name] of [['Ь', 'мягкий знак'], ['Ъ', 'твёрдый знак']]) {
  act((m) => {
    m.update('unit', 20);
    m.navigate('letters', 'read', [sign]);
    m.setLessonMic(true);
  });
  assert.equal(model.task, 'Назови знак');
  act(() => speechOptions.onReady());
  const before = model.stars;
  assert(speechOptions.vocabulary.includes(name.toUpperCase()));
  act(() => speechOptions.onPartial(name));
  act(() => speechOptions.onResult({ text: 'знак', result: [{ conf: 1 }] }));
  assert.equal(model.stars, before);
  act(() => speechOptions.onResult({ text: name, result: [{ conf: 1 }, { conf: 1 }] }));
  assert.equal(model.stars, before + 1);
  act((m) => m.setLessonMic(false));
}
console.log('PASS signs require the complete name in sound mode');
const visionStars = model.stars;
for (const mode of ['protan', 'deutan', 'tritan', 'mono', 'off']) {
  act((m) => m.update('colorVision', mode));
  assert.equal(model.settings.colorVision, mode);
  assert.equal(
    JSON.parse(storage.get('reading-steps-v3')).settings.colorVision,
    mode,
  );
  assert.equal(model.stars, visionStars);
}

console.log(
  'PASS practice flow: synonyms, progressive letter help, fresh words, parts→whole, stars, timed rests, pause and snooze',
);

act((m) => m.update('letterCase', 'lower'));
assert.equal(model.settings.letterCase, 'lower');
assert.equal(
  JSON.parse(storage.get('reading-steps-v3')).settings.letterCase,
  'lower',
);
act((m) => m.update('unit', 0));
act((m) => m.navigate('words', 'read'));
assert.equal(model.target, 'МАМА');
act((m) => m.navigate('syllables', 'read'));
assert.equal(model.settings.unit, 0);
assert(['АМ', 'УМ', 'МА', 'МУ'].includes(model.target));

act((m) => {
  m.update('unit', 2);
  m.update('wordMode', 'whole');
  m.navigate('words', 'read');
});
for (let i = 0; model.target !== 'МУХА' && i < 25; i++)
  act((m) => m.next(true));
assert.equal(model.target, 'МУХА');
act((m) => {
  m.update('micConsent', true);
  m.setLessonMic(true);
});
act(() => speechOptions.onReady());
const guideStars = model.stars;
act((m) => m.selectReadingPart(2, 'ХА'));
act(() => speechOptions.onResult({ text: 'ха', result: [{ conf: 0.95 }] }));
assert.equal(model.readingPart, null);
assert.equal(model.stars, guideStars);
assert.notEqual(model.feedback.kind, 'success');
act(() => speechOptions.onResult({ text: 'муха', result: [{ conf: 0.95 }] }));
assert.equal(model.stars, guideStars + 1);
act((m) => {
  m.update('readingHighlight', false);
  m.update('readingFocus', 'syllable');
});
assert.equal(
  JSON.parse(storage.get('reading-steps-v3')).settings.readingHighlight,
  false,
);

// Catching must preserve the section/mode in history and award one star.
act((m) => {
  m.update('breakEvery', 0);
  m.navigate('syllables', 'fly');
});
const caught = model.flyCards[0];
const catchStars = model.stars;
act((m) => m.setAnswer(caught.text));
act((m) => m.submit());
assert.equal(model.stars, catchStars + 1);
assert.equal(model.history.at(-1).stage, 'syllables');
assert.equal(model.history.at(-1).mode, 'fly');
assert.equal(model.history.at(-1).via, 'catch');
assert.equal(model.flyCards.find((c) => c.id === caught.id).caught, true);
act((m) => m.submit());
assert.equal(model.stars, catchStars + 1);
console.log('PASS catch integration: card, award, history and repeated submit');

const { refillLane } = load(path.join(root, 'features/lesson/lesson-catch-actions.ts'));
for (const size of [1, 2, 3, 4, 26, 33, 104]) {
  const deck = Array.from({ length: size }, (_, i) => String(i));
  const lanes = Math.min(3, Math.max(1, size - 1));
  let board = deck.slice(0, lanes).map((text, position) => ({
    id: position, position, text, caught: false,
  }));
  const dealt = board.map(card => card.text);
  for (let id = lanes; id < size * 3; id++) {
    const lane = (id * 7 + Math.floor(id / 3)) % lanes;
    const previous = board[lane];
    board = refillLane(board, previous, id, deck);
    assert.equal(new Set(board.map(card => card.text)).size, lanes);
    if (size > 1) assert.notEqual(board[lane].text, previous.text);
    assert.equal(refillLane(board, previous, id + 1, deck), board, 'stale flight end');
    dealt.push(board[lane].text);
  }
  assert.deepEqual(dealt.slice(0, size), deck);
}
console.log('PASS flying cards: no early repeat, duplicate lane or stale replacement across small and large topics');

// Fast full-word results must finish the visual guide, including a selected first syllable.
act((m) => {
  m.update('unit', 0);
  m.update('wordMode', 'whole');
  m.update('partsThenWhole', false);
  m.navigate('words', 'read');
  m.setLessonMic(true);
});
act(() => speechOptions.onReady());
act((m) => m.selectReadingPart(0, 'МА'));
const fastStars = model.stars;
act(() => speechOptions.onPartial('мама'));
assert.equal(model.stars, fastStars, 'partial never awards');
act(() => speechOptions.onResult({ text: 'мама', result: [{ conf: 0.95 }] }));
assert.equal(model.feedback.kind, 'success');
assert.equal(model.speechProgress, 4);
assert.equal(model.readingPart, null);
assert.equal(
  model.lessonLength,
  1,
  'one available word is one exercise, not five repeats',
);
act((m) => m.next());
assert(model.done);
act((m) => m.continueLesson());
assert(model.settings.unit > 0);
assert(model.pool.some((w) => w !== 'МАМА'));
// Explicit two-pass setting, including fast input, awards only after the second pass.
act((m) => {
  m.update('unit', 0);
  m.update('partsThenWhole', true);
  m.navigate('words', 'read');
  m.setLessonMic(true);
});
act(() => speechOptions.onReady());
const twoPassStars = model.stars;
act(() => speechOptions.onResult({ text: 'ма', result: [{ conf: 0.95 }] }));
assert.equal(model.speechProgress, 2);
act(() => speechOptions.onResult({ text: 'ма', result: [{ conf: 0.95 }] }));
assert(model.wholeAgain);
assert.equal(model.stars, twoPassStars);
act(() => speechOptions.onResult({ text: 'мама', result: [{ conf: 0.95 }] }));
assert.equal(model.stars, twoPassStars + 1);
act((m) => {
  m.update('autoAdvance', true);
  m.update('autoAdvanceSeconds', 3);
});
assert.equal(
  JSON.parse(storage.get('reading-steps-v3')).settings.autoAdvanceSeconds,
  3,
);
console.log(
  'PASS fast reading: selected start, preview without award, full highlight, two passes, no single-word loop, saved auto advance',
);

act((m) => {
  m.update('partsThenWhole', false);
  m.navigate('words', 'type');
});
const repeatTarget = model.target,
  repeatIndex = model.index,
  repeatCount = model.count,
  repeatStars = model.stars;
act((m) => m.setAnswer('ОШИБКА'));
act((m) => m.repeatExercise());
assert.equal(model.target, repeatTarget);
assert.equal(model.answer, '');
assert.equal(model.count, repeatCount);
act((m) => m.setAnswer(m.target));
act((m) => m.submit());
assert.equal(model.stars, repeatStars + 1);
act((m) => m.repeatExercise());
assert.equal(model.index, repeatIndex);
assert.notEqual(model.feedback.kind, 'success');
act((m) => m.setAnswer(m.target));
act((m) => m.submit());
assert.equal(model.stars, repeatStars + 1, 'replay does not duplicate reward');
assert.equal(model.repeatedSuccess, true, 'repeat feedback must not promise a second star');
console.log(
  'PASS repeat exercise: same material, cleared input, unchanged lesson position, retry after success, single award',
);
// A started microphone follows reading navigation and stops on an explicit stop or non-reading mode.
act(m => { m.navigate('syllables', 'read'); m.setLessonMic(true); });
act(m => m.continueLesson());
assert.equal(model.lessonMic, true, 'next lesson keeps microphone intent');
act(m => m.changeTopic('syllables', 3));
assert.equal(model.lessonMic, true, 'next topic keeps microphone intent');
act(m => m.navigate('words', 'type'));
assert.equal(model.lessonMic, false, 'writing does not keep microphone active');
console.log('PASS microphone intent across lessons and topics');
const material = load(path.join(root, 'features/free-practice/material-ready.ts'));
act(m => { m.navigate('syllables', 'read'); m.setLessonMic(true); });
act(() => speechOptions.onReady());
const pendingMaterial = {};
const beforePendingStars = model.stars;
act(() => material.setMaterialPending(pendingMaterial, true));
act(() => speechOptions.onResult({text:model.target.toLowerCase(), result:[{conf:0.95}]}));
assert.equal(model.stars, beforePendingStars, 'pending material cannot accept a spoken result');
assert.notEqual(model.feedback.kind, 'success');
assert.equal(model.lessonMic, true, 'persistence does not clear microphone intent');
act(() => material.setMaterialPending(pendingMaterial, false));
act(() => speechOptions.onResult({text:model.target.toLowerCase(), result:[{conf:0.95}]}));
assert.equal(model.stars, beforePendingStars + 1, 'stored material resumes ordinary validation');
console.log('PASS microphone results wait for durable material without clearing intent');

act(m => { m.changeTopic('syllables', 4); m.update('speechModel', 'gigaam-ctc-int8'); m.update('micProcessing', false); m.setLessonMic(true); });
act(() => speechOptions.onReady());
assert.equal(speechOptions.speechModel, 'gigaam-ctc-int8');
assert.equal(speechOptions.micProcessing, false);
const experimentalStars = model.stars;
act(() => speechOptions.onPartial(model.target.toLowerCase()));
assert.equal(model.stars, experimentalStars, 'partial hypothesis is not an answer');
act(() => speechOptions.onResult({ text: model.target.slice(0, 1), experimental: true }));
assert.equal(model.stars, experimentalStars, 'a single sound cannot complete a syllable');
act(() => speechOptions.onResult({ text: 'посторонняя фраза', experimental: true }));
assert.equal(model.stars, experimentalStars);
assert.equal(model.speechProgress, 1, 'error preserves confirmed letter');
act(() => speechOptions.onPartial(model.target.slice(1)));
assert.equal(model.speechPreview, model.target.length, 'preview advances before final');
assert.equal(model.stars, experimentalStars);
act(() => speechOptions.onResult({ text: model.target.slice(1), experimental: true }));
assert.equal(model.stars, experimentalStars + 1, 'ordered final fragments complete without fabricated confidence');
act(() => speechOptions.onResult({ text: model.target.toLowerCase(), experimental: true }));
assert.equal(model.stars, experimentalStars + 1, 'duplicate final does not award twice');
console.log('PASS final exact experimental answers accepted; partial and unrelated speech rejected');

act((m) => {
  m.update('unit', 0);
  m.update('length', 3);
  m.navigate('words', 'type');
});
const skipStars = model.stars;
assert.equal(model.target, 'МАМА');
act((m) => m.next(true));
assert(model.done);
assert.equal(model.skippedCount, 1);
act((m) => m.continueLesson());
assert.equal(model.settings.unit, 0, 'a skipped single word cannot unlock a later topic');
assert.equal(model.target, 'МАМА');
assert.equal(model.skippedCount, 0);
assert.equal(model.stars, skipStars);
act((m) => m.setAnswer(m.target));
act((m) => m.submit());
act((m) => m.next());
act((m) => m.continueLesson());
assert(model.settings.unit > 0, 'answering the skipped word enables ordinary continuation');
assert.equal(model.stars, skipStars + 1);

act((m) => m.navigate('letters', 'type'));
const firstSkipped = model.target;
act((m) => m.next(true));
act((m) => m.setAnswer(m.target));
act((m) => m.submit());
act((m) => m.next());
const lastSkipped = model.target;
act((m) => m.next(true));
assert.equal(model.skippedCount, 2);
act((m) => m.continueLesson());
assert.equal(model.lessonLength, 2);
assert.equal(model.target, firstSkipped);
act((m) => m.setAnswer(m.target));
act((m) => m.submit());
act((m) => m.next());
assert.equal(model.target, lastSkipped);
act((m) => m.navigate('words', 'read'));
assert.equal(model.skippedCount, 0);
assert(model.pool.includes(model.target), 'retry deck never leaks into another section');
console.log('PASS skipped cards stay in topic, repeat in order, and clear on navigation');

for (const slot of slots) slot?.cleanup?.();
for (const unreadable of ['{broken', 'null', '[]', '""', '']) {
  slots.length = 0;
  storage.set('reading-steps-v3', unreadable);
  render();
  assert(model.ready && model.storageWarning);
  act((m) => m.update('unit', 2));
  assert.equal(storage.get('reading-steps-v3'), unreadable);
  for (const slot of slots) slot?.cleanup?.();
}
console.log('PASS unreadable local progress survives initialization and later settings changes');
