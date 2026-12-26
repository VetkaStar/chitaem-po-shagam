import { createRoot } from 'react-dom/client';
import { useLesson } from '../../features/lesson/use-lesson';
import ExerciseCard from '../../features/lesson/ExerciseCard';
import { FreeExposureContext } from '../../features/free-practice/use-free-exposure';
import '../../app/globals.css';

function Fixture() {
  const model = useLesson();
  const target = new URLSearchParams(location.search).get('word') || 'МАМА';
  return <main className="app-layout" style={{ display: 'block', width: 'min(100%, 1800px)', maxWidth: 1800 }}><section className="lesson">
    {model.ready && <ExerciseCard model={{ ...model, stage: 'words', mode: 'read', target }} />}
  </section></main>;
}
createRoot(document.getElementById('root')!).render(
  <FreeExposureContext.Provider value={async () => {}}><Fixture /></FreeExposureContext.Provider>,
);
