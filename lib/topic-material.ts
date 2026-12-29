import { levels } from './learning';
// Existing routes use 12 for the whole alphabet. Give the new topic at
// index 12 a separate key so an unfinished route cannot belong to both.
export function topicRouteKey(unit: number) {
  if (unit === levels.length - 1) return '12';
  return unit === 12 ? 'v3-12' : String(unit);
}
/** Exercise targets use the selected topic's cumulative alphabet. Instructions are separate. */
export function fitsTopic(text: string, unit: number) {
  const allowed = new Set(
    levels[Math.max(0, Math.min(unit, levels.length - 1))].letters,
  );
  return Array.from(text.toLocaleUpperCase('ru'))
    .filter((c) => /[А-ЯЁ]/u.test(c))
    .every((c) => allowed.has(c));
}

/** A different task ID can still present the same word. Spread those variants
 * across the session and use new letters before familiar examples. */
export function practiceBatch<
  T extends { id: string; learnerText: string; resultText?: string },
>(
  pool: T[],
  unit: number,
  length: number,
  previousIds: string[],
  random = Math.random,
) {
  const entries = pool.map((item) => ({
    item,
    text: item.learnerText.trim().toLocaleUpperCase('ru'),
    familiar:
      unit > 0 &&
      fitsTopic(item.learnerText + (item.resultText ?? ''), unit - 1),
  }));
  const last = previousIds.map(
    (id) => entries.find((e) => e.item.id === id)?.text,
  );
  const recent = new Set(last);
  const seen = new Map<string, number>();
  const batch: T[] = [];
  let previous = last.at(-1);
  while (entries.length && batch.length < Math.max(1, length)) {
    let best = Infinity;
    const ties: number[] = [];
    for (const [i, entry] of entries.entries()) {
      const score =
        (seen.get(entry.text) ?? 0) * 8 +
        (entry.text === previous ? 4 : 0) +
        (recent.has(entry.text) ? 2 : 0) +
        Number(entry.familiar);
      if (score < best) {
        best = score;
        ties.length = 0;
      }
      if (score === best) ties.push(i);
    }
    const pick = ties[Math.floor(random() * ties.length)];
    const [next] = entries.splice(pick, 1);
    batch.push(next.item);
    previous = next.text;
    seen.set(next.text, (seen.get(next.text) ?? 0) + 1);
  }
  return batch;
}
