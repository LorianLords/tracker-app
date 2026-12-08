import Dexie, { type Table } from 'dexie';
import { emptyDay } from './lib/day';
import type { Day, MetaRow, PeriodicLog, PeriodicTask } from './types';

class TrackerDB extends Dexie {
  declare days: Table<Day, string>;
  declare meta: Table<MetaRow, string>;
  /** Заглушки для будущей вкладки «Неделя». */
  declare periodicTasks: Table<PeriodicTask, string>;
  declare periodicLogs: Table<PeriodicLog, string>;

  constructor() {
    super('goal-tracker');
    this.version(1).stores({
      days: 'date',
      meta: 'key',
      periodicTasks: 'id',
      periodicLogs: 'id, taskId, date',
    });
  }
}

export const db = new TrackerDB();

/** Изменить день (создаётся при первой записи). */
export async function updateDay(date: string, mutate: (d: Day) => void): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    const existing = await db.days.get(date);
    const day = existing ? structuredClone(existing) : emptyDay(date);
    mutate(day);
    day.updatedAt = new Date().toISOString();
    await db.days.put(day);
  });
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export async function replaceAllDays(days: Day[]): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    await db.days.clear();
    await db.days.bulkPut(days);
  });
}
