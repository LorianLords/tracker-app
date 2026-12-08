import { memo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { GROUPS, MEALS, NEW_WORDS_TARGET, SNACK_REASONS, WEIGHT_TARGET_KG, type GroupKey } from '../config';
import { BAR, C, LINE, RAMP, baseOptions, rampIndex } from '../charts/theme';
import { db } from '../db';
import { useLive } from '../hooks';
import { groupItems } from '../lib/day';
import { movingAverage, weightForecast, weightPoints, type Forecast } from '../lib/stats';
import {
  addDays,
  dateList,
  daysBetween,
  formatDateLong,
  formatDuration,
  formatKg,
  formatMonthYear,
  fromMinutes,
  parseISODate,
  plural,
  shortDate,
  sleepDurationMin,
  toMinutes,
} from '../lib/time';
import type { Day } from '../types';
import { ChartCard, type Tile } from './ChartCard';
import { Chips } from './ui';

const RANGES = [
  { key: '30', label: '30 дней' },
  { key: '90', label: '90 дней' },
  { key: 'all', label: 'Всё время' },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];

interface Ctx {
  all: Day[];
  byDate: Map<string, Day>;
  dates: string[];
  labels: string[];
  inRange: Day[];
  today: string;
}

const days = (n: number) => `${n} ${plural(n, ['день', 'дня', 'дней'])}`;
const notNull = <T,>(v: T | null | undefined): v is T => v != null;

export const Charts = memo(function Charts({ today }: { today: string }) {
  const [range, setRange] = useState<RangeKey>('30');
  const q = useLive(() => db.days.orderBy('date').toArray(), []);
  if (!q.loaded) return <div className="loading">Загрузка…</div>;

  const all = q.value ?? [];
  let from = range === 'all' ? (all[0]?.date ?? today) : addDays(today, -(Number(range) - 1));
  if (from > addDays(today, -6)) from = addDays(today, -6);
  const dates = dateList(from, today);
  const ctx: Ctx = {
    all,
    byDate: new Map(all.map((d) => [d.date, d])),
    dates,
    labels: dates.map(shortDate),
    inRange: all.filter((d) => d.date >= from && d.date <= today),
    today,
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>Графики</h1>
      </header>
      <div className="range">
        <Chips single options={RANGES} value={[range]} onChange={(v) => v[0] && setRange(v[0])} />
      </div>
      {ctx.inRange.length === 0 ? (
        <section className="card empty">
          За этот период данных пока нет. Графики появятся, когда вы начнёте заполнять дни.
        </section>
      ) : (
        <>
          <WeightCard ctx={ctx} />
          <SleepCards ctx={ctx} />
          <MoodCard ctx={ctx} />
          <SnackCards ctx={ctx} />
          <KcalCard ctx={ctx} />
          <TurkmenCard ctx={ctx} />
          <Heatmap all={all} from={from} today={today} />
        </>
      )}
    </div>
  );
});

function forecastTile(fc: Forecast): Tile {
  switch (fc.status) {
    case 'insufficient':
      return { label: 'Прогноз', value: '—', note: `появится через ${days(fc.daysLeft)}` };
    case 'reached':
      return { label: 'Прогноз', value: 'цель достигнута' };
    case 'noLoss':
      return {
        label: 'Темп',
        value: `${fc.perWeek > 0 ? '+' : ''}${formatKg(fc.perWeek)} кг/нед`,
        note: 'снижения пока нет',
      };
    case 'ok':
      return {
        label: `Прогноз ${WEIGHT_TARGET_KG} кг`,
        value: formatMonthYear(fc.date),
        note: `темп ${formatKg(fc.perWeek)} кг/нед`,
      };
  }
}

function WeightCard({ ctx }: { ctx: Ctx }) {
  const wp = weightPoints(ctx.all);
  if (!wp.some((p) => p.date >= ctx.dates[0])) {
    return <ChartCard title="Вес, кг" emptyText="За этот период вес не вносился." />;
  }
  const avg = movingAverage(wp);
  const wMap = new Map(wp.map((p) => [p.date, p.value]));
  const aMap = new Map(avg.map((p) => [p.date, Math.round(p.value * 10) / 10]));
  const last = avg[avg.length - 1];
  const tiles: Tile[] = [
    { label: 'Среднее за 7 дней', value: `${formatKg(last.value)} кг` },
    {
      label: `До ${WEIGHT_TARGET_KG} кг`,
      value: last.value > WEIGHT_TARGET_KG ? `${formatKg(last.value - WEIGHT_TARGET_KG)} кг` : 'достигнуто',
    },
    forecastTile(weightForecast(wp, WEIGHT_TARGET_KG, ctx.today)),
  ];
  const config = {
    type: 'line',
    data: {
      labels: ctx.labels,
      datasets: [
        {
          label: 'Вес по дням',
          data: ctx.dates.map((d) => wMap.get(d) ?? null),
          showLine: false,
          ...LINE,
          pointBackgroundColor: C.deemph,
          borderColor: C.deemph,
          backgroundColor: C.deemph,
        },
        {
          label: 'Среднее за 7 дней',
          data: ctx.dates.map((d) => aMap.get(d) ?? null),
          ...LINE,
          pointRadius: 0,
          borderColor: C.s1,
          backgroundColor: C.s1,
        },
        {
          label: `Цель ${WEIGHT_TARGET_KG} кг`,
          data: ctx.dates.map(() => WEIGHT_TARGET_KG),
          reference: true,
          borderWidth: 1,
          pointRadius: 0,
          pointHoverRadius: 0,
          borderColor: C.text2,
          backgroundColor: C.text2,
        },
      ],
    },
    options: baseOptions({ legend: true, tooltipValue: (v) => `${formatKg(v)} кг` }),
  } as unknown as ChartConfiguration;
  const table = {
    head: ['Дата', 'Вес', 'Среднее 7 дн.'],
    rows: [...ctx.dates]
      .reverse()
      .filter((d) => wMap.has(d))
      .map((d) => [shortDate(d), formatKg(wMap.get(d)!), aMap.has(d) ? formatKg(aMap.get(d)!) : '—']),
  };
  return <ChartCard title="Вес, кг" tiles={tiles} config={config} table={table} height={240} />;
}

const BED_BASE = 18 * 60;
const bedRel = (t: string) => (toMinutes(t) - BED_BASE + 1440) % 1440;

function SleepCards({ ctx }: { ctx: Ctx }) {
  const durMin = ctx.dates.map((d) => {
    const day = ctx.byDate.get(d);
    return day ? sleepDurationMin(day.sleep.bedtime, day.sleep.wakeTime) : null;
  });
  const beds = ctx.dates.map((d) => {
    const b = ctx.byDate.get(d)?.sleep.bedtime;
    return b ? bedRel(b) : null;
  });
  const validDur = durMin.filter(notNull);
  const validBeds = beds.filter(notNull);
  if (validDur.length === 0 && validBeds.length === 0) {
    return <ChartCard title="Сон" emptyText="Данных о сне за этот период нет." />;
  }
  const tiles: Tile[] = [];
  if (validDur.length) {
    tiles.push({ label: 'Сон в среднем', value: formatDuration(validDur.reduce((a, b) => a + b, 0) / validDur.length) });
  }
  if (validBeds.length) {
    tiles.push({
      label: 'Средний отбой',
      value: fromMinutes(validBeds.reduce((a, b) => a + b, 0) / validBeds.length + BED_BASE),
    });
  }
  const durConfig = {
    type: 'bar',
    data: {
      labels: ctx.labels,
      datasets: [
        {
          label: 'Сон',
          data: durMin.map((m) => (m == null ? null : Math.round((m / 60) * 10) / 10)),
          backgroundColor: C.s1,
          ...BAR,
        },
      ],
    },
    options: baseOptions({ yMin: 0, ySuggestedMax: 10, yTick: (v) => `${v} ч`, tooltipValue: (v) => formatDuration(v * 60) }),
  } as unknown as ChartConfiguration;
  const bedConfig = {
    type: 'line',
    data: {
      labels: ctx.labels,
      datasets: [
        {
          label: 'Отбой',
          data: beds,
          ...LINE,
          borderColor: C.s1,
          backgroundColor: C.s1,
          pointBackgroundColor: C.s1,
        },
      ],
    },
    options: baseOptions({ yStep: 60, yTick: (v) => fromMinutes(v + BED_BASE), tooltipValue: (v) => fromMinutes(v + BED_BASE) }),
  } as unknown as ChartConfiguration;
  const rows = [...ctx.dates]
    .map((d, i) => ({ d, i }))
    .reverse()
    .filter(({ i }) => durMin[i] != null || beds[i] != null)
    .map(({ d, i }) => [
      shortDate(d),
      ctx.byDate.get(d)?.sleep.bedtime ?? '—',
      ctx.byDate.get(d)?.sleep.wakeTime ?? '—',
      durMin[i] != null ? formatDuration(durMin[i]!) : '—',
    ]);
  const table = { head: ['Дата', 'Лёг', 'Встал', 'Сон'], rows };
  return (
    <>
      <ChartCard title="Сон, часов" tiles={tiles} config={durConfig} table={table} />
      <ChartCard title="Время отбоя" config={bedConfig} table={table} height={200} />
    </>
  );
}

function MoodCard({ ctx }: { ctx: Ctx }) {
  const series = [
    { key: 'mood' as const, label: 'Настроение', color: C.s1 },
    { key: 'energy' as const, label: 'Энергия', color: C.s2 },
    { key: 'stress' as const, label: 'Стресс', color: C.s3 },
  ];
  const data = series.map((s) => ctx.dates.map((d) => ctx.byDate.get(d)?.summary[s.key] ?? null));
  if (data.every((arr) => arr.every((v) => v == null))) {
    return <ChartCard title="Настроение, энергия, стресс" emptyText="Итоги дня за этот период не заполнялись." />;
  }
  const config = {
    type: 'line',
    data: {
      labels: ctx.labels,
      datasets: series.map((s, i) => ({
        label: s.label,
        data: data[i],
        ...LINE,
        borderColor: s.color,
        backgroundColor: s.color,
        pointBackgroundColor: s.color,
      })),
    },
    options: baseOptions({ legend: true, yMin: 1, yMax: 5, yStep: 1 }),
  } as unknown as ChartConfiguration;
  const rows = [...ctx.dates]
    .map((d, i) => ({ d, i }))
    .reverse()
    .filter(({ i }) => data.some((arr) => arr[i] != null))
    .map(({ d, i }) => [shortDate(d), ...data.map((arr) => arr[i] ?? '—')]);
  return (
    <ChartCard
      title="Настроение, энергия, стресс"
      subtitle="Шкала 1–5"
      config={config}
      table={{ head: ['Дата', 'Настр.', 'Энергия', 'Стресс'], rows }}
    />
  );
}

function SnackCards({ ctx }: { ctx: Ctx }) {
  const snacks = ctx.inRange.flatMap((d) => d.snacks);
  if (snacks.length === 0) {
    return <ChartCard title="Перекусы вне плана" emptyText="За этот период перекусов вне плана не было." />;
  }
  const daysWith = ctx.inRange.filter((d) => d.snacks.length > 0).length;
  const tiles: Tile[] = [
    { label: 'Всего перекусов', value: String(snacks.length) },
    { label: 'Дней с перекусами', value: `${daysWith} из ${ctx.inRange.length}` },
  ];
  const hours = snacks.map((s) => Number(s.time.slice(0, 2)));
  const minH = Math.min(8, ...hours);
  const maxH = Math.max(22, ...hours);
  const hourLabels: string[] = [];
  const hourCounts: number[] = [];
  for (let h = minH; h <= maxH; h++) {
    hourLabels.push(`${h}:00`);
    hourCounts.push(hours.filter((x) => x === h).length);
  }
  const byHour = {
    type: 'bar',
    data: { labels: hourLabels, datasets: [{ label: 'Перекусов', data: hourCounts, backgroundColor: C.s1, ...BAR }] },
    options: baseOptions({ yMin: 0, yStep: 1 }),
  } as unknown as ChartConfiguration;

  const reasons = [...SNACK_REASONS.map((r) => ({ key: r.key as string, label: r.label })), { key: '', label: 'не указана' }]
    .map((r) => ({ ...r, n: snacks.filter((s) => (s.reason ?? '') === r.key).length }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n);
  const byReason = {
    type: 'bar',
    data: {
      labels: reasons.map((r) => r.label),
      datasets: [{ label: 'Перекусов', data: reasons.map((r) => r.n), backgroundColor: C.s1, ...BAR }],
    },
    options: baseOptions({ horizontal: true, yMin: 0, yStep: 1 }),
  } as unknown as ChartConfiguration;

  return (
    <>
      <ChartCard
        title="Перекусы по времени суток"
        tiles={tiles}
        config={byHour}
        table={{ head: ['Час', 'Перекусов'], rows: hourLabels.map((l, i) => [l, hourCounts[i]]).filter((r) => r[1] !== 0) }}
      />
      <ChartCard
        title="Перекусы по причинам"
        config={byReason}
        height={Math.max(140, reasons.length * 40 + 40)}
        table={{ head: ['Причина', 'Перекусов'], rows: reasons.map((r) => [r.label, r.n]) }}
      />
    </>
  );
}

function KcalCard({ ctx }: { ctx: Ctx }) {
  const rows = ctx.dates.map((d) => {
    const day = ctx.byDate.get(d);
    if (!day) return null;
    const logged = MEALS.map((m) => day.meals[m.slot]).filter((m) => !!m?.time);
    const withKcal = logged.filter((m) => m?.kcal != null);
    if (withKcal.length === 0) return null;
    return { sum: withKcal.reduce((s, m) => s + (m?.kcal ?? 0), 0), complete: withKcal.length === MEALS.length };
  });
  if (rows.every((r) => r == null)) {
    return (
      <ChartCard
        title="Калории по дням"
        emptyText="Калории за этот период не вносились — Claude оценит их на разборе по описанию блюд."
      />
    );
  }
  const config = {
    type: 'bar',
    data: {
      labels: ctx.labels,
      datasets: [
        {
          label: 'Все 4 приёма с калориями',
          data: rows.map((r) => (r && r.complete ? r.sum : null)),
          backgroundColor: C.s1,
          skipNull: true,
          ...BAR,
        },
        {
          label: 'Не у всех приёмов указаны',
          data: rows.map((r) => (r && !r.complete ? r.sum : null)),
          backgroundColor: C.s1Light,
          skipNull: true,
          ...BAR,
        },
      ],
    },
    options: baseOptions({ legend: true, yMin: 0, tooltipValue: (v) => `${Math.round(v)} ккал` }),
  } as unknown as ChartConfiguration;
  const table = {
    head: ['Дата', 'Ккал', 'Данные'],
    rows: ctx.dates
      .map((d, i) => ({ d, r: rows[i] }))
      .reverse()
      .filter((x) => x.r != null)
      .map(({ d, r }) => [shortDate(d), r!.sum, r!.complete ? 'полные' : 'неполные']),
  };
  return <ChartCard title="Калории по дням" subtitle="Только внесённые вами калории" config={config} table={table} />;
}

function TurkmenCard({ ctx }: { ctx: Ctx }) {
  const words = ctx.dates.map((d) => ctx.byDate.get(d)?.newWords ?? null);
  const anki = ctx.inRange.filter((d) => d.checks.ankiReviews === true).length;
  const total = words.reduce<number>((s, w) => s + (w ?? 0), 0);
  const hit = words.filter((w) => (w ?? 0) >= NEW_WORDS_TARGET.min).length;
  const tiles: Tile[] = [
    { label: 'Anki', value: `${anki} из ${ctx.inRange.length}`, note: 'дней с повторениями' },
    { label: 'Новых слов', value: String(total), note: 'за период' },
    { label: `Дней с ${NEW_WORDS_TARGET.min}+ словами`, value: String(hit) },
  ];
  const config = {
    type: 'bar',
    data: {
      labels: ctx.labels,
      datasets: [
        { type: 'bar', label: 'Новые слова', data: words, backgroundColor: C.s1, ...BAR },
        {
          type: 'line',
          label: `Цель ${NEW_WORDS_TARGET.min}`,
          data: ctx.dates.map(() => NEW_WORDS_TARGET.min),
          reference: true,
          borderWidth: 1,
          pointRadius: 0,
          pointHoverRadius: 0,
          borderColor: C.text2,
          backgroundColor: C.text2,
        },
      ],
    },
    options: baseOptions({ legend: true, yMin: 0, ySuggestedMax: NEW_WORDS_TARGET.max + 5 }),
  } as unknown as ChartConfiguration;
  const table = {
    head: ['Дата', 'Новые слова', 'Anki'],
    rows: [...ctx.dates]
      .reverse()
      .filter((d) => ctx.byDate.has(d))
      .map((d) => {
        const day = ctx.byDate.get(d)!;
        return [shortDate(d), day.newWords ?? '—', day.checks.ankiReviews === true ? 'да' : day.closed ? 'нет' : '—'];
      }),
  };
  return <ChartCard title="Туркменский" tiles={tiles} config={config} table={table} />;
}

function Heatmap({ all, from, today }: { all: Day[]; from: string; today: string }) {
  const [group, setGroup] = useState<GroupKey>('all');
  const [picked, setPicked] = useState<string | null>(null);
  const minFrom = addDays(today, -181);
  const start0 = from < minFrom ? minFrom : from;
  const start = addDays(start0, -((parseISODate(start0).getDay() + 6) % 7));
  const weeks = Math.ceil((daysBetween(start, today) + 1) / 7);
  const byDate = new Map(all.map((d) => [d.date, d]));

  const cells = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(start, i);
    if (date < start0 || date > today) {
      cells.push(<span key={date} className="heat-cell blank" />);
      continue;
    }
    const day = byDate.get(date);
    const items = day ? groupItems(day, group) : null;
    const done = items ? items.filter(Boolean).length : 0;
    const idx = items ? rampIndex(done / items.length) : null;
    cells.push(
      <button
        key={date}
        type="button"
        className={`heat-cell${picked === date ? ' picked' : ''}`}
        style={idx == null ? undefined : { background: RAMP[idx] }}
        aria-label={`${formatDateLong(date)}: ${items ? `${done} из ${items.length}` : 'нет данных'}`}
        onClick={() => setPicked(date)}
      />,
    );
  }

  const pickedDay = picked ? byDate.get(picked) : undefined;
  const pickedItems = pickedDay ? groupItems(pickedDay, group) : null;

  return (
    <ChartCard title="Выполнение по дням" subtitle="Цвет — доля выполненных отметок за день">
      <div className="range">
        <Chips single options={GROUPS} value={[group]} onChange={(v) => v[0] && setGroup(v[0])} />
      </div>
      <div className="heat-wrap">
        <div className="heat-days" aria-hidden>
          {['Пн', '', 'Ср', '', 'Пт', '', 'Вс'].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
        <div className="heat" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 28px))` }}>
          {cells}
        </div>
      </div>
      <div className="legend">
        <span>меньше</span>
        {RAMP.map((c) => (
          <span key={c} className="swatch" style={{ background: c }} />
        ))}
        <span>больше</span>
        <span className="swatch nodata" />
        <span>нет данных</span>
      </div>
      <div className="heat-info">
        {picked
          ? `${formatDateLong(picked)}: ${
              pickedItems ? `выполнено ${pickedItems.filter(Boolean).length} из ${pickedItems.length}` : 'нет данных'
            }`
          : 'Нажмите на день, чтобы увидеть детали.'}
      </div>
    </ChartCard>
  );
}
