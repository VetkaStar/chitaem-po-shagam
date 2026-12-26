'use client';

import TaskCardBody from '@/features/lesson/TaskCardBody';
import { FreeExposureFrame } from '../free-practice/FreeExposureFrame';
import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, RotateCcw, Star, Volume2, X } from 'lucide-react';
import { useIllustrationPreload } from '@/components/use-illustration-preload';
import TaskInstruction from '@/components/task-instruction';
import CompletionCelebration from '@/components/completion-celebration';
import AutoAdvance from '@/components/auto-advance';
import IllustrationGallery from '@/components/illustration-gallery';
import ExerciseHeader from '@/components/exercise-header';
import { wordIllustrations } from '@/content/illustrations';
import { wordEntry, wordParts } from '@/content/word-bank';
import { availableBridges } from '@/content/word-bridges';
import { levels } from '@/lib/learning';
import { useFreeExposure } from '@/features/free-practice/use-free-exposure';
import { plural } from '@/lib/plural';
import ExerciseVoiceMonitor from './ExerciseVoiceMonitor';
import ExerciseFeedback from './ExerciseFeedback';
import ExerciseActions from './ExerciseActions';
import ExerciseMaterial from './ExerciseMaterial';
import ExerciseAnswerInput from './ExerciseAnswerInput';
import WordBridge from './WordBridge';
import FamilySelector from './FamilySelector';
import type { LessonModel } from './use-lesson';
import type { ExerciseModel } from './exercise-types';

const partsHelp = 'Читай по слогам. Потом соединим их в слово.';

export default function ExerciseCard({ model }: { model: ExerciseModel & Partial<Pick<LessonModel,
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
    setFlyCards,
    flyNext,
    pool,
    setFlyInputStatus,
  } = model;
  // The word picture stays open only on the task it was opened for.
  const pictureKey = `${model.sessionId}-${model.repeatEpoch}-${target}-${index}`;
  const [pictureOpenFor, setPictureOpenFor] = useState<string | null>(null);
  const showWordPicture = pictureOpenFor === pictureKey;
  useIllustrationPreload(wordIllustrations[target]);
  const entry = wordEntry(target);
  const parts = wordParts(target);
  const displayWord = model.showParts ? parts.join('·') : target;
  const wordRead = stage === 'words' && mode === 'read';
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
  const instruction =
    mode === 'fly'
      ? 'Напечатай одну из движущихся карточек и нажми Enter.'
      : mode === 'read' && stage === 'letters'
        ? settings.letterMode === 'sounds'
          ? 'Включи микрофон и произнеси звук. Можно проверить вместе со взрослым.'
          : 'Включи микрофон и назови букву. Можно проверить вместе со взрослым.'
        : mode === 'read'
          ? stage === 'syllables'
            ? 'Прочитай слог в микрофон или проверь вместе со взрослым.'
            : 'Включи микрофон и читай в своём темпе. Можно нажать на слог и продолжать с него или прочитать слово целиком.'
          : 'Введи ответ и нажми «Проверить» или Enter.';
  const restLabel = settings.breakMinutes
    ? `Отдых через ${settings.breakMinutes} ${plural(settings.breakMinutes, ['минуту', 'минуты', 'минут'])}`
    : settings.breakEvery
      ? `Отдых через ${settings.breakEvery} ${plural(settings.breakEvery, ['задание', 'задания', 'заданий'])}`
      : 'Отдых по кнопке «Разминка»';
  function otherCards() {
    setAnswer('');
    setFlyCards((cards) =>
      cards.map(() => {
        const id = flyNext.current++;
        return {
          id,
          text: pool[Math.floor(Math.random() * pool.length)],
          caught: false,
        };
      }),
    );
    setFlyInputStatus('Лови новые!');
  }
  // Only exposed material counts: a concealed picture does not reveal its word.
  const shownHint = hint && mode !== 'fly';
  const supportChoices =
    shownHint && !picture && mistakes >= 3
      ? [Array.from(target).reverse().join('')]
      : [];
  const visibleTexts = done
    ? []
    : [
        ...(mode === 'fly'
          ? flyCards.map((card) => card.text)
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
        mode === 'fly' ? flyInputStatus : feedback.text,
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
        ? flyCards.map((card) => card.text)
        : prompted
          ? [target]
          : [],
  });
  useEffect(() => {
    if (!exposure.ready || done || paused || parent || rest) return;
    if (
      feedback.kind === 'success' &&
      (!model.family || !showBridge || model.familyAssembled)
    ) {
      nextButton.current?.focus({ preventScroll: true });
    } else if (mode !== 'read' && !shownHint && !document.querySelector('.practice-menu[open]')) {
      input.current?.focus({ preventScroll: true });
    }
  }, [exposure.ready, feedback.kind, done, paused, parent, rest, model.family, showBridge, model.familyAssembled,
    mode, shownHint, input, index, model.sessionId, model.repeatEpoch]);
  const blocked = parent || paused || rest || speaking || !exposure.ready ||
    (!!model.family && showBridge && !model.familyAssembled);
  const displayedTask = mode === 'fly' ? 'Поймай карточку' : task;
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
      paused={paused || !exposure.ready}
      parent={parent}
      rest={rest}
      input={input}
      typo={typo}
      setTypo={setTypo}
    />
  );
  return (
    <FreeExposureFrame ready={exposure.ready} blocker={exposure.blocker}>
      <CompletionCelebration done={done && !model.skippedCount} motion={settings.motion} />
      <div
        className={'exercise task-card ' + feedback.kind}
        data-stage={stage}
        data-mode={mode}
        data-word-picture={wordRead && showWordPicture}
        data-word-picture-layout={wordRead && !!(entry?.icon || wordIllustrations[target])}
        data-word-picture-motion={settings.motion}
        data-family-picker={!!model.selectFamily && ((stage === 'syllables' && mode === 'read') || !!model.family)}
      >
        <ExerciseHeader
          number={Math.min(count + 1, model.lessonLength)}
          total={model.lessonLength}
          completed={count - model.skippedCount}
          label={done ? model.skippedCount ? 'Итоги занятия' : 'Все задания пройдены' : undefined}
          rest={restLabel}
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
            <div className="completion">
              {model.skippedCount ? (
                <>
                  <RotateCcw size={48} aria-hidden="true" />
                  <h2>Повторим пропущенное?</h2>
                  <p>Выполнено {count - model.skippedCount} из {count}. Пропущено {model.skippedCount}.</p>
                </>
              ) : (
                <>
                  <Star className="completion-star" aria-hidden="true" />
                  <h2>Ты позанимался. Здорово!</h2>
                  <p>Выполнено {count} из {count}. Теперь можно отдохнуть.</p>
                </>
              )}
              {stage === 'words' && !model.family && !model.skippedCount &&
                mode !== 'fly' && pool.length <= settings.length && settings.unit < levels.length - 1 && (
                <p>
                  Дальше будут новые слова.
                </p>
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
                      onClick={() => speak(displayedTask)}
                      disabled={speaking}
                      aria-label="Озвучить задание"
                    >
                      <Volume2 size={20} />
                    </button>
                  )}
                  <h2>{displayedTask}</h2>
                </div>
                <TaskInstruction
                  text={instruction}
                  sound={settings.sound}
                  speak={speak}
                />
                {wordRead && (entry?.icon || wordIllustrations[target]) && (
                  <div className="word-picture-slot" aria-hidden={!showWordPicture}>
                    {showWordPicture && (wordIllustrations[target] ? (
                      <IllustrationGallery
                        key={`${target}-${index}`}
                        assetId={wordIllustrations[target]}
                      />
                    ) : (
                      <div
                        className="word-picture"
                        role="img"
                        aria-label={target}
                      >
                        {entry?.icon}
                      </div>
                    ))}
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
                {stage === 'letters' && settings.letterMode === 'sounds' && (
                  <p className="sound-note">
                    {/[ЪЬ]/.test(target)
                      ? 'У этой буквы нет собственного звука.'
                      : /[ЕЁЮЯ]/.test(target)
                        ? 'Звуки этой буквы зависят от её места в слове. Разберите пример со взрослым.'
                        : 'Произнеси звук коротко, без названия буквы. Например: [б], а не «бэ».'}
                  </p>
                )}
                {mode === 'read' ? (
                  <div className="material-tools">
                    {wordRead && (entry?.icon || wordIllustrations[target]) && (
                      <button
                        className="pill-button"
                        aria-pressed={showWordPicture}
                        onClick={() =>
                          setPictureOpenFor(showWordPicture ? null : pictureKey)
                        }
                      >
                        <ImageIcon size={16} />
                        {showWordPicture
                          ? 'Скрыть картинку'
                          : 'Показать картинку'}
                      </button>
                    )}
                    {wordRead &&
                      !model.showParts &&
                      !model.wholeAgain &&
                      feedback.kind !== 'success' &&
                      parts.length > 1 && (
                        <button
                          className="pill-button"
                          onClick={() => model.setPartsHelp(true)}
                        >
                          Помоги прочитать по слогам
                        </button>
                      )}
                    {answerInput}
                  </div>
                ) : (
                  answerInput
                )}
              </div>
              {!showBridge && feedback.kind === 'success' && (
                <div className="success-badge" aria-hidden="true">
                  <Star /> <span>{model.repeatedSuccess ? 'Получилось ещё раз!' : '+1 звезда'}</span>
                  <Star />
                </div>
              )}
              {!showBridge && (
                <ExerciseVoiceMonitor
                  mode={mode}
                  lessonMic={lessonMic}
                  feedback={feedback}
                  listening={listening}
                  speaking={speaking}
                  cooldown={cooldown}
                  spectrum={spectrum}
                  loadingSpeech={loadingSpeech}
                  attemptStatus={attemptStatus}
                  micLevel={micLevel}
                  speechProgress={speechProgress}
                  target={target}
                />
              )}
              {!showBridge && (
                <ExerciseFeedback
                  feedback={feedback}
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
                      nextButton.current?.focus({ preventScroll: true });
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
              onNext={model.continueLesson}
            />
          }
          feedback={feedback}
          nextButton={nextButton}
          next={next}
          continueLabel={model.family ? 'Повторить со слогов' : model.skippedCount ? 'Повторить пропущенное' : undefined}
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
          speak={speak}
          target={target}
          onRepeat={model.repeatExercise}
          onOtherCards={otherCards}
          onRest={() => {
            if (model.skippedCount || model.family) model.continueLesson();
            else navigate(stage, mode);
            setRest(true);
          }}
          onContinue={model.continueLesson}
        />
      </div>
    </FreeExposureFrame>
  );
}
