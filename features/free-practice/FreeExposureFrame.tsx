import { useLayoutEffect, useRef, type ReactNode } from 'react';
/** A lesson may keep its last committed card on screen while the next one saves. */
export function FreeExposureFrame({
  ready,
  blocker,
  children,
  session,
}: {
  ready: boolean;
  blocker: ReactNode;
  children: ReactNode;
  session?: number;
}) {
  const saved = useRef<{ session: number; children: ReactNode } | null>(null);
  useLayoutEffect(() => {
    if (session === undefined || saved.current?.session !== session) saved.current = null;
    if (ready && session !== undefined) saved.current = { session, children };
  }, [ready, session, children]);
  // Keep the new task out of the visible tree until its own write succeeds.
  const previous = !ready && saved.current?.session === session ? saved.current : null;
  return (
    <div
      className={'free-material' + (ready ? '' : ' is-pending') + (previous ? ' is-retained' : '')}
      aria-busy={!ready}
    >
      <div className="free-material-content" inert={!ready}>
        {previous ? previous.children : children}
      </div>
      {!ready && <div className="free-material-notice">{blocker}</div>}
    </div>
  );
}
