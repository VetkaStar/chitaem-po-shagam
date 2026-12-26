import { useState, type ReactNode } from 'react';
import { ArrowRight, BookOpen, LockKeyhole, Plus } from 'lucide-react';
import {
  bootProfile,
  listLocalProfiles,
  chooseProfile,
} from '../../lib/progress/profile-storage';

export default function ProfileGate({ children }: { children: ReactNode }) {
  const [state] = useState(() => {
    try {
      return {
        active: bootProfile(),
        profiles: listLocalProfiles(),
        error: '',
      };
    } catch {
      return {
        active: false,
        profiles: [],
        error:
          'Не удалось прочитать профили. Данные не удалены. Разрешите хранение данных сайта и повторите попытку.',
      };
    }
  });
  const [error, setError] = useState(state.error);
  if (state.active) return children;
  const choose = (id?: string) => {
    try {
      chooseProfile(id);
    } catch {
      setError(
        'Не удалось открыть профиль. Данные сохранены. Попробуйте ещё раз.',
      );
    }
  };
  return (
    <main className="profile-picker">
      <div className="profile-picker-inner">
        <div className="profile-art" aria-hidden="true">
          <img src="./reading-fox.webp" width="640" height="640" alt="" fetchPriority="high" />
        </div>
        <header>
          <div className="app-brand">
            <div className="app-brand-mark"><BookOpen size={22} /></div>
            <div className="app-brand-name">Читаем <span>по шагам</span></div>
          </div>
          <h1>Кто будет <span>заниматься?</span></h1>
        </header>
        <section className="profile-options" aria-label="Профили">
          {error && <p role="alert">{error}</p>}
          {state.error ? (
            <button className="primary" onClick={() => location.reload()}>Повторить попытку</button>
          ) : (
            <>
              {state.profiles.map((profile) => (
                <button className="portal-card" key={profile.id} onClick={() => choose(profile.id)}>
                  <span className="profile-book" aria-hidden="true">
                    {Array.from(profile.name.trim())[0]}
                  </span>
                  <span className="profile-label">
                    <b dir="auto">{profile.name}</b>
                    <span>Продолжить занятия</span>
                  </span>
                  <ArrowRight className="profile-arrow" aria-hidden="true" size={23} />
                </button>
              ))}
              <button className="profile-create" onClick={() => choose()}>
                <Plus size={21} aria-hidden="true" /> Создать новый профиль
              </button>
              <p className="profile-privacy">
                <LockKeyhole size={16} aria-hidden="true" />
                Прогресс хранится в этом браузере.
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
