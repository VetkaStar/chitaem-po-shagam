import { createContext, useLayoutEffect, useRef, type MouseEvent } from 'react';

export const NarrationLabel = createContext('');

/** Capture the actual button before an async save or a disabled state takes focus away. */
export function useNarrationStatus(speaking: boolean, status: string) {
  const source = useRef<HTMLButtonElement | null>(null);
  const message = status || (speaking ? 'Готовлю озвучку…' : '');
  const playing = message.startsWith('Воспроизведение');
  const phase = !message ? '' : !speaking ? 'error' : playing ? 'playing' : 'preparing';
  const label = !message ? '' : !speaking ? 'Нет звука' : playing ? 'Слушаем' :
    message.startsWith('Загружаю голос: ') ? message.slice('Загружаю голос: '.length) : 'Готовлю…';

  function rememberSpeaker(event: MouseEvent) {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button && (button.matches('.speak-button, .sample, [aria-label^="Послушать"]') ||
      button.querySelector('.lucide-volume-2') || button.textContent.trim().startsWith('Послушать'))) {
      source.current = button;
    } else if (!speaking) source.current = null;
  }
  useLayoutEffect(() => {
    if (!phase) {
      source.current = null;
      return;
    }
    const button = source.current;
    if (!button?.isConnected) return;
    const title = button.getAttribute('title');
    button.dataset.narration = phase;
    button.title = message;
    return () => {
      delete button.dataset.narration;
      if (title === null) button.removeAttribute('title');
      else button.title = title;
    };
  }, [phase, message]);
  return { message, label, rememberSpeaker };
}
