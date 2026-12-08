import { describe, expect, it } from 'vitest';
import { MEAL_BY_SLOT } from '../config';
import {
  checkValue,
  closeDay,
  computeTimer,
  emptyDay,
  groupScore,
  mealStatus,
  planMade,
  toggleCheck,
  windowDeviation,
} from './day';
import { toMinutes } from './time';

const lunch = MEAL_BY_SLOT.lunch;

describe('окна приёмов пищи', () => {
  it('отклонение от окна', () => {
    expect(windowDeviation('13:30', lunch)).toBe(0);
    expect(windowDeviation('14:20', lunch)).toBe(20);
    expect(windowDeviation('12:15', lunch)).toBe(-45);
  });

  it('статусы: в окне / до 30 мин / больше 30 мин', () => {
    const d = emptyDay('2026-12-08');
    d.meals.breakfast = { time: '09:35' };
    d.meals.lunch = { time: '14:30' };
    d.meals.earlyDinner = { time: '17:31' };
    expect(mealStatus(d, 'breakfast')).toBe('in');
    expect(mealStatus(d, 'lunch')).toBe('near');
    expect(mealStatus(d, 'earlyDinner')).toBe('off');
    expect(mealStatus(d, 'lateDinner')).toBe('pending');
    closeDay(d);
    expect(mealStatus(d, 'lateDinner')).toBe('skipped');
  });
});

describe('таймер', () => {
  const at = (hhmm: string) => toMinutes(hhmm);
  it('до первого приёма', () => {
    const t = computeTimer(emptyDay('2026-12-08'), at('08:00'));
    expect(t).toMatchObject({ kind: 'next', inMin: 60 });
  });
  it('окно открыто', () => {
    const t = computeTimer(emptyDay('2026-12-08'), at('13:20'));
    expect(t).toMatchObject({ kind: 'open', leftMin: 40 });
  });
  it('опоздание в пределах допуска', () => {
    const d = emptyDay('2026-12-08');
    d.meals.breakfast = { time: '09:10' };
    const t = computeTimer(d, at('14:10'));
    expect(t).toMatchObject({ kind: 'late', lateMin: 10, leftMin: 20 });
  });
  it('пропущенный приём не держит таймер', () => {
    const t = computeTimer(emptyDay('2026-12-08'), at('11:00'));
    expect(t).toMatchObject({ kind: 'next', meal: { slot: 'lunch' } });
  });
  it('после последнего приёма', () => {
    const t = computeTimer(emptyDay('2026-12-08'), at('22:00'));
    expect(t).toEqual({ kind: 'done' });
  });
  it('после полуночи таймер не показывается', () => {
    expect(computeTimer(emptyDay('2026-12-08'), at('01:00'))).toBeNull();
  });
});

describe('закрытие дня', () => {
  it('неотмеченное становится «нет», отмеченное сохраняется', () => {
    const d = emptyDay('2026-12-08');
    d.checks.finasteride = true;
    expect(checkValue(d, 'gym')).toBeNull();
    closeDay(d);
    expect(d.closed).toBe(true);
    expect(checkValue(d, 'finasteride')).toBe(true);
    expect(checkValue(d, 'gym')).toBe(false);
    expect(d.newWords).toBe(0);
  });

  it('переключатель: открытый день — да/пусто, закрытый — да/нет', () => {
    const d = emptyDay('2026-12-08');
    toggleCheck(d, 'walk');
    expect(d.checks.walk).toBe(true);
    toggleCheck(d, 'walk');
    expect('walk' in d.checks).toBe(false);
    closeDay(d);
    toggleCheck(d, 'walk');
    expect(d.checks.walk).toBe(true);
    toggleCheck(d, 'walk');
    expect(d.checks.walk).toBe(false);
  });
});

describe('план и выполнение', () => {
  it('план составлен, когда заполнены все 4 строки', () => {
    const d = emptyDay('2026-12-08');
    d.evening.planTomorrow = { breakfast: 'овсянка', lunch: 'суп', earlyDinner: 'курица' };
    expect(planMade(d)).toBe(false);
    d.evening.planTomorrow.lateDinner = 'творог';
    expect(planMade(d)).toBe(true);
  });

  it('доля выполненного по группе «Активность»: зал или прогулка', () => {
    const d = emptyDay('2026-12-08');
    expect(groupScore(d, 'activity')).toBe(0);
    d.checks.walk = true;
    expect(groupScore(d, 'activity')).toBe(1);
    expect(groupScore(undefined, 'all')).toBeNull();
  });
});
