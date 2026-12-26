'use client';
import { useFreeExposure } from '@/features/free-practice/use-free-exposure';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import CompletionCelebration from '@/components/completion-celebration';
import { Star, SlidersHorizontal } from 'lucide-react';
import TopicBar from '@/components/topic-bar';
import { textLabels, type TextKind } from '@/content/reading-library';
import { topicNames } from '@/lib/topics';
import { textsForTopic } from '@/lib/topic-texts';
import { shuffled } from '@/lib/session';
import type { LessonModel } from '../lesson/use-lesson';
import TextExercise from './TextExercise';
import AvailableTopic from '../../components/available-topic';
import { plural } from '../../lib/plural';
export default function TextLibrary({
  kind,
  model,
}: {
  kind: TextKind;
  model: LessonModel;
}) {
  // Continue between texts of one session, never carry listening into another topic.
  const micSession = useMemo(
    () => ({ current: false, topic: `${kind}:${model.settings.unit}` }),
    [kind, model.settings.unit],
  );
  return (
    <section className="lesson library">
      <div className="lesson-top">
        <div>
          <small>
            ШАГ 0{kind === 'sentences' ? 5 : 6} ·
            ЧИТАЕМ И ПОНИМАЕМ
          </small>
          <h1>{textLabels[kind]}</h1>
        </div>
        <span className="pill">
          <Star size={17} />
          {model.stars} <span className="desktop-word">{plural(model.stars, ['звезда', 'звезды', 'звёзд'])}</span>
        </span>
      </div>
      <TopicBar
        unit={model.settings.unit}
        current={topicNames[model.settings.unit]}
        nextLabel={topicNames[(model.settings.unit + 1) % topicNames.length]}
        onPrevious={
          model.settings.unit > 0
            ? () => {
                model.stop();
                model.update('unit', model.settings.unit - 1);
              }
            : undefined
        }
        onNext={() => {
          model.stop();
          model.update('unit', (model.settings.unit + 1) % topicNames.length);
        }}
        onSelect={(unit) => {
          model.stop();
          model.update('unit', unit);
        }}
        speaking={model.speaking}
        onSpeak={() =>
          model.speak(
            `Сейчас: ${topicNames[model.settings.unit]}. Следующая тема: ${topicNames[(model.settings.unit + 1) % topicNames.length]}.`,
          )
        }
      />
      <TopicTextSession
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
}: {
  micSession: { current: boolean };
  kind: TextKind;
  model: LessonModel;
}) {
  const [round, setRound] = useState({ number: 0, last: '' }),
    [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState<string[]>([]);
  const roundAwards = useRef(new Set<string>());
  const deck = useMemo(() => {
    const result = shuffled(textsForTopic(kind, model.settings.unit));
    if (result.length > 1 && result[0].id === round.last)
      [result[0], result[1]] = [result[1], result[0]];
    return result;
  }, [kind, model.settings.unit, round]);
  const item = deck[index];
  function next() {
    model.stop();
    // A pick from the end of the list must not discard unfinished texts.
    for (let offset = 1; offset < deck.length; offset++) {
      const nextIndex = (index + offset) % deck.length;
      if (!completed.includes(deck[nextIndex].id)) {
        setIndex(nextIndex);
        return;
      }
    }
    if (completed.length < deck.length && deck.length > 1) {
      // The only unfinished text was explicitly skipped. Revisit another
      // text without losing this round's results or duplicating a star.
      setIndex((index + 1) % deck.length);
      return;
    }
    roundAwards.current.clear();
    setCompleted([]);
    setRound((value) => ({ number: value.number + 1, last: item.id }));
    setIndex(0);
  }
  if (!item)
    return (
      <AvailableTopic available={topicNames.flatMap((_, unit) => textsForTopic(kind, unit).length ? [unit] : [])}
        onSelect={(unit) => { model.stop(); model.update('unit', unit); }} />
    );
  return (
    <>
      <CompletionCelebration
        done={completed.length === deck.length && deck.length > 0}
        motion={model.settings.motion}
      />
      <TextExercise
        micSession={micSession}
        roundAwards={roundAwards}
        key={item.id + ':' + round.number}
        textPicker={
          <>
            <TextPickerMenu titles={deck.map((text) => text.title)}>
              <div className="portal-grid">
                {deck.map((t, i) => (
                  <button
                    key={t.id}
                    data-text-id={t.id}
                    onClick={(event) => {
                      event.currentTarget.closest('details')?.removeAttribute('open');
                      model.stop();
                      setIndex(i);
                    }}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </TextPickerMenu>
          </>
        }
        item={item}
        taskNumber={index + 1}
        taskTotal={deck.length}
        completedTasks={completed.length}
        model={model}
        onComplete={() =>
          setCompleted((ids) =>
            ids.includes(item.id) ? ids : [...ids, item.id],
          )
        }
        onBack={next}
        onNext={next}
      />
    </>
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
        <SlidersHorizontal size={17} />
        <span>Выбрать текст</span>
      </summary>
      <div className="practice-menu-panel">
        {open && (exposure.ready ? children : exposure.blocker)}
      </div>
    </details>
  );
}
