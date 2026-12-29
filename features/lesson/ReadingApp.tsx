'use client';
import AppPortal from '../portal/AppPortal';
import { useLesson } from './use-lesson';
import LessonWorkspace from './LessonWorkspace';
export default function ReadingApp() {
  const model = useLesson();
  return (
    <AppPortal model={model}>
      {(onAnswer, onSentences) => (
        <LessonWorkspace model={model} onAnswer={onAnswer} onSentences={onSentences} />
      )}
    </AppPortal>
  );
}
