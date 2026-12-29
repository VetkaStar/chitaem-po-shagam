'use client';
import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import { plural } from '@/lib/plural';
import { stages, type Mode } from './config';
import type { LessonModel } from './use-lesson';
import LessonToolbar from './LessonToolbar';
import ExerciseCard from './ExerciseCard';
import PracticeControls from './PracticeControls';
import TopicNavigation from './TopicNavigation';
import FocusBar from './FocusBar';
export default function LessonWorkspace({
  model,
  answer = false,
  onAnswer,
  onSentences,
  onPractice,
  children,
  controls,
  title,
  label,
  toolbar,
  topic,
}: {
  model: LessonModel;
  answer?: boolean;
  onAnswer?: () => void;
  onSentences?: () => void;
  onPractice?: (mode: Mode) => void;
  children?: ReactNode;
  controls?: ReactNode;
  title?: string;
  label?: string;
  toolbar?: ReactNode;
  topic?: (compact: boolean) => ReactNode;
}) {
  const { settings, stage, currentStage, stars } = model;
  return (
    <section className="lesson">
      {settings.layout === 'focus' ? (
        <>
          <h1 className="sr-only">{title ?? currentStage.title}</h1>
          <FocusBar model={model} topic={topic?.(true) ?? <TopicNavigation model={model} compact onSentences={onSentences} />} />
        </>
      ) : (
        <>
          <div className="lesson-top">
            <div className="lesson-title">
              <small>
                {label ?? (
                  <>
                    ШАГ {stages.findIndex((s) => s.id === stage) + 1} ·{' '}
                    {stage === 'pictures'
                      ? 'СЛОВА ПО КАРТИНКАМ'
                      : stage === 'words'
                        ? 'ПЕРВЫЕ СЛОВА'
                        : currentStage.name.toUpperCase()}
                  </>
                )}
              </small>
              <h1>{title ?? currentStage.title}</h1>
            </div>
            <span className="pill">
              <Star size={17} />
              {stars}{' '}
              <span className="desktop-word">
                {plural(stars, ['звезда', 'звезды', 'звёзд'])}
              </span>
            </span>
          </div>
          {topic ? topic(false) : <TopicNavigation model={model} onSentences={onSentences} />}
        </>
      )}
      <div className="lesson-controls">
        {toolbar ?? (
          <LessonToolbar
            model={model}
            answer={answer}
            onAnswer={onAnswer}
            onPractice={onPractice}
          />
        )}
        {controls === undefined ? <PracticeControls model={model} /> : controls}
      </div>
      {model.schedule.skips >= 2 && (
        <div className="rest-snooze" role="status">
          Разминку несколько раз пропустили. Сделать перерыв в напоминаниях?
          {[5, 10, 15].map((n) => (
            <button key={n} onClick={() => model.schedule.snooze(n)}>
              На {n} минут
            </button>
          ))}
        </div>
      )}
      {model.schedule.snoozed && (
        <p className="muted">
          Напоминания об отдыхе временно выключены. «Разминка» доступна.
        </p>
      )}
      {model.schedule.due && (
        <p className="muted">После этого задания предложим отдохнуть.</p>
      )}
      {children === undefined ? <ExerciseCard model={model} onSentences={onSentences} /> : children}
    </section>
  );
}
