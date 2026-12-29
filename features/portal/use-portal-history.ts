import { useEffect, useRef } from 'react';
import { activeProfileId } from '../../lib/progress/profile-storage';

type Break = 'games' | 'movement' | null;
type RouteState = { readingRoute: string; profileId: string; rest?: Break };

/** Keep navigation local to this profile; restoring a route uses the normal media teardown. */
export function usePortalHistory(
  route: string, ready: boolean, restore: (route: string) => void,
  rest: Break, restoreBreak: (value: Break) => void,
) {
  const ref = useRef({ route, restore, restoreBreak, rest });
  ref.current = { route, restore, restoreBreak, rest };
  const initialized = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const next: RouteState = { readingRoute: route, profileId: activeProfileId(), rest };
    const current = window.history.state as RouteState | null;
    if (!initialized.current) {
      window.history.replaceState(next, '');
      initialized.current = true;
    } else if (current?.readingRoute !== route || current.profileId !== next.profileId) {
      window.history.pushState(next, '');
    } else if (rest && !current.rest) {
      window.history.pushState(next, '');
    } else if (current.rest && !rest) {
      // Dismissed by the UI. Remove just this break, keeping the lesson mounted.
      window.history.back();
    } else if (rest && current.rest !== rest) {
      window.history.replaceState(next, '');
    }
  }, [route, ready, rest]);
  useEffect(() => {
    const back = (event: PopStateEvent) => {
      const state = event.state as RouteState | null;
      if (typeof state?.readingRoute !== 'string') return;
      const current = ref.current;
      if (state.profileId !== activeProfileId()) return current.restore('home');
      if (current.route !== state.readingRoute) current.restore(state.readingRoute);
      if (state.rest || current.rest) current.restoreBreak(state.rest ?? null);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
}
