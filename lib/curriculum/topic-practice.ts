import type { Curriculum, Task } from './types.js';
import { canonicalJson } from './editorial.js';

// These exercises are available in the free trainers only. The official
// assessment pools do not include them. IDs remain stable across reordering.
type Section = 'letters' | 'syllables' | 'words' | 'sentences' | 'stories';
type Example = [
  id: string,
  text: string,
  question: string,
  correct: string,
  ...alternatives: string[],
];

const words: Example[] = [
  ['mama', 'МАМА', 'Какой слог повторяется два раза?', 'МА', 'МУ', 'АМ'],
  ['call', 'АУ', 'Какая буква в конце?', 'У', 'А', 'М'],
  ['moo', 'МУ', 'Какая буква в начале?', 'М', 'У', 'А'],
  ['ear', 'УХО', 'Какая буква посередине?', 'Х', 'У', 'О'],
  ['fly', 'МУХА', 'Какой слог в конце?', 'ХА', 'МА', 'МУ'],
  ['catfish', 'СОМ', 'Какая буква в начале?', 'С', 'О', 'М'],
  ['wasp', 'ОСА', 'Какой слог в конце?', 'СА', 'СО', 'АС'],
  ['pine', 'СОСНА', 'Найди первые две буквы.', 'СО', 'СА', 'ОС'],
  ['moustache', 'УСЫ', 'Какой слог в конце?', 'СЫ', 'УС', 'СУ'],
  ['moon', 'ЛУНА', 'Найди второй слог.', 'НА', 'ЛУ', 'НУ'],
  ['dew', 'РОСА', 'Найди первый слог.', 'РО', 'СА', 'ОР'],
  [
    'poppy',
    'МАК',
    'Поменяй первую букву на Р. Какое слово получится?',
    'РАК',
    'КАР',
    'МАК',
  ],
  [
    'cat',
    'КОТ',
    'Поменяй первую букву на Р. Что получилось?',
    'РОТ',
    'ТОК',
    'КИТ',
  ],
  [
    'fox',
    'ЛИСА',
    'У какого слова такие же первые две буквы?',
    'ЛИСТ',
    'ЛУНА',
    'САНИ',
  ],
  ['paw', 'ЛАПА', 'Какое слово кончается так же?', 'ЛИПА', 'ПИЛА', 'ПАЛКА'],
  [
    'house',
    'ДОМ',
    'Какое слово получится, если заменить Д на С?',
    'СОМ',
    'ДЫМ',
    'МОДА',
  ],
  [
    'belka',
    'БЕЛКА',
    'У какого слова такие же первые две буквы?',
    'БЕЛЫЙ',
    'БАНАН',
    'БУЛКА',
  ],
  [
    'hedgehog',
    'ЁЖ',
    'В каком слове спряталось это слово?',
    'ЁЖИК',
    'УЖ',
    'ЖУК',
  ],
  ['apple', 'ЯБЛОКО', 'Выбери средний слог.', 'БЛО', 'Я', 'КО'],
  ['pike', 'ЩУКА', 'Какой слог в начале?', 'ЩУ', 'ШУ', 'ЧУ'],
  ['entrance', 'ПОДЪЕЗД', 'Какой знак стоит после Д?', 'Ъ', 'Ь', 'Й'],
];
const meaning: Example[] = [
  ['call', 'МАМА! АУ!', 'Кого позвали?', 'МАМА', 'МУ', 'АУ'],
  ['moo', 'МУ! АУ!', 'Какой из этих звуков издаёт корова?', 'МУ', 'АУ', 'АМ'],
  [
    'mum',
    'АУ, МАМА!',
    'Каким словом перекликаются в лесу?',
    'АУ',
    'МАМА',
    'МУ',
  ],
  ['ear', 'У УХА МУХА.', 'Кто жужжит?', 'МУХА', 'МАМА', 'МОХ'],
  ['fly', 'МУХА У МХА.', 'Где муха?', 'У МХА', 'У УХА', 'У МАМЫ'],
  ['fish', 'ОСА И СОМ', 'Кто живёт в реке?', 'СОМ', 'ОСА', 'МУХА'],
  ['wasp', 'ОСА', 'Кто ещё умеет летать?', 'МУХА', 'СОМ', 'МОХ'],
  ['nose', 'НОС', 'Какое слово тоже называет часть тела?', 'УХО', 'СОН', 'ОСА'],
  [
    'pine',
    'СОСНА',
    'Что может расти у корней этого дерева?',
    'МОХ',
    'СОМ',
    'СОН',
  ],
  ['catfish', 'СОМЫ', 'Как назвать одну такую рыбу?', 'СОМ', 'ОСА', 'СОН'],
  ['moon', 'СЛОН УСНУЛ.', 'Кто спит?', 'СЛОН', 'СОМ', 'МАМА'],
  ['cheese', 'СЫР', 'Что это?', 'ЕДА', 'ИГРА', 'ДОМ'],
  ['poppy', 'МАК', 'Что ещё растёт на грядке или клумбе?', 'ЛУК', 'РАК', 'СОК'],
  ['table', 'СТОЛ', 'Что ещё относится к мебели?', 'СТУЛ', 'КОТ', 'ТОРТ'],
  [
    'fox',
    'ЛИСА',
    'Чем она оставит след на снегу?',
    'ЛАПОЙ',
    'КРЫЛОМ',
    'КЛЮВОМ',
  ],
  ['saw', 'ПИЛА', 'Что можно распилить?', 'ЛИПУ', 'СОН', 'СОК'],
  ['boat', 'ЛОДКА', 'Что поможет грести?', 'ВЕСЛО', 'ЛАМПА', 'ПИЛА'],
  ['fish2', 'РЫБА', 'Где она живёт?', 'В РЕКЕ', 'В ГНЕЗДЕ', 'В НОРЕ'],
  [
    'winter',
    'СНЕГ',
    'Во что он превратится в тепле?',
    'В ВОДУ',
    'В ЛИСТ',
    'В МЕЛ',
  ],
  [
    'umbrella',
    'ЗОНТ',
    'Когда он пригодится?',
    'В ДОЖДЬ',
    'ВО СНЕ',
    'В БАССЕЙНЕ',
  ],
  ['fruit', 'ЯБЛОКО', 'Где оно выросло?', 'НА ЯБЛОНЕ', 'НА ДУБЕ', 'НА СОСНЕ'],
  ['time', 'ЧАСЫ', 'Что они показывают?', 'ВРЕМЯ', 'РОСТ', 'ВЕС'],
  [
    'flower',
    'ЦВЕТОК',
    'Куда поставить срезанный цветок?',
    'В ВАЗУ',
    'В ПЕНАЛ',
    'В ШКАФ',
  ],
  ['screen', 'ЭКРАН', 'Что на нём можно увидеть?', 'КАРТИНКУ', 'ЗАПАХ', 'ВКУС'],
];
const sentences: Example[] = [
  ['call', 'Мама! Ау!', 'Кого зовут?', 'Мама', 'Ау', 'Му'],
  ['moo', 'Му! Му!', 'Что повторили дважды?', 'Му', 'Ау', 'Ма'],
  ['fly', 'Муха! Ох!', 'Кого заметили?', 'Муха', 'Мама', 'Мох'],
  ['wasp', 'У мха оса.', 'Кто у мха?', 'Оса', 'Муха', 'Мама'],
  ['pine', 'У сосны мох.', 'Что растёт у сосны?', 'Мох', 'Сосна', 'Оса'],
  ['catfish', 'У сома усы.', 'Что есть у сома?', 'Усы', 'Осы', 'Сон'],
  ['mum', 'Мама мыла раму.', 'Что делала мама?', 'Мыла', 'Мама', 'Раму'],
  ['cat', 'Кот у окна.', 'Где кот?', 'У окна', 'У сосны', 'У стола'],
  ['fox', 'У Лины сани.', 'Что есть у Лины?', 'Сани', 'Сок', 'Сыр'],
  ['dad', 'Папа пилит.', 'Кто пилит?', 'Папа', 'Мама', 'Сын'],
  ['sled', 'У Димы сани.', 'У кого сани?', 'У Димы', 'У Нины', 'У Тимы'],
  ['flight', 'Самолёт летит.', 'Что летит?', 'Самолёт', 'Рыба', 'Лодка'],
  ['tree', 'На ёлке шишки.', 'Что на ёлке?', 'Шишки', 'Книги', 'Сливы'],
  ['games', 'Ваня нашёл мяч.', 'Что нашёл Ваня?', 'Мяч', 'Ключ', 'Часы'],
];
const spans: [Section, string, string, string, string][] = [
  ['sentences', 'mom', 'Ау, мама!', 'Кого зовут? Выдели слово.', 'мама'],
  ['sentences', 'moo', 'Ау! Му!', 'Найди, как мычит корова.', 'Му'],
  ['sentences', 'fly', 'Ах, муха!', 'Кого увидели?', 'муха'],
  ['sentences', 'fish', 'У сома усы.', 'Что есть у сома?', 'усы'],
  ['sentences', 'moon', 'Луна мала.', 'Что назвали маленьким?', 'Луна'],
  ['sentences', 'dad', 'Папа пилит.', 'Выдели действие.', 'пилит'],
  ['stories', 'call', 'Мама! Ау!', 'Кого позвали?', 'Мама'],
  ['stories', 'echo', 'Ау! Мама!', 'Что крикнули сначала?', 'Ау'],
  ['stories', 'fly', 'Муха у мха. Ах!', 'Кто у мха?', 'Муха'],
  ['stories', 'wasp', 'У мха оса. А у уха муха.', 'Кто у уха?', 'муха'],
  ['stories', 'pine', 'У сосны мох. А у мха оса.', 'Где оса?', 'у мха'],
  ['stories', 'moon', 'Луна мала. Слон уснул.', 'Кто уснул?', 'Слон'],
  [
    'stories',
    'wash',
    'Мама мыла раму. Рама мокра.',
    'Почему рама мокра? Выдели, что делала мама.',
    'мыла',
  ],
  ['stories', 'cat', 'Кот уснул. А у окна оса.', 'Кто у окна?', 'оса'],
  [
    'stories',
    'sled',
    'У Сони сани. Сани у окна.',
    'Выдели место, где стоят сани.',
    'у окна',
  ],
  [
    'stories',
    'lamp',
    'У Иры лампа. Ира спит.',
    'Кто спит? Найди имя во втором предложении.',
    'Ира',
  ],
  [
    'stories',
    'boat',
    'Дима у воды. У Димы лодка.',
    'Что есть у Димы?',
    'лодка',
  ],
  [
    'stories',
    'nut',
    'Белка на ветке. У белки орех.',
    'Что нашла белка?',
    'орех',
  ],
  [
    'stories',
    'rain',
    'Дождь прошёл. Вышло солнце.',
    'Что появилось после дождя?',
    'солнце',
  ],
];
const alphabet = 'АУМОХСНЫЛРКТИПДВБГЕЁЗЖШЯЮЙЧЩЬЦФЭЪ';
const syllables = [
  'МА',
  'МУ',
  'АМ',
  'УМ',
  'МО',
  'ХА',
  'ХУ',
  'СА',
  'СО',
  'НА',
  'НЫ',
  'МЫ',
  'ЛУ',
  'РА',
  'КО',
  'ТА',
  'ЛИ',
  'ПА',
  'ДА',
  'ВО',
  'БА',
  'ГА',
  'ЛЕ',
  'НЁ',
  'ЗО',
  'ЖИ',
  'ШИ',
  'ЛЯ',
  'ЛЮ',
  'АЙ',
  'ЧА',
  'ЩУ',
  'ЦЫ',
  'ФА',
  'ЭХ',
];
const replacements = [
  ['МАМА', 'МАМУ'],
  ['АУ', 'АМ'],
  ['АМ', 'АУ'],
  ['МУ', 'АУ'],
  ['СОМ', 'СОН'],
  ['СОМ', 'СОК'],
  ['СОН', 'СОМ'],
  ['РАМА', 'МАМА'],
  ['ЛУК', 'СУК'],
  ['РОТ', 'КОТ'],
  ['КОТ', 'КИТ'],
  ['ЛУК', 'ЛАК'],
  ['ДОМ', 'ДЫМ'],
  ['БАК', 'МАК'],
  ['КИТ', 'КОТ'],
  ['ТОЧКА', 'ПОЧКА'],
] as const;

export async function makeTopicPractice(
  c: Curriculum,
  hash: (raw: string) => Promise<string>,
) {
  const built: Promise<Task>[] = [];
  const templates = {
    choice: 'task.63a34bfc84f8',
    read_meaning: 'task.fe815cb14a84',
    find_part: 'task.v7.f8131cf710e6',
    transform: 'task.92189648790f',
  };
  function add(
    section: Section,
    slug: string,
    kind: keyof typeof templates,
    text: string,
    prompt: string,
    hint: string,
    explanation: string,
    fields: Record<string, unknown>,
    result = '',
  ) {
    const source = c.items[templates[kind]] as Task & {
      previousContentHash?: string;
    };
    const {
      contentHash: _previous,
      previousContentHash: _old,
      ...base
    } = source;
    const id = ['practice', 'v1', section, kind, slug].join('.');
    const targetWords = [
      ...new Set((text + ' ' + result).toUpperCase().match(/[А-ЯЁ]+/g) ?? []),
    ];
    const content = {
      ...base,
      id,
      kind,
      learnerText: text,
      assistantPrompt: prompt,
      practiceSection: section,
      requiredLetters: [...new Set(targetWords.join('').split(''))]
        .sort()
        .join(''),
      requiredCapabilities: [],
      requiredPatterns: [],
      skillIds: [],
      interestTags: [],
      targetWords,
      exposureKey: id,
      exposureFamily: id,
      hints: [hint, explanation],
      hintLevels: [1, 4],
      feedback: explanation,
      reviewStatus:
        'original-free-practice-v1; independent-specialist-review-not-performed',
      ...fields,
    };
    built.push(
      hash(canonicalJson(content)).then((contentHash) => ({
        ...content,
        contentHash,
      })),
    );
  }
  function choice(
    section: Section,
    [slug, text, question, right, ...rest]: Example,
    reading = false,
  ) {
    const options = [right, ...rest].map((label, index) => ({
      id: 'o' + (index + 1),
      text: label,
    }));
    if (new Set(options.map((o) => o.text)).size !== options.length)
      throw new Error('DUPLICATE_PRACTICE_OPTION');
    add(
      section,
      slug,
      reading ? 'read_meaning' : 'choice',
      text,
      question,
      section === 'letters'
        ? 'Сравни форму букв.'
        : section === 'syllables'
          ? 'Посмотри на первую и последнюю буквы.'
          : 'Перечитай задание и сравни варианты.',
      'Подходит «' + right + '».',
      {
        options,
        answer: { kind: 'choice', correctOptionIds: ['o1'] },
        ...(reading ? { readingTarget: text } : {}),
      },
    );
  }
  Array.from(alphabet).forEach((letter, i) => {
    const others = Array.from(alphabet.slice(0, Math.max(i + 1, 3)))
      .filter((l) => l !== letter)
      .slice(-2);
    choice('letters', [
      'letter' + i,
      letter,
      'Найди маленькую букву.',
      letter.toLowerCase(),
      ...others.map((l) => l.toLowerCase()),
    ]);
  });
  for (const [i, syllable] of syllables.entries()) {
    const unit = Math.max(
      ...Array.from(syllable, (ch) => alphabet.indexOf(ch)),
    );
    const wrong = syllables
      .filter(
        (s) =>
          s !== syllable &&
          Array.from(s).every(
            (ch) => alphabet.indexOf(ch) <= Math.max(unit, 2),
          ),
      )
      .slice(-2);
    choice('syllables', [
      'pair' + i,
      syllable,
      'Найди такой же слог.',
      syllable,
      ...wrong,
    ]);
  }
  for (const item of words) choice('words', item);
  for (const item of meaning) choice('words', item, true);
  for (const item of sentences) choice('sentences', item);
  for (const [section, slug, text, prompt, part] of spans) {
    const start = text.indexOf(part);
    if (start < 0) throw new Error('MISSING_PRACTICE_SPAN');
    add(
      section,
      slug,
      'find_part',
      text,
      prompt,
      'Прочитай ещё раз и найди нужное слово.',
      'Выдели «' + part + '».',
      {
        lines: [text],
        answer: {
          kind: 'spans',
          segments: [{ line: 0, start, end: start + part.length }],
        },
      },
    );
  }
  for (const [index, [from, to]] of replacements.entries()) {
    const parts = Array.from(from);
    const pos = parts.findIndex((ch, i) => ch !== to[i]);
    const prompt =
      'Замени ' +
      (pos + 1) +
      '-ю букву «' +
      from[pos] +
      '» на «' +
      to[pos] +
      '». Что получится?';
    add(
      'words',
      'change' + index,
      'transform',
      from,
      prompt,
      'Остальные буквы оставь на месте.',
      'Получится «' + to + '».',
      {
        operation: {
          kind: 'replace',
          index: pos,
          from: from[pos],
          to: to[pos],
        },
        resultText: to,
        parts,
        partTokens: parts.map((text, i) => ({ text, tokenId: 't' + i })),
        answer: { kind: 'exact', value: to },
      },
      to,
    );
  }
  return Promise.all(built);
}
