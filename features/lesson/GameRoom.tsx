import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Leaf, RotateCcw } from 'lucide-react';
import { activeProfileId } from '../../lib/progress/profile-storage';
import { DialogDescription, DialogTitle } from '../../components/ui/dialog';

type RoomProps = {
  sound: boolean;
  motion: boolean;
  onClose: () => void;
  onMove: () => void;
};

/** Isolate game styles and timers. Neither a learner's name nor their local ID
 * needs to reach the server. Dismissing the dialog unloads the whole frame. */
export default function GameRoom({
  sound,
  motion,
  onClose,
  onMove,
}: RoomProps) {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [adventures, setAdventures] = useState(false);
  const [atMenu, setAtMenu] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const controls = new URLSearchParams({ profile: activeProfileId() });
  if (adventures) controls.set('embedded', '1');
  const gallery = adventures
    ? './games/adventures/index.html'
    : './games/index.html';
  if (!sound) controls.set('mute', '1');
  if (!motion) controls.set('motion', 'off');
  useEffect(() => {
    if (phase !== 'loading') return;
    const timer = setTimeout(() => setPhase('error'), 25000);
    return () => clearTimeout(timer);
  }, [phase, attempt, adventures]);
  useEffect(() => {
    if (phase !== 'ready') return;
    const doc = frame.current?.contentDocument;
    const root = doc?.getElementById('root');
    const modal = doc?.querySelector('dialog');
    if (!doc || !root) return;
    // Both bundles replace the root's children on entering a game. Don't
    // observe score updates or the individual frames of moving games.
    const sync = () =>
      setAtMenu(!!root.querySelector('button[data-game]') && !modal?.open);
    const observer = new MutationObserver(sync);
    observer.observe(root, { childList: true });
    if (modal)
      observer.observe(modal, { attributes: true, attributeFilter: ['open'] });
    sync();
    function leave(event: KeyboardEvent) {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !doc?.querySelector('dialog[open]')
      )
        onClose();
    }
    doc.addEventListener('keydown', leave);
    return () => {
      observer.disconnect();
      doc.removeEventListener('keydown', leave);
    };
  }, [phase, onClose]);
  return (
    <>
      <DialogTitle className="ui-visually-hidden">Игротека лисёнка</DialogTitle>
      <DialogDescription className="ui-visually-hidden">
        Четырнадцать игр в двух подборках. К занятию можно вернуться в любой
        момент.
      </DialogDescription>
      <div className="games-window" aria-busy={phase === 'loading'}>
        {phase !== 'error' && (
          <iframe
            key={gallery + attempt}
            ref={frame}
            title={adventures ? 'Приключения лисёнка' : 'Игры и альбом наклеек'}
            allow="camera 'none'; microphone 'none'; geolocation 'none'"
            referrerPolicy="no-referrer"
            src={gallery + '#' + controls.toString()}
            data-ready={phase === 'ready'}
            onLoad={(event) => {
              const content = event.currentTarget.contentDocument;
              setPhase(
                content?.querySelectorAll('button[data-game]').length ===
                  (adventures ? 8 : 6)
                  ? 'ready'
                  : 'error',
              );
            }}
            onError={() => setPhase('error')}
          />
        )}
        {phase !== 'ready' && (
          <div role="status" className="games-loading">
            <img src="./reading-fox.webp" width="116" height="116" alt="" />
            {phase === 'loading' ? (
              <p>Открываем игротеку…</p>
            ) : (
              <>
                <p>Не удалось загрузить игры. Занятие можно продолжить.</p>
                <button
                  type="button"
                  onClick={() => {
                    setAttempt((n) => n + 1);
                    setPhase('loading');
                  }}
                >
                  <RotateCcw size={18} /> Попробовать ещё раз
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <div className="games-toolbar">
        <button type="button" onClick={onClose}>
          <ArrowLeft size={18} /> Вернуться
        </button>
        <button
          type="button"
          className="game-gallery-switch"
          disabled={phase === 'loading'}
          hidden={phase === 'ready' && !atMenu}
          onClick={() => {
            setAdventures(!adventures);
            setPhase('loading');
          }}
        >
          {adventures ? (
            <>
              <ArrowLeft size={18} /> Ещё 6 игр
            </>
          ) : (
            <>
              Ещё 8 игр <ArrowRight size={18} />
            </>
          )}
        </button>
        <button type="button" onClick={onMove}>
          <Leaf size={18} /> Разминка
        </button>
      </div>
    </>
  );
}
