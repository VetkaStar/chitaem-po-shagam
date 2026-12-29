import type { Narrator } from './narrator-models';
type Options = {
  narrator?: Narrator;
  slow: boolean;
  rate?: number;
  onStatus?: (text: string) => void;
  onEnd: () => void;
  onError: (error: Error) => void;
};
let cancelCurrent: (() => void) | undefined;
export function stopPiperSpeech() {
  cancelCurrent?.();
  cancelCurrent = undefined;
}
/** Text and generated audio stay on the device. This facade keeps worker code lazy. */
export function speakPiper(text: string, options: Options) {
  stopPiperSpeech();
  let stopped = false,
    url: string | undefined,
    cancelGeneration: (() => void) | undefined;
  const audio = new Audio();
  audio.preservesPitch = true;
  const rate = typeof options.rate === "number" && Number.isFinite(options.rate)
    ? Math.min(1.5, Math.max(0.5, options.rate)) : options.slow ? 0.8 : 1;
  const cancel = () => {
    if (stopped) return;
    stopped = true;
    cancelGeneration?.();
    audio.onended = audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (url) URL.revokeObjectURL(url);
    if (cancelCurrent === cancel) cancelCurrent = undefined;
  };
  cancelCurrent = cancel;
  // Prime the same media element during the explicit click, before model download.
  audio.src =
    'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  audio.playbackRate = rate;
  void audio.play().catch(() => {});
  const fail = (error: unknown) => {
    if (stopped) return;
    cancel();
    options.onError(error instanceof Error ? error : new Error(String(error)));
  };
  options.onStatus?.('Подготавливаю голос Piper…');
  // Keep the worker's lifetime out of Vite's import/preload promise.
  // Moving to the next card is a normal cancellation, not a missing chunk.
  async function play() {
      const client = await import('./piper-client');
      if (stopped) return;
      cancelGeneration = client.cancelPiperGeneration;
      const wav = await client.generatePiper(text, (value) => {
        if (!stopped) options.onStatus?.(value);
      }, options.narrator ?? 'piper-irina');
      if (stopped) return;
      url = URL.createObjectURL(wav);
      audio.src = url;
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      audio.onended = () => {
        if (!stopped) {
          cancel();
          options.onEnd();
        }
      };
      audio.onerror = () =>
        fail(new Error('Не удалось воспроизвести озвучку.'));
      options.onStatus?.('Воспроизведение…');
      await audio.play();
  }
  void play().catch(fail);
  return cancel;
}
