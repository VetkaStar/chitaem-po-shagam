import ReadingGuide from './ReadingGuide';

import LetterDisplay from './LetterDisplay';

import { Check } from 'lucide-react';

import IllustrationGallery from '@/components/illustration-gallery';
import { wordIllustrations } from '@/content/illustrations';

import { useLayoutEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import type { FlyCard } from './lesson-catch-actions';
import type { Stage, Mode, Settings, Feedback } from './config';

import type { ExerciseModel } from './exercise-types';
export default function ExerciseMaterial({
  mode,
  settings,
  flyCards,
  paused,
  parent,
  rest,
  done,
  stage,
  picture,
  scene,
  target,
  setScene,
  model,
  speechProgress,
  index,
  listening,
  feedback,
  displayWord,
  mistakes,
}: {
  mode: Mode;
  settings: Settings;
  flyCards: FlyCard[];
  paused: boolean;
  parent: boolean;
  rest: boolean;
  done: boolean;
  stage: Stage;
  picture: import('../../lib/learning').Picture | null;
  scene: boolean;
  target: string;
  setScene: Dispatch<SetStateAction<boolean>>;
  model: ExerciseModel;
  speechProgress: number;
  index: number;
  listening: boolean;
  feedback: Feedback;
  displayWord: string;
  mistakes: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Changing duration mid-flight would jump to a different position.
    for (const token of track.current?.querySelectorAll('.catch-token') ?? []) {
      for (const animation of token.getAnimations())
        animation.updatePlaybackRate(settings.flySpeed);
    }
  }, [settings.flySpeed, settings.motion, flyCards, mode]);
  return (
    <>
      {mode === 'fly' ? (
        <div
          ref={track}
          className={'catch-game ' + (!settings.motion ? 'still' : '')}
          aria-label="Дорожки с карточками"
        >
          {flyCards.length > 1 && <div className="catch-instruction">Можно ловить в любом порядке</div>}
          {flyCards.map((card, lane) => card.missed ? (
            <div className="catch-lane missed" key={lane}>Карточка уплыла →</div>
          ) : (
            <div className="catch-lane" key={lane}>
              <div
                key={card.id}
                className={'catch-token ' + (card.caught ? 'caught' : '')}
                data-token={card.text}
                data-long={card.text.length > 7}
                data-lane={lane}
                data-incoming={card.incoming}
                data-paused={paused || parent || rest || done}
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget && event.animationName.startsWith('catch-'))
                    model.flyPast(card);
                }}
              >
                {stage === 'letters' ? (
                  <LetterDisplay letter={card.text} settings={settings} />
                ) : (
                  <span>{card.text}</span>
                )}
                {card.caught && <Check size={23} />}
              </div>
            </div>
          ))}
        </div>
      ) : picture ? (
        <IllustrationGallery
          key={`${target}-${index}`}
          assetId={wordIllustrations[target]}
          concealAnswer
          context={scene}
          onContextChange={setScene}
        />
      ) : stage === 'words' && mode === 'read' ? (
        <div
          className="reading"
          data-letters={Array.from(target).length}
        >
          <ReadingGuide
            text={target}
            color={settings.color}
            focus={
              model.showParts
                ? 'syllable'
                : settings.readingFocus === 'line'
                  ? 'word'
                  : settings.readingFocus
            }
            highlight={
              settings.readingHighlight ||
              feedback.kind === 'error' ||
              feedback.kind === 'uncertain'
            }
            progress={
              feedback.kind === 'success'
                ? target.length
                : Math.max(speechProgress, model.speechPreview)
            }
            selected={
              model.readingPart &&
              Math.max(speechProgress, model.speechPreview) <=
                model.readingPart.start
                ? model.readingPart.start
                : undefined
            }
            onSelect={model.selectReadingPart}
          />
        </div>
      ) : stage === 'letters' ? (
        <LetterDisplay letter={target} settings={settings} />
      ) : (
        <div
          className="reading"
          key={target + '-' + index}
          data-letters={Array.from(displayWord).length}
          data-paused={paused || parent || rest || listening || feedback.kind === 'success'}
          aria-label={target}
        >
          {Array.from(displayWord).map((char, i) => (
            <span
              key={i}
              className={
                (char === '·'
                  ? 'syllable-gap'
                  : settings.color
                    ? /[АЕЁИОУЫЭЮЯ]/.test(char)
                      ? 'vowel'
                      : 'consonant'
                    : '') + (mistakes > 0 && i === 0 ? ' first-focus' : '') +
                  (mode === 'read' && i < speechProgress ? ' heard-letter' : '')
              }
            >
              {char === '·' ? ' ' : char}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
