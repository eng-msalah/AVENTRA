import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-color-scheme: dark)';
const subscribers = new Set<() => void>();
let mediaQuery: MediaQueryList | null = null;

function getMediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || !window.matchMedia) return null;
  mediaQuery ??= window.matchMedia(QUERY);
  return mediaQuery;
}

function notifySubscribers(): void {
  subscribers.forEach((subscriber) => subscriber());
}

function subscribe(subscriber: () => void): () => void {
  const query = getMediaQuery();
  if (!query) return () => {};

  subscribers.add(subscriber);
  if (subscribers.size === 1) query.addEventListener('change', notifySubscribers);

  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0) query.removeEventListener('change', notifySubscribers);
  };
}

function getSnapshot(): boolean {
  return getMediaQuery()?.matches ?? false;
}

export function useSystemThemePreference(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
