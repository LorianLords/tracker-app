import { describe, expect, it } from 'vitest';
import { buildBackup, buildClaudeExport, parseBackup } from './export';
import { emptyDay } from './day';

describe('выгрузка для Claude', () => {
  const d1 = emptyDay('2026-12-08');
  d1.evening.planTomorrow = { breakfast: 'овсянка, 2 яйца' };
  d1.weightKg = 101;
  const d2 = emptyDay('2026-12-09');
  d2.meals.breakfast = { time: '09:40', food: 'овсянка 60 г, 2 яйца', hunger: 3 };
  d2.meals.lunch = { time: '14:20', drowsiness: 2 };
  d2.checks.gym = true;
  d2.weightKg = 100.6;

  const out = buildClaudeExport([d1, d2], '2026-12-09', '2026-12-10', new Date(2026, 11, 10, 21, 0));
  const day = out.days[0] as Record<string, any>;

  it('план приёма берётся из предыдущего вечера', () => {
    expect(day.meals[0].plan).toBe('овсянка, 2 яйца');
    expect(day.meals[0].windowStatus).toBe('in');
  });

  it('отклонение и сонливость после прошлого приёма', () => {
    expect(day.meals[1].deviationMin).toBe(20);
    expect(day.meals[1].windowStatus).toBe('near');
    expect(day.meals[1].drowsinessAfterPrev).toBe(2);
  });

  it('незакрытый день: пустые отметки — null, а не false', () => {
    expect(day.checks.gym).toBe(true);
    expect(day.checks.walk).toBeNull();
  });

  it('среднее веса учитывает дни до периода', () => {
    expect(day.weight7dAvg).toBe(100.8);
  });

  it('день без данных помечен явно', () => {
    expect(out.days[1]).toEqual({ date: '2026-12-10', noData: true });
  });

  it('есть описание шкал', () => {
    expect(out.legend.scales.hunger.values['5']).toBe('готов съесть что угодно');
  });
});

describe('резервная копия', () => {
  it('сохраняется и читается обратно', () => {
    const d = emptyDay('2026-12-08');
    d.checks.retinal = true;
    const text = JSON.stringify(buildBackup([d], new Date(2026, 11, 8, 22, 0)));
    const back = parseBackup(text);
    expect(back.days).toHaveLength(1);
    expect(back.days[0].checks.retinal).toBe(true);
  });

  it('достраивает недостающие поля у старых дней', () => {
    const back = parseBackup(JSON.stringify({ schemaVersion: 1, kind: 'backup', days: [{ date: '2026-12-08' }] }));
    expect(back.days[0].snacks).toEqual([]);
    expect(back.days[0].evening.planTomorrow).toEqual({});
  });

  it('отказывает на чужом файле', () => {
    expect(() => parseBackup('{"kind":"claude-export","days":[]}')).toThrow(/не резервная копия/);
    expect(() => parseBackup('не json')).toThrow(/не JSON/);
  });
});
