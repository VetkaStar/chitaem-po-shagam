'use client';
import { nextTopic, topicNames } from '@/lib/topics';
import TopicBar from '@/components/topic-bar';
import { stages, type Stage } from './config';
import type { LessonModel } from './use-lesson';
export default function TopicNavigation({
  model,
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
}) {
  const { stage, settings, changeTopic, done, speak, speaking } = model;
  const next = nextTopic(stage, settings.unit);
  const current =
    stage === 'pictures' ? 'Называем картинки' : topicNames[settings.unit];
  return (
    <TopicBar
      compact={compact}
      chipLabel={
        stage === 'pictures'
          ? ''
          : `${stages.find((s) => s.id === stage)?.name ?? 'Тема'} · тема`
      }
      unit={settings.unit}
      current={current}
      caption={
        stage === 'pictures'
          ? 'Моя тема'
          : `Тема ${settings.unit + 1} из ${topicNames.length}${settings.unit === topicNames.length - 1 ? ' · обзор всех букв' : ''}`
      }
      nextTitle={stage === 'pictures' ? 'Новые картинки' : 'Следующая тема'}
      nextShort={stage === 'pictures' ? 'Новые' : 'Следующая'}
      nextLabel={stage === 'pictures' ? 'Ещё одно занятие' : next.label}
      done={done && !model.skippedCount}
      speaking={speaking}
      onPrevious={
        stage !== 'pictures' && settings.unit > 0
          ? () => changeTopic(stage, settings.unit - 1)
          : undefined
      }
      onSelect={
        stage !== 'pictures' ? (unit) => changeTopic(stage, unit) : undefined
      }
      onNext={() =>
        stage === 'pictures'
          ? model.navigate('pictures', 'type')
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
