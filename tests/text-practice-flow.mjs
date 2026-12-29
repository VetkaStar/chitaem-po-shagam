import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url),
  ts = require('typescript');
const root = path.resolve(' .'.trim());
let slots = [],
  cursor = 0,
  effects = [],
  dirty = false,
  renderFn,
  result;
const React = {
  createContext(value) { return {Provider: 'context', value}; },
  useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot(); },
  useState(v) {
    const i = cursor++;
    if (!(i in slots)) slots[i] = typeof v === 'function' ? v() : v;
    return [
      slots[i],
      (x) => {
        const n = typeof x === 'function' ? x(slots[i]) : x;
        if (!Object.is(n, slots[i])) {
          slots[i] = n;
          dirty = true;
        }
      },
    ];
  },
  useRef(v) {
    const i = cursor++;
    return slots[i] ?? (slots[i] = { current: v });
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
    if (!old || deps.some((v, j) => !Object.is(v, old.deps[j]))) {
      slots[i] = { deps, cleanup: old?.cleanup };
      effects.push(() => {
        old?.cleanup?.();
        slots[i].cleanup = fn();
      });
    }
  },
  useMemo(fn, deps) {
    const ref = React.useRef();
    if (!ref.current || deps.some((v, j) => v !== ref.current.deps[j]))
      ref.current = { deps, value: fn() };
    return ref.current.value;
  },
};
React.useLayoutEffect = React.useEffect.bind(React);
const storage = new Map();
let uiSpeech = { progress: 0, level: 0, status: 'listening' };
let speechCallbacks,
  aborts = 0,
  completes = 0,
  rests = 0,
  uiMic;
function load(file) {
  const module = { exports: {} };
  vm.runInNewContext(
    ts.transpile(fs.readFileSync(path.join(root, file), 'utf8'), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    }),
    {
      module,
      exports: module.exports,
      console,
      Date,
      Set,
      Math,
      localStorage: {
        getItem: (k) => storage.get(k),
        setItem: (k, v) => storage.set(k, v),
      },
      document: {
        hidden: false,
        addEventListener() {},
        removeEventListener() {},
      },
      require(p) {
        if (p.includes('use-free-exposure')) return { useFreeExposure: () => ({ready: true, blocker: null}) };
        if (p === 'react') return React;
        if (p === 'react-dom') return { createPortal: value => value };
        if (p === 'react/jsx-runtime')
          return {
            jsx: (type, props) => {
              // This flow test assumes committed exposure; viewport geometry has browser coverage.
              if (type?.name === 'TextReadingViewport') {
                props.onTargetReady(props.targetKey);
                return {type,props:{...props,children:props.lines.map((line,i)=>props.renderLine(i,0,line.length))}};
              }
              return { type, props };
            },
            jsxs: (type, props) => ({ type, props }),
          };
        if (p.endsWith('.css')) return {};
        if (p === 'lucide-react') return {};
        if (p === '@/components/ui/progress') return { Progress: () => null };
        if (p.includes('completion-celebration'))
          return { default: () => null };
        if (p === './use-text-microphone')
          return {
            useTextMicrophone: (...args) => {
              uiMic = args;
              return uiSpeech;
            },
          };
        if (p === '@/lib/local-speech')
          return {
            startLocalSpeech: (options) => {
              speechCallbacks = options;
              return {
                abort() {
                  aborts++;
                },
                setEnabled() {},
              };
            },
          };
        const base = p.startsWith('@/')
          ? p.slice(2)
          : path.posix.join(path.posix.dirname(file), p);
        return load(
          base +
            (fs.existsSync(path.join(root, base + '.tsx')) ? '.tsx' : '.ts'),
        );
      },
    },
  );
  return module.exports;
}
function flush() {
  for (let i = 0; i < 25; i++) {
    dirty = false;
    cursor = 0;
    result = renderFn();
    const list = effects;
    effects = [];
    list.forEach((fn) => fn());
    if (!dirty) return result;
  }
  throw Error('render loop');
}
function mount(fn) {
  slots = [];
  effects = [];
  renderFn = fn;
  return flush();
}
const hook = load('features/library/use-text-microphone.ts').useTextMicrophone;
let threshold = 0, accepting = true;
let target = 'Кот спит.',
  key = 'a',
  enabled = true;
mount(() =>
  hook(
    target,
    key,
    enabled,
    '',
    () => completes++,
    () => rests++,
    {speechConfidenceThreshold:threshold},
    () => accepting,
  ),
);
speechCallbacks.onPartial('кот спит');
flush();
assert.equal(completes, 0);
assert.equal(result.progress, 0);
assert.equal(result.previewProgress, 7);
speechCallbacks.onActivity('pause');
flush();
assert.equal(completes, 0);
const final = (text, conf = 0.9) => ({ text, result: [{ word: text, conf }] });
speechCallbacks.onResult({ text: 'кот', experimental: true });
flush();
assert.equal(completes, 0, 'partial final cannot complete a line');
assert.equal(result.progress, 3, 'final fragment confirms prefix without completing line');
speechCallbacks.onResult(final('кот'));
flush();
assert.equal(result.progress, 3);
const stale = speechCallbacks;
enabled = false;
flush();
assert.equal(aborts, 1);
stale.onResult(final('спит'));
flush();
assert.equal(completes, 0);
enabled = true;
flush();
speechCallbacks.onResult(final('спит'));
flush();
assert.equal(completes, 1);
speechCallbacks.onResult(final('кот спит'));
flush();
assert.equal(completes, 1);
key = 'b';
target = 'Мама мыла раму.';
flush();
assert.equal(result.progress, 0);
speechCallbacks.onResult(final('я не хочу'));
flush();
assert.equal(rests, 1);
slots.forEach((s) => s?.cleanup?.());
// Preserve the correctly recognized prefix of a phrase with a wrong ending.
key = 'prefix';
target = 'Аня посадила семечко в горшок.';
enabled = true;
flush();
speechCallbacks.onResult({
  text: 'аня посадила семечко на стол',
  result: [
    { word: 'аня', conf: 0.95 },
    { word: 'посадила', conf: 0.95 },
    { word: 'семечко', conf: 0.95 },
    { word: 'на', conf: 0.95 },
    { word: 'стол', conf: 0.95 },
  ],
});
flush();
assert.equal(result.progress, 18);
assert.equal(result.needsHelp, true);
speechCallbacks.onResult({
  text: 'в горшок',
  result: [
    { word: 'в', conf: 0.95 },
    { word: 'горшок', conf: 0.95 },
  ],
});
flush();
assert.equal(result.progress, 25);
console.log(
  'PASS recognized prefix survives incorrect ending; continuation completes without rereading',
);
key = 'experimental-syllables';
target = 'Мама мыла раму.';
flush();
const beforeParts = completes;
speechCallbacks.onPartial('ма'); flush();
assert.equal(result.previewProgress, 2);
assert.equal(result.progress, 0);
speechCallbacks.onResult({text:'ма', experimental:true}); flush();
assert.equal(result.progress, 2);
speechCallbacks.onPartial('ма'); flush();
assert.equal(result.previewProgress, 4);
assert.equal(result.progress, 2);
speechCallbacks.onResult({text:'ошибка', experimental:true}); flush();
assert.equal(result.progress, 2);
assert.equal(result.previewProgress, 0);
speechCallbacks.onResult({text:'ма', experimental:true}); flush();
assert.equal(result.progress, 4);
speechCallbacks.onResult({text:'мыла лишнее', experimental:true}); flush();
assert.equal(result.progress, 4);
speechCallbacks.onResult({text:'мы', experimental:true}); flush();
assert.equal(result.progress, 6);
speechCallbacks.onResult({text:'ла ра', experimental:true}); flush();
assert.equal(result.progress, 10);
assert.equal(completes, beforeParts);
speechCallbacks.onResult({text:'му', experimental:true}); flush();
assert.equal(completes, beforeParts + 1);
console.log('PASS experimental syllables: live preview, repeated parts, errors and final completion');
key = 'experimental-full';
target = 'Кот спит.';
flush();
const previousComplete = completes;
threshold=70;flush();
speechCallbacks.onResult({text:'Кот спит',experimental:true,model:'gigaam-ctc-int8',confidenceScore:0.6});flush();
assert.equal(completes,previousComplete);
assert.equal(result.progress,0);
speechCallbacks.onResult({text:'кот',experimental:true,model:'gigaam-ctc-int8',confidenceScore:0.9});flush();
assert.equal(result.progress,3);
speechCallbacks.onResult({text:'спит',experimental:true,model:'gigaam-ctc-int8',confidenceScore:0.2});flush();
assert.equal(result.progress,3);
assert.equal(completes,previousComplete);
threshold=0;key='threshold-reset';flush();
speechCallbacks.onResult({text:'',experimental:true});flush();
assert.equal(result.progress,0);
assert.equal(result.needsHelp,true);
const emptyStatus=result.status;
assert(!emptyStatus.includes('сохранено'));
speechCallbacks.onActivity('pause');flush();
assert.equal(result.status,emptyStatus,'pause does not erase verification feedback');
assert.equal(completes,previousComplete);

speechCallbacks.onPartial('кот спит');
flush();
assert.equal(completes, previousComplete);
speechCallbacks.onResult({ text: 'кот спит лишнее', experimental: true });
flush();
assert.equal(completes, previousComplete);
speechCallbacks.onResult({ text: 'Кот спит!', experimental: true });
flush();
assert.equal(completes, previousComplete + 1);
assert.equal(result.progress, 7);
// A durable gate can change while the same microphone generation is running.
key = 'durable-gate'; enabled = true; accepting = false; flush();
const gateCompletes = completes, gateAborts = aborts;
speechCallbacks.onPartial('кот спит');
speechCallbacks.onResult(final('кот спит'));
speechCallbacks.onResult({text:'кот спит',experimental:true}); flush();
assert.equal(result.progress,0); assert.equal(result.previewProgress,0);
assert.equal(completes,gateCompletes);
accepting = true; flush(); speechCallbacks.onResult(final('кот')); flush();
assert.equal(result.progress,3);
accepting = false; flush(); speechCallbacks.onResult(final('спит')); flush();
assert.equal(result.progress,3); assert.equal(completes,gateCompletes);
accepting = true; flush(); speechCallbacks.onResult(final('спит')); flush();
assert.equal(completes,gateCompletes+1);
assert.equal(aborts,gateAborts,'a feedback-only save gate must not restart capture');
console.log('PASS pending gate blocks partial/final/experimental progress; prefix and microphone generation survive');
const Exercise = load('features/library/TextExercise.tsx').default;
const item = {
  id: 'test',
  title: 'Кот',
  lines: ['Кот спит.', 'Мама мыла раму.'],
  question: 'Что делает кот?',
  options: ['Спит', 'Ест'],
  answer: 'Спит',
  hint: 'Посмотри на строку.',
};
const awards = [];
const model = {
  stop() {},
  update() {},
  awardReadingText(...args) {
    awards.push(args);
  },
  settings: { motion: false, sound: false, micConsent: true, micDevice: '' },
  setPaused() {},
};
function nodes(n) {
  if (!n) return [];
  if (Array.isArray(n)) return n.flatMap((x) => nodes(x));
  if (typeof n !== 'object') return [];
  return [n, ...nodes(n.props?.children ?? null)];
}
function text(n) {
  if (n == null) return '';
  if (Array.isArray(n)) return n.map(text).join('');
  if (typeof n !== 'object') return String(n);
  return text(n.props?.children);
}
function click(label) {
  const b = nodes(result).find(
    (n) => n.type === 'button' && text(n).trim() === label,
  );
  assert(b, 'button ' + label);
  b.props.onClick();
  flush();
}
mount(() => Exercise({ item, model, onBack() {} }));
assert(!text(result).includes(item.question));
let checkbox = nodes(result).find(
  (n) => n.type === 'input' && n.props.type === 'checkbox',
);
checkbox.props.onChange({ target: { checked: true } });
flush();
click('Начать чтение с микрофоном');
assert(uiMic[2]);
uiMic[4]();
flush();
click('Следующая строка →');
assert(uiMic[2]);
assert(!text(result).includes(item.question));
const beforeRepeatKey = uiMic[1];
click('Повторить задание');
assert.equal(uiMic[0], item.lines[0], 'repeat must restart the entire text');
assert.notEqual(uiMic[1], beforeRepeatKey, 'repeat invalidates previous speech');
assert(uiMic[2], 'repeat preserves the enabled microphone session');
uiMic[4]();
flush();
click('Следующая строка →');
assert.equal(uiMic[0], item.lines[1], 'previously read lines must be read again');
uiMic[4]();
flush();
click('Ответить на вопрос →');
assert(text(result).includes(item.question));
assert(!uiMic[2]);
click('Повторить задание');
assert(!text(result).includes(item.question), 'repeat leaves the follow-up question');
assert.equal(uiMic[0], item.lines[0]);
uiMic[4]();
flush();
click('Следующая строка →');
uiMic[4]();
flush();
click('Ответить на вопрос →');
click('Спит');
assert.equal(awards.length, 1);
click('Отвечаю');
assert(text(result).includes(item.question));
click('Спит');
assert.equal(awards.length, 2);
click('Пишу');
function write(value) {
  const area = nodes(result).find((n) => n.type === 'textarea');
  area.props.onChange({ target: { value } });
  flush();
  click('Проверить · Enter');
}
write('Кот спти');
assert(text(result).includes('поменялись местами'));
assert.equal(awards.length, 2);
write('Кот спит');
click('Следующая строка →');
write('Мама мыла раму');
click('Завершить →');
assert.equal(awards.length, 3);
assert.equal(awards[2][2], 'write');
click('Читаю');
checkbox = nodes(result).find((n) => n.type === 'input');
checkbox.props.onChange({ target: { checked: false } });
flush();
click('Строка прочитана верно');
click('Следующая строка →');
click('Строка прочитана верно');
click('Завершить →');
assert(!text(result).includes(item.question));
assert.equal(awards.length, 3);
assert.equal(JSON.parse(storage.get('reading-text-options-v1')).ask, false);
console.log(
  'PASS text flows: partial vs final, pause/resume, stale callbacks, refusal, all lines before question, independent questions, writing, modes, saved setting, one award',
);

const Library = load('features/library/TextLibrary.tsx').default;
const topicModel = {
  ...model,
  settings: { ...model.settings, unit: 0 },
  update() {},
};
mount(() => Library({ kind: 'sentences', model: topicModel }));
const sessionNode = nodes(result).find(
  (n) => typeof n.type === 'function' && n.type.name === 'TopicTextSession',
);
assert(sessionNode);
mount(() => sessionNode.type(sessionNode.props));
let previousText;
for (let i = 0; i < 6; i++) {
  const exercise = nodes(result).find((n) => n.props?.item && n.props?.onNext);
  assert(exercise);
  assert.notEqual(exercise.props.item.id, previousText);
  previousText = exercise.props.item.id;
  exercise.props.onNext();
  flush();
  assert.equal(topicModel.settings.unit, 0);
}
console.log(
  'PASS topic session: next text stays in topic, cycles without returning to selection or immediate repeat',
);

function currentText() {
  return nodes(result).find((n) => n.props?.item && n.props?.onNext).props;
}
const choices = nodes(currentText().textPicker).filter((n) => n.props?.['data-text-id']);
assert(choices.length > 1);
const pickLast = () => {
  choices.at(-1).props.onClick({ currentTarget: { closest() { return null; } } });
  flush();
};
pickLast();
const lastId = currentText().item.id;
currentText().onComplete();
flush();
currentText().onNext();
flush();
assert.equal(currentText().completedTasks, 1, 'the last catalogue item is not the end of a partial round');
assert.equal(currentText().item.id, choices[0].props['data-text-id']);
const unfinished = [];
for (let remaining = choices.length - 1; remaining > 0; remaining--) {
  const task = currentText();
  assert.notEqual(task.item.id, lastId);
  assert(!unfinished.includes(task.item.id));
  unfinished.push(task.item.id);
  task.onComplete();
  flush();
  currentText().onNext();
  flush();
}
assert.equal(currentText().completedTasks, choices.length, 'finishing a round keeps its progress');
assert.equal(currentText().seriesEnd,true);
assert.equal(currentText().allFinished,true);
currentText().onRepeatSeries();
flush();
assert.equal(currentText().completedTasks,0,'only explicit replay begins the round again');
const roundAwards = { current: new Set() };
const priorAwards = awards.length;
for (let visit = 0; visit < 2; visit++) {
  mount(() => Exercise({ item, model, roundAwards, onBack() {} }));
  click('Отвечаю');
  click('Спит');
  assert(!text(result).includes('Пропустить →'));
}
assert.equal(awards.length, priorAwards + 1, 'reselecting a text does not duplicate its star');
click('Читаю');
console.log('PASS manual text selection preserves the round and awards each completed mode once');

mount(() => Exercise({ item, model, onBack() {} }));
click('Строка 2');
click('Строка прочитана верно');
// The next action must return to unread first line, not complete the whole text.
const continueButton = nodes(result).find(
  (n) =>
    n.type === 'button' &&
    n.props.className?.split(/\s+/).includes('primary') &&
    !text(n).includes('микрофоном'),
);
assert(continueButton, 'A primary continuation action must remain available');
assert.equal(text(continueButton).trim(), 'Следующая строка →', 'do not promise to finish with unread lines');
continueButton.props.onClick();
flush();
assert(text(result).includes('Строка 1 из 2'));
const guideNode = nodes(result).find(
  (n) => n.props?.onSelect && n.props?.text === 'Кот спит.',
);
guideNode.props.onSelect(4, 'спит');
flush();
uiMic[4]();
flush();
assert(!text(result).includes('Строка прочитана!'));
assert.equal(uiMic[0], 'Кот спит.');
console.log(
  'PASS guided selection: reading last line or suffix cannot skip unread prefix',
);

const recoveryItem = { ...item, lines: ['Аня поставила горшок поближе к свету.'] };
model.settings.readingFocus = 'syllable';
mount(() => Exercise({ item: recoveryItem, model, onBack() {} }));
click('Читаю');
uiSpeech = { progress: 5, previewProgress: 0, level: 0, status: 'listening', needsHelp: true };
flush();
const recoveryGuide = () => nodes(result).find(n => n.props?.onSelect && n.props?.text === recoveryItem.lines[0]);
assert.equal(recoveryGuide().props.focus, 'syllable');
assert.equal(recoveryGuide().props.progress, 5);
assert(text(result).includes('Продолжи со слога «ста»'), text(result));
const actualGuide = load('features/lesson/ReadingGuide.tsx').default;
const renderedGuide = actualGuide(recoveryGuide().props);
assert.equal(text(nodes(renderedGuide).find(n => n.props?.className === 'guide-current')), 'ста');
model.settings.readingFocus = 'word';
flush();
assert.equal(recoveryGuide().props.focus, 'word');
assert(text(result).includes('Продолжи со слова «поставила»'));
model.settings.readingFocus = 'line';
flush();
assert.equal(recoveryGuide().props.focus, 'line');
assert(text(result).includes('Продолжи строку «Аня поставила'));
console.log('PASS error recovery respects syllable, word and line focus; confirmed syllable prefix retained');
