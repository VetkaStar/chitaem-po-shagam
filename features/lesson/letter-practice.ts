import { names, type Settings } from './config';

type LetterMode = Settings['letterMode'];

// A synthesizer often reads an isolated consonant as its name. Give the
// child a familiar word starting with the intended sound instead.
const examples: Record<string, string> = {
  Б: 'Бант', В: 'Волк', Г: 'Гусь', Д: 'Дом', Ж: 'Жук',
  З: 'Зуб', Й: 'Йод', К: 'Кот', Л: 'Лук', М: 'Мама',
  Н: 'Нос', П: 'Папа', Р: 'Рак', С: 'Сок', Т: 'Торт',
  Ф: 'Фонарь', Х: 'Хлеб', Ц: 'Цапля', Ч: 'Чай', Ш: 'Шар', Щ: 'Щука',
  Е: 'Ель', Ё: 'Ёж', Ю: 'Юла', Я: 'Яма',
};

export function expectsName(letter: string, mode: LetterMode) {
  return mode === 'alphabet' || letter === 'Ъ' || letter === 'Ь';
}

export function letterCue(letter: string, mode: LetterMode) {
  const sign = letter === 'Ъ' || letter === 'Ь';
  const name = names[letter] || letter;
  if (expectsName(letter, mode)) {
    return {
      task: sign ? 'Назови знак' : 'Назови букву',
      instruction: sign
        ? 'У этого знака нет своего звука. Скажи, как он называется.'
        : 'Включи микрофон и назови букву. Можно проверить вместе со взрослым.',
      label: 'Послушать название',
      sample: name.toLowerCase(),
      hint: sign ? 'Это ' + name.toLowerCase() + '.' : 'Название буквы — «' + name.toLowerCase() + '».',
    };
  }
  const word = examples[letter];
  const initial = /^[ЕЁЮЯ]$/.test(letter);
  const prompt = initial ? 'Повтори, как звучит первая буква.' : 'Повтори первый звук.';
  return {
    task: initial ? 'Как звучит буква?' : 'Произнеси звук',
    instruction: initial
      ? 'Скажи, как звучит буква в начале слова.'
      : 'Скажи только звук, без названия буквы. Можно ответить взрослому.',
    label: word ? 'Послушать пример' : 'Послушать звук',
    sample: word ? word + '. ' + prompt : letter.toLowerCase(),
    hint: word ? word + '. ' + prompt : 'Протяни звук «' + letter.toLowerCase() + '».',
  };
}
