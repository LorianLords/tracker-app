import {
  CARE_CHECKS,
  CHECK_KEYS,
  DAY_BOUNDARY_HOUR,
  MEALS,
  MEAL_BY_SLOT,
  NEW_WORDS_TARGET,
  TOLERANCE_MIN,
  TURKMEN_CHECKS,
  type CheckKey,
  type GroupKey,
  type MealDef,
  type MealSlot,
} from '../config';
import type { Day } from '../types';
import { toMinutes } from './time';

export function emptyDay(date: string): Day {
  const ts = new Date().toISOString();
  return {
    date,
    closed: false,
    sleep: {},
    checks: {},
    meals: {},
    snacks: [],
    evening: { planTomorrow: {} },
    summary: { specialDay: [] },
    createdAt: ts,
    updatedAt: ts,
  };
}

export type RawDay = Partial<Day> & { date: string };

/** Достраивает недостающие вложенные объекты (например, у дня из старой копии). */
export function normalizeDay(raw: RawDay): Day {
  const base = emptyDay(raw.date);
  return {
    ...base,
    ...raw,
    closed: !!raw.closed,
    sleep: { ...(raw.sleep ?? {}) },
    checks: { ...(raw.checks ?? {}) },
    meals: { ...(raw.meals ?? {}) },
    snacks: Array.isArray(raw.snacks) ? raw.snacks : [],
    evening: { ...(raw.evening ?? {}), planTomorrow: { ...(raw.evening?.planTomorrow ?? {}) } },
    summary: {
      ...(raw.summary ?? {}),
      specialDay: Array.isArray(raw.summary?.specialDay) ? raw.summary.specialDay : [],
    },
  };
}

export type WindowStatus = 'in' | 'near' | 'off' | 'skipped' | 'pending';

export const STATUS_TEXT: Record<WindowStatus, string> = {
  in: 'в окне',
  near: 'отклонение до 30 мин',
  off: 'отклонение больше 30 мин',
  skipped: 'пропуск',
  pending: 'не отмечен',
};

/** Отклонение от окна в минутах: 0 — в окне, меньше нуля — раньше, больше — позже. */
export function windowDeviation(time: string, def: MealDef): number {
  const t = toMinutes(time);
  const s = toMinutes(def.start);
  const e = toMinutes(def.end);
  if (t < s) return t - s;
  if (t > e) return t - e;
  return 0;
}

export function classifyDeviation(dev: number): 'in' | 'near' | 'off' {
  const a = Math.abs(dev);
  if (a === 0) return 'in';
  return a <= TOLERANCE_MIN ? 'near' : 'off';
}

export function mealStatus(day: Day, slot: MealSlot): WindowStatus {
  const time = day.meals[slot]?.time;
  if (time) return classifyDeviation(windowDeviation(time, MEAL_BY_SLOT[slot]));
  return day.closed ? 'skipped' : 'pending';
}

export function mealsInWindow(day: Day): number {
  return MEALS.filter((m) => mealStatus(day, m.slot) === 'in').length;
}

export function checkValue(day: Day, key: CheckKey): boolean | null {
  const v = day.checks[key];
  if (typeof v === 'boolean') return v;
  return day.closed ? false : null;
}

/** Нажатие на чекер: «да» ↔ пусто (пока день открыт) или «да» ↔ «нет» (день закрыт). */
export function toggleCheck(day: Day, key: CheckKey): void {
  if (day.checks[key] === true) {
    if (day.closed) day.checks[key] = false;
    else delete day.checks[key];
  } else {
    day.checks[key] = true;
  }
}

export function planMade(day: Day): boolean {
  return MEALS.every((m) => (day.evening.planTomorrow[m.slot] ?? '').trim().length > 0);
}

/** Закрытие дня: всё неотмеченное становится «нет». */
export function closeDay(day: Day): void {
  day.closed = true;
  for (const k of CHECK_KEYS) {
    if (typeof day.checks[k] !== 'boolean') day.checks[k] = false;
  }
  if (day.newWords == null) day.newWords = 0;
}

export function unfilledSummary(day: Day): { checks: number; fields: string[]; meals: number } {
  const checks = CHECK_KEYS.filter((k) => typeof day.checks[k] !== 'boolean').length;
  const fields: string[] = [];
  if (!day.sleep.bedtime) fields.push('время отбоя');
  if (!day.sleep.wakeTime) fields.push('время подъёма');
  if (day.sleep.quality == null) fields.push('качество сна');
  if (!day.sleep.wokeUp) fields.push('как проснулся');
  if (day.weightKg == null) fields.push('вес');
  if (day.summary.mood == null) fields.push('настроение');
  if (day.summary.energy == null) fields.push('энергия');
  if (day.summary.stress == null) fields.push('стресс');
  const meals = MEALS.filter((m) => !day.meals[m.slot]?.time).length;
  return { checks, fields, meals };
}

const isFilled = (x: unknown): boolean => x !== undefined && x !== null && x !== '' && x !== false;
const progress = (xs: unknown[]): [number, number] => [xs.filter(isFilled).length, xs.length];

export function morningProgress(day: Day): [number, number] {
  return progress([
    day.sleep.bedtime,
    day.sleep.wakeTime,
    day.sleep.quality,
    day.sleep.wokeUp,
    day.weightKg,
    day.checks.morningWash,
    day.checks.spraysMorning,
    day.checks.creatine,
  ]);
}

export function dayProgress(day: Day): [number, number] {
  return progress([
    day.checks.finasteride,
    day.checks.gym || day.checks.walk,
    day.checks.ankiReviews,
    (day.newWords ?? 0) > 0,
    day.checks.phrases,
  ]);
}

export function eveningProgress(day: Day): [number, number] {
  return progress([day.checks.fridgeCheck, planMade(day)]);
}

export function nightProgress(day: Day): [number, number] {
  return progress([
    day.checks.spraysEvening,
    day.checks.eveningWash,
    day.checks.retinal,
    day.checks.minoxidil,
    day.summary.mood,
    day.summary.energy,
    day.summary.stress,
  ]);
}

export type TimerInfo =
  | { kind: 'open'; meal: MealDef; leftMin: number }
  | { kind: 'late'; meal: MealDef; lateMin: number; leftMin: number }
  | { kind: 'next'; meal: MealDef; inMin: number }
  | { kind: 'done' };

/** Что показать в таймере на экране «Сегодня». null — таймер не нужен. */
export function computeTimer(day: Day, nowMin: number): TimerInfo | null {
  if (day.closed || nowMin < DAY_BOUNDARY_HOUR * 60) return null;
  for (const def of MEALS) {
    if (day.meals[def.slot]?.time) continue;
    const s = toMinutes(def.start);
    const e = toMinutes(def.end);
    if (nowMin < s) return { kind: 'next', meal: def, inMin: s - nowMin };
    if (nowMin <= e) return { kind: 'open', meal: def, leftMin: e - nowMin };
    if (nowMin <= e + TOLERANCE_MIN) {
      return { kind: 'late', meal: def, lateMin: nowMin - e, leftMin: e + TOLERANCE_MIN - nowMin };
    }
  }
  return { kind: 'done' };
}

/** Отметки дня по группе — для календаря выполнения. */
export function groupItems(day: Day, group: GroupKey): boolean[] {
  const v = (k: CheckKey) => checkValue(day, k) === true;
  const items: boolean[] = [];
  if (group === 'all' || group === 'care') items.push(...CARE_CHECKS.map(v));
  if (group === 'all' || group === 'turkmen') {
    items.push(...TURKMEN_CHECKS.map(v), (day.newWords ?? 0) >= NEW_WORDS_TARGET.min);
  }
  if (group === 'all' || group === 'activity') items.push(v('gym') || v('walk'));
  if (group === 'all') items.push(v('creatine'), v('fridgeCheck'), planMade(day));
  return items;
}

export function groupScore(day: Day | undefined, group: GroupKey): number | null {
  if (!day) return null;
  const items = groupItems(day, group);
  return items.filter(Boolean).length / items.length;
}
