import { levels } from './learning';
import type { TextKind } from '../content/reading-library';

export function textDestination(kind: TextKind) {
  if (kind === 'sentences')
    return { kind: 'stories' as const, label: 'К рассказам' };
  if (kind === 'stories') return { kind: 'poems' as const, label: 'К стихам' };
  return { kind: undefined, label: 'К тренажёрам' };
}

export const topicNames = levels.map((l, i) =>
  i === 0
    ? 'А, У и М'
    : l.name.startsWith('+ ')
      ? 'Добавляем ' + l.name.slice(2)
      : l.name,
);
export function nextTopic(stage: string, unit: number) {
  if (unit < levels.length - 1) {
    return { stage, unit: unit + 1, label: topicNames[unit + 1] };
  }
  if (stage === 'pictures') return { stage, unit, label: 'Предложения' };
  const order = ['letters', 'syllables', 'words', 'pictures'];
  const next = order[(order.indexOf(stage) + 1) % order.length];
  return {
    stage: next,
    unit: next === 'pictures' ? unit : 0,
    label: (
      {
        letters: 'Буквы',
        syllables: 'Слоги',
        words: 'Слова',
        pictures: 'Картинки',
      } as Record<string, string>
    )[next],
  };
}
