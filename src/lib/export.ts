import {
  CHECK_KEYS,
  CHECK_LABELS,
  DAY_BOUNDARY_HOUR,
  MEALS,
  NEW_WORDS_TARGET,
  SCALES,
  SCHEMA_VERSION,
  SNACK_REASONS,
  SPECIAL_DAYS,
  TOLERANCE_MIN,
  WEIGHT_TARGET_KG,
} from '../config';
import type { Day } from '../types';
import {
  STATUS_TEXT,
  checkValue,
  mealStatus,
  mealsInWindow,
  normalizeDay,
  planMade,
  windowDeviation,
  type RawDay,
} from './day';
import { movingAverage, weightPoints } from './stats';
import { addDays, localISO, pad, sleepDurationMin } from './time';

const nul = <T>(v: T | undefined): T | null => (v === undefined ? null : v);

function serializeDay(day: Day, prev: Day | undefined, weight7dAvg: number | undefined) {
  return {
    date: day.date,
    closed: day.closed,
    specialDay: day.summary.specialDay,
    sleep: {
      bedtime: nul(day.sleep.bedtime),
      wakeTime: nul(day.sleep.wakeTime),
      durationMin: sleepDurationMin(day.sleep.bedtime, day.sleep.wakeTime),
      quality: nul(day.sleep.quality),
      wokeUp: nul(day.sleep.wokeUp),
    },
    weightKg: nul(day.weightKg),
    weight7dAvg: nul(weight7dAvg),
    checks: Object.fromEntries(CHECK_KEYS.map((k) => [k, checkValue(day, k)])),
    newWords: day.newWords ?? (day.closed ? 0 : null),
    mealsInWindow: mealsInWindow(day),
    meals: MEALS.map((def) => {
      const m = day.meals[def.slot];
      return {
        slot: def.slot,
        window: [def.start, def.end],
        time: nul(m?.time),
        windowStatus: mealStatus(day, def.slot),
        deviationMin: m?.time ? windowDeviation(m.time, def) : null,
        plan: nul(prev?.evening.planTomorrow[def.slot]),
        food: nul(m?.food),
        vegetables: nul(m?.vegetables),
        kcal: nul(m?.kcal),
        hunger: nul(m?.hunger),
        drowsinessAfterPrev: def.slot === 'breakfast' ? null : nul(m?.drowsiness),
      };
    }),
    snacks: [...day.snacks]
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((s) => ({ time: s.time, food: s.food, amount: nul(s.amount), reason: nul(s.reason) })),
    evening: {
      discarded: nul(day.evening.discarded),
      planTomorrow: Object.fromEntries(MEALS.map((m) => [m.slot, nul(day.evening.planTomorrow[m.slot])])),
      planMade: planMade(day),
    },
    summary: {
      mood: nul(day.summary.mood),
      energy: nul(day.summary.energy),
      stress: nul(day.summary.stress),
      note: nul(day.summary.note),
    },
  };
}

/**
 * Выгрузка для разбора с Claude. В days нужно передать и дни до from
 * (неделю назад) — для плана еды и среднего веса.
 */
export function buildClaudeExport(days: Day[], from: string, to: string, now: Date) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const avg = new Map(movingAverage(weightPoints(days)).map((p) => [p.date, Math.round(p.value * 10) / 10]));
  const out: unknown[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = byDate.get(date);
    out.push(day ? serializeDay(day, byDate.get(addDays(date, -1)), avg.get(date)) : { date, noData: true });
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    kind: 'claude-export',
    exportedAt: localISO(now),
    period: { from, to },
    settings: {
      dayBoundary: `${pad(DAY_BOUNDARY_HOUR)}:00`,
      mealWindows: Object.fromEntries(MEALS.map((m) => [m.slot, [m.start, m.end]])),
      toleranceMin: TOLERANCE_MIN,
      newWordsTarget: [NEW_WORDS_TARGET.min, NEW_WORDS_TARGET.max],
      weightTargetKg: WEIGHT_TARGET_KG,
    },
    legend: {
      values: 'true — сделал, false — не сделал, null — не заполнено (день не закрыт)',
      checks: Object.fromEntries(CHECK_KEYS.map((k) => [k, CHECK_LABELS[k].full])),
      meals: Object.fromEntries(MEALS.map((m) => [m.slot, m.title])),
      windowStatus: STATUS_TEXT,
      scales: Object.fromEntries(
        Object.entries(SCALES).map(([k, s]) => [
          k,
          { title: s.title, values: Object.fromEntries(s.labels.map((l, i) => [String(s.min + i), l])) },
        ]),
      ),
      snackReasons: Object.fromEntries(SNACK_REASONS.map((r) => [r.key, r.label])),
      specialDay: Object.fromEntries(SPECIAL_DAYS.map((r) => [r.key, r.label])),
      notes: [
        'drowsinessAfterPrev — сонливость в промежутке после ПРЕДЫДУЩЕГО приёма пищи',
        'deviationMin — отклонение от окна: меньше нуля — раньше, больше нуля — позже',
        'plan — что было запланировано на этот приём вечером накануне',
        'weight7dAvg — среднее веса за 7 дней',
      ],
    },
    days: out,
  };
}

export interface BackupFile {
  schemaVersion: number;
  kind: 'backup';
  exportedAt: string;
  days: Day[];
}

export function buildBackup(days: Day[], now: Date): BackupFile {
  return { schemaVersion: SCHEMA_VERSION, kind: 'backup', exportedAt: localISO(now), days };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Файл не читается: это не JSON.');
  }
  const d = data as Partial<BackupFile> | null;
  if (!d || d.kind !== 'backup' || !Array.isArray(d.days)) {
    throw new Error('Это не резервная копия трекера. Выберите файл tracker-backup_….json.');
  }
  if (typeof d.schemaVersion !== 'number' || d.schemaVersion > SCHEMA_VERSION) {
    throw new Error('Копия сделана более новой версией приложения — сначала обновите приложение.');
  }
  const days = (d.days as unknown[])
    .filter((x): x is RawDay => !!x && typeof (x as RawDay).date === 'string' && DATE_RE.test((x as RawDay).date))
    .map(normalizeDay);
  return { schemaVersion: d.schemaVersion, kind: 'backup', exportedAt: String(d.exportedAt ?? ''), days };
}
