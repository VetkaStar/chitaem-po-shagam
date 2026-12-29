import { ArrowRight } from 'lucide-react';
import TaskInstruction from '../../components/task-instruction';
import { practiceOrder } from '../../lib/entry08/practice';
import { printProbes, startLevels } from '../../lib/entry08/placement';
import type { EntryScreensProps } from './entry-screen-types';
import { WordArt } from './WordArt';

export default function Placement({
  report,
  printProbe,
  attemptId,
  startLevel,
  adjusting,
  dispatch,
  busy,
}: EntryScreensProps) {
  const read = (text: string) => dispatch('feedback_audio', { text });
  if (printProbe) {
    const probe = printProbes[printProbe];
    const choose = (value: string) =>
      dispatch('print_check', { step: printProbe, value });
    return (
      <div className="print-check">
        <TaskInstruction text={probe.prompt} sound speak={read} />
        {probe.text ? (
          <p className="entry08-target">{probe.text}</p>
        ) : (
          <WordArt word="КОТ" conceal />
        )}
        <div className="entry08-actions">
          {practiceOrder<string>(
            probe.options,
            attemptId + ':' + printProbe,
          ).map((value) => (
            <button key={value} disabled={busy} onClick={() => choose(value)}>
              {value}
            </button>
          ))}
        </div>
        <button disabled={busy} onClick={() => choose('')}>
          Пока трудно
        </button>
      </div>
    );
  }
  if (!report) return null;
  const letters = startLevel === 'letters';
  const heading = letters ? 'Первые буквы' : report.title;
  const note = letters
    ? 'Познакомимся с А, У и М. Потом соединим их в слоги.'
    : 'Здесь можно тренироваться с кнопками. Чтобы проверить чтение вслух, включи микрофон или позови взрослого.';
  const explanation = adjusting
    ? 'Выбери, что хочется потренировать. Прежние результаты сохранятся.'
    : note;
  return (
    <div className="entry08-report">
      {!adjusting && <h2>{heading}</h2>}
      <TaskInstruction
        text={explanation}
        sound
        speak={() => read((adjusting ? '' : heading + '. ') + explanation)}
      />
      {!adjusting && report.strengths?.length ? (
        <p>{report.strengths.join(' ')}</p>
      ) : null}
      {!adjusting && (
        <button
          className="primary"
          disabled={busy}
          onClick={() => dispatch('start_lesson')}
        >
          Начать занятие <ArrowRight size={18} />
        </button>
      )}
      <details open={adjusting || undefined} className="starting-level">
        <summary>
          {adjusting ? 'Уровень занятия' : 'Выбрать другой уровень'}
        </summary>
        <div className="level-samples">
          {startLevels.map(([id, label, example]) => (
            <button
              disabled={busy}
              key={id}
              aria-pressed={startLevel === id}
              onClick={() => dispatch('choose_level', { value: id })}
            >
              <b>{label}</b>
              <span>{example}</span>
            </button>
          ))}
        </div>
        {adjusting && (
          <div className="entry08-actions">
            <button
              disabled={busy || !startLevel}
              className="primary"
              onClick={() => dispatch('start_lesson')}
            >
              Начать с этого уровня
            </button>
            <button disabled={busy} onClick={() => dispatch('cancel_change')}>
              Вернуться к заданию
            </button>
          </div>
        )}
      </details>
    </div>
  );
}
