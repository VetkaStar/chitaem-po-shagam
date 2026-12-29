import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { FreeExposure } from '../../lib/curriculum/free-exposure.js';
import { setMaterialPending } from './material-ready';
import { registerFreeTexts } from './audio.js';
import { RetryGroup } from './retry-group';

function SaveError({ retry }: { retry: () => void }) {
  const group = useContext(RetryGroup);
  useLayoutEffect(() => {
    group?.add(retry);
    return () => {
      group?.delete(retry);
    };
  }, [retry, group]);
  function repeat() {
    if (group?.size) for (const action of group) action();
    else retry();
  }
  return (
    <div role="alert">
      <p>{group ? 'Не сохранено' : 'Не удалось сохранить показ материала.'}</p>
      <button type="button" onClick={repeat}>
        Повторить попытку
      </button>
      <p>Можно вернуться к разделам через верхнее меню.</p>
    </div>
  );
}
export type ExposureRecorder = (input: FreeExposure) => Promise<void>;
export const FreeExposureContext = createContext<ExposureRecorder | null>(null);
/** The caller owns exercise state; only its material waits for durable storage. */
export function useFreeExposure(input: FreeExposure): {
  ready: boolean;
  blocker: ReactNode;
} {
  const record = useContext(FreeExposureContext);
  const key = JSON.stringify(input);
  const [saved, setSaved] = useState(''),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  const empty = ![
    ...(input.texts ?? []),
    ...(input.promptedTexts ?? []),
    ...(input.heardPassages ?? []),
  ].some((x) => x.trim());
  useEffect(() => {
    if (!record || empty) return;
    let cancelled = false;
    setError(false);
    const exposure: FreeExposure = JSON.parse(key);
    registerFreeTexts(exposure);
    void record(exposure)
      .then(() => {
        if (!cancelled) setSaved(key);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [record, key, attempt, empty]);
  const ready = !record || empty || saved === key;
  const id = useRef({});
  useLayoutEffect(() => {
    const materialId = id.current;
    setMaterialPending(materialId, !ready);
    return () => setMaterialPending(materialId, false);
  }, [ready]);
  return {
    ready,
    blocker: (
      <section className="curriculum-step" aria-busy={!error}>
        {error ? (
          <SaveError retry={() => setAttempt((n) => n + 1)} />
        ) : (
          <p role="status">Готовим задание…</p>
        )}
      </section>
    ),
  };
}
