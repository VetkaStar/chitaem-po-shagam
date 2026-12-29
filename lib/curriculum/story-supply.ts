import type { Supply, Episode, Task, Node } from './types.js';
import { canonicalJson } from './editorial.js';
import { interestStories, transferStories } from './reading-stories.js';
import { makeTopicPractice } from './topic-practice.js';

const previousHash =
  'fd6d8b848a0342d021d4871a7b3c233b1b1b2da9c2b0a8cc783cea6120d5a769';
export const storyRevision = 'reading-stories-v1';
type Story = (typeof interestStories)[number];
type Hash = (raw: string) => Promise<string>;

// The stories are training material only. Check availability against the
// actual printed words, never the skill list of the example used as template.
function requirements(words: string[]) {
  const caps = new Set(['print.lowercase']);
  for (const word of words) {
    const vowels = word.match(/[АЕЁИОУЫЭЮЯ]/g)?.length ?? 0;
    if (vowels >= 3) caps.add(vowels === 3 ? 'length.3' : 'length.4plus');
    if (/Й/.test(word)) caps.add('letter_function.j');
    if (/Ь/.test(word))
      caps.add(/Ь[ЕЁИЮЯ]/.test(word) ? 'sign.separating_soft' : 'sign.soft');
    if (/Ъ/.test(word)) caps.add('sign.separating_hard');
    if (/ШИ/.test(word)) caps.add('sibilant.shi');
    if (/ЖИ/.test(word)) caps.add('sibilant.zhi');
    if (/Ч/.test(word)) caps.add('sibilant.ch');
    if (/Щ/.test(word)) caps.add('sibilant.shch');
    if (/[БВГДЖЗКЛМНПРСТФХЦЧШЩ]И/.test(word))
      caps.add('vowel.i.after_consonant');
    for (const m of word.matchAll(/[ЕЁЮЯ]/g)) {
      const location = !m.index
        ? 'initial'
        : /[АЕЁИОУЫЭЮЯ]/.test(word[m.index - 1])
          ? 'after_vowel'
          : 'after_consonant';
      if (!m.index || !/[ЬЪ]/.test(word[m.index - 1]))
        caps.add('vowel.' + m[0].toLowerCase() + '.' + location);
    }
    for (const m of word.matchAll(/[БВГДЖЗКЛМНПРСТФХЦЧШЩ]{2,}/g)) {
      const where =
        m.index === 0
          ? 'initial'
          : m.index + m[0].length === word.length
            ? 'final'
            : 'medial';
      caps.add('cluster.' + where + '.' + Math.min(m[0].length, 3));
    }
  }
  return [...caps].sort();
}

async function makeTask(story: Story, source: Task, hash: Hash) {
  const questions = story.checks.map(
    ([prompt, right, other, another, support, skill], index) => {
      if (
        !story.text.includes(support) ||
        new Set([right, other, another]).size !== 3
      )
        throw new Error('STORY_QUESTION ' + story.slug);
      return {
        id: 'q' + (index + 1),
        prompt,
        support,
        feedback: 'Перечитай этот отрывок. «' + support + '»',
        options: [right, other, another].map((text, j) => ({
          id: 'o' + (j + 1),
          text,
        })),
        correctOptionIds: ['o1'],
        skillIds: ['text.' + skill],
        shuffleOptions: true,
        readQuestionAloudAllowed: true,
      };
    },
  );
  const targetWords = [
    ...new Set(story.text.toUpperCase().match(/[А-ЯЁ]+/g) ?? []),
  ].sort();
  const requiredCapabilities = requirements(targetWords);
  const family = 'story.v1.' + story.slug;
  const item = {
    ...source,
    id: 'task.' + family,
    learnerText: story.text,
    interestTags: [story.interest],
    targetWords,
    requiredLetters: [...new Set(targetWords.join('').split(''))]
      .sort()
      .join(''),
    requiredCapabilities,
    requiredPatterns: requiredCapabilities,
    questions,
    answer: {
      kind: 'question_set' as const,
      questions,
      readingScoredSeparately: true,
    },
    assistantPrompt:
      'Прочитай рассказ и ответь на вопросы. В текст можно заглядывать.',
    hints: [
      'Вернись к тому месту, о котором спрашивают.',
      'Перечитай предложение до него и сразу после него.',
    ],
    exposureKey: family,
    exposureFamily: family,
    freeTrainerVisible: false,
    reviewStatus:
      'original-training-v1; independent-specialist-review-not-performed',
  };
  const {
    contentHash: _previous,
    previousContentHash: _history,
    ...content
  } = item as typeof item & { previousContentHash?: string };
  return { ...content, contentHash: await hash(canonicalJson(content)) };
}

function makeEpisode(
  node: Node,
  source: Episode,
  story: Story,
  task: Task,
): Episode {
  const id = 'ep.' + node.id + '.story.' + story.slug;
  const first = story.text.split('. ')[0] + '.';
  const steps = source.steps.map((step, index) => {
    const base = {
      ...step,
      id: id + '.s0' + (index + 1),
      next:
        index + 1 === source.steps.length
          ? 'EPISODE_END'
          : id + '.s0' + (index + 2),
    };
    if (step.action === 'show_chunks')
      return {
        ...base,
        visibleText: first.split(' ').join(' | '),
        chunks: first.split(' '),
        targetWord: first,
      };
    if (step.action === 'model_phrase')
      return {
        ...base,
        visibleText: story.text,
        spokenText: story.text,
        instruction: 'Прочитай рассказ. У каждой точки сделай паузу.',
      };
    if (step.action === 'read_whole')
      return {
        ...base,
        itemId: task.id,
        instruction: 'Прочитай рассказ в своём темпе.',
      };
    if (step.action === 'task')
      return { ...base, itemId: task.id, instruction: task.assistantPrompt };
    throw new Error('STORY_STEP');
  });
  return { ...source, id, steps, title: story.title };
}

export async function applyReadingStories(
  base: Supply,
  hash: Hash,
): Promise<Supply> {
  if (base.registry.curriculumSha256 !== previousHash)
    throw new Error('STORY_BASE_MISMATCH');
  const prior = base.curriculum;
  const curriculum = {
    ...prior,
    editorialRevision: storyRevision,
    nodes: { ...prior.nodes },
    items: { ...prior.items },
    episodes: { ...prior.episodes },
  };
  const items = await Promise.all(
    [...interestStories, ...transferStories].map((story) =>
      makeTask(story, prior.items['task.2f6757a898fc'], hash),
    ),
  );
  for (const item of [...items, ...(await makeTopicPractice(prior, hash))]) {
    if (curriculum.items[item.id]) throw new Error('STORY_ITEM_COLLISION');
    curriculum.items[item.id] = item;
  }
  for (const nodeId of ['p1.H04', 'p2.R05', 'p1.H05']) {
    const node = prior.nodes[nodeId] as Node & {
      allowedEpisodeTaskIds: string[];
    };
    const stories = nodeId === 'p1.H05' ? transferStories : interestStories;
    const ids: string[] = [],
      taskIds: string[] = [];
    for (const story of stories) {
      const task = curriculum.items['task.story.v1.' + story.slug];
      const episode = makeEpisode(
        node,
        prior.episodes[node.episodeIds[0]],
        story,
        task,
      );
      if (curriculum.episodes[episode.id])
        throw new Error('STORY_EPISODE_COLLISION');
      curriculum.episodes[episode.id] = episode;
      ids.push(episode.id);
      taskIds.push(task.id);
    }
    // Old episode IDs remain valid for in-flight steps, receipts and backups.
    const updated = {
      ...node,
      episodeIds: [...ids, ...node.episodeIds],
      trainingIds: [...taskIds, ...node.trainingIds],
      allowedEpisodeTaskIds: [...taskIds, ...node.allowedEpisodeTaskIds],
    };
    curriculum.nodes[nodeId] = updated;
  }
  const registry = {
    ...base.registry,
    editorialRevision: storyRevision,
    curriculumSha256: await hash(canonicalJson(curriculum)),
  };
  return { curriculum, registry, previous: base };
}
