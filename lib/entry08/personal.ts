import type { EntryState } from './types';
import { nextExample, practiceCount, practiceOrder, taskHint } from './practice.js';
import type {
  Episode,
  Node,
  Task,
  Segment,
  Option,
  Profile,
} from '../curriculum/contracts';
import {
  learningPlan,
  speechIssue as classifySpeechIssue,
} from './vendor/lite-entry.mjs';

export interface PersonalCurriculum {
  items: Record<string, Task>;
  episodes: Record<string, Episode>;
  nodes: Record<string, Node>;
  capabilitySupports?: Record<string, unknown>;
}
export interface PersonalObservation {
  instanceId: string;
  taskId: string;
  nodeId: string;
  visitId: string;
  target: string;
  result: 'correct' | 'incorrect' | 'unassessed' | 'skipped';
  assisted: boolean;
  reading: 'observed' | 'assisted' | 'unassessed' | null;
  verifier: 'asr' | 'companion' | 'deterministic' | 'none';
  meaning?: 'correct' | 'incorrect';
}
export interface PersonalSpeechIssue {
  kind: string;
  code: string;
  message: string;
  retryable: boolean;
  actions: string[];
}
export interface PersonalRun {
  version: '0.8.1';
  /** Supplier demo cursor retained for audit only; never counted as completed learning. */
  legacyPreview?: unknown;
  entryId: string;
  revision: number;
  cursor: {
    programId: string;
    sourceProgramId: string;
    nodeId: string;
    episodeId: string;
    stepIndex: number;
    provisional: true;
  };
  visit: { id: string; number: number; used: number; budget: number };
  completedSteps: string[];
  completedEpisodes: string[];
  /** Local practice only. These examples do not grant any curriculum skill. */
  practisedEpisodes?: string[];
  interests?: string[];
  familiarLetters?: string[];
  letterChoice?: string;
  observations: PersonalObservation[];
  promptedTargets: string[];
  exposedTaskIds: string[];
  active: {
    instanceId: string;
    stepId: string;
    taskId: string | null;
    phase: 'info' | 'read' | 'listen' | 'question' | 'answer' | 'feedback';
    assisted: boolean;
    played: boolean;
    reading: PersonalObservation['reading'];
    readingVerifier?: 'asr' | 'companion';
    questionIndex: number;
    meaningCorrect: boolean;
    result: PersonalObservation['result'] | null;
    retries: number;
    captureId: string | null;
    pendingUnit: boolean;
    hintShown: boolean;
    choiceReading?: boolean;
    retryPhase?: 'read' | 'question' | 'answer';
    orderKey?: string;
    transformed?: boolean;
    speechIssue?: PersonalSpeechIssue | null;
    audio: { id: string; scope: 'instruction' | 'target' | 'option' } | null;
  } | null;
  paused: boolean;
  episodeComplete: boolean;
  serial: number;
  proposedNodeId: string | null;
}
export type PersonalAnswer = {
  instanceId: string;
  kind:
    | 'speech'
    | 'companion'
    | 'choice'
    | 'compose'
    | 'find_part'
    | 'boundary'
    | 'transform'
    | 'skip'
    | 'help'
    | 'info'
    | 'unassessed';
  actor?: 'adult';
  correct?: boolean;
  value?: string;
  optionIds?: string[];
  tokenIds?: string[];
  segments?: Segment[];
  boundaries?: number[];
  isFinal?: boolean;
  confidence?: number;
  error?: string;
  captureId?: string;
};
export interface PersonalView {
  kind: 'info' | 'task' | 'feedback' | 'pause' | 'complete';
  instanceId: string | null;
  title: string;
  instruction: string;
  text: string;
  taskKind: Task['kind'] | null;
  phase: PersonalRun['active'] extends infer A
    ? A extends { phase: infer P }
      ? P
      : never
    : never;
  options: Option[];
  tokens: { tokenId: string; text: string }[];
  lines: string[];
  hint: string | null;
  audioAvailable: boolean;
  canContinue: boolean;
  canReadChoice?: boolean;
  canRequestHint?: boolean;
  result: PersonalObservation['result'] | null;
  assisted: boolean;
  questionIndex: number;
  questionCount: number;
  answerKind: Task['answer']['kind'] | null;
  joiner: string;
  questionId: string | null;
  sourceTaskId: string | null;
  mode: 'read' | 'listen' | 'shared';
  nextTitle?: string | null;
  practiceTitle?: string | null;
  practiceCount?: number;
  canRetry?: boolean;
  retryPrompt?: string;
  supportText?: string;
  finished?: boolean;
  summary?: string;
  illustration?: string;
  explanation?: string;
  retryExample?: boolean;
  nextBlockedReason?: string | null;
  transformText?: string;
  speechIssue?: PersonalSpeechIssue | null;
}

export type EntryForPersonal = {
  id: string;
  visit: { id: string; number: number; used: number; budget: number };
  config: { program: string; interests?: string[] };
  [key: string]: unknown;
};
const clone = <T>(value: T): T => structuredClone(value);
const normalized = (value: string) =>
  value
    .normalize('NFC')
    .replace(/[\u0300\u0301]/g, '')
    .toUpperCase()
    .replace(/[^А-ЯЁ0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const matches = (value: string, expected: string) =>
  normalized(value) === normalized(expected) ||
  (!normalized(expected).includes(' ') &&
    normalized(value).replace(/ /g, '') === normalized(expected));
const sameSet = (a: unknown[], b: unknown[]) =>
  a.length === b.length &&
  new Set(a).size === a.length &&
  new Set(b).size === b.length &&
  a.every((value) => b.includes(value));
const touched = (run: PersonalRun) => {
  run.revision++;
  return run;
};
const source = (run: PersonalRun, c: PersonalCurriculum) => {
  const episode = c.episodes[run.cursor.episodeId];
  if (!episode || episode.nodeId !== run.cursor.nodeId)
    throw new Error('PERSONAL_EPISODE_MISSING');
  const step = episode.steps[run.cursor.stepIndex];
  return {
    episode,
    step,
    task: step?.itemId ? c.items[step.itemId] : undefined,
  };
};
const target = (task: Task) =>
  task.kind === 'transform' && task.answer.kind === 'exact'
    ? task.answer.value
    : task.learnerText;
const questionTask = (task: Task) =>
  task.kind === 'passage' || task.kind === 'read_meaning';
const taskCost = (_task: Task) => 1;
const openQuestion = (run: PersonalRun) => {
  const a = run.active!;
  a.phase = 'question';
  if (run.visit.used >= run.visit.budget) {
    a.pendingUnit = true;
    run.paused = true;
  } else {
    run.visit.used++;
    a.pendingUnit = false;
  }
  return touched(run);
};

/** Pure sidecar. Never modifies the legacy profile or grants curriculum mastery. */
export function startPersonal(
  entry: EntryForPersonal,
  bank: unknown,
  curriculum: PersonalCurriculum,
  profile: Record<string, unknown>,
  reposition = false,
): PersonalRun {
  const saved = (
    profile.personalPath08 as
      | Record<string, Partial<PersonalRun> & Record<string, unknown>>
      | undefined
  )?.[entry.id];
  if (!reposition && saved?.version === '0.8.1' && saved.cursor && saved.visit)
    return clone(saved as PersonalRun);
  const plan = learningPlan(entry, bank, curriculum, reposition ? { ...profile, personalPath08: undefined } : profile);
  // The supplied adapter stored a flat preview cursor. Preserve its authored
  // episode, but replay it as a real lesson: preview frames prove no answers.
  const legacyEpisode =
    typeof saved?.episodeId === 'string'
      ? curriculum.episodes[saved.episodeId]
      : undefined;
  const legacyNode =
    legacyEpisode && typeof saved?.nodeId === 'string'
      ? curriculum.nodes[saved.nodeId]
      : undefined;
  const preserveEpisode =
    !!legacyEpisode &&
    !!legacyNode &&
    legacyEpisode.nodeId === legacyNode.id &&
    legacyNode.episodeIds.includes(legacyEpisode.id);
  const cursor = preserveEpisode
    ? {
        programId: entry.config.program,
        sourceProgramId: legacyNode!.programId,
        nodeId: legacyNode!.id,
        episodeId: legacyEpisode!.id,
        stepIndex: 0,
        provisional: true as const,
      }
    : { ...plan.cursor, provisional: true as const };
  const run: PersonalRun = {
    version: '0.8.1',
    ...(saved && !saved.version ? { legacyPreview: clone(saved) } : {}),
    entryId: entry.id,
    revision: 0,
    cursor,
    // The introduction has its own budget. A first lesson never starts in debt.
    visit: { ...entry.visit, used: 0, id: entry.id + ':personal:v1', number: 1 },
    interests: [...(entry.config.interests ?? [])],
    practisedEpisodes: [],
    completedSteps: [],
    completedEpisodes: [],
    observations: [],
    promptedTargets: [],
    exposedTaskIds: [],
    active: null,
    paused: false,
    episodeComplete: false,
    serial: 0,
    proposedNodeId: null,
  };
  if (reposition && saved?.version === '0.8.1' && saved.visit) {
    // Explicit new starting point, preserving all prior observations and identities.
    const old = clone(saved as PersonalRun);
    Object.assign(run, {
      revision: old.revision, completedSteps: old.completedSteps, completedEpisodes: old.completedEpisodes,
      observations: old.observations, practisedEpisodes: old.practisedEpisodes ?? [],
      exposedTaskIds: old.exposedTaskIds, serial: old.serial,
      ...(old.legacyPreview ? { legacyPreview: old.legacyPreview } : {}),
      visit: { ...run.visit, id: entry.id + ':personal:v' + (old.visit.number + 1), number: old.visit.number + 1 },
    });
  }
  // Entry prompts are carried forward: an echoed answer is never independent evidence.
  const prompts = entry.prompts as { target: string }[] | undefined;
  run.promptedTargets = [
    ...new Set((prompts ?? []).map((p) => normalized(p.target))),
  ];
  return nextPersonal(run, curriculum);
}

function observe(
  run: PersonalRun,
  task: Task,
  result: PersonalObservation['result'],
  verifier: PersonalObservation['verifier'],
  meaning?: PersonalObservation['meaning'],
) {
  const active = run.active!;
  if (run.observations.some((o) => o.instanceId === active.instanceId))
    return run;
  run.observations.push({
    instanceId: active.instanceId,
    taskId: task.id,
    nodeId: run.cursor.nodeId,
    visitId: run.visit.id,
    target: target(task),
    result,
    assisted: active.assisted,
    reading: active.reading,
    verifier,
    ...(meaning ? { meaning } : {}),
  });
  if ((result === 'correct' && task.kind !== 'read' && !active.choiceReading) ||
      (active.transformed && result === 'unassessed')) {
    run.practisedEpisodes = [...new Set([...(run.practisedEpisodes ?? []), run.cursor.episodeId])];
  }
  if (result === 'incorrect' &&
      (active.phase === 'answer' || active.phase === 'question' || active.phase === 'read'))
    active.retryPhase = active.phase;
  active.phase = 'feedback';
  active.result = result;
  active.captureId = null;
  active.audio = null;
  return touched(run);
}
function independentAt(run: PersonalRun, nodeId: string, c: PersonalCurriculum) {
  const node = c.nodes[nodeId];
  const taskIds = new Set((node?.episodeIds ?? []).flatMap(id => c.episodes[id]?.steps.flatMap(step => step.itemId ? [step.itemId] : []) ?? []));
  const good = run.observations.filter(
    (o) =>
      o.nodeId === nodeId &&
      taskIds.has(o.taskId) && !!c.items[o.taskId] &&
      normalized(o.target) === normalized(target(c.items[o.taskId])) &&
      o.result === 'correct' &&
      !o.assisted &&
      ['asr', 'companion'].includes(o.verifier) &&
      o.reading === 'observed',
  );
  return good.some((a) =>
    good.some(
      (b) =>
        a.taskId !== b.taskId &&
        a.visitId !== b.visitId &&
        normalized(a.target) !== normalized(b.target),
    ),
  );
}
function proposed(run: PersonalRun, c: PersonalCurriculum) {
  const enough = independentAt(run, run.cursor.nodeId, c);
  const next = c.nodes[run.cursor.nodeId]?.defaultNext;
  // Teaching progression is provisional; this never writes confirmedSkills or completedNodes.
  return enough && next && c.nodes[next] ? next : null;
}

// Some levels consist only of meaning questions. A correct selection is not a
// reading observation. Offer a separate reading of the same approved material.
function canReadChoice(run: PersonalRun, c: PersonalCurriculum) {
  const { task, episode } = source(run, c);
  const node = c.nodes[run.cursor.nodeId];
  return !!(run.active?.phase === 'feedback' && run.active.result === 'correct' &&
    !run.active.choiceReading && task?.kind === 'choice' && task.allowedModes.includes('read') &&
    c.nodes[node.defaultNext] &&
    episode.steps.every(step => !step.itemId || c.items[step.itemId]?.kind === 'choice'));
}

export function readPersonalChoice(previous: PersonalRun, c: PersonalCurriculum): PersonalRun {
  if (previous.paused || !canReadChoice(previous, c)) return previous;
  const run = clone(previous);
  const a = run.active!;
  // Keep the result of the choice. This reading has its own identity and budget.
  const takeBreak = run.visit.used >= run.visit.budget || a.assisted ||
    run.promptedTargets.includes(normalized(target(c.items[a.taskId!])));
  run.active = {
    ...a, instanceId: `${run.entryId}:personal:${++run.serial}`,
    phase: 'read', choiceReading: true, result: null, reading: null, assisted: false,
    hintShown: false, speechIssue: null, captureId: null, audio: null, pendingUnit: takeBreak,
  };
  if (takeBreak) run.paused = true;
  else run.visit.used++;
  return touched(run);
}

export type PersonalReadiness = Pick<Profile,
  'knownLetters' | 'availableCapabilities' | 'confirmedSkills' | 'skillBasis'> & {
    entry08?: EntryState;
  };

/** A provisional readiness check; never writes confirmed skills or assumes letter/function knowledge. */
export function personalNextReadiness(
  run: PersonalRun, c: PersonalCurriculum, profile?: PersonalReadiness,
  practice = false,
): { available: { nodeId: string; episodeIds: string[] } | null; reason: string | null } {
  const next = c.nodes[run.cursor.nodeId]?.defaultNext;
  const nodeId = practice
    ? run.episodeComplete && practiceCount(run, c) >= 2 && c.nodes[next] ? next : null
    : proposed(run, c);
  if (!nodeId) return { available: null, reason: null };
  if (!profile) return { available: null, reason: 'Не удалось проверить подготовку. Откройте дорожку ещё раз.' };
  const node = c.nodes[nodeId];
  // Guided teaching uses explicit restrictions, as the Entry08 start selector does.
  // Empty formal assessment readiness is not evidence that a letter/function is unavailable.
  const history = profile.entry08?.history as {
    unavailableLetters?: string[]; unavailableCapabilities?: string[];
  } | undefined;
  const unavailableLetters = history?.unavailableLetters ?? [];
  const unavailableCapabilities = history?.unavailableCapabilities ?? [];
  const candidates = node.episodeIds.flatMap((id) => {
    const episode = c.episodes[id];
    if (!episode || episode.nodeId !== nodeId) return [];
    const letters = new Set<string>(), capabilities = new Set<string>();
    let missingTask = false;
    for (const step of episode.steps) {
      if (!step.itemId) {
        for (const letter of (step.visibleText ?? '').toUpperCase().match(/[А-ЯЁ]/g) ?? [])
          if (unavailableLetters.includes(letter)) letters.add(letter);
        continue;
      }
      const task = c.items[step.itemId];
      if (!task) { missingTask = true; continue; }
      if (step.mode === 'listen') continue;
      for (const letter of Array.from(task.requiredLetters))
        if (unavailableLetters.includes(letter)) letters.add(letter);
      for (const capability of task.requiredCapabilities)
        if (unavailableCapabilities.includes(capability)) capabilities.add(capability);
    }
    return [{ id, letters: [...letters], capabilities: [...capabilities], missingTask }];
  });
  const episodeIds = candidates.filter((item) =>
    !item.missingTask && !item.letters.length && !item.capabilities.length).map((item) => item.id);
  if (episodeIds.length)
    return { available: { nodeId, episodeIds }, reason: null };
  const closest = [...candidates].filter((item) => !item.missingTask).sort((a, b) =>
    a.letters.length + a.capabilities.length - b.letters.length - b.capabilities.length)[0];
  const preparation: string[] = [];
  if (closest?.letters.length) preparation.push(`проверить буквы: ${closest.letters.join(', ')}`);
  if (closest?.capabilities.length) preparation.push(`проверить: ${closest.capabilities.map((id) =>
    (c.capabilitySupports?.[id] as { title?: string } | undefined)?.title ?? 'нужный способ чтения').join(', ')}`);
  return { available: null, reason: preparation.length
    ? `Перед следующим шагом нужно ${preparation.join('; ')}. Можно продолжить здесь или открыть тренажёры для подготовки.`
    : 'Следующий шаг пока недоступен. Можно продолжить на этом уровне.' };
}
export function availablePersonalNext(run: PersonalRun, c: PersonalCurriculum, profile?: PersonalReadiness) {
  return personalNextReadiness(run, c, profile).available;
}

/** Opening reserves the first answer; subsequent questions reserve their own units. */
export function nextPersonal(
  previous: PersonalRun,
  c: PersonalCurriculum,
  options: {
    newVisit?: boolean;
    continueEpisode?: boolean;
    acceptProposed?: boolean;
    advancePractice?: boolean;
    repeatEpisode?: boolean;
    profile?: PersonalReadiness;
    visitBudget?: 3 | 5;
  } = {},
): PersonalRun {
  const run = clone(previous);
  if (options.newVisit) {
    if (!run.paused) throw new Error('PERSONAL_NOT_PAUSED');
    run.visit = {
      ...run.visit,
      number: run.visit.number + 1,
      id: `${run.entryId}:personal:v${run.visit.number + 1}`,
      used: 0,
      budget: options.visitBudget ?? run.visit.budget,
    };
    run.paused = false;
    run.promptedTargets = [];
  }
  if (run.paused) return run;
  if (run.active?.pendingUnit) {
    run.active.pendingUnit = false;
    run.visit.used++;
    return touched(run);
  }
  const heardContext = run.active?.played && source(run, c).step?.action === 'listen_context'
    ? run.active.taskId : null;
  if (run.active) {
    if (run.active.phase !== 'feedback') return run;
    run.completedSteps.push(run.active.stepId);
    run.active = null;
    run.cursor.stepIndex++;
  }
  if (run.episodeComplete) {
    const advance = options.acceptProposed || options.advancePractice;
    if (!options.continueEpisode && !options.repeatEpisode && !advance) return run;
    const available = advance
      ? personalNextReadiness(run, c, options.profile, !!options.advancePractice).available
      : null;
    // Recheck current profile at acceptance: a saved offer may be stale.
    if (advance && !available) {
      run.proposedNodeId = null;
      return touched(run);
    }
    const nodeId = available?.nodeId ?? run.cursor.nodeId;
    const node = c.nodes[nodeId];
    if (!node) throw new Error('PERSONAL_NODE_MISSING');
    const episodes = available?.episodeIds ?? node.episodeIds.filter((id) => c.episodes[id]);
    const episodeId = options.repeatEpisode && !advance && episodes.includes(run.cursor.episodeId)
      ? run.cursor.episodeId : nextExample(episodes, c, run);
    if (!episodeId) throw new Error('PERSONAL_EPISODE_MISSING');
    run.cursor = {
      ...run.cursor,
      nodeId,
      sourceProgramId: node.programId,
      episodeId,
      stepIndex: 0,
    };
    run.episodeComplete = false;
    run.proposedNodeId = null;
  }
  const { step, task } = source(run, c);
  if (!step) {
    run.episodeComplete = true;
    run.completedEpisodes = [
      ...new Set([...run.completedEpisodes, run.cursor.episodeId]),
    ];
    run.proposedNodeId = proposed(run, c);
    return touched(run);
  }
  if (step.itemId && !task) throw new Error('PERSONAL_TASK_MISSING');
  // A passage preview and a listening example can reference an item, but
  // neither is a second copy of the scored task that follows it.
  const preview = step.action === 'read_whole' || step.action === 'listen_context';
  const cost = task && !preview ? taskCost(task) : 0;
  if (run.visit.used + cost > run.visit.budget) {
    run.paused = true;
    return touched(run);
  }
  run.visit.used += cost;
  const instanceId = `${run.entryId}:personal:${++run.serial}`;
  const played = !!task && task.id === heardContext;
  const phase = !task || preview
    ? 'info'
    : step.mode === 'listen'
      ? played ? 'question' : 'listen'
      : task.kind === 'read' || questionTask(task)
        ? 'read'
        : task.kind === 'choice'
          ? 'question'
          : 'answer';
  const assisted =
    !!task && run.promptedTargets.includes(normalized(target(task)));
  run.active = {
    instanceId,
    stepId: step.id,
    taskId: task?.id ?? null,
    phase,
    assisted,
    played,
    reading: null,
    questionIndex: 0,
    meaningCorrect: true,
    result: null,
    retries: 0,
    captureId: null,
    pendingUnit: false,
    hintShown: false,
    audio: null,
  };
  if (task) run.exposedTaskIds.push(task.id);
  // Visible chunk scaffolding is help even without audio.
  if (!task && step.chunks?.length) {
    const full = normalized(step.chunks.join(''));
    if (!run.promptedTargets.includes(full)) run.promptedTargets.push(full);
  }
  return touched(run);
}

const INFO_INSTRUCTIONS: Record<string, string> = {
  show_chunks: 'Посмотри на части.',
  model_blend: 'Послушай, как соединяются части.',
  meaning_anchor: 'Послушай, что означает слово.',
  show_whole: 'Посмотри на слово.',
  fade_support: 'Теперь попробуй без подсказки.',
  listen_context: 'Послушай пример. Потом ответь на вопрос.',
  read_whole: 'Познакомься с рассказом. Затем прочитай его самостоятельно.',
  show_letter_contrast: 'Сравни буквы. Чем они отличаются?',
  show_comparison: 'Сравни две записи. Что изменилось?',
  explain_target: 'Посмотри на запись. Дальше будет вопрос.',
  model_phrase: 'Прочитай вместе со взрослым или послушай пример.',
  whole_message: 'Прочитай сообщение целиком.',
  show_whole_to_parts: 'Посмотри, из каких частей состоит слово.',
};
const TASK_INSTRUCTIONS: Partial<Record<Task['kind'], string>> = {
  read: 'Прочитай.',
  compose: 'Собери по порядку.',
  boundary: 'Раздели слово на слоги.',
  passage: 'Прочитай. Потом ответь на вопрос.',
  read_meaning: 'Прочитай. Потом выбери значение.',
};

export function personalView(
  run: PersonalRun,
  c: PersonalCurriculum,
  profile?: PersonalReadiness,
): PersonalView {
  const { step, task, episode } = source(run, c),
    active = run.active;
  const readiness = run.episodeComplete ? personalNextReadiness(run, c, profile) : null;
  const practice = run.episodeComplete && !readiness?.available
    ? personalNextReadiness(run, c, profile, true) : null;
  const wrong = !run.paused && active?.phase === 'feedback' && active.result === 'incorrect';
  const orderKey = (active?.orderKey ?? active?.instanceId ?? '') + ':' +
    (task?.id ?? '') + ':' + (active?.questionIndex ?? 0);
  const question =
    task?.answer.kind === 'question_set'
      ? task.answer.questions[active?.questionIndex ?? 0]
      : null;
  const showOptions =
    !run.paused && (active?.phase === 'question' || active?.phase === 'answer');
  const preview = active?.phase === 'info';
  const listening = !!task && step?.mode === 'listen' && !active?.choiceReading;
  const finished = run.episodeComplete && c.nodes[run.cursor.nodeId]?.defaultNext === 'COMPLETE';
  const done = run.episodeComplete && (!!run.practisedEpisodes?.includes(episode.id) || !!readiness?.available);
  const introduce = preview && ['meaning_anchor','show_whole','model_blend'].includes(step?.action ?? '');
  const isDefinition = introduce && step?.action === 'meaning_anchor';
  const summary = run.episodeComplete
    ? done ? 'Задание выполнено!' : 'Попробуем ещё раз?'
    : undefined;
  const instruction = () => {
    if (run.paused) return 'Сделаем перерыв. Место сохранено.';
    if (finished) return 'Это последний шаг дорожки. Выбери ещё один рассказ или потренируйся в другом разделе.';
    if (!step) {
      const available = readiness?.available ?? practice?.available;
      if (available) return 'Следующий шаг — ' + c.nodes[available.nodeId].title + '.';
      if (readiness?.reason || practice?.reason) return readiness?.reason ?? practice?.reason ?? '';
      return practiceCount(run,c) ? 'Ещё один верный пример — и можно перейти дальше.' :
        'Выполни два разных примера, чтобы перейти к следующему шагу.';
    }
    if (isDefinition) return 'Что значит это слово?';
    if (preview || !task) return INFO_INSTRUCTIONS[step.action] ?? 'Посмотри на пример.';
    if (active?.phase === 'question') return question?.prompt ?? task.assistantPrompt;
    if (active?.choiceReading || (task.kind === 'transform' && active?.phase === 'read')) return 'Прочитай.';
    if (listening) return 'Послушай пример. Потом ответь на вопрос.';
    if (task.kind === 'compose') return task.learnerText.length === 2 ? 'Собери слог из букв.' : 'Собери слово из частей.';
    return TASK_INSTRUCTIONS[task.kind] ?? task.assistantPrompt;
  };
  return {
    kind: run.paused
      ? 'pause'
      : run.episodeComplete
        ? 'complete'
        : active?.phase === 'feedback'
          ? 'feedback'
          : task && !preview
            ? 'task'
            : 'info',
    instanceId: active?.instanceId ?? null,
    // Episode titles include the answer or even a passage intended for listening.
    title: c.nodes[run.cursor.nodeId].title,
    illustration: introduce ? step?.visibleText : undefined,
    explanation: isDefinition ? step?.spokenText : undefined,
    summary, retryExample: run.episodeComplete && !done,
    nextTitle: readiness?.available ? c.nodes[readiness.available.nodeId].title : null,
    practiceTitle: practice?.available ? c.nodes[practice.available.nodeId].title : null,
    practiceCount: run.episodeComplete ? practiceCount(run, c) : undefined,
    finished,
    canRetry: wrong && !!active?.retryPhase,
    retryPrompt: wrong && active.retryPhase === 'question' ? question?.prompt ?? task?.assistantPrompt : undefined,
    supportText: !listening && (wrong || active?.hintShown) ? question?.support : undefined,
    nextBlockedReason: readiness?.reason ?? practice?.reason ?? null,
    instruction: instruction(),
    text: listening || run.paused
      ? ''
      : task
        ? task.kind === 'transform' && active?.phase !== 'read'
          ? task.learnerText
          : target(task)
        : (step?.visibleText ?? ''),
    taskKind: task?.kind ?? null,
    phase: active?.phase ?? 'info',
    options: showOptions
      ? practiceOrder(clone(question?.options ?? task?.options ?? []), orderKey)
      : [],
    tokens:
      task?.kind === 'compose' ? practiceOrder(clone(task.partTokens ?? []), orderKey) : [],
    lines: listening || run.paused
      ? []
      : clone(task?.lines ?? (task ? [task.learnerText] : [])),
    hint: !run.paused && !listening && task && active && (active.hintShown || wrong)
      ? taskHint(task, active.questionIndex) : null,
    speechIssue: clone(active?.speechIssue ?? null),
    audioAvailable: !!(task || step?.spokenText),
    canContinue: preview || active?.phase === 'feedback',
    canReadChoice: canReadChoice(run, c),
    canRequestHint: !listening && !preview && !active?.hintShown && !!task?.hints[0],
    result: active?.result ?? null,
    assisted: active?.assisted ?? false,
    questionIndex: active?.questionIndex ?? 0,
    questionCount:
      task?.answer.kind === 'question_set'
        ? task.answer.questions.length
        : task?.kind === 'read_meaning'
          ? 1
          : 0,
    answerKind: task?.answer.kind ?? null,
    joiner:
      task?.answer.kind === 'ordered_parts' ? (task.answer.joiner ?? '') : '',
    questionId: question?.id ?? null,
    sourceTaskId: task?.id ?? null,
    mode: active?.choiceReading ? 'read' : step?.mode ?? 'read',
    transformText:
      task?.kind === 'transform' && active?.phase === 'read'
        ? target(task)
        : undefined,
  };
}

export function startPersonalCapture(
  previous: PersonalRun,
  captureId: string,
): PersonalRun {
  if (
    !previous.active ||
    !['read', 'question'].includes(previous.active.phase) ||
    previous.paused
  )
    throw new Error('PERSONAL_CAPTURE_UNAVAILABLE');
  const run = cancelPersonalMedia(previous);
  run.active!.captureId = captureId;
  run.active!.speechIssue = null;
  return touched(run);
}
export function cancelPersonalMedia(previous: PersonalRun): PersonalRun {
  const run = clone(previous);
  if (run.active) {
    run.active.audio = null;
    run.active.captureId = null;
  }
  return touched(run);
}
export function pausePersonal(previous: PersonalRun): PersonalRun {
  const run = cancelPersonalMedia(previous);
  run.paused = true;
  return touched(run);
}

/** Re-open just the missed part. Keep the failed observation and a stable button order. */
export function retryPersonal(previous: PersonalRun): PersonalRun {
  const active = previous.active;
  if (previous.paused || active?.phase !== 'feedback' || active.result !== 'incorrect' || !active.retryPhase)
    return previous;
  const run = clone(previous);
  run.active = {
    ...active, instanceId: run.entryId + ':personal:' + ++run.serial,
    orderKey: active.orderKey ?? active.instanceId, phase: active.retryPhase,
    hintShown: true, assisted: true, retries: 0,
    reading: null, result: null, meaningCorrect: true,
    captureId: null, speechIssue: null, audio: null,
  };
  delete run.active.retryPhase;
  delete run.active.readingVerifier;
  return touched(run);
}

function speechFailure(run: PersonalRun, task: Task, code: string) {
  const issue = classifySpeechIssue(code) as PersonalSpeechIssue;
  run.active!.speechIssue = issue;
  if (!issue.retryable) return touched(run);
  run.active!.retries++;
  return run.active!.retries >= 2
    ? observe(run, task, 'unassessed', 'none')
    : touched(run);
}

export function answerPersonal(
  previous: PersonalRun,
  c: PersonalCurriculum,
  answer: PersonalAnswer,
): PersonalRun {
  const active = previous.active;
  if (
    !active ||
    active.instanceId !== answer.instanceId ||
    active.phase === 'feedback' ||
    previous.paused
  )
    return previous;
  const run = clone(previous);
  const a = run.active!,
    { task } = source(run, c);
  if (answer.kind === 'info') {
    if (a.phase !== 'info') throw new Error('PERSONAL_NOT_INFO');
    a.phase = 'feedback';
    return touched(run);
  }
  if (!task) throw new Error('PERSONAL_NOT_TASK');
  if (answer.kind === 'help') {
    a.assisted = true;
    a.hintShown = true;
    a.captureId = null;
    a.audio = null;
    run.promptedTargets.push(normalized(target(task)));
    return touched(run);
  }
  if (answer.kind === 'skip' || answer.kind === 'unassessed') {
    if (a.phase === 'read' && questionTask(task)) {
      a.reading = 'unassessed';
      a.captureId = null;
      return openQuestion(run);
    }
    return observe(
      run,
      task,
      answer.kind === 'skip' ? 'skipped' : 'unassessed',
      'none',
    );
  }
  if (answer.kind === 'companion') {
    if (answer.actor !== 'adult' || typeof answer.correct !== 'boolean' || a.phase !== 'read') return previous;
    a.captureId = null;
    a.audio = null;
    a.readingVerifier = 'companion';
    a.reading = answer.correct ? (a.assisted ? 'assisted' : 'observed') : 'unassessed';
    if (answer.correct && questionTask(task)) return openQuestion(run);
    return observe(run, task, answer.correct ? 'correct' : 'incorrect', 'companion');
  }
  if (answer.kind === 'speech') {
    if (
      !answer.captureId ||
      answer.captureId !== a.captureId ||
      !['read', 'question'].includes(a.phase)
    )
      return previous;
    if (!answer.isFinal && !answer.error) return previous;
    a.captureId = null;
    if (
      answer.error ||
      !answer.value ||
      (Number.isFinite(answer.confidence) && answer.confidence! < 0.8)
    ) {
      return speechFailure(
        run,
        task,
        answer.error ?? (!answer.value ? 'no_speech' : 'low_confidence'),
      );
    }
    if (a.phase === 'question') {
      const q =
        task.answer.kind === 'question_set'
          ? task.answer.questions[a.questionIndex]
          : null;
      const selected = (q?.options ?? task.options).filter(
        (o) => normalized(o.text) === normalized(answer.value!),
      );
      if (selected.length !== 1) {
        return speechFailure(run, task, 'asr_uncertain');
      }
      return answerPersonal(run, c, {
        instanceId: a.instanceId,
        kind: 'choice',
        optionIds: [selected[0].id],
      });
    }
    if (task.answer.kind === 'companion_function')
      return observe(run, task, 'unassessed', 'none');
    if (!matches(answer.value, target(task))) {
      return speechFailure(run, task, 'asr_uncertain');
    }
    a.reading = a.assisted ? 'assisted' : 'observed';
    a.readingVerifier = 'asr';
    if (questionTask(task)) {
      a.retries = 0;
      return openQuestion(run);
    }
    return observe(run, task, 'correct', 'asr');
  }
  let correct = false;
  if (answer.kind === 'choice') {
    if (!['question', 'answer'].includes(a.phase))
      throw new Error('PERSONAL_OPTIONS_HIDDEN');
    const q =
      task.answer.kind === 'question_set'
        ? task.answer.questions[a.questionIndex]
        : null;
    const expected =
      q?.correctOptionIds ??
      (task.answer.kind === 'choice' ? task.answer.correctOptionIds : null);
    if (!expected) throw new Error('PERSONAL_INVALID_ANSWER_KIND');
    const options = q?.options ?? task.options;
    if (
      !answer.optionIds?.length ||
      answer.optionIds.some((id) => !options.some((o) => o.id === id))
    )
      throw new Error('PERSONAL_UNKNOWN_OPTION');
    correct = sameSet(answer.optionIds, expected);
    a.meaningCorrect = a.meaningCorrect && correct;
    if (
      correct && q &&
      task.answer.kind === 'question_set' &&
      a.questionIndex + 1 < task.answer.questions.length
    ) {
      a.questionIndex++;
      a.hintShown = false;
      return openQuestion(run);
    }
    return observe(
      run,
      task,
      a.meaningCorrect ? 'correct' : 'incorrect',
      a.reading === 'observed' || a.reading === 'assisted'
        ? (a.readingVerifier ?? 'asr')
        : 'deterministic',
      questionTask(task)
        ? a.meaningCorrect
          ? 'correct'
          : 'incorrect'
        : undefined,
    );
  }
  if (a.phase !== 'answer') throw new Error('PERSONAL_NOT_ANSWER_STAGE');
  if (answer.kind === 'compose' && task.answer.kind === 'ordered_parts') {
    const ids = answer.tokenIds ?? [];
    const tokens = task.partTokens ?? [];
    if (
      ids.length !== tokens.length ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !tokens.some((t) => t.tokenId === id))
    )
      throw new Error('PERSONAL_INVALID_TOKENS');
    correct =
      normalized(
        ids
          .map((id) => tokens.find((t) => t.tokenId === id)!.text)
          .join(task.answer.joiner ?? ''),
      ) === normalized(task.answer.joined);
  } else if (answer.kind === 'find_part' && task.answer.kind === 'spans') {
    const key = (s: Segment) => `${s.line}:${s.start}:${s.end}`;
    correct = sameSet(
      (answer.segments ?? []).map(key),
      task.answer.segments.map(key),
    );
  } else if (answer.kind === 'boundary' && task.answer.kind === 'boundaries') {
    correct = task.answer.acceptedBoundaries.some((values) =>
      sameSet(answer.boundaries ?? [], values),
    );
  } else if (answer.kind === 'transform' && task.answer.kind === 'exact') {
    correct = normalized(answer.value ?? '') === normalized(task.answer.value);
    if (correct) {
      a.transformed = true;
      a.phase = 'read';
      return touched(run);
    }
  } else throw new Error('PERSONAL_INVALID_ANSWER_KIND');
  return observe(run, task, correct ? 'correct' : 'incorrect', 'deterministic');
}

export function requestPersonalAudio(
  previous: PersonalRun,
  c: PersonalCurriculum,
  request: {
    scope: 'instruction' | 'target' | 'option';
    optionId?: string;
    userGesture: boolean;
  },
) {
  if (!request.userGesture || !previous.active || previous.paused)
    throw new Error('PERSONAL_AUDIO_REQUIRES_PRESS');
  const run = cancelPersonalMedia(previous),
    a = run.active!,
    { task, step } = source(run, c),
    view = personalView(run, c);
  let text = '';
  if (request.scope === 'instruction') text = view.instruction;
  else if (request.scope === 'option') {
    text = view.options.find((o) => o.id === request.optionId)?.text ?? '';
    if (!text) throw new Error('PERSONAL_OPTION_HIDDEN');
  } else {
    text = task
      ? task.kind === 'transform' && a.phase !== 'read'
        ? task.learnerText
        : target(task)
      : (step?.spokenText ?? step?.visibleText ?? '');
    if (task && (a.phase === 'read' || a.phase === 'info' || a.phase === 'listen')) {
      a.assisted = true;
      run.promptedTargets.push(normalized(target(task)));
    } else if (!task && step?.visibleText)
      run.promptedTargets.push(normalized(step.visibleText));
  }
  const audioId = `${a.instanceId}:audio:${++run.serial}`;
  a.audio = { id: audioId, scope: request.scope };
  return {
    run: touched(run),
    effect: { text, instanceId: a.instanceId, audioId, scope: request.scope },
  };
}
export function finishPersonalAudio(
  previous: PersonalRun,
  event: {
    instanceId: string;
    audioId: string;
    ok: boolean;
    cancelled?: boolean;
  },
): PersonalRun {
  const a = previous.active;
  if (!a || a.instanceId !== event.instanceId || a.audio?.id !== event.audioId)
    return previous;
  const run = clone(previous);
  run.active!.audio = null;
  if (a.audio.scope === 'target' && a.phase === 'info' && event.ok)
    run.active!.played = true;
  if (a.audio.scope === 'target' && a.phase === 'listen' && event.ok) {
    run.active!.played = true;
    return openQuestion(run);
  }
  return touched(run);
}
