import { useEffect, useRef } from 'react';
import { ArrowRight, BookOpenCheck, Leaf, Mic, Pause, RotateCcw, Square, Volume2 } from 'lucide-react';
import { WordArt } from './WordArt';
import ExerciseHeader from '../../components/exercise-header';
import TaskInstruction from '../../components/task-instruction';
import FeedbackMessage from '../../components/feedback-message';
import NextExerciseButton from '../../components/next-exercise-button';
import { TaskRenderer } from '../curriculum/TaskRenderer';
import type { TaskPresentation } from '../curriculum/presentation-types';
import type { PersonalView } from '../../lib/entry08/personal';
import type { EntryDispatch } from './entry-screen-types';

export interface PersonalLessonProps {
  view: PersonalView;
  busy?: boolean;
  capturing?: boolean;
  status?: string | null;
  error?: string | null;
  playingTarget?: boolean;
  number?: number;
  total?: number;
  visitUsed?: number;
  visitBudget?: number;
  dispatch: EntryDispatch;
  voiceEnabled?: boolean;
}

/** Safe learner projection only. Keys and the curriculum bank remain in the controller. */
export default function PersonalLesson({
  view: v,
  busy = false,
  capturing,
  status,
  error,
  playingTarget,
  number = 1,
  total = 1,
  dispatch,
  voiceEnabled = true,
}: PersonalLessonProps) {
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (v.kind === 'feedback' && !busy) nextRef.current?.focus({ preventScroll: true });
  }, [v.kind, v.instanceId, busy]);
  const answer = (kind: string, payload: Record<string, unknown> = {}) =>
    dispatch('personal_answer', { kind, instanceId:v.instanceId, phase:v.phase, questionIndex:v.questionIndex, ...payload });
  const projection = v as PersonalView & {
    answerKind?: TaskPresentation['answerKind'];
    joiner?: string;
    mode?: string;
    transformText?: string;
  };
  const task: TaskPresentation = {
    kind: 'task',
    instanceId: v.instanceId ?? '',
    taskKind: v.taskKind ?? 'read',
    instruction: v.instruction,
    taskInstruction: v.instruction,
    text: v.text,
    lines: v.lines,
    mode: projection.mode ?? 'read',
    answerKind: projection.answerKind ?? 'companion_reading',
    readingStageFinished: true,
    optionsRevealed: true,
    transformFollowup: false,
    options: v.options,
    questions: [],
    tokens: v.tokens,
    joiner: projection.joiner ?? '',
    selectedAnswers: {},
    helpLevel: v.assisted ? 1 : 0,
    hints: [],
    canRequestHint: false,
    functionCheck: null,
  };
  const feedback =
    v.result === 'correct'
      ? v.assisted
        ? 'Получилось с помощью. Продолжим!'
        : 'Верно! Получилось!'
      : v.result === 'incorrect'
        ? 'Пока не получилось.'
        : v.result === 'skipped'
          ? 'Пропустили. Продолжим.'
          : 'Можно идти дальше.';
  const terminal = v.kind === 'pause' || v.kind === 'complete';
  const next = v.nextTitle || v.practiceTitle;
  const supportIndex = v.supportText ? v.text.toLowerCase().indexOf(v.supportText.toLowerCase()) : -1;
  const supportEnd = supportIndex + (v.supportText?.length ?? 0);
  const text = v.text.replace(/([.!?]) (?=[А-ЯЁ])/g,'$1\n');
  const showReading = v.kind === 'task' && v.phase === 'read';
  return (
    <section
      className="entry08 personal08 lesson"
      aria-label="Моя дорожка"
      aria-busy={busy}
    >
      <header className="entry08-header">
        <p className="eyebrow">Моя дорожка</p>
        <h1>{v.title}</h1>
      </header>
      <div className="entry08-card" data-panel={v.kind} data-phase={v.phase}>
        {terminal && <div className="personal08-symbol" aria-hidden="true">
          {v.kind==='pause' ? <Leaf/> : <BookOpenCheck/>}
        </div>}
        {!terminal && (
          <ExerciseHeader
            number={number}
            total={total}
            completed={Math.max(0, number - 1)}
          />
        )}
        {v.kind === 'complete' && <h2>{v.summary}</h2>}
        {v.kind !== 'feedback' && <TaskInstruction
          text={v.instruction}
          sound
          speak={() => dispatch('personal_audio', { scope: 'instruction' })}
        />}
        {v.retryPrompt && <p className="retry-prompt">{v.retryPrompt}</p>}
        {!terminal && v.text && (
          <div className="personal08-model">
            <div className="entry08-target" data-long={v.text.length>15}>
              {supportIndex < 0 ? text :
                <>{text.slice(0,supportIndex)}<mark>{text.slice(supportIndex,supportEnd)}</mark>{text.slice(supportEnd)}</>}
            </div>
            {v.illustration && <WordArt word={v.illustration}/>}
          </div>
        )}
        {v.explanation && <p className="model-meaning">{v.explanation}</p>}
        {v.kind==='feedback' && v.canRetry && v.hint && <p className="personal08-hint">{v.hint}</p>}
        {v.kind === 'feedback' ? (
          <>
            <FeedbackMessage
              kind={v.result === 'correct' ? 'success' : 'neutral'}
              text={feedback}
              sound
              speak={(text) => dispatch('feedback_audio', { text })}
            />
            {v.canReadChoice && (
              <button className="primary" disabled={busy} onClick={() => dispatch('personal_read_choice')}>
                Прочитать самостоятельно
              </button>
            )}
            {v.canRetry ? <div className="entry08-actions">
              <button ref={nextRef} className="primary" disabled={busy} onClick={()=>dispatch('personal_retry')}>
                <RotateCcw size={18}/> Попробовать ещё раз
              </button>
              <button disabled={busy} onClick={()=>dispatch('personal_next')}>Пропустить</button>
            </div> : <NextExerciseButton
              buttonRef={nextRef}
              disabled={busy}
              onNext={() => dispatch('personal_next')}
            />}
          </>
        ) : v.kind === 'pause' ? (
          <div className="entry08-actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => dispatch('personal_resume')}
            >
              Продолжить
            </button>
            <button onClick={() => dispatch('personal_finish')}>
              К тренажёрам
            </button>
            <button disabled={busy} onClick={()=>dispatch('personal_change_level')}>Выбрать другой уровень</button>
          </div>
        ) : v.kind === 'complete' ? (
          <div className="entry08-actions personal08-result">
            {v.retryExample && <button className="primary" disabled={busy} onClick={()=>dispatch('personal_repeat')}>
              <RotateCcw size={18}/> Повторить пример</button>}
            {next &&
              <button className="primary" disabled={busy} onClick={() => dispatch(v.nextTitle ? 'personal_advance' : 'personal_practice')}>
                Попробовать следующий шаг <ArrowRight size={18}/>
              </button>
            }
            <button
              className={next || v.retryExample ? undefined : 'primary'}
              disabled={busy}
              onClick={() => dispatch('personal_continue')}
            >
              {v.finished?'Ещё один рассказ':'Продолжить на этом уровне'}
            </button>
            {!v.nextTitle && !v.finished && <p className="practice-note">
              Чтение вслух проверяется отдельно. Можно читать в микрофон или со взрослым.
            </p>}
            <button disabled={busy} onClick={()=>dispatch('personal_change_level')}>Выбрать другой уровень</button>
            <button onClick={() => dispatch('personal_finish')}>
              {v.nextBlockedReason ? 'К тренажёрам для подготовки' : 'К тренажёрам'}
            </button>
          </div>
        ) : (
          <>
            {v.audioAvailable && (
              <button
                className="entry08-listen"
                onClick={() =>
                  dispatch(
                    playingTarget ? 'personal_audio_stop' : 'personal_audio',
                    { scope: 'target' },
                  )
                }
              >
                {playingTarget ? <Square size={18} /> : <Volume2 size={18} />}
                {playingTarget
                  ? 'Остановить'
                  : v.phase === 'listen'
                    ? 'Послушать'
                    : 'Послушать пример'}
              </button>
            )}
            {v.kind === 'info' && (
              <button
                className="primary"
                disabled={busy || !v.canContinue}
                onClick={() => answer('info')}
              >
                Продолжить
              </button>
            )}
            {showReading && (
              <div className="entry08-actions personal08-reading">
                <details className="adult-check">
                  <summary>Подтверждение взрослого</summary>
                  <p>Отмечайте результат только если вы сами слышали, как ребёнок прочитал всё задание. Выбор ответа на экране не подтверждает чтение.</p>
                  <button disabled={busy || !!capturing} onClick={() => answer('companion', { actor: 'adult', correct: true })}>
                    {v.assisted ? 'Прочитал с помощью' : 'Прочитал самостоятельно'}
                  </button>
                  <button disabled={busy || !!capturing} onClick={() => answer('companion', { actor: 'adult', correct: false })}>
                    Пока не получилось
                  </button>
                </details>
                {voiceEnabled && (
                  <button
                    className="primary"
                    disabled={busy && !capturing}
                    onClick={() =>
                      dispatch(
                        capturing ? 'personal_mic_done' : 'personal_mic_start',
                      )
                    }
                  >
                    {capturing ? <Square size={20} /> : <Mic size={20} />}
                    {capturing
                      ? 'Готово'
                      : v.speechIssue && !v.speechIssue.retryable
                        ? 'Проверить микрофон'
                        : 'Ответить голосом'}
                  </button>
                )}
                <button className={voiceEnabled ? undefined : 'primary'} disabled={busy} onClick={() => answer('unassessed')}>
                  {v.questionCount ? 'К вопросу' : 'Дальше без проверки'} <ArrowRight size={18}/>
                </button>
              </div>
            )}
            {v.phase === 'question' && (
              <div className="entry08-choices">
                {v.options.map((option) => (
                  <div className="entry08-choice" key={option.id}>
                    <button
                      className="entry08-pick"
                      disabled={busy}
                      onClick={() =>
                        answer('choice', { optionIds: [option.id] })
                      }
                    >
                      {option.text}
                    </button>
                    <button
                      className="speak-button"
                      aria-label={'Послушать вариант: ' + option.text}
                      onClick={() =>
                        dispatch('personal_audio', {
                          scope: 'option',
                          optionId: option.id,
                        })
                      }
                    >
                      <Volume2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {v.phase === 'answer' && (
              <TaskRenderer
                key={v.instanceId}
                task={task}
                busy={busy}
                compactControls
                compactAudio
                submitLabel="Проверить · Enter"
                compositionPlaceholder={v.text.length === 2 ? 'Собери слог' : 'Собери слово'}
                onSubmit={async (response) =>
                  answer(v.taskKind ?? 'unassessed', {
                    ...response,
                    ...(response.text !== undefined
                      ? { value: response.text }
                      : {}),
                  })
                }
                onReading={async () => answer('unassessed')}
                onReveal={async () => {}}
              />
            )}
            <div className="entry08-actions personal08-footer">
              {v.hint && <p role="status" className="personal08-hint">{v.hint}</p>}
              {!voiceEnabled && (showReading || v.kind === 'info') && (
                <button disabled={busy} onClick={() => dispatch('personal_enable_voice')}>
                  <Mic size={18} /> Включить ответы голосом
                </button>
              )}
              {v.canRequestHint && <button disabled={busy} onClick={() => answer('help')}>
                Подсказка
              </button>}
              {v.kind === 'task' && <button disabled={busy} onClick={() => answer('skip')}>
                Пропустить
              </button>}
              <button disabled={busy} onClick={() => dispatch('personal_pause')}>
                <Pause size={18} /> Пауза
              </button>
            </div>
          </>
        )}
        {v.speechIssue && (
          <p className="entry08-status" role="status">
            {v.speechIssue.message}
          </p>
        )}
        {status && !v.speechIssue && (
          <p className="entry08-status" role="status">
            {status}
          </p>
        )}
        {error && (
          <p className="entry08-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
