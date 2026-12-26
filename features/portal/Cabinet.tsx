import { Star } from 'lucide-react';
import type { Profile } from './profile';
import { plural } from '../../lib/plural';
import { stages, type Entry } from '../lesson/config';

function activityLabel(entry: Entry) {
  if (entry.result === 'comprehension') return 'Тексты · Ответы на вопросы';
  if (entry.result === 'text-read') return 'Тексты · Прочитано';
  if (entry.result === 'text-write') return 'Тексты · Написано';
  const section = stages.find((stage) => stage.id === entry.stage)?.name ?? 'Занятие';
  const result = entry.result === 'success' ? 'Выполнено'
    : entry.result === 'skip' || entry.result === 'skipped' ? 'Пропущено'
    : entry.result === 'repeat-success' ? 'Повторено' : 'Тренировка';
  return `${section} · ${result}`;
}
export default function Cabinet({
  profile,
  stars,
  history = [],
  onContinue,
  onPrograms,
  onEdit,
  onLogout,
}: {
  profile: Profile;
  stars: number;
  history?: Entry[];
  onContinue?: () => void;
  onPrograms?: () => void;
  onEdit: () => void;
  onLogout?: () => void;
}) {
  return (
    <section className="portal-panel cabinet">
      <p className="eyebrow">МОЙ КАБИНЕТ</p>
      <h1>{profile.name}, это твоё место</h1>
      <p className="star-total">
        <Star /> {stars} {plural(stars, ['звезда', 'звезды', 'звёзд'])}
      </p>
      <div className="curriculum-actions">
        <button onClick={onEdit}>Изменить имя и возраст</button>
        {onLogout && <button onClick={onLogout}>Выйти из профиля</button>}
      </div>
      <h2>Мои занятия</h2>
      <div className="curriculum-actions">
        {onContinue && <button onClick={onContinue}>Открыть свободный тренажёр</button>}
        {onPrograms && <button onClick={onPrograms}>Программы и учебные результаты</button>}
      </div>
      <h2>Последние задания</h2>
      {history.length ? (
        <ol className="activity-history">
          {history.slice(-10).reverse().map((entry, index) => (
            <li key={`${entry.at}:${index}`}>
              <strong>{entry.target}</strong>
              <span>{activityLabel(entry)}</span>
              <time dateTime={entry.at}>{new Date(entry.at).toLocaleDateString('ru-RU')}</time>
            </li>
          ))}
        </ol>
      ) : <p>Здесь появятся действия после первых занятий.</p>}
      <p className="storage-note">
        Здесь видны последние задания свободной тренировки. Результаты программ
        хранятся отдельно. Весь прогресс остаётся в этом браузере.
      </p>
    </section>
  );
}
