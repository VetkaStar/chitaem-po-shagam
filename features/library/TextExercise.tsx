'use client';

import TaskCardBody from '@/features/lesson/TaskCardBody';
import { focusTaskControl } from '../lesson/task-focus';
import { browserStorage } from '../../lib/progress/profile-storage';
import RetainedTextFrame, { TextSaveNoticeContext } from './RetainedTextFrame';
import { RetryGroup } from '../free-practice/retry-group';
import TextReadingViewport from './TextReadingViewport';
import TextDisplayControls from '../lesson/TextDisplayControls';
import { illustrationSources } from '@/content/illustration-sources';
import {
  illustrationSizes,
  useIllustrationPreload,
} from '@/components/use-illustration-preload';
import ExerciseHeader from '@/components/exercise-header';
import CompletionCelebration from '@/components/completion-celebration';
import PracticeMenu from '@/components/practice-menu';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import AutoAdvanceSettings from '@/components/auto-advance-settings';
import AutoAdvance from '@/components/auto-advance';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { BookOpen, Mic, MessageCircle, Keyboard, Volume2, RotateCcw, Image as PictureIcon, X } from 'lucide-react';
import type { ReadingText } from '@/content/reading-library';
import type { LessonModel } from '../lesson/use-lesson';
import { shuffled } from '@/lib/session';
import { checkTextWriting, readingLetters } from '@/lib/text-practice';
import ReadingGuide from '../lesson/ReadingGuide';
import ReadingGuideControls from '../lesson/ReadingGuideControls';
import { letterOffset, firstUnreadSource } from '@/lib/reading-guide';
import { useTextMicrophone } from './use-text-microphone';
import TaskInstruction from '@/components/task-instruction';
import { guideParts } from '@/lib/reading-guide';
import IllustrationGallery from '@/components/illustration-gallery';
import { textIllustrations } from '@/content/illustrations';
import {
  freeMaterialReady,
  subscribeMaterialReady,
} from '../free-practice/material-ready';
import { useFreeExposure } from '@/features/free-practice/use-free-exposure';
import AdditionalQuestions, {
  QuestionSource,
  useAdditionalQuestions,
} from './AdditionalQuestions';
import AnswerSettings from '../answers/AnswerSettings';
import {readOptions,type TextMode as Mode,type TextStep} from './text-progress';
import { textDestination, topicNames } from '../../lib/topics';
export default function TextExercise({
  micSession,
  roundAwards,
  initialStep, initialMode, onCheckpoint, onModeChange,
  seriesEnd, allFinished, onRepeatSeries, onNextTopic,
  textPicker,
  item,
  model,
  onBack,
  onNext,
  onComplete,
  taskNumber = 1,
  taskTotal = 1,
  completedTasks = 0,
}: {
  micSession?: { current: boolean };
  roundAwards?: { current: Set<string> };
  initialStep?: TextStep;
  initialMode?: Mode;
  onCheckpoint?: (value:TextStep)=>void;
  onModeChange?: (mode:Mode)=>TextStep | undefined;
  seriesEnd?: boolean;
  allFinished?: boolean;
  onRepeatSeries?: ()=>void;
  onNextTopic?: ()=>void;
  textPicker?: ReactNode;
  item: ReadingText;
  model: LessonModel;
  onBack: () => void;
  onNext?: () => void;
  onComplete?: () => void;
  taskNumber?: number;
  taskTotal?: number;
  completedTasks?: number;
}) {
  const [noticeTarget, setNoticeTarget] = useState<HTMLDivElement | null>(null);
  const saveRetries = useRef(new Set<() => void>());
  const allMaterialReady = useSyncExternalStore(
    subscribeMaterialReady,
    freeMaterialReady,
    () => false,
  );
  const [visiblePassages, setVisiblePassages] = useState<{
    key: string;
    texts: string[];
  }>({ key: '', texts: [] });
  function speak(text: string) {
    if (freeMaterialReady()) model.speak(text);
  }
  useIllustrationPreload(textIllustrations[item.id], item.lineIllustrations);
  const [optionsAtStart]=useState(readOptions);
  const [mode, setMode] = useState<Mode>(initialMode ?? optionsAtStart.mode),
    [ask, setAsk] = useState(optionsAtStart.ask);
  const [preparationOpen, setPreparationOpen] = useState(false);
  const preparationTexts = preparationOpen && item.preparation
    ? [
        ...item.preparation.words.flatMap(({ word, parts }) => [word, ...parts]),
        item.preparation.note,
      ]
    : [];
  const preparationExposure = useFreeExposure({
    texts: preparationTexts,
    promptedTexts: preparationTexts,
  });
  const additional = useAdditionalQuestions(item.kind, model.settings.unit);
  const showingAdditional =
    mode === 'questions' && additional.available && additional.selected;
  const [line, setLine] = useState(initialStep?.line ?? 0),
    [accepted, setAccepted] = useState(initialStep?.accepted ?? false),
    [question, setQuestion] = useState(initialStep?.question ?? false),
    [done, setDone] = useState(initialStep?.done ?? false);
  const [answer, setAnswer] = useState(mode === 'write' && initialStep?.accepted ? item.lines[initialStep.line] : ''),
    [attempts, setAttempts] = useState(0),
    [message, setMessage] = useState(''),
    [mic, setMicState] = useState(micSession?.current ?? false);
  function setMic(value: boolean | ((previous: boolean) => boolean)) {
    setMicState((previous) => {
      const next = typeof value === 'function' ? value(previous) : value;
      if (micSession) micSession.current = next;
      return next;
    });
  }
  const [readStart, setReadStart] = useState(0);
  const [authorizedTarget, setAuthorizedTarget] = useState('');
  const targetKey = item.id + ':' + mode + ':' + line;
  const [readLines, setReadLines] = useState<number[]>(initialStep?.readLines ?? []);
  const covered = useRef(new Set<number>());
  const [selectionEpoch, setSelectionEpoch] = useState(0);
  const [hint, setHint] =
    useState<ReturnType<typeof checkTextWriting>['hint']>();
  const localAwards = useRef(new Set<string>()),
    awarded = roundAwards ?? localAwards,
    nextButton = useRef<HTMLButtonElement>(null),
    input = useRef<HTMLTextAreaElement>(null);
  const [pictureOpen, setPictureOpen] = useState(false);
  const pictureExposure = useFreeExposure({
    promptedTexts:
      pictureOpen && visiblePassages.key === targetKey
        ? visiblePassages.texts
        : [],
  });
  const options = useMemo(() => shuffled(item.options), [item]);
  const saveStep=useEffectEvent((value:TextStep)=>onCheckpoint?.(value));
  useEffect(()=>{
    saveStep({line,accepted,question,done,readLines});
  },[mode,line,accepted,question,done,readLines]);
  useEffect(() => {
    try {
      browserStorage.setItem(
        'reading-text-options-v1',
        JSON.stringify({ mode, ask }),
      );
    } catch {}
  }, [mode, ask]);
  const hide = useEffectEvent(() => {
    if (document.hidden) setMic(false);
  });
  const stopOnLeave = useEffectEvent(() => model.stop());
  useEffect(() => {
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stopOnLeave();
    };
  }, []);
  function finish() {
    if (!freeMaterialReady()) return;
    setDone(true);
    onComplete?.();
    setMessage('Молодец! Задание выполнено.');
    const receipt = item.id + ':' + mode;
    if (!awarded.current.has(receipt)) {
      awarded.current.add(receipt);
      model.awardReadingText(receipt, item.title, mode);
    }
  }
  const showQuestion = mode === 'questions' || question;
  const readingFocus = model.settings.readingFocus ?? 'word';
  const readingHelp =
    !showQuestion &&
    mode === 'read' &&
    (model.settings.color || model.settings.readingFocus === 'syllable');
  const questionHint =
    !done && message.startsWith('Давай найдём ответ в тексте. ');
  const exposure = useFreeExposure(
    !showingAdditional
      ? {
          texts: [
            item.title,
            ...(!done && showQuestion ? [item.question, ...options] : []),
            ...(!done ? [message] : []),
            ...(!done && !showQuestion && mode === 'write' && hint
              ? [hint.cells.map((cell) => cell.after || cell.before).join('')]
              : []),
          ],
          promptedTexts: [
            ...(!done && !showQuestion && mode === 'write' && hint
              ? [item.lines[line]]
              : []),
            ...(questionHint ? [item.hint] : []),
          ],
        }
      : {},
  );
  const speech = useTextMicrophone(
    item.lines[line].slice(readStart),
    readStart + ':' + selectionEpoch + ':' + item.id + ':' + mode + ':' + line,
    authorizedTarget === targetKey &&
      mic &&
      !preparationOpen &&
      mode === 'read' &&
      !accepted &&
      !question &&
      !done &&
      !model.parent &&
      !model.paused &&
      !model.rest &&
      !model.speaking &&
      model.settings.micConsent,
    model.settings.micDevice,
    () => {
      if (preparationOpen || !freeMaterialReady() || authorizedTarget !== targetKey) return;
      const start = letterOffset(item.lines[line], readStart);
      for (let i = start; i < readingLetters(item.lines[line]).length; i++)
        covered.current.add(i);
      const missing = firstUnreadSource(item.lines[line], covered.current);
      if (missing !== null) {
        setReadStart(missing);
        setSelectionEpoch((n) => n + 1);
        setMessage('Эта часть прочитана! Теперь прочитаем пропущенное начало.');
      } else {
        setAccepted(true);
        setReadLines((v) => [...new Set([...v, line])]);
        setMessage('Строка прочитана!');
      }
    },
    () => {
      setMic(false);
      model.setPaused(true);
    },
    model.settings,
    () => !preparationOpen && freeMaterialReady() && authorizedTarget === targetKey,
  );
  const helpExposure = useFreeExposure(
    showingAdditional
      ? {}
      : {
          promptedTexts:
            mode === 'read' && !showQuestion && speech.needsHelp && !accepted
              ? [
                  guideParts(item.lines[line], readingFocus).find(
                    (p) =>
                      p.letters &&
                      letterOffset(item.lines[line], p.end) >
                        letterOffset(item.lines[line], readStart) +
                          speech.progress,
                  )?.text ?? '',
                ]
              : [],
        },
  );
  const ready =
    !showingAdditional && exposure.ready && helpExposure.ready;
  // On short phones, reveal newly requested help inside the card only.
  useLayoutEffect(() => {
    if (!ready) return;
    const body = noticeTarget?.closest<HTMLElement>('.text-task-body');
    if (!body || body.scrollHeight <= body.clientHeight) return;
    body.scrollTop = pictureOpen || message ? body.scrollHeight : 0;
  }, [noticeTarget, ready, pictureOpen, message, mode]);
  const canAnswer = !preparationOpen && allMaterialReady && ready &&
    (showQuestion || authorizedTarget === targetKey);
  useEffect(() => {
    if (!canAnswer) return;
    if (accepted) focusTaskControl(nextButton.current);
    else if (mode === 'write') focusTaskControl(input.current);
  }, [canAnswer, accepted, mode, line]);
  useEffect(() => {
    if (preparationOpen || !ready || !allMaterialReady || authorizedTarget !== targetKey) return;
    const start = letterOffset(item.lines[line], readStart);
    for (let i = start; i < start + speech.progress; i++)
      covered.current.add(i);
    if (
      speech.progress > 0 &&
      !accepted &&
      firstUnreadSource(item.lines[line], covered.current) === null
    ) {
      setAccepted(true);
      setReadLines((v) => [...new Set([...v, line])]);
      setMessage('Строка прочитана!');
    }
  }, [
    ready,
    allMaterialReady,
    authorizedTarget,
    preparationOpen,
    targetKey,
    speech.progress,
    line,
    readStart,
    accepted,
    item.lines,
  ]);
  const advance = useEffectEvent(() => next());
  useEffect(() => {
    if (
      !ready ||
      !allMaterialReady ||
      model.settings.textFlow !== 'auto' ||
      mode !== 'read' ||
      !accepted ||
      done ||
      question ||
      preparationOpen ||
      model.parent ||
      model.paused ||
      model.rest ||
      model.speaking
    )
      return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      if (!document.hidden && document.hasFocus())
        timer = setTimeout(() => {
          if (!document.hidden && document.hasFocus()) {
            if (document.querySelector('.practice-menu[open]')) arm();
            else advance();
          }
        }, 600);
    };
    arm();
    document.addEventListener('visibilitychange', arm);
    window.addEventListener('focus', arm);
    window.addEventListener('blur', arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', arm);
      window.removeEventListener('focus', arm);
      window.removeEventListener('blur', arm);
    };
  }, [
    ready,
    allMaterialReady,
    accepted,
    done,
    question,
    preparationOpen,
    line,
    mode,
    model.settings.textFlow,
    model.parent,
    model.paused,
    model.rest,
    model.speaking,
  ]);
  function choosePart(source: number) {
    setReadStart(source);
    setSelectionEpoch((n) => n + 1);
    setAccepted(false);
    setMessage('Читай с выбранного места. Все части строки нужно прочитать.');
  }
  function chooseLine(index: number) {
    setLine(index);
    setReadStart(0);
    setSelectionEpoch((n) => n + 1);
    covered.current.clear();
    setAccepted(readLines.includes(index));
    setMessage('');
  }
  function changeMode(value: Mode) {
    if (value === mode) return;
    model.stop();
    setMic(false);
    setPreparationOpen(false);
    additional.setSelected(false);
    // Keep the text viewport mounted. Switching mode must not replace a
    // recorded passage with a blank loading card or discard a first keypress.
    const saved = onModeChange?.(value);
    setMode(value);
    setLine(saved?.line ?? 0);
    setReadStart(0);
    setReadLines(saved?.readLines ?? []);
    setSelectionEpoch(n=>n+1);
    covered.current.clear();
    setAccepted(saved?.accepted ?? false);
    setQuestion(saved?.question ?? false);
    setDone(saved?.done ?? false);
    setAnswer(value === 'write' && saved?.accepted ? item.lines[saved.line] : '');
    setAttempts(0);
    setHint(undefined);
    setMessage('');
  }
  function repeatExercise() {
    model.stop();
    setSelectionEpoch((n) => n + 1);
    setLine(0);
    setReadStart(0);
    setReadLines([]);
    covered.current.clear();
    setQuestion(false);
    setAccepted(false);
    setDone(false);
    setAnswer('');
    setAttempts(0);
    setHint(undefined);
    setMessage('Попробуем это задание ещё раз.');
  }
  const nextLine = mode === 'read'
    ? item.lines.findIndex((_, i) => !readLines.includes(i))
    : line + 1;
  const hasNextLine = nextLine >= 0 && nextLine < item.lines.length;
  function next() {
    if (preparationOpen || !accepted || !freeMaterialReady()) return;
    if (hasNextLine) {
      setLine(nextLine);
      setReadStart(0);
      covered.current.clear();
      setSelectionEpoch((n) => n + 1);
      setAccepted(false);
      setAnswer('');
      setAttempts(0);
      setHint(undefined);
      setMessage('');
    } else if (mode === 'read' && ask) {
      setQuestion(true);
      setMessage('Текст прочитан. Теперь ответь на вопрос.');
    } else finish();
  }
  function check() {
    if (!freeMaterialReady()) return;
    if (accepted) {
      next();
      return;
    }
    if (!answer.trim()) return;
    const result = checkTextWriting(answer, item.lines[line], attempts + 1);
    setAttempts((n) => n + 1);
    setMessage(result.message);
    setHint(result.hint);
    if (result.correct) setAccepted(true);
  }

  const questionSource = mode === 'questions' && additional.available && (
    <QuestionSource
      selected={showingAdditional}
      onChange={(selected) => {
        model.stop();
        setMic(false);
        additional.setSelected(selected);
      }}
    />
  );
  return (
    <RetryGroup.Provider value={saveRetries.current}>
    <TextSaveNoticeContext.Provider value={noticeTarget}>
      <RetainedTextFrame
        ready={showingAdditional || ready}
        blocker={!exposure.ready ? exposure.blocker : helpExposure.blocker}
        initial={
          <>
            <div className="text-controls-space" aria-hidden="true" />
            <div className="exercise task-card text-exercise text-loading" aria-busy="true" />
          </>
        }
      >
        <div className="lesson-controls">
          <div
            className="mode-list text-mode-list"
            role="group"
            aria-label="Режим работы с текстом"
          >
            {(
              [
                ['read', 'Читаю'],
                ['questions', 'Отвечаю'],
                ['write', 'Пишу'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={mode === value}
                data-active={mode === value ? '' : undefined}
                onClick={() => changeMode(value)}
              >
                {value === 'read' ? (
                  <Mic size={16} />
                ) : value === 'questions' ? (
                  <MessageCircle size={16} />
                ) : (
                  <Keyboard size={16} />
                )}{' '}
                {label}
              </button>
            ))}
          </div>
          {showingAdditional && textPicker ? (
            <span className="text-picker-space" aria-hidden="true" />
          ) : textPicker}
          {!showingAdditional && item.preparation && (
            <details
              className="practice-menu"
              name="text-library-material-menu"
              data-text-preparation={item.id}
              open={preparationOpen}
              onToggle={(event) => {
                const open = event.currentTarget.open;
                if (open === preparationOpen) return;
                model.stop();
                setMic(false);
                setPreparationOpen(open);
              }}
            >
              <summary>
                <BookOpen size={17} />
                <span>Подготовка к тексту</span>
              </summary>
              <div className="practice-menu-panel">
                {preparationOpen &&
                  (preparationExposure.ready ? (
                    <>
                      <p>
                        Взрослому: выбор темы не подтверждает освоение букв и
                        слогов. Подготовьте слова и варианты ответа, затем
                        закройте меню и перейдите к тексту.
                      </p>
                      <p>{item.preparation.note}</p>
                      <ul>
                        {item.preparation.words.map(({ word, parts }) => (
                          <li key={word}>
                            {parts.join(' + ')} = {word}
                          </li>
                        ))}
                      </ul>
                      <p>
                        Вопрос читает взрослый или диктор. Это вопрос по смыслу,
                        а не проверка самостоятельного чтения вопроса.
                      </p>
                    </>
                  ) : preparationExposure.blocker)}
              </div>
            </details>
          )}
          {showingAdditional ? (
            <AnswerSettings model={model} />
          ) : (
            <PracticeMenu>
              <AutoAdvanceSettings model={model} />{' '}
              <TextDisplayControls model={model} />
              <p>
                Взрослому: речь распознаётся на устройстве. Голос не
                отправляется и не сохраняется.
              </p>
              <TaskInstruction
                text={
                  showQuestion
                    ? mode === 'read'
                      ? 'Текст прочитан. Теперь ответь на вопрос.'
                      : 'Прочитай текст и выбери ответ на вопрос.'
                    : mode === 'write'
                      ? 'Перепиши текущую строку. Затем нажми «Проверить» или Enter.'
                      : 'Включи микрофон и читай с выделенной строки. Можно не спешить; прочитанное начало сохраняется.'
                }
                sound={model.settings.sound}
                speak={speak}
              />
              {mode === 'read' && (
                <label className="text-question-option">
                  <input
                    type="checkbox"
                    checked={ask}
                    onChange={(e) => setAsk(e.target.checked)}
                  />{' '}
                  Задать вопрос после прочтения
                </label>
              )}
              {mode === 'read' && !showQuestion && !done && (
                <>
                  <div className="text-flow-controls">
                    <label>
                      Чтение{' '}
                      <select
                        aria-label="Ведение по тексту"
                        value={model.settings.textFlow}
                        onChange={(e) =>
                          model.update(
                            'textFlow',
                            e.target.value as 'auto' | 'manual',
                          )
                        }
                      >
                        <option value="auto">Автоматическое</option>
                        <option value="manual">Ручное</option>
                      </select>
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={model.settings.showFullText !== false}
                        onChange={(e) =>
                          model.update('showFullText', e.target.checked)
                        }
                      />
                      Показать весь текст
                    </label>
                  </div>
                  <ReadingGuideControls
                    model={model}
                    wordOnly={item.lines.length === 1}
                  />

                  {item.lines.length > 1 &&
                    model.settings.textFlow !== 'auto' && (
                      <div
                        className="reading-line-picker"
                        aria-label="Выбор строки"
                      >
                        {item.lines.map((_, i) => (
                          <button
                            key={i}
                            aria-current={line === i ? 'step' : undefined}
                            onClick={() => chooseLine(i)}
                          >
                            Строка {i + 1}
                            {readLines.includes(i) ? ' ✓' : ''}
                          </button>
                        ))}
                      </div>
                    )}
                </>
              )}
            </PracticeMenu>
          )}
        </div>
        {showingAdditional ? (
          <div className="text-additional">
            {questionSource}
            <AdditionalQuestions model={model} />
          </div>
        ) : (
          <div
            className="exercise task-card text-exercise"
            data-text-mode={done ? 'done' : showQuestion ? 'questions' : mode}
          >
            <ExerciseHeader
              number={taskNumber}
              total={taskTotal}
              completed={completedTasks}
              label={done && seriesEnd?'Серия пройдена':undefined}
            />
            <TaskCardBody
              className="task-card-body text-task-body"
              aria-label="Текст и задание"
            >
              {questionSource}
              <div className="task-card-material" hidden={done}>
                <div className="text-title-row">
                  {showQuestion && !pictureOpen && (
                    <div className="text-save-slot" ref={setNoticeTarget} />
                  )}
                  <h2 className="spoken-heading">
                    {model.settings.sound && (
                      <button
                        className="speak-button"
                        aria-label="Послушать название текста"
                        disabled={model.speaking}
                        onClick={() => speak(item.title)}
                      >
                        <Volume2 size={18} />
                      </button>
                    )}
                    <span>{item.title}</span>
                  </h2>
                  {(textIllustrations[item.id] ||
                    item.lineIllustrations?.length) && (
                    <details
                      className="text-illustration"
                      key={item.id}
                      open={pictureOpen}
                      onToggle={(event) =>
                        setPictureOpen(event.currentTarget.open)
                      }
                    >
                      <summary
                        aria-label={pictureOpen ? 'Скрыть картинку к тексту' : 'Показать картинку к тексту'}
                        title={pictureOpen ? 'Скрыть картинку к тексту' : 'Показать картинку к тексту'}
                        onClick={(event) => {
                          if (
                            !model.settings.motion ||
                            !window.matchMedia('(max-width: 899px)').matches ||
                            window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
                            !document.startViewTransition
                          ) return;
                          event.preventDefault();
                          const surface = event.currentTarget.closest('.text-exercise')
                            ?.querySelector<HTMLElement>('.text-reading-scroll');
                          if (!surface) { setPictureOpen(!pictureOpen); return; }
                          surface.dataset.textPictureTransition = 'true';
                          document.documentElement.dataset.textPictureTransition = 'true';
                          const transition = document.startViewTransition(() => {
                            flushSync(() => setPictureOpen(!pictureOpen));
                          });
                          const cleanup = () => {
                            delete surface.dataset.textPictureTransition;
                            delete document.documentElement.dataset.textPictureTransition;
                          };
                          void transition.finished.then(cleanup, cleanup);
                        }}
                      >
                        {pictureOpen ? <X aria-hidden="true" size={18} /> : <PictureIcon aria-hidden="true" size={18} />}
                        <span>{pictureOpen ? 'Скрыть картинку' : 'Показать картинку к тексту'}</span>
                      </summary>
                      {pictureOpen && (
                        <RetainedTextFrame
                          key={`${item.id}:${line}`}
                          ready={
                            pictureExposure.ready &&
                            visiblePassages.key === targetKey &&
                            visiblePassages.texts.length > 0
                          }
                          blocker={pictureExposure.blocker}
                        >
                          {item.lineIllustrations?.[line] ? (
                            <div className="illustration-gallery illustration-landscape">
                              <img
                                className="reviewed-illustration"
                                src={item.lineIllustrations[line].src + '?v=2'}
                                srcSet={
                                  illustrationSources[
                                    item.lineIllustrations[line].src
                                  ]
                                }
                                sizes={illustrationSizes('scene-story')}
                                loading="eager"
                                decoding="async"
                                alt={item.lineIllustrations[line].alt}
                                width={560}
                                height={315}
                              />
                            </div>
                          ) : (
                            <IllustrationGallery
                              assetId={textIllustrations[item.id]}
                            />
                          )}
                        </RetainedTextFrame>
                      )}
                    </details>
                  )}
                </div>
                <div className="text-status-row">
                  {!showQuestion && (
                    <p className="text-line-status">
                      Строка {line + 1} из {item.lines.length} ·{' '}
                      {mode === 'write' ? 'Перепиши строку' : 'Прочитай вслух'}
                    </p>
                  )}
                  {(!showQuestion || pictureOpen) && (
                    <div className="text-save-slot" ref={setNoticeTarget} />
                  )}
                </div>
                <TextReadingViewport
                  key={item.id}
                  lines={item.lines}
                  enabled={!done}
                  activeLine={line}
                  activeOffset={
                    guideParts(item.lines[line], 'word').find(
                      (p) =>
                        p.letters &&
                        letterOffset(item.lines[line], p.end) >
                          letterOffset(item.lines[line], readStart) +
                            Math.max(
                              speech.progress,
                              speech.previewProgress ?? 0,
                            ),
                    )?.start ?? Math.max(readStart, item.lines[line].length - 1)
                  }
                  targetKey={targetKey}
                  onTargetReady={setAuthorizedTarget}
                  onVisibleTexts={setVisiblePassages}
                  fontSize={model.settings.textFontSize ?? 28}
                  sound={model.settings.sound}
                  presentation={model.settings.textPresentation ?? 'scroll'}
                  fullText={
                    showQuestion || model.settings.showFullText !== false
                  }
                  prompted={readingHelp || speech.needsHelp ? [line] : []}
                  progressKey={`${readStart}:${speech.progress}:${speech.previewProgress}`}
                  renderLine={(i, start, end) => {
                    const text = item.lines[i].slice(start, end);
                    return (
                      <div
                        key={`${i}:${start}`}
                        data-source-start={start}
                        data-source-end={end}
                        data-source-line={i}
                        className={
                          'full-text-line' + (i === line ? ' active-line' : '')
                        }
                      >
                        {model.settings.sound && (
                          <button
                            className="quiet"
                            aria-label={
                              i === line
                                ? 'Послушать строку'
                                : `Послушать строку ${i + 1}`
                            }
                            onClick={() => {
                              setMic(false);
                              speak(text);
                            }}
                          >
                            <Volume2 size={18} />
                          </button>
                        )}
                        {i === line && mode === 'read' && !showQuestion ? (
                          <ReadingGuide
                            text={text}
                            color={model.settings.color}
                            focus={readingFocus}
                            highlight={
                              model.settings.readingHighlight !== false ||
                              speech.needsHelp
                            }
                            progress={
                              letterOffset(item.lines[i], readStart) -
                              letterOffset(item.lines[i], start) +
                              Math.max(
                                speech.progress,
                                speech.previewProgress ?? 0,
                              )
                            }
                            onSelect={(source) => choosePart(start + source)}
                          />
                        ) : (
                          <span>{text}</span>
                        )}
                      </div>
                    );
                  }}
                />
                {!showQuestion && (
                  <>
                    {mode === 'read' && speech.needsHelp && !accepted && (
                      <div className="text-error-place" role="status">
                        {readingFocus === 'syllable'
                          ? 'Продолжи со слога «'
                          : readingFocus === 'line'
                            ? 'Продолжи строку «'
                            : 'Продолжи со слова «'}
                        {
                          guideParts(item.lines[line], readingFocus).find(
                            (p) =>
                              p.letters &&
                              letterOffset(item.lines[line], p.end) >
                                letterOffset(item.lines[line], readStart) +
                                  speech.progress,
                          )?.text
                        }
                        ».
                        {speech.progress > 0 &&
                          ' Прочитанное начало сохранено.'}
                      </div>
                    )}
                  </>
                )}
                <div
                  className="text-task-controls"
                  inert={!canAnswer}
                >
                  {!done && showQuestion ? (
                    <>
                      <h3 className="spoken-heading">
                        {model.settings.sound && (
                          <button
                            aria-label="Послушать вопрос"
                            onClick={() => speak(item.question)}
                          >
                            <Volume2 size={18} />
                          </button>
                        )}
                        <span>
                          {item.question}
                        </span>
                      </h3>
                      <div className="text-options">
                        {options.map((option) => (
                          <span className="answer-option" key={option}>
                            {model.settings.sound && (
                              <button
                                className="quiet"
                                aria-label={`Послушать ответ: ${option}`}
                                onClick={() => speak(option)}
                              >
                                <Volume2 size={18} />
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (!canAnswer || !freeMaterialReady()) return;
                                if (option === item.answer) finish();
                                else
                                  setMessage(
                                    'Давай найдём ответ в тексте. ' + item.hint,
                                  );
                              }}
                            >
                              {option}
                            </button>
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    !done && (
                      <>
                        {mode === 'read' && !accepted && (
                          <>
                            <progress
                              className="text-read-progress"
                              aria-label="Прочитанная часть строки"
                              max={readingLetters(item.lines[line]).length}
                              value={
                                letterOffset(item.lines[line], readStart) +
                                speech.progress
                              }
                            />
                            {mic && (
                              <>
                                <meter
                                  min={0}
                                  max={1}
                                  value={speech.level}
                                  aria-label="Уровень микрофона"
                                />
                                <p role="status">{speech.status}</p>
                              </>
                            )}
                            {!model.settings.micConsent ? (
                              <div className="text-mic-consent">
                                <button
                                  className="task-card-primary"
                                  onClick={() => {
                                    model.update('micConsent', true);
                                    setMic(true);
                                  }}
                                >
                                  Разрешить микрофон и начать
                                </button>
                              </div>
                            ) : (
                              <button
                                className="primary task-card-primary"
                                onClick={() => setMic((v) => !v)}
                              >
                                {mic
                                  ? 'Выключить микрофон'
                                  : 'Начать чтение с микрофоном'}
                              </button>
                            )}
                            <details>
                              <summary>Проверить вместе со взрослым</summary>
                              <button
                                onClick={() => {
                                  setAccepted(true);
                                  setReadLines((v) => [
                                    ...new Set([...v, line]),
                                  ]);
                                  setMessage(
                                    'Строка прочитана вместе со взрослым.',
                                  );
                                }}
                              >
                                Строка прочитана верно
                              </button>
                            </details>
                          </>
                        )}
                        {mode === 'write' && (
                          <>
                            <label className="text-writing-label">
                              Твоя строка
                              <textarea
                                aria-label="Твоя строка"
                                ref={input}
                                rows={3}
                                value={answer}
                                disabled={accepted || !canAnswer}
                                onChange={(e) => {
                                  setAnswer(e.target.value);
                                  setHint(undefined);
                                }}
                                onKeyDown={(e) => {
                                  if (
                                    e.key === 'Enter' &&
                                    !e.shiftKey &&
                                    !e.repeat &&
                                    !e.nativeEvent.isComposing
                                  ) {
                                    e.preventDefault();
                                    check();
                                  }
                                }}
                              />
                            </label>
                            {hint && (
                              <div
                                className="text-typo"
                                aria-label="Подсказка по буквам"
                              >
                                {hint.cells.map((cell, i) => (
                                  <span
                                    key={i}
                                    className={cell.changed ? 'changed' : ''}
                                  >
                                    {cell.changed
                                      ? `${cell.before || '□'} → ${cell.after || 'убрать'}`
                                      : cell.before}
                                  </span>
                                ))}
                              </div>
                            )}
                            {!accepted && (
                              <button
                                className="primary task-card-primary"
                                onClick={check}
                                disabled={!answer.trim()}
                              >
                                Проверить · Enter
                              </button>
                            )}
                            <p className="muted">
                              Регистр и пунктуацию не проверяем.
                            </p>
                          </>
                        )}
                        {accepted && (
                          <button
                            className="primary task-card-primary"
                            ref={nextButton}
                            onKeyDown={(e) => {
                              if (e.repeat) e.preventDefault();
                            }}
                            onClick={next}
                          >
                            {hasNextLine
                              ? 'Следующая строка →'
                              : mode === 'read' && ask
                                ? 'Ответить на вопрос →'
                                : 'Завершить →'}
                            <AutoAdvance
                              key={`${line}-${question}`}
                              inline
                              enabled={
                                model.settings.autoAdvance &&
                                (mode !== 'read' ||
                                  model.settings.textFlow !== 'auto')
                              }
                              seconds={model.settings.autoAdvanceSeconds}
                              blocked={
                                !allMaterialReady ||
                                preparationOpen ||
                                model.parent ||
                                model.paused ||
                                model.rest ||
                                model.speaking
                              }
                              onNext={next}
                            />
                          </button>
                        )}
                      </>
                    )
                  )}
                </div>
              </div>
              {done && (
                <div className="completion text-success" role="status">
                  <CompletionCelebration motion={model.settings.motion} />
                  <h2>{seriesEnd ? 'Серия пройдена!' : 'Задание выполнено!'}</h2>
                  <p>{seriesEnd
                    ? (allFinished ? 'Все тексты темы пройдены в этом режиме.' : 'В этой теме остались ещё тексты.')
                    : item.title}</p>
                  {seriesEnd && <button className="text-button series-more" onClick={allFinished ? onRepeatSeries : onNext}>
                    {allFinished ? 'Пройти тему заново' : 'Ещё тексты этой темы'}
                  </button>}
                </div>
              )}
              {!done &&
                message &&
                message !== 'Текст прочитан. Теперь ответь на вопрос.' && (
                  <div className="spoken-feedback">
                    {model.settings.sound && (
                      <button
                        className="speak-button"
                        aria-label="Послушать пояснение"
                        disabled={model.speaking}
                        onClick={() => speak(message)}
                      >
                        <Volume2 size={18} />
                      </button>
                    )}
                    <p role="status">{message}</p>
                  </div>
                )}
            </TaskCardBody>
            <div className="task-card-actions">
              <button className="text-button" onClick={repeatExercise}>
                <RotateCcw size={16} />
                Повторить задание
              </button>
              {!done && !allFinished && (
                <button className="text-button" onClick={onBack}>
                  Пропустить →
                </button>
              )}
              {done && seriesEnd && <button
                className="primary task-card-primary"
                onClick={onNextTopic}
              >{topicNames[model.settings.unit+1] ? 'Следующая тема' : textDestination(item.kind).label} →</button>}
              {done && !seriesEnd && (
                <button
                  className="primary task-card-primary"
                  onClick={onNext ?? onBack}
                >
                  Следующий текст →
                  <AutoAdvance
                    inline
                    enabled={model.settings.autoAdvance}
                    seconds={model.settings.autoAdvanceSeconds}
                    blocked={
                      !ready ||
                      !allMaterialReady ||
                      model.parent ||
                      model.paused ||
                      model.rest ||
                      model.speaking
                    }
                    onNext={onNext ?? onBack}
                  />
                </button>
              )}
            </div>
          </div>
        )}
      </RetainedTextFrame>
    </TextSaveNoticeContext.Provider>
    </RetryGroup.Provider>
  );
}
