import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppData } from './types';
import { loadData, saveData } from './lib/storage';
import { today } from './lib/dates';

interface Store {
  data: AppData;
  /** Change data with a recipe that edits a copy. The result is saved at once. */
  update: (recipe: (draft: AppData) => void) => void;
  replace: (data: AppData) => void;
  saveError: string | null;
  now: string;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: AppData }) {
  const [data, setData] = useState<AppData>(() => initial ?? loadData());
  const [saveError, setSaveError] = useState<string | null>(null);
  const [now, setNow] = useState(today());
  const first = useRef(true);

  useEffect(() => {
    // Do not write on the first render: an unchanged load must never overwrite stored data.
    if (first.current) {
      first.current = false;
      return;
    }
    setSaveError(saveData(data));
  }, [data]);

  // Keep "today" correct when the app stays open past midnight or is reopened.
  useEffect(() => {
    const tick = () => setNow(today());
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const update = useCallback((recipe: (draft: AppData) => void) => {
    setData((prev) => {
      const draft = structuredClone(prev);
      recipe(draft);
      return draft;
    });
  }, []);

  const replace = useCallback((next: AppData) => setData(next), []);

  return <StoreContext.Provider value={{ data, update, replace, saveError, now }}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function useDarkMode(): boolean {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
}
