'use client';
import { BookOpen, Menu, Settings2, Star, UserRound } from 'lucide-react';
import { plural } from '@/lib/plural';
import type { LessonModel } from './use-lesson';
export default function LessonHeader({
  model,
  onHome,
  onCabinet,
  onMenu,
  menuOpen = false,
  onAbout,
  active,
  hasProfile = true,
}: {
  model: Pick<LessonModel, 'stop' | 'setParent' | 'stars'>;
  onHome: () => void;
  onCabinet: () => void;
  onMenu: () => void;
  menuOpen?: boolean;
  onAbout?: () => void;
  active?: string;
  hasProfile?: boolean;
}) {
  const { stop, setParent, stars } = model;
  return (
    <header className="app-bar" inert={menuOpen}>
      <div className="app-bar-inner">
        <a
          className="app-brand"
          href="./"
          onClick={(e) => {
            e.preventDefault();
            onHome();
          }}
          aria-label="Читаем по шагам — главная"
        >
          <span className="app-brand-mark">
            <BookOpen size={20} />
          </span>
          <span className="app-brand-name">
            Читаем <span>по шагам</span>
          </span>
        </a>
        <div className="app-bar-actions">
          {hasProfile && (
            <span className="app-bar-stars" aria-label={`Звёзд: ${stars}`}>
              <Star size={16} />
              <span>{stars}</span>
              <span className="app-bar-stars-word">
                {plural(stars, ['звезда', 'звезды', 'звёзд'])}
              </span>
            </span>
          )}
          {hasProfile ? <button
            aria-label="Мой кабинет"
            className={
              'app-bar-button' + (active === 'cabinet' ? ' selected' : '')
            }
            onClick={onCabinet}
          >
            <UserRound size={18} />
            <span>Мой кабинет</span>
          </button> : (
            <button type="button" className="header-about" onClick={onAbout}>О проекте</button>
          )}
          <button
            aria-label="Для взрослого"
            className="app-bar-button"
            onClick={() => {
              stop();
              setParent(true);
            }}
          >
            <Settings2 size={18} />
            <span>Для взрослого</span>
          </button>
          {hasProfile && <button
            className="app-bar-menu"
            aria-label="Открыть меню"
            aria-expanded={menuOpen}
            onClick={onMenu}
          >
            <Menu size={20} />
          </button>}
        </div>
      </div>
    </header>
  );
}
