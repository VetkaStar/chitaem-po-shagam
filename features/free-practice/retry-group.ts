import { createContext } from 'react';

// The same screen can wait for both a page and an illustration. One retry
// should cover all failed saves on this screen and no other screen.
export const RetryGroup = createContext<Set<() => void> | null>(null);
