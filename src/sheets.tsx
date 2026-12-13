import { createContext, useContext } from 'react';
import type { ISODate, MealCategory } from './types';

export type SheetState =
  | { type: 'walk'; date: ISODate; slot?: string; walkId?: string }
  | { type: 'measure'; date: ISODate; id?: string }
  | { type: 'workout'; date: ISODate; workoutId: string }
  | { type: 'mealAdd'; date: ISODate; category: MealCategory }
  | { type: 'mealEdit'; mealId: string }
  | { type: 'mealCustom'; date: ISODate; category: MealCategory; presetId?: string }
  | { type: 'presetEdit'; presetId: string | null }
  | { type: 'onboarding' };

export const SheetContext = createContext<(s: SheetState | null) => void>(() => {});
export const useOpenSheet = () => useContext(SheetContext);

export type Tab = 'dashboard' | 'schedule' | 'nutrition' | 'progress' | 'settings';
export const TabContext = createContext<(t: Tab) => void>(() => {});
export const useGoTab = () => useContext(TabContext);
