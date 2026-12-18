import { useEffect, useState } from 'react';
import { useStore } from './store';
import { SheetContext, TabContext, type SheetState, type Tab } from './sheets';
import { Dashboard } from './components/Dashboard';
import { Nutrition } from './components/Nutrition';
import { Progress } from './components/Progress';
import { Settings } from './components/Settings';
import { Activity } from './components/Activity';
import { WalkSheet } from './components/WalkSheet';
import { MeasurementSheet } from './components/MeasurementSheet';
import { WorkoutSession } from './components/WorkoutSession';
import { AddMealSheet, EditMealSheet, CustomMealSheet, PresetSheet } from './components/MealSheets';
import { Onboarding } from './components/Onboarding';
import { DemoBar } from './components/DemoBar';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Today', icon: 'M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10' },
  { id: 'activity', label: 'Activity', icon: 'M3 12h4l3-8 4 16 3-8h4' },
  { id: 'nutrition', label: 'Nutrition', icon: 'M7 3v8a3 3 0 006 0V3M10 3v18M17 3c-2 2-2 7 0 9v9' },
  { id: 'progress', label: 'Progress', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { id: 'settings', label: 'Settings', icon: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z' },
];

const readTab = (): Tab => {
  const h = window.location.hash.replace('#', '');
  return TABS.some((t) => t.id === h) ? (h as Tab) : 'dashboard';
};

export function App() {
  const { data, saveError } = useStore();
  const [tab, setTab] = useState<Tab>(readTab);
  const [sheet, setSheet] = useState<SheetState | null>(null);

  useEffect(() => {
    const onHash = () => setTab(readTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goTab = (t: Tab) => {
    setTab(t);
    history.replaceState(null, '', `#${t}`);
    window.scrollTo(0, 0);
  };

  const close = () => setSheet(null);
  const showOnboarding = !data.onboarded && sheet === null;

  return (
    <TabContext.Provider value={goTab}>
      <SheetContext.Provider value={setSheet}>
        <main className="app">
          {saveError && <div className="banner banner-bad" role="alert">Could not save your data: {saveError}. Export a backup now.</div>}
          <DemoBar />
          {tab === 'dashboard' && <Dashboard />}
          {tab === 'activity' && <Activity />}
          {tab === 'nutrition' && <Nutrition />}
          {tab === 'progress' && <Progress />}
          {tab === 'settings' && <Settings />}
        </main>

        <nav className="nav" aria-label="Main">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => goTab(t.id)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={t.icon} />
              </svg>
              {t.label}
            </button>
          ))}
        </nav>

        {(showOnboarding || sheet?.type === 'onboarding') && <Onboarding onClose={close} />}
        {sheet?.type === 'walk' && <WalkSheet {...sheet} onClose={close} />}
        {sheet?.type === 'measure' && <MeasurementSheet {...sheet} onClose={close} />}
        {sheet?.type === 'workout' && <WorkoutSession {...sheet} onClose={close} />}
        {sheet?.type === 'mealAdd' && <AddMealSheet {...sheet} onClose={close} />}
        {sheet?.type === 'mealEdit' && <EditMealSheet {...sheet} onClose={close} />}
        {sheet?.type === 'mealCustom' && <CustomMealSheet {...sheet} onClose={close} />}
        {sheet?.type === 'presetEdit' && <PresetSheet {...sheet} onClose={close} />}
      </SheetContext.Provider>
    </TabContext.Provider>
  );
}
