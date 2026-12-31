import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Profile } from './db';

export const ProfileContext = createContext<Profile | null>(null);
export function useProfile(): Profile {
  const p = useContext(ProfileContext);
  if (!p) throw new Error('Профиль не выбран');
  return p;
}

const path = () => location.hash.replace(/^#/, '') || '/';
export function useRoute(): string[] {
  const [route, set] = useState(path);
  useEffect(() => {
    const on = () => { set(path()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route.split('/').filter(Boolean);
}
export const go = (to: string) => { location.hash = to; };

/** Загружает данные из IndexedDB; undefined, пока они не готовы. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): [T | undefined, () => void] {
  const [value, set] = useState<T>();
  const [version, bump] = useState(0);
  useEffect(() => {
    let live = true;
    load().then(v => { if (live) set(() => v); }, e => console.error(e));
    return () => { live = false; };
  }, [...deps, version]);
  return [value, () => bump(v => v + 1)];
}
