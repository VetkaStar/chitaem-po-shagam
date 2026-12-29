'use client';
import { nextTopic, topicNames } from '@/lib/topics';
import TopicBar from '@/components/topic-bar';
import { stages, type Stage } from './config';
import type { LessonModel } from './use-lesson';
export default function TopicNavigation({
  model,
  onSentences,
  compact = false,
}: {
  model: Pick<
    LessonModel,
    | 'stage'
    | 'settings'
    | 'changeTopic'
    | 'done'
    | 'skippedCount'
    | 'speak'
    | 'speaking'
    | 'update'
    | 'navigate'
  >;
  compact?: boolean;
  onSentences?: () => void;
}) {
  const { stage, settings, changeTopic, done, speak, speaking } = model;
  const next = nextTopic(stage, settings.unit);
  const current = topicNames[settings.unit];
  const toSentences =
    stage === 'pictures' && settings.unit === topicNames.length - 1;
  return (
    <TopicBar
      compact={compact}
      chipLabel={`${stages.find((s) => s.id === stage)?.name ?? 'Тема'} · тема`}
      unit={settings.unit}
      current={current}
      caption={`Тема ${settings.unit + 1} из ${topicNames.length}`}
      nextTitle={toSentences ? 'Перейти' : 'Следующая тема'}
      nextShort={toSentences ? 'Дальше' : 'Следующая'}
      nextLabel={next.label}
      done={done && !model.skippedCount}
      speaking={speaking}
      onPrevious={
        settings.unit > 0
          ? () => changeTopic(stage, settings.unit - 1)
          : undefined
      }
      onSelect={(unit) => changeTopic(stage, unit)}
      onNext={() =>
        toSentences && onSentences
          ? onSentences()
          : changeTopic(next.stage as Stage, next.unit)
      }
      onSpeak={() =>
        speak(
          `Сейчас: ${current}. Следующая тема: ${next.label}. Нажми на стрелку, когда захочешь идти дальше.`,
        )
      }
    />
  );
}
