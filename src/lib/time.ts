import { DAY_BOUNDARY_HOUR } from '../config';

export const pad = (n: number): string => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: string, n: number): string {
  const d = parseISODate(date);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

export function dateList(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Дата «логического» дня: до DAY_BOUNDARY_HOUR ночи — ещё вчерашний день. */
export function logicalDate(now: Date, boundaryHour = DAY_BOUNDARY_HOUR): string {
  const d = new Date(now.getTime());
  if (d.getHours() < boundaryHour) d.setDate(d.getDate() - 1);
  return toISODate(d);
}

/** Локальное время без часового пояса: 2026-12-08T21:40:05. */
export function localISO(d: Date): string {
  return `${toISODate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function nowHHMM(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function sleepDurationMin(bed?: string, wake?: string): number | null {
  if (!bed || !wake) return null;
  let diff = toMinutes(wake) - toMinutes(bed);
  if (diff <= 0) diff += 1440;
  return diff;
}

export function formatDuration(min: number): string {
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} мин`;
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

export function formatKg(v: number): string {
  return v.toFixed(1).replace('.', ',').replace('-', '−');
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const fmtLong = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
const fmtDayMonth = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const fmtMonthYear = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

/** «Вт, 8 декабря» */
export function formatDateLong(date: string): string {
  return capitalize(fmtLong.format(parseISODate(date)));
}

/** «8 декабря» */
export function formatDayMonth(date: string): string {
  return fmtDayMonth.format(parseISODate(date));
}

/** «8 дек» */
export function shortDate(date: string): string {
  const d = parseISODate(date);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** «май 2027» */
export function formatMonthYear(date: string): string {
  return fmtMonthYear.format(parseISODate(date)).replace(/\s*г\.?$/, '');
}

/** «Декабрь 2026» для месяца YYYY-MM */
export function formatMonth(month: string): string {
  return capitalize(formatMonthYear(`${month}-01`));
}

/** «8 декабря, 21:40» из localISO */
export function formatDateTime(iso: string): string {
  const [date, time = ''] = iso.split('T');
  return `${formatDayMonth(date)}${time ? `, ${time.slice(0, 5)}` : ''}`;
}
