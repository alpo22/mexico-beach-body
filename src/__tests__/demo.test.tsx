import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { StoreProvider } from '../store';
import { defaultData } from '../defaults';
import { DEMO_BACKUP_KEY, demoData } from '../lib/demo';
import { STORAGE_KEY } from '../lib/storage';
import { programStats } from '../lib/activities';
import { addDays, programPosition, today } from '../lib/dates';
import { cellLevel, dayMeals, dayTotals, rateDay } from '../lib/nutrition';
import { NUTRIENT_KEYS } from '../types';

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('demo data', () => {
  it('makes two realistic weeks ending today', () => {
    const d = demoData();
    const now = today();
    expect(d.profile.startDate).toBe(addDays(now, -13));
    expect(programPosition(d.profile.startDate, d.profile.endDate, now).week).toBe(2);
    expect(d.meals.some((m) => m.date === now)).toBe(true);
    expect(d.meals.every((m) => m.date <= now)).toBe(true);
    expect(d.measurements.length).toBe(2); // Mondays only
    expect(d.workoutLogs.length).toBeGreaterThanOrEqual(4);
    const st = programStats(d, now);
    expect(st.overall.completed).toBeGreaterThan(20);
    expect(st.overall.missed).toBeGreaterThan(0);
    expect(st.adherencePct).toBeGreaterThan(70);
  });

  it('has a missed workout on every weekday', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      for (let day = 1; day <= 7; day++) {
        vi.setSystemTime(new Date(2026, 5, day, 12));
        const d = demoData();
        const st = programStats(d, today());
        expect(st.workouts.missed, today()).toBe(1);
        expect(d.workoutLogs.length, today()).toBeGreaterThanOrEqual(4);
        expect(st.overall.completed, today()).toBeGreaterThan(20);
        expect(st.adherencePct, today()).toBeGreaterThan(70);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows every colour in the nutrition history', () => {
    const d = demoData();
    const days = [...new Set(d.meals.map((m) => m.date))].filter((x) => x < today());
    const dayLevels = new Set(days.map((x) => rateDay(dayTotals(d.meals, x), dayMeals(d.meals, x).length, d.settings).level));
    expect([...dayLevels].sort()).toEqual(['green', 'red', 'yellow']);
    for (const k of NUTRIENT_KEYS) {
      const cells = new Set(days.map((x) => cellLevel(k, dayTotals(d.meals, x)[k], d.settings)));
      expect([...cells].sort(), k).toEqual(['green', 'red', 'yellow']);
    }
  });

  it('loads from Settings and restores your own data on exit', async () => {
    const u = userEvent.setup();
    const mine = { ...defaultData(), onboarded: true };
    mine.walks.push({ id: 'real', date: today(), km: 4.2 });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mine));
    render(<StoreProvider><App /></StoreProvider>);

    await u.click(screen.getByRole('button', { name: 'Settings' }));
    await u.click(screen.getByRole('button', { name: 'Load demo data' }));
    expect(localStorage.getItem(DEMO_BACKUP_KEY)).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).meals.length).toBeGreaterThan(50);

    await u.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByText('Demo data.')).toBeTruthy();

    // Move the date forward to the next Monday: a Workout A day.
    let steps = 0;
    while (!screen.queryByRole('button', { name: /workout a: pending/i })) {
      await u.click(screen.getByRole('button', { name: 'Next day' }));
      if (++steps > 7) throw new Error('no Workout A day found');
    }
    expect(screen.getByText(new RegExp(`\\+${steps} days?`))).toBeTruthy();
    expect(screen.getByText(/morning walk/i)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Back to real today' }));
    expect(screen.getByText('real today')).toBeTruthy();

    await u.click(screen.getByRole('button', { name: 'Exit demo' }));
    await u.click(screen.getByRole('button', { name: 'Exit demo and restore my data' }));
    const back = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(back.walks).toEqual(mine.walks);
    expect(back.meals).toEqual([]);
    expect(localStorage.getItem(DEMO_BACKUP_KEY)).toBeNull();
  });
});
