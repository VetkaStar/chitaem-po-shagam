import type { ReadingText, TextKind } from '../../content/reading-library';
import { browserStorage } from '../../lib/progress/profile-storage';
import { shuffled } from '../../lib/session';

export type TextMode = 'read' | 'questions' | 'write';
export type TextStep = {
  line: number;
  readLines: number[];
  accepted: boolean;
  question: boolean;
  done: boolean;
};
export type TextRound = {
  mode: TextMode;
  order: string[];
  current: string;
  steps: Record<string, TextStep>;
  awards: string[];
  start: Record<TextMode, number>;
};
const modes: TextMode[] = ['read', 'questions', 'write'];
function isMode(value: unknown): value is TextMode {
  return modes.includes(value as TextMode);
}
export function readOptions() {
  try {
    const saved = JSON.parse(
      browserStorage.getItem('reading-text-options-v1') || '{}',
    );
    return {
      mode: isMode(saved.mode) ? saved.mode : ('read' as const),
      ask: saved.ask === true,
    };
  } catch {
    return { mode: 'read' as const, ask: false };
  }
}
function key(kind: TextKind, unit: number) {
  return 'reading-series-v1:' + kind + ':' + unit;
}
export function saveRound(kind: TextKind, unit: number, round: TextRound) {
  try {
    browserStorage.setItem(key(kind, unit), JSON.stringify(round));
    return true;
  } catch {
    return false;
  }
}

export function wordCount(item: ReadingText) {
  return item.lines.join(' ').match(/[а-яё]+(?:-[а-яё]+)*/giu)?.length ?? 0;
}

// Begin with a passage appropriate to this topic, then build up to a longer
// one. Short review titles stay available from the picker and later rounds.
function blank(
  items: ReadingText[],
  mode: TextMode,
  unit: number,
  previous?: string,
): TextRound {
  const mixed = shuffled(items);
  const target = Math.max(5, unit - 2);
  const tracks: ReadingText[][] = [[], [], [], []];
  for (const item of mixed) {
    const n = wordCount(item);
    if (item.kind !== 'stories') {
      const short = item.kind === 'sentences' ? n < 4 : n < 10;
      tracks[short && unit >= 12 ? 3 : 0].push(item);
    } else {
      tracks[
        n < target ? 3 : n < target * 1.4 ? 0 : n < target * 2.2 ? 1 : 2
      ].push(item);
    }
  }
  const warmup = tracks.slice(0, 3).flatMap((group) => group.splice(0, 1));
  const order = [...warmup, ...tracks.flat()].map((item) => item.id);
  if (order.length > 1 && order[0] === previous)
    [order[0], order[1]] = [order[1], order[0]];
  return {
    mode,
    order,
    current: order[0] || '',
    steps: {},
    awards: [],
    start: { read: 0, questions: 0, write: 0 },
  };
}
export function loadRound(kind: TextKind, unit: number, items: ReadingText[]) {
  const round = blank(items, readOptions().mode, unit);
  try {
    const data = JSON.parse(browserStorage.getItem(key(kind, unit)) || 'null');
    if (!data || !Array.isArray(data.order) || !isMode(data.mode)) return round;
    const saved = data as TextRound;
    const order = saved.order.filter((id) => round.order.includes(id));
    round.order = [...new Set([...order, ...round.order])];
    round.mode = saved.mode;
    round.current = round.order.includes(saved.current)
      ? saved.current
      : round.order[0];
    for (const mode of modes) {
      let count = 0;
      for (const item of items) {
        const id = item.id + ':' + mode;
        const awarded =
          Array.isArray(saved.awards) && saved.awards.includes(id);
        if (awarded) {
          round.awards.push(id);
          count++;
        }
        const step = saved.steps?.[id];
        const valid = (n: number) =>
          Number.isInteger(n) && n >= 0 && n < item.lines.length;
        if (
          !step ||
          !valid(step.line) ||
          !Array.isArray(step.readLines) ||
          step.readLines.length > item.lines.length ||
          !step.readLines.every(valid)
        )
          continue;
        const lines = mode === 'read' ? [...new Set(step.readLines)] : [];
        round.steps[id] = {
          line: step.line,
          readLines: lines,
          question:
            step.question === true && lines.length === item.lines.length,
          accepted:
            step.accepted === true &&
            (mode === 'write' || lines.includes(step.line)),
          done: awarded && step.done === true,
        };
      }
      const offset = saved.start?.[mode];
      if (
        Number.isInteger(offset) &&
        offset >= 0 &&
        offset <= count &&
        offset < items.length
      )
        round.start[mode] = offset;
    }
  } catch {
    /* An unreadable bookmark never prevents opening the library. */
  }
  return round;
}
export function summary(round: TextRound, length: number) {
  const ids = new Set(
    round.order.filter((id) => round.awards.includes(id + ':' + round.mode)),
  );
  const start = round.start[round.mode];
  const total = Math.min(Math.max(1, length || 5), round.order.length - start);
  const completed = Math.max(0, ids.size - start);
  const all = ids.size === round.order.length;
  return {
    ids,
    total,
    completed: Math.min(completed, total),
    end: completed >= total,
    all,
  };
}

export function nextText(round: TextRound, length: number) {
  const { order, current, mode } = round;
  const { ids, all, end } = summary(round, length);
  if (all) return round;
  const index = order.indexOf(current);
  const following = [...order.slice(index + 1), ...order.slice(0, index)];
  const next = following.find((id) => !ids.has(id)) || following[0] || current;
  return {
    ...round,
    current: next,
    start: end ? { ...round.start, [mode]: ids.size } : round.start,
  };
}

export function repeatTexts(
  round: TextRound,
  items: ReadingText[],
  unit: number,
): TextRound {
  const fresh = blank(items, round.mode, unit, round.current);
  const keep = (id: string) => !id.endsWith(':' + round.mode);
  return {
    ...round,
    order: fresh.order,
    current: fresh.current,
    start: { ...round.start, [round.mode]: 0 },
    steps: Object.fromEntries(
      Object.entries(round.steps).filter(([id]) => keep(id)),
    ),
    awards: round.awards.filter(keep),
  };
}
