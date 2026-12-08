import { describe, expect, it } from 'vitest';
import { movingAverage, weightForecast, type Point } from './stats';
import { addDays } from './time';

const series = (start: string, n: number, f: (i: number) => number): Point[] =>
  Array.from({ length: n }, (_, i) => ({ date: addDays(start, i), value: f(i) }));

describe('скользящее среднее', () => {
  it('берёт только последние 7 календарных дней', () => {
    const pts = series('2026-12-01', 10, (i) => i);
    const avg = movingAverage(pts);
    expect(avg[0].value).toBe(0);
    expect(avg[9].value).toBe(6); // среднее 3..9
  });
});

describe('прогноз веса', () => {
  it('в первые недели — данных мало', () => {
    const pts = series('2026-12-08', 10, (i) => 101 - 0.1 * i);
    const fc = weightForecast(pts, 85, '2026-12-17');
    expect(fc.status).toBe('insufficient');
  });

  it('при снижении 0,7 кг в неделю даёт дату', () => {
    const pts = series('2026-12-08', 35, (i) => 101 - 0.1 * i);
    const fc = weightForecast(pts, 85, '2027-01-11');
    expect(fc.status).toBe('ok');
    if (fc.status === 'ok') {
      expect(fc.perWeek).toBeCloseTo(-0.7, 2);
      expect(fc.date > '2027-04-01').toBe(true);
    }
  });

  it('без снижения — прогноза нет', () => {
    const pts = series('2026-12-08', 35, () => 101);
    expect(weightForecast(pts, 85, '2027-01-11').status).toBe('noLoss');
  });
});
