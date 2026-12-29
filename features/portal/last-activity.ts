import { browserStorage } from '../../lib/progress/profile-storage';
import { textLabels } from '../../content/reading-library';
import { stages } from '../lesson/config';
import { sections } from '../trainers/navigation';

// Persist only known destinations. The activities keep their own detailed progress.
const key = 'reading-last-activity-v1';
const destinations = new Map<string, string>([
  ...(Object.entries(textLabels) as [string, string][]),
  ['curriculum', 'Моя дорожка'],
  ['program', 'Учебная программа'],
  ['picture:letters', 'Картинки · Окошки для букв'],
  ['picture:free', 'Картинки · Свободный ответ'],
]);
for (const stage of stages) {
  if (stage.id === 'pictures') continue;
  for (const [mode, title] of Object.entries({
    read: 'Читаю',
    fly: 'Ловлю',
    type: 'Пишу',
  }))
    destinations.set(`lesson:${stage.id}:${mode}`, stage.name + ' · ' + title);
  destinations.set('answer:' + stage.id, stage.name + ' · Отвечаю');
}
for (const section of sections) {
  for (const item of section.items) {
    if (item.modes || item.id.startsWith('trainer:'))
      destinations.set(item.id, item.title);
  }
}
function activity(route: string) {
  const title = destinations.get(route);
  return title ? { route, title } : null;
}
export function readActivity() {
  try {
    return activity(browserStorage.getItem(key) ?? '');
  } catch {
    return null;
  }
}
export function rememberActivity(route: string) {
  const next = activity(route);
  if (next) {
    try {
      browserStorage.setItem(key, route);
    } catch {
      // Navigation still works for the duration of this visit.
    }
  }
  return next;
}
