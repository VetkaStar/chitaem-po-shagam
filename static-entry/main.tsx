import { createRoot } from 'react-dom/client';
import { Component, type ReactNode } from 'react';
import ReadingApp from '../features/lesson/ReadingApp';
import ProfileGate from '../features/portal/ProfileGate';
import '../app/globals.css';

class AppBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="portal-panel" role="alert">
        <h1>Не удалось открыть занятие</h1>
        <p>Обновите страницу, чтобы снова открыть тренажёр. Очищать данные браузера не нужно.</p>
        <button onClick={() => location.reload()}>Обновить страницу</button>
      </main>
    );
  }
}

// An open tab may still reference the preceding release. Never reload mid-task.
window.addEventListener('vite:preloadError', (event) => {
  const reason = (event as Event & { payload?: unknown }).payload;
  if (reason instanceof Error && (reason.message === 'ABORTED' || reason.name === 'AbortError')) return;
  if (document.getElementById('update-notice')) return;
  const notice = document.createElement('dialog');
  notice.id = 'update-notice';
  notice.className = 'portal-panel';
  notice.setAttribute('aria-label', 'Не удалось загрузить часть приложения');
  const message = document.createElement('p');
  message.textContent = 'Не удалось загрузить часть приложения. Проверьте соединение и обновите страницу. Незавершённое задание может начаться заново.';
  const reload = document.createElement('button');
  reload.textContent = 'Обновить страницу';
  reload.onclick = () => location.reload();
  const close = document.createElement('button');
  close.textContent = 'Позже';
  close.onclick = () => notice.close();
  notice.onclose = () => notice.remove();
  notice.append(message, reload, close);
  document.body.append(notice);
  notice.showModal();
});

createRoot(document.getElementById('root')!).render(
  <AppBoundary><ProfileGate><ReadingApp /></ProfileGate></AppBoundary>,
);
