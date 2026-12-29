import NextExerciseButton from '../../components/next-exercise-button';
import type { ExerciseModel } from './exercise-types';

import {
  ArrowRight,
  Check,
  HelpCircle,
  Leaf,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react';

import type { ReactNode, RefObject } from 'react';

/** Permanent action shelf, inside the card and its durable material gate. */
export default function ExerciseActions({
  done,
  countdown,
  continueCountdown,
  autoAdvanceStop,
  feedback,
  nextButton,
  next,
  nextLabel,
  continueLabel,
  nextDisabled = false,
  mode,
  hint,
  canSubmit,
  submit,
  listening,
  meter,
  listen,
  supported,
  speaking,
  lessonMic,
  loadingSpeech,
  success,
  setFeedback,
  setHint,
  setMistakes,
  record,
  playExample,
  onRepeat,
  retryFlight,
  onOtherCards,
  onPracticeMore,
  onRest,
  onContinue,
}: {
  done: boolean;
  countdown?: ReactNode;
  continueCountdown?: ReactNode;
  autoAdvanceStop?: ReactNode;
  feedback: ExerciseModel['feedback'];
  nextButton: RefObject<HTMLButtonElement | null>;
  next: ExerciseModel['next'];
  nextLabel?: string;
  continueLabel?: string;
  nextDisabled?: boolean;
  mode: ExerciseModel['mode'];
  hint: ExerciseModel['hint'];
  canSubmit: boolean;
  submit: ExerciseModel['submit'];
  listening: ExerciseModel['listening'];
  meter?: ReactNode;
  listen: ExerciseModel['listen'];
  supported: ExerciseModel['supported'];
  speaking: ExerciseModel['speaking'];
  lessonMic: ExerciseModel['lessonMic'];
  loadingSpeech: ExerciseModel['loadingSpeech'];
  success: ExerciseModel['success'];
  setFeedback: ExerciseModel['setFeedback'];
  setHint: ExerciseModel['setHint'];
  setMistakes: ExerciseModel['setMistakes'];
  record: ExerciseModel['record'];
  playExample: () => void;
  onRepeat: () => void;
  retryFlight: boolean;
  onOtherCards?: () => void;
  onPracticeMore?: () => void;
  onRest: () => void;
  onContinue: () => void;
}) {
  const side = (
    place: 'left' | 'right',
    icon: ReactNode,
    label: string,
    short: string,
    onClick: () => void,
    o: { selected?: boolean; after?: boolean; extra?: ReactNode } = {},
  ) => (
    <button
      type="button"
      className={`dock-side dock-${place}` + (o.selected ? ' selected' : '')}
      aria-label={label}
      onClick={onClick}
    >
      {!o.after && icon}
      <span className="label-long">{label}</span>
      <span className="label-short" aria-hidden="true">
        {short}
      </span>
      {o.after && icon}
      {o.extra}
    </button>
  );
  const hintToggle = side(
    'right',
    <HelpCircle />,
    hint ? 'Скрыть подсказку' : 'Подсказка',
    hint ? 'Скрыть' : 'Подсказка',
    () => setHint(!hint),
    { selected: hint },
  );
  const skip = (
    <button
      type="button"
      className="link-button skip-link"
      onClick={() => next(true)}
    >
      Пропустить <ArrowRight />
    </button>
  );
  let primary: ReactNode;
  let left: ReactNode = side(
    'left',
    <RotateCcw />,
    'Повторить задание',
    'Повторить',
    onRepeat,
  );
  let right: ReactNode = null;
  let links: ReactNode = null;
  if (done) {
    primary = (
      <button className="primary" onClick={onRest}>
        <Leaf /> Отдохнуть
      </button>
    );
    left = onPracticeMore ? side('left', <RotateCcw />, 'Ещё по этой теме', 'Ещё', onPracticeMore) : null;
    right = side(
      'right',
      <ArrowRight />,
      continueLabel ?? 'Следующее занятие',
      continueLabel?.startsWith('Повторить') ? 'Повторить' : 'Дальше',
      onContinue,
      {
        after: true,
        extra: continueCountdown,
      },
    );
  } else if (retryFlight) {
    left = null;
    primary = (
      <button ref={nextButton} type="button" className="primary" onClick={onRepeat}>
        <RotateCcw /> Повторить задание
      </button>
    );
  } else if (feedback.kind === 'success') {
    primary = (
      <NextExerciseButton
        buttonRef={nextButton}
        onNext={() => next()}
        label={nextLabel}
        disabled={nextDisabled}
        countdown={countdown}
      />
    );
  } else if (mode === 'type' && hint) {
    // The hint temporarily replaces the input. Never resubmit the hidden
    // answer or leave the learner with a disabled main action.
    primary = (
      <button ref={nextButton} type="button" className="primary" onClick={() => setHint(false)}>
        Скрыть подсказку
      </button>
    );
    right = skip;
  } else if (mode === 'read') {
    primary = (
      <button
        className={'primary ' + (listening ? 'listening' : '')}
        onClick={listen}
        disabled={!supported || speaking}
      >
        {meter ?? (listening ? <MicOff /> : <Mic />)}
        {lessonMic
          ? loadingSpeech
            ? 'Отменить подготовку'
            : 'Выключить микрофон'
          : 'Начать урок с микрофоном'}
      </button>
    );
    right = hintToggle;
    links = (
      <>
        <details className="adult-check">
          <summary aria-label="Проверить вместе со взрослым">
            <Users />
            <span className="label-long">Проверить вместе со взрослым</span>
            <span className="label-short" aria-hidden="true">
              Со взрослым
            </span>
          </summary>
          <div className="task-card-adult-panel">
            <p>Послушайте ребёнка и выберите результат.</p>
            <div className="adult-actions">
              <button
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  success('adult');
                }}
              >
                <Check /> Получилось
              </button>
              <button
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  setFeedback({
                    kind: 'uncertain',
                    text: 'Давай вместе. Послушай и повтори.',
                  });
                  setHint(true);
                  setMistakes((n) => Math.max(2, n));
                  record('help', 'adult');
                  playExample();
                }}
              >
                Нужна помощь
              </button>
            </div>
          </div>
        </details>
        {skip}
      </>
    );
  } else {
    primary = (
      <button className="primary" onClick={submit} disabled={!canSubmit}>
        <Check /> {mode === 'fly' ? 'Поймать' : 'Проверить'}
      </button>
    );
    right =
      mode === 'fly'
        ? onOtherCards && side(
            'right',
            <RefreshCw />,
            'Другие карточки',
            'Другие',
            onOtherCards,
          )
        : hintToggle;
    links = mode === 'fly' ? null : skip;
  }
  return (
    <div className="task-card-actions">
      <div className="task-card-dock">
        {primary}
        {left ?? <span className="dock-spacer dock-left" aria-hidden="true" />}
        {right ?? (
          <span className="dock-spacer dock-right" aria-hidden="true" />
        )}
      </div>
      {autoAdvanceStop}
      {links && <div className="task-card-links">{links}</div>}
    </div>
  );
}
