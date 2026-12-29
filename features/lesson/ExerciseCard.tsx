'use client';

import TaskCardBody from '@/features/lesson/TaskCardBody';
import { focusTaskControl } from './task-focus';
import { letterCue } from './letter-practice';
import { FreeExposureFrame } from '../free-practice/FreeExposureFrame';
import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Star, Volume2, X } from 'lucide-react';
import { useIllustrationPreload } from '@/components/use-illustration-preload';
import TaskInstruction from '@/components/task-instruction';
import CompletionCelebration from '@/components/completion-celebration';
import AutoAdvance from '@/components/auto-advance';
import IllustrationGallery from '@/components/illustration-gallery';
import ExerciseHeader from '@/components/exercise-header';
import { wordIllustrations, pictureExamples } from '@/content/illustrations';
import { wordParts } from '@/content/word-bank';
import { availableBridges } from '@/content/word-bridges';
import { levels } from '@/lib/learning';
import { nextTopic } from '@/lib/topics';
import { useFreeExposure } from '@/features/free-practice/use-free-exposure';
import { plural } from '@/lib/plural';
import ExerciseVoiceMonitor, { microphonePrompt } from './ExerciseVoiceMonitor';
import ExerciseFeedback from './ExerciseFeedback';
import ExerciseActions from './ExerciseActions';
import ExerciseMaterial from './ExerciseMaterial';
import ExerciseAnswerInput from './ExerciseAnswerInput';
import WordBridge from './WordBridge';
import FamilySelector from './FamilySelector';
import type { LessonModel } from './use-lesson';
import type { ExerciseModel } from './exercise-types';

const partsHelp = 'Читай по слогам. Потом соединим их в слово.';

export default function ExerciseCard({ model, onSentences }: { onSentences?: () => void; model: ExerciseModel & Partial<Pick<LessonModel,
  'family' | 'familyAssembled' | 'availableFamilies' | 'selectFamily' | 'readFamilyWord' | 'completeFamilyAssembly'>> }) {
  const {
    feedback,
    count,
    settings,
    speak,
    task,
    speaking,
    done,
    navigate,
    stage,
    mode,
    setRest,
    flyCards,
    paused,
    parent,
    rest,
    picture,
    scene,
    target,
    setScene,
    index,
    listening,
    mistakes,
    submit,
    input,
    answer,
    typo,
    setTypo,
    setFeedback,
    setAnswer,
    lessonMic,
    cooldown,
    spectrum,
    loadingSpeech,
    attemptStatus,
    micLevel,
    speechProgress,
    flyInputStatus,
    heard,
    hint,
    setHeard,
    stop,
    next,
    listen,
    supported,
    success,
    setHint,
    setMistakes,
    record,
    otherCards,
  } = model;
  // The word picture stays open only on the task it was opened for.
  const pictureKey = `${model.sessionId}-${model.repeatEpoch}-${target}-${index}`;
  const [pictureOpenFor, setPictureOpenFor] = useState<string | null>(null);
  const showWordPicture = pictureOpenFor === pictureKey;
  const wordPicture = wordIllustrations[target];
  const wordRead = stage === 'words' && mode === 'read';
  const pictureExample = wordRead && showWordPicture && feedback.kind === 'neutral' &&
    feedback.text === 'Не спеши. У тебя получится.' ? pictureExamples[target] : undefined;
  const message = pictureExample ? { ...feedback, text: pictureExample } : feedback;
  const monitoring = mode === 'read' && lessonMic && feedback.kind !== 'success';
  const status = monitoring && (feedback.kind === 'neutral' || loadingSpeech)
    ? microphonePrompt({ loadingSpeech, attemptStatus, micLevel })
    : '';
  useIllustrationPreload(wordPicture);
  const parts = wordParts(target);
  const displayWord = model.showParts ? parts.join('·') : target;
  const nextButton = useRef<HTMLButtonElement>(null);
  const showBridge =
    stage === 'syllables' &&
    feedback.kind === 'success' &&
    (model.family ? count === model.family.parts.length - 1 : (count + 1) % 2 === 0) &&
    availableBridges(levels[settings.unit].letters, target, model.family?.id).length > 0;
  const advanceSeconds = showBridge
    ? Math.max(15, settings.autoAdvanceSeconds)
    : settings.autoAdvanceSeconds;
  const activityKey = `${model.sessionId}-${stage}-${mode}-${target}-${index}-${model.repeatEpoch}-${done}`;
  const [stoppedActivity, setStoppedActivity] = useState<string | null>(null);
  const autoStopped = stoppedActivity === activityKey;
  const stopAdvance = () => setStoppedActivity(activityKey);

  // One stop control in the permanent action shelf on every viewport.
  const advanceStop = () =>
    settings.autoAdvance && (done || feedback.kind === 'success') ? (
      <div className="auto-stop task-card-auto">
        <button
          className="link-button"
          onClick={stopAdvance}
          disabled={autoStopped}
        >
          <X size={16} />
          {autoStopped ? 'Автопереход остановлен' : 'Не переходить'}
        </button>
      </div>
    ) : null;
  const cue = stage === 'letters' ? letterCue(target, settings.letterMode) : null;
  const instruction =
    cue && mode !== 'read' && settings.letterMode === 'sounds'
      ? 'Введи одну букву без скобок и нажми Enter.'
      : mode === 'fly'
        ? settings.motion
          ? 'Успей ввести ответ и нажать Enter.'
          : 'Напечатай карточку и нажми Enter.'
        : mode === 'read' && cue
          ? cue.instruction
          : mode === 'read'
            ? stage === 'syllables'
              ? 'Прочитай слог в микрофон или проверь вместе со взрослым.'
              : 'Если трудно, читай по слогам.'
            : 'Введи ответ и нажми «Проверить» или Enter.';
  const restLabel = settings.breakMinutes
    ? `Отдых через ${settings.breakMinutes} ${plural(settings.breakMinutes, ['минуту', 'минуты', 'минут'])}`
    : settings.breakEvery
      ? `Отдых через ${settings.breakEvery} ${plural(settings.breakEvery, ['задание', 'задания', 'заданий'])}`
      : 'Отдых по кнопке «Разминка»';
  // Only exposed material counts: a concealed picture does not reveal its word.
  const shownHint = hint && mode !== 'fly';
  const retryFlight = mode === 'fly' && flyCards[0]?.missed === true;
  const flightTexts = mode === 'fly' && !retryFlight ? flyCards.map(card => card.text) : [];
  const supportChoices =
    shownHint && !picture && mistakes >= 3
      ? [Array.from(target).reverse().join('')]
      : [];
  const visibleTexts = done
    ? []
    : [
        ...(mode === 'fly'
          ? flightTexts
          : picture
            ? []
            : [target]),
        ...(wordRead && model.showParts ? parts : []),
        ...(shownHint
          ? [target, ...(picture ? [picture.hint] : supportChoices)]
          : []),
        ...(picture &&
        mode !== 'read' &&
        settings.pictureMode === 'letters' &&
        mistakes >= 3
          ? [target[0]]
          : []),
        ...(typo ? [typo.cells.map((cell) => cell.after).join('')] : []),
        ...(heard && mode === 'read' ? [target] : []),
        mode === 'fly' ? flyInputStatus : message.text,
      ];
  const prompted =
    !done &&
    (picture ||
      (wordRead && showWordPicture) ||
      shownHint ||
      typo ||
      (wordRead && (model.showParts || settings.readingFocus === 'syllable')) ||
      (settings.color && mode !== 'fly'));
  const exposure = useFreeExposure({
    texts: visibleTexts,
    promptedTexts:
      mode === 'fly' && !done && stage === 'letters' && settings.color
        ? flightTexts
        : prompted
          ? [target]
          : [],
  });
  useEffect(() => {
    if (!exposure.ready || done || paused || parent || rest) return;
    if (
      retryFlight || (mode === 'type' && shownHint) || (feedback.kind === 'success' &&
        (!model.family || !showBridge || model.familyAssembled))
    ) {
      focusTaskControl(nextButton.current);
    } else if (mode !== 'read' && !shownHint) {
      focusTaskControl(input.current);
      if (mode === 'type' && stage === 'letters' && input.current?.matches(':focus'))
        input.current.select();
    }
  }, [exposure.ready, feedback.kind, done, paused, parent, rest, model.family, showBridge, model.familyAssembled,
    mode, stage, shownHint, retryFlight, input, index, model.sessionId, model.repeatEpoch]);
  const blocked = parent || paused || rest || speaking || !exposure.ready ||
    (!!model.family && showBridge && !model.familyAssembled);
  const displayedTask = mode === 'fly' ? 'Поймай карточку' : task;
  const reward = !showBridge && feedback.kind === 'success' && (
    <div className="success-badge" aria-hidden="true">
      <Star /> <span>{model.repeatedSuccess ? 'Получилось ещё раз!' : '+1 звезда'}</span>
      <Star />
    </div>
  );
  const toSentences = stage === 'pictures' && settings.unit === levels.length - 1 &&
    !model.skippedCount && onSentences;
  const continueLesson = toSentences || model.continueLesson;
  const answerInput = (
    <ExerciseAnswerInput
      mode={mode}
      stage={stage}
      settings={settings}
      target={target}
      setFeedback={setFeedback}
      speak={speak}
      speaking={speaking}
      picture={picture}
      index={index}
      answer={answer}
      setAnswer={setAnswer}
      submit={submit}
      mistakes={mistakes}
      feedback={feedback}
      paused={paused || !exposure.ready || retryFlight || shownHint}
      parent={parent}
      rest={rest}
      input={input}
      typo={typo}
      setTypo={setTypo}
    />
  );
  return (
    <FreeExposureFrame ready={exposure.ready} blocker={exposure.blocker} session={model.sessionId}>
      <div
        className={'exercise task-card ' + feedback.kind}
        data-stage={stage}
        data-mode={mode}
        data-encouragement={!status && message.kind === 'neutral' && message.text === 'Не спеши. У тебя получится.'}
        data-word-picture={wordRead && showWordPicture}
        data-word-picture-layout={wordRead && !!wordPicture}
        data-word-picture-motion={settings.motion}
        data-family-picker={!!model.selectFamily && ((stage === 'syllables' && mode === 'read') || !!model.family)}
      >
        <ExerciseHeader
          number={Math.min(count + 1, model.lessonLength)}
          total={model.lessonLength}
          completed={count - model.skippedCount}
          label={done ? model.skippedCount ? 'Итоги занятия' : 'Все задания пройдены' : undefined}
          rest={done ? '' : restLabel}
        />
        <TaskCardBody
          className="task-card-body"
          aria-label="Содержимое задания"
        >
          {model.selectFamily && model.availableFamilies &&
            ((stage === 'syllables' && mode === 'read') || model.family) && (
              <FamilySelector model={{ family: model.family,
                availableFamilies: model.availableFamilies, selectFamily: model.selectFamily }} />
            )}
          {done ? (
            <div className="completion" role="status">
              <CompletionCelebration motion={settings.motion} review={!!model.skippedCount} />
              {model.skippedCount ? (
                <>
                  <h2>Повторим пропущенное?</h2>
                  <p>Выполнено {count - model.skippedCount} из {count}. Пропущено {model.skippedCount}.</p>
                </>
              ) : (
                <>
                  <h2>Занятие пройдено!</h2>
                  <p>
                    Выполнено {count} из {count}.{' '}
                    {model.family ? 'Слоги сложились в слово.' : 'Дальше — «' + nextTopic(stage, settings.unit).label + '».'}
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              <div
                className="task-card-material"
                hidden={shownHint || showBridge}
              >
                <div className="task-line">
                  {settings.sound && (
                    <button
                      className="speak-button"
                      onClick={() => speak(wordRead || mode === 'fly' || picture ? `${displayedTask}. ${instruction}` : displayedTask)}
                      disabled={speaking}
                      aria-label="Озвучить задание"
                    >
                      <Volume2 size={20} />
                    </button>
                  )}
                  <h2>{displayedTask}</h2>
                  {wordRead && reward}
                </div>
                <TaskInstruction
                  text={instruction}
                  sound={settings.sound && !wordRead}
                  speak={speak}
                />
                {wordRead && wordPicture && (
                  <div className="word-picture-slot" aria-hidden={!showWordPicture}>
                    {showWordPicture && (
                      <IllustrationGallery
                        key={`${target}-${index}`}
                        assetId={wordPicture}
                        compact
                      />
                    )}
                  </div>
                )}
                <ExerciseMaterial
                  mode={mode}
                  settings={settings}
                  flyCards={flyCards}
                  paused={paused || !exposure.ready}
                  parent={parent}
                  rest={rest}
                  done={done}
                  stage={stage}
                  picture={picture}
                  scene={scene}
                  target={target}
                  setScene={setScene}
                  model={model}
                  speechProgress={speechProgress}
                  index={index}
                  listening={listening}
                  feedback={feedback}
                  displayWord={displayWord}
                  mistakes={mistakes}
                />
                {settings.colorVision !== 'off' &&
                  settings.color &&
                  mode === 'read' && (
                    <p className="vision-legend">
                      <span className="vowel">Гласные — двойная линия</span> ·{' '}
                      <span className="consonant">Согласные — одна линия</span>
                    </p>
                  )}
                {wordRead && model.showParts && (
                  <div className="word-help">
                    <div className="said">
                      {settings.sound && (
                        <button
                          className="speak-button"
                          aria-label="Послушать подсказку"
                          onClick={() => speak(partsHelp)}
                          disabled={speaking}
                        >
                          <Volume2 size={18} />
                        </button>
                      )}
                      <p>{partsHelp}</p>
                    </div>
                    <div className="word-help-parts">
                      {parts.map((part, i) => (
                        <button
                          key={i}
                          className="part-button"
                          onClick={() => speak(part)}
                          disabled={speaking}
                        >
                          <Volume2 size={22} />
                          {part}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {mode === 'read' ? (
                  <div className="material-tools">
                    {wordRead && wordPicture && (
                      <button
                        className="pill-button"
                        aria-pressed={showWordPicture}
                        aria-label={showWordPicture ? 'Скрыть картинку' : 'Показать картинку'}
                        onClick={() =>
                          setPictureOpenFor(showWordPicture ? null : pictureKey)
                        }
                      >
                        <ImageIcon size={16} />
                        <span className="label-long">{showWordPicture ? 'Скрыть картинку' : 'Показать картинку'}</span>
                        <span className="label-short">Картинка</span>
                      </button>
                    )}
                    {wordRead &&
                      !model.showParts &&
                      !model.wholeAgain &&
                      parts.length > 1 && (
                        <button
                          className="pill-button"
                          aria-label="Помоги прочитать по слогам"
                          disabled={feedback.kind === 'success'}
                          onClick={() => model.setPartsHelp(true)}
                        >
                          <span className="label-long">Прочитать по слогам</span>
                          <span className="label-short">По слогам</span>
                        </button>
                      )}
                    {answerInput}
                  </div>
                ) : (
                  answerInput
                )}
              </div>
              {mode === 'read' && !supported && feedback.kind !== 'success' && (
                <p className="heard mic-unsupported">
                  Микрофон здесь недоступен. Можно прочитать взрослому.
                </p>
              )}
              {!wordRead && reward}
              {!showBridge && (
                <ExerciseFeedback
                  letter={cue}
                  feedback={status ? { kind: 'neutral', text: status } : message}
                  mode={mode}
                  flyInputStatus={flyInputStatus}
                  settings={settings}
                  speaking={speaking}
                  speak={speak}
                  heard={heard}
                  target={target}
                  typo={typo}
                  hint={hint}
                  picture={picture}
                  mistakes={mistakes}
                  setFeedback={setFeedback}
                  setHeard={setHeard}
                  stop={stop}
                  setRest={setRest}
                />
              )}
              {showBridge && (
                <WordBridge
                  key={`${index}-${target}-${settings.unit}-${model.repeatEpoch}-${model.family?.id ?? ''}`}
                  onInteract={stopAdvance}
                  onComplete={() => {
                    model.completeFamilyAssembly?.();
                    if (!done && !paused && !parent && !rest)
                      focusTaskControl(nextButton.current);
                  }}
                  unit={settings.unit}
                  familyId={model.family?.id}
                  target={target}
                  speak={speak}
                  sound={settings.sound}
                />
              )}
            </>
          )}
        </TaskCardBody>
        <ExerciseActions
          done={done}
          autoAdvanceStop={advanceStop()}
          countdown={
            <AutoAdvance
              key={`${index}-${model.repeatEpoch}`}
              inline
              stopped={autoStopped}
              enabled={settings.autoAdvance}
              seconds={advanceSeconds}
              blocked={blocked}
              onNext={() => next()}
            />
          }
          continueCountdown={
            <AutoAdvance
              inline
              stopped={autoStopped}
              enabled={settings.autoAdvance}
              seconds={advanceSeconds}
              blocked={blocked}
              onNext={continueLesson}
            />
          }
          feedback={feedback}
          nextButton={nextButton}
          next={next}
          continueLabel={model.family ? 'Повторить со слогов' : model.skippedCount ? 'Повторить пропущенное' : toSentences ? 'К предложениям' : undefined}
          nextLabel={model.family && showBridge ? 'Читать слово целиком' : undefined}
          nextDisabled={!!model.family && showBridge && !model.familyAssembled}
          mode={mode}
          hint={hint}
          canSubmit={
            !!answer.trim() &&
            feedback.kind !== 'success' &&
            !paused &&
            !parent &&
            !rest
          }
          submit={submit}
          listening={listening}
          meter={monitoring && listening && !loadingSpeech
            ? <ExerciseVoiceMonitor spectrum={spectrum} paused={speaking || cooldown} />
            : undefined}
          listen={listen}
          supported={supported}
          speaking={speaking}
          lessonMic={lessonMic}
          loadingSpeech={loadingSpeech}
          success={success}
          setFeedback={setFeedback}
          setHint={setHint}
          setMistakes={setMistakes}
          record={record}
          playExample={() => speak(cue?.sample ?? target.toLowerCase(), target)}
          onRepeat={model.repeatExercise}
          onPracticeMore={!model.family && !model.skippedCount
            ? () => navigate(stage,mode) : undefined}
          retryFlight={retryFlight}
          onOtherCards={model.pool.length > 1 ? otherCards : undefined}
          onRest={() => {
            if (!toSentences) model.continueLesson();
            setRest(true);
          }}
          onContinue={continueLesson}
        />
      </div>
    </FreeExposureFrame>
  );
}
