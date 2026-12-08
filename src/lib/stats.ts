import { FORECAST_SKIP_DAYS } from '../config';
import type { Day } from '../types';
import { addDays, daysBetween } from './time';

export interface Point {
  date: string;
  value: number;
}

export function weightPoints(days: Day[]): Point[] {
  return days
    .filter((d) => typeof d.weightKg === 'number')
    .map((d) => ({ date: d.date, value: d.weightKg as number }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Скользящее среднее за windowDays календарных дней (по тем дням, где есть значение). */
export function movingAverage(points: Point[], windowDays = 7): Point[] {
  return points.map((p) => {
    const from = addDays(p.date, -(windowDays - 1));
    const win = points.filter((q) => q.date >= from && q.date <= p.date);
    return { date: p.date, value: win.reduce((s, q) => s + q.value, 0) / win.length };
  });
}

/** Наклон линейной регрессии, единиц в день. */
export function slopePerDay(points: Point[]): number | null {
  if (points.length < 2) return null;
  const x0 = points[0].date;
  const xs = points.map((p) => daysBetween(x0, p.date));
  const ys = points.map((p) => p.value);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

export type Forecast =
  | { status: 'insufficient'; daysLeft: number }
  | { status: 'reached' }
  | { status: 'noLoss'; perWeek: number }
  | { status: 'ok'; perWeek: number; date: string };

/**
 * Прогноз даты достижения цели по 7-дневному среднему.
 * Первые FORECAST_SKIP_DAYS дней не учитываются, окно — последние 28 дней.
 */
export function weightForecast(points: Point[], target: number, today: string): Forecast {
  if (points.length === 0) return { status: 'insufficient', daysLeft: FORECAST_SKIP_DAYS + 7 };
  const avg = movingAverage(points);
  const last = avg[avg.length - 1];
  if (last.value <= target) return { status: 'reached' };

  const usableFrom = addDays(points[0].date, FORECAST_SKIP_DAYS);
  const windowFrom = addDays(today, -27);
  const from = usableFrom > windowFrom ? usableFrom : windowFrom;
  const usable = avg.filter((p) => p.date >= from);
  const span = usable.length ? daysBetween(usable[0].date, usable[usable.length - 1].date) : 0;
  if (usable.length < 5 || span < 7) {
    return { status: 'insufficient', daysLeft: Math.max(1, daysBetween(today, addDays(usableFrom, 7))) };
  }
  const slope = slopePerDay(usable) ?? 0;
  const perWeek = slope * 7;
  if (slope >= 0) return { status: 'noLoss', perWeek };
  const daysTo = Math.ceil((last.value - target) / -slope);
  return { status: 'ok', perWeek, date: addDays(last.date, daysTo) };
}
