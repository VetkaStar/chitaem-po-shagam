'use client';
import { useEffect, useId, useState, useRef } from 'react';
import { ChevronDown, Gamepad2, Info, Leaf, Settings2, UserRound, X } from 'lucide-react';
import { navigationSections as sections, navigationSectionId } from '../trainers/navigation';
import type { LessonModel } from './use-lesson';
export default function LessonSidebar({
  model,
  active: materialSection,
  selectedItem,
  onSelect,
  onAbout,
  onCabinet,
  onGames,
  onClose,
  open = false,
  disabled = false,
}: {
  model: Pick<LessonModel, 'stop' | 'setRest' | 'setParent'>;
  active: string;
  selectedItem?: string;
  onSelect: (id: string) => void;
  onAbout: () => void;
  onCabinet: () => void;
  onGames: () => void;
  onClose: () => void;
  open?: boolean;
  disabled?: boolean;
}) {
  const { stop, setRest, setParent } = model;
  const active = navigationSectionId(materialSection);
  const [expanded, setExpanded] = useState<string | null>(null);
  const menuId = useId();
  const navigation = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(null);
    };
    const outside = (event: PointerEvent) => {
      if (
        window.innerWidth >= 700 &&
        window.innerWidth <= 1099 &&
        event.target instanceof Node &&
        !navigation.current?.contains(event.target)
      )
        setExpanded(null);
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
    };
  }, [expanded]);
  useEffect(() => {
    // On tablets the submenu floats above the lesson. Only a deliberate
    // click should open it, including after rotating a phone or tablet.
    const tablet = window.matchMedia('(min-width: 700px) and (max-width: 1099px)');
    const sync = () => setExpanded(
      !tablet.matches && sections.some(
        (section) => section.id === active && section.items.length > 1,
      ) ? active : null,
    );
    sync();
    tablet.addEventListener('change', sync);
    return () => tablet.removeEventListener('change', sync);
  }, [active]);
  return (
    <aside
      ref={navigation}
      className="app-nav"
      data-open={open ? '' : undefined}
      role={open ? 'dialog' : undefined}
      aria-modal={open || undefined}
      aria-label={open ? 'Меню занятий' : undefined}
    >
      <div className="app-nav-panel">
        <div className="app-nav-head">
          <p className="app-nav-title">Тренажёры</p>
          <button
            className="app-nav-close"
            aria-label="Закрыть меню"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Разделы">
          {sections.map((s, i) => (
            <div className="app-nav-group" key={s.id}>
              <button
                className={
                  'app-nav-item' + (active === s.id ? ' selected' : '')
                }
                aria-current={
                  active === s.id
                    ? s.items.length === 1
                      ? 'page'
                      : 'step'
                    : undefined
                }
                aria-expanded={
                  s.items.length > 1 ? expanded === s.id : undefined
                }
                aria-controls={
                  s.items.length > 1 ? `${menuId}-${s.id}` : undefined
                }
                disabled={disabled}
                onClick={() => {
                  if (s.items.length === 1) {
                    setExpanded(null);
                    onSelect(s.items[0].id);
                  } else
                    setExpanded((current) => (current === s.id ? null : s.id));
                }}
              >
                <b>0{i + 1}</b>
                <span>{s.name}</span>
                {s.items.length > 1 && (
                  <ChevronDown
                    className="app-nav-chevron"
                    size={16}
                    aria-hidden="true"
                  />
                )}
              </button>
              {s.items.length > 1 && (
                <div
                  id={`${menuId}-${s.id}`}
                  className="app-nav-submenu"
                  hidden={expanded !== s.id}
                >
                  {s.items.map((item) => (
                    <button
                      key={item.id}
                      className={
                        'app-nav-child' +
                        (selectedItem === item.id ? ' selected' : '')
                      }
                      aria-current={
                        selectedItem === item.id ? 'page' : undefined
                      }
                      disabled={disabled}
                      onClick={() => {
                        if (window.innerWidth >= 700 && window.innerWidth < 1100)
                          setExpanded(null);
                        onSelect(item.id);
                      }}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="app-nav-extra">
          <button
            className="app-nav-quiet"
            onClick={() => {
              onClose();
              stop();
              setRest(true);
            }}
          >
            <Leaf size={18} />
            <span>Разминка</span>
          </button>
          <button
            className="app-nav-quiet games-shortcut"
            aria-label="Игротека"
            title="Игротека"
            onClick={() => { onClose(); onGames(); }}
          >
            <Gamepad2 size={18} />
            <span>Игротека</span>
          </button>
          <button
            className={
              'app-nav-quiet about-link' +
              (active === 'about' ? ' selected' : '')
            }
            aria-label="О проекте"
            title="О проекте"
            onClick={onAbout}
          >
            <Info size={18} />
            <span>О проекте</span>
          </button>
        </div>
        <div className="app-nav-account">
          <button
            className="app-nav-quiet"
            onClick={onCabinet}
            disabled={disabled}
          >
            <UserRound size={18} />
            <span>Мой кабинет</span>
          </button>
          <button
            className="app-nav-quiet"
            onClick={() => {
              onClose();
              stop();
              setParent(true);
            }}
          >
            <Settings2 size={18} />
            <span>Для взрослого</span>
          </button>
        </div>
      </div>
      <button
        className="app-nav-backdrop"
        aria-label="Закрыть меню"
        tabIndex={-1}
        onClick={onClose}
      />
    </aside>
  );
}
