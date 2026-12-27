import { beforeFreeSpeech } from '../free-practice/audio';
import type { SpeechController } from './lesson-speech-types';
import { narratorUtterance } from '../../lib/narrator-utterance';
import { speakPiper, stopPiperSpeech } from '../../lib/piper-speech';
import { Settings } from './config';
import type { Dispatch, SetStateAction, RefObject } from 'react';

/** Extracted action: state remains owned by useLesson. */
export function createVoiceHandler(context: {
  setCooldown: Dispatch<SetStateAction<boolean>>;
  recognition: RefObject<SpeechController | null>;
  speechEpoch: RefObject<number>;
  settings: Settings;
  releaseSoon: (delay?: number) => void;
  setSpeaking: Dispatch<SetStateAction<boolean>>;
  onExposureError?: () => void;
  onSpeechStatus?: (text: string) => void;
}) {
  const {
    setCooldown,
    recognition,
    speechEpoch,
    settings,
    releaseSoon,
    setSpeaking,
  } = context;
  return function speak(text: string, target?: string) {
    stopPiperSpeech();
    setCooldown(true);
    recognition.current?.setEnabled?.(false);
    speechEpoch.current++;
    const token = speechEpoch.current;
    context.onSpeechStatus?.('');
    if (!settings.sound) {
      releaseSoon();
      return;
    }
    if (settings.narrator?.startsWith('piper-')) {
      window.speechSynthesis?.cancel();
      setSpeaking(true);
      const finish = () => {
        if (speechEpoch.current !== token) return;
        setSpeaking(false);
        setCooldown(true);
        releaseSoon(450);
      };
      const start = () => {
        if (speechEpoch.current !== token) return;
        speakPiper(text, {
          slow: settings.slow,
          rate: settings.narrationRate,
          narrator: settings.narrator,
          onStatus: (value) => {
            if (speechEpoch.current === token) context.onSpeechStatus?.(value);
          },
          onEnd: () => {
            if (speechEpoch.current !== token) return;
            finish();
            context.onSpeechStatus?.('');
          },
          onError: (error) => {
            if (speechEpoch.current !== token) return;
            finish();
            context.onSpeechStatus?.(`Озвучка недоступна: ${error.message}`);
          },
        });
      };
      const pending = beforeFreeSpeech(text, target);
      if (!pending) start();
      else
        void pending.then(start).catch(() => {
          if (speechEpoch.current !== token) return;
          finish();
          context.onExposureError?.();
        });
      return;
    }
    if (!('speechSynthesis' in window)) {
      releaseSoon();
      return;
    }
    speechSynthesis.cancel();
    const u = narratorUtterance(text, settings);
    if (!u) {
      releaseSoon();
      return;
    }
    setSpeaking(true);
    u.onstart = () => {
      if (speechEpoch.current === token) context.onSpeechStatus?.('Воспроизведение…');
    };
    u.onend = u.onerror = (event: SpeechSynthesisEvent) => {
      if (speechEpoch.current !== token) return;
      setSpeaking(false);
      context.onSpeechStatus?.(event?.type === 'error' ? 'Озвучка недоступна' : '');
      setCooldown(true);
      releaseSoon(450);
    };
    const pending = beforeFreeSpeech(text, target);
    if (!pending) speechSynthesis.speak(u);
    else
      void pending
        .then(() => {
          if (speechEpoch.current === token) speechSynthesis.speak(u);
        })
        .catch(() => {
          if (speechEpoch.current === token) {
            setSpeaking(false);
            releaseSoon();
            context.onExposureError?.();
          }
        });
  };
}
