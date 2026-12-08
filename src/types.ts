import type { CheckKey, MealSlot, SnackReason, SpecialDay } from './config';

export interface Meal {
  time?: string;
  food?: string;
  vegetables?: string;
  kcal?: number;
  hunger?: number;
  /** Сонливость после ПРЕДЫДУЩЕГО приёма; у завтрака не заполняется. */
  drowsiness?: number;
}

export interface Snack {
  id: string;
  time: string;
  food: string;
  amount?: string;
  reason?: SnackReason;
}

export interface Day {
  /** Логическая дата YYYY-MM-DD (день длится до 04:00 следующих суток). */
  date: string;
  closed: boolean;
  sleep: { bedtime?: string; wakeTime?: string; quality?: number; wokeUp?: 'self' | 'alarm' };
  weightKg?: number;
  /** true — сделал, false — не сделал (ставится при закрытии дня), нет ключа — не заполнено. */
  checks: Partial<Record<CheckKey, boolean>>;
  newWords?: number;
  meals: Partial<Record<MealSlot, Meal>>;
  snacks: Snack[];
  evening: { discarded?: string; planTomorrow: Partial<Record<MealSlot, string>> };
  summary: { mood?: number; energy?: number; stress?: number; note?: string; specialDay: SpecialDay[] };
  createdAt: string;
  updatedAt: string;
}

/** Заглушка для будущей вкладки «Неделя»: в интерфейсе v1 не используется. */
export interface PeriodicTask {
  id: string;
  title: string;
  schedule: { kind: 'weekly'; weekday?: number } | { kind: 'monthly'; dayOfMonth?: number };
  active: boolean;
}

export interface PeriodicLog {
  id: string;
  taskId: string;
  date: string;
  done: boolean;
  value?: number | string;
}

export interface MetaRow {
  key: string;
  value: unknown;
}
