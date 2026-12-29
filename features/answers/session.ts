import type { CurriculumController } from '../curriculum/controller';
import type { Supply } from '../../lib/curriculum/types';
import { trainerItems } from '../trainers/catalog';
import { fitsTopic, practiceBatch, topicRouteKey } from '../../lib/topic-material';
import { nextTrainerTask } from '../trainers/session-actions';
import type { AnswerSection } from './types';

export function answerItems(
  supply: Supply,
  unit: number,
  section: AnswerSection = 'words',
) {
  return trainerItems(supply, 'choice', section).filter(
    (task) =>
      fitsTopic(task.requiredLetters ?? '', unit) &&
      fitsTopic(task.learnerText, unit) &&
      task.options.every((option) => fitsTopic(option.text, unit)),
  );
}
export async function openAnswer(
  controller: CurriculumController,
  supply: Supply,
  unit: number,
  length: number,
  fresh = false,
  section: AnswerSection = 'words',
) {
  const prefix = `answer:${section}:${topicRouteKey(unit)}:`;
  const pool = answerItems(supply, unit, section);
  const ids = new Set(pool.map(item => item.id));
  const saved = controller.snapshot();
  const previous = Object.values(saved.customRoutes)
        .filter(
          (item) =>
            item.routeId.startsWith(prefix) && item.steps.every(step =>
              ids.has(step.itemId) && step.mode === 'read'),
        )
        .at(-1);
  let route = !fresh && previous && previous.position < previous.steps.length ? previous : undefined;
  if (!route) {
    if (!pool.length) return null;
    const batch = practiceBatch(pool, unit, length, previous?.steps.map(s=>s.itemId) ?? []);
    const id = prefix + crypto.randomUUID();
    route = {
      source: 'custom' as const,
      routeId: id,
      version: 1,
      position: 0,
      suspendedInstance: null,
      steps: batch.map((task, index) => ({
        id: `${id}:${index}`,
        itemId: task.id,
        mode: 'read' as const,
      })),
    };
    await controller.registerCustomRoute(route);
  }
  await controller.selectCustomRoute(route.routeId);
  await nextAnswer(controller);
  return route.routeId;
}
export async function nextAnswer(controller: CurriculumController) {
  await nextTrainerTask(controller, 7);
  const view = controller.visible();
  if (view?.kind === 'task' && !view.optionsRevealed)
    await controller.revealOptions();
}
