import { liveQuery } from 'dexie';
import { useEffect, useRef, useState } from 'react';

export interface Live<T> {
  loaded: boolean;
  value: T | undefined;
}

/** Живой запрос к базе: компонент перерисовывается при каждом изменении данных. */
export function useLive<T>(query: () => Promise<T>, deps: readonly unknown[]): Live<T> {
  const [state, setState] = useState<Live<T>>({ loaded: false, value: undefined });
  useEffect(() => {
    setState((s) => (s.loaded ? { loaded: false, value: undefined } : s));
    const sub = liveQuery(query).subscribe({
      next: (value) => setState({ loaded: true, value }),
      error: (err) => console.error(err),
    });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** Текущее время, обновляется раз в intervalMs и при возврате в приложение. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [intervalMs]);
  return now;
}

/*
 * Системная кнопка «Назад» на Android закрывает открытое окно (лист, прошлый день),
 * а не всё приложение. Один общий обработчик и стек открытых окон.
 */
const backStack: Array<() => void> = [];
let ignorePops = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    backStack.pop()?.();
  });
}

export function useBackButton(active: boolean, onBack: () => void): void {
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => {
    if (!active) return;
    let closedByBack = false;
    const entry = () => {
      closedByBack = true;
      cb.current();
    };
    backStack.push(entry);
    history.pushState({ overlay: backStack.length }, '');
    return () => {
      const i = backStack.lastIndexOf(entry);
      if (i >= 0) backStack.splice(i, 1);
      if (!closedByBack) {
        ignorePops++;
        history.back();
      }
    };
  }, [active]);
}
