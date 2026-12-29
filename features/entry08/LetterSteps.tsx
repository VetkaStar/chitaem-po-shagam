import { ArrowRight, Pause } from 'lucide-react';
import { names } from '../lesson/config';
import type { PersonalRun } from '../../lib/entry08/personal';
import { letterOptions } from '../../lib/entry08/placement';
import TaskInstruction from '../../components/task-instruction';
import { WordArt } from './WordArt';
import type { EntryDispatch } from './entry-screen-types';

const examples: Record<string, string> = {
  А: 'АРБУЗ',
  Б: 'БЕЛКА',
  В: 'ВАЗА',
  Г: 'ГРИБ',
  Д: 'ДОМ',
  Е: 'ЛЕС',
  Ё: 'ЁЖ',
  Ж: 'ЁЖ',
  З: 'ЗАЯЦ',
  И: 'КИТ',
  Й: 'ЙОГУРТ',
  К: 'КОТ',
  Л: 'ЛИСА',
  М: 'МЯЧ',
  Н: 'НОС',
  О: 'ОСА',
  П: 'ПИЛА',
  Р: 'РАК',
  С: 'СОВА',
  Т: 'ТОРТ',
  У: 'УТКА',
  Ф: 'ТЕЛЕФОН',
  Х: 'ХЛЕБ',
  Ц: 'ЦВЕТОК',
  Ч: 'ЧАШКА',
  Ш: 'ШАР',
  Щ: 'ЩУКА',
  Ъ: 'ПОДЪЕЗД',
  Ы: 'СЫР',
  Ь: 'ЛОШАДЬ',
  Э: 'ЭКРАН',
  Ю: 'КЛЮЧ',
  Я: 'ЯБЛОКО',
};

export default function LetterSteps({
  letters,
  personal: run,
  busy,
  dispatch,
  status,
  error,
}: {
  letters: string[];
  personal: PersonalRun;
  busy: boolean;
  dispatch: EntryDispatch;
  status: string;
  error: string;
}) {
  const target = letters[0],
    word = examples[target] ?? target,
    index = word.indexOf(target);
  const picked = run.letterChoice,
    correct = picked === target;
  const instruction = 'Найди такую же букву.';
  const spoken =
    'Буква ' +
    (names[target] ?? target).toLowerCase() +
    '. ' +
    word.toLowerCase() +
    '. ' +
    instruction;
  return (
    <section
      className="entry08 personal08"
      aria-label="Моя дорожка"
      aria-busy={busy}
    >
      <header className="entry08-header">
        <p className="eyebrow">Моя дорожка</p>
        <h1>Знакомимся с буквами</h1>
      </header>
      <div className="entry08-card letter-coach">
        <TaskInstruction
          sound
          text={instruction}
          speak={() => dispatch('feedback_audio', { text: spoken })}
        />
        <div className="letter-model">
          <strong>
            {target} <span>{target.toLowerCase()}</span>
          </strong>
          <WordArt word={word} />
        </div>
        <div className="letter-example">
          {word.slice(0, index)}
          <mark>{target}</mark>
          {word.slice(index + 1)}
        </div>
        <div className="letter-options" role="group" aria-label="Выбери букву">
          {letterOptions(run, target).map((choice) => (
            <button
              type="button"
              key={choice}
              disabled={busy || correct}
              aria-pressed={picked === choice}
              data-correct={correct && picked === choice}
              onClick={() => dispatch('personal_letter', { target, choice })}
            >
              {choice}
            </button>
          ))}
        </div>
        <p role="status">
          {correct
            ? 'Верно!'
            : picked
              ? 'Сравни с большой буквой и попробуй ещё раз.'
              : 'Нажми на одну из трёх букв.'}
        </p>
        <button
          className="primary"
          disabled={busy || !correct}
          onClick={() => dispatch('personal_letter_next', { target })}
        >
          {letters.length > 1 ? 'Следующая буква' : 'К заданию'}{' '}
          <ArrowRight size={18} />
        </button>
        <div className="entry08-actions personal08-footer">
          <button disabled={busy} onClick={() => dispatch('personal_pause')}>
            <Pause size={18} /> Пауза
          </button>
        </div>
        {status && (
          <p className="entry08-status" role="status">
            {status}
          </p>
        )}
        {error && (
          <p className="entry08-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
