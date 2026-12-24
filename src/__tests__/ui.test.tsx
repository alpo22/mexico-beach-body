import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { StoreProvider } from '../store';
import { defaultData } from '../defaults';
import { exportJSON, STORAGE_KEY } from '../lib/storage';
import { addDays, fmtShort, today, weekday } from '../lib/dates';
import type { AppData } from '../types';

const stored = (): AppData => JSON.parse(localStorage.getItem(STORAGE_KEY)!);

function renderApp(data?: AppData) {
  if (data) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return render(<StoreProvider><App /></StoreProvider>);
}

const ready = (): AppData => ({ ...defaultData(), onboarded: true, profile: { ...defaultData().profile, start: { weight: 185, waist: 38 } } });

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('first run', () => {
  it('asks for starting weight and waist, then saves them', async () => {
    const u = userEvent.setup();
    renderApp();
    const dialog = screen.getByRole('dialog', { name: /welcome/i });
    const start = within(dialog).getByRole('button', { name: 'Start' });
    expect((start as HTMLButtonElement).disabled).toBe(true);
    await u.type(within(dialog).getByLabelText('Weight'), '184.5');
    await u.type(within(dialog).getByLabelText('Waist'), '37.25');
    await u.click(start);
    expect(screen.queryByRole('dialog')).toBeNull();
    const d = stored();
    expect(d.onboarded).toBe(true);
    expect(d.profile.start).toEqual({ weight: 184.5, waist: 37.25 });
    expect(d.measurements[0]).toMatchObject({ date: today(), values: { weight: 184.5, waist: 37.25 } });
  });

  it('never overwrites stored data just by opening the app', () => {
    const d = ready();
    d.meals.push({ id: 'x', date: today(), category: 'lunch', name: 'Kept', components: [], servings: 1, treat: false });
    const text = JSON.stringify(d);
    localStorage.setItem(STORAGE_KEY, text);
    renderApp();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(text);
  });
});

describe('dashboard', () => {
  it('moves between days and back to today', async () => {
    const u = userEvent.setup();
    const d = ready();
    const yesterday = addDays(today(), -1);
    d.meals.push({ id: 'y', date: yesterday, category: 'lunch', name: 'Yesterday lunch', components: [], servings: 1, treat: false });
    renderApp(d);
    expect(screen.getByText("Today's nutrition")).toBeTruthy();
    expect(screen.queryByText('Yesterday lunch')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull();
    await u.click(screen.getByRole('button', { name: 'Show previous day' }));
    expect(screen.getByText('Yesterday lunch')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nutrition' })).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Back to today' }));
    expect(screen.queryByText('Yesterday lunch')).toBeNull();
    await u.click(screen.getByRole('button', { name: 'Show next day' }));
    expect(screen.getByRole('button', { name: 'Back to today' })).toBeTruthy();
  });

  it('checks off a walk with one tap and totals the distance', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    const tick = screen.getAllByRole('button', { name: /walk: pending/i })[0];
    await u.click(tick);
    expect(stored().walks).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /walk: completed/i }).length).toBeGreaterThan(0);
    // Add an extra walk.
    await u.click(screen.getByRole('button', { name: '+ Add a walk' }));
    await u.click(screen.getByRole('button', { name: '3 km' }));
    await u.click(screen.getByRole('button', { name: 'Save' }));
    const total = stored().walks.reduce((s, w) => s + w.km, 0);
    expect(total).toBeGreaterThanOrEqual(3.5);
    expect(screen.getByText(/extra walk 1: 3 km/i)).toBeTruthy();
  });

  it('can set a status by hand', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    const select = screen.getAllByRole('combobox', { name: /status of/i })[0];
    await u.selectOptions(select, 'missed');
    expect(Object.values(stored().statusOverrides[today()])).toContain('missed');
    await u.selectOptions(select, 'auto');
    expect(stored().statusOverrides[today()]).toBeUndefined();
  });
});

describe('meals', () => {
  it('adds a preset, shows a high-sodium rating, edits the serving and deletes it', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Add Lunch' }));
    await u.click(screen.getByText('Turkey sandwich'));
    expect(stored().meals).toHaveLength(1);
    // The dashboard checklist shows lunch as logged, and the day so far.
    expect(screen.queryByRole('button', { name: 'Add Lunch' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add another Lunch' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /turkey sandwich/i })).toBeTruthy();
    // Sodium: 1,205 mg after lunch is far ahead of pace.
    const outlook = screen.getByText('Day outlook:').parentElement!;
    expect(within(outlook).getByText('High')).toBeTruthy();
    // Sugar has its own row in the outlook, with the daily target.
    expect(screen.getByText('Sugar').parentElement!.textContent).toContain('/ 40 g');

    await u.click(screen.getByRole('button', { name: 'Nutrition' }));

    await u.click(screen.getByRole('tab', { name: 'Log' }));
    const item = screen.getByText('Turkey sandwich').closest('button')!;
    expect(within(item).getByText('High sodium')).toBeTruthy();
    expect(within(item).getByText('🧂')).toBeTruthy();

    await u.click(item);
    const dialog = screen.getByRole('dialog', { name: 'Edit meal' });
    await u.click(within(dialog).getByRole('button', { name: '×½' }));
    // Half a sandwich: about 602 mg sodium is still far above the 345 mg lunch limit, and protein is now low.
    expect(within(dialog).getByText('High sodium')).toBeTruthy();
    expect(within(dialog).getByText(/60[23] of 345 mg/)).toBeTruthy();
    expect(within(dialog).getByText('Low protein')).toBeTruthy();
    expect(within(dialog).getByText(/1[23] of 40 g/)).toBeTruthy();
    await u.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(stored().meals[0].servings).toBe(0.5);

    await u.click(screen.getByText(/Turkey sandwich ×½/));
    await u.click(screen.getByRole('button', { name: 'Delete' }));
    expect(stored().meals).toHaveLength(0);
  });

  it('keeps adding snacks from the dashboard', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Add Afternoon snack' }));
    await u.click(screen.getByText('Apple and almonds'));
    for (let i = 0; i < 2; i++) {
      await u.click(screen.getByRole('button', { name: '+ Add another snack' }));
      const dialog = screen.getByRole('dialog');
      // The extra snack joins the last snack logged. The evening snack stays open.
      expect((within(dialog).getByLabelText('Meal') as HTMLSelectElement).value).toBe('afternoonSnack');
      await u.click(within(dialog).getByText('Apple and almonds'));
    }
    expect(stored().meals.map((m) => m.category)).toEqual(['afternoonSnack', 'afternoonSnack', 'afternoonSnack']);
    expect(screen.getAllByRole('button', { name: /apple and almonds/i })).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Add Evening snack' })).toBeTruthy();
  });

  it('changes the almond serving with one tap', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Nutrition' }));
    await u.click(screen.getByRole('tab', { name: 'Log' }));
    await u.click(screen.getAllByRole('button', { name: '+ Add' })[3]); // afternoon snack
    const row = screen.getByText('Apple and almonds').closest('li')!;
    await u.click(within(row).getByRole('button', { name: 'Adjust' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('High calories')).toBeTruthy();
    expect(within(dialog).getByText(/385 of 195 kcal/)).toBeTruthy();
    const almonds = within(dialog).getByText('Almonds').closest('.ingredient') as HTMLElement;
    await u.click(within(almonds).getByRole('button', { name: '¼' }));
    expect(within(dialog).getByText(/313 of 195 kcal/)).toBeTruthy();
    await u.click(within(dialog).getByRole('button', { name: /add to afternoon snack/i }));
    const meal = stored().meals[0];
    expect(meal.components.find((c) => c.name === 'Almonds')!.amount).toBe(0.25);
  });

  it('enters a custom meal with only a name and seven values, and saves it as a preset', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Nutrition' }));
    await u.click(screen.getByRole('tab', { name: 'Log' }));
    await u.click(screen.getAllByRole('button', { name: '+ Add' })[4]); // dinner
    await u.click(screen.getByRole('button', { name: /custom meal/i }));
    const dialog = screen.getByRole('dialog', { name: 'Custom meal' });
    // Only the name and the seven values are inputs.
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(1);
    expect(within(dialog).getAllByRole('spinbutton')).toHaveLength(7);
    expect(within(dialog).queryByText('Ingredients')).toBeNull();
    await u.type(within(dialog).getByLabelText('Name'), 'Salmon bowl');
    const values: [string, string][] = [
      ['Calories (kcal)', '640'], ['Protein (g)', '44'], ['Carbs (g)', '55'], ['Fat (g)', '24'],
      ['Fibre (g)', '6'], ['Sugar (g)', '8'], ['Sodium (mg)', '980'],
    ];
    for (const [label, v] of values) await u.type(within(dialog).getByLabelText(label), v);
    expect(within(dialog).getByText('High sodium')).toBeTruthy();
    expect(within(dialog).getByText('High fat')).toBeTruthy();
    await u.click(within(dialog).getByLabelText(/also save as a reusable meal/i));
    await u.click(within(dialog).getByRole('button', { name: /add to dinner/i }));
    const d = stored();
    expect(d.meals[0]).toMatchObject({ name: 'Salmon bowl', category: 'dinner' });
    expect(d.meals[0].components[0].nutrients).toEqual({ calories: 640, protein: 44, carbs: 55, fat: 24, fibre: 6, sugar: 8, sodium: 980 });
    expect(d.presets.some((p) => p.name === 'Salmon bowl')).toBe(true);

    // Reuse it from the saved meals.
    await u.click(screen.getAllByRole('button', { name: '+ Add' })[4]);
    await u.click(within(screen.getByRole('dialog')).getByText('Salmon bowl'));
    expect(stored().meals).toHaveLength(2);
  });

  it('manages saved meals in Settings, reached from Add a meal', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Add Breakfast' }));
    await u.click(screen.getByRole('button', { name: /manage saved meals/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const section = document.getElementById('saved-meals') as HTMLDetailsElement;
    expect(section.open).toBe(true);
    await u.click(within(section).getByText('CLIF Builder bar'));
    const dialog = screen.getByRole('dialog', { name: 'Edit saved meal' });
    const name = within(dialog).getByLabelText('Name');
    await u.clear(name);
    await u.type(name, 'CLIF bar');
    await u.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(stored().presets.find((p) => p.id === 'p-clif')!.name).toBe('CLIF bar');
  });

  it('shows the history table with coloured cells, without today', async () => {
    const u = userEvent.setup();
    const d = ready();
    const yesterday = addDays(today(), -1);
    d.profile.startDate = yesterday;
    const p = d.presets.find((x) => x.id === 'p-turkey')!;
    const meal = { category: 'lunch' as const, name: p.name, components: p.components, treat: false };
    d.meals.push({ ...meal, id: 'm', date: yesterday, servings: 1 }, { ...meal, id: 'n', date: today(), servings: 3 });
    renderApp(d);
    await u.click(screen.getByRole('button', { name: 'Nutrition' }));
    await u.click(screen.getByRole('tab', { name: 'Log' }));
    await u.click(screen.getByRole('tab', { name: 'History' }));
    const table = screen.getByRole('table');
    expect(table.querySelectorAll('tbody tr').length).toBe(1);
    expect(table.querySelector('.cell-red')).toBeTruthy(); // protein far below 160 g
    expect(within(table).getByText(new RegExp(fmtShort(yesterday)))).toBeTruthy();
    expect(within(table).queryByText(new RegExp(fmtShort(today())))).toBeNull();
    expect(within(table).getAllByText('1/1').length + within(table).getAllByText('0/1').length).toBe(7); // today is not counted
  });

  it('shows no history table on the first day', async () => {
    const u = userEvent.setup();
    const d = ready();
    d.profile.startDate = today();
    renderApp(d);
    await u.click(screen.getByRole('button', { name: 'Nutrition' }));
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/No days yet/)).toBeTruthy();
  });
});

describe('activity', () => {
  it('moves between days in Log and shows every day in History', async () => {
    const u = userEvent.setup();
    const d = ready();
    const yesterday = addDays(today(), -1);
    d.profile.startDate = addDays(today(), -2);
    for (let i = 0; i < 7; i++) d.schedule[i] = { walks: ['Morning walk', 'Evening walk'], workoutId: 'A', measure: true };
    d.walks.push({ id: 'w', date: yesterday, km: 2.4, slot: 'walk:0' });
    d.measurements.push({ id: 'm', date: yesterday, values: { weight: 183.4, waist: 37 } });
    renderApp(d);
    await u.click(screen.getByRole('button', { name: 'Activity' }));
    // History is the first view and opens first.
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['History', 'Log']);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    await u.click(screen.getByRole('tab', { name: 'Log' }));

    // Log: go back one day and fix a missed workout by hand.
    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull();
    await u.click(screen.getByRole('button', { name: 'Show previous day' }));
    expect(screen.getByRole('button', { name: 'Back to today' })).toBeTruthy();
    await u.selectOptions(screen.getByRole('combobox', { name: 'Status of Workout A' }), 'completed');
    expect(stored().statusOverrides[yesterday]).toEqual({ workout: 'completed' });

    // History: one row per day so far, with what was done.
    await u.click(screen.getByRole('tab', { name: 'History' }));
    const table = screen.getByRole('table');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(3);
    const row = within(table).getByText(new RegExp(fmtShort(yesterday))).closest('tr')!;
    expect(within(row).getByText('183.4').className).toBe('cell-green');
    const [walkCell, kmCell] = within(row).getAllByText('2.4');
    expect(walkCell.className).toBe('cell-yellow'); // 2.4 of 2.5 km, half the daily target
    expect(kmCell.className).toBe('cell-red'); // 2.4 of 5 km
    expect(within(row).getByText('A').className).toBe('cell-green');
    expect(within(row).getByText('missed').className).toBe('cell-red'); // evening walk
  });

  it('colours each walk by its share of the daily target', async () => {
    const u = userEvent.setup();
    const d = ready();
    const day = (n: number) => addDays(today(), -n);
    d.profile.startDate = day(4);
    for (let i = 0; i < 7; i++) d.schedule[i] = { walks: ['Morning walk', 'Evening walk'], workoutId: null, measure: false };
    d.schedule[weekday(day(3))].walks = ['Walk'];
    d.walks.push(
      { id: 'a', date: day(1), km: 2.5, slot: 'walk:0' },
      { id: 'b', date: day(1), km: 2, slot: 'walk:1' },
      { id: 'c', date: day(2), km: 1.9, slot: 'walk:0' },
      { id: 'e', date: day(3), km: 2.5, slot: 'walk:0' },
    );
    d.statusOverrides[day(2)] = { 'walk:1': 'completed' };
    renderApp(d);
    await u.click(screen.getByRole('button', { name: 'Activity' }));
    const cells = (date: string) => {
      const row = within(screen.getByRole('table')).getByText(new RegExp(fmtShort(date))).closest('tr')!;
      return [2, 4].map((i) => row.querySelectorAll('td')[i].className);
    };
    expect(cells(day(1))).toEqual(['cell-green', 'cell-yellow']);
    expect(cells(day(2))).toEqual(['cell-red', 'cell-green']); // second: marked done by hand, no distance
    expect(cells(day(3))).toEqual(['cell-red', '']); // one walk that day: the full 5 km is its target
  });
});

describe('measurements', () => {
  it('records, edits and deletes a measurement', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Progress' }));
    await u.click(screen.getByRole('button', { name: '+ Record' }));
    let dialog = screen.getByRole('dialog');
    await u.type(within(dialog).getByLabelText('Weight'), '182');
    await u.type(within(dialog).getByLabelText('Waist'), '37');
    await u.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(stored().measurements[0].values).toEqual({ weight: 182, waist: 37 });

    await u.click(screen.getByText(/1 records/));
    await u.click(screen.getByText(/Weight 182/));
    dialog = screen.getByRole('dialog', { name: 'Edit measurement' });
    const w = within(dialog).getByLabelText('Weight');
    await u.clear(w);
    await u.type(w, '181.5');
    await u.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(stored().measurements[0].values.weight).toBe(181.5);

    await u.click(screen.getByText(/Weight 181.5/));
    await u.click(screen.getByRole('button', { name: 'Delete' }));
    expect(stored().measurements).toHaveLength(0);
  });

  it('converts kg and cm to lb and inches', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Progress' }));
    await u.click(screen.getByRole('button', { name: '+ Record' }));
    const dialog = screen.getByRole('dialog');
    await u.click(within(dialog).getByRole('tab', { name: 'kg' }));
    await u.click(within(dialog).getByRole('tab', { name: 'cm' }));
    await u.type(within(dialog).getByLabelText('Weight'), '80');
    await u.type(within(dialog).getByLabelText('Waist'), '91.44');
    await u.click(within(dialog).getByRole('button', { name: 'Save' }));
    const v = stored().measurements[0].values;
    expect(v.weight).toBeCloseTo(176.37, 1);
    expect(v.waist).toBeCloseTo(36, 2);
  });
});

describe('workouts', () => {
  it('records sets, starts the rest timer, shows last time and finishes', async () => {
    const u = userEvent.setup();
    const d = ready();
    // Make every day a Workout A day so the test does not depend on the weekday.
    for (let i = 0; i < 7; i++) d.schedule[i] = { walks: ['Walk'], workoutId: 'A', measure: false };
    d.workoutLogs.push({
      id: 'old', date: '2020-01-01', workoutId: 'A', completed: true,
      exercises: [{ key: 'goblet-squat', name: 'Goblet squat', kind: 'weight', sets: [{ weight: 35, reps: 12, done: true }] }],
    });
    renderApp(d);
    await u.click(screen.getByRole('button', { name: /workout a: pending/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Last time: .* — 35×12/)).toBeTruthy();
    const weight = within(dialog).getAllByLabelText('Set 1 weight')[0] as HTMLInputElement;
    expect(weight.value).toBe('35'); // pre-filled from last time
    await u.clear(weight);
    await u.type(weight, '40');
    expect((within(dialog).getAllByLabelText('Set 2 weight')[0] as HTMLInputElement).value).toBe('40');
    await u.click(within(dialog).getAllByRole('button', { name: 'Set 1 not done' })[0]);
    expect(screen.getByRole('timer')).toBeTruthy();
    expect(screen.getByText('1:00')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByRole('timer')).toBeNull();
    await u.click(within(dialog).getByRole('button', { name: 'Finish workout' }));
    const log = stored().workoutLogs.find((l) => l.id !== 'old')!;
    expect(log.completed).toBe(true);
    expect(log.exercises[0].sets[0]).toEqual({ weight: 40, reps: 12, done: true });
    expect(screen.getByRole('button', { name: /workout a: completed/i })).toBeTruthy();

    // The workout screen links to the exercise editor in Settings.
    await u.click(screen.getByRole('button', { name: /workout a: completed/i }));
    await u.click(screen.getByRole('button', { name: /edit exercises/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((document.getElementById('workouts') as HTMLDetailsElement).open).toBe(true);
    expect((document.getElementById('weekly-plan') as HTMLDetailsElement).open).toBe(false);
  });

  it('edits exercises in Settings', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Settings' }));
    await u.click(screen.getByText('Workouts'));
    const name = screen.getAllByLabelText('Exercise name')[0];
    await u.clear(name);
    await u.type(name, 'Front squat');
    expect(stored().workouts[0].exercises[0].name).toBe('Front squat');
    const sets = screen.getAllByLabelText('Sets')[0];
    await u.clear(sets);
    await u.type(sets, '4');
    expect(stored().workouts[0].exercises[0].sets).toBe(4);
    await u.type(screen.getAllByLabelText('New exercise name')[1], 'Hammer curls');
    await u.click(screen.getAllByRole('button', { name: 'Add' })[1]);
    expect(stored().workouts[1].exercises.at(-1)).toMatchObject({ name: 'Hammer curls', key: 'hammer-curls' });
  });
});

describe('settings, export and import', () => {
  it('edits targets and they persist', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Settings' }));
    const sodium = screen.getByLabelText('Sodium');
    expect((sodium as HTMLInputElement).value).toBe('1500');
    await u.clear(sodium);
    await u.type(sodium, '2300');
    expect(stored().settings.daily.sodium).toBe(2300);
  });

  it('imports a valid backup and rejects a bad file', async () => {
    const u = userEvent.setup();
    renderApp(ready());
    await u.click(screen.getByRole('button', { name: 'Settings' }));
    const input = screen.getByTestId('import-input') as HTMLInputElement;

    await u.upload(input, new File(['{oops'], 'bad.json', { type: 'application/json' }));
    expect(await screen.findByText('This file is not valid JSON.')).toBeTruthy();

    const backup = ready();
    backup.measurements.push({ id: 'm1', date: '2026-12-14', values: { weight: 179 } });
    await u.upload(input, new File([exportJSON(backup)], 'good.json', { type: 'application/json' }));
    await waitFor(() => expect(stored().measurements).toHaveLength(1));
    expect(window.confirm).toHaveBeenCalled();
  });

  it('resets the program only after confirmation', async () => {
    const u = userEvent.setup();
    const d = ready();
    d.walks.push({ id: 'w', date: today(), km: 3 });
    renderApp(d);
    await u.click(screen.getByRole('button', { name: 'Settings' }));
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await u.click(screen.getByRole('button', { name: /reset program/i }));
    expect(stored()?.walks ?? d.walks).toHaveLength(1);
    await u.click(screen.getByRole('button', { name: /reset program/i }));
    expect(stored().walks).toHaveLength(0);
    expect(stored().profile.start.weight).toBe(185);
  });
});

describe('progress', () => {
  it('shows completion first, a chart per measurement and a chart per exercise', async () => {
    const u = userEvent.setup();
    const d = ready();
    d.measurements.push({ id: 'a', date: '2026-12-14', values: { weight: 184, waist: 37.5 } }, { id: 'b', date: '2026-12-16', values: { weight: 183, waist: 37.25, chest: 41 } });
    d.workoutLogs.push({
      id: 'l', date: '2026-12-14', workoutId: 'A', completed: true,
      exercises: [{ key: 'goblet-squat', name: 'Goblet squat', kind: 'weight', sets: [{ weight: 30, reps: 12, done: true }] }],
    }, {
      id: 'l2', date: '2026-12-16', workoutId: 'A', completed: true,
      exercises: [{ key: 'goblet-squat', name: 'Goblet squat', kind: 'weight', sets: [{ weight: 35, reps: 12, done: true }] }],
    });
    renderApp(d);
    await u.click(screen.getByRole('button', { name: 'Progress' }));
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toBe('Program completion');
    expect(headings).toEqual(expect.arrayContaining(['Weight', 'Waist', 'Chest', 'Strength progress']));
    expect(headings).not.toContain('Hips'); // no data yet
    expect(screen.getByText('183 lb')).toBeTruthy();
    // Every exercise is listed, with no select box.
    expect(screen.queryByRole('combobox', { name: 'Exercise' })).toBeNull();
    for (const name of ['Goblet squat', 'Dumbbell curls', 'Bicycle crunches']) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getAllByText('Romanian deadlift')).toHaveLength(1); // in A and C, shown once
    expect(screen.getByText(/also in Workout C/)).toBeTruthy();
    expect(screen.getByText('▲ +7 lb')).toBeTruthy(); // 42 → 49 est. 1-rep max
  });
});
