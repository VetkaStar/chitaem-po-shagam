import { ArrowLeft } from 'lucide-react';
import StudyLoading from '../onboarding/StudyLoading';
import EntryScreens from './EntryScreens';
import PersonalLesson from './PersonalLesson';
import LetterSteps from './LetterSteps';
import { useEntry08 } from './use-entry08';
import type { CurriculumController } from '../curriculum/controller';
import type { Supply } from '../../lib/curriculum/types';
import type { Settings } from '../lesson/config';
export default function EntryRoot(props: {
  controller: CurriculumController;
  supply: Supply;
  settings: Settings;
  suspended?: boolean;
  onExit: () => void;
  media?: ReturnType<typeof import('./media').createEntryMedia>;
}) {
  const m = useEntry08(
    props.controller,
    props.supply,
    props.settings,
    props.onExit,
    props.media,
    props.suspended,
  );
  if (!m.ui && !m.error) return <StudyLoading onExit={props.onExit} />;
  if (!m.ui)
    return (
      <section className="portal-panel">
        <p role="alert">{m.error}</p>
        <button type="button" onClick={() => window.location.reload()}>Обновить страницу</button>
        <button type="button" onClick={props.onExit}>К тренажёрам</button>
      </section>
    );
  if (m.ui.page === 'lesson' && m.personal && m.letters.length)
    return <LetterSteps {...m} personal={m.personal} />;
  if (m.ui.page === 'lesson' && m.view && m.personal)
    return (
      <PersonalLesson
        {...m}
        view={m.view}
        voiceEnabled={m.entry?.config.input !== 'buttons'}
        number={m.personal.cursor.stepIndex + 1}
        total={props.supply.curriculum.episodes[m.personal.cursor.episodeId].steps.length}
        visitUsed={m.personal.visit.used}
        visitBudget={m.personal.visit.budget}
        playingTarget={m.personal.active?.audio?.scope === 'target'}
      />
    );
  return (
    <>
      {!m.entry && ['age', 'questions', 'interests', 'access'].includes(m.ui.page) && (
        <button disabled={m.busy} onClick={() => m.dispatch('back_to_role')}>
          <ArrowLeft size={18} aria-hidden="true" />
          Назад к выбору «Кто отвечает?»
        </button>
      )}
      <EntryScreens
        {...m}
        page={m.ui.page === 'lesson' ? 'report' : m.ui.page}
        answers={m.ui.answers}
        accessHint={m.ui.accessHint}
        companion={m.entry?.config.companion}
        played={m.entry?.active?.played}
        playingTarget={m.entry?.active?.audio?.scope === 'target'}
      />
      <button disabled={m.busy} onClick={() => m.dispatch('exit')}>
        К тренажёрам
      </button>
    </>
  );
}
