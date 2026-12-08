import { Chart, BarController, BarElement, CategoryScale, Legend, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import type { ChartOptions, TooltipItem } from 'chart.js';

Chart.register(BarController, BarElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend);

/** Цвета графиков. Категориальные слоты проверены валидатором на поверхности #f4f6fb. */
export const C = {
  surface: '#f4f6fb',
  ink: '#1c2b4a',
  text: '#1a2233',
  text2: '#56617a',
  grid: '#dfe4ee',
  axis: '#c3cad8',
  deemph: '#a3abba',
  s1: '#257de0',
  s2: '#f47230',
  s3: '#00b894',
  s1Light: '#84b9f3',
};

/** Последовательная шкала (один оттенок) для «доли выполненного». */
export const RAMP = ['#cce3fd', '#84b9f3', '#338ced', '#2370cd', '#0f4a96'] as const;
export const RAMP_TEXT = ['#1a2233', '#1a2233', '#ffffff', '#ffffff', '#ffffff'] as const;

export function rampIndex(score: number): number {
  if (score < 0.2) return 0;
  if (score < 0.4) return 1;
  if (score < 0.6) return 2;
  if (score < 0.8) return 3;
  return 4;
}

Chart.defaults.font.family = 'system-ui, -apple-system, Roboto, "Segoe UI", sans-serif';
Chart.defaults.font.size = 12;
Chart.defaults.color = C.text2;

export interface BaseOpts {
  legend?: boolean;
  horizontal?: boolean;
  yMin?: number;
  yMax?: number;
  ySuggestedMin?: number;
  ySuggestedMax?: number;
  yStep?: number;
  yTick?: (v: number) => string;
  tooltipValue?: (v: number) => string;
}

type Item = TooltipItem<'line' | 'bar'>;

export function baseOptions(o: BaseOpts = {}): ChartOptions {
  const valueAxis = {
    min: o.yMin,
    max: o.yMax,
    suggestedMin: o.ySuggestedMin,
    suggestedMax: o.ySuggestedMax,
    grid: { color: C.grid, drawTicks: false },
    border: { display: false },
    ticks: {
      color: C.text2,
      padding: 6,
      maxTicksLimit: 6,
      ...(o.yStep ? { stepSize: o.yStep } : {}),
      ...(o.yTick ? { callback: (v: string | number) => o.yTick!(Number(v)) } : {}),
    },
  };
  const categoryAxis = {
    grid: { display: false },
    border: { color: C.axis },
    ticks: { color: C.text2, maxRotation: 0, autoSkip: true, autoSkipPadding: 14 },
  };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    indexAxis: o.horizontal ? 'y' : 'x',
    interaction: { mode: 'index', intersect: false, axis: o.horizontal ? 'y' : 'x' },
    plugins: {
      legend: {
        display: !!o.legend,
        position: 'bottom',
        align: 'start',
        labels: { color: C.text2, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14 },
      },
      tooltip: {
        backgroundColor: C.ink,
        titleColor: '#f1f4fa',
        bodyColor: '#f1f4fa',
        padding: 10,
        cornerRadius: 8,
        boxPadding: 4,
        usePointStyle: true,
        filter: (item: Item) => !(item.dataset as { reference?: boolean }).reference && item.raw != null,
        ...(o.tooltipValue
          ? {
              callbacks: {
                label: (item: Item) =>
                  `${item.dataset.label ?? ''}: ${o.tooltipValue!(Number(o.horizontal ? item.parsed.x : item.parsed.y))}`,
              },
            }
          : {}),
      },
    },
    scales: o.horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis },
  } as unknown as ChartOptions;
}

/** Общие параметры столбцов: тонкие, скругление 4px у конца, квадратные у основания. */
export const BAR = { maxBarThickness: 24, borderRadius: 4, borderSkipped: 'start' } as const;
/** Линии 2px, маркеры от 8px с кольцом цвета поверхности. */
export const LINE = {
  borderWidth: 2,
  pointRadius: 4,
  pointHoverRadius: 5,
  pointBorderWidth: 2,
  pointBorderColor: C.surface,
  spanGaps: true,
  tension: 0.25,
} as const;
