import { useState } from 'react';
import type { CurriculumController } from './controller.js';
import type { Outcome } from '../../lib/curriculum/contracts.js';
import { useCurriculumSession } from './use-curriculum-session.js';
import { CurriculumStep } from './CurriculumStep.js';
import { DemoControls } from './DemoControls.js';
import { useInstructionAudio } from './use-instruction-audio.js';
import { ProgramPracticeList } from './ProgramPracticeList.js';
export interface CurriculumSessionProps {
  autoInstruction?: boolean;
  allowProgramSelection?: boolean;
  controller: CurriculumController;
  programs: { id: string; title: string }[];
  sound: boolean;
  instructionSound?: boolean;
  speak: (text: string) => void;
  onExit: () => void;
  onRoadmap?: () => void;
  roadmapLabel?: string;
}
const outcomes: Record<Outcome, string> = {
  correct: 'Ответ принят.',
  incorrect: 'В этот раз не получилось. Продолжим с поддержкой.',
  uncertain: 'Ответ не оценён.',
  skipped: 'Задание пропущено.',
  input_error: 'Отмечена техническая ошибка.',
};
export default function CurriculumSession({
  controller,
  autoInstruction = false,
  allowProgramSelection = true,
  programs,
  sound,
  instructionSound = sound,
  speak,
  onExit,
  onRoadmap,
  roadmapLabel = 'Моя дорожка',
}: CurriculumSessionProps) {
  const session = useCurriculumSession(controller);
  const { state, view, busy, error, status, run, act, next, setStatus } =
    session;
  const [budget, setBudget] = useState<3 | 5 | 7>(5),
    [feedback, setFeedback] = useState('');
  useInstructionAudio(
    view,
    sound && instructionSound && autoInstruction,
    speak,
  );
  const visit = state.profile.currentVisit;
  const demoMethod =
    state.studyMode === 'demonstration' &&
    (state.route?.routeId === 'p1' || state.route?.routeId === 'p2')
      ? state.route.routeId
      : null;
  const demoComfort = demoMethod
    ? (state.demonstrationRuns?.[demoMethod]?.comfort ?? null)
    : null;
  const demoComplete = controller.demonstrationComplete();
  const practice = controller.currentProgramPractice();
  const offers = status === 'program_practice_offer' ? controller.programPracticeOffers() : [];
  const guided = state.studyMode === 'recommended' && state.profile.currentProgramId &&
    state.profile.programs[state.profile.currentProgramId]?.practiceOnly;
  const needsSupport = ['capability_support_needed', 'needs_new_probe', 'missing_skill'].includes(status);
  const title = !allowProgramSelection && state.profile.currentProgramId
    ? programs.find(program => program.id === state.profile.currentProgramId)?.title
    : undefined;
  return (
    <section
      className="curriculum-session"
      aria-label="Учебная программа"
      aria-busy={busy}
    >
      <header className="curriculum-session-header">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            act(async () => {
              await controller.deferSetup();
              onExit();
            })
          }
        >
          Все тренажёры
        </button>
        <h1>{title || 'Учебная программа'}</h1>
        {onRoadmap && (
          <button type="button" disabled={busy} onClick={onRoadmap}>
            {roadmapLabel}
          </button>
        )}
        {allowProgramSelection && (
          <label>
            Программа
            <select
              aria-label="Программа"
              value={
                state.studyMode === 'recommended'
                  ? (state.route?.routeId ?? '')
                  : ''
              }
              disabled={busy}
              onChange={(e) => {
                const id = e.target.value;
                if (id)
                  act(async () => {
                    await controller.selectProgram(id);
                    setFeedback('');
                    setStatus('');
                  });
              }}
            >
              <option value="" disabled>
                Выбери программу
              </option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {!practice && <ProgramPracticeList controller={controller} busy={busy} onSelect={id => act(async () => {
        await controller.selectProgramPractice(id); setFeedback(''); setStatus('');
      })} />}
      {practice && <div className="curriculum-session-progress">
        <p>{practice.blockId.startsWith('story-') ? 'Практика: короткий текст' : practice.method === 'p1' ? 'Практика: от частей к слову' : 'Практика: от слова к частям'}</p>
        <p>Если буквы или части пока незнакомы, взрослый сначала читает их и помогает соединить. Это учебная попытка.</p>
        <button type="button" disabled={busy} onClick={() => act(async () => {
          await controller.returnToProgram(); setFeedback(''); setStatus('');
        })}>Вернуться к прежнему заданию</button>
      </div>}
      <div className="curriculum-session-progress" role="status">
        {visit
          ? 'Экраны занятия: ' + visit.actions + ' из ' + visit.budget
          : 'Занятие ещё не начато'}
        {guided && <p>Тренировка без проверки навыков</p>}
      </div>
      <DemoControls
        method={demoMethod}
        comfort={demoComfort}
        completed={demoComplete}
        busy={busy}
        onSelect={(method) =>
          act(async () => {
            await controller.selectDemonstration(method);
            setFeedback('');
            setStatus('');
          })
        }
        onComfort={(comfort) =>
          act(async () => {
            await controller.saveDemoComfort(comfort);
          })
        }
      />
      {error && (
        <div role="alert" className="curriculum-save-error">
          <p>{error}</p>
          <button
            disabled={busy}
            onClick={() =>
              act(async () => {
                await controller.refresh();
                setFeedback('');
                setStatus('');
              })
            }
          >
            Перечитать сохранение
          </button>
        </div>
      )}
      {!visit && !view && !demoComplete && (
        <div className="curriculum-session-start">
          <label>
            Длина занятия
            <select
              aria-label="Длина занятия"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value) as 3 | 5 | 7)}
              disabled={busy}
            >
              <option value={3}>3 экрана</option>
              <option value={5}>5 экранов</option>
              <option value={7}>7 экранов</option>
            </select>
          </label>
          <button
            className="primary"
            disabled={busy || state.studyMode === 'free'}
            onClick={() =>
              act(async () => {
                await controller.beginVisit(crypto.randomUUID(), budget);
                await next();
              })
            }
          >
            Начать занятие
          </button>
        </div>
      )}
      {view && (
        <CurriculumStep
          view={view}
          controller={controller}
          busy={busy}
          sound={sound}
          instructionSound={instructionSound}
          speak={speak}
          run={run}
          onContinue={async planId => {
            const saved = await controller.acknowledge(planId);
            const id = saved.profile.currentProgramId;
            const endedEpisode = id && saved.studyMode === 'recommended' &&
              saved.profile.programs[id].episodeIndex > state.profile.programs[id].episodeIndex;
            setFeedback(endedEpisode ? 'Все задания этого блока пройдены.' : '');
            if (!endedEpisode && visit && visit.actions < visit.budget && !controller.demonstrationComplete())
              await next();
          }}
          onResult={(outcome) => setFeedback(outcomes[outcome])}
        />
      )}
      {!view && visit && (
        <div className="curriculum-session-transition">
          {feedback && <p role="status">{feedback}</p>}
          {offers.length ? (
            <div>
              <p>Хочешь немного потренироваться перед следующим шагом?</p>
              <div className="curriculum-actions">
              {offers.map(offer => <button key={offer.id} type="button" disabled={busy} onClick={() => act(async () => {
                await controller.selectProgramPractice(offer.id, true);
                setFeedback(''); setStatus('');
                if (!controller.visible()) await next();
              })}>{offer.label}{offer.position ? ' - продолжить' : ''}</button>)}
              </div>
              <button type="button" disabled={busy} onClick={() => act(async () => {
                await controller.dismissProgramPractice(offers[0].id); setFeedback(''); setStatus(''); await next();
              })}>Продолжить обычный маршрут</button>
            </div>
          ) : demoComplete ? (
            <p role="status">
              Демонстрация завершена. Можно попробовать другой способ или
              выбрать программу.
            </p>
          ) : needsSupport ? (
            <div>
              <p role="status">{status === 'needs_new_probe'
                ? 'Для проверки нужны новые примеры. Все доступные примеры уже встречались.'
                : status === 'missing_skill'
                  ? 'Для проверки нужно сначала подтвердить предыдущий навык.'
                  : 'Для проверки пока не подтверждены нужные буквы или способы чтения.'}</p>
              <details className="adult-check">
                <summary>Для взрослого</summary>
                <p>Можно пройти оставшиеся задания этой программы по порядку вместе с ребёнком. Новые навыки в этом режиме не засчитываются.</p>
                <button type="button" disabled={busy} onClick={() => act(async () => {
                  await controller.continueGuidedPractice('companion');
                  setFeedback(''); setStatus(''); await next();
                })}>Продолжить без проверки</button>
              </details>
              <button type="button" disabled={busy} onClick={onExit}>К тренажёрам</button>
            </div>
          ) : status === 'pause' || status === 'await_retention' || visit.actions >= visit.budget ? (
            <>
              <p>
                {status === 'await_retention'
                  ? 'Основные задания пройдены. В следующих занятиях вернёмся к повторению.'
                  : 'Можно отдохнуть. Следующее занятие начнётся с сохранённого места.'}
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await controller.endVisit();
                    setFeedback('');
                    setStatus('');
                  })
                }
              >
                Завершить занятие
              </button>
            </>
          ) : status && status !== 'begin_visit' ? (
            <p role="status">
              {status === 'demonstration_complete'
                ? 'Знакомство с методом завершено. Можно отметить своё впечатление или попробовать другой способ.'
                : status === 'practice_path_finished_unassessed'
                  ? 'Все учебные шаги пройдены. Можно выбрать другую программу или вернуться к тренажёрам.'
                : status === 'route_complete'
                  ? 'Программа завершена.'
                  : status === 'custom_complete'
                    ? 'Дорожка завершена.'
                    : 'Для продолжения нужен отдельный шаг настройки или поддержки. Результаты сохранены.'}
            </p>
          ) : (
            <button
              className="primary"
              disabled={busy}
              onClick={() => act(async () => { setFeedback(''); await next(); })}
            >
              Дальше
            </button>
          )}
        </div>
      )}
    </section>
  );
}
