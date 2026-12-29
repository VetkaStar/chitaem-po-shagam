import { levels } from '../../lib/learning';
import { picturePool, wordPool } from '../../lib/session';
import { familyForTopic } from '../../content/word-families';
import { availableBridges } from '../../content/word-bridges';
import type { Mode, Settings, Stage } from './config';

export type SavedCards = {
  stage: Stage;
  mode: Mode;
  unit: number;
  length: number;
  pictureMode: Settings['pictureMode'];
  cards: string[];
  count: number;
  skipped: string[];
  awarded: boolean;
  repeated: boolean;
  whole: boolean;
  family?: string;
  assembled: boolean;
};

// Retain the exercise and the result, never typed answers or microphone input.
// A saved deck must still be legal for this lesson after a content update.
function valid(entry: SavedCards) {
  if (
    !entry ||
    !['letters', 'syllables', 'words', 'pictures'].includes(entry.stage) ||
    !['read', 'type', 'fly'].includes(entry.mode) ||
    !Number.isInteger(entry.unit) ||
    !levels[entry.unit] ||
    ![3, 5, 8].includes(entry.length) ||
    !Array.isArray(entry.cards) ||
    !entry.cards.length ||
    entry.cards.length > 8 ||
    !Number.isInteger(entry.count) ||
    entry.count < 0 ||
    entry.count > entry.cards.length ||
    !Array.isArray(entry.skipped) ||
    entry.skipped.length > entry.count ||
    !entry.skipped.every((word) =>
      entry.cards.slice(0, entry.count).includes(word),
    ) ||
    ![entry.awarded, entry.repeated, entry.whole, entry.assembled].every(
      (value) => typeof value === 'boolean',
    )
  )
    return false;
  if (
    entry.stage === 'pictures' &&
    (entry.mode !== 'type' || !['free', 'letters'].includes(entry.pictureMode))
  )
    return false;
  if (entry.family) {
    if (entry.mode !== 'read' || !['syllables', 'words'].includes(entry.stage))
      return false;
    const family = familyForTopic(entry.family, entry.unit);
    return (
      !!family &&
      JSON.stringify(entry.cards) ===
        JSON.stringify(entry.stage === 'words' ? [family.word] : family.parts)
    );
  }
  const pool =
    entry.stage === 'pictures'
      ? picturePool(entry.unit)
      : entry.stage === 'words'
        ? wordPool(entry.unit)
        : levels[entry.unit][entry.stage];
  return (
    entry.cards.length <= entry.length &&
    entry.cards.every((card) => pool.includes(card))
  );
}

export function readCards(value: unknown): SavedCards[] {
  return Array.isArray(value) ? value.slice(-12).filter(valid) : [];
}
export function findCards(
  entries: SavedCards[],
  stage: Stage,
  mode: Mode,
  settings: Settings,
) {
  return entries.find(
    (e) =>
      e.stage === stage &&
      e.mode === mode &&
      e.unit === settings.unit &&
      e.length === settings.length &&
      (stage !== 'pictures' || e.pictureMode === settings.pictureMode),
  );
}
export function rememberCards(entries: SavedCards[], current: SavedCards) {
  const others = entries.filter(
    (e) =>
      e.stage !== current.stage ||
      e.mode !== current.mode ||
      (e.stage === 'pictures' && e.pictureMode !== current.pictureMode),
  );
  return [...others, current].slice(-12);
}

// Put examples of the new letters first, then mix in earlier material.
// Rearrange only one full cycle so the next batch never loses a card.
export function withTopicFocus(
  deck: string[],
  stage: Stage,
  unit: number,
  previous = '',
) {
  const before = levels[unit - 1]?.letters ?? [];
  const letters =
    unit && unit < levels.length - 1
      ? levels[unit].letters.filter((ch) => !before.includes(ch))
      : [];
  const tail = deck.slice(),
    head: string[] = [];
  for (const letter of letters) {
    const index = tail.findIndex(
      (text) =>
        text.includes(letter) && text !== previous && !head.includes(text),
    );
    if (index >= 0) head.push(...tail.splice(index, 1));
  }
  if (stage !== 'letters') {
    const index = tail.findIndex(
      (text) =>
        letters.some((ch) => text.includes(ch)) &&
        text !== previous &&
        !head.includes(text),
    );
    if (index >= 0) head.push(...tail.splice(index, 1));
  }
  const result = [...head, ...tail];
  if (stage === 'syllables' && result.length > 1) {
    // The second successful syllable can lead into a whole word. Use only a
    // related word, without adding a repeated card or removing the first example.
    const topic = levels[unit];
    const related = new Set(
      availableBridges(topic.letters).flatMap((b) => b.parts),
    );
    const index = result.findIndex(
      (value, i) => i > 0 && i < topic.syllables.length && related.has(value),
    );
    const from = index >= 0 ? index : related.has(result[0]) ? 0 : -1;
    if (from >= 0) [result[from], result[1]] = [result[1], result[from]];
    if (result[0] === previous) {
      const other = result.findIndex(
        (value, i) => i > 1 && i < topic.syllables.length && value !== previous,
      );
      if (other >= 0) [result[other], result[0]] = [result[0], result[other]];
    }
  }
  return result;
}
