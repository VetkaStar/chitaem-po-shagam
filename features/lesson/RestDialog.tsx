'use client';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useRef, useEffect } from 'react';
import RestHub from '@/components/rest-hub';
import GameRoom from './GameRoom';
import type { LessonModel } from './use-lesson';
export default function RestDialog({
  model,
  games,
  setGames,
}: {
  games: boolean;
  setGames: (open: boolean) => void;
  model: Pick<
    LessonModel,
    | 'schedule'
    | 'paused'
    | 'rest'
    | 'stop'
    | 'setPaused'
    | 'setRest'
    | 'settings'
    | 'speak'
  >;
}) {
  const { paused, rest, stop, setPaused, setRest, settings, speak } = model;
  const engaged = useRef(false),
    opened = useRef(0);
  useEffect(() => {
    if (rest || paused) {
      engaged.current = false;
      opened.current = Date.now();
    }
  }, [rest, paused]);
  useEffect(() => {
    // Games and movement share a break, even if the child switches back.
    if (games) engaged.current = true;
  }, [games]);
  function close() {
    stop();
    model.schedule.returned(
      rest && !engaged.current && Date.now() - opened.current < 15000,
    );
    setPaused(false);
    setRest(false);
    setGames(false);
  }
  return (
    <>
      <Dialog
        open={paused || rest}
        onOpenChange={(v) => {
          stop();
          if (!v) {
            close();
          }
        }}
      >
        <DialogContent
          className={games ? 'games-dialog' : 'rest-dialog hub-dialog'}
          showCloseButton={!games}
          data-vision={settings.colorVision}
        >
          {games ? (
            <GameRoom
              sound={settings.sound}
              motion={settings.motion}
              onClose={close}
              onMove={() => setGames(false)}
            />
          ) : (
            <>
              <DialogTitle className="dialog-heading">
                Время отдохнуть
              </DialogTitle>
              <DialogDescription>
                Можно размяться, поиграть или посидеть в тишине.
              </DialogDescription>
              <RestHub
                onEngage={() => {
                  engaged.current = true;
                }}
                onGames={() => {
                  stop();
                  setGames(true);
                }}
                sound={settings.sound}
                onSpeak={speak}
                onReturn={() => {
                  close();
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
