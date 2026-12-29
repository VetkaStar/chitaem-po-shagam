'use client';
import { useFreeExposure } from '@/features/free-practice/use-free-exposure';
import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Star, List } from 'lucide-react';
import TopicBar from '@/components/topic-bar';
import { textLabels, type TextKind } from '@/content/reading-library';
import { textDestination, topicNames } from '@/lib/topics';
import { textsForTopic } from '@/lib/topic-texts';
import {
  loadRound,
  saveRound,
  summary,
  nextText,
  repeatTexts,
  wordCount,
} from './text-progress';
import type { LessonModel } from '../lesson/use-lesson';
import TextExercise from './TextExercise';
import AvailableTopic from '../../components/available-topic';
import { plural } from '../../lib/plural';
export default function TextLibrary({
  kind,
  model,
  onExit,
}: {
  kind: TextKind;
  model: LessonModel;
  onExit?: (next?: TextKind) => void;
}) {
  // Continue between texts of one session, never carry listening into another topic.
  const micSession = useMemo(
    () => ({ current: false, topic: `${kind}:${model.settings.unit}` }),
    [kind, model.settings.unit],
  );
  const next = topicNames[model.settings.unit + 1];
  const destination = textDestination(kind);
  function nextTopic() {
    model.stop();
    if (next) model.update('unit', model.settings.unit + 1);
    else onExit?.(destination.kind);
  }
  return (
    <section className="lesson library">
      <div className="lesson-top">
        <div>
          <small>ШАГ 0{kind === 'sentences' ? 5 : 6} · ЧИТАЕМ И ПОНИМАЕМ</small>
          <h1>{textLabels[kind]}</h1>
        </div>
        <span className="pill">
          <Star size={17} />
          {model.stars}{' '}
          <span className="desktop-word">
            {plural(model.stars, ['звезда', 'звезды', 'звёзд'])}
          </span>
        </span>
      </div>
      <TopicBar
        unit={model.settings.unit}
        caption={`${textLabels[kind]} · тема ${model.settings.unit + 1}`}
        current={topicNames[model.settings.unit]}
        nextTitle={next ? 'Следующая тема' : 'Перейти'}
        nextShort={next ? 'Следующая' : 'Дальше'}
        nextLabel={
          next ??
          (destination.kind ? textLabels[destination.kind] : 'Все тренажёры')
        }
        onPrevious={
          model.settings.unit > 0
            ? () => {
                model.stop();
                model.update('unit', model.settings.unit - 1);
              }
            : undefined
        }
        onNext={nextTopic}
        onSelect={(unit) => {
          model.stop();
          model.update('unit', unit);
        }}
        speaking={model.speaking}
        onSpeak={() =>
          model.speak(
            topicNames[model.settings.unit] +
              '. ' +
              (next
                ? 'Следующая тема. ' + next + '.'
                : 'Дальше. ' + destination.label + '.'),
          )
        }
      />
      <TopicTextSession
        onNextTopic={nextTopic}
        micSession={micSession}
        key={kind + ':' + model.settings.unit}
        kind={kind}
        model={model}
      />
    </section>
  );
}
function TopicTextSession({
  micSession,
  kind,
  model,
  onNextTopic,
}: {
  onNextTopic: () => void;
  micSession: { current: boolean };
  kind: TextKind;
  model: LessonModel;
}) {
  const { unit, length } = model.settings;
  const items = useMemo(() => textsForTopic(kind, unit), [kind, unit]);
  const [round, setRound] = useState(() => loadRound(kind, unit, items));
  const [epoch, setEpoch] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const roundAwards = useRef(new Set(round.awards));
  const deck = useMemo(
    () => round.order.map((id) => items.find((t) => t.id === id)!),
    [items, round.order],
  );
  const item = items.find((t) => t.id === round.current);
  const { ids, completed, end, all, total } = summary(round, length);
  const active = round.current + ':' + round.mode;
  useEffect(() => {
    if (items.length) setSaveFailed(!saveRound(kind, unit, round));
  }, [round, kind, unit, items]);
  function next() {
    model.stop();
    setRound((r) => nextText(r, length));
  }
  function again() {
    model.stop();
    const restarted = repeatTexts(round, items, unit);
    roundAwards.current = new Set(restarted.awards);
    setRound(restarted);
    setEpoch((n) => n + 1);
  }
  if (!item)
    return (
      <AvailableTopic
        available={topicNames.flatMap((_, unit) =>
          textsForTopic(kind, unit).length ? [unit] : [],
        )}
        onSelect={(unit) => {
          model.stop();
          model.update('unit', unit);
        }}
      />
    );
  return (
    <TextExercise
      micSession={micSession}
      roundAwards={roundAwards}
      key={round.current + ':' + epoch}
      initialMode={round.mode}
      initialStep={round.steps[active]}
      onModeChange={(mode) => {
        setRound((r) => ({ ...r, mode }));
        return round.steps[round.current + ':' + mode];
      }}
      onCheckpoint={(step) =>
        setRound((r) => ({ ...r, steps: { ...r.steps, [active]: step } }))
      }
      seriesEnd={end}
      allFinished={all}
      onNextTopic={onNextTopic}
      onRepeatSeries={again}
      textPicker={
        <>
          {saveFailed && (
            <span role="alert">Не удалось сохранить место чтения.</span>
          )}
          <TextPickerMenu titles={deck.map((text) => text.title)}>
            <div className="portal-grid">
              {deck.map((t) => {
                const count = wordCount(t);
                const caption =
                  kind === 'sentences'
                    ? undefined
                    : count + ' ' + plural(count, ['слово', 'слова', 'слов']);
                return (
                  <button
                    key={t.id}
                    data-text-id={t.id}
                    aria-label={t.title}
                    data-word-count={caption}
                    title={caption}
                    data-finished={ids.has(t.id)}
                    aria-current={t.id === round.current ? 'step' : undefined}
                    onClick={(event) => {
                      event.currentTarget
                        .closest('details')
                        ?.removeAttribute('open');
                      model.stop();
                      setRound((r) => ({ ...r, current: t.id }));
                    }}
                  >
                    {t.title}
                  </button>
                );
              })}
            </div>
          </TextPickerMenu>
        </>
      }
      item={item}
      taskNumber={Math.min(total, completed + (ids.has(item.id) ? 0 : 1)) || 1}
      taskTotal={total}
      completedTasks={completed}
      model={model}
      onComplete={() =>
        setRound((r) =>
          r.awards.includes(active)
            ? r
            : { ...r, awards: [...r.awards, active] },
        )
      }
      onBack={next}
      onNext={next}
    />
  );
}

function TextPickerMenu({
  titles,
  children,
}: {
  titles: string[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The closed native menu does not expose the catalogue titles.
  const exposure = useFreeExposure({ texts: open ? titles : [] });
  return (
    <details
      className="practice-menu"
      name="text-library-material-menu"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <List size={17} />
        <span>Выбрать текст</span>
      </summary>
      <div className="practice-menu-panel">
        {open && (exposure.ready ? children : exposure.blocker)}
      </div>
    </details>
  );
}
