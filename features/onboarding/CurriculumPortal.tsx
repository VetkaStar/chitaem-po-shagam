import { useEffect, useEffectEvent, useLayoutEffect, useState } from 'react';
import { BookOpen, Puzzle, Route } from 'lucide-react';
import { browserStorage } from '../../lib/progress/profile-storage';
import { loadBundledSupply } from '../../lib/curriculum/bundled.js';
import type { Supply } from '../../lib/curriculum/types.js';
import { IndexedDbProgressStore } from '../../lib/progress/indexed-db.js';
import { CurriculumController } from '../curriculum/controller.js';
import EntryRoot from '../entry08/EntryRoot';
import CurriculumSession from '../curriculum/CurriculumSession';
import ProgramOverview from './ProgramOverview';
import StudyLoading from './StudyLoading';
export interface CurriculumPortalProps {
  catalog?: boolean;
  resume?: 'program' | 'report';
  onStudy?: (route: 'curriculum' | 'program') => void;
  suspended?: boolean;
  settings: import('../lesson/config').Settings;
  onPreferences?: (
    q: import('../../lib/curriculum/types.js').Questionnaire,
  ) => void;
  sound: boolean;
  speak: (text: string) => void;
  onExit: () => void;
}
interface Ready {
  supply: Supply;
  controller: CurriculumController;
}
export default function CurriculumPortal(props: CurriculumPortalProps) {
  const [screen, setScreen] = useState<'catalog' | 'personal' | 'program' | 'report'>(props.resume ?? (props.catalog ? 'catalog' : 'personal'));
  const resume = props.resume;
  const [selecting, setSelecting] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [screen]);
  const [ready, setReady] = useState<Ready | null>(null),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  const record = useEffectEvent((route: 'curriculum' | 'program') => props.onStudy?.(route));
  useEffect(() => {
    if (!ready) return;
    if (screen === 'personal') record('curriculum');
    if (screen === 'program' && ready.controller.snapshot().profile.currentProgramId) record('program');
  }, [screen, ready]);
  useEffect(() => {
    let cancelled = false;
    let store: IndexedDbProgressStore | undefined;
    setReady(null);
    setError(false);
    const open = async () => {
      try {
        const supply = await loadBundledSupply();
        const exposures = await import('../free-practice/service');
        await exposures.waitForFreeExposure();
        if (cancelled) return;
        store = new IndexedDbProgressStore(supply);
        const controller = await CurriculumController.open(
          supply,
          store,
          browserStorage,
        );
        if (!cancelled) {
          const state = controller.snapshot();
          const currentProgram = state.profile.currentProgramId;
          if (!currentProgram)
            setScreen(previous => previous === 'program' ? 'catalog' : previous);
          else if (resume === 'program' && state.studyMode === 'free' && !controller.currentProgramPractice())
            await controller.selectProgram(currentProgram);
          if (!cancelled) setReady({ supply, controller });
        }
      } catch {
        if (!cancelled) setError(true);
        if (store) await store.close().catch(() => undefined);
      }
    };
    void open();
    return () => {
      cancelled = true;
      if (store) void store.close().catch(() => undefined);
    };
  }, [attempt, resume]);
  if (ready && screen === 'catalog')
    return (
      <section className="portal-panel program-catalog" aria-label="Учебные программы" aria-busy={selecting}>
        <p className="eyebrow">УЧЕБНЫЕ ПРОГРАММЫ</p>
        <h1>Выбери свой путь</h1>
        <p>Для самостоятельных занятий выбери «Мою дорожку». В двух других программах чтение вслух проверяет взрослый. У каждого пути свой прогресс.</p>
        <div className="portal-grid">
          <button className="portal-card" disabled={selecting} onClick={() => setScreen('personal')}>
            <Route size={28} aria-hidden="true" />
            <b>Моя дорожка</b><span>Начни с букв, подбери уровень или продолжи занятие. Можно заниматься без микрофона.</span>
          </button>
          {ready.supply.curriculum.programs.map((program, index) => (
            <button className="portal-card" key={program.id} disabled={selecting} onClick={async () => {
              setSelecting(true);
              setSelectionError('');
              try {
                await ready.controller.selectProgram(program.id);
                setScreen('program');
              } catch {
                setSelectionError('Не удалось открыть программу. Попробуй ещё раз.');
              } finally { setSelecting(false); }
            }}>
              {index === 0 ? <Puzzle size={28} aria-hidden="true" /> : <BookOpen size={28} aria-hidden="true" />}
              <b>{program.title}</b>
              <span>{index === 0 ? 'Соединяем буквы в слоги, а затем читаем слово целиком.' : 'Узнаём целое слово и разбираем, из каких частей оно состоит.'}</span>
            </button>
          ))}
        </div>
        {selectionError && <p role="alert">{selectionError}</p>}
        <div className="curriculum-actions">
          <button onClick={() => setScreen('report')} disabled={selecting}>Результаты учебных программ</button>
          <button onClick={props.onExit} disabled={selecting}>К тренажёрам</button>
        </div>
      </section>
    );
  if (ready && screen === 'report')
    return <ProgramOverview {...ready} onContinue={() => setScreen('program')}
      onPersonal={() => setScreen('personal')} onExit={() => setScreen('catalog')} />;
  if (ready && screen === 'program')
    return <CurriculumSession controller={ready.controller}
      onPersonal={()=>setScreen('personal')}
      allowProgramSelection={false}
      programs={ready.supply.curriculum.programs} sound={props.sound} speak={props.speak}
      onExit={props.onExit} onRoadmap={() => setScreen('catalog')} roadmapLabel="К выбору программы" />;
  if (ready)
    return (
      <>
      {props.catalog && <button onClick={() => setScreen('catalog')}>К выбору программы</button>}
      <EntryRoot
        {...props}
        controller={ready.controller}
        supply={ready.supply}
      />
      </>
    );
  if (!error) return <StudyLoading onExit={props.onExit} />;
  return (
    <section className="portal-panel" aria-label="Учебные программы">
      <h1>Учебные программы</h1>
      <div role="alert">
        <p>
          Не удалось открыть учебные программы или сохранение. Можно повторить
          попытку или перейти к тренажёрам.
        </p>
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>
          Повторить попытку
        </button>
      </div>
      <button type="button" onClick={props.onExit}>
        Все тренажёры
      </button>
    </section>
  );
}
