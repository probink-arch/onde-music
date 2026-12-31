import { useSyncExternalStore } from 'react';

export type PlayerClock = {
  currentTime: number;
  duration: number;
};

let clock: PlayerClock = { currentTime: 0, duration: 0 };
const listeners = new Set<() => void>();

export function setPlayerClock(next: PlayerClock) {
  if (next.currentTime === clock.currentTime && next.duration === clock.duration) return;
  clock = next;
  listeners.forEach((listener) => listener());
}

export function getPlayerClock() {
  return clock;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePlayerClock() {
  return useSyncExternalStore(subscribe, getPlayerClock, getPlayerClock);
}
