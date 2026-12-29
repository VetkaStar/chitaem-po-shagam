import type { EntryState } from './types';
import type { PersonalCurriculum, PersonalRun } from './personal';
import { episodeLetters, practiceOrder } from './practice.js';

export const startLevels = [
  ['letters', 'Первые буквы', 'А · У · М'],
  ['CV', 'Слоги', 'МА · МУ'],
  ['CVC', 'Короткие слова', 'КОТ'],
  ['CV2', 'Два слога', 'ЛУНА'],
  ['LEN3', 'Длинные слова', 'МОЛОКО'],
  ['SUBJECT', 'Предложения', 'Кот спал.'],
  ['LOCATE2', 'Рассказы', 'Где кот?'],
] as const;
export type StartLevel = (typeof startLevels)[number][0];

export const printProbes = {
  word: {
    prompt: 'Найди слово к картинке.',
    text: '',
    options: ['КОТ', 'КИТ', 'ТОК'],
    next: 'phrase',
    easier: 'letters',
  },
  phrase: {
    prompt: 'Кто бежит?',
    text: 'Пёс бежит. Кот спит.',
    options: ['Пёс', 'Кот', 'Лев'],
    next: 'story',
    easier: 'CVC',
  },
  story: {
    prompt: 'Куда укатился мяч?',
    text: 'Даша бросила мяч щенку. Мяч укатился под стол.',
    options: ['Под стол', 'Под стул', 'В дом'],
    next: null,
    easier: 'SUBJECT',
  },
} as const;
export type PrintProbe = keyof typeof printProbes;

export function needsPrintProbe(e: EntryState) {
  return (
    e.config.respondent === 'child' &&
    !e.config.companion &&
    e.observations.length > 0 &&
    (e.observations as Probe[]).every((o) => o.groupId === 'LISTEN') &&
    (e.observations as Probe[]).some((o) => o.meaning === 'correct')
  );
}

export function printAnswer(step: PrintProbe, value: string) {
  const task = printProbes[step];
  if (value !== task.options[0])
    return { printProbe: undefined, startLevel: task.easier };
  return task.next
    ? { printProbe: task.next, startLevel: undefined }
    : { printProbe: undefined, startLevel: 'LOCATE2' };
}

const steps = [
  'CV',
  'VC',
  'CVC',
  'CV2',
  'LEN3',
  'MEDIAL',
  'INITIAL',
  'SUBJECT',
  'SEQ2',
  'LOCATE2',
  'FACTS3',
];
type Probe = {
  groupId: string;
  result: string;
  reading?: { status: string } | null;
  meaning?: string;
};

// A listening probe can guide comprehension practice. It does not show which
// written material the learner can decode. Never promote on a missed question.
export function suggestedStart(e: EntryState): string {
  const { reads, difficulty, startingPoint } = e.config;
  if (reads === 'none' || startingPoint === 'letters') return 'letters';
  const probes = e.observations as Probe[];
  const printed = probes.filter((o) => o.groupId !== 'LISTEN');
  const heard = probes.some(
    (o) => o.groupId === 'LISTEN' && o.meaning === 'correct',
  );
  const declared = String(e.initialGroup);
  const known = printed.filter((o) => o.reading?.status === 'observed');
  const last = known.at(-1);
  const difficultyWithLetters = difficulty === 'letters' || reads === 'letters';
  if (!last) {
    if (difficultyWithLetters || reads === 'unknown') return 'letters';
    const hard = printed.filter((o) =>
      ['assisted', 'observed_difficulty', 'self_difficulty'].includes(o.result),
    );
    if (hard.some((o) => o.groupId === 'CV')) return 'letters';
    if (hard.some((o) => o.groupId === 'SUBJECT')) return 'CV2';
    const gap = (e.gap as { groupId?: string } | null)?.groupId;
    if (
      gap &&
      printed.some((o) => o.groupId === gap) &&
      steps.indexOf(gap) <= steps.indexOf(declared)
    )
      return gap;
    if (!heard && ['LOCATE2', 'FACTS3', 'SEQ2'].includes(declared))
      return 'SUBJECT';
    return declared;
  }
  if (
    difficultyWithLetters &&
    known.every((o) => o.groupId === 'CV' || o.groupId === 'VC')
  )
    return 'CV';
  // Anchor the suggestion to real printed probes. Do not jump from one short
  // sentence straight to a passage, or move backwards after a successful passage.
  const peak = Math.max(...known.map((o) => steps.indexOf(o.groupId)));
  if (
    peak === steps.indexOf('SUBJECT') &&
    (reads === 'letters' || reads === 'syllables' || reads === 'unknown')
  ) {
    // The short entry for young children can jump from КОТ directly to КОТ СПАЛ.
    // That is not evidence that longer unfamiliar words are already comfortable.
    if (
      !known.some((o) =>
        ['CV2', 'LEN3', 'MEDIAL', 'INITIAL'].includes(o.groupId),
      )
    )
      return 'CV2';
    if (!known.some((o) => ['LEN3', 'MEDIAL', 'INITIAL'].includes(o.groupId)))
      return 'LEN3';
  }
  if (last.meaning === 'difficulty') return last.groupId;
  const gap = (e.gap as { groupId?: string } | null)?.groupId;
  if (gap && printed.some((o) => o.groupId === gap)) return gap;
  if (peak >= steps.indexOf('SUBJECT')) return steps[peak];
  if (peak >= 0) return steps[Math.min(peak + 1, steps.indexOf('SUBJECT'))];
  return declared;
}

export function placementEntry(e: EntryState, chosen?: string): EntryState {
  const level = startLevels.some(([id]) => id === chosen)
    ? chosen!
    : suggestedStart(e);
  const group = level === 'letters' ? 'CV' : level;
  const early = level === 'letters' || level === 'CV' || level === 'VC';
  return {
    ...e,
    group,
    gap: null,
    config: {
      ...e.config,
      program: early ? 'method_syllable_first' : e.config.program,
    },
  };
}

export function prepareLetters(
  run: PersonalRun,
  e: EntryState,
  chosen?: string,
) {
  const level = chosen ?? suggestedStart(e);
  if (!['letters', 'CV', 'VC'].includes(level)) return run;
  run.familiarLetters = level === 'letters' ? [] : ['А', 'У', 'М'];
  return run;
}

// A scaffold in the personal practice, never a write to Profile.knownLetters.
export function pendingLetters(
  run: PersonalRun,
  c: PersonalCurriculum,
): string[] {
  const seen = run.familiarLetters;
  if (!seen || run.paused || run.cursor.stepIndex !== 0 || run.episodeComplete)
    return [];
  const ep = c.episodes[run.cursor.episodeId];
  if (!ep) return [];
  const letters = new Set(['А', 'У', 'М', ...episodeLetters(ep, c)]);
  return [...letters].filter((l) => !seen.includes(l));
}

export function letterOptions(run: PersonalRun, letter: string) {
  const choices = new Set([letter]);
  for (const l of [
    ...(run.familiarLetters ?? []).slice(-3).reverse(),
    'А',
    'У',
    'М',
  ]) {
    choices.add(l);
    if (choices.size === 3) break;
  }
  return practiceOrder([...choices], run.entryId + ':letter:' + letter);
}
