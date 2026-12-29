import type { CurriculumController } from './controller.js';
import type { Presentation } from './presentation.js';
import type { Outcome } from '../../lib/curriculum/contracts.js';
import { TaskRenderer } from './TaskRenderer.js';
import { CurriculumIllustration } from './CurriculumIllustration.js';
import { WordArt } from '../entry08/WordArt';
import { Volume2 } from 'lucide-react';
interface Props {
  view: Presentation;
  controller: CurriculumController;
  busy: boolean;
  sound: boolean;
  instructionSound?: boolean;
  speak: (text: string) => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
  onResult: (outcome: Outcome) => void;
  onPersonal?: () => void;
  onContinue?: (planId: string) => Promise<void>;
}
export function CurriculumStep({
  view,
  controller,
  busy,
  sound,
  instructionSound = sound,
  speak,
  run,
  onResult,
  onPersonal,
  onContinue,
}: Props) {
  const act = (fn: () => Promise<unknown>) => {
    void run(fn).catch(() => undefined);
  };
  const listening = view.kind === 'task' && view.mode === 'listen' &&
    view.taskKind === 'passage' && !view.optionsRevealed;
  const playMaterial = () => {
    if (view.kind !== 'task') return;
    act(async () => {
      const current = await controller.help({
        level: view.mode === 'listen' ? 0 : 1,
        targetAudio: true,
      });
      if (current?.kind === 'task') speak(current.text);
    });
  };
  const instruction = (
    <div className="curriculum-instruction">
      {sound && instructionSound && (
        <button
          className="speak-button"
          disabled={busy}
          aria-label="Послушать инструкцию"
          onClick={() => speak(view.instruction)}
        >
          <Volume2 size={18} />
        </button>
      )}
      <p>{view.instruction}</p>
    </div>
  );
  if (view.kind === 'info') {
    const [whole, ...parts] = view.texts;
    const separated = whole?.split(/\s*\|\s*/);
    const repeated = parts.length > 1 && separated?.length === parts.length &&
      parts.every((part, i) => part === separated[i]);
    return (
      <article className="curriculum-step curriculum-example">
        {instruction}
        <div className="curriculum-material" data-model={!!view.modelWord} data-passage={whole?.length > 32}>
          {(repeated ? [whole] : view.texts).map((text, i) => (
            <p key={i}>{text}</p>
          ))}
          {view.modelWord && <WordArt word={view.modelWord}/>}
        </div>
        <div className="curriculum-actions">
        {sound && (
          <button
            disabled={busy}
            onClick={() =>
              act(async () => {
                const text = await controller.informationAudio();
                speak(text);
              })
            }
          >
            Послушать объяснение
          </button>
        )}
        <button
          className="primary"
          disabled={busy}
          onClick={() => act(() => onContinue
            ? onContinue(view.planId)
            : controller.acknowledge(view.planId))}
        >
          Продолжить
        </button>
        {onPersonal && <button type="button" disabled={busy} onClick={onPersonal}>Моя дорожка</button>}
        </div>
      </article>
    );
  }
  if (
    ![
      'read',
      'choice',
      'compose',
      'boundary',
      'find_part',
      'transform',
      'passage',
      'read_meaning',
    ].includes(view.taskKind)
  )
    return (
      <article className="curriculum-step">
        <p role="alert">
          Этот вид задания пока не поддерживается. Шаг сохранён и не засчитан.
        </p>
      </article>
    );
  const submit = async (
    response: Parameters<CurriculumController['answer']>[0]['response'],
  ) =>
    run(async () => {
      const saved = await controller.answer({
        instanceId: view.instanceId,
        response,
      });
      const receipt = saved.profile.receipts[view.instanceId];
      if (receipt) onResult(receipt.outcome);
    });
  return (
    <article className="curriculum-step" key={view.instanceId} data-kind={view.taskKind}>
      {instruction}
      {view.taskInstruction !== view.instruction && (
        <p className="curriculum-task-instruction">{view.taskInstruction}</p>
      )}
      <div className="curriculum-material" data-passage={view.text.length>32}>
        <p>{view.text.replace(/([.!?]) (?=[А-ЯЁ])/g,'$1\n')}</p>
      </div>
      {listening ? (
        <div className="curriculum-actions listening-actions">
          {sound && <button type="button" disabled={busy} onClick={playMaterial}>
            <Volume2 size={18} /> Послушать материал
          </button>}
          <button type="button" className="primary" disabled={busy} onClick={() => act(async () => {
            // Listening can establish comprehension only. Never record a
            // companion's reading proof for the child in this mode.
            if (!view.readingStageFinished) await controller.recordReading(view.instanceId);
            await controller.revealOptions();
          })}>Перейти к вопросам</button>
        </div>
      ) : <TaskRenderer
        task={view}
        compactControls={view.taskKind === 'compose'}
        compositionPlaceholder={view.text.length===2 ? 'Собери слог' : 'Собери слово'}
        busy={busy}
        onSubmit={submit}
        onReading={(reading) =>
          run(() => controller.recordReading(view.instanceId, reading))
        }
        onReveal={() => run(() => controller.revealOptions())}
        onSpeak={
          sound
            ? (questionId, optionId) =>
                act(async () => {
                  const text = await controller.optionAudio(
                    view.instanceId,
                    questionId,
                    optionId,
                  );
                  speak(text);
                })
            : undefined
        }
      />}
      <div className="curriculum-help">
        {view.canShowIllustration && !view.illustration && (
          <button
            disabled={busy}
            onClick={() => act(() => controller.illustration(view.instanceId))}
          >
            Показать картинку-подсказку
          </button>
        )}
        {view.illustration && (
          <CurriculumIllustration
            asset={view.illustration}
            busy={busy}
            onVariant={(variant) =>
              act(() => controller.illustration(view.instanceId, variant))
            }
          />
        )}
        {sound && !listening && (
          <button disabled={busy} onClick={playMaterial}>
            Послушать материал
          </button>
        )}
        <button
          disabled={busy || !view.canRequestHint}
          onClick={() => act(() => controller.hint(view.hints.length))}
        >
          Подсказка
        </button>
        {view.hints.map((text, i) => (
          <p key={i}>{text}</p>
        ))}
      </div>
      <div className="curriculum-actions">
        {(['uncertain', 'skipped', 'input_error'] as const).map(
          (disposition, i) => disposition === 'uncertain' && view.taskKind === 'read' ? null : (
            <button
              key={disposition}
              disabled={busy}
              onClick={() =>
                act(async () => {
                  await controller.answer({
                    instanceId: view.instanceId,
                    disposition,
                  });
                  onResult(disposition);
                })
              }
            >
              {['Не удалось оценить', 'Пропустить', 'Нажал случайно'][i]}
            </button>
          ),
        )}
      </div>
    </article>
  );
}
