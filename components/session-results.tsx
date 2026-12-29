import CompletionCelebration from './completion-celebration';

export default function SessionResults({
  correct,
  skipped,
  practice,
  motion,
}: {
  correct: number;
  skipped: number;
  practice: number;
  motion: boolean;
}) {
  const review = skipped > 0 || practice > 0 || correct === 0;
  return (
    <>
      <CompletionCelebration motion={motion} review={review} />
      <h2>{review ? 'Потренируемся ещё?' : 'Занятие пройдено!'}</h2>
      <p className="session-results">
        <span>
          Выполнено: {correct} из {correct + skipped + practice}.
        </span>
        {skipped > 0 && <span>Пропущено: {skipped}.</span>}
        {practice > 0 && <span>Для повтора: {practice}.</span>}
      </p>
    </>
  );
}
