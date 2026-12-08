import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, fromMinutes, logicalDate, plural, sleepDurationMin } from './time';

describe('logicalDate', () => {
  it('до 04:00 — ещё предыдущий день', () => {
    expect(logicalDate(new Date(2026, 11, 9, 1, 30))).toBe('2026-12-08');
    expect(logicalDate(new Date(2026, 11, 9, 3, 59))).toBe('2026-12-08');
  });
  it('с 04:00 — новый день', () => {
    expect(logicalDate(new Date(2026, 11, 9, 4, 0))).toBe('2026-12-09');
  });
  it('переход через год', () => {
    expect(logicalDate(new Date(2027, 0, 1, 2, 0))).toBe('2026-12-31');
  });
});

describe('sleepDurationMin', () => {
  it('отбой до полуночи', () => expect(sleepDurationMin('23:40', '07:50')).toBe(490));
  it('отбой после полуночи', () => expect(sleepDurationMin('00:30', '08:00')).toBe(450));
  it('нет данных', () => expect(sleepDurationMin(undefined, '08:00')).toBeNull());
});

describe('даты', () => {
  it('addDays через границу года', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
  it('daysBetween', () => expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7));
  it('fromMinutes заворачивает сутки', () => expect(fromMinutes(1440 + 65)).toBe('01:05'));
});

describe('plural', () => {
  it('склонения', () => {
    expect(plural(1, ['день', 'дня', 'дней'])).toBe('день');
    expect(plural(3, ['день', 'дня', 'дней'])).toBe('дня');
    expect(plural(11, ['день', 'дня', 'дней'])).toBe('дней');
    expect(plural(22, ['день', 'дня', 'дней'])).toBe('дня');
  });
});
