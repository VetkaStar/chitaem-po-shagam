import type { Episode, Task } from '../curriculum/contracts';
import type { PersonalCurriculum, PersonalRun } from './personal';

// A stable permutation per attempt. Re-rendering, audio, reload or showing a hint
// must never move a button under a child's finger. Grade by original ID only.
export function practiceOrder<T>(items: readonly T[], key: string): T[] {
  const result = [...items];
  let seed = 2166136261;
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  for (let i = result.length - 1; i > 0; i--) {
    seed = (seed + 0x6d2b79f5) | 0;
    let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    const j = Math.floor((((v ^ (v >>> 14)) >>> 0) / 4294967296) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function episodeTasks(episode: Episode, c: PersonalCurriculum) {
  return episode.steps.flatMap((step) =>
    step.itemId && c.items[step.itemId] ? [c.items[step.itemId]] : [],
  );
}

export function episodeLetters(episode: Episode, c: PersonalCurriculum) {
  return Array.from(
    new Set(
      episodeTasks(episode, c).flatMap((task) =>
        Array.from(task.requiredLetters),
      ),
    ),
  ).filter((letter) => /^[А-ЯЁ]$/.test(letter));
}

export function nextExample(
  ids: string[],
  c: PersonalCurriculum,
  run: PersonalRun,
) {
  // The legacy transfer level reused the previous level's four stories.
  // Restored sessions may finish one, but new choices use the fresh set.
  const fresh = ids.filter((id) => id.startsWith('ep.p1.H05.story.'));
  if (fresh.length) ids = fresh;
  const unseen = ids.filter((id) => !run.completedEpisodes.includes(id));
  if (!unseen.length)
    return ids[(ids.indexOf(run.cursor.episodeId) + 1) % ids.length];
  const score = (id: string) => {
    const ep = c.episodes[id],
      tasks = episodeTasks(ep, c);
    const wanted = tasks.some((t) =>
      t.interestTags?.some((tag) => run.interests?.includes(tag)),
    );
    const newLetters = run.familiarLetters
      ? episodeLetters(ep, c).filter((l) => !run.familiarLetters!.includes(l))
          .length
      : 0;
    // Prefer a small step in difficulty, then use interests to break ties.
    return newLetters * 2 - Number(wanted);
  };
  return unseen.sort((a, b) => score(a) - score(b))[0];
}

// Only evidence of doing an exercise. Never evidence of independent oral reading.
export function practiceCount(run: PersonalRun, c: PersonalCurriculum): number {
  const node = c.nodes[run.cursor.nodeId];
  return node.episodeIds.filter(
    (id) =>
      run.completedEpisodes.includes(id) &&
      run.practisedEpisodes?.includes(id) &&
      c.episodes[id]?.nodeId === node.id,
  ).length;
}

export function taskHint(task: Task, questionIndex: number) {
  if (task.answer.kind === 'question_set') {
    const q = task.answer.questions[questionIndex];
    if (q?.support) return 'Поищи ответ здесь. «' + q.support + '».';
  }
  if (task.kind === 'compose' && task.partTokens?.length)
    return (
      'Начни с «' +
      task.partTokens[0].text +
      '». Затем добавь остальные части по порядку.'
    );
  if (task.kind === 'boundary')
    return 'Произнеси слово медленно. В каждом слоге есть гласная.';
  return task.hints[0] || 'Сравни с образцом и попробуй ещё раз.';
}
