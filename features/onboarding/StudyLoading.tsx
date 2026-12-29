/** Keep the same screen while loading the module, saved profile and first step. */
export default function StudyLoading({ onExit }: { onExit: () => void }) {
  return (
    <section
      className="portal-panel study-loading"
      aria-label="Учебные программы"
      aria-busy="true"
    >
      <img src="./reading-fox.webp" alt="" width="96" height="96" />
      <p role="status">Готовим занятие…</p>
      <button type="button" onClick={onExit}>
        Все тренажёры
      </button>
    </section>
  );
}
