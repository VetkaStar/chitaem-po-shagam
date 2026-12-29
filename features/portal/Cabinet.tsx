import { BookOpen, ChartNoAxesColumn, Route, Star } from 'lucide-react';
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
  lastTitle,
  onContinue,
  onPrograms,
  onResults,
  onPersonal,
  onEdit,
  onLogout,
}: {
  profile: Profile;
  stars: number;
  history?: Entry[];
  lastTitle?: string;
  onContinue?: () => void;
  onPrograms?: () => void;
  onResults?: () => void;
  onPersonal?: () => void;
  onEdit: () => void;
  onLogout?: () => void;
}) {
  return (
    <section className="portal-panel cabinet">
      <div className="home-greeting">
        <div>
          <p className="eyebrow">МОЙ КАБИНЕТ</p>
          <h1>{profile.name}, это твоё место</h1>
          <span className="pill"><Star size={18} aria-hidden="true" /> {stars} {plural(stars, ['звезда', 'звезды', 'звёзд'])}</span>
        </div>
        <img src="./reading-fox.webp" width="104" height="104" alt="" />
      </div>
      <div className="cabinet-resume">
        {lastTitle && <div><small>Последнее занятие</small><strong>{lastTitle}</strong></div>}
        {onContinue && <button className="primary" onClick={onContinue}>{lastTitle ? 'Продолжить занятие' : 'Открыть свободный тренажёр'}</button>}
      </div>
      <div className="cabinet-paths">
        {onPersonal && lastTitle !== 'Моя дорожка' && <button onClick={onPersonal}><Route size={21} />Моя дорожка</button>}
        {onPrograms && <button onClick={onPrograms}><BookOpen size={21} />Учебные программы</button>}
        {onResults && <button onClick={onResults}><ChartNoAxesColumn size={21} />Результаты учебных программ</button>}
      </div>
      <h2>Последние задания в тренажёрах</h2>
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
      ) : <p>После первого задания здесь появится твой результат.</p>}
      <p className="storage-note">
        Результаты программ и личной дорожки хранятся отдельно. Весь прогресс остаётся в этом браузере.
      </p>
      <div className="curriculum-actions">
        <button onClick={onEdit}>Изменить имя и возраст</button>
        {onLogout && <button onClick={onLogout}>Выйти из профиля</button>}
      </div>
    </section>
  );
}
