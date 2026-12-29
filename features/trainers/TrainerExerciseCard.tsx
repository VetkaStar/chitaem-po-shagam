import TaskCardBody from '@/features/lesson/TaskCardBody';
import { focusTaskControl } from '../lesson/task-focus';
import AutoAdvance from '../../components/auto-advance';
import NextExerciseButton from '../../components/next-exercise-button';
import FeedbackMessage from '../../components/feedback-message';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowDown,
  ArrowUp,
  HelpCircle,
  RotateCcw,
  Volume2,
  Star,
  X,
  Image,
} from 'lucide-react';
import ExerciseHeader from '../../components/exercise-header';
import TaskInstruction from '../../components/task-instruction';
import { plural } from '../../lib/plural';
import type { Outcome, Submission } from '../../lib/curriculum/contracts';
import type { LessonModel } from '../lesson/use-lesson';
import { TaskRenderer } from '../curriculum/TaskRenderer';
import type { CurriculumController } from '../curriculum/controller';
import type { TaskPresentation } from '../curriculum/presentation';
import { CurriculumIllustration } from '../curriculum/CurriculumIllustration';
import type { TrainerSection } from './task-section';
import { exerciseLabels } from './exercise-labels';

export interface TrainerExerciseCardProps {
  section: TrainerSection;
  view: TaskPresentation;
  controller: CurriculumController;
  busy: boolean;
  sound: boolean;
  instructionSound?: boolean;
  speak: (text: string) => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
  onResult: (outcome: Outcome) => void;
  model: LessonModel;
  position: number;
  total: number;
  result?: Outcome;
  rewarded?: boolean;
  onNext: () => void;
  onRepeat: () => void;
}

/** The familiar lesson frame; the shared controller remains the grading owner. */
export default function TrainerExerciseCard({
  section,
  view,
  controller,
  busy,
  sound,
  instructionSound = sound,
  speak,
  run,
  onResult,
  model,
  position,
  total,
  result,
  rewarded,
  onNext,
  onRepeat,
}: TrainerExerciseCardProps) {
  const nextButton = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLElement>(null);
  const previousScroll = useRef(0);
  const [scrollDirection, setScrollDirection] = useState<'up' | 'down' | null>(null);
  const [stopped, setStopped] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  useLayoutEffect(() => {
    if (result && !busy) focusTaskControl(nextButton.current);
  }, [result, busy]);
  const [revision, setRevision] = useState(0);
  useLayoutEffect(() => {
    const body = card.current?.querySelector('.task-card-body');
    if (!body) return;
    body.scrollTop = hintOpen || result ? 0 : previousScroll.current;
    if (!hintOpen) previousScroll.current = 0;
  }, [hintOpen, result, revision, view.optionsRevealed, view.readingStageFinished, view.transformText]);
  useLayoutEffect(() => {
    const body = card.current?.querySelector('.task-card-body');
    const material = card.current?.querySelector('.task-card-material');
    if (!body || !material || result || hintOpen) {
      setScrollDirection(null);
      return;
    }
    const measure = () => {
      const end = body.scrollHeight - body.clientHeight;
      setScrollDirection(end < 12 ? null : body.scrollTop < end - 4 ? 'down' : 'up');
    };
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    observer.observe(material);
    body.addEventListener('scroll', measure);
    measure();
    return () => {
      observer.disconnect();
      body.removeEventListener('scroll', measure);
    };
  }, [result, hintOpen]);
  const { title, placeholder, textMaterial } = exerciseLabels(
    section,
    view.taskKind,
  );
  const settings = model.settings;
  const rest = settings.breakMinutes
    ? `Отдых через ${settings.breakMinutes} ${plural(settings.breakMinutes, ['минуту', 'минуты', 'минут'])}`
    : settings.breakEvery
      ? `Отдых через ${settings.breakEvery} ${plural(settings.breakEvery, ['задание', 'задания', 'заданий'])}`
      : 'Отдых по кнопке «Разминка»';
  const act = (action: () => Promise<unknown>) => {
    if (!busy) void run(action).catch(() => undefined);
  };
  const instructionAudio = (text: string) => {
    if (!busy && sound && instructionSound) speak(text);
  };
  const submit = (response: Submission['response']) =>
    run(async () => {
      const saved = await controller.answer({
        instanceId: view.instanceId,
        response,
      });
      const receipt = saved.profile.receipts[view.instanceId];
      if (receipt) onResult(receipt.outcome);
    });
  const materialAudio = () =>
    act(async () => {
      if (result) {
        speak(view.text);
        return;
      }
      const current = await controller.help({
        level: view.mode === 'listen' ? 0 : 1,
        targetAudio: true,
      });
      if (current?.kind === 'task') speak(current.text);
    });
  return (
    <section
      ref={card}
      data-trainer-kind={view.taskKind}
      data-trainer-result={result}
      className={
        'exercise task-card trainer-exercise ' +
        (section === 'syllables' ? 'syllable-parts-exercise ' : '') +
        (result === 'correct'
          ? 'success'
          : result === 'incorrect'
            ? 'error'
            : 'neutral')
      }
      aria-busy={busy}
      onPointerDownCapture={model.schedule.touch}
      onKeyDownCapture={model.schedule.touch}
    >
      <ExerciseHeader
        number={position + 1}
        total={total}
        completed={position}
        rest={rest}
      />
      <TaskCardBody className="task-card-body" aria-label="Содержимое задания">
        <div className="task-card-material" data-hint={hintOpen && !result}>
          <div className="task-line">
            {sound && instructionSound && (
              <button
                type="button"
                className="speak-button"
                disabled={busy}
                aria-label="Озвучить задание"
                onClick={() => instructionAudio(title)}
              >
                <Volume2 size={20} />
              </button>
            )}
            <h2>{title}</h2>
          </div>
          <TaskInstruction
            text={
              view.taskKind === 'compose' && section === 'syllables'
                ? 'Собери слог из букв по порядку. Затем прочитай его.'
                : view.taskInstruction || view.instruction
            }
            sound={sound && instructionSound}
            speak={instructionAudio}
          />
          <div
            className={
              'reading trainer-material' +
              (textMaterial ? ' trainer-text-material' : '')
            }
            aria-label={view.text}
            data-letters={Array.from(view.text).length}
          >
            {textMaterial
              ? view.text
              : Array.from(view.text).map((char, index) => (
                  <span
                    key={index}
                    className={
                      settings.color
                        ? /[аеёиоуыэюя]/iu.test(char)
                          ? 'vowel'
                          : /[а-яё]/iu.test(char)
                            ? 'consonant'
                            : ''
                        : ''
                    }
                  >
                    {char}
                  </span>
                ))}
          </div>
          {sound && (
            <div className="material-tools trainer-sample">
              <button
                type="button"
                className="pill-button sample"
                aria-label="Послушать образец"
                title="Послушать образец"
                disabled={busy}
                onClick={materialAudio}
              >
                <Volume2 size={16} /> <span>Послушать образец</span>
              </button>
            </div>
          )}
          {!result && view.canShowIllustration && !view.illustration && (
            <div className="material-tools trainer-popup">
              <button
                type="button"
                className="pill-button"
                aria-label="Показать картинку"
                title="Показать картинку"
                disabled={busy}
                onClick={() =>
                  act(() => controller.illustration(view.instanceId))
                }
              >
                <Image size={16} /> <span>Показать картинку</span>
              </button>
            </div>
          )}
          {view.illustration && (
            <CurriculumIllustration
              asset={view.illustration}
              busy={busy || !!result}
              onVariant={(variant) =>
                act(() => controller.illustration(view.instanceId, variant))
              }
            />
          )}
          <div className="trainer-response" hidden={!!result}>
            <TaskRenderer
              key={`${view.instanceId}:${revision}`}
              task={view}
              busy={busy}
              compactAudio
              compactControls
              compositionPlaceholder={
                section === 'syllables' ? 'Твой слог' : section === 'words' ? 'Твоё слово' : placeholder
              }
              submitLabel="Проверить · Enter"
              onSubmit={submit}
              onReading={(reading) =>
                run(() => controller.recordReading(view.instanceId, reading))
              }
              onReveal={() => run(() => controller.revealOptions())}
              onSpeak={
                sound
                  ? (questionId, optionId) =>
                      act(async () => {
                        const text = await controller.optionAudio(
                          view.instanceId,
                          questionId,
                          optionId,
                        );
                        speak(text);
                      })
                  : undefined
              }
            />
          </div>
        </div>
        {!result && hintOpen && view.hints.length > 0 && (
          <div className="hint-box">
            {sound && instructionSound && (
              <button
                type="button"
                className="speak-button"
                aria-label="Послушать подсказку"
                disabled={busy}
                onClick={() => instructionAudio(view.hints.join('. '))}
              >
                <Volume2 size={18} />
              </button>
            )}
            {view.hints.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
          </div>
        )}
        {result && (
          <>
            {rewarded && (
              <div className="success-badge" aria-hidden="true">
                <Star />
                <span>+1 звезда</span>
                <Star />
              </div>
            )}
            <FeedbackMessage
              kind={
                result === 'correct'
                  ? 'success'
                  : result === 'incorrect'
                    ? 'error'
                    : 'neutral'
              }
              text={
                result === 'correct'
                  ? textMaterial
                    ? 'Верно! Получилось!'
                    : `Верно! ${view.transformText ?? view.text}. Получилось!`
                  : result === 'skipped'
                    ? 'Задание пропущено.'
                    : 'Попробуем ещё раз.'
              }
              sound={sound && instructionSound}
              speaking={model.speaking}
              speak={speak}
            />
            <NextExerciseButton
              buttonRef={nextButton}
              onNext={result === 'incorrect' ? onRepeat : onNext}
              label={result === 'incorrect' ? 'Попробовать ещё раз' : 'Дальше'}
              disabled={busy}
              countdown={
                <AutoAdvance
                  inline
                  stopped={stopped}
                  enabled={settings.autoAdvance && result === 'correct'}
                  blocked={busy}
                  seconds={settings.autoAdvanceSeconds}
                  onNext={onNext}
                />
              }
            />
            {result === 'incorrect' && (
              <button disabled={busy} onClick={onNext}>
                Продолжить без повтора
              </button>
            )}
            {settings.autoAdvance && result === 'correct' && (
              <div className="auto-stop">
                <button
                  className="link-button"
                  disabled={stopped}
                  onClick={() => setStopped(true)}
                >
                  <X size={16} />
                  {stopped ? 'Автопереход остановлен' : 'Не переходить'}
                </button>
              </div>
            )}
          </>
        )}
      </TaskCardBody>
      <div className="exercise-footer task-card-actions">
        <button
          type="button"
          className="dock-side"
          aria-label="Повторить задание"
          disabled={busy}
          onClick={() => {
            previousScroll.current = 0;
            setHintOpen(false);
            model.stop();
            if (result) {
              onRepeat();
              return;
            }
            setRevision((value) => value + 1);
          }}
        >
          <RotateCcw size={16} /> <span className="label-long">Повторить задание</span>
          <span className="label-short">Повторить</span>
        </button>
        {!result && (
          <button
            type="button"
            className="dock-side"
            disabled={
              busy || (!hintOpen && !view.canRequestHint && !view.hints.length)
            }
            onClick={() => {
              if (hintOpen) setHintOpen(false);
              else {
                previousScroll.current = card.current?.querySelector('.task-card-body')?.scrollTop ?? 0;
                act(async () => {
                  if (view.canRequestHint)
                    await controller.hint(view.hints.length);
                  setHintOpen(true);
                });
              }
            }}
          >
            <HelpCircle size={16} />{' '}
            {hintOpen ? 'Скрыть подсказку' : 'Подсказка'}
          </button>
        )}
        {scrollDirection && (
          <button
            type="button"
            className="link-button trainer-scroll"
            onClick={() => {
              const body = card.current?.querySelector('.task-card-body');
              if (!body) return;
              body.scrollTop = scrollDirection === 'up' ? 0 : body.scrollTop + body.clientHeight * 0.8;
            }}
          >
            {scrollDirection === 'up' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
            {scrollDirection === 'up' ? 'К началу' : 'Ниже'}
          </button>
        )}
        {!result && (
          <button
            type="button"
            className="link-button trainer-skip"
            disabled={busy}
            onClick={() =>
              act(async () => {
                const saved = await controller.answer({
                  instanceId: view.instanceId,
                  disposition: 'skipped',
                });
                const receipt = saved.profile.receipts[view.instanceId];
                if (receipt) onResult(receipt.outcome);
              })
            }
          >
            Пропустить <ArrowRight size={16} />
          </button>
        )}
      </div>
    </section>
  );
}
