import LetterSlots from './LetterSlots';

import { Volume2, Check } from 'lucide-react';

import { letterCue } from './letter-practice';

import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { Stage, Mode, Settings, Feedback } from './config';
import type { TypoHint } from '@/lib/typo';

export default function ExerciseAnswerInput({
  mode,
  stage,
  settings,
  target,
  setFeedback,
  speak,
  speaking,
  picture,
  index,
  answer,
  setAnswer,
  submit,
  mistakes,
  feedback,
  paused,
  parent,
  rest,
  input,
  typo,
  setTypo,
}: {
  mode: Mode;
  stage: Stage;
  settings: Settings;
  target: string;
  setFeedback: Dispatch<SetStateAction<Feedback>>;
  speak: (text: string, target?: string) => void;
  speaking: boolean;
  picture: import('../../lib/learning').Picture | null;
  index: number;
  answer: string;
  setAnswer: (value: string) => void;
  submit: () => void;
  mistakes: number;
  feedback: Feedback;
  paused: boolean;
  parent: boolean;
  rest: boolean;
  input: RefObject<HTMLInputElement | null>;
  typo: TypoHint | null;
  setTypo: Dispatch<SetStateAction<TypoHint | null>>;
}) {
  const cue = stage === 'letters' ? letterCue(target, settings.letterMode) : null;
  return (
    <>
      {mode === 'read' ? (
        <button
          className="pill-button sample"
          aria-label={stage === 'words' ? 'Послушать образец' : undefined}
          onClick={() => speak(cue?.sample ?? target, target)}
          disabled={speaking || feedback.kind === 'success'}
        >
          <Volume2 size={16} />
          {cue
            ? cue.label
            : stage === 'words'
              ? <><span className="label-long">Послушать образец</span><span className="label-short">Послушать</span></>
              : 'Послушать образец'}
        </button>
      ) : picture && settings.pictureMode === 'letters' ? (
        <LetterSlots
          vision={settings.colorVision}
          key={target + '-' + index}
          target={target}
          value={answer}
          onChange={setAnswer}
          onSubmit={submit}
          attempts={Math.max(0, mistakes - 1)}
          disabled={feedback.kind === 'success' || paused || parent || rest}
        />
      ) : (
        <form
          className="answer-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            ref={input}
            aria-label="Твой ответ"
            value={answer}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.repeat || e.nativeEvent.isComposing))
                e.preventDefault();
            }}
            onChange={(e) => {
              if (typo) {
                setTypo(null);
                setFeedback({
                  kind: 'neutral',
                  text: 'Исправь и проверь ещё раз.',
                });
              }
              setAnswer(e.target.value);
              if (feedback.kind === 'error')
                setFeedback({
                  kind: 'neutral',
                  text: 'Попробуй ещё раз.',
                });
            }}
            disabled={feedback.kind === 'success' || paused || parent || rest}
            placeholder={
              mode === 'fly'
                ? 'Твой ответ'
                : stage === 'pictures'
                  ? 'Напиши слово'
                  : stage === 'words' ? 'Напечатай здесь' : 'Ответ'
            }
            lang="ru"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={40}
          />
          <button
            className="check-button"
            type="submit"
            disabled={!answer.trim() || feedback.kind === 'success'}
            aria-label="Проверить ответ"
          >
            <Check />
          </button>
        </form>
      )}
    </>
  );
}
