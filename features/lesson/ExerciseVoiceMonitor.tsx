import type { ExerciseModel } from './exercise-types';

/** Reuse the feedback line for listening. The prompt stays still while the
 * meter animates and never echoes the same loading message a second time. */
export function microphonePrompt({
  loadingSpeech,
  attemptStatus,
  micLevel,
}: Pick<ExerciseModel, 'loadingSpeech' | 'attemptStatus' | 'micLevel'>) {
  if (loadingSpeech) {
    const percent = attemptStatus.match(/\d+%/)?.[0];
    return percent ? 'Готовлю микрофон… ' + percent : 'Готовлю микрофон…';
  }
  return attemptStatus || (micLevel > 0.025 ? 'Слышу звук' : 'Я слушаю');
}

/** Match the mic icon's footprint. The accessible action name stays the same. */
export default function ExerciseVoiceMonitor({
  spectrum,
  paused,
}: {
  spectrum: ExerciseModel['spectrum'];
  paused: boolean;
}) {
  return (
    <svg className="mic-signal" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => {
        const value = Math.max(spectrum[2 * index] || 0, spectrum[2 * index + 1] || 0);
        const height = paused ? 4 : 4 + Math.min(1, value) * 18;
        return (
          <rect key={index} x={index * 4 + 0.5} y={(24 - height) / 2}
            width="3" height={height} rx="1.5" fill="currentColor" />
        );
      })}
    </svg>
  );
}
