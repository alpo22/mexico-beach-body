import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { defaultData } from '../defaults';
import { exportJSON, normalize, parseImport } from '../lib/storage';
import { DEMO_BACKUP_KEY, demoData, inDemo } from '../lib/demo';
import { programPosition } from '../lib/dates';
import { CATEGORY_LABELS, NUTRIENT_LABELS, NUTRIENT_UNITS, MINIMUM_NUTRIENTS } from '../lib/nutrition';
import { fmtHeight } from '../lib/measurements';
import type { AppData, Thresholds } from '../types';
import { MEAL_CATEGORIES, NUTRIENT_KEYS } from '../types';
import { Card, Fold, NumberInput } from './ui';
import { WeeklyPlan, WorkoutEditor } from './PlanEditors';
import { SavedMeals } from './Nutrition';
import { clearSettingsSection, peekSettingsSection } from '../sheets';
import { BodyFields } from './MeasurementSheet';

export function Settings() {
  // Another screen (for example the workout screen) can ask for one section to be open.
  const [target] = useState(peekSettingsSection);
  useEffect(() => {
    clearSettingsSection();
    if (target) document.getElementById(target)?.scrollIntoView?.({ block: 'start' });
  }, [target]);
  return (
    <div className="page">
      <h1 className="page-title">Settings</h1>
      <DemoCard />
      <ProfileCard />
      <StartCard />
      <DailyCard />
      <Fold id="workouts" title="Workouts" open={target === 'workouts'}>
        <WorkoutEditor />
      </Fold>
      <Fold id="weekly-plan" title="Weekly plan" open={target === 'weekly-plan'}>
        <WeeklyPlan />
      </Fold>
      <Fold id="saved-meals" title="Saved meals" open={target === 'saved-meals'}>
        <SavedMeals />
      </Fold>
      <MealTargetsCard />
      <ThresholdsCard />
      <DataCard />
      <ResetCard />
      <p className="tiny muted center">Mexico Beach Body · works offline · data stays on this device</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function ProfileCard() {
  const { data, update } = useStore();
  const p = data.profile;
  const { now } = useStore();
  const pos = programPosition(p.startDate, p.endDate, now);
  const ft = Math.floor(p.heightIn / 12);
  return (
    <Card title="Profile and program">
      <div className="stack">
        <div className="grid-2">
          <Field label="Sex">
            <input type="text" value={p.sex} onChange={(e) => update((d) => { d.profile.sex = e.target.value; })} />
          </Field>
          <NumberInput label="Age" value={p.age} step={1} onChange={(v) => update((d) => { d.profile.age = v ?? 0; })} />
        </div>
        <div className="grid-2">
          <NumberInput label="Height (feet)" value={ft} step={1} onChange={(v) => update((d) => { d.profile.heightIn = (v ?? 0) * 12 + (d.profile.heightIn - Math.floor(d.profile.heightIn / 12) * 12); })} />
          <NumberInput label="+ inches" value={Math.round((p.heightIn - ft * 12) * 10) / 10} step={0.5} onChange={(v) => update((d) => { d.profile.heightIn = Math.floor(d.profile.heightIn / 12) * 12 + (v ?? 0); })} />
        </div>
        <p className="small muted">Height: {fmtHeight(p.heightIn)}</p>
        <Field label="Goal">
          <textarea value={p.goal} onChange={(e) => update((d) => { d.profile.goal = e.target.value; })} />
        </Field>
        <div className="grid-2">
          <NumberInput label="Target weight" suffix="lb" value={p.targetWeight} onChange={(v) => update((d) => { d.profile.targetWeight = v ?? 0; })} />
          <NumberInput label="Target waist (optional)" suffix="in" value={p.targetWaist} onChange={(v) => update((d) => { d.profile.targetWaist = v && v > 0 ? v : null; })} />
        </div>
        <Field label="Available dumbbells">
          <input type="text" value={p.dumbbells} onChange={(e) => update((d) => { d.profile.dumbbells = e.target.value; })} />
        </Field>
        <div className="grid-2">
          <Field label="Program start">
            <input type="date" value={p.startDate} onChange={(e) => e.target.value && update((d) => { d.profile.startDate = e.target.value; })} />
          </Field>
          <Field label="End (vacation)">
            <input type="date" value={p.endDate} onChange={(e) => e.target.value && update((d) => { d.profile.endDate = e.target.value; })} />
          </Field>
        </div>
        {p.endDate < p.startDate ? (
          <p className="small delta-bad">The end date is before the start date.</p>
        ) : (
          <p className="small muted">{pos.totalDays} days ({pos.totalWeeks} weeks). {pos.daysRemaining} days remaining.</p>
        )}
      </div>
    </Card>
  );
}

function StartCard() {
  const { data, update } = useStore();
  return (
    <Card title="Starting measurements">
      <BodyFields values={data.profile.start} onChange={(v) => update((d) => { d.profile.start = v; })} />
    </Card>
  );
}

function DailyCard() {
  const { data, update } = useStore();
  const s = data.settings;
  return (
    <Card title="Daily targets">
      <div className="grid-2">
        {NUTRIENT_KEYS.map((k) => (
          <NumberInput
            key={k}
            label={`${NUTRIENT_LABELS[k]}${MINIMUM_NUTRIENTS.includes(k) ? ' (min)' : ''}`}
            suffix={NUTRIENT_UNITS[k]}
            value={s.daily[k]}
            onChange={(v) => update((d) => { d.settings.daily[k] = v ?? 0; })}
          />
        ))}
        <NumberInput label="Walking distance" suffix="km" step={0.5} value={s.walkKm} onChange={(v) => update((d) => { d.settings.walkKm = v ?? 0; })} />
        <NumberInput label="Rest timer" suffix="sec" step={5} value={s.restSeconds} onChange={(v) => update((d) => { d.settings.restSeconds = Math.max(5, v ?? 60); })} />
      </div>
    </Card>
  );
}

function MealTargetsCard() {
  const { data, update } = useStore();
  const cols = [
    { k: 'calories', label: 'kcal ≤' },
    { k: 'protein', label: 'Prot ≥ g' },
    { k: 'fat', label: 'Fat ≤ g' },
    { k: 'sodium', label: 'Na ≤ mg' },
  ] as const;
  return (
    <Fold id="meal-targets" title="Meal targets">
      <p className="small muted">Each meal is rated against its own row. Calories, fat and sodium (Na) are upper limits. Protein is a minimum.</p>
      {MEAL_CATEGORIES.map((c) => (
        <div key={c} style={{ marginTop: 10 }}>
          <h3>{CATEGORY_LABELS[c]}</h3>
          <div className="grid-4">
            {cols.map(({ k, label }) => (
              <NumberInput key={k} label={label} value={data.settings.mealTargets[c][k]} onChange={(v) => update((d) => { d.settings.mealTargets[c][k] = v ?? 0; })} />
            ))}
          </div>
        </div>
      ))}
    </Fold>
  );
}

function ThresholdsCard() {
  const { data, update } = useStore();
  const t = data.settings.thresholds;
  const rows: { k: keyof Thresholds; label: string; help: string }[] = [
    { k: 'approachPct', label: 'Meal "approaching limit" from', help: 'Yellow when calories, fat or sodium reach this % of the meal limit.' },
    { k: 'highPct', label: 'Meal "high" above', help: 'Red when calories, fat or sodium go above this % of the meal limit. Between 100% and this value is yellow.' },
    { k: 'lowProteinPct', label: 'Low protein below', help: 'Meal: yellow when protein is below this % of the meal target. Day: yellow below 100% of the daily target, red below this %.' },
    { k: 'dailyOverPct', label: 'Day "above target" from', help: 'Daily yellow above this % of a daily limit.' },
    { k: 'dailyHighPct', label: 'Day "too high" above', help: 'Daily red above this % of a daily limit.' },
  ];
  return (
    <Fold id="thresholds" title="Traffic-light thresholds">
      <div className="stack">
        {rows.map((r) => (
          <div key={r.k}>
            <NumberInput label={r.label} suffix="%" step={5} value={t[r.k]} onChange={(v) => update((d) => { d.settings.thresholds[r.k] = v ?? 0; })} />
            <div className="tiny muted">{r.help}</div>
          </div>
        ))}
        <button type="button" className="btn-soft btn-sm" onClick={() => update((d) => {
          const def = defaultData().settings;
          d.settings.thresholds = def.thresholds;
          d.settings.mealTargets = def.mealTargets;
        })}>Restore default meal targets and thresholds</button>
      </div>
    </Fold>
  );
}

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DataCard() {
  const { data, update, replace, now } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const last = data.lastExportAt ? new Date(data.lastExportAt).toLocaleString() : 'never';

  const doExport = async () => {
    const stamped: AppData = { ...data, lastExportAt: new Date().toISOString() };
    const text = exportJSON(stamped);
    const name = `beach-body-backup-${now}.json`;
    try {
      const file = new File([text], name, { type: 'application/json' });
      // On iPhone the share sheet lets you save to Files, iCloud Drive or send by email.
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Beach Body backup' });
      } else {
        download(name, text);
      }
      update((d) => { d.lastExportAt = stamped.lastExportAt; });
      setMsg({ ok: true, text: 'Backup created.' });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // share sheet closed
      download(name, text);
      update((d) => { d.lastExportAt = stamped.lastExportAt; });
      setMsg({ ok: true, text: 'Backup downloaded.' });
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const res = parseImport(await f.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    if (!window.confirm(`Import ${res.summary}?\n\nThis REPLACES all data on this phone. Export a backup first if you are not sure.`)) return;
    localStorage.removeItem(DEMO_BACKUP_KEY);
    replace(res.data);
    setMsg({ ok: true, text: `Imported ${res.summary}.` });
  };

  return (
    <Card title="Backup">
      <div className="banner banner-info">
        <span aria-hidden="true">🔒</span>
        <span className="small">All data is stored only in this browser on this phone. Nothing is sent anywhere. Back up regularly, because deleting the app or clearing Safari data erases it.</span>
      </div>
      <p className="small muted">Last backup: {last}</p>
      <div className="grid-2">
        <button type="button" className="btn" onClick={doExport}>Export JSON</button>
        <button type="button" className="btn-soft" onClick={() => fileRef.current?.click()}>Import JSON</button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden data-testid="import-input" onChange={(e) => onFile(e.target.files?.[0])} />
      {msg && <p className={`small ${msg.ok ? 'delta-good' : 'delta-bad'}`} role="status">{msg.text}</p>}
    </Card>
  );
}

function DemoCard() {
  const { data, replace, setDemoOffset } = useStore();
  const demo = inDemo();
  const load = () => {
    if (!window.confirm('Show 2 weeks of demo data?\n\nYour own data is kept in a safe copy. Tap "Exit demo" to get it back. Do not log real data while the demo is on: it is lost when you exit.')) return;
    try {
      localStorage.setItem(DEMO_BACKUP_KEY, JSON.stringify(data));
    } catch {
      window.alert('Could not keep a copy of your data, so the demo was not loaded.');
      return;
    }
    replace(demoData());
  };
  const exit = () => {
    const saved = localStorage.getItem(DEMO_BACKUP_KEY);
    let restored = defaultData();
    try {
      if (saved) restored = normalize(JSON.parse(saved));
    } catch { /* unreadable copy: start fresh */ }
    localStorage.removeItem(DEMO_BACKUP_KEY);
    setDemoOffset(0);
    replace(restored);
  };
  return (
    <Card title="Demo data">
      {demo ? (
        <>
          <p className="small">The demo is on. Your own data is kept in a safe copy. Use the arrows at the top of the screen to change the date.</p>
          <button type="button" className="btn btn-block" onClick={exit}>Exit demo and restore my data</button>
        </>
      ) : (
        <>
          <p className="small muted">See how the app looks after 2 weeks: meals, walks, workouts, weigh-ins and charts. You can return to your own data at any time.</p>
          <button type="button" className="btn-soft btn-block" onClick={load}>Load demo data</button>
        </>
      )}
    </Card>
  );
}

function ResetCard() {
  const { data, replace } = useStore();
  const clearLogs = () => {
    if (!window.confirm('Delete ALL meals, walks, workouts, measurements and statuses?\n\nSettings, workouts and saved meals stay. This cannot be undone.')) return;
    replace({ ...data, meals: [], walks: [], workoutLogs: [], measurements: [], statusOverrides: {} });
  };
  const factory = () => {
    if (!window.confirm('Erase EVERYTHING and go back to the original setup?\n\nThis cannot be undone.')) return;
    if (!window.confirm('Are you sure? All your data on this phone will be deleted.')) return;
    localStorage.removeItem(DEMO_BACKUP_KEY);
    replace(defaultData());
  };
  return (
    <Card title="Start over">
      <p className="small muted">Export a backup first. These actions cannot be undone.</p>
      <div className="stack">
        <button type="button" className="btn-danger btn-block" onClick={clearLogs}>Reset program (delete all logs)</button>
        <button type="button" className="btn-danger btn-block" onClick={factory}>Erase everything</button>
      </div>
    </Card>
  );
}
