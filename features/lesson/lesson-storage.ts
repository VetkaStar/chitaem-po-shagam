import { parseNarrator } from '../../lib/narrator-models';
import { parseVision } from '@/lib/vision';
import { parseSpeechModel } from '../../lib/speech/models';
import { browserStorage } from '../../lib/progress/profile-storage';

import { levels } from '@/lib/learning';

import { Settings, Entry, defaults } from './config';
import type { Dispatch, SetStateAction } from 'react';

/** Restore validated browser progress without changing storage keys. */
export function restoreLessonProgress({
  setSettings,
  setRecentWords,
  setStars,
  setHistory,
  setStorageWarning,
  setTrainerRewards,
  setCards,
}: {
  setTrainerRewards?: (ids: string[]) => void;
  setCards?: (cards: unknown) => void;
  setSettings: Dispatch<SetStateAction<Settings>>;
  setRecentWords: Dispatch<SetStateAction<string[]>>;
  setStars: Dispatch<SetStateAction<number>>;
  setHistory: Dispatch<SetStateAction<Entry[]>>;
  setStorageWarning: Dispatch<SetStateAction<string>>;
}) {
  try {
    const stored = browserStorage.getItem('reading-steps-v3');
    if (stored !== null) {
      const raw = JSON.parse(stored);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw new Error('INVALID_LESSON_PROGRESS');
      setTrainerRewards?.(
        Array.isArray(raw.trainerRewards)
          ? raw.trainerRewards.filter(
              (id: unknown): id is string => typeof id === 'string',
            )
          : [],
      );
      const s = raw.settings || {};
      if (s.curriculumVersion === defaults.curriculumVersion) setCards?.(raw.cards);
      setSettings({
        ...defaults,
        ...Object.fromEntries(
          Object.keys(defaults)
            .filter((k) => typeof s[k] === typeof defaults[k as keyof Settings])
            .map((k) => [k, s[k]]),
        ),
        unit:
          Number.isInteger(s.unit) && s.unit >= 0 && s.unit < levels.length
            ? s.curriculumVersion === defaults.curriculumVersion
              ? s.unit
              : s.unit === 12 ? levels.length - 1
              : s.curriculumVersion === 2
                ? s.unit
              : s.unit === 5
                ? levels.length - 1
                : s.unit === 4
                  ? 10
                  : s.unit
            : 0,
        autoAdvanceSeconds:
          Number.isInteger(s.autoAdvanceSeconds) &&
          s.autoAdvanceSeconds >= 1 &&
          s.autoAdvanceSeconds <= 30
            ? s.autoAdvanceSeconds
            : 3,
        voice: s.voice === 'male' ? 'male' : 'female',
        narrator: parseNarrator(s.narrator === 'system' && s.voice === 'male' ? 'piper-denis' : s.narrator),
        narrationRate: typeof s.narrationRate === 'number' && Number.isFinite(s.narrationRate)
          ? Math.min(1.5, Math.max(0.5, s.narrationRate)) : s.slow === false ? 1 : 0.8,
        speechModel: parseSpeechModel(s.speechModel),
        micProcessing: s.micProcessing !== false,
        speechConfidenceThreshold: Number.isFinite(s.speechConfidenceThreshold) ? Math.min(100, Math.max(0, s.speechConfidenceThreshold)) : 0,
        layout: s.layout === 'focus' ? 'focus' : 'order',
        look: s.look === 'notebook' ? 'notebook' : 'plain',
        paper: s.paper === 'blue' ? 'blue' : 'main',
        interfaceScale: [100, 120, 140, 160].includes(s.interfaceScale)
          ? s.interfaceScale
          : 100,
        styleChosen: s.styleChosen === true,
        colorVision: parseVision(s.colorVision),
        pictureMode: s.pictureMode === 'letters' ? 'letters' : 'free',
        wordMode: s.wordMode === 'parts' ? 'parts' : 'whole',
        letterMode: s.letterMode === 'sounds' ? 'sounds' : 'alphabet',
        letterCase:
          s.letterCase === 'upper' || s.letterCase === 'lower'
            ? s.letterCase
            : 'both',
        readingFocus: ['line', 'word', 'syllable'].includes(s.readingFocus)
          ? s.readingFocus
          : 'word',
        readingHighlight: s.readingHighlight !== false,
        textFlow: s.textFlow === 'manual' ? 'manual' : 'auto',
        textFontSize: [24, 28, 32, 40].includes(s.textFontSize)
          ? s.textFontSize
          : defaults.textFontSize,
        textPresentation:
          s.textPresentation === 'pages' ? 'pages' : defaults.textPresentation,
        showFullText: s.showFullText !== false,
        flySpeed: [0.5, 1, 1.5, 2].includes(s.flySpeed) ? s.flySpeed : 1,
        breakMinutes: [0, 3, 5, 10, 15].includes(s.breakMinutes)
          ? s.breakMinutes
          : 0,
        curriculumVersion: defaults.curriculumVersion,
        length: [3, 5, 8].includes(s.length) ? s.length : 5,
        breakEvery: [0, 3, 5, 8, 10].includes(s.breakEvery)
          ? s.breakEvery
          : defaults.breakEvery,
      });
      if (Array.isArray(raw.recentWords))
        setRecentWords(
          raw.recentWords
            .filter((x: unknown) => typeof x === 'string')
            .slice(-200),
        );
      if (Number.isInteger(raw.stars) && raw.stars >= 0) setStars(raw.stars);
      if (Array.isArray(raw.history))
        setHistory(
          raw.history
            .filter(
              (e: { target?: unknown; at?: unknown } | null) =>
                e && typeof e.target === 'string' && typeof e.at === 'string',
            )
            .slice(-300),
        );
    }
    return true;
  } catch {
    setStorageWarning(
      'Не удалось прочитать сохранение. Прежние данные оставлены без изменений. Новые звёзды и настройки сохранятся только до перезагрузки.',
    );
    return false;
  }
}
